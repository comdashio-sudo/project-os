import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FIRST_PAINT_ID, POLICIES_PAGE, STORE_FONTS, STORE_PAGES, offerPageFile, offerSlugs, pageAssets, storePageHtml } from "../../scripts/lib/storePages.mjs";
import { FIRST_PAINT_ID as PAGE_FIRST_PAINT_ID } from "../../client/src/components/store/firstPaint";

const root = path.resolve(import.meta.dirname, "../..");
// index.html as Vite writes it: the entry script moves from the end of the body into the head, with the built names
const indexHtml = readFileSync(path.join(root, "client", "index.html"), "utf8")
  .replace(/\s*<script type="module" src="\/src\/main.tsx"><\/script>/, "")
  .replace("</head>", '  <script type="module" crossorigin src="/assets/index-AAAAAAAA.js"></script>\n    <link rel="stylesheet" crossorigin href="/assets/index-BBBBBBBB.css">\n  </head>');
const build = readFileSync(path.join(root, "scripts", "build-vercel.mjs"), "utf8");

// the shape Vite writes (build.manifest): the entry, a lazily loaded page, the chunks it imports and their styles
const manifest = {
  "index.html": { file: "assets/index-AAAAAAAA.js", isEntry: true, css: ["assets/index-BBBBBBBB.css"] },
  "src/pages/Products.tsx": { file: "assets/Products-CCCCCCCC.js", isDynamicEntry: true, imports: ["index.html", "_LiveStage-DDDDDDDD.js"], css: ["assets/Products-EEEEEEEE.css"] },
  "_LiveStage-DDDDDDDD.js": { file: "assets/LiveStage-DDDDDDDD.js", imports: ["index.html", "_offers-FFFFFFFF.js"], css: ["assets/LiveStage-GGGGGGGG.css"] },
  "_offers-FFFFFFFF.js": { file: "assets/offers-FFFFFFFF.js", imports: ["index.html", "_LiveStage-DDDDDDDD.js"] },
};

