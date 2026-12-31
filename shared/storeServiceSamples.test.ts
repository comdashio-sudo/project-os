import { readFileSync } from "node:fs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { CLAIM, CONTRACTS, contractFigures, DASHBOARD, GANTT, REGISTER, VILLAS, claimTotals, dashboardTotals, percentOf, villaFigures } from "./storeServiceSamples";

// The figures drawn on the services pages, worked out a second way: a wrong sample on a page that sells checking would say everything.
describe("the drawn samples of the services pages", () => {
  it("the schedule: the critical bars form one unbroken chain to the end, the rest have float, and the two shares sit on either side of 5%", () => {
    const critical = GANTT.rows.filter(row => row.critical);
    critical.slice(1).forEach((row, index) => expect(row.from).toBe(critical[index].to));
    expect(critical[0].from).toBe(0);
    const finish = GANTT.rows.find(row => row.key === "finish")!;
    for (const row of GANTT.rows.filter(item => !item.critical)) expect(row.to).toBeLessThan(finish.from);
    expect(Math.max(...GANTT.rows.map(row => row.to))).toBeLessThanOrEqual(GANTT.weeks);
    expect(percentOf(GANTT.check.open, GANTT.check.activities)).toBe(4.1);
    expect(percentOf(GANTT.check.constrained, GANTT.check.activities)).toBe(5.6);
  });

  it("the dashboard: the tiles are the projects' average, and the index is actual over planned", () => {
    expect((71 + 58 + 57) / 3).toBe(62); expect((70 + 69 + 65) / 3).toBe(68);
    expect(dashboardTotals()).toEqual({ actual: 62, planned: 68, index: 0.91 });
    expect(DASHBOARD.projects).toHaveLength(3);
    expect(REGISTER.arrived - REGISTER.closed).toBe(3);
  });

  it("the claim: 8 m³ too many and 4 SAR a metre over the contract rate make 4,640 SAR", () => {
    const total = claimTotals();
    expect(total.lines.map(line => line.difference)).toEqual([8 * 350, 0, 460 * 4]);
    expect([total.claimed, total.right, total.difference]).toEqual([115320, 110680, 4640]);
    expect(CLAIM).toHaveLength(3);
  });

  it("the villas: the chart draws the sample study a buyer opens under it, month by month", async () => {
    const f = villaFigures();
    const zip = await JSZip.loadAsync(readFileSync("client/public/store/samples/delivery/feasibility-study-en.xlsx"));
    const sheet = async (index: number) => zip.file(`xl/worksheets/sheet${index}.xml`)!.async("string");
    const at = (xml: string, ref: string) => Number(new RegExp(`<c r="${ref}"[^>]*>(?:<f>[^<]*</f>)?<v>([^<]+)</v>`).exec(xml)![1]);
    const [study, months] = [await sheet(1), await sheet(2)];
    expect(f.line).toHaveLength(VILLAS.months + 1);
    f.line.forEach((value, month) => expect(value * 1000, `month ${month}`).toBeCloseTo(at(months, `H${month + 2}`), 2));
    expect([f.cost, f.income, f.profit, f.peak].map(value => Math.round(value * 1000))).toEqual([34360320, 45630000, 11269680, 31710720]);
    for (const [ref, value] of [["F4", f.cost], ["F6", f.profit], ["F11", f.peak], ["F14", f.maxLand]] as const) expect(value * 1000, ref).toBeCloseTo(at(study, ref), 0);
    expect(f.payback).toBe(at(study, "F12")); expect(f.peakMonth).toBe(16); expect(VILLAS.landReturn).toBe(at(study, "C20"));
  });

  it("the digital employee: every contract it read is ending soon, without a date, or needs nothing", () => {
    expect(contractFigures()).toEqual({ ending: 3, fine: 44 });
    expect(contractFigures().ending + contractFigures().fine + CONTRACTS.undated).toBe(CONTRACTS.read);
    for (const { days } of CONTRACTS.ending) expect(days).toBeLessThanOrEqual(CONTRACTS.within);
  });
});
