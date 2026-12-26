// The supplier comparison (client/public/tools/smart-compare) is a static page; its engine is loaded here the way the browser loads it (its own kit first, then the engine).
// 2026-12-23: «4 مم» (a length) was matched with «4mm2» (an area) as the same item. A spec number now matches only in the same dimension.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Engine = { matchScore: (a: string, b: string) => number; parseLine: (line: string) => { name: string; qty: number; price: number } | null };
const load = (): Engine => {
  const context: Record<string, unknown> = {};
  context.window = context;
  const run = (file: string) => runInNewContext(readFileSync(file, "utf8"), context, { filename: file });
  // the 25j kit takes its Node form when there is no page (as its own tests load it), then the engine finds it on the window
  context.module = { exports: {} }; run("client/public/tools/smart-compare/kit.js"); context.DK = (context.module as { exports: unknown }).exports; delete context.module;
  run("client/public/tools/smart-compare/engine.js");
  return context.SmartCompareEngine as Engine;
};
const E = load();

describe("smart compare: units never match across dimensions", () => {
  it.each([
    ["سلك كهرباء 4 مم", "سلك كهرباء 4mm2"], ["سلك 4 مم", "سلك 4 مم مربع"], ["سلك 4 ملم", "سلك 4 ملم2"], ["Cable 4mm", "Cable 4 sq mm"], ["Cable 4 mm", "Cable 4mm²"],
    ["بلاط 60 سم", "بلاط 60 سم2"], ["رمل 10 م", "رمل 10 م3"], ["رمل 10 م", "رمل 10 متر مكعب"], ["عازل 20 م", "عازل 20 م2"], ["عازل 20 متر", "عازل 20 متر مربع"],
    ["Tile 60 cm", "Tile 60 cm2"], ["Sand 10 m", "Sand 10 cubic meter"], ["Membrane 20 m", "Membrane 20 square meters"], ["دهان 4 لتر", "دهان 4 كجم"],
  ])("NEGATIVE: %s is not %s", (a, b) => expect(E.matchScore(a, b)).toBeLessThan(0.4));

  it.each([
    ["سلك 4 ملم مربع", "Cable 4mm²"], ["سلك 4mm2", "سلك 4 مم2"], ["سلك 4 مم مربع", "Cable 4 sq mm"], ["ارضيات 20 متر مربع", "ارضيات 20 م2"], ["ارضيات 20 sqm", "ارضيات 20 م²"],
    ["رمل 10 م3", "Sand 10 cbm"], ["رمل 10 متر مكعب", "رمل 10 م3"], ["حديد 12 مم", "Rebar 12mm"], ["حديد 12 ملم", "حديد 12 مليمتر"], ["بلاط 60 سم2", "Tile 60 cm²"],
  ])("POSITIVE: %s is %s", (a, b) => expect(E.matchScore(a, b)).toBeGreaterThanOrEqual(0.7));

  it("a pack count after a length is not read as mm²", () => {
    const item = E.parseLine("سلك كهرباء 4 مم 2 لفة × 279");
    expect(item && [item.qty, item.price]).toEqual([2, 279]);
    expect(E.matchScore("سلك كهرباء 4 مم", item!.name)).toBeGreaterThanOrEqual(0.7);
  });
});

// 2026-12-23 live check: the purchase sheet inside the tools still said the price was «announced at launch» after the prices went live.
describe("ready solutions: the purchase sheet", () => {
  it("never says the price is announced at launch, and sends the buyer to the product page", () => {
    const kit = readFileSync("client/public/tools/kit/kit.js", "utf8");
    expect(kit).not.toMatch(/يُعلن عند الإطلاق|announced at launch/);
    expect(kit).toContain("في صفحة المنتج");
    expect(kit).toContain("on the product page");
  });
});

// Owner, 2026-12-23: a refund within 7 days only if nothing was used, none after the first use. The tools run in the buyer's browser, so the full version's
// first action on a page tells the store's server once (productTrials.usedFullVersion), and never waits for it.
describe("ready solutions: the first use of a bought tool", () => {
  it("is told to the store once per page, from the full version's first action, and only in the store", async () => {
    const { JSDOM } = await import("jsdom");
    const run = (pathname: string) => {
      const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://dashio.example.test" + pathname });
      const posts: { url: string; body: string }[] = [];
      const context: Record<string, unknown> = { document: dom.window.document, location: { protocol: "https:", pathname }, CustomEvent: dom.window.CustomEvent, localStorage: dom.window.localStorage, navigator: dom.window.navigator };
      context.window = context;
      context.fetch = (url: string, init?: { method?: string; body?: string }) => { if (init?.method === "POST") posts.push({ url, body: init.body ?? "" }); return Promise.resolve({ ok: false, json: async () => null }); };
      runInNewContext(readFileSync("client/public/tools/kit/kit.js", "utf8"), context, { filename: "kit.js" });
      const DK = context.DK as { init: (p: unknown, d?: unknown) => void; gate: (key?: string) => boolean };
      DK.init({ slug: "profit-lens", code: "PROFIT_LENS", name: { ar: "Profit Lens", en: "Profit Lens" } });
      return { DK, posts, entitle: () => { (context as { DASHIO_ENTITLEMENT?: Record<string, boolean> }).DASHIO_ENTITLEMENT = { "profit-lens": true }; } };
    };
    const store = run("/tools/profit-lens/");
    expect(store.DK.gate("gExport")).toBe(false); // not bought: the purchase sheet, nothing told
    expect(store.posts).toEqual([]);
    store.entitle();
    expect(store.DK.gate("gExport")).toBe(true);
    expect(store.DK.gate("gSave")).toBe(true);
    expect(store.posts).toEqual([{ url: "/api/trpc/productTrials.usedFullVersion", body: JSON.stringify({ json: { product: "PROFIT_LENS" } }) }]);
    const outside = run("/preview/profit-lens/");
    outside.entitle();
    expect(outside.DK.gate("gExport")).toBe(true);
    expect(outside.posts).toEqual([]);
  });
});
