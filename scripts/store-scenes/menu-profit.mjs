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
  for (const file of ["client/public/tools/kit/kit.js", "client/public/tools/profit-lens/engine.js", "client/public/tools/menu-profit/engine.js"]) runInNewContext(readFileSync(`${root}/${file}`, "utf8"), context, { filename: file });
  const E = context.MenuEngine;
  const menu = E.sample();
  const dish = menu.dishes[0];
  const app = menu.channels.find(channel => channel.id === "appA");
  const dine = menu.channels.find(channel => channel.id === "dine");
  const r2 = x => Math.round(x * 100) / 100;
  const at = (channel, price) => {
    const one = { ...dish, chPrice: { [channel.id]: price } };
    const result = E.dishChannel(menu, one, channel);
    // shown to the halala: each part rounded, and the largest part takes the rounding left over, so the parts and what is left add up to the price exactly
    const parts = Object.fromEntries(Object.entries(result.parts).map(([key, value]) => [key, r2(value)]));
    const profit = r2(result.profit);
    const residual = r2(price - profit - Object.values(parts).reduce((sum, value) => sum + value, 0));
    const largest = Object.keys(parts).reduce((a, b) => (parts[a] >= parts[b] ? a : b));
    parts[largest] = r2(parts[largest] + residual);
    return { price, profit, margin: r2(result.margin * 100), parts };
  };
  const prices = [];
  for (let price = dish.price; price <= dish.price + 12; price += 1) prices.push(at(app, price));
  return {
    dish: dish.name, place: menu.name, channel: app.name, dineName: dine.name, menuPrice: dish.price, monthlyOnApp: Math.round(dish.qty * (app.share / 100)),
    breakEven: E.priceForProfit(menu, dish, app, 0), dine: at(dine, dish.price), steps: prices,
  };
}

const banner = "// Written by scripts/store-scenes/menu-profit.mjs from the Menu Profit tool's own sample and engine: do not edit by hand (menuProfitScene.test.ts).\n";
export const render = scene => `${banner}export const MENU_PROFIT_SCENE = ${JSON.stringify(scene, null, 2)} as const;\n`;
if (import.meta.url === `file://${process.argv[1]}`) {
  const text = render(menuProfitScene());
  if (process.argv.includes("--print")) process.stdout.write(text); else writeFileSync("shared/storeScenes/menuProfit.ts", text);
}
