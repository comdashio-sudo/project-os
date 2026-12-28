// The Shop Stock scene on its offer page shows the tool's own answer, not a picture (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»).
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain .mjs script, no types
import { DEAD_CHOICES, render, shopStockScene, TODAY } from "../../scripts/store-scenes/shop-stock.mjs";
import { SHOP_STOCK_SCENE } from "./shopStock";

const engine = () => {
  const context: Record<string, unknown> = {};
  context.window = context;
  for (const file of ["client/public/tools/shop-stock/kit.js", "client/public/tools/shop-stock/engine.js"]) runInNewContext(readFileSync(file, "utf8"), context, { filename: file });
  const E = context.ShopStockEngine as any;
  const today = runInNewContext(`new Date(${JSON.stringify(TODAY)})`, context);
  return { E, today, list: E.sample(today) };
};

describe("the Shop Stock scene's figures", () => {
  it("are what the Shop Stock engine gives on its own sample shop, on the scene's day", () => {
    expect(readFileSync("shared/storeScenes/shopStock.ts", "utf8")).toBe(render(shopStockScene()));
  });

  it("are the engine's totals for each threshold the buyer can pick, the tool's own choices with its defaults for the rest", () => {
    const { E, today, list } = engine();
    const app = readFileSync("client/public/tools/shop-stock/app.js", "utf8");
    const offered = JSON.parse(app.match(/var DEAD_OPTS = (\[[^\]]*\]);/)![1]) as number[];
    expect(SHOP_STOCK_SCENE.runs.map(run => run.deadDays)).toEqual(DEAD_CHOICES);
    for (const days of DEAD_CHOICES) expect(offered).toContain(days);
    expect(SHOP_STOCK_SCENE.runs.map(run => run.deadDays)).toContain(E.DEFAULTS.deadDays);
    expect(SHOP_STOCK_SCENE.defaultDays).toBe(E.DEFAULTS.deadDays);
    expect(SHOP_STOCK_SCENE.itemCount).toBe(list.length);
    for (const run of SHOP_STOCK_SCENE.runs) {
      const R = E.analyze(list, { ...E.DEFAULTS, deadDays: run.deadDays }, today);
      expect(run.deadCost, `${run.deadDays} days`).toBe(Math.round(R.totals.deadCost));
      expect(run.clearCash).toBe(Math.round(R.totals.clearCash));
      expect(run.reorderCost).toBe(Math.round(R.totals.reorderCost));
      expect(run.dead.map(item => item.sku)).toEqual(R.dead.map((item: { sku: string }) => item.sku));
      expect(run.reorder.map(item => [item.sku, item.qty])).toEqual(R.reorder.map((item: { sku: string; orderQty: number }) => [item.sku, item.orderQty]));
    }
  });

  it("tell the story the scene shows: money stuck in dead items at the tool's default, and clearing it pays for this week's order", () => {
    const at = (days: number) => SHOP_STOCK_SCENE.runs.find(run => run.deadDays === days)!;
    const usual = at(SHOP_STOCK_SCENE.defaultDays);
    expect(usual.deadCount).toBe(6);
    expect(usual.deadCost).toBe(7068);
    expect(usual.clearCovers).toBe(true);
    expect(usual.clearCash).toBeGreaterThanOrEqual(usual.reorderCost);
    // a longer wait before calling an item dead finds fewer dead items and less money in them
    const runs = SHOP_STOCK_SCENE.runs;
    for (let i = 1; i < runs.length; i += 1) {
      expect(runs[i].deadCount).toBeLessThan(runs[i - 1].deadCount);
      expect(runs[i].deadCost).toBeLessThan(runs[i - 1].deadCost);
    }
    // at the longest wait the clearance no longer covers the order, and the share the scene says is the engine's
    const longest = runs[runs.length - 1];
    expect(longest.clearCovers).toBe(false);
    expect(longest.clearShare).toBe(Math.round((longest.clearCash / longest.reorderCost) * 100));
  });

  it("put every lit box on the shelves, and the money on the boxes adds up to the riyal", () => {
    const shelved = SHOP_STOCK_SCENE.shelves.flat();
    const skus = new Set(shelved.map(item => item.sku));
    expect(skus.size).toBe(shelved.length);
    for (const shelf of SHOP_STOCK_SCENE.shelves) expect(shelf.length).toBeLessThanOrEqual(5);
    for (const item of shelved) {
      expect(item.short.ar && item.short.en && item.short.ur, item.sku).toBeTruthy();
      expect(item.fill).toBeGreaterThan(0);
      expect(item.fill).toBeLessThanOrEqual(1);
    }
    for (const run of SHOP_STOCK_SCENE.runs) {
      for (const item of [...run.dead, ...run.reorder]) expect(skus.has(item.sku), `${item.sku} at ${run.deadDays} days`).toBe(true);
      expect(run.dead.length).toBe(run.deadCount);
      expect(run.reorder.length).toBe(run.reorderCount);
      expect(run.dead.reduce((sum, item) => sum + item.stuck, 0), `${run.deadDays} days`).toBe(run.deadCost);
      expect(run.reorder.reduce((sum, item) => sum + item.cost, 0), `${run.deadDays} days`).toBe(run.reorderCost);
      for (const item of run.dead) expect(item.days).toBeGreaterThanOrEqual(run.deadDays);
    }
    // a box to order is running low on the shelf; a dead box is full
    const usual = SHOP_STOCK_SCENE.runs.find(run => run.deadDays === SHOP_STOCK_SCENE.defaultDays)!;
    const fillOf = (sku: string) => shelved.find(item => item.sku === sku)!.fill;
    for (const item of usual.reorder) expect(fillOf(item.sku)).toBeLessThan(1);
    for (const item of usual.dead) expect(fillOf(item.sku)).toBe(1);
  });

  it("give every lit box the source of its number: its own row of the sample file and the engine's rule, and the card's sums hold exactly", () => {
    const { E, today, list } = engine();
    const shelved = SHOP_STOCK_SCENE.shelves.flat();
    const r2 = (x: number) => Math.round(x * 100) / 100;
    expect(SHOP_STOCK_SCENE.rules).toEqual({ cycleDays: E.DEFAULTS.cycleDays, safetyDays: E.DEFAULTS.safetyDays });
    for (const item of shelved) {
      const raw = list.find((one: { sku: string }) => one.sku === item.sku);
      expect(item.row, item.sku).toEqual({ qty: raw.qty, cost: raw.cost, price: raw.price, lastSale: raw.lastSale, sold30: raw.sold30, sold90: raw.sold90, lead: raw.lead });
    }
    for (const run of SHOP_STOCK_SCENE.runs) {
      const R = E.analyze(list, { ...E.DEFAULTS, deadDays: run.deadDays }, today);
      const from = (sku: string) => R.items.find((one: { sku: string }) => one.sku === sku);
      for (const lit of run.dead) {
        const item = shelved.find(one => one.sku === lit.sku)!, engineItem = from(lit.sku), c = item.clear!;
        expect(c, `${lit.sku} at ${run.deadDays}`).toBeTruthy();
        // the rule: no sale for at least the chosen days; the money: units × cost, the same riyals the box's label shows
        expect(item.row.lastSale).toBe(engineItem.lastSale);
        expect(lit.days).toBeGreaterThanOrEqual(run.deadDays);
        expect(r2(item.row.qty * item.row.cost)).toBe(c.stuck);
        expect(c.stuck).toBe(lit.stuck);
        expect(c.stuck).toBe(r2(engineItem.stockCost));
        // the clearance: the engine's price, its share off the price, and units × that price = the cash back
        expect(c.price).toBe(engineItem.clear.price);
        expect(c.price).toBeLessThan(item.row.price);
        expect(c.pct).toBe(Math.round((1 - c.price / item.row.price) * 100));
        expect(r2(item.row.qty * c.price)).toBe(c.cash);
        expect(c.cash).toBe(r2(engineItem.clear.cashBack));
        expect(c.underCost).toBe(c.price < item.row.cost);
      }
      for (const lit of run.reorder) {
        const item = shelved.find(one => one.sku === lit.sku)!, engineItem = from(lit.sku), o = item.order!;
        expect(o, `${lit.sku} at ${run.deadDays}`).toBeTruthy();
        expect(o.qty).toBe(lit.qty);
        expect(o.qty).toBe(engineItem.orderQty);
        expect(o.daily).toBe(r2(engineItem.daily));
        // the rule: the shelf is at or under the reorder point (sales over the lead time and the safety days)
        expect(o.ropDays).toBe(item.row.lead + SHOP_STOCK_SCENE.rules.safetyDays);
        expect(o.rop).toBe(Math.floor(engineItem.rop + 1e-9));
        expect(item.row.qty).toBeLessThanOrEqual(o.rop);
        // the quantity: the sales of lead + cycle + safety days, rounded up, less what is on the shelf; at the rate shown, within its rounding
        expect(o.days).toBe(item.row.lead + SHOP_STOCK_SCENE.rules.cycleDays + SHOP_STOCK_SCENE.rules.safetyDays);
        expect(o.need).toBe(Math.ceil(engineItem.target - 1e-9));
        expect(Math.abs(o.daily * o.days - engineItem.target)).toBeLessThanOrEqual(0.005 * o.days + 1e-9);
        expect(o.need - item.row.qty).toBe(o.qty);
        // the money: quantity × cost, to the halala, which rounds to the riyals the box's label holds within the rounding the total shares out
        expect(r2(o.qty * item.row.cost)).toBe(o.cost);
        expect(o.cost).toBe(r2(engineItem.orderCost));
        expect(Math.abs(o.cost - lit.cost)).toBeLessThanOrEqual(1);
      }
    }
  });
});
