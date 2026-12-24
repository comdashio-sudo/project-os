// The store's Urdu dictionary is split from its first script (shared/storeUrdu.ts); these keep the split honest.
import { describe, expect, it } from "vitest";
import { CATALOG_URDU } from "./storeCatalogUr";
import { UR } from "./storeMarketingUr";
import { priceName, urduWord } from "./storeUrdu";

describe("store Urdu split", () => {
  it("the catalogue's own Urdu lines say exactly what the dictionary says", () => {
    expect(Object.keys(CATALOG_URDU).length).toBeGreaterThan(0);
    for (const [english, urdu] of Object.entries(CATALOG_URDU)) expect(urdu).toBe(UR[english]);
  });
  it("with the dictionary in (tests set it as the app does for an Urdu reader), Urdu readers get Urdu", () => {
    const [english, urdu] = Object.entries(UR)[0];
    expect(urduWord(english)).toBe(urdu);
    expect(priceName({ ar: "عربي", en: english }, "ur")).toBe(urdu);
    expect(priceName({ ar: "عربي", en: english }, "ar")).toBe("عربي");
  });
});
