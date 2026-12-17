import { describe, expect, it } from "vitest";
import { forecastOf, sectionBreakdown, type PmcDataset } from "./pmcScreens";
import { plannedToday } from "./plannedToday";

// Owner's order 07-12 20:27 (the command-centre concept): the sections, the zone × section matrix and the finish forecast, worked by hand.
const at = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const unit = (n: number, zoneCode: string, blockCode: string) => ({ id: `u${n}`, number: n, modelCode: "A", weight: 1, zoneCode, blockCode });
const cell = (unitId: string, definitionId: string, status: "COMPLETE" | "IN_PROGRESS") => ({ id: `${unitId}${definitionId}`, unitId, definitionId, status, verificationStatusId: null, assignedUserId: null, lastChangedAt: at("2026-10-10") });
const base = (over: Partial<PmcDataset> = {}): PmcDataset => ({
  now: new Date("2026-10-15T12:00:00.000Z"),
  factors: { NOT_STARTED: 0, IN_PROGRESS: 0.5, UNDER_REVIEW: 0.5, COMPLETE: 1 },
  units: [unit(1, "Z1", "B1"), unit(2, "Z1", "B1"), unit(3, "Z2", "B2"), unit(4, "Z2", "B2")],
  definitions: [
    { id: "d1", modelCode: "A", code: "WALLS", name: "Walls", weightPercent: 60, groupCode: "CIV", groupName: "Civil", stageCode: "S", stageName: "S" },
    { id: "d2", modelCode: "A", code: "PAINT", name: "Paint", weightPercent: 40, groupCode: "FIN", groupName: "Finishing", stageCode: "S", stageName: "S" },
  ],
  // walls: 1, 2, 3 complete, 4 not started → 100, 100, 100, 0; paint: 1 complete, 4 in progress (factor 0.5) → 100, 0, 0, 50
  cells: [cell("u1", "d1", "COMPLETE"), cell("u2", "d1", "COMPLETE"), cell("u3", "d1", "COMPLETE"), cell("u1", "d2", "COMPLETE"), cell("u4", "d2", "IN_PROGRESS")],
  history: [], verification: [], requests: [], baselines: new Map(), people: new Map(), sources: [],
  ...over,
} as PmcDataset);

describe("sectionBreakdown (the concept's sections and zone × section matrix)", () => {
  it("each section by the villa's own rule (status factor × item weight), the villa by its weight; rows are the zones", () => {
    const b = sectionBreakdown(base());
    expect(b.sections.map(s => [s.code, s.name, s.actual])).toEqual([["CIV", "Civil", 75], ["FIN", "Finishing", 37.5]]);
    expect(b.rowKind).toBe("zone");
    // a row's own progress is its villas' (villa 1: 100, villa 2: walls 60 → 60; villa 3: 60, villa 4: paint half of 40 → 20)
    expect(b.rows).toEqual([
      { key: "Z1", villas: 2, actual: 80, cells: [{ code: "CIV", actual: 100 }, { code: "FIN", actual: 50 }] },
      { key: "Z2", villas: 2, actual: 40, cells: [{ code: "CIV", actual: 50 }, { code: "FIN", actual: 25 }] },
    ]);
    // NEGATIVE: no detailed programme (no item baseline) — no item comparison and no next two weeks, and the board says it has none
    expect([b.hasItemPlan, b.itemsBehind, b.nextTwoWeeks]).toEqual([false, [], []]);
  });
  it("a section's plan is null without any item baseline (never 0), and its items' plans by weight with one", () => {
    expect(sectionBreakdown(base()).sections.every(s => s.planned === null)).toBe(true);
    const points = [{ at: at("2026-09-01"), percent: 50 }, { at: at("2026-10-01"), percent: 80 }, { at: at("2026-11-01"), percent: 100 }];
    const b = sectionBreakdown(base({ baselines: new Map([["d1", points]]) }));
    expect(b.sections[0]!.planned).toBeCloseTo(plannedToday(points, new Date("2026-10-15T12:00:00.000Z"))!, 2);
    expect(b.sections[1]!.planned).toBeNull();
    // owner's order 07-12 22:54: with the detailed programme, the item against its plan (walls: 3 of 4 villas complete = 75) and what moves in 14 days
    const now = new Date("2026-10-15T12:00:00.000Z"), later = new Date(now.getTime() + 14 * 86_400_000);
    expect(b.hasItemPlan).toBe(true);
    const plannedNow = plannedToday(points, now)!, plannedLater = plannedToday(points, later)!;
    expect(b.itemsBehind).toEqual(plannedNow - 75 > 0.005 ? [expect.objectContaining({ code: "WALLS", actual: 75 })] : []);
    expect(b.nextTwoWeeks).toEqual(plannedLater - plannedNow > 0.005 ? [expect.objectContaining({ code: "WALLS", starting: false })] : []);
    expect(plannedLater).toBeGreaterThan(plannedNow); // the plan does move walls in those two weeks, so the list above is not empty
  });
  it("one zone: the rows are the blocks; a villa whose model has no item in a section does not count in it", () => {
    const ds = base({ units: [unit(1, "Z1", "B1"), unit(2, "Z1", "B2"), { ...unit(3, "Z1", "B2"), modelCode: "B" }] });
    const b = sectionBreakdown(ds);
    expect(b.rowKind).toBe("block");
    expect(b.rows.map(r => [r.key, r.villas, r.cells[0]!.actual])).toEqual([["B1", 1, 100], ["B2", 2, 100]]);
  });
});

