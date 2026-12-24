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

  it("the villas: the lowest point, the month the money is back, the profit and the most for the land", () => {
    const f = villaFigures();
    const cash = (month: number) => -8000 - 900 * Math.min(month, 14) + 2100 * Math.max(0, Math.min(month, 20) - 7);
    expect(f.line).toEqual(Array.from({ length: 21 }, (_, month) => cash(month)));
    expect([f.peak, f.peakMonth]).toEqual([14300, 7]);
    expect(f.payback).toBe(17); expect(cash(16)).toBeLessThan(0); expect(cash(17)).toBeGreaterThanOrEqual(0);
    expect(f.profit).toBe(13 * 2100 - 14 * 900 - 8000);
    expect((f.maxLand + 14 * 900) * 1.2).toBeCloseTo(13 * 2100, 6);
    expect(VILLAS.margin).toBe(20);
  });

  it("the digital employee: every contract it read is ending soon, without a date, or needs nothing", () => {
    expect(contractFigures()).toEqual({ ending: 3, fine: 44 });
    expect(contractFigures().ending + contractFigures().fine + CONTRACTS.undated).toBe(CONTRACTS.read);
    for (const { days } of CONTRACTS.ending) expect(days).toBeLessThanOrEqual(CONTRACTS.within);
  });
});