describe("the store's own first page (owner's order 2026-12-23, speed)", () => {
  it("names the page's script, every chunk it imports and their styles once each, never the main entry, and refuses a page Vite did not build", () => {
    expect(pageAssets(manifest, "src/pages/Products.tsx")).toEqual({ scripts: ["assets/Products-CCCCCCCC.js", "assets/LiveStage-DDDDDDDD.js", "assets/offers-FFFFFFFF.js"], styles: ["assets/Products-EEEEEEEE.css", "assets/LiveStage-GGGGGGGG.css"] });
    expect(() => pageAssets(manifest, "src/pages/Nope.tsx")).toThrow(/not in the Vite manifest/);
  });

  it("paints the store's navy frame first, asks for the page's files and the title font at once, and keeps everything else of index.html", () => {
    const html = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"));
    expect(html).toContain('<link rel="modulepreload" crossorigin href="/assets/Products-CCCCCCCC.js" />');
    expect(html).toContain('<link rel="modulepreload" crossorigin href="/assets/LiveStage-DDDDDDDD.js" />');
    expect(html).toContain('<link rel="preload" as="style" crossorigin href="/assets/LiveStage-GGGGGGGG.css" />');
    for (const font of STORE_FONTS) expect(html).toContain(`<link rel="preload" href="${font}" as="font" type="font/woff2" crossorigin />`);
    expect(html).toContain("background: #0B1A2E");
    expect(html).not.toContain("#F3F6FA"); // the light dashboard placeholder is gone
    expect(html).not.toContain("boot-side");
    expect(html).toContain('<meta name="theme-color" content="#0b1a2e" />');
    // the same main script, stylesheet, base font, icons and manifest as every other page
    for (const line of indexHtml.split("\n").filter(line => /<script type="module"|rel="stylesheet"|rel="icon"|rel="manifest"|ibm-plex-sans-arabic-arabic-400/.test(line))) expect(html).toContain(line.trim());
    expect(html.indexOf("modulepreload")).toBeLessThan(html.indexOf("</head>"));
    expect(html).toMatch(/<div id="root"><div class="boot" role="status" aria-busy="true"[\s\S]*<\/div><\/div>\n {2}<\/body>/);
    expect(html).not.toMatch(/<script>/); // the CSP allows no inline script
  });

  it("with the page drawn at build time: the drawing covers the app until the live page takes it away, and the page's styles are stylesheets for that first paint", () => {
    const html = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), undefined, '<main class="store-live">drawn</main>');
    expect(FIRST_PAINT_ID).toBe(PAGE_FIRST_PAINT_ID);
    expect(html).toContain(`<div id="${FIRST_PAINT_ID}" style="position:absolute;inset:0 0 auto 0;z-index:60"><main class="store-live">drawn</main></div>\n  </body>`);
    expect(html).toContain('<link rel="stylesheet" crossorigin href="/assets/LiveStage-GGGGGGGG.css" />');
    expect(html).not.toContain('rel="preload" as="style"');
    expect(html).toContain('<link rel="modulepreload" crossorigin href="/assets/Products-CCCCCCCC.js" fetchpriority="low" />');
    expect(html).toMatch(/<div id="root"><div class="boot"/); // the app still starts in #root, under the drawing
  });

  it("finds each offer's page once from the list's links, and keeps every drawn page under one folder", () => {
    expect(offerSlugs('<a href="/products/zero-data-entry">a</a><a href="/products/invest">b</a><a href="/products/zero-data-entry">c</a><a href="/products">all</a><a href="https://x.example/products/evil">x</a>')).toEqual(["zero-data-entry", "invest"]);
    expect(offerPageFile("invest")).toBe("store-pages/invest.html");
  });

  it("stops the build when index.html no longer has the block it replaces, instead of shipping a broken page", () => {
    expect(() => storePageHtml("<html><head></head><body></body></html>", { scripts: [], styles: [] })).toThrow(/first-paint block/);
  });

  it("the CDN sends /products and /products/<offer> to them, before the app's own fallback, and the manifest is not deployed", () => {
    expect(STORE_PAGES.map((page: { file: string }) => page.file)).toEqual(["products.html", "product.html"]);
    const route = (file: string) => new RegExp(STORE_PAGES.find((page: { file: string }) => page.file === file).route);
    expect(route("products.html").test("/products")).toBe(true);
    expect(route("products.html").test("/products/")).toBe(true);
    expect(route("product.html").test("/products/zero-data-entry")).toBe(true);
    expect(route("product.html").test("/products/a/b")).toBe(false);
    expect(route("products.html").test("/productsx")).toBe(false);
    expect(build.indexOf("...STORE_PAGES.map(")).toBeLessThan(build.indexOf('dest: "/index.html"'));
    expect(build.indexOf('handle: "filesystem"')).toBeLessThan(build.indexOf("...STORE_PAGES.map("));
    expect(build).toContain('!source.includes(`${join("dist", "public", ".vite")}`)');
  });

  it("the policies page (/policies) is drawn at build time like the store and the CDN sends it there, before the app's own fallback", () => {
    expect(POLICIES_PAGE.file).toBe("policies.html");
    expect(new RegExp(POLICIES_PAGE.route).test("/policies")).toBe(true);
    expect(new RegExp(POLICIES_PAGE.route).test("/policies/")).toBe(true);
    expect(new RegExp(POLICIES_PAGE.route).test("/policiesx")).toBe(false);
    expect(build).toContain('renderStorePage("/policies")');
    expect(build.indexOf("POLICIES_PAGE.route")).toBeLessThan(build.indexOf('dest: "/index.html"'));
    expect(build.indexOf('handle: "filesystem"')).toBeLessThan(build.indexOf("POLICIES_PAGE.route"));
  });
});
