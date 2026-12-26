// The Menu Profit scene's figures (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»): the store shows the tool at work on the tool's own sample menu,
// so every number on the scene is the engine's own answer, not a picture. One dish, the classic burger of the fictional «برجر وكافيه الورد», sold
// through the sample's delivery app (A): for each menu price on that app, what is left of the price after food, packing, labour, the app's commission and
// fee, the promotion the restaurant funds and VAT. Written to shared/storeScenes/menuProfit.ts; menuProfitScene.test.ts checks it against the engine.
//   node scripts/store-scenes/menu-profit.mjs            write the file
//   node scripts/store-scenes/menu-profit.mjs --print    print it
import { readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

export function menuProfitScene(root = ".") {
  const context = {};
  context.window = context;
  // the page's own scripts: its kit (with the shared number reader), Profit Lens's engine as the page loads it, and Menu Profit's engine (2026-12-24f)
  const run = file => runInNewContext(readFileSync(`${root}/${file}`, "utf8"), context, { filename: file });
  context.module = { exports: {} }; run("client/public/tools/menu-profit/kit.js"); context.DK = context.module.exports; delete context.module; // the kit's Node form, as the engines take it
  for (const file of ["client/public/tools/menu-profit/pl-engine.js", "client/public/tools/menu-profit/engine.js"]) run(file);
  const E = context.MenuEngine;
  const S = E.sample("ar"), R = E.readMenu(S), N = R.N;
  const dish = N.dishes[0], raw = S.dishes[0], food = E.dishCost(dish).food;
  const app = N.channels.find(channel => channel.id === "appA");
  const dine = N.channels.find(channel => channel.kind === "dine");
  const named = id => S.channels.find(channel => channel.id === id).name;
  const two = x => ({ ar: x.ar, en: x.en });
  const r2 = x => Math.round(x * 100) / 100;
  // the month on the app is the tool's own: the dish's unrounded profit times its unrounded orders, rounded once (the tool says 556 where the rounded
  // profit times the rounded orders said 557: critic, 2026-12-25)
  const orders = dish.qty * E.dishShares(N, dish)[app.id];
  const at = (channel, price) => {
    const result = E.cellAt(N, dish, channel, food, price);
    // shown to the halala: each part rounded, and the largest part takes the rounding left over, so the parts and what is left add up to the price exactly
    const parts = Object.fromEntries(Object.entries(result.parts).map(([key, value]) => [key, r2(value)]));
    const profit = r2(result.profit);
    const residual = r2(price - profit - Object.values(parts).reduce((sum, value) => sum + value, 0));
    const largest = Object.keys(parts).reduce((a, b) => (parts[a] >= parts[b] ? a : b));
    parts[largest] = r2(parts[largest] + residual);
    return { price, profit, margin: r2(result.margin * 100), parts, month: channel === app ? r2(result.profit * orders) : r2(result.profit * dish.qty * E.dishShares(N, dish)[channel.id]) };
  };
  const prices = [];
  for (let price = dish.price; price <= dish.price + 12; price += 1) prices.push(at(app, price));
  // v7 (quality passed 953790e7, coordinator 2026-12-25): the sample's own month as two saved periods with real dates, each dish's monthly sales split by
  // days (the second period takes what the first leaves, so the month's quantities are the sample's), and «ماذا أغيّر»'s top five on the sample
  const first = {}, second = {};
  S.dishes.forEach(d => { first[d.id] = Math.round((d.qty * 21) / 31); second[d.id] = d.qty - first[d.id]; });
  const month = E.monthResult({ ...S, weeks: [{ id: "a", start: "2026-12-01", end: "2026-12-21", qty: first }, { id: "b", start: "2026-12-22", end: "2026-12-31", qty: second }] }, "2026-12");
  const moves = E.moves(S).list.filter(move => !move.push).slice(0, 5).map(move => ({
    kind: move.kind, dish: move.dish === undefined ? null : two(S.dishes[move.dish].name), channel: move.ch ? two(named(move.ch)) : null,
    from: move.from ?? null, to: move.to ?? null, pct: move.pct ?? null, gain: r2(move.gain),
  }));
  return {
    month: { periods: month.weeks.map(w => ({ start: w.start, end: w.end, days: w.days, profit: r2(w.profit) })), profit: r2(month.profit), days: month.days, daysInMonth: month.daysInMonth },
    moves,
    dish: two(raw.name), place: two(S.name || { ar: "برجر وكافيه الورد", en: "Al Ward Burger & Café" }), channel: two(named(app.id)), dineName: two(named(dine.id)), menuPrice: dish.price,
    monthlyOnApp: Math.round(orders), breakEven: r2(E.priceForProfitRaw(N, dish, app, food, 0)), dine: at(dine, dish.price), steps: prices,
  };
}

const banner = "// Written by scripts/store-scenes/menu-profit.mjs from the Menu Profit tool's own sample and engine: do not edit by hand (menuProfitScene.test.ts).\n";
export const render = scene => `${banner}export const MENU_PROFIT_SCENE = ${JSON.stringify(scene, null, 2)} as const;\n`;
if (import.meta.url === `file://${process.argv[1]}`) {
  const text = render(menuProfitScene());
  if (process.argv.includes("--print")) process.stdout.write(text); else writeFileSync("shared/storeScenes/menuProfit.ts", text);
}
