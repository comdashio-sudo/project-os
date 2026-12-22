import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DASHIO_PACKAGES, DASHIO_TOOLS, STORE_ITEMS, TASLEEM_PRODUCTS, tasleemUrl, toolFromSlug, toolSlug } from "./storeCatalog";
import { TOOL_CODES } from "../server/productTrials";

describe("the shared store catalogue (D121 / D126)", () => {
  it("lists every tool the trial layer knows, and only those, as DASHIO tools", () => {
    expect(DASHIO_TOOLS.map(item => item.id).sort()).toEqual([...TOOL_CODES].sort());
    for (const item of DASHIO_TOOLS) { expect(item.trial).toBe("thirty_minutes"); expect(toolFromSlug(toolSlug(item.id))?.id).toBe(item.id); }
    expect(DASHIO_PACKAGES.map(item => item.id)).toEqual(["PROJECT", "PMO", "EXECUTIVE"]);
  });
  it("links TASLEEM only to its own site, by language for public pages, never with a query or secret", () => {
    expect(tasleemUrl("/products/tsl-daily", "ar")).toBe("https://app.tasleemsa.com/products/tsl-daily");
    expect(tasleemUrl("/products/tsl-daily", "ur")).toBe("https://app.tasleemsa.com/en/products/tsl-daily");
    // D126 journey (2026-12-22): a ready product opens TASLEEM's public free trial; one not open to visitors yet (Money) opens its contact page
    for (const item of TASLEEM_PRODUCTS) for (const lang of ["ar", "en", "ur"] as const) expect(item.pagePath(lang)).toMatch(/^https:\/\/app\.tasleemsa\.com(\/en)?\/(trial|contact)$/);
    expect(TASLEEM_PRODUCTS.find(item => item.id === "TSL-MONEY")).toMatchObject({ status: "preparing" });
    expect(TASLEEM_PRODUCTS.find(item => item.id === "TSL-MONEY")?.pagePath("en")).toBe("https://app.tasleemsa.com/en/contact");
    expect(TASLEEM_PRODUCTS.find(item => item.id === "TSL-DAILY")?.pagePath("ar")).toBe("https://app.tasleemsa.com/trial");
  });
  it("has every word in three languages and names no amount of money", () => {
    for (const item of STORE_ITEMS) for (const lang of ["ar", "en", "ur"] as const) { expect(item.name[lang].length).toBeGreaterThan(2); expect(item.benefit[lang].length).toBeGreaterThan(10); }
    expect(readFileSync(new URL("./storeCatalog.ts", import.meta.url), "utf8")).not.toMatch(/\d\s*(ر\.?\s?س|SAR|ريال)/);
  });
});
