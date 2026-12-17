import { describe, expect, it } from "vitest";
import { currentActivityOf, progressBoard, siteMap, unitProgressOf, type PmcCell, type PmcDataset, type PmcDefinition, type PmcUnit } from "./pmcScreens";

// Q-83 (4): pmc.siteMap took ~17 s on the owner's shape (1,230 villas × ~30 activities): every villa scanned every cell of the project three times.
// A synthetic project of that shape: 7 models, 30 activities each, 1,230 villas, every villa's first k activities complete.
function ownerShaped(): PmcDataset {
  const models = ["A", "B", "C", "D", "E", "F", "G"];
  const definitions: PmcDefinition[] = models.flatMap(model => Array.from({ length: 30 }, (_, i) => ({ id: `${model}-d${i}`, modelCode: model, code: `ACT-${i + 1}`, name: `Activity ${i + 1}`, weightPercent: 100 / 30, groupCode: `G${(i % 12) + 1}`, groupName: `Group ${(i % 12) + 1}`, stageCode: "S", stageName: "Stage" })));
  const units: PmcUnit[] = Array.from({ length: 1230 }, (_, i) => ({ id: `u${i + 1}`, number: i + 1, modelCode: models[i % models.length]!, weight: 1, zoneCode: "Z1", blockCode: `BLK ${Math.floor(i / 22) + 1}` }));
  const cells: PmcCell[] = units.flatMap((unit, i) => Array.from({ length: (i * 7) % 31 }, (_, k) => ({ id: `${unit.id}-c${k}`, unitId: unit.id, definitionId: `${unit.modelCode}-d${k}`, status: "COMPLETE" as const, verificationStatusId: null, assignedUserId: null, lastChangedAt: new Date("2026-11-01T00:00:00Z") })));
  return { now: new Date("2026-12-03T12:00:00Z"), factors: { NOT_STARTED: 0, IN_PROGRESS: 0, UNDER_REVIEW: 0, COMPLETE: 1 }, units, definitions, cells, history: [], verification: [], requests: [], baselines: new Map(), people: new Map(), sources: [] };
}

/** Counts the passes over an array: every iterator and every callback-taking method call is one pass. */
function counted<T>(items: T[]) {
  const passes = { count: 0 };
  const proxy = new Proxy(items, { get(target, prop, receiver) {
    if (prop === Symbol.iterator || ["filter", "map", "forEach", "find", "some", "every", "reduce", "flatMap", "findIndex"].includes(prop as string)) passes.count += 1;
    return Reflect.get(target, prop, receiver);
  } });
  return { proxy, passes };
}

describe("Q-83 (4) the site map reads each villa's statuses from one pass over the cells", () => {
  it("1,230 villas: the cells are walked once, not once per villa (the old code walked them 3,690 times); every villa's numbers unchanged", () => {
    const base = ownerShaped();
    const reference = siteMap(base);
    const { proxy, passes } = counted(base.cells);
    const ds = { ...base, cells: proxy };
    const started = performance.now();
    const map = siteMap(ds);
    const elapsed = performance.now() - started;
    expect(passes.count).toBeLessThanOrEqual(2); // the index (one pass) and the activity lookup (one pass)
    expect(map).toEqual(reference);
    expect(map).toHaveLength(1230);
    expect(elapsed).toBeLessThan(2000); // ~0.1 s here; the old code took several seconds
  });

  it("a villa's progress and its current activity are what the cells say: the last cell of a pair wins, groups and codes in numeric order (G2 before G10)", () => {
    const definitions: PmcDefinition[] = [
      { id: "a", modelCode: "M", code: "X-10", name: "Ten", weightPercent: 50, groupCode: "G10", groupName: "G10", stageCode: "S", stageName: "S" },
      { id: "b", modelCode: "M", code: "X-2", name: "Two", weightPercent: 30, groupCode: "G2", groupName: "G2", stageCode: "S", stageName: "S" },
      { id: "c", modelCode: "M", code: "X-1", name: "One", weightPercent: 20, groupCode: "G2", groupName: "G2", stageCode: "S", stageName: "S" },
    ];
    const unit: PmcUnit = { id: "u1", number: 1, modelCode: "M", weight: 1, zoneCode: "Z", blockCode: "B" };
    const cell = (definitionId: string, status: PmcCell["status"], id: string): PmcCell => ({ id, unitId: "u1", definitionId, status, verificationStatusId: null, assignedUserId: null, lastChangedAt: new Date("2026-11-01T00:00:00Z") });
    const ds: PmcDataset = { ...ownerShaped(), units: [unit], definitions, cells: [cell("c", "NOT_STARTED", "1"), cell("c", "COMPLETE", "2"), cell("b", "COMPLETE", "3")] };
    expect(unitProgressOf(ds, unit)).toBe(50); // X-1 (20, the later cell: complete) + X-2 (30)
    expect(currentActivityOf(ds, unit)).toEqual({ code: "X-10", name: "Ten" }); // G2's X-1 and X-2 done, so G10's X-10
    // NEGATIVE: a dataset with other cells is not answered from the first one's index
    const other = { ...ds, cells: [cell("c", "COMPLETE", "1")] };
    expect(unitProgressOf(other, unit)).toBe(20);
    expect(currentActivityOf(other, unit)).toEqual({ code: "X-2", name: "Two" });
  });

  it("the progress board over 1,230 villas walks the cells a bounded number of times, not once per villa", () => {
    const base = ownerShaped();
    const { proxy, passes } = counted(base.cells);
    progressBoard({ ...base, cells: proxy });
    expect(passes.count).toBeLessThan(50);
  });
});
