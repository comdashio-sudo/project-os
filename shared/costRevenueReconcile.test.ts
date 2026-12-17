import { describe, expect, it } from "vitest";
import { compareTotals, normalizeKey, reconcile, toHalalas } from "./costRevenueReconcile";

// Synthetic data only: invented codes and names, never the owner's files.
const wbs = [
  { code: "1.1", name: "أعمال الحفر", amount: 100.1 },
  { code: "1.2", name: "الخرسانة العادية", amount: 200.2 },
  { code: "2.1", name: "Precast Walls", amount: 300 },
  { code: "2.2", name: "Precast Walls", amount: 50 },
];

describe("normalizeKey", () => {
  it("ignores case, spaces, Arabic digits, diacritics and letter variants", () => {
    expect(normalizeKey("  ١.١ ")).toBe("1 1");
    expect(normalizeKey("أَعمال")).toBe(normalizeKey("اعمال"));
    expect(normalizeKey("PRECAST  walls")).toBe("precast walls");
    expect(normalizeKey(null)).toBe("");
  });
});

describe("reconcile", () => {
  it("matches by code first, then by name; flags ambiguous, unmatched and contested rows", () => {
    const r = reconcile(wbs, [
      { code: "1.1", name: "x", cost: 100.1, cumulativeRevenue: 10 },
      { code: null, name: "الخرسانة العادية", cost: 200.2 },
      { code: null, name: "precast walls", cost: 350 },
      { code: "9.9", name: "غير موجود", cost: 5 },
      { code: "1.1", name: "dup", cost: 1 },
    ]);
    expect(r.lines.map(l => l.kind)).toEqual(["unique", "unique", "ambiguous", "unmatched", "unique"]);
    expect(r.lines[1]!.by).toBe("name");
    expect(r.lines[0]!.contested && r.lines[4]!.contested).toBe(true);
    expect(r.totals.unique).toBe(3);
    expect(r.totals.settledCost).toBe(200.2);
    expect(r.totals.heldCost).toBe(456.1);
    expect(r.totals.referenceCost).toBe(656.3);
  });
  it("adds money without float drift and reports the difference", () => {
    const r = reconcile([{ code: "a", name: "a", amount: 0.1 }, { code: "b", name: "b", amount: 0.2 }], [{ code: "a", name: "a", cost: 0.3 }]);
    expect(r.totals.wbsTotal).toBe(0.3);
    expect(r.difference.difference).toBe(0);
    expect(toHalalas(0.1 + 0.2)).toBe(30);
  });
  it("compareTotals: signed difference and percent of the reference; null percent for a zero reference", () => {
    expect(compareTotals(90, 100)).toMatchObject({ difference: 10, percentOfReference: 10 });
    expect(compareTotals(110, 100).difference).toBe(-10);
    expect(compareTotals(5, 0).percentOfReference).toBeNull();
  });
});
