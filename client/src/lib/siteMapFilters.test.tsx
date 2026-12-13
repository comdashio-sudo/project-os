/** @vitest-environment jsdom */
import { describe, expect, it } from "vitest";
import { EMPTY_FILTERS, activeCount, carriesItems, readFilters, unavailableReasons, villaMatches } from "@/lib/siteMapFilters";
import { foldText, searchItems, toggleCode } from "@/lib/itemSearch";

const modelItems = { A: ["PAINT", "WALLS"], B: ["WALLS"] };
const villa = (patch: Record<string, unknown> = {}) => ({ blockCode: "B1", modelCode: "A", phase: "PH1", progressState: "in_progress", overallPercent: 50, ...patch });

describe("every filter stands alone", () => {
  it("a block, a type, a status and an item together narrow the villas to what all of them share", () => {
    const filters = { ...EMPTY_FILTERS, block: "B1", model: "A", villaStatus: "inProgress" as const, items: ["PAINT"] };
    expect(villaMatches(villa(), filters, modelItems)).toBe(true);
    expect(villaMatches(villa({ blockCode: "B2" }), filters, modelItems)).toBe(false);
    expect(villaMatches(villa({ modelCode: "B" }), filters, modelItems)).toBe(false);
    expect(villaMatches(villa({ progressState: "complete" }), filters, modelItems)).toBe(false);
    // removing one choice leaves the others working
    expect(villaMatches(villa({ blockCode: "B2" }), { ...filters, block: "" }, modelItems)).toBe(true);
  });

  it("the villa-status filter reads the exact class: 0%, 1%, 50%, 99.9%, 100%, no data", () => {
    const pick = (status: "notStarted" | "inProgress" | "complete" | "noData") => (state: string, percent: number | null) => villaMatches(villa({ progressState: state, overallPercent: percent }), { ...EMPTY_FILTERS, villaStatus: status }, modelItems);
    expect([["no_data", 0], ["not_started", 0], ["in_progress", 1], ["in_progress", 50], ["in_progress", 99.9], ["in_progress", 100], ["complete", 100]].map(([state, percent]) => pick("notStarted")(state as string, percent as number))).toEqual([false, true, false, false, false, false, false]);
    expect([["no_data", 0], ["not_started", 0], ["in_progress", 1], ["in_progress", 50], ["in_progress", 99.9], ["in_progress", 100], ["complete", 100]].map(([state, percent]) => pick("inProgress")(state as string, percent as number))).toEqual([false, false, true, true, true, true, false]);
    expect(pick("complete")("complete", 100)).toBe(true);
    expect(pick("noData")("no_data", 0)).toBe(true);
    expect(pick("noData")("not_started", 0)).toBe(false);
  });

  it("with no filter every villa passes; several items need a model that carries all of them", () => {
    expect(villaMatches(null, EMPTY_FILTERS, modelItems)).toBe(true);
    expect(carriesItems("A", ["PAINT", "WALLS"], modelItems)).toBe(true);
    expect(carriesItems("B", ["PAINT", "WALLS"], modelItems)).toBe(false);
    expect(carriesItems("B", ["PAINT"], undefined)).toBe(true); // no per-model list: the item colours, it does not hide
  });

  it("says why nothing can match instead of clearing a choice", () => {
    expect(unavailableReasons({ ...EMPTY_FILTERS, items: ["PAINT"], model: "B" }, modelItems)).toEqual([{ code: "item_not_in_model", items: ["PAINT"], model: "B" }]);
    expect(unavailableReasons({ ...EMPTY_FILTERS, items: ["PAINT", "ROOF"] }, modelItems)).toEqual([{ code: "items_not_together", items: ["PAINT", "ROOF"] }]);
    expect(unavailableReasons({ ...EMPTY_FILTERS, items: ["PAINT"] }, modelItems)).toEqual([]);
  });

  it("restores the saved filters, reads the old single activity as one item, ignores garbage, and counts each chosen item", () => {
    expect(readFilters({ activity: "WALLS", block: "B1" }).items).toEqual(["WALLS"]);
    expect(readFilters("nonsense")).toEqual(EMPTY_FILTERS);
    expect(readFilters({ villaStatus: "bogus", items: [1, "X"] })).toMatchObject({ villaStatus: "", items: ["X"] });
    expect(activeCount({ ...EMPTY_FILTERS, items: ["A", "B"], block: "B1" })).toBe(3);
  });
});

describe("finding an item by typing", () => {
  const items = [{ code: "ACT-01", name: "أعمال الدهان", groupName: "التشطيبات" }, { code: "ACT-02", name: "Block work", groupName: "Civil" }, { code: "ACT-03", name: "Paint works", groupName: "Finishing" }];
  it("matches a part of the name in Arabic or English, the code, or the section — in any order", () => {
    expect(searchItems(items, "دهان").map(item => item.code)).toEqual(["ACT-01"]);
    expect(searchItems(items, "اعمال الدهان").map(item => item.code)).toEqual(["ACT-01"]); // the hamza is folded
    expect(searchItems(items, "paint").map(item => item.code)).toEqual(["ACT-03"]);
    expect(searchItems(items, "act-02").map(item => item.code)).toEqual(["ACT-02"]);
    expect(searchItems(items, "finishing paint").map(item => item.code)).toEqual(["ACT-03"]);
    expect(searchItems(items, "").length).toBe(3);
    expect(foldText("  أعمال   الدَّهان ")).toBe("اعمال الدهان");
  });
  it("toggling keeps the order chosen", () => {
    expect(toggleCode(toggleCode([], "A"), "B")).toEqual(["A", "B"]);
    expect(toggleCode(["A", "B"], "A")).toEqual(["B"]);
  });
});
