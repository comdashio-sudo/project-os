import { describe, expect, it } from "vitest";
import { parseP6Calendar } from "./workingCalendar";
import { SYNTHETIC_CALENDAR } from "./workingCalendarFixture";
import { computeActivityPlan, plannedPercentAt, suggestActivityLinks, unitsInScope, validateActivityLinks, type PlanActivity, type PlanDefinition, type PlanUnit } from "./scheduleActivityPlan";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const FACTORS = { NOT_STARTED: 0, IN_PROGRESS: 0.5, UNDER_REVIEW: 0.9, COMPLETE: 1 };
// two zones, three blocks, four villas of two models; two sections (G01 blockwork 30 + plaster 20, G02 roof 50)
const units: PlanUnit[] = [
  { id: "u1", unitNumber: 1, modelCode: "A", blockCode: "BLK 01", zoneCode: "Z1" },
  { id: "u2", unitNumber: 2, modelCode: "A", blockCode: "BLK 01", zoneCode: "Z1" },
  { id: "u3", unitNumber: 3, modelCode: "B", blockCode: "BLK 02", zoneCode: "Z2" },
  { id: "u4", unitNumber: 4, modelCode: "B", blockCode: "BLK 03", zoneCode: "Z2" },
];
const definitions: PlanDefinition[] = ["A", "B"].flatMap(model => [
  { id: `bw-${model}`, code: "A010", name: "أعمال البلوك", nameEn: "Blockwork", groupId: "G01", modelCode: model, weightPercent: 30 },
  { id: `pl-${model}`, code: "A020", name: "اللياسة", nameEn: "Plaster", groupId: "G01", modelCode: model, weightPercent: 20 },
  { id: `rf-${model}`, code: "A030", name: "السقف", nameEn: "Roof slab", groupId: "G02", modelCode: model, weightPercent: model === "A" ? 50 : 0 },
]);
const activity = (id: string, name: string, start: string, finish: string, wbsPath = ""): PlanActivity =>
  ({ id, code: id, name, wbsPath, baselineStart: d(start), baselineFinish: d(finish), plannedStart: null, plannedFinish: null });

