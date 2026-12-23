import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DASHIO_PACKAGES, DASHIO_TOOLS, STORE_ITEMS, TASLEEM_PRODUCTS, TOOL_SKU, tasleemUrl, toolFromSlug, toolSlug, toolStaticPath } from "./storeCatalog";
import { PRICE_PENDING_SOLUTION_CODES, READY_SOLUTION_CODES, SOLD_TOOL_CODES, TOOL_CODES } from "../server/productTrials";

describe("the shared store catalogue (D121 / D126)", () => {
  it("lists every tool the trial layer knows, and only those, as DASHIO tools", () => {
    expect(DASHIO_TOOLS.map(item => item.id).sort()).toEqual([...TOOL_CODES].sort());
    for (const item of DASHIO_TOOLS) { expect(item.trial).toBe(([...READY_SOLUTION_CODES, ...PRICE_PENDING_SOLUTION_CODES] as readonly string[]).includes(item.id) ? "in_browser" : "thirty_minutes"); expect(toolFromSlug(toolSlug(item.id))?.id).toBe(item.id); }
    expect(DASHIO_PACKAGES.map(item => item.id)).toEqual(["PROJECT", "PMO", "EXECUTIVE"]);
  });
  it("opens each ready solution as its own page of the site, with no sign-in, and sells it under its own price (drizzle/0086)", () => {
    for (const code of READY_SOLUTION_CODES) {
      const item = DASHIO_TOOLS.find(tool => tool.id === code)!;
      expect(item.staticPath).toBe(`/tools/${toolSlug(code)}/index.html`);
      expect(toolStaticPath(code)).toBe(item.staticPath);
      expect(item.screenPath).toBeUndefined();
      expect(TOOL_SKU[code]).toBe(code);
      expect(existsSync(new URL(`../client/public${item.staticPath}`, import.meta.url))).toBe(true);
      const migration = readFileSync(new URL("../drizzle/0086_store_ready_solutions.sql", import.meta.url), "utf8");
      expect(migration).toContain(`('${code}', `);
    }
    for (const code of ["ZERO_DATA_ENTRY", "AUTOPILOT", "INVEST", "COLLECTIONS"]) expect(toolStaticPath(code)).toBeNull();
  });
  it("opens a ready solution whose price is pending on its own page too, but sells nothing until its price migration (Deck Builder, 2026-12-23)", () => {
    const dir = new URL("../drizzle/", import.meta.url);
    const migrations = readdirSync(dir).filter(name => name.endsWith(".sql")).map(name => readFileSync(new URL(name, dir), "utf8")).join("\n");
    for (const code of PRICE_PENDING_SOLUTION_CODES) {
      const item = DASHIO_TOOLS.find(tool => tool.id === code)!;
      expect(item.staticPath).toBe(`/tools/${toolSlug(code)}/index.html`);
      expect(existsSync(new URL(`../client/public${item.staticPath}`, import.meta.url))).toBe(true);
      expect(TOOL_SKU[code]).toBe(code);
      // NEGATIVE: not sellable yet: no price row in a migration, no test purchase, no campaign (SOLD_TOOL_CODES)
      expect(migrations).not.toContain(`'${code}'`);
      expect((SOLD_TOOL_CODES as readonly string[]).includes(code)).toBe(false);
      expect((READY_SOLUTION_CODES as readonly string[]).includes(code)).toBe(false);
    }
  });
  it("prices the Deck Builder once at 79 SAR in its own migration, and sells it like the other ready solutions (owner, 2026-12-23)", () => {
    const sql = readFileSync(new URL("../drizzle/0088_store_deck_builder.sql", import.meta.url), "utf8");
    expect(sql).toContain("('DECK_BUILDER', 'منشئ العروض التقديمية', 'Deck Builder', 'once', 7900, ARRAY['DECK_BUILDER'], 48)");
    for (const check of ["product_trials_product_check", "product_tool_purchases_product_check", "store_prices_tools_check", "store_campaigns_audience_check"]) {
      expect(sql, check).toMatch(new RegExp(`ADD CONSTRAINT "${check}" CHECK \\([^;]*'CASHFLOW_SIMULATOR', 'DECK_BUILDER'`));
    }
    expect((READY_SOLUTION_CODES as readonly string[]).includes("DECK_BUILDER")).toBe(true);
    expect((SOLD_TOOL_CODES as readonly string[]).includes("DECK_BUILDER")).toBe(true);
    expect(PRICE_PENDING_SOLUTION_CODES as readonly string[]).toEqual([]);
  });
  it("ships no inline script in a ready solution: the site's CSP is script-src 'self'", () => {
    for (const code of [...READY_SOLUTION_CODES, ...PRICE_PENDING_SOLUTION_CODES]) {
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
