// Menu Profit wording (critic 2026-12-26): a loss made only in the dining room is not headed «on delivery», and a kept period does not also
// say it is priced at today's prices. The browser journey checks both on the page in Arabic; this checks the three languages' words.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const app = readFileSync("client/public/tools/menu-profit/app.js", "utf8");
const all = (key: string) => [...app.matchAll(new RegExp(key + ": '([^']*)'", "g"))].map(m => m[1]);

describe("menu profit: the loss heading follows the real channel", () => {
  it("has a dining-room and a mixed heading in Arabic, English and Urdu, none of them naming delivery", () => {
    for (const key of ["kLossDine", "kLossAll"]) {
      const words = all(key);
      expect(words).toHaveLength(3);
      for (const w of words) expect(w).not.toMatch(/توصيل|delivery|ڈیلیوری/i);
    }
  });
  it("the card's heading takes its channel from the engine's one place", () => {
    expect(app).toMatch(/const lossHead = \(ls\) => \(\{ delivery: 'kLoss', dine: 'kLossDine', both: 'kLossAll' \}\)\[E\.lossWhere\(ls\)\];/);
  });
  it("a kept period shows no «today's prices» tag; only an old one does", () => {
    expect(app).toMatch(/w\.held && !list \? '' :/);
  });
});

// Every sentence of the reading that names a channel for a loss reads it from one place (E.lossWhere), so on three menus, dine-in only,
// delivery only and mixed, in Arabic, English and Urdu, no sentence names a channel the menu does not have (critic 2026-12-26, 16:40).
type Menu = Record<string, any>;
type MP = { blankMenu: (l: string) => Menu; blankChannel: (k: string, l: string) => Menu; withIds: (s: Menu) => Menu; lossWhere: (ls: { kind: string }[]) => string;
  evaluate: (s: Menu, lang: string) => { summary: string; insights: { title: string; body: string; action: string }[] } };
const loadMP = (): MP => {
  const context: Record<string, unknown> = {};
  const run = (file: string) => { context.module = { exports: {} }; runInNewContext(readFileSync(file, "utf8"), context, { filename: file }); return (context.module as { exports: unknown }).exports; };
  const DK = run("client/public/tools/menu-profit/kit.js"), PL = run("client/public/tools/menu-profit/pl-engine.js");
  context.require = (name: string) => (/kit/.test(name) ? DK : PL);
  return run("client/public/tools/menu-profit/engine.js") as MP;
};
const MPE = loadMP();
const menuOf = (kinds: string[], lang: string) => {
  const s = MPE.blankMenu(lang); s.vatRegistered = false;
  s.channels = kinds.map(k => k === "dine" ? Object.assign(s.channels.find((c: Menu) => c.kind === "dine"), { share: 0, payment: 0 }) : Object.assign(MPE.blankChannel(k, lang), { share: 0, commission: k === "app" ? 35 : 0, delivery: k === "own" ? 6 : 0, items: 1, bag: 0, payment: 0, fixedFee: 0, promo: 0, uplift: 0 }));
  s.channels.forEach((c: Menu) => { c.share = Math.round(100 / kinds.length); }); s.channels[0].share += 100 - s.channels.reduce((a: number, c: Menu) => a + c.share, 0);
  // a dish that costs 10, with 8 of labour, sold at 17: it loses on every channel
  s.dishes = [{ id: "d1", name: "X", price: 17, qty: 100, packaging: 0, labour: 8, chPrice: {}, off: {}, ingredients: [{ id: "g1", name: "Y", packPrice: 10, packSize: 1, packUnit: "pc", qty: 1, unit: "pc", waste: 0 }] }];
  return MPE.withIds(s);
};
const WORDS = { delivery: /توصيل|delivery|ڈیلیوری/i, dine: /الصالة|صالة|dining room|\bhall\b|ہال/i };
describe.each(["ar", "en", "ur"])("menu profit (%s): the reading names only the channels the menu has", (lang) => {
  it.each<[string, string[], string]>([["dine-in only", ["dine"], "dine"], ["delivery only", ["app"], "delivery"], ["own delivery only", ["own"], "delivery"], ["mixed", ["dine", "app"], "both"]])("%s", (_, kinds, where) => {
    const S = menuOf(kinds, lang), r = MPE.evaluate(S, lang);
    expect(r.insights.some(i => (i as { key?: string }).key === "loss")).toBe(true);
    const text = [r.summary, ...r.insights.map(i => i.title)].join(" | ");
    if (where === "dine") expect(text).not.toMatch(WORDS.delivery);
    if (where === "delivery") expect(text).not.toMatch(WORDS.dine);
    if (where === "both") { expect(text).toMatch(WORDS.dine); expect(text).toMatch(WORDS.delivery); }
  });
  it("the card's heading and the reading's sentences read the same place", () => {
    expect(MPE.lossWhere([{ kind: "dine" }])).toBe("dine");
    expect(MPE.lossWhere([{ kind: "app" }, { kind: "own" }])).toBe("delivery");
    expect(MPE.lossWhere([{ kind: "dine" }, { kind: "app" }])).toBe("both");
    expect(MPE.lossWhere([])).toBe("delivery");
  });
});

describe("menu profit (ar): the loss sentence's verb agrees with the count (quality 2026-12-26)", () => {
  it.each<[number, RegExp]>([[1, /طبق واحد يخسر /], [2, /طبقان يخسران /]])("%i losing dish(es)", (n, re) => {
    const S = menuOf(["dine"], "ar"); S.dishes = Array.from({ length: n }, (_, k) => Object.assign(JSON.parse(JSON.stringify(S.dishes[0])), { id: "d" + k, name: "X" + k }));
    expect(MPE.evaluate(MPE.withIds(S), "ar").summary).toMatch(re);
  });
});