describe("Q-88: planned against actual for schedule activities linked to weight items and villas", () => {
  it("planned is the elapsed share of the baseline span: 0 before, linear inside, 100 from the finish, unknown without dates", () => {
    expect(plannedPercentAt(d("2026-01-01"), d("2026-01-11"), d("2025-12-31"))).toBe(0);
    expect(plannedPercentAt(d("2026-01-01"), d("2026-01-11"), d("2026-01-05"))).toBe(40);
    expect(plannedPercentAt(d("2026-01-01"), d("2026-01-11"), d("2026-01-11"))).toBe(100);
    expect(plannedPercentAt(null, d("2026-01-11"), d("2026-01-05"))).toBeNull();
  });

  it("owner's order 16-12: with the activity's P6 calendar the planned share follows its working days (the platform's one rule)", () => {
    const calendar = parseP6Calendar(SYNTHETIC_CALENDAR)!; // Sunday–Thursday 8 h, Friday and Saturday off
    const start = new Date("2026-03-05T08:00:00Z"), finish = new Date("2026-03-08T17:00:00Z"), saturdayNoon = new Date("2026-03-07T12:00:00Z");
    expect(plannedPercentAt(start, finish, saturdayNoon, calendar)).toBe(50);
    expect(plannedPercentAt(start, finish, saturdayNoon)).toBe(64.1975); // NEGATIVE: no calendar → calendar time (52 h of 81 h)
    const plan = computeActivityPlan({ activities: [{ id: "x", code: "x", name: "x", wbsPath: "", baselineStart: start, baselineFinish: finish, plannedStart: null, plannedFinish: null, calendar }],
      links: [{ activityId: "x", itemCodes: ["A010"], scope: "all", scopeValues: [], suggestedScore: null }], definitions, units: [units[0]!], statusOf: new Map(), factors: FACTORS, at: saturdayNoon });
    expect(plan.rows[0]).toMatchObject({ planned: 50, dateSource: "baseline" });
  });

  it("scope picks the villas by zone, block or number, codes compared without case or spacing", () => {
    expect(unitsInScope({ scope: "zones", scopeValues: ["z2"] }, units).map(u => u.unitNumber)).toEqual([3, 4]);
    expect(unitsInScope({ scope: "blocks", scopeValues: ["blk-01"] }, units).map(u => u.unitNumber)).toEqual([1, 2]);
    expect(unitsInScope({ scope: "units", scopeValues: ["4"] }, units).map(u => u.unitNumber)).toEqual([4]);
    expect(unitsInScope({ scope: "all", scopeValues: [] }, units)).toHaveLength(4);
  });

  it("matches a hand-worked sample: activity, section and villa rows, each planned / actual / variance", () => {
    const statusOf = new Map([
      ["u1:bw-A", "COMPLETE"], ["u2:bw-A", "IN_PROGRESS"], // Z1 blockwork: (30×1 + 30×0.5) / 60 = 75%
      ["u3:bw-B", "COMPLETE"], ["u4:bw-B", "COMPLETE"], ["u3:pl-B", "IN_PROGRESS"], // Z2 blockwork+plaster: (30+30+20×0.5+0) / 100 = 70%
      ["u1:rf-A", "COMPLETE"], // roof, all villas: only model A weighs: 50×1 / (50+50) = 50%
    ]);
    const at = d("2026-01-06"); // 50% through Jan 1 → Jan 11, 25% through Jan 1 → Jan 21, 100% for one that finished Jan 5
    const out = computeActivityPlan({
      activities: [
        activity("BW-Z1", "Blockwork Zone 1", "2026-01-01", "2026-01-05"),
        activity("BWPL-Z2", "Blockwork & plaster Zone 2", "2026-01-01", "2026-01-11"),
        activity("RF-ALL", "Roof slab", "2026-01-01", "2026-01-21"),
        activity("UNLINKED", "Site cleaning", "2026-01-01", "2026-01-21"),
        activity("EMPTY", "Roof slab Zone 2", "2026-01-01", "2026-01-21"),
      ],
      links: [
        { activityId: "BW-Z1", itemCodes: ["A010"], scope: "zones", scopeValues: ["Z1"], suggestedScore: null },
        { activityId: "BWPL-Z2", itemCodes: ["A010", "A020"], scope: "zones", scopeValues: ["Z2"], suggestedScore: null },
        { activityId: "RF-ALL", itemCodes: ["A030"], scope: "all", scopeValues: [], suggestedScore: null },
        { activityId: "EMPTY", itemCodes: ["A030"], scope: "zones", scopeValues: ["Z2"], suggestedScore: null }, // model B roof weighs 0
      ],
      definitions, units, statusOf, factors: FACTORS, at,
    });
    const row = (id: string) => out.rows.find(r => r.activityId === id)!;
    expect(row("BW-Z1")).toMatchObject({ planned: 100, actual: 75, variance: -25, units: 2, weight: 60, reason: null, dateSource: "baseline" });
    expect(row("BWPL-Z2")).toMatchObject({ planned: 50, actual: 70, variance: 20, units: 2, weight: 100 });
    expect(row("RF-ALL")).toMatchObject({ planned: 25, actual: 50, variance: 25, units: 4, weight: 100 });
    expect(row("UNLINKED")).toMatchObject({ reason: "NOT_LINKED", planned: null, actual: null });
    expect(row("EMPTY")).toMatchObject({ reason: "NO_WEIGHT", units: 2 });
    // section G01 = BW-Z1 (w 60, planned 100, earned 45) + BWPL-Z2 (w 100, planned 50, earned 70): planned (6000+5000)/160 = 68.75, actual 115/160 = 71.875
    expect(out.sections.find(s => s.key === "G01")).toMatchObject({ planned: 68.75, actual: 71.875, variance: 3.125, weight: 160, activities: 2 });
    expect(out.sections.find(s => s.key === "G02")).toMatchObject({ planned: 25, actual: 50, variance: 25, weight: 100, activities: 1 });
    // villa 1 = blockwork (w 30, planned 100, earned 30) + roof (w 50, planned 25, earned 50): planned (3000+1250)/80 = 53.125, actual 80/80 = 100
    expect(out.villas.find(v => v.key === "1")).toMatchObject({ planned: 53.125, actual: 100, variance: 46.875, weight: 80, activities: 2 });
    // villa 4 = blockwork + plaster (w 50, planned 50, earned 30): actual 60, variance +10 (its roof weighs 0 on model B)
    expect(out.villas.find(v => v.key === "4")).toMatchObject({ planned: 50, actual: 60, variance: 10, weight: 50, activities: 1 });
    expect(out.readiness).toEqual({ activities: 5, linked: 4, computed: 3, byReason: { NOT_LINKED: 1, NO_DATES: 0, NO_UNITS: 0, NO_WEIGHT: 1 } });
    expect(out.overlaps).toBe(0);
  });

  it("names what cannot be computed — no dates, no villa in scope — and reports a villa × item counted by two activities", () => {
    const noDates: PlanActivity = { id: "X", code: "X", name: "x", wbsPath: "", baselineStart: null, baselineFinish: null, plannedStart: null, plannedFinish: null };
    const current: PlanActivity = { id: "C", code: "C", name: "c", wbsPath: "", baselineStart: null, baselineFinish: null, plannedStart: d("2026-01-01"), plannedFinish: d("2026-01-11") };
    const out = computeActivityPlan({
      activities: [noDates, current, activity("Y", "y", "2026-01-01", "2026-01-11"), activity("Z", "z", "2026-01-01", "2026-01-11")],
      links: [
        { activityId: "X", itemCodes: ["A010"], scope: "all", scopeValues: [], suggestedScore: null },
        { activityId: "C", itemCodes: ["A010"], scope: "units", scopeValues: ["1"], suggestedScore: null },
        { activityId: "Y", itemCodes: ["A010"], scope: "blocks", scopeValues: ["BLK 99"], suggestedScore: null },
        { activityId: "Z", itemCodes: ["A010"], scope: "units", scopeValues: ["1"], suggestedScore: null },
      ],
      definitions, units, statusOf: new Map(), factors: FACTORS, at: d("2026-01-06"),
    });
    expect(out.rows.find(r => r.activityId === "X")).toMatchObject({ reason: "NO_DATES", planned: null });
    expect(out.rows.find(r => r.activityId === "C")).toMatchObject({ reason: null, planned: 50, actual: 0, variance: -50, dateSource: "current" });
    expect(out.rows.find(r => r.activityId === "Y")).toMatchObject({ reason: "NO_UNITS" });
    expect(out.overlaps).toBe(1); // villa 1 × blockwork in C and Z (X carries no dates: its cells still count as covered)
  });

  it("suggests the item by name and the block or zone named in the activity, never by a code that only starts the same", () => {
    const s = suggestActivityLinks([
      activity("1", "Blockwork BLK 02", "2026-01-01", "2026-01-02"),
      activity("2", "Plaster", "2026-01-01", "2026-01-02", "Zone Z2 / finishes"),
      activity("3", "Mobilisation", "2026-01-01", "2026-01-02"),
      activity("4", "Roof slab BLK 033", "2026-01-01", "2026-01-02"),
    ], definitions, units);
    expect(s.find(x => x.activityId === "1")).toMatchObject({ itemCodes: ["A010"], scope: "blocks", scopeValues: ["BLK 02"] });
    expect(s.find(x => x.activityId === "2")).toMatchObject({ itemCodes: ["A020"], scope: "zones", scopeValues: ["Z2"] });
    expect(s.find(x => x.activityId === "3")).toBeUndefined();
    expect(s.find(x => x.activityId === "4")).toMatchObject({ itemCodes: ["A030"], scope: "all", scopeValues: [] });
  });

  it("refuses unknown activities, items and scope values, and a scope without values", () => {
    const issues = validateActivityLinks([
      { activityId: "nope", itemCodes: ["A010"], scope: "all", scopeValues: [] },
      { activityId: "a", itemCodes: ["A999"], scope: "blocks", scopeValues: ["BLK 09"] },
      { activityId: "a", itemCodes: ["A010"], scope: "zones", scopeValues: [] },
      { activityId: "a", itemCodes: [], scope: "zones", scopeValues: [] },
    ], { activityIds: new Set(["a"]), definitions, units });
    expect(issues).toEqual([
      { activityId: "nope", problem: "UNKNOWN_ACTIVITY" },
      { activityId: "a", problem: "UNKNOWN_ITEM", value: "A999" },
      { activityId: "a", problem: "UNKNOWN_SCOPE_VALUE", value: "BLK 09" },
      { activityId: "a", problem: "SCOPE_VALUES_REQUIRED" },
    ]);
  });
});

