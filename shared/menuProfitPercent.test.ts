// Menu Profit (client/public/tools/menu-profit), a static page, loaded here in its Node form. 2026-12-26 (critic on the live store, coordinator):
// a waste column pasted from a sheet as «20%» was kept as 0.2%, so food costs came out too low and profit too high with no warning.
// A percent is read as typed in the tool's own box (20% = 20), and a bare number under 1 in a percent column (Excel keeps 20% as 0.2) is asked.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Ing = { waste: number | string };
type Table = { asks: { key: string; kind?: string; frac?: number; pct?: number }[]; problems: unknown[]; dishes: { ingredients: Ing[] }[] | null };
type Engine = { parseTable: (text: string, picks?: Record<string, string>) => Table; readValue: (raw: unknown, kind: string) => { value?: number; err?: string } };
const load = (): Engine => {
  const context: Record<string, unknown> = {};
  const run = (file: string) => { context.module = { exports: {} }; runInNewContext(readFileSync(file, "utf8"), context, { filename: file }); return (context.module as { exports: unknown }).exports; };
  const DK = run("client/public/tools/menu-profit/kit.js"), PL = run("client/public/tools/menu-profit/pl-engine.js");
  context.require = (name: string) => (/kit/.test(name) ? DK : PL);
  return run("client/public/tools/menu-profit/engine.js") as Engine;
};
const E = load();
const EN = "Dish\tHall price\tMonthly sales\tPackaging\tIngredient\tPack price\tPack size\tPack unit\tAmount\tUnit\tWaste %";
const AR = "الطبق\tسعر الصالة\tالمبيعات الشهرية\tالتغليف\tالمكون\tسعر العبوة\tحجم العبوة\tوحدة العبوة\tالكمية\tالوحدة\tالهدر %";
const table = (head: string, waste: string, picks?: Record<string, string>) => E.parseTable(head + "\nGrilled chicken\t32\t300\t2\tChicken breast\t30\t1\tkg\t150\tg\t" + waste, picks);

describe("menu profit: a pasted waste % is the percent the restaurant wrote", () => {
  it.each([[EN, "20%"], [EN, "20 %"], [EN, "20.0%"], [EN, "20"], [AR, "٢٠٪"], [AR, "٪٢٠"], [AR, "٢٠ ٪"], [AR, "20%"], [AR, "٢٠"]])("%s… «%s» is 20", (head, raw) => {
    const t = table(head, raw);
    expect(t.asks).toEqual([]); expect(t.problems).toEqual([]);
    expect(t.dishes![0].ingredients[0].waste).toBe(20);
  });
  it.each([[EN, "0.2"], [AR, "0.2"], [AR, "٠٫٢"], [EN, "0.05"]])("NEGATIVE: %s… a bare «%s» is never taken silently: one question for the column", (head, raw) => {
    const t = table(head, raw);
    expect(t.dishes).toBeNull();
    expect(t.asks).toHaveLength(1); expect(t.asks[0].kind).toBe("pctScale");
  });
  it("the answer decides: 0.2 as Excel's 20%, or as 0.2%", () => {
    expect(table(EN, "0.2", { "waste:pct": "frac" }).dishes![0].ingredients[0].waste).toBe(20);
    expect(table(EN, "0.2", { "waste:pct": "pct" }).dishes![0].ingredients[0].waste).toBe(0.2);
  });
  it("0, 0% and an empty cell are no waste, with nothing to ask", () => {
    for (const raw of ["0", "0%", "٠٪", ""]) { const t = table(EN, raw); expect(t.asks).toEqual([]); expect(Number(t.dishes![0].ingredients[0].waste || 0)).toBe(0); }
  });
  it("NEGATIVE: a percent sign in a money column is still refused", () => {
    const t = E.parseTable(EN + "\nGrilled chicken\t32\t300\t2\tChicken breast\t30%\t1\tkg\t150\tg\t20%");
    expect(t.dishes).toBeNull(); expect(t.problems.length).toBeGreaterThan(0);
  });
});

describe("menu profit: every percent box reads «20%», «٢٠٪», «20 %» and 20 alike", () => {
  it.each(["waste", "pct", "target", "uplift"])("%s", (kind) => {
    for (const raw of ["20%", "٢٠٪", "20 %", "٪٢٠", "20"]) expect(E.readValue(raw, kind).value).toBe(20);
  });
});
