import { describe, expect, it } from "vitest";
import { preloadScene } from "./preload";
import { hasScene } from "./registry";

// Live 2026-12-25: the first tap on a computer stayed at 939 ms with the product page's code loaded early, because the page then waited for its scene's file.
describe("the scene of the offer a store link opens loads before the tap lands", () => {
  it("reads the offer from a store link, with or without a trailing part", async () => {
    expect(hasScene("ZERO_DATA_ENTRY")).toBe(true);
    await expect(preloadScene("/products/zero-data-entry")).resolves.toBeTruthy();
    await expect(preloadScene("/products/zero-data-entry?from=list#top")).resolves.toBeTruthy();
  });
  it("NEGATIVE: a link to an offer with no scene, or to no offer, loads nothing", async () => {
    await expect(preloadScene("/products/tsl-docs")).resolves.toBeNull();
    await expect(preloadScene("/products")).resolves.toBeNull();
    await expect(preloadScene(null)).resolves.toBeNull();
  });
});
