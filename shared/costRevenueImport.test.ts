import { describe, expect, it } from "vitest";
import { diffAgainstSaved, parseCostSheet, reviewLines, verifyTotals, type ParsedCostSheet, type ReviewInput } from "./costRevenueImport";

// An invented sheet of the same shape as the owner's layout (no real figure, name or project): B = section / short item, C = description, D..G = qty, unit, rate, amount, P = cumulative revenue.
const row = (cells: Record<string, unknown>) => { const out: unknown[] = Array(16).fill(null); for (const [letter, value] of Object.entries(cells)) out[letter.charCodeAt(0) - 65] = value; return out; };
const sheet = (overrides: { amountOfB?: number } = {}) => [
  row({}), row({ F: 9999 }), row({}),
  row({ D: "Sample works - NON PRECAST", I: "Previous", O: "Cummulative" }),
  row({ B: "SN", C: "DESCRIPTION", D: "QTY", E: "UNIT", F: "UNIT RATE", G: "AMOUNT", J: "Revenue", P: "Revenue" }),
  row({ C: "Works" }),
  row({ B: "Earth Works", G: 0, P: 0 }),
  row({ C: "Excavation", D: 100, E: "m3", F: 10.005, G: 1000.5, P: 1000.5 }),
  row({ C: "Backfill", D: 10, E: "m3", F: 20.0033, G: 200.033, P: 100 }),
  row({ B: "Finishes", G: 0 }),
  row({ C: "Backfill", D: 1, E: "nos", F: 50, G: overrides.amountOfB ?? 50.004, P: 0 }),
  row({ B: "Supervision", D: 1, E: "nos", F: 0, G: 0, P: 0 }),
  row({ G: 1250.537, P: 1100.5 }), // total row
  row({}),
  row({ F: "This should be the value for non-precast :", G: 1300 }),
  row({ G: 49.463 }),
  row({ G: 2000 }), // the precast single total
  row({ G: 3250.537 }), // the grand total
];
const ok = (value: ParsedCostSheet) => { if (!value.ok) throw new Error(value.error); return value; };

describe("parseCostSheet", () => {
  it("reads items, sections, the repeated description and the sheet's total row", () => {
    const parsed = ok(parseCostSheet(sheet()));
    expect(parsed.items.map(item => [item.row, item.name, item.occurrence])).toEqual([[8, "Excavation", 1], [9, "Backfill", 1], [11, "Backfill", 2], [12, "Supervision", 1]]);
    expect(parsed.items[1]!.section).toBe("Earth Works");
    expect(parsed.items[3]!.name).toBe("Supervision"); // the short item written in column B
    expect(parsed.items[2]!.rowKey).toBe("backfill#2");
    expect(parsed.totalRow).toBe(13);
    expect(parsed.items[0]!.revenueHalalas).toBe(100050);
    expect(parsed.statedExpectation).toMatchObject({ address: "G15", halalas: 130000 });
  });
  it("refuses a sheet with no header and one with no items", () => {
    expect(parseCostSheet([row({ C: "nothing" })])).toEqual({ ok: false, error: "COST_SHEET_HEADER_NOT_FOUND" });
    expect(parseCostSheet([row({ C: "DESCRIPTION", G: "AMOUNT" })])).toEqual({ ok: false, error: "COST_SHEET_NO_ITEMS" });
  });
});

describe("verifyTotals", () => {
  const parsed = ok(parseCostSheet(sheet()));
  // items: 1000.5 + 200.033 + 50.004 = 1250.537 -> 125054 halalas; each rounded: 100050 + 20003 + 5000 = 125053
  const approved = { nonPrecastHalalas: 125054, precastHalalas: 200000, totalHalalas: 325054 };
  it("passes when the items, the precast cell and the total cell all equal the approved figures to the halala", () => {
    const check = verifyTotals(parsed, approved);
    expect(check.ok).toBe(true);
    expect(check.itemsHalalas).toBe(125054);
    expect(check.roundedItemsHalalas).toBe(125053);
    expect(check.roundingResidualHalalas).toBe(1); // shown, not hidden
    expect(check.precastCell?.address).toBe("G17"); expect(check.totalCell?.address).toBe("G18");
  });
  it("Q-97: the VAT rate is ENTERED, never assumed — with no rate the VAT is not available (null), not 15%", () => {
    const check = verifyTotals(parsed, approved);
    expect(check).toMatchObject({ vatRateBp: null, vatHalalas: null, totalWithVatHalalas: null, ok: true });
    expect(verifyTotals(parsed, approved, { vatRateBp: 0 })).toMatchObject({ vatRateBp: 0, vatHalalas: 0, totalWithVatHalalas: 325054 });
  });
  it("the VAT is shown apart and the figures are not changed by it", () => {
    const check = verifyTotals(parsed, approved, { vatRateBp: 1500 });
    expect(check.vatHalalas).toBe(48758); // 15% of 325054 = 48758.1
    expect(check.totalWithVatHalalas).toBe(325054 + 48758);
    expect(verifyTotals(parsed, approved, { vatRateBp: 1000 }).vatHalalas).toBe(32505);
  });
  it("explains the sheet's own difference without touching the approved figure", () => {
    const check = verifyTotals(parsed, approved);
    expect(check.statedExpectationDifferenceHalalas).toBe(130000 - 125054); // the note says 1300.00, the items say 1250.54
    expect(check.sheetTotalDifferenceHalalas).toBe(0);
  });
  it("fails, naming why, when a figure is not what the file holds", () => {
    expect(verifyTotals(parsed, { ...approved, totalHalalas: 325055 }).problems).toEqual(["SUM_NOT_TOTAL", "TOTAL_NOT_FOUND"]);
    expect(verifyTotals(parsed, { ...approved, nonPrecastHalalas: 125055, totalHalalas: 325055 }).problems).toContain("ITEMS_DIFFER");
    expect(verifyTotals(parsed, { ...approved, precastHalalas: 199999, totalHalalas: 325053 }).problems).toContain("PRECAST_NOT_FOUND");
  });
  it("the tolerance is a setting, strict by default", () => {
    const off = { ...approved, nonPrecastHalalas: 125056, totalHalalas: 325056 };
    expect(verifyTotals(parsed, off).itemsMatch).toBe(false);
    expect(verifyTotals(parsed, off, { toleranceHalalas: 2 }).itemsMatch).toBe(true);
  });
});

