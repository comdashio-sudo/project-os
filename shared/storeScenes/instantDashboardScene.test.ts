// The Instant Dashboard scene on its offer page shows the tool's own answer, not a picture (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain .mjs script, no types
import { instantDashboardScene, render } from "../../scripts/store-scenes/instant-dashboard.mjs";
import { INSTANT_DASHBOARD_SCENE } from "./instantDashboard";

const halalas = (values: readonly number[]) => values.reduce((sum, value) => sum + Math.round(value * 100), 0);

describe("the Instant Dashboard scene's figures", () => {
  it("are what the Instant Dashboard engine gives on its own messy sample file, today", () => {
    expect(readFileSync("shared/storeScenes/instantDashboard.ts", "utf8")).toBe(render(instantDashboardScene()));
  });

  it.each(["ar", "en"] as const)("in %s, every line of the file is accounted for: the sales kept and each row the engine left out", lang => {
    const f = INSTANT_DASHBOARD_SCENE[lang].file;
    expect(f.lines - f.emptyLines).toBe(f.rows);
    // two title rows, the header, the repeated header and the totals are not sales
    expect(f.sales).toBe(f.rows - f.titleRows - 1 - f.repeatedHeaders - f.totals);
    expect(f.excelDates + f.textDates).toBe(f.sales);
    expect(f.sales).toBe(INSTANT_DASHBOARD_SCENE[lang].orders);
  });

  it.each(["ar", "en", "ur"] as const)("in %s, the store says the tool's own count of the file's rows, and it adds up", lang => {
    const { messy, tidy } = INSTANT_DASHBOARD_SCENE.account[lang];
    const f = INSTANT_DASHBOARD_SCENE.ar.file;
    expect(messy.match(/\d+/g)!.map(Number)).toEqual([f.rows, f.sales, f.rows - f.sales]);
    // the tidy example holds the same sales under one line of headings
    expect(tidy.match(/\d+/g)!.map(Number)).toEqual([f.sales + 1, f.sales, 1]);
  });

  it.each(["ar", "en"] as const)("in %s, the drawn rows are real rows of the file, read the way the engine reads them, and show no Arabic-Indic digit", lang => {
    const S = INSTANT_DASHBOARD_SCENE[lang];
    const kinds = S.sheet.map(row => row.kind);
    expect(kinds).toEqual(["title", "header", "excelDate", "textAmount", "emptyAmount", "grandTotal"]);
    const lines = S.sheet.map(row => row.line);
    expect([...lines].sort((a, b) => a - b)).toEqual(lines);
    expect(lines[lines.length - 1]).toBe(S.file.lines);
    for (const row of S.sheet) for (const cell of row.cells) expect(cell, `line ${row.line}`).not.toMatch(/[٠-٩۰-۹]/);
    const empty = S.sheet.find(row => row.kind === "emptyAmount")!;
    expect("qty" in empty && empty.qty * empty.price).toBe(empty.read);
    // the file's own grand total is the dashboard's sales figure
    expect(S.sheet.find(row => row.kind === "grandTotal")!.read).toBe(S.total);
  });

  it.each(["ar", "en"] as const)("in %s, each grouping of the chart adds up to the sales figure exactly, to the halala", lang => {
    const S = INSTANT_DASHBOARD_SCENE[lang];
    for (const list of [S.months, S.branch, S.product]) expect(halalas(list.map(item => item.value))).toBe(Math.round(S.total * 100));
    expect(S.branch.reduce((sum, item) => sum + item.share, 0)).toBe(100);
    expect(S.product.reduce((sum, item) => sum + item.share, 0)).toBe(100);
  });

  it.each(["ar", "en"] as const)("in %s, the growth is the months it names, against the same months a year earlier", lang => {
    const S = INSTANT_DASHBOARD_SCENE[lang];
    const value = (yms: readonly string[]) => halalas(S.months.filter(m => yms.includes(m.ym)).map(m => m.value)) / 100;
    expect(S.growth.curMonths).toHaveLength(S.growth.months);
    expect(value(S.growth.curMonths)).toBe(S.growth.cur);
    expect(value(S.growth.prevMonths)).toBe(S.growth.prev);
    expect(Math.round(Math.abs(S.growth.cur / S.growth.prev - 1) * 1000) / 10).toBe(S.growth.pct);
    expect(S.growth.up).toBe(S.growth.cur >= S.growth.prev);
    expect(S.growth.label).toContain(S.growth.curLabel);
    // the growth leaves out the month still running
    expect(S.growth.curMonths).not.toContain(S.partial!.ym);
    expect(S.months.find(m => m.ym === S.partial!.ym)!.partial).toBe(true);
  });

  it("tells the story the scene shows: the best month is the one with a single outsized invoice; the leaders by branch and product", () => {
    const S = INSTANT_DASHBOARD_SCENE.ar;
    const complete = S.months.filter(m => !m.partial);
    const top = complete.reduce((a, b) => (b.value > a.value ? b : a));
    expect(S.best.ym).toBe(top.ym);
    expect(S.best.value).toBe(top.value);
    expect(S.bigSale!.ym).toBe(S.best.ym);
    expect(S.bigSale!.times).toBeGreaterThan(5);
    expect(S.branch[0].value).toBe(Math.max(...S.branch.map(b => b.value)));
    expect(S.product[0].value).toBe(Math.max(...S.product.map(p => p.value)));
    // the figures do not depend on the language, only their names do
    const numbers = (lang: "ar" | "en") => { const s = INSTANT_DASHBOARD_SCENE[lang]; return [s.total, s.orders, s.months.map(m => m.value), s.branch.map(b => b.value), s.product.map(p => p.value), s.growth.cur, s.growth.prev, s.file]; };
    expect(numbers("en")).toEqual(numbers("ar"));
  });
});
