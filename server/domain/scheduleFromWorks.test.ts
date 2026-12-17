import { describe, expect, it } from "vitest";
import { calculateProjectProgress, calculateUnitProgress } from "./pmc";
import { computeLinkedProgress, planWorksUpdate, type WorksCell, type WorksDefinition, type WorksUnit } from "./scheduleFromWorks";

// The owner's order 17-12: an aggregate P6 activity («blockwork, every villa») computed from every villa of its scope, and the schedule updated from it.
// Synthetic data only, worked by hand in the comments.
const factors = { NOT_STARTED: 0, IN_PROGRESS: 0.5, UNDER_REVIEW: 0.8, COMPLETE: 1 };
// four villas: 1 and 2 in block B1 (model C), 3 in block B2 (model C, weighs 2), 4 in block B2 (model D)
const units: WorksUnit[] = [
  { id: "u1", unitNumber: 1, modelCode: "C", blockCode: "B1", zoneCode: "Z1", unitWeight: 1 },
  { id: "u2", unitNumber: 2, modelCode: "C", blockCode: "B1", zoneCode: "Z1", unitWeight: 1 },
  { id: "u3", unitNumber: 3, modelCode: "C", blockCode: "B2", zoneCode: "Z2", unitWeight: 2 },
  { id: "u4", unitNumber: 4, modelCode: "D", blockCode: "B2", zoneCode: "Z2", unitWeight: 1 },
];
// model C: blockwork 60 + plaster 40 = 100; model D: blockwork 30 + plaster 70 = 100 (the same item weighs differently per model)
const definitions: WorksDefinition[] = [
  { id: "c-bw", code: "BW", modelCode: "C", weightPercent: 60 }, { id: "c-pl", code: "PL", modelCode: "C", weightPercent: 40 },
  { id: "d-bw", code: "BW", modelCode: "D", weightPercent: 30 }, { id: "d-pl", code: "PL", modelCode: "D", weightPercent: 70 },
];
const d = (iso: string) => new Date(`${iso}T09:00:00Z`);
const cells = new Map<string, WorksCell>([
  ["u1:c-bw", { status: "COMPLETE", changedAt: d("2026-03-10") }], ["u1:c-pl", { status: "IN_PROGRESS", changedAt: d("2026-04-02") }],
  ["u2:c-bw", { status: "IN_PROGRESS", changedAt: d("2026-03-05") }],
  ["u3:c-bw", { status: "COMPLETE", changedAt: null }], // imported without an execution date
  ["u4:d-bw", { status: "COMPLETE", changedAt: d("2026-03-20") }], ["u4:d-pl", { status: "COMPLETE", changedAt: d("2026-04-15") }],
]);
const run = (links: Parameters<typeof computeLinkedProgress>[0]["links"], cellOf = cells) =>
  computeLinkedProgress({ activityIds: links.map(link => link.activityId), links, units, definitions, cellOf, factors });

describe("computeLinkedProgress: an aggregate activity over every villa of its scope", () => {
  it("blockwork on every villa: Σ villa weight × item weight × factor ÷ Σ villa weight × item weight", () => {
    // earned: u1 1×60×1 = 60, u2 1×60×0.5 = 30, u3 2×60×1 = 120, u4 1×30×1 = 30 → 240; weight: 60 + 60 + 120 + 30 = 270 → 88.8889%
    const [row] = run([{ activityId: "bw", itemCodes: ["BW"], scope: "all", scopeValues: [] }]);
    expect(row).toMatchObject({ percent: 88.8889, reason: null, units: 4, cells: 4, startedCells: 4, undatedCells: 1 });
    // the dates come only from dated cells: earliest 03-05 (u2), latest 03-20 (u4); u3's has none
    expect(row.firstChange?.toISOString().slice(0, 10)).toBe("2026-03-05");
    expect(row.lastChange?.toISOString().slice(0, 10)).toBe("2026-03-20");
  });

  it("scope by block: blockwork in B2 only — (2×60×1 + 1×30×1) ÷ (120 + 30) = 100%", () => {
    const [row] = run([{ activityId: "bw-b2", itemCodes: ["BW"], scope: "blocks", scopeValues: ["b-2"] }]);
    expect(row).toMatchObject({ percent: 100, units: 2, cells: 2 });
  });

  it("model-specific weights: plaster in B2 — u3 (model C, 2×40, not started) and u4 (model D, 1×70, complete) → 70 ÷ 150 = 46.6667%", () => {
    const [row] = run([{ activityId: "pl-b2", itemCodes: ["pl"], scope: "blocks", scopeValues: ["B2"] }]);
    expect(row).toMatchObject({ percent: 46.6667, units: 2, cells: 2, startedCells: 1 });
  });

  it("linked to every item of every villa: equals the progress board's actual (villa progress weighted by villa weight)", () => {
    const [row] = run([{ activityId: "all", itemCodes: ["BW", "PL"], scope: "all", scopeValues: [] }]);
    const villaPercent = units.map(unit => calculateUnitProgress({ activities: definitions.filter(definition => definition.modelCode === unit.modelCode).map(definition => {
      const status = (cells.get(`${unit.id}:${definition.id}`)?.status ?? "NOT_STARTED") as keyof typeof factors;
      return { weightPercent: definition.weightPercent, status };
    }), statusFactors: factors }));
    const board = calculateProjectProgress(units.map((unit, index) => ({ progressPercent: villaPercent[index], unitWeight: unit.unitWeight })));
    // villas: 80, 30, 60, 100 → (80 + 30 + 2×60 + 100) ÷ 5 = 66%
    expect(board).toBe(66);
    expect(row.percent).toBe(66);
  });

  it("NEGATIVE: what cannot be computed is named — NOT_LINKED, NO_UNITS, NO_WEIGHT — never 0", () => {
    const rows = computeLinkedProgress({
      activityIds: ["none", "empty", "nowhere", "weightless"],
      links: [{ activityId: "empty", itemCodes: [], scope: "all", scopeValues: [] }, { activityId: "nowhere", itemCodes: ["BW"], scope: "zones", scopeValues: ["Z9"] }, { activityId: "weightless", itemCodes: ["XX"], scope: "all", scopeValues: [] }],
      units, definitions, cellOf: cells, factors,
    });
    expect(rows.map(row => [row.reason, row.percent])).toEqual([["NOT_LINKED", null], ["NOT_LINKED", null], ["NO_UNITS", null], ["NO_WEIGHT", null]]);
  });

  it("a linked activity with no cell yet reads 0% (a real zero: its items weigh something and nothing started)", () => {
    const [row] = run([{ activityId: "bw", itemCodes: ["BW"], scope: "all", scopeValues: [] }], new Map());
    expect(row).toMatchObject({ percent: 0, reason: null, startedCells: 0, firstChange: null, lastChange: null });
  });
});

