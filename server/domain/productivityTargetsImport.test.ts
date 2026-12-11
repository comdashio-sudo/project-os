import { describe, expect, it } from "vitest";
import { parseProductivityUnit, planProductivityTargets, type ProductivityTargetsContext } from "./pmcImport";

// Q-98 (2): the productivity targets file, planned without a database — what each row will do before anything is saved.
const rows = (...cells: Array<Record<string, unknown>>) => cells.map((row, index) => ({ rowNumber: index + 2, cells: row }));
const context = (extra: Partial<ProductivityTargetsContext> = {}): ProductivityTargetsContext => ({ activities: new Set(["PLS", "EXC"]), stored: new Map(), reportsWithQuantity: new Map(), ...extra });

describe("Q-98: planning a productivity targets file", () => {
  it("reads the units as the files write them, in Arabic and English, and refuses anything else", () => {
    expect(["م²", "م2", "m²", "sqm", "M2"].map(parseProductivityUnit)).toEqual(["m2", "m2", "m2", "m2", "m2"]);
    expect(["م³", "m3", "م.ط", "lm", "قطعة", "nos", "طن", "كجم", "kg"].map(parseProductivityUnit)).toEqual(["m3", "m3", "lm", "lm", "piece", "piece", "ton", "kg", "kg"]);
    expect(parseProductivityUnit("barrels")).toBeUndefined();
    expect(parseProductivityUnit("")).toBeUndefined();
  });

  it("new, modified (from → to) and unchanged; an empty target is «not set»; Arabic-Indic digits are read", () => {
    const plan = planProductivityTargets(rows({ activityCode: "PLS", measureUnit: "م²", labourTarget: "٢٫٥", equipmentTarget: "" }, { activityCode: "EXC", measureUnit: "m3", labourTarget: 9, equipmentTarget: 18 }),
      context({ stored: new Map([["EXC", { id: "e", measureUnit: "m3", labourTarget: 8, equipmentTarget: 18 }]]) }));
    expect(plan.errors).toEqual([]);
    expect(plan.creates).toEqual([{ activityCode: "PLS", measureUnit: "m2", labourTarget: 2.5, equipmentTarget: null }]);
    expect(plan.updates).toEqual([{ id: "e", activityCode: "EXC", measureUnit: "m3", labourTarget: 9, equipmentTarget: 18 }]);
    expect(plan.effects).toEqual([{ row: 2, effect: "new", key: "PLS" }, { row: 3, effect: "modified", key: "EXC", detail: "labourTarget 8 → 9" }]);
    // the stored values again: unchanged, nothing to write
    const again = planProductivityTargets(rows({ activityCode: "EXC", measureUnit: "m3", labourTarget: 8, equipmentTarget: 18 }), context({ stored: new Map([["EXC", { id: "e", measureUnit: "m3", labourTarget: 8, equipmentTarget: 18 }]]) }));
    expect(again).toMatchObject({ creates: [], updates: [], counts: { create: 0, update: 0, unchanged: 1 } });
  });

  it("NEGATIVE: unknown activity, bad unit, zero, negative or percent target, missing code, repeated activity — each refused on its row", () => {
    const plan = planProductivityTargets(rows(
      { activityCode: "NOPE", measureUnit: "m2" }, { activityCode: "PLS", measureUnit: "gallons" }, { activityCode: "EXC", measureUnit: "m3", labourTarget: 0 },
      { activityCode: "", measureUnit: "m2" }, { activityCode: "EXC", measureUnit: "m3", equipmentTarget: "-1" }, { activityCode: "TIL", measureUnit: "m2", labourTarget: "50%" },
    ), context({ activities: new Set(["PLS", "EXC", "TIL"]) }));
    expect(plan.effects.map(effect => effect.effect)).toEqual(["unmatched", "invalid", "invalid", "invalid", "duplicate", "invalid"]);
    expect(plan.creates).toEqual([]);
  });

  it("a unit change is refused from a file only when the activity already has quantities in counted reports", () => {
    const stored = new Map([["PLS", { id: "p", measureUnit: "m2" as const, labourTarget: 2, equipmentTarget: null }]]);
    expect(planProductivityTargets(rows({ activityCode: "PLS", measureUnit: "m3", labourTarget: 2 }), context({ stored, reportsWithQuantity: new Map([["PLS", 4]]) })).errors)
      .toEqual([{ rowNumber: 2, code: "PMC_PRODUCTIVITY_UNIT_CHANGE_HAS_REPORTS", field: "measureUnit", detail: "PLS: m2 → m3 (4)" }]);
    expect(planProductivityTargets(rows({ activityCode: "PLS", measureUnit: "m3", labourTarget: 2 }), context({ stored })).effects).toEqual([{ row: 2, effect: "modified", key: "PLS", detail: "measureUnit m2 → m3" }]);
  });
});
