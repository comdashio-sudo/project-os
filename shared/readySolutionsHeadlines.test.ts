// Owner's product check 2026-12-23: two ready solutions showed a headline figure that did not match what sat under it.
// Shop stock: «اطلب هذا الأسبوع» summed the first 5 of 8 items to order (5,866) while the order tab listed all 8 (7,313).
// Instant dashboard: «+3.4%» did not say it compares the last 3 months only.
// Both engines are loaded the way the browser loads them (kit first, then the engine), as in readySolutionsUnits.test.ts.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const load = (engine: string, name: string) => {
  const context: Record<string, unknown> = {};
  context.window = context;
  for (const file of ["client/public/tools/kit/kit.js", engine]) runInNewContext(readFileSync(file, "utf8"), context, { filename: file });
  return { E: context[name] as any, run: (code: string) => runInNewContext(code, context) };
};

describe("shop stock: the order headline is the whole order list", () => {
  const { E, run } = load("client/public/tools/shop-stock/engine.js", "ShopStockEngine");
  const today = run('new Date("2026-12-23T12:00:00Z")'); // a Date of the engine's own realm, as in the browser
  const R = E.analyze(E.sample(today), { deadDays: 90, safetyDays: 5, cycleDays: 7, budget: 0, minMargin: 0.1 }, today);

  it("the order total is every item in the order tab, and the dead-stock cost is a separate figure", () => {
    expect(R.reorder.length).toBeGreaterThan(5);
    expect(R.totals.reorderCount).toBe(R.reorder.length);
    expect(R.totals.reorderCost).toBeCloseTo(R.reorder.reduce((a: number, i: { orderCost: number }) => a + i.orderCost, 0), 6);
    expect(R.totals.deadCount).toBe(R.dead.length);
    expect(R.totals.deadCost).toBeCloseTo(R.dead.reduce((a: number, i: { stockCost: number }) => a + i.stockCost, 0), 6);
  });

  it("the page's headline reads the order total, not the first five items", () => {
    const app = readFileSync("client/public/tools/shop-stock/app.js", "utf8");
    expect(app).toContain("$('#duo1').textContent = DK.money(t.reorderCost);");
    expect(app).toContain("R.reorder.length + ' ' + DK.t('k_items', R.reorder.length)");
    expect(app).not.toMatch(/R\.reorder\.slice\(0,\s*5\)/);
  });
});

describe("instant dashboard: growth names the months it covers", () => {
  const { E } = load("client/public/tools/instant-dashboard/engine.js", "InstantDashEngine");
  it.each(["ar", "en"])("in %s, the growth tile's line gives the number of months and their range", lang => {
    const prep = E.prepare(E.sample(lang), { limit: 0, lang });
    const o = E.analyze(E.build(prep, prep.mapping), { lang, filters: {} });
    expect(o.growth).toBeTruthy();
    expect(o.growthLabel).toContain(o.growth.curLabel);
    expect(o.growthLabel).toContain(lang === "ar" ? "آخر 3 أشهر" : "last 3 months");
  });
});