describe("diffAgainstSaved (a re-upload)", () => {
  const items = ok(parseCostSheet(sheet())).items;
  const saved = items.map(item => ({ rowKey: item.rowKey, amountHalalas: item.amountHalalas, revenueHalalas: item.revenueHalalas, state: "matched" as const }));
  it("the same file: every line is a duplicate, none new, none missing", () => {
    const { changes, missing } = diffAgainstSaved(items, saved);
    expect([...changes.values()].every(change => change === "duplicate")).toBe(true); expect(missing).toEqual([]);
  });
  it("one edited row: exactly that line is modified", () => {
    const edited = ok(parseCostSheet(sheet({ amountOfB: 60 }))).items;
    const { changes } = diffAgainstSaved(edited, saved);
    expect([...changes.entries()].filter(([, change]) => change !== "duplicate")).toEqual([["backfill#2", "modified"]]);
  });
  it("a missing row is listed, never silently dropped; a new row is new", () => {
    const { missing, changes } = diffAgainstSaved(items.slice(0, 3), saved);
    expect(missing.map(line => line.rowKey)).toEqual(["supervision#1"]);
    const { changes: more } = diffAgainstSaved(items, saved.slice(0, 3));
    expect(more.get("supervision#1")).toBe("new"); expect(changes.size).toBe(3);
  });
});

describe("Q-97: reviewLines — one status and its reason for every line", () => {
  const line = (rowKey: string, over: Partial<ReviewInput> = {}): ReviewInput => ({ rowKey, kind: "non_precast", originalItem: rowKey, amountHalalas: 1000, matchStatus: "unique", repeatedInFile: false, proposedWbs: { id: `w-${rowKey}`, name: rowKey }, ...over });
  const wbs = [{ id: "w-A", parentId: null }, { id: "w-B", parentId: "w-A" }, { id: "w-C", parentId: "w-B" }, { id: "w-D", parentId: null }];
  it("ready / needs confirmation / needs allocation / zero / pending, each with the reason named", () => {
    const out = reviewLines([
      line("D"), line("folded", { originalItem: "EXCAVATION  works", proposedWbs: { id: "w-x", name: "Excavation works" } }), line("twice", { repeatedInFile: true, proposedWbs: { id: "w-t", name: "twice" } }),
      line("none", { matchStatus: "unmatched", proposedWbs: null }), line("many", { matchStatus: "ambiguous", proposedWbs: null }), line("rival", { matchStatus: "contested" }),
      line("zero", { amountHalalas: 0 }), line("precast", { kind: "precast", matchStatus: "none", proposedWbs: null }),
    ], wbs);
    expect([...out.values()].map(review => [review.rowKey, review.status, review.reason])).toEqual([
      ["D", "ready", "EXACT_NAME"], ["folded", "needs_confirmation", "NAME_FOLDED"], ["twice", "needs_confirmation", "REPEATED_IN_FILE"],
      ["none", "needs_allocation", "NO_WBS_ITEM"], ["many", "needs_allocation", "MORE_THAN_ONE_WBS_ITEM"], ["rival", "needs_allocation", "CONTESTED"],
      ["zero", "zero_amount", "ZERO_AMOUNT"], ["precast", "pending", "PRECAST_MAPPING_OPEN"],
    ]);
  });
  it("a line matched to a parent and lines matched to its children (or grandchildren) are ALL held back and name each other — the money would count twice", () => {
    const out = reviewLines([line("A"), line("B"), line("C"), line("D")], wbs);
    expect(out.get("A")).toMatchObject({ status: "needs_allocation", reason: "PARENT_CHILD", overlapsWith: ["B", "C"] });
    expect(out.get("B")).toMatchObject({ reason: "PARENT_CHILD", overlapsWith: ["A", "C"] });
    expect(out.get("C")).toMatchObject({ reason: "PARENT_CHILD", overlapsWith: ["A", "B"] });
    expect(out.get("D")).toMatchObject({ status: "ready", overlapsWith: [] }); // a sibling tree is untouched
  });
  it("a cycle in the WBS parents does not hang the review", () => {
    const out = reviewLines([line("A")], [{ id: "w-A", parentId: "w-Z" }, { id: "w-Z", parentId: "w-A" }]);
    expect(out.get("A")!.status).toBe("ready");
  });
});
