import { describe, expect, it } from "vitest";
import { siteMap, type PmcCell, type PmcDataset, type PmcDefinition, type PmcUnit } from "./pmcScreens";

// Owner's order 13-12 14:31 (the villa-status filter): a villa is «not started» only at exactly 0%, «complete» only at exactly 100%, and a villa nobody has
// updated is «no data» — never «not started». The class is read from the exact progress, before it is rounded for display.
const def = (id: string, code: string, weightPercent: number, modelCode = "A"): PmcDefinition => ({ id, modelCode, code, name: `Item ${code}`, weightPercent, groupCode: "G", groupName: "Group", stageCode: "S", stageName: "Stage" });
const unit = (n: number, modelCode = "A"): PmcUnit => ({ id: `u${n}`, number: n, modelCode, weight: 1, zoneCode: "Z1", blockCode: "B1" });
const cell = (unitId: string, definitionId: string, status: PmcCell["status"]): PmcCell => ({ id: `${unitId}-${definitionId}`, unitId, definitionId, status, verificationStatusId: null, assignedUserId: null, lastChangedAt: new Date("2026-12-01T00:00:00Z") });
const dataset = (cells: PmcCell[], units: PmcUnit[], definitions: PmcDefinition[]): PmcDataset => ({ now: new Date("2026-12-13T12:00:00Z"), factors: { NOT_STARTED: 0, IN_PROGRESS: 0, UNDER_REVIEW: 0, COMPLETE: 1 }, units, definitions, cells, history: [], verification: [], requests: [], baselines: new Map(), people: new Map(), sources: [] });

describe("the status class of each villa (exact progress, not the rounded figure)", () => {
  const defs = [def("a1", "A1", 1), def("a2", "A2", 49), def("a3", "A3", 49.9), def("a4", "A4", 0.1)];
  const units = [1, 2, 3, 4, 5, 6].map(n => unit(n));
  const all = (unitId: string, done: string[]) => defs.map(d => cell(unitId, d.id, done.includes(d.id) ? "COMPLETE" : "NOT_STARTED"));
  const cells = [
    // villa 1: no cell at all → no data
    ...all("u2", []),                                 // 0%   → not started
    ...all("u3", ["a1"]),                             // 1%   → in progress
    ...all("u4", ["a1", "a2"]),                       // 50%  → in progress
    ...all("u5", ["a1", "a2", "a3"]),                 // 99.9% → in progress
    ...all("u6", ["a1", "a2", "a3", "a4"]),           // 100% → complete
  ];
  const rows = siteMap(dataset(cells, units, defs));
  const stateOf = (n: number) => rows.find(row => row.unitNumber === n)!.progressState;

  it("0%, 1%, 50%, 99.9%, 100% and «no data» each land in their own class", () => {
    expect([1, 2, 3, 4, 5, 6].map(stateOf)).toEqual(["no_data", "not_started", "in_progress", "in_progress", "in_progress", "complete"]);
  });

  it("a villa with no update is «no data», not 0% — the same figure on screen, a different class", () => {
    expect(rows.find(row => row.unitNumber === 1)!.overallPercent).toBe(0);
    expect(rows.find(row => row.unitNumber === 2)!.overallPercent).toBe(0);
    expect(stateOf(1)).not.toBe(stateOf(2));
  });

  it("99.996% shows as 100 after rounding but is still in progress; 100% is complete", () => {
    const tight = [def("b1", "B1", 99.996, "B"), def("b2", "B2", 0.004, "B")];
    const result = siteMap(dataset([cell("u1", "b1", "COMPLETE"), cell("u1", "b2", "NOT_STARTED"), cell("u2", "b1", "COMPLETE"), cell("u2", "b2", "COMPLETE")], [unit(1, "B"), unit(2, "B")], tight));
    expect(result.map(row => row.progressState)).toEqual(["in_progress", "complete"]);
  });
});
