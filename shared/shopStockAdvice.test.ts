// Shop stock: the advice must never argue with the plan beside it (quality's reading of 30 Dec 2026). The figures were right; the
// sentences told the owner to order more of an item he holds a year of, to sell under cost, and named three items out of twenty.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const context: Record<string, unknown> = {};
context.window = context;
for (const file of ["client/public/tools/shop-stock/kit.js", "client/public/tools/shop-stock/engine.js"]) runInNewContext(readFileSync(file, "utf8"), context, { filename: file });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const E = context.ShopStockEngine as any;
const DAY = "2026-12-28";
const LANGS = ["ar", "en", "ur"] as const;
const base = { cat: "A", cost: 10, price: 20, qty: 40, sold30: 30, sold90: 90, lastSale: "2026-12-27", lead: 5 };
const item = (o: Record<string, unknown>, n = 1) => ({ ...base, id: `i${n}`, row: n + 1, sku: `S${n}`, name: `item ${n}`, ...o });
const read = (list: unknown[], set = {}) => E.analyze(list, set, DAY);
const words = (R: unknown, lang = "en") => { const r = E.insights(R, lang); return [...r.insights, ...r.more]; };
const card = (R: unknown, k: string, lang = "en") => words(R, lang).find((x: { k: string }) => x.k === k);

describe("shop stock: advice that agrees with the plan", () => {
  it("a rising item that is already in the order list isn't raised again, and one with enough stock isn't ordered", () => {
    const inList = read([item({ qty: 5, sold30: 60, sold90: 90 })]);
    expect(card(inList, "up").action).toMatch(new RegExp(`\\(${inList.reorder[0].orderQty}\\) already counts this rise`));
    expect(card(read([item({ qty: 60, sold30: 60, sold90: 90 })]), "up").action).toMatch(/don’t order it now/);
    expect(card(read([item({ qty: 900, sold30: 60, sold90: 90 })]), "up")).toBeUndefined();
  });

  it("the first clearance price is never under a known cost; a lower one comes second, with its loss", () => {
    const dead = { sold30: 0, sold90: 0, lastSale: "2026-05-01", cost: 14, price: 18, qty: 10 };
    const c = read([item(dead)]).dead[0].clear;
    expect(c.price).toBe(14);
    expect(c.two.price).toBe(12);
    expect(c.two.loss).toBeCloseTo(20, 6);
    expect(read([item({ ...dead, price: 13 })]).dead[0].clear).toMatchObject({ price: 13, underCost: true, two: null });
    expect(read([item({ ...dead, cost: null })]).dead[0].clear).toMatchObject({ noCost: true, two: null });
    // no price at all: said, not a crash
    for (const lang of LANGS) expect(card(read([item({ ...dead, price: null })]), "dead", lang).body).not.toMatch(/undefined|null|NaN/);
  });

  it("a sleeping item sold under cost is cleared, not given a higher price", () => {
    expect(read([item({ sold30: 0, sold90: 0, lastSale: "2026-05-01", price: 9 })]).pricing).toHaveLength(0);
  });

  it("a week's delay counts only the days it adds, over the whole order list", () => {
    // sells 1 a day, 2 left, delivery 5 days: 3 empty days come anyway, a week later there are 10: the delay adds 7 days × 10 SAR
    const R = read([item({ qty: 2 })]);
    expect(R.totals.lostNow).toBeCloseTo(30, 6);
    expect(R.totals.lostWeek).toBeCloseTo(70, 6);
    const nine = read(Array.from({ length: 9 }, (_, i) => item({ qty: 2 }, i + 1)));
    expect(nine.totals.lostWeek).toBeCloseTo(630, 6);
    expect(card(nine, "reorder").action).toContain("SAR 630");
  });

  it("every item is named, and the title counts and prices the whole list", () => {
    const R = read(Array.from({ length: 14 }, (_, i) => item({ qty: 2 }, i + 1)));
    const c = card(R, "reorder");
    expect(c.title).toContain("14 items");
    for (let n = 1; n <= 14; n++) expect(c.body).toContain(`\u2068item ${n}\u2069`);
  });

  it("the overstock adds up: need + excess = stock, and the total is the sum of the rows", () => {
    const R = read([item({ qty: 500 }), item({ qty: 300, cost: 3 }, 2), item({ qty: 400, cost: null }, 3)]);
    expect(R.over).toHaveLength(3);
    for (const i of R.over) expect(i.qty - i.excessQty).toBe(Math.ceil(i.daily * 90));
    expect(R.totals.excessCost).toBeCloseTo(410 * 10 + 210 * 3, 6);
    expect(E.exportRows(R, "excess", "en")).toHaveLength(4);
  });

  it("an old file is said before the order; a fresh one isn't", () => {
    const old = read([item({ qty: 2, lastSale: "2026-12-22" })]);
    expect(E.insights(old, "en").insights[0].k).toBe("old");
    expect(card(read([item({ qty: 2 })]), "old")).toBeUndefined();
  });

  it("an item that sold and then stopped is counted on the shelf", () => {
    const R = read([item({}), item({ sold30: 15, lastSale: "2026-12-10" }, 2)]);
    expect(R.toCount.map((i: { id: string }) => i.id)).toEqual(["i2"]);
  });

  it("a shop whose sales fell by a fifth or more is told so", () => {
    expect(E.insights(read([item({ sold30: 15, sold90: 90 })]), "en").summary).toContain("50% below its 90-day rate");
    expect(E.insights(read([item({})]), "en").summary).not.toContain("90-day rate");
  });

  it("a percentage in an amount or quantity cell is never read as a number", () => {
    const rows = "Item,Cost SAR,Price SAR,Qty,Sold 30 days,Sold 90 days\nTea,30%,15,20,30,90\nRice,25.5,40,17,5,60\nSalt,2,3,١٥٪,10,30".split("\n").map(l => l.split(","));
    const P = E.prepare("f.csv", [{ name: "csv", rows, start: 0, merges: [] }]);
    const C = E.combine([{ P, map: P.map, branch: "" }], { unit: { "f0:u1": "riyal", "f0:u2": "riyal" } }, { asOf: DAY });
    expect(C.items.map((i: { cost: number | null }) => i.cost)).toEqual([null, 25.5, 2]);
    expect(C.items.map((i: { qty: number | null }) => i.qty)).toEqual([20, 17, null]);
    const R = E.analyze(C.items, {}, DAY);
    expect(R.problems.find((p: { kind: string }) => p.kind === "pctCell").rows).toEqual([2, 4]);
  });

  it("the sample shop reads clean in three languages, six cards at most and the rest under «more»", () => {
    const R = E.analyze(E.sample(DAY), {}, DAY);
    expect(R.problems.some((p: { kind: string }) => p.kind === "saleClash")).toBe(false);
    for (const lang of LANGS) {
      const r = E.insights(R, lang);
      expect(r.insights.length).toBeLessThanOrEqual(6);
      expect(r.insights[0].k).toBe("reorder");
      expect(r.more.map((x: { k: string }) => x.k)).toEqual(expect.arrayContaining(["cat", "abc"]));
      for (const x of [...r.insights, ...r.more]) expect([x.title, x.body, x.action].join(" ")).not.toMatch(/undefined|null|NaN|Infinity/);
    }
  });
});
