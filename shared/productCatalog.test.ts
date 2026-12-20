import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { defaultCommercialPlans } from "../server/domain/commercialCatalog";
import { productsForPackage } from "../server/domain/authorization";
import { MODULES, PRODUCTS, isCatalogProductCode, modulesOf } from "./productCatalog";

// The public catalogue (GPT-D95) may only say what the code already does: every route it names is a route of the app, every test it cites is a file
// in the repository, every product sells through a plan the server ships, and that plan opens that product alone.
const appRoutes = new Set([...readFileSync("client/src/App.tsx", "utf8").matchAll(/<Route path="([^"]+)"/g)].map(match => match[1]));

describe("product catalogue", () => {
  it("lists the three products the server licenses, once each", () => {
    expect(PRODUCTS.map(product => product.code).sort()).toEqual(["EXECUTIVE", "PMO", "PROJECT"]);
    expect(PRODUCTS.every(product => isCatalogProductCode(product.code))).toBe(true);
  });

  it("sells each product through a shipped plan whose package opens that product and nothing else", () => {
    for (const product of PRODUCTS) {
      const plan = defaultCommercialPlans.find(candidate => candidate.code === product.standalonePlan);
      expect(plan, product.standalonePlan).toBeDefined();
      expect(productsForPackage(plan!.packageCode)).toEqual([product.code]);
    }
  });

  it("names only routes the app has", () => {
    const missing = MODULES.flatMap(module => module.routes.filter(route => !appRoutes.has(route)).map(route => `${module.id}: ${route}`));
    expect(missing).toEqual([]);
  });

  it("cites only test files that exist, at least one per module", () => {
    expect(MODULES.every(module => module.tests.length > 0)).toBe(true);
    const missing = MODULES.flatMap(module => module.tests.filter(file => !existsSync(file)).map(file => `${module.id}: ${file}`));
    expect(missing).toEqual([]);
  });

  it("gives every module to exactly the product that lists it", () => {
    expect(new Set(MODULES.map(module => module.id)).size).toBe(MODULES.length);
    for (const product of PRODUCTS) expect([...product.modules].sort()).toEqual(modulesOf(product.code).map(module => module.id).sort());
  });

  it("holds no price", () => {
    const text = readFileSync("shared/productCatalog.ts", "utf8");
    expect(text).not.toMatch(/\d[\d,.]*\s*(SAR|ر\.?\s?س|ريال|riyal)/i);
    expect(text).not.toMatch(/price|سعر/i);
  });
});

describe("product pages (V4.0 §02)", () => {
  it("every product has its page words in three languages, a labelled sample with matching widths and no money, and a slug that round-trips", async () => {
    const { PRODUCTS: list, PRODUCT_PAGES, productPath, productCodeFromSlug } = await import("./productCatalog");
    for (const product of list) {
      const page = PRODUCT_PAGES[product.code];
      for (const lang of ["ar", "en", "ur"] as const) {
        expect(page.solution[lang].length).toBeGreaterThan(20);
        expect(page.steps[lang].length).toBeGreaterThanOrEqual(3);
        expect(page.sample.columns[lang].length).toBe(page.sample.rows[0].length);
      }
      expect(page.steps.ar.length).toBe(page.steps.en.length);
      for (const cell of page.sample.rows.flat()) expect(cell).not.toMatch(/(ر\.?\s?س|SAR|ريال|\$)/);
      expect(productCodeFromSlug(productPath(product.code).split("/").pop())).toBe(product.code);
    }
    expect(productCodeFromSlug("tenants")).toBeNull();
  });
});
