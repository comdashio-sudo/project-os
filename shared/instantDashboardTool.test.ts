// Instant Dashboard in the store (coordinator, 2026-12-25): version 7.9 passed 278 files and six months in a row with no wrong total, so the page takes the visitor's own sales file; it is
// not sold yet (SALE_HELD), and the names screen says what the tool cannot see.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { ownFileOpen, saleOpen } from "./storeCatalog";

const dir = "client/public/tools/instant-dashboard";
const read = (file: string) => readFileSync(`${dir}/${file}`, "utf8");

describe("Instant Dashboard in the store", () => {
  it("is open to the visitor's own file and not sold: its page is committed closed (the build opens it) and its full version leads to the form", () => {
    expect(ownFileOpen("INSTANT_DASHBOARD")).toBe(true);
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
});
