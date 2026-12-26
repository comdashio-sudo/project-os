// The Quote Builder scene's figures (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»): the store shows the tool at work on the tool's own sample, so
// every figure on the scene is the engine's own answer, not a picture. The sample is the eight lines the fictional «مؤسسة نسيم البرودة للتكييف» types
// the way it would on WhatsApp; the engine reads each line (parseText), prices the quote (totals), writes the total in words (tafqeet / wordsEn), and,
// with the sample's own internal costs, says whether the first payment covers what the seller spends before the second one (analyze). The one input
// the scene lets the buyer change is the quote's payment terms, the engine's three presets (TERMS): each chip is one precomputed engine run.
// The sample (SAMPLE, COSTS) lives in the tool's app.js beside DOM code, so only those two literals are read out of it and run in the engine's context.
// Written to shared/storeScenes/quoteBuilder.ts; quoteBuilderScene.test.ts checks it against the engine.
//   node scripts/store-scenes/quote-builder.mjs            write the file
//   node scripts/store-scenes/quote-builder.mjs --print    print it
import { readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// the sample's own order of the presets is 30/40/30 (app.js sampleState); the scene opens on it and offers the other two
const PRESETS = ["304030", "5050", "adv100"];

export function quoteBuilderScene(root = ".") {
  const context = {};
  context.window = context;
  for (const file of ["client/public/tools/kit/kit.js", "client/public/tools/quote-builder/engine.js"]) runInNewContext(readFileSync(`${root}/${file}`, "utf8"), context, { filename: file });
  const app = readFileSync(`${root}/client/public/tools/quote-builder/app.js`, "utf8");
  const sampleSource = app.match(/\nvar SAMPLE = \{[\s\S]*?\n\};\n/)?.[0];
  const costSource = app.match(/\nvar COSTS = \[[^\]]*\];/)?.[0];
  const sampleTerms = app.match(/terms: \{ preset: '(\w+)'/)?.[1];
  if (!sampleSource || !costSource || !sampleTerms) throw new Error("the Quote Builder sample (SAMPLE, COSTS, terms) was not found in app.js");
  runInNewContext(`${sampleSource}${costSource}\nwindow.__sample = { SAMPLE: SAMPLE, COSTS: COSTS };`, context, { filename: "quote-builder/app.js (sample)" });
  const E = context.QuoteEngine;
  const DK = context.DK;
  const { SAMPLE, COSTS } = context.__sample;
  if (sampleTerms !== PRESETS[0]) throw new Error(`the sample's payment terms are ${sampleTerms}, the scene opens on ${PRESETS[0]}`);

  const read = { ar: E.parseText(SAMPLE.ar.text), en: E.parseText(SAMPLE.en.text) };
  if (read.ar.items.length !== read.en.items.length) throw new Error("the Arabic and English samples read a different number of lines");
  read.ar.items.forEach((item, i) => {
    const twin = read.en.items[i];
    if (item.qty !== twin.qty || item.price !== twin.price || item.unit !== twin.unit) throw new Error(`line ${i + 1} reads differently in Arabic and English`);
  });
  // the quote exactly as the tool's sampleState builds it from the Arabic sample (its own costs, VAT on, no discount, five working days from the advance)
  const quote = preset => ({
    no: "QT-0142", date: "2026-12-23", validDays: 14, subject: SAMPLE.ar.subject, seller: SAMPLE.ar.seller, client: SAMPLE.ar.client,
    terms: { preset, custom: [] }, period: { n: 5, unit: "wday", start: "adv" }, discount: { type: "amt", value: 0 }, vat: true, notes: SAMPLE.ar.notes,
    lines: read.ar.items.map((item, i) => ({ desc: item.desc, qty: item.qty, unit: item.unit, price: item.price, cost: COSTS[i] || 0, level: item.level, flags: item.flags })),
  });
  const r2 = E.r2;
  const M = n => E.money(n, "ar", Number.isInteger(r2(n)) ? 0 : 2);
  const base = E.totals(quote(PRESETS[0]));

  const terms = PRESETS.map(preset => {
    const q = quote(preset);
    const T = E.totals(q);
    const A = E.analyze(q, "ar");
    if (T.total !== base.total || T.sub !== base.sub) throw new Error("the payment terms changed the quote's total");
    // what the engine's review says about cash: the first payment before VAT against the lines' cost (analyze's «ستموّل … من جيبك» / «الدفعة الأولى تغطي تكلفتك»)
    const firstNet = r2(T.net * (T.pay[0].pct / 100));
    const gap = r2(T.cost - firstNet);
    const funds = gap > 0 && T.pay.length > 1;
    const said = A.insights.find(insight => (funds ? insight.title.includes(M(gap)) && insight.tone === "warn" : insight.title === "الدفعة الأولى تغطي تكلفتك" && insight.tone === "good"));
    if (!said) throw new Error(`the engine's review does not say the scene's cash verdict for ${preset}`);
    return {
      id: preset,
      stages: T.pay.map(stage => ({ pct: stage.pct, label: { ar: stage.label.ar, en: stage.label.en }, amount: stage.amount })),
      firstPaid: T.pay[0].amount, firstNet, verdict: funds ? "funds" : "covered", fromPocket: funds ? gap : 0,
    };
  });

  return {
    seller: { ar: SAMPLE.ar.seller.name, en: SAMPLE.en.seller.name },
    client: { ar: SAMPLE.ar.client.name, en: SAMPLE.en.client.name },
    subject: { ar: SAMPLE.ar.subject, en: SAMPLE.en.subject },
    // the message as typed, one entry per line; figures shown 0-9 (the screens' rule), the engine read them from the same text
    chat: { ar: SAMPLE.ar.text.split("\n").map(line => DK.latinDigits(line)), en: SAMPLE.en.text.split("\n").map(line => DK.latinDigits(line)) },
    lines: read.ar.items.map((item, i) => ({
      desc: { ar: item.desc, en: read.en.items[i].desc }, unit: { ar: E.unitLabel(item.unit, "ar"), en: E.unitLabel(item.unit, "en") },
      qty: item.qty, price: item.price, amount: base.lines[i].amount,
    })),
    sub: base.sub, vat: base.vat, total: base.total,
    words: { ar: E.tafqeet(base.total), en: E.wordsEn(base.total) },
    cost: base.cost,
    terms,
  };
}

const banner = "// Written by scripts/store-scenes/quote-builder.mjs from the Quote Builder tool's own sample and engine: do not edit by hand (quoteBuilderScene.test.ts).\n";
export const render = scene => `${banner}export const QUOTE_BUILDER_SCENE = ${JSON.stringify(scene, null, 2)} as const;\n`;
if (import.meta.url === `file://${process.argv[1]}`) {
  const text = render(quoteBuilderScene());
  if (process.argv.includes("--print")) process.stdout.write(text); else writeFileSync("shared/storeScenes/quoteBuilder.ts", text);
}