describe("forecastOf (finish at the current pace, slip against the plan)", () => {
  const curve = [
    { month: "2026-06-01", planned: 20, actual: 10 }, { month: "2026-07-01", planned: 40, actual: 20 }, { month: "2026-08-01", planned: 60, actual: 30 },
    { month: "2026-09-01", planned: 80, actual: 40 }, { month: "2026-10-01", planned: 90, actual: null }, { month: "2026-11-01", planned: 100, actual: null },
  ];
  const now = new Date("2026-10-15T00:00:00.000Z");
  it("pace over the last three whole months, the finish at that pace, days after the P6 finish, the slip and the pace needed", () => {
    const f = forecastOf(curve, 45, now);
    // from the end of July (20%) to 15 Oct (45%): 25 points in 75 days → 10.15 a month; 55 left → 165 days → 29 Mar 2027
    expect(f.pacePerMonth).toBeCloseTo(10.15, 1);
    expect(f.forecastFinish).toBe("2027-03-29");
    expect(f.planFinish).toBe("2026-11-30");
    expect(f.daysLate).toBe(118); // 29 Mar 2027 against the end of 30 Nov 2026
    // the plan stood at 45 a quarter of the way through August (40 at July's end, 60 at August's): about 8 Aug → 68 days ago
    expect(f.slipDays).toBeGreaterThanOrEqual(67); expect(f.slipDays).toBeLessThanOrEqual(69);
    expect(f.neededPerMonth).toBeCloseTo(35.6, 0);
    expect(f.reason).toBeNull();
  });
  it("no progress in those months: no finish date, and the reason says so", () => {
    const flat = curve.map(p => (p.actual === null ? p : { ...p, actual: 40 }));
    const f = forecastOf(flat, 40, now);
    expect(f.forecastFinish).toBeNull(); expect(f.reason).toBe("no-progress"); expect(f.daysLate).toBeNull();
  });
  it("fewer than three months of actual: too early to forecast; no plan: no P6 finish, slip or needed pace", () => {
    expect(forecastOf(curve.slice(2), 45, now).reason).toBe("too-early");
    const f = forecastOf(curve.map(p => ({ ...p, planned: null })), 45, now);
    expect([f.planFinish, f.slipDays, f.neededPerMonth, f.daysLate]).toEqual([null, null, null, null]);
    expect(f.forecastFinish).not.toBeNull();
  });
});
