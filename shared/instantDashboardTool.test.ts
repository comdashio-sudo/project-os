// Instant Dashboard in the store (coordinator, 2026-12-25): version 7.9 passed 278 files and six months in a row with no wrong total, so the page takes the visitor's own sales file; it is
// not sold yet (SALE_HELD), and the names screen says what the tool cannot see. 2026-12-31: the owner took it off the store (STORE_REMOVED); its files stay, so these checks of them stay too.
import { readFileSync } from "node:fs";
import { runInNewContext, runInThisContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { DASHIO_TOOLS, ownFileOpen, REMOVED_PATHS, saleOpen, STORE_ITEMS, STORE_LISTED, storeRemoved, toolFromSlug, toolStaticPath, toolWorkPath } from "./storeCatalog";
import { SERVICE_WAYS } from "./storeServiceWays";

const dir = "client/public/tools/instant-dashboard";
const read = (file: string) => readFileSync(`${dir}/${file}`, "utf8");

describe("Instant Dashboard in the store", () => {
  it("is off the store (owner, 2026-12-31): in no list, with no page and no try-out, and every address it had leads to the products", () => {
    const id = "INSTANT_DASHBOARD";
    expect(storeRemoved(id)).toBe(true);
    expect(STORE_ITEMS.some(item => item.id === id)).toBe(false); expect(STORE_LISTED).not.toContain(id);
    expect(toolFromSlug("instant-dashboard")).toBeNull(); expect(toolStaticPath(id)).toBeNull(); expect(toolWorkPath(id)).toBeNull();
    const moved = (path: string) => REMOVED_PATHS.some(source => new RegExp(source).test(path));
    for (const path of ["/products/instant-dashboard", "/products/instant-dashboard/", "/try/instant-dashboard", "/tools/instant-dashboard", "/tools/instant-dashboard/", "/tools/instant-dashboard/index.html", "/tools/instant-dashboard/vendor/a.js"]) expect(moved(path), path).toBe(true);
    for (const path of ["/", "/products", "/products/instant-dashboard-2", "/products/profit-lens", "/services/sales-dashboard", "/services/dashboards", "/tools/profit-lens/index.html", "/tools/kit/kit.js"]) expect(moved(path), path).toBe(false);
    // the dashboards we make for the buyer stay on sale, with the ways that remain
    expect(SERVICE_WAYS.EXCEL_DASHBOARD.auto).toBeTruthy(); expect(SERVICE_WAYS.EXCEL_DASHBOARD.tool).toBeUndefined();
    for (const way of Object.values(SERVICE_WAYS)) expect(way.tool ?? "").not.toBe(id);
    // its place in the trial layer stays, so it can come back
    expect(DASHIO_TOOLS.some(item => item.id === id)).toBe(true);
  });
  it("takes no file and is not sold: its page is committed closed and its full version leads to the form", () => {
    expect(ownFileOpen("INSTANT_DASHBOARD")).toBe(false);
    expect(saleOpen("INSTANT_DASHBOARD")).toBe(false);
    expect(read("index.html")).toMatch(/<html [^>]*data-own="closed"/);
    expect(read("store-bridge.js")).toContain("var held = true, URL = '/products/instant-dashboard#lead';");
    expect(read("store-bridge.js")).not.toMatch(/#buy/);
  });
  it("runs on the kit it was checked with, holds the page until it is written, and keeps the way back to the store", () => {
    const page = read("index.html");
    expect(page).toMatch(/<html [^>]*class="dk-boot"/);
    for (const file of ["kit.js", "read.js", "names.js", "understand.js", "engine.js", "app.js", "store-bridge.js"]) expect(page).toContain(`<script src="${file}"></script>`);
    expect(page).toContain('<link rel="stylesheet" href="kit.css">');
    expect(read("kit.css")).toContain("html.dk-boot body{visibility:hidden;animation:dk-boot-show 0s 4s forwards}");
    expect(read("store-bridge.js")).toContain("data-dk-back");
  });
  it("says by the list of names, in three languages, that an expense nothing points to is counted unless it is unticked", () => {
    const context: Record<string, unknown> = {};
    context.window = context;
    runInNewContext(read("words.js"), context, { filename: "words.js" });
    const words = context.DASH_WORDS as Record<"ar" | "en" | "ur", { nLimit: string }>;
    expect(words.ar.nLimit).toContain("يُحسب مبيعات ما لم تستبعده");
    expect(words.en.nLimit).toContain("counted as a sale unless you untick it");
    expect(words.ur.nLimit).toMatch(/فروخت/);
    expect(read("app.js")).toContain("esc(T('nLimit'))");
  });
  it("shows six months of its own example on a button, counted on the page and never typed, and says where the months are kept, how they are deleted and what is lost", () => {
    const context: Record<string, unknown> = {};
    context.window = context;
    runInNewContext(read("words.js"), context, { filename: "words.js" });
    type Words = { trySix: string; sixSum: (taps: number, first: number) => string; whFileS: string; whKeptS: string; whDelS: string; whLoseS: string };
    const words = context.DASH_WORDS as Record<"ar" | "en" | "ur", Words>;
    expect(words.ar.trySix).toBe("انظر كيف يصير الشهر الثاني");
    for (const lang of ["ar", "en", "ur"] as const) {
      expect(words[lang].sixSum(10, 6)).toMatch(/10.*6/);
      for (const key of ["whFileS", "whKeptS", "whDelS", "whLoseS"] as const) expect(words[lang][key].length).toBeGreaterThan(60);
    }
    const page = read("index.html");
    expect(page).toContain('id="trySix"');
    expect(page).toContain('id="whereBody"');
    // the taps are a sum over the months the page has just read
    expect(read("app.js")).toContain("T('sixSum', l.reduce((t, x) => t + x.taps, 0), l[0].taps)");
  });
  it("does not call an invoice missing when it stands in the file as cancelled, and still names one that is not there (critic, 2026-12-26)", () => {
    const loaded: Record<string, { exports: Record<string, any> }> = {};
    const load = (name: string): any => {
      if (name.startsWith("xlsx")) return {}; // opens Excel files; the rows are given here
      if (loaded[name]) return loaded[name].exports;
      const module = (loaded[name] = { exports: {} });
      runInThisContext(`(function (module, exports, require) {${read(`${name}.js`)}\n})`)(module, module.exports, (path: string) => load(path.replace(/^.*\/|\.js$/g, "")));
      return module.exports;
    };
    const R = load("read"), U = load("understand"), E = load("engine");
    const file = (gone: number) => [["التاريخ", "رقم الفاتورة", "الصنف", "الحالة", "المبلغ"], ...Array.from({ length: 40 }, (_, i) => [`2026-10-${String(1 + (i >> 1)).padStart(2, "0")}`, `INV-${1001 + i}`, ["قهوة", "شاي", "كيك"][i % 3], [8, 17, 30].includes(i) ? "ملغي" : "مدفوع", 20 + i])].filter((_, line) => line !== gone);
    const missing = (rows: unknown[][]) => {
      let answers = {}, u = U.understand([R.fromRows(rows)], answers, { lang: "ar", today: new Date(2026, 11, 26), review: false });
      while (!u.ready && u.asks.length) { answers = E.decide(answers, u.asks[0], "out"); u = U.understand([R.fromRows(rows)], answers, { lang: "ar", today: new Date(2026, 11, 26), review: false }); }
      expect(u.recs.length).toBeLessThanOrEqual(37); // the three cancelled ones are not counted
      return Array.from((u.flags.find((flag: any) => flag.k === "INVOICE_GAP" || flag.kind === "INVOICE_GAP") ?? { list: [] }).list);
    };
    expect(missing(file(-1))).toEqual([]);
    expect(missing(file(21))).toEqual(["INV-1021"]);
    // a small file thinned by cancelled invoices: SO-105 is really absent (critic's file, 26 Dec, 16:35); the same file with it says nothing, and so does a run whose numbers jump
    const small = (numbers: number[], off: number[]) => [["Invoice", "Date", "Item", "Status", "Amount"], ...numbers.map((v, i) => [`SO-${v}`, `2026-${String(9 + Math.floor(i / 5)).padStart(2, "0")}-${String(2 + 5 * (i % 5)).padStart(2, "0")}`, ["Tea", "Cake"][i % 2], off.includes(v) ? "Cancelled" : "Paid", 50 + i * 7.25])];
    const all = Array.from({ length: 14 }, (_, i) => 101 + i);
    expect(missing(small(all.filter(v => v !== 105), [103, 107, 109]))).toEqual(["SO-105"]);
    expect(missing(small(all, [103, 107, 109]))).toEqual([]);
    expect(missing(small([101, 102, 104, 105, 107, 108, 110, 111, 113, 114, 116], [105, 110, 113]))).toEqual([]);
  });
  it("asks about a number it did not find, and never calls it missing as a fact: numbers may simply jump", () => {
    const said = /case 'INVOICE_GAP': return (.*)/.exec(read("engine.js"))?.[1] ?? "";
    expect(said).toContain("list(f.list, 5)");
    expect(said).not.toMatch(/ناقص|مفقود|missing|غائب/);
    expect(said.match(/[?؟]'/g)).toHaveLength(3); // a question in each of the three languages
  });
  it("turns the comparison's bars around in Arabic and Urdu, never a heading (critic, 2026-12-26: the phone's headings were mirrored)", () => {
    const css = read("board.css");
    for (const [, selector] of css.matchAll(/([^{}]*)\{[^{}]*scaleX\(-1\)[^{}]*\}/g)) expect(selector.trim()).toMatch(/svg(\.[\w-]+)?$/);
    expect(css).not.toMatch(/(^|\})\.fb\{display:block/);
  });
});
