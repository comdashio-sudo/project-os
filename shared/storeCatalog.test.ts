import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DASHIO_PACKAGES, DASHIO_TOOLS, PAGE_PRODUCTS, STORE_ITEMS, ownFileOpen, storeRemoved, TASLEEM_PRODUCTS, TOOL_SKU, tasleemUrl, toolFromSlug, toolSlug, toolStaticPath } from "./storeCatalog";
import { READY_SOLUTION_CODES, TOOL_CODES } from "../server/productTrials";

describe("the shared store catalogue (D121 / D126)", () => {
  it("lists every tool the trial layer knows, and only those, as DASHIO tools", () => {
    expect(DASHIO_TOOLS.map(item => item.id).sort()).toEqual(TOOL_CODES.filter(code => !(code in PAGE_PRODUCTS)).sort());
    for (const item of DASHIO_TOOLS) { expect(item.trial).toBe((READY_SOLUTION_CODES as readonly string[]).includes(item.id) ? "in_browser" : "thirty_minutes"); expect(toolFromSlug(toolSlug(item.id))?.id, item.id).toBe(storeRemoved(item.id) ? undefined : item.id); } // one taken off the store keeps its place here and has no page (STORE_REMOVED)
    expect(DASHIO_PACKAGES.map(item => item.id)).toEqual(["PROJECT", "PMO", "EXECUTIVE"]);
  });
  it("opens each ready solution as its own page of the site, with no sign-in, and sells it under its own price (drizzle/0086)", () => {
    for (const code of READY_SOLUTION_CODES) {
      const item = DASHIO_TOOLS.find(tool => tool.id === code)!;
      expect(item.staticPath).toBe(`/tools/${toolSlug(code)}/index.html`);
      expect(toolStaticPath(code), code).toBe(storeRemoved(code) ? null : item.staticPath);
      expect(item.screenPath).toBeUndefined();
      expect(TOOL_SKU[code]).toBe(code);
      expect(existsSync(new URL(`../client/public${item.staticPath}`, import.meta.url))).toBe(true);
      const migration = readFileSync(new URL("../drizzle/0086_store_ready_solutions.sql", import.meta.url), "utf8");
      expect(migration).toContain(`('${code}', `);
    }
    for (const code of ["ZERO_DATA_ENTRY", "AUTOPILOT"]) expect(toolStaticPath(code)).toBeNull();
    // closed to the buyer's own study, the investment simulator opens its ready example in the browser (owner's list, 2026-12-24)
    expect(ownFileOpen("INVEST")).toBe(false);
    expect(toolStaticPath("INVEST")).toBe("/tools/invest/index.html");
    expect(existsSync(new URL("../client/public/tools/invest/index.html", import.meta.url))).toBe(true);
    // the collections agent the same way (2026-12-25); once it is open, «try it» goes to the account's step and from there to the same page (CollectionsTry.test.tsx)
    expect(toolStaticPath("COLLECTIONS")).toBe(ownFileOpen("COLLECTIONS") ? null : "/tools/collections/index.html");
    const page = readFileSync(new URL("../client/public/tools/collections/index.html", import.meta.url), "utf8"); expect(page).toContain('data-own="closed"'); expect(page).not.toMatch(/<script(?![^>]*\bsrc=)/);
  });
  it("ships no inline script in a ready solution: the site's CSP is script-src 'self'", () => {
    for (const code of READY_SOLUTION_CODES) {
      const html = readFileSync(new URL(`../client/public/tools/${toolSlug(code)}/index.html`, import.meta.url), "utf8");
      expect(html.match(/<script(?![^>]*\bsrc=)[^>]*>/g), code).toBeNull();
      expect(html, code).not.toMatch(/\son[a-z]+=/);
      expect(html, code).not.toMatch(/(src|href)=["']https?:/); // nothing loads from another site
    }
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