describe("planWorksUpdate: what writing the works' percent into the schedule changes", () => {
  const activity = (id: string, over: Partial<Parameters<typeof planWorksUpdate>[0][number]> = {}) => ({ id, code: id.toUpperCase(), name: `Activity ${id}`, percentComplete: 0, status: "not_started", actualStart: null, actualFinish: null, ...over });
  const linked = (activityId: string, percent: number | null, first: string | null = "2026-03-05", last: string | null = "2026-04-15") =>
    ({ activityId, percent, reason: percent === null ? "NOT_LINKED" as const : null, units: 4, cells: 4, startedCells: 1, undatedCells: 0, firstChange: first ? d(first) : null, lastChange: last ? d(last) : null });

  it("status from the percent, actual dates only where empty and the works give one", () => {
    const { changes, summary } = planWorksUpdate(
      [activity("a"), activity("b", { percentComplete: 40, status: "in_progress", actualStart: d("2026-02-01") }), activity("c"), activity("e", { percentComplete: 10, status: "in_progress", actualStart: d("2026-02-01") })],
      [linked("a", 100), linked("b", 55.5), linked("c", 0), linked("e", 0)],
    );
    const of = (id: string) => changes.find(change => change.activityId === id)!;
    expect(of("a")).toMatchObject({ from: 0, to: 100, delta: 100, statusTo: "completed", skip: null });
    expect(of("a").actualStartTo?.toISOString().slice(0, 10)).toBe("2026-03-05");
    expect(of("a").actualFinishTo?.toISOString().slice(0, 10)).toBe("2026-04-15");
    // already started: its start is kept (not overwritten), it is not finished, so no finish date
    // written to two decimals (the schedule's column)
    expect(planWorksUpdate([activity("r")], [linked("r", 30.6818)]).changes[0]).toMatchObject({ to: 30.68 });
    expect(of("b")).toMatchObject({ to: 55.5, delta: 15.5, statusTo: "in_progress", actualStartTo: null, actualFinishTo: null, skip: null });
    // 0 and nothing in the schedule: unchanged
    expect(of("c")).toMatchObject({ statusTo: "not_started", skip: "UNCHANGED" });
    // 0 on an activity the schedule says started: stays in progress, its percent goes down (shown as lowered)
    expect(of("e")).toMatchObject({ to: 0, delta: -10, statusTo: "in_progress", skip: null });
    expect(summary).toMatchObject({ toUpdate: 3, completing: 1, starting: 1, lowered: 1, skipped: { UNCHANGED: 1, FINISHED_IN_SCHEDULE: 0 } });
  });

  it("NEGATIVE: a finished activity is never reopened; no dated change leaves the date empty (and says so); not computed is counted by reason", () => {
    const { changes, summary } = planWorksUpdate(
      [activity("f", { percentComplete: 100, status: "completed", actualStart: d("2026-01-01"), actualFinish: d("2026-02-01") }), activity("g"), activity("h")],
      [linked("f", 80), linked("g", 100, null, null), linked("h", null)],
    );
    expect(changes.find(change => change.activityId === "f")).toMatchObject({ skip: "FINISHED_IN_SCHEDULE" });
    expect(changes.find(change => change.activityId === "g")).toMatchObject({ statusTo: "completed", actualStartTo: null, actualFinishTo: null, startUndated: true, finishUndated: true, skip: null });
    expect(changes.some(change => change.activityId === "h")).toBe(false);
    expect(summary.notComputed).toEqual({ NOT_LINKED: 1, NO_UNITS: 0, NO_WEIGHT: 0 });
    expect(summary.toUpdate).toBe(1);
  });
});
