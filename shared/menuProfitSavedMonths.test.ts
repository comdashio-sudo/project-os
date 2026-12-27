// Menu Profit (client/public/tools/menu-profit), owner 2026-12-26: «ربح ديسمبر المحفوظ 70 ريالًا، يصبح 90 بمجرد تعديل سعر البيع لاحقًا» and «استعادة ملف بفترة
// مكررة تعطي 140 بدل 70». A saved period keeps the menu it was saved with, whatever is edited later; no day counts twice. And the critic's two pasted-
// table faults: the tool's own instruction line as the heading row, and a total row read as a dish.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type S = Record<string, any>;
type Engine = {
  blankMenu: (lang: string) => S; blankChannel: (kind: string, lang: string) => S; withIds: (s: S) => S; snapMenu: (s: S) => S;
  monthResult: (s: S, ym: string) => { ok: boolean; profit: number | null; overlap: unknown[]; legacy: number; weeks: { held: boolean; saved: string | null }[] };
  parseTable: (text: string, picks?: Record<string, string>) => { problems: unknown[]; skipped: { row: number; raw: string }[]; dishes: { name: string; ingredients: unknown[] }[] | null; total: number | null };
};
const load = (): Engine => {
  const context: Record<string, unknown> = {};
  const run = (file: string) => { context.module = { exports: {} }; runInNewContext(readFileSync(file, "utf8"), context, { filename: file }); return (context.module as { exports: unknown }).exports; };
  const DK = run("client/public/tools/menu-profit/kit.js"), PL = run("client/public/tools/menu-profit/pl-engine.js");
  context.require = (name: string) => (/kit/.test(name) ? DK : PL);
  return run("client/public/tools/menu-profit/engine.js") as Engine;
};
const E = load();
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
// one dish at 17, costing 10, 10 sold in the hall only, no VAT: one saved period of December earns 70
const menu = (lang: string) => {
  const s = E.blankMenu(lang); s.vatRegistered = false;
  s.channels = s.channels.filter((c: S) => c.kind === "dine").map((c: S) => Object.assign(c, { share: 100, payment: 0, uplift: 0 }));
  s.dishes = [{ id: "d1", name: lang === "en" ? "Shawarma" : "شاورما", price: 17, qty: 10, packaging: 0, labour: 0, chPrice: {}, off: {}, ingredients: [{ id: "g1", name: "دجاج", packPrice: 10, packSize: 1, packUnit: "pc", qty: 1, unit: "pc", waste: 0 }] }];
  return E.withIds(s);
};
const saved = (lang: string) => { const s = menu(lang); s.weeks = [{ id: "p1", start: "2026-12-01", end: "2026-12-31", qty: { d1: 10 }, menu: E.snapMenu(s), saved: "2026-12-26" }]; return s; };
const december = (s: S) => E.monthResult(E.withIds(s), "2026-12");

describe.each(["ar", "en", "ur"])("menu profit (%s): a saved period keeps the figures it was saved with", (lang) => {
  it("saved: December earns 70", () => expect(december(saved(lang)).profit).toBeCloseTo(70, 9));
  it.each<[string, (s: S) => void]>([
    ["the selling price edited to 19", s => { s.dishes[0].price = 19; }],
    ["the pack price edited 10 to 8, with no date", s => { s.dishes[0].ingredients[0].packPrice = 8; }],
    ["the recipe quantity edited to 2", s => { s.dishes[0].ingredients[0].qty = 2; }],
    ["the dish deleted", s => { s.dishes = []; }],
    ["the dish renamed", s => { s.dishes[0].name = "X"; }],
    ["VAT registration turned on", s => { s.vatRegistered = true; }],
    ["labour per dish added", s => { s.dishes[0].labour = 3; }],
    ["the payment fee edited", s => { s.channels[0].payment = 5; }],
    ["a delivery app added", s => { s.channels.push(Object.assign(E.blankChannel("app", lang), { share: 50, commission: 25 })); }],
    ["a dated supplier price entered afterwards", s => { s.priceLog = [{ key: "any", was: 10, price: 8, from: "2026-12-01" }]; }],
  ])("NEGATIVE: %s does not move it", (_, edit) => {
    const s = saved(lang); edit(s);
    const m = december(s);
    expect(m.ok).toBe(true); expect(m.profit).toBeCloseTo(70, 9); expect(m.weeks[0].held).toBe(true);
  });
  it("saved, edited, written to a file and opened again: still 70", () => {
    const s = saved(lang); s.dishes[0].price = 19;
    const back = JSON.parse(JSON.stringify({ kind: "dashio-menu-profit", v: 7, S: s })).S;
    expect(december(back).profit).toBeCloseTo(70, 9);
  });
  it("a period saved before this record has no menu of its own: it is marked, never shown as kept", () => {
    const s = saved(lang); delete s.weeks[0].menu; delete s.weeks[0].saved;
    const m = december(s);
    expect(m.weeks[0].held).toBe(false); expect(m.legacy).toBe(1);
  });
});

