// The Cashflow Simulator scene's figures (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»): the store shows the tool at work on the tool's own
// sample, so every number on the scene is the engine's own answer, not a picture. The fictional «شركة نسق للخدمات الفنية» over the tool's 12 months:
// the closing cash of each month, and the strongest lever the tool itself finds on that sample, moving the down payment of the new service van to a
// later month. The tool tried every later month and picked one; the scene keeps each month from the planned one to the tool's pick, each a real re-run.
// Written to shared/storeScenes/cashflowSimulator.ts; cashflowSimulatorScene.test.ts checks it against the engine.
//   node scripts/store-scenes/cashflow-simulator.mjs            write the file
//   node scripts/store-scenes/cashflow-simulator.mjs --print    print it
import { readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

export function cashflowSimulatorScene(root = ".") {
  const context = {};
  context.window = context;
  for (const file of ["client/public/tools/kit/kit.js", "client/public/tools/cashflow-simulator/engine.js"]) runInNewContext(readFileSync(`${root}/${file}`, "utf8"), context, { filename: file });
  const E = context.CashflowEngine;
  const model = E.normalize(E.sample());
  const scenario = E.PRESETS.base;
  const base = E.run(model, scenario);
  const levers = E.levers(model, scenario);
  const lever = levers.find(one => one.key === "delay");
  if (!lever) throw new Error("the sample no longer offers the delay lever");
  const van = model.oneoffs[lever.idx];
  // shown to the riyal, as the tool's own table does: each month's closing cash rounded, and every figure the scene states read from those rounded closes
  const option = month => {
    const changed = JSON.parse(JSON.stringify(model));
    changed.oneoffs[lever.idx].month = month;
    const result = E.run(changed, scenario);
    const closes = result.rows.map(row => Math.round(row.close));
    const low = Math.min(...closes);
    return { month, closes, lowest: low, lowestMonth: closes.indexOf(low), below: closes.flatMap((value, i) => (value < 0 ? [i] : [])) };
  };
  const options = [];
  for (let month = lever.from; month <= lever.to; month += 1) options.push(option(month));
  const plannedLow = options[0].lowest;
  for (const one of options) one.gain = one.lowest - plannedLow;
  const together = E.combined(model, scenario, levers.slice(0, 3)).result;
  const togetherCloses = together.rows.map(row => Math.round(row.close));
  const togetherLow = Math.min(...togetherCloses);
  return {
    company: base.model.company,
    year: model.start.y,
    months: base.rows.map(row => ({ m: row.m, ar: E.monthLabel(model.start, row.i, "ar", true), en: E.monthLabel(model.start, row.i, "en", true) })),
    openingCash: model.openingCash,
    minBalance: model.minBalance,
    van: { label: van.label, payment: Math.round(van.amount * (van.vatable ? 1 + E.VAT : 1)), vat: van.vatable ? Math.round(van.amount * E.VAT) : 0, planned: lever.from, toolPick: lever.to },
    lever: { ar: E.leverText(lever, base, "ar"), en: E.leverText(lever, base, "en") },
    options,
    together: { count: Math.min(3, levers.length), lowest: togetherLow, lowestMonth: togetherCloses.indexOf(togetherLow) },
  };
}

const banner = "// Written by scripts/store-scenes/cashflow-simulator.mjs from the Cashflow Simulator tool's own sample and engine: do not edit by hand (cashflowSimulatorScene.test.ts).\n";
export const render = scene => `${banner}export const CASHFLOW_SIMULATOR_SCENE = ${JSON.stringify(scene, null, 2)} as const;\n`;
if (import.meta.url === `file://${process.argv[1]}`) {
  const text = render(cashflowSimulatorScene());
  if (process.argv.includes("--print")) process.stdout.write(text); else writeFileSync("shared/storeScenes/cashflowSimulator.ts", text);
}
