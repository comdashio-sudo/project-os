import { describe, expect, it } from "vitest";
import { compareTotals, normalizeKey, reconcile, sectionNamesParent, toHalalas } from "./costRevenueReconcile";
import { reviewLines } from "./costRevenueImport";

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

// The «Walls» case: one cost line whose name matches several WBS items, settled by the line's section against the candidates' parents. Synthetic names only.
describe("tie-break by section", () => {
  const painting = { code: "S.09", name: "Painting" }; const masonry = { code: "S.04", name: "Masonry" };
  const wbs = [
    { code: "S.09", name: "Painting", amount: 0 }, { code: "S.04", name: "Masonry", amount: 0 },
    { code: "S.09.1", name: "Walls", amount: 0, parent: painting }, { code: "S.04.1", name: "Walls", amount: 0, parent: masonry },
  ];

  it("the section names a parent by whole words, generic words aside", () => {
    expect(sectionNamesParent("Painting Works", painting)).toBe(true);
    expect(sectionNamesParent("أعمال الدهانات", { code: "D", name: "الدهانات" })).toBe(true);
    expect(sectionNamesParent("Painting Works", masonry)).toBe(false);
    expect(sectionNamesParent("Painting Works", { code: "P", name: "Paint" })).toBe(false); // a whole word, never a part
    expect(sectionNamesParent("Works", painting)).toBe(false); // only generic words: names nothing
    expect(sectionNamesParent("Painting Works", null)).toBe(false);
  });

  it("POSITIVE: «Walls» under «Painting Works» goes to the Walls under Painting, and the review asks a person to confirm (never ready)", () => {
    const result = reconcile(wbs, [{ name: "Walls", cost: 10, section: "Painting Works" }]);
    expect(result.lines[0]).toMatchObject({ kind: "unique", by: "name", tieBrokenBy: "section", candidates: [{ code: "S.09.1" }] });
    const review = reviewLines([{ rowKey: "walls#1", kind: "non_precast", originalItem: "Walls", amountHalalas: 1000, matchStatus: "unique", repeatedInFile: false, proposedWbs: { id: "w9", name: "Walls" }, tieBrokenBy: "section" }], [{ id: "w9", parentId: "p9" }]);
    expect(review.get("walls#1")).toMatchObject({ status: "needs_confirmation", reason: "SECTION_TIE_BREAK" });
  });

  it("NEGATIVE: no section, a section naming neither or both parents, keep it ambiguous; two lines that end on the same item are contested", () => {
    expect(reconcile(wbs, [{ name: "Walls", cost: 10 }]).lines[0]).toMatchObject({ kind: "ambiguous", candidates: [{}, {}] });
    expect(reconcile(wbs, [{ name: "Walls", cost: 10, section: "Electrical Works" }]).lines[0]!.kind).toBe("ambiguous");
    expect(reconcile(wbs, [{ name: "Walls", cost: 10, section: "Painting and Masonry" }]).lines[0]!.kind).toBe("ambiguous"); // names both
    const twice = reconcile(wbs, [{ name: "Walls", cost: 10, section: "Painting Works" }, { name: "Walls", cost: 5, section: "Painting" }]);
    expect(twice.lines.map(line => line.contested)).toEqual([true, true]);
  });
});
