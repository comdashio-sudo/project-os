import { describe, expect, it } from "vitest";
import { OWN_FILE_CLOSED, PAGE_GATE, TOOL_SKU, ownFileOpen } from "./storeCatalog";
import { TRYOUTS } from "./storeTryouts";

// 2026-12-26 (coordinator): Smart Compare was open to the buyer's own quotes on the live store while quality had it BLOCKED (25j recommended «SAR 0» on
// 40 of 40 messy comparisons). A tool that computes from what the buyer types or uploads opens to it only after its quality card says "not blocked".
// This list is that word, tool by tool (dashio/quality/scorecards/README.md, 2026-12-26). Opening another tool means adding it here, with its card.
const PASSED_QUALITY = [
  "BOOKING_AGENT", // 8fe31b8, 47 of 85, not blocked
  "COLLECTIONS", // 2cacecd, 46 of 80, not blocked
  "CV_STUDIO", // 2026-12-26d-2 852903660257, quality pass 26 Dec (160 lines, 0 shown as a match without a yes)
  "DECK_BUILDER", // v1n fc856dacf782cc9f, 43 of 80, not blocked (dashio/quality/scorecards/deck-builder.md)
  "EXAM_BUILDER", // 2026-12-25f 43d9331d70ca, quality pass 26 Dec (30,119 questions, 0 wrong keys); its page and digits as in 26d, passed
  "FEASIBILITY_BUILDER", // 2026-12-26h fbd257b8ec31, quality pass 26 Dec (600 studies, 0 wrong; 33 of 33 gaps give no verdict)
  "FOLLOW_UP_MANAGER", // 2026-12-26b ceac5e344f8d, quality pass 26 Dec (every date right or asked about)
  "LIFE_BUDGET", // 2026-12-25c, 43 of 85, not blocked
  "MENU_PROFIT", // 7.3 26b 77edb395, 53 of 90, not blocked
  "PROFIT_LENS", // 25o b9799c34, 52 of 90, not blocked
  "SHIFT_PLANNER", // 5a539c1, 47 of 85, not blocked
  "SMART_COMPARE", // 26e 1fdd961a, 0 wrong on 80 comparisons (coordinator, 2026-12-27)
  "TABAQI", // not a file tool: a fixed table of 156 foods with a source each (dashio/tabaqi); the owner tried it and opened its sale, 2027-01-02 «موافق»
  "SHOP_STOCK", // v5.2 2026-12-27e 883d231b, the owner's gate of 50 hidden files with no wrong figure (quality, 27 Dec)
  "ZDE_XML", // e-invoice month checker 365906ac, 51 of 80, not blocked
];

describe("only a tool that passed quality opens to the buyer's own files", () => {
  const tools = [...new Set([...Object.keys(TOOL_SKU), ...TRYOUTS.map(t => t.id), ...Object.values(PAGE_GATE).map(g => g.gate)])];
  it("the tools open to the buyer's own data are exactly the ones quality passed", () => {
    expect(tools.filter(ownFileOpen).sort()).toEqual([...PASSED_QUALITY].sort());
  });
  it("NEGATIVE: every tool not on the list stays closed", () => {
    for (const id of tools.filter(t => !PASSED_QUALITY.includes(t))) expect(OWN_FILE_CLOSED, id).toContain(id);
  });
});
