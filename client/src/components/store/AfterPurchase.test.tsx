// The refund line names what counts as first use for a tool whose free try is the tool itself (coordinator 2026-12-25, the payment thread's first-use record).
import { describe, expect, it } from "vitest";
import { TOOL_SKU } from "@shared/storeCatalog";
import { FIRST_USE } from "./AfterPurchase";

describe("what counts as first use on the refund line", () => {
  it("is written for Menu Profit and Profit Lens in Arabic, English and Urdu, and says the free try before paying does not count", () => {
    expect(Object.keys(FIRST_USE).sort()).toEqual(["MENU_PROFIT", "PROFIT_LENS"]);
    for (const [id, words] of Object.entries(FIRST_USE)) {
      expect(Object.keys(TOOL_SKU)).toContain(id);
      expect(words.ar).toMatch(/لا يُحسب/); expect(words.en).toMatch(/does not count/); expect(words.ur).toMatch(/شمار نہیں/);
    }
    expect(FIRST_USE.MENU_PROFIT.ar).toMatch(/Excel/);
  });
});
