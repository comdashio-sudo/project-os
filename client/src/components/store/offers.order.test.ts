import { describe, expect, it } from "vitest";
import { SALES_ORDER, availableToday, buildOffers } from "./offers";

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
    expect(offers.slice(0, SALES_ORDER.length).map(offer => offer.id)).toEqual(SALES_ORDER);
  });
  it("counts a preview, what is coming and a TASLEEM product closed to visitors as not available today", () => {
    const off = offers.filter(offer => !availableToday(offer)).map(offer => offer.id);
    expect(off).toEqual(expect.arrayContaining(["AUTOPILOT", "FOLLOW_UP_WHATSAPP", "TSL-MONEY"]));
    expect(off).not.toContain("ZERO_DATA_ENTRY");
  });
});
