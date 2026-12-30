import { describe, expect, it } from "vitest";
import { storeListed } from "@shared/storeCatalog";
import { SALES_LAST, SALES_ORDER, availableToday, buildOffers, shownInStore, stateOf } from "./offers";

// Owner, 2026-12-23: «لماذا تعطي اهمية لمنتج غير موجود والمنتج الموجود لا يظهر بشكل افضل». One rule orders the store: what can be tried or ordered today
// first, best sellers leading, and whatever is not available today after all of it.
describe("the store's order", () => {
  const offers = buildOffers();
  it("NEGATIVE: nothing that cannot be tried or ordered today ever stands above something that can", () => {
    const firstNotAvailable = offers.findIndex(offer => !availableToday(offer));
    expect(firstNotAvailable).toBeGreaterThan(0);
    expect(offers.slice(firstNotAvailable).every(offer => !availableToday(offer))).toBe(true);
  });
  it("opens on the best sellers in their order", () => {
    const listed = SALES_ORDER.filter(storeListed); // a best seller kept off the list (STORE_LISTED) waits with what is not available
    expect(listed.length).toBeGreaterThan(3);
    expect(offers.slice(0, listed.length).map(offer => offer.id)).toEqual(listed);
  });
  it("puts Collections and Menu Profit after every other tool that can be tried, still open (owner, 2026-12-28)", () => {
    const tools = offers.filter(offer => availableToday(offer) && offer.kind === "tool" && stateOf(offer) !== "choices").map(offer => offer.id);
    expect(tools.slice(-2)).toEqual([...SALES_LAST]);
  });
  it("counts a preview, what is coming and a TASLEEM product closed to visitors as not available today", () => {
    const off = offers.filter(offer => !availableToday(offer)).map(offer => offer.id);
    expect(off).toEqual(expect.arrayContaining(["AUTOPILOT", "FOLLOW_UP_WHATSAPP", "TSL-MONEY"]));
    expect(off).not.toContain("ZERO_DATA_ENTRY");
  });
  it("the company platforms the quality check has not covered never read «جاهز»", () => {
    for (const id of ["TSL-DOCS", "TSL-CONTROL", "PMO"]) expect(stateOf(offers.find(offer => offer.id === id)!), id).toBe("trial");
  });
  it("in every section, a try-out that runs on ready choices stands after every one that works on the visitor's own answers", () => {
    for (const need of ["agents", "careers"] as const) {
      const states = offers.filter(offer => shownInStore(offer) && offer.pitch.needs.includes(need)).map(stateOf);
      expect(states).toEqual(["trial", "trial", "trial", "trial", "choices", "choices"]);
    }
  });
});
