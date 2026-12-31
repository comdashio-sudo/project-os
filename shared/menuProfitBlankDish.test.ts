// Menu Profit: a menu sheet usually names the dish once, with blank or merged cells under it. Those rows belong to the dish above, and the page must
// say which rows it filled before anything is imported (coordinator, 31 Dec 2026).
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const context: Record<string, unknown> = {};
const run = (file: string) => { context.module = { exports: {} }; runInNewContext(readFileSync(file, "utf8"), context, { filename: file }); return (context.module as { exports: unknown }).exports; };
const DK = run("client/public/tools/menu-profit/kit.js"), PL = run("client/public/tools/menu-profit/pl-engine.js");
context.require = (name: string) => (/kit/.test(name) ? DK : PL);
type Table = { filled: { dish: string; rows: number[] }[]; problems: { type: string; row: number }[]; dishes: { name: string; ingredients: { name: string }[] }[] | null };
const E = run("client/public/tools/menu-profit/engine.js") as { parseTable: (text: string) => Table };
const HEAD = "الطبق\tسعر الصالة\tالمبيعات الشهرية\tالتغليف\tالمكون\tسعر العبوة\tحجم العبوة\tوحدة العبوة\tالكمية في الطبق\tوحدتها\tالهدر";
const MEAT = "لحم\t150\t5\tكغ\t150\tغ\t4%", BUN = "خبز\t21\t12\tحبة\t1\tحبة\t0", CHEESE = "جبن\t60\t2\tكغ\t120\tغ\t5%";

describe("menu profit: a dish named once in the sheet", () => {
  it("gives the rows below to the dish above, and lists them", () => {
    const t = E.parseTable([HEAD, `برجر\t29\t900\t3.4\t${MEAT}`, `\t\t\t\t${BUN}`, ` \t\t\t\t${CHEESE}`, `بيتزا\t35\t300\t2\t${CHEESE}`, `\t\t\t\t${BUN}`].join("\n"));
    expect(t.problems).toEqual([]);
    expect(t.dishes!.map(d => [d.name, d.ingredients.map(i => i.name).join("+")])).toEqual([["برجر", "لحم+خبز+جبن"], ["بيتزا", "جبن+خبز"]]);
    expect(t.filled).toEqual([{ dish: "برجر", rows: [3, 4] }, { dish: "بيتزا", rows: [6] }]);
  });
  it("lists nothing when every row names its dish, and refuses a first row with none above it", () => {
    expect(E.parseTable([HEAD, `برجر\t29\t900\t3.4\t${MEAT}`, `برجر\t\t\t\t${BUN}`].join("\n")).filled).toEqual([]);
    const t = E.parseTable([HEAD, `\t\t\t\t${MEAT}`, `برجر\t29\t900\t3.4\t${BUN}`].join("\n"));
    expect(t.dishes).toBeNull();
    expect(t.problems).toEqual([{ type: "noDish", row: 2 }]);
  });
  it("a row with no dish under a total is asked about, by its number in the sheet, not given to the dish above", () => {
    const t = E.parseTable([HEAD, `برجر\t29\t900\t3.4\t${MEAT}`, "المجموع\t29\t900\t\t\t\t\t\t\t\t", `\t\t\t\t${BUN}`].join("\n")); expect(t.dishes).toBeNull(); expect(t.problems).toEqual([{ type: "noDish", row: 4 }]);
    const u = E.parseTable([HEAD, `برجر\t29\t900\t3.4\t${MEAT}`, "المجموع\t29\t900\t\t\t\t\t\t\t\t", `بيتزا\t35\t300\t2\t${CHEESE}`, `\t\t\t\t${BUN}`].join("\n")); expect(u.problems).toEqual([]); expect(u.filled).toEqual([{ dish: "بيتزا", rows: [5] }]);
  });
  it("the page shows the filled rows above the check, before the import button works", () => {
    const html = readFileSync("client/public/tools/menu-profit/index.html", "utf8");
    expect(html.indexOf('id="impFill"')).toBeGreaterThan(0);
    expect(html.indexOf('id="impFill"')).toBeLessThan(html.indexOf('id="impGo"'));
    expect(readFileSync("client/public/tools/menu-profit/app.js", "utf8").match(/impFill: \(l, more\)/g)).toHaveLength(3);
  });
});