describe("owner's order 14-12 (الأصالة): no weight counted twice, coverage said, suggestion by code", () => {
  const at = d("2026-01-06");
  // two activities both cover villa 1 × blockwork (A010): «BLK 01 blockwork» (block) and «Villa 1 blockwork» (one villa)
  const acts = [activity("P-1", "Blockwork BLK 01", "2026-01-01", "2026-01-11"), activity("P-2", "Blockwork villa 1", "2026-01-01", "2026-01-11")];
  const links = [
    { activityId: "P-1", itemCodes: ["A010"], scope: "blocks" as const, scopeValues: ["BLK 01"], suggestedScore: null },
    { activityId: "P-2", itemCodes: ["A010"], scope: "units" as const, scopeValues: ["1"], suggestedScore: null },
  ];
  const statusOf = new Map([["u1:bw-A", "COMPLETE"]]);
  const plan = computeActivityPlan({ activities: acts, links, definitions, units, statusOf, factors: FACTORS, at });
  it("each activity keeps its own scope, but the shared villa × item carries its weight ONCE in the totals", () => {
    expect(plan.rows.find(r => r.activityId === "P-1")).toMatchObject({ weight: 60, actual: 50 }); // villas 1 and 2 × 30
    expect(plan.rows.find(r => r.activityId === "P-2")).toMatchObject({ weight: 30, actual: 100 });
    expect(plan.overlaps).toBe(1);
    expect(plan.coverage.overlapPairs).toEqual([{ activityIds: ["P-1", "P-2"], cells: 1 }]);
    // section G01 total = the two cells once: 30 + 30 = 60 (not 90); earned = villa 1's 30 → 50%
    expect(plan.sections.find(s => s.key === "G01")).toMatchObject({ weight: 60, actual: 50, planned: 50 });
    expect(plan.villas.find(v => v.key === "1")).toMatchObject({ weight: 30, actual: 100 });
    expect(plan.linkedScope).toEqual({ planned: 50, actual: 50, variance: 0, weight: 60 });
  });
  it("coverage: the share of the project's whole weight the links reach, and the items left out — a partial figure is never the project's", () => {
    // whole project: model A villas 1,2 × (30+20+50) = 200, model B villas 3,4 × (30+20) = 100 → 300; covered = 60
    expect(plan.coverage).toMatchObject({ totalWeight: 300, coveredWeight: 60, percent: 20 });
    expect(plan.coverage.excludedItems).toEqual([{ code: "A010", weight: 60 }, { code: "A020", weight: 80 }, { code: "A030", weight: 100 }]);
  });
  it("suggestion by code first (score 1), the scope from the block in the activity's name; by name otherwise", () => {
    const suggestions = suggestActivityLinks([activity("S-1", "A020 BLK 02 works", "2026-01-01", "2026-01-11"), activity("S-2", "Roof slab", "2026-01-01", "2026-01-11")], definitions, units);
    expect(suggestions.find(s => s.activityId === "S-1")).toMatchObject({ itemCodes: ["A020"], scope: "blocks", scopeValues: ["BLK 02"], score: 1, by: "code" });
    expect(suggestions.find(s => s.activityId === "S-2")).toMatchObject({ itemCodes: ["A030"], by: "name" });
  });
  it("NEGATIVE: with no link nothing is covered and no linked-scope figure is made", () => {
    const none = computeActivityPlan({ activities: acts, links: [], definitions, units, statusOf, factors: FACTORS, at });
    expect(none.coverage).toMatchObject({ coveredWeight: 0, percent: 0 }); expect(none.linkedScope).toBeNull();
  });
});