describe("menu profit: no route counts the same days twice", () => {
  it.each<[string, (s: S) => void]>([
    ["the same period twice", s => { s.weeks.push(copy(s.weeks[0])); }],
    ["a period overlapping from 15 December", s => { s.weeks.push(Object.assign(copy(s.weeks[0]), { id: "p2", start: "2026-12-15", end: "2026-12-31" })); }],
    ["an old 7-day week inside the month", s => { s.weeks.push({ id: "w", start: "2026-12-10", qty: { d1: 2 } }); }],
  ])("NEGATIVE: %s gives no total, and names the shared days", (_, add) => {
    const s = saved("ar"); add(s);
    const m = december(s);
    expect(m.ok).toBe(false); expect(m.profit).toBeNull(); expect(m.overlap.length).toBeGreaterThan(0);
  });
  it("two periods side by side are both counted", () => {
    const s = saved("en"); s.weeks = [Object.assign(copy(s.weeks[0]), { end: "2026-12-15" }), Object.assign(copy(s.weeks[0]), { id: "p2", start: "2026-12-16" })];
    expect(december(s).profit).toBeCloseTo(140, 9);
  });
});

describe("menu profit: a pasted table", () => {
  const row = "دجاج مشوي\t32\t300\t2\tصدر دجاج\t30\t1\tكغ\t150\tغ\t5";
  it.each([
    ["ar", "الطبق، سعر الصالة، المبيعات الشهرية، التغليف، المكوّن، سعر العبوة، حجمها، وحدتها، الكمية في الطبق، وحدتها، الهدر"],
    ["en", "dish, hall price, monthly sales, packaging, ingredient, pack price, pack size, pack unit, amount per dish, unit, waste"],
    ["ur", "ڈش، ہال کی قیمت، ماہانہ فروخت، پیکنگ، جزو، پیک کی قیمت، پیک کا سائز، پیک کی اکائی، ڈش میں مقدار، اکائی، ضیاع"],
  ])("%s: headed with the tool's own instruction words, it is read", (_, head) => {
    const t = E.parseTable(head.split(/[،,]\s*/).join("\t") + "\n" + row);
    expect(t.problems).toEqual([]); expect(t.dishes!.map(d => d.name)).toEqual(["دجاج مشوي"]);
  });
  it.each(["الإجمالي", "المجموع", "Total", "Grand total", "کل"])("NEGATIVE: a «%s» row is left out and said, never a dish, nor in the total", (word) => {
    const t = E.parseTable("الطبق\tسعر الصالة\tالمبيعات الشهرية\tالتغليف\tالمكون\tسعر العبوة\tحجم العبوة\tوحدة العبوة\tالكمية في الطبق\tالوحدة\tالهدر\n" + row + "\n" + word + "\t\t\t\t\t30\t\t\t\t\t");
    expect(t.problems).toEqual([]); expect(t.dishes!.map(d => d.name)).toEqual(["دجاج مشوي"]);
    expect(t.skipped).toEqual([{ row: 3, raw: word }]); expect(t.total).toBe(30);
  });
});
