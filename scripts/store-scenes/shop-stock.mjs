// The Shop Stock scene's figures (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»): the store shows the tool at work on the tool's own sample shop,
// so every number on the scene is the engine's own answer, not a picture. The object is the shop's shelves: every item of the sample that the engine calls
// dead at one of the thresholds the buyer can pick, and every item it puts on this week's order. For each threshold the tool lets its user set
// (settings.deadDays; the rest at the engine's DEFAULTS) the engine runs once on the same sample and the same day, and the scene keeps what it said:
// which items are dead and the money stuck in each (at cost), the cash its clearance prices bring back, and this week's order.
// Written to shared/storeScenes/shopStock.ts; shopStockScene.test.ts checks it against the engine.
//   node scripts/store-scenes/shop-stock.mjs            write the file
//   node scripts/store-scenes/shop-stock.mjs --print    print it
import { readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

/** The thresholds the buyer can pick: four of the tool's own choices (app.js DEAD_OPTS 30/60/90/120/180; 60 gives the same answer as 90 on this sample). */
export const DEAD_CHOICES = [30, 90, 120, 180];
/** "Today" for the sample: fixed, so the file only changes when the engine or its sample does. */
export const TODAY = "2026-12-23T12:00:00Z";
const PER_SHELF = 5;
// The box labels: a short name of each item that can stand on the shelves, in the three languages of the store (the engine's own names are long and
// have no Urdu), each word short enough for a box about 50 px wide on a phone. The script stops if an item reaches the shelves without one.
const SHORT = {
  G01: { ar: "أرز بسمتي", en: "Rice", ur: "چاول" },
  G03: { ar: "زيت", en: "Oil", ur: "تیل" },
  G04: { ar: "حليب", en: "Milk", ur: "دودھ" },
  D01: { ar: "مياه", en: "Water", ur: "پانی" },
  D06: { ar: "قهوة عربية", en: "Coffee", ur: "قہوہ" },
  D08: { ar: "مشروب غازي", en: "Soda", ur: "سوڈا" },
  C05: { ar: "شامبو سجاد", en: "Carpet shampoo", ur: "قالین شیمپو" },
  C07: { ar: "معطر جو", en: "Air spray", ur: "ایئر اسپرے" },
  P03: { ar: "عطر رجالي", en: "Perfume", ur: "پرفیوم" },
  P06: { ar: "كريم مرطب", en: "Face cream", ur: "کریم" },
  P07: { ar: "شفرات حلاقة", en: "Razors", ur: "بلیڈ" },
  A01: { ar: "شاحن سريع", en: "Charger", ur: "چارجر" },
  A04: { ar: "جراب آيفون", en: "Phone case", ur: "موبائل کور" },
  A06: { ar: "باور بانك", en: "Power bank", ur: "پاور بینک" },
  A07: { ar: "حامل سيارة", en: "Car holder", ur: "کار ہولڈر" },
};

const r2 = x => Math.round(x * 100) / 100;
/** Whole riyals that add up exactly to the whole-riyal total: each part rounded, and the largest part takes what the rounding left over. */
function wholeParts(values, total) {
  const parts = values.map(value => Math.round(value));
  if (!parts.length) return parts;
  const largest = parts.reduce((best, value, index) => (value > parts[best] ? index : best), 0);
  parts[largest] += Math.round(total) - parts.reduce((sum, value) => sum + value, 0);
  return parts;
}

export function shopStockScene(root = ".") {
  const context = {};
  context.window = context;
  for (const file of ["client/public/tools/shop-stock/kit.js", "client/public/tools/shop-stock/engine.js"]) runInNewContext(readFileSync(`${root}/${file}`, "utf8"), context, { filename: file });
  const E = context.ShopStockEngine;
  const today = runInNewContext(`new Date(${JSON.stringify(TODAY)})`, context); // a Date of the engine's own realm, as in the browser
  const list = E.sample(today);
  const runs = DEAD_CHOICES.map(deadDays => {
    const R = E.analyze(list, { ...E.DEFAULTS, deadDays }, today);
    const t = R.totals;
    if (t.deadCount !== R.dead.length || t.reorderCount !== R.reorder.length) throw new Error(`the engine's totals do not count its own lists at ${deadDays} days`);
    const deadCost = Math.round(t.deadCost), reorderCost = Math.round(t.reorderCost), clearCash = Math.round(t.clearCash);
    const stuck = wholeParts(R.dead.map(item => item.stockCost), t.deadCost);
    const paid = wholeParts(R.reorder.map(item => item.orderCost), t.reorderCost);
    return {
      deadDays, deadCount: R.dead.length, deadCost, clearCash, reorderCount: R.reorder.length, reorderCost,
      clearCovers: t.clearCash >= t.reorderCost, clearShare: reorderCost > 0 ? Math.round((t.clearCash / t.reorderCost) * 100) : 0,
      dead: R.dead.map((item, index) => ({ sku: item.sku, stuck: stuck[index], days: item.daysSince })),
      reorder: R.reorder.map((item, index) => ({ sku: item.sku, qty: item.orderQty, cost: paid[index] })),
      items: R.items, asOf: R.asOf,
    };
  });
  // the shelves: every item that is dead or to order in one of the runs, in the sample's own order (it is grouped by aisle), five to a shelf
  const onShelf = new Set(runs.flatMap(run => [...run.dead, ...run.reorder].map(item => item.sku)));
  const base = runs.find(run => run.deadDays === E.DEFAULTS.deadDays) ?? runs[0];
  const S = E.DEFAULTS;
  const items = base.items.filter(item => onShelf.has(item.sku)).map(item => {
    if (!SHORT[item.sku]) throw new Error(`no short name for ${item.sku} (${item.name.ar})`);
    // how full the box is: what is on the shelf against the engine's target stock (lead time + cycle + safety days of sales); a box that does not sell is full
    const fill = item.target > 0 ? r2(Math.min(1, item.qty / item.target)) : 1;
    // the source of its number (owner 2026-12-23, «نسبق حتى الذكاء الاصطناعي»): the item's own row of the sample stock file, and the rule the engine
    // applied to it, with the engine's own figures for that item, so the card on the scene can write the sum out and the buyer can check it by hand.
    const row = { qty: item.qty, cost: item.cost, price: item.price, lastSale: item.lastSale, sold30: item.sold30, sold90: item.sold90, lead: item.lead };
    const asDead = runs.map(run => run.items.find(one => one.sku === item.sku)).find(one => one.dead);
    const asOrder = runs.map(run => run.items.find(one => one.sku === item.sku)).find(one => one.orderQty > 0 && !one.dead);
    let clear = null, order = null;
    if (asDead) {
      const c = asDead.clear;
      clear = { stuck: r2(asDead.stockCost), price: c.price, pct: Math.round(c.pct * 100), cash: r2(c.cashBack), underCost: c.underCost };
      if (r2(item.qty * item.cost) !== clear.stuck || r2(item.qty * c.price) !== clear.cash) throw new Error(`the clearance sum of ${item.sku} does not hold`);
    }
    if (asOrder) {
      // the engine orders when the shelf is at or under the reorder point (sales over the lead time and the safety days), and orders up to the sales of
      // lead + cycle + safety days: so the need is the order plus what is on the shelf, and the shelf is at most the reorder point rounded down
      const need = asOrder.orderQty + asOrder.qty, rop = Math.floor(asOrder.rop + 1e-9);
      if (need !== Math.ceil(asOrder.target - 1e-9) || asOrder.qty > rop) throw new Error(`the order sum of ${item.sku} does not hold`);
      order = { daily: r2(asOrder.daily), rop, ropDays: asOrder.lead + S.safetyDays, days: asOrder.lead + S.cycleDays + S.safetyDays, need, qty: asOrder.orderQty, cost: r2(asOrder.orderCost) };
    }
    return { sku: item.sku, name: item.name, short: SHORT[item.sku], qty: item.qty, daysSince: item.daysSince, fill, row, clear, order };
  });
  const shelves = [];
  for (let at = 0; at < items.length; at += PER_SHELF) shelves.push(items.slice(at, at + PER_SHELF));
  return {
    asOf: base.asOf, itemCount: list.length, defaultDays: E.DEFAULTS.deadDays, rules: { cycleDays: S.cycleDays, safetyDays: S.safetyDays }, shelves,
    runs: runs.map(({ items: _items, asOf: _asOf, ...run }) => run),
  };
}

const banner = "// Written by scripts/store-scenes/shop-stock.mjs from the Shop Stock tool's own sample and engine: do not edit by hand (shopStockScene.test.ts).\n";
export const render = scene => `${banner}export const SHOP_STOCK_SCENE = ${JSON.stringify(scene, null, 2)} as const;\n`;
if (import.meta.url === `file://${process.argv[1]}`) {
  const text = render(shopStockScene());
  if (process.argv.includes("--print")) process.stdout.write(text); else writeFileSync("shared/storeScenes/shopStock.ts", text);
}
