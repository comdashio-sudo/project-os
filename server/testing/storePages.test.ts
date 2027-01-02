import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DRAWN_PAGES, FIRST_PAINT_ID, SHORT_PAGES, STORE_FONTS, STORE_PAGES, manifestKey, offerPageFile, offerSlugs, pageAssets, storeFaces, storePageHtml, withAssets } from "../../scripts/lib/storePages.mjs";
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
    for (const font of STORE_FONTS) expect(html).toContain(`<link rel="preload" href="${font}" as="font" type="font/woff2" crossorigin fetchpriority="high" />`);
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

  it("draws the store's policies page (/policies) at build time like the other public pages (owner, 2026-12-23 «انشره»)", () => {
    expect(DRAWN_PAGES).toContainEqual({ path: "/policies", page: "src/pages/StorePolicies.tsx", file: "store-pages/_policies.html" });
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
});

describe("the store's prices drawn in at build time (owner 2026-12-23 15:32, speed)", async () => {
  const { SEED_ID, fetchStoreSeed } = await import("../../scripts/lib/storePages.mjs");
  const { SEED_ID: PAGE_SEED_ID, readStoreSeed, applyStoreSeed } = await import("../../client/src/lib/storeSeed");
  const superjson = (await import("superjson")).default;

  it("writes the seed as inert JSON that cannot close its script, and a drawn page no longer fades the app in", () => {
    const seed = JSON.stringify({ storefront: superjson.serialize({ note: "</script><script>alert(1)</script>" }) });
    const html = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), STORE_FONTS, "<main>drawn</main>", seed);
    expect(SEED_ID).toBe(PAGE_SEED_ID);
    expect(html).toContain(`<script type="application/json" id="${SEED_ID}">`);
    expect(html).not.toContain("</script><script>alert(1)");
    const unfaded = (page: string) => page.split("\n").filter(line => line.trim() === "#root > :not(.boot) { animation: none; }").length;
    expect(unfaded(html)).toBe(1);
    expect(html).toContain("body:has(#store-first-paint) #root { opacity: 0; }"); // the app's copy is not a second, later largest paint
    expect(unfaded(storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx")))).toBe(0);
    // the page reads back what the build wrote
    const text = html.match(new RegExp(`<script type="application/json" id="${SEED_ID}">([\\s\\S]*?)</script>`))?.[1] ?? "";
    const doc = { getElementById: (id: string) => (id === PAGE_SEED_ID ? ({ textContent: text } as HTMLElement) : null) };
    expect(readStoreSeed(doc)).toEqual({ storefront: { note: "</script><script>alert(1)</script>" }, paymentMode: undefined });
    expect(readStoreSeed({ getElementById: () => ({ textContent: "{not json" }) as unknown as HTMLElement })).toBeNull();
  });

  it("puts the seed in the cache marked old, so the app still asks the server; nothing when there is none", () => {
    const calls: unknown[] = [];
    const setData = (name: string) => (input: undefined, data: unknown, options?: { updatedAt?: number }) => calls.push([name, input, data, options]);
    const utils = { storeCommerce: { storefront: { setData: setData("storefront") }, paymentMode: { setData: setData("paymentMode") } } };
    applyStoreSeed(utils as never, null);
    expect(calls).toEqual([]);
    applyStoreSeed(utils as never, { storefront: { skus: [] }, paymentMode: { mode: "contact" } });
    expect(calls).toEqual([["storefront", undefined, { skus: [] }, { updatedAt: 1 }], ["paymentMode", undefined, { mode: "contact" }, { updatedAt: 1 }]]);
  });

  it("asks the live server for both public reads and gives up quietly on any failure", async () => {
    let asked = "";
    const ok = async (url: string) => { asked = url; return { ok: true, json: async () => [{ result: { data: { json: { skus: [1] } } } }, { result: { data: { json: "contact" } } }] }; };
    expect(await fetchStoreSeed("https://example.test/", ok as never)).toEqual({ storefront: { json: { skus: [1] } }, paymentMode: { json: "contact" } });
    expect(asked.startsWith("https://example.test/api/trpc/storeCommerce.storefront,storeCommerce.paymentMode?batch=1&input=")).toBe(true);
    expect(await fetchStoreSeed("https://example.test", (async () => ({ ok: false })) as never)).toBeNull();
    expect(await fetchStoreSeed("https://example.test", (async () => ({ ok: true, json: async () => [{ error: {} }] })) as never)).toBeNull();
    expect(await fetchStoreSeed("https://example.test", (async () => { throw new Error("offline"); }) as never)).toBeNull();
  });
});

describe("a drawn store page needs nothing else for its first paint (owner 2026-12-23, «in the blink of an eye»)", () => {
  it("writes its styles into the page, puts the main script behind it, and gets the next store page ready on hover", () => {
    const css: Record<string, string> = { "assets/index-BBBBBBBB.css": "body{color:red}", "assets/Products-EEEEEEEE.css": "a{b:c}</style><script>x</script>", "assets/LiveStage-GGGGGGGG.css": ".x{y:z}" };
    const html = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), STORE_FONTS, "<main>drawn</main>", "", file => css[file]!);
    // the only stylesheet links are the disabled ones beside each written-in file, never fetched and never applied
    expect(html.match(/<link rel="stylesheet"[^>]*>/g)!.every(link => / disabled \/>$/.test(link))).toBe(true);
    expect(html).toContain('<style data-inline="/assets/index-BBBBBBBB.css">body{color:red}</style>');
    expect(html).toContain('<style data-inline="/assets/LiveStage-GGGGGGGG.css">.x{y:z}</style>');
    expect(html).not.toContain("</style><script>x");
    expect(html).toContain('<script type="module" crossorigin fetchpriority="low" src="/assets/index-AAAAAAAA.js">');
    const rules = JSON.parse(html.match(/<script type="speculationrules">([\s\S]*?)<\/script>/)![1]!);
    expect(rules.prerender[0].eagerness).toBe("moderate");
    // a page that is not drawn keeps its stylesheet links and no speculation
    const plain = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), STORE_FONTS, "", "", file => css[file]!);
    expect(plain).toContain('<link rel="stylesheet" crossorigin href="/assets/index-BBBBBBBB.css">');
    expect(plain).not.toContain("speculationrules");
    expect(plain).not.toContain('fetchpriority="low" src=');
  });
});

describe("a drawn store page stays still while the app takes over (live 2026-12-25 after #986: the title 28 → 34 → 28 px on a phone, desktop 0.279)", () => {
  it("asks first for the drawn page's own first picture (fetchpriority high), and for no other picture", () => {
    // measured 2026-12-26: found after the written-in styles, the front's first offer shared the slow line with the main script and painted at 1.8 s
    const drawn = '<main><img src="/brand/icon.svg" alt="" /><img src="/store/first.webp" alt="" width="480" height="200" fetchpriority="high"/><img src="/store/later.webp" loading="lazy" alt="" /></main>';
    const html = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), STORE_FONTS, drawn);
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head).toContain('<link rel="preload" as="image" href="/store/first.webp" fetchpriority="high" />');
    expect(head.indexOf("/store/first.webp")).toBeLessThan(head.indexOf(STORE_FONTS[0]));
    expect(head).not.toContain("/store/later.webp");
    expect(head).not.toContain('as="image" href="/brand/icon.svg"');
    expect(storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), STORE_FONTS, "<main>drawn</main>")).not.toContain('as="image"');
  });

  it("keeps a disabled link to each written-in stylesheet, so the app's loader does not add it again at the end of the head", () => {
    const css: Record<string, string> = { "assets/index-BBBBBBBB.css": "a{}", "assets/Products-EEEEEEEE.css": "b{}", "assets/LiveStage-GGGGGGGG.css": "c{}" };
    const html = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), STORE_FONTS, "<main>drawn</main>", "", file => css[file]!);
    for (const file of Object.keys(css)) {
      // the loader looks for link[href="/<file>"][rel="stylesheet"] before it adds one (Vite's preload helper)
      expect(html).toContain(`<style data-inline="/${file}">${css[file]}</style><link rel="stylesheet" href="/${file}" disabled />`);
      expect(html.split(`href="/${file}"`).length - 1).toBe(1);
    }
  });

  it("names an offer's own scene with its page, each file once, even when Vite keys the scene as a chunk shared with the store list", () => {
    const withScene = { ...manifest,
      "src/pages/ProductDetail.tsx": { file: "assets/ProductDetail-HHHHHHHH.js", isDynamicEntry: true, imports: ["index.html", "_LiveStage-DDDDDDDD.js"], css: ["assets/ProductDetail-IIIIIIII.css"] },
      "_ZeroDataEntryScene-JJJJJJJJ.js": { file: "assets/ZeroDataEntryScene-JJJJJJJJ.js", isDynamicEntry: true, imports: ["index.html", "_LiveStage-DDDDDDDD.js"], css: ["assets/ZeroDataEntryScene-KKKKKKKK.css"] },
      "src/components/store/scenes/ShopStockScene.tsx": { file: "assets/ShopStockScene-LLLLLLLL.js", isDynamicEntry: true, imports: ["index.html"], css: ["assets/ShopStockScene-MMMMMMMM.css"] },
    };
    expect(manifestKey(withScene, "src/components/store/scenes/ShopStockScene.tsx")).toBe("src/components/store/scenes/ShopStockScene.tsx");
    expect(manifestKey(withScene, "src/components/store/scenes/ZeroDataEntryScene.tsx")).toBe("_ZeroDataEntryScene-JJJJJJJJ.js");
    expect(() => manifestKey(withScene, "src/components/store/scenes/NoSuchScene.tsx")).toThrow(/not in the Vite manifest/);
    const both = withAssets(pageAssets(withScene, "src/pages/ProductDetail.tsx"), pageAssets(withScene, "_ZeroDataEntryScene-JJJJJJJJ.js"));
    expect(both.scripts).toEqual(["assets/ProductDetail-HHHHHHHH.js", "assets/LiveStage-DDDDDDDD.js", "assets/offers-FFFFFFFF.js", "assets/ZeroDataEntryScene-JJJJJJJJ.js"]);
    expect(both.styles).toEqual(["assets/ProductDetail-IIIIIIII.css", "assets/LiveStage-GGGGGGGG.css", "assets/ZeroDataEntryScene-KKKKKKKK.css"]);
    // a drawn page whose own file another page imports (the services page, imported by the documents page) is found the same way
    const sharedPage = { ...manifest, "_Services-NNNNNNNN.js": { file: "assets/Services-NNNNNNNN.js", isDynamicEntry: true, imports: ["index.html"], css: ["assets/Services-OOOOOOOO.css"] } };
    expect(pageAssets(sharedPage, "src/pages/Services.tsx")).toEqual({ scripts: ["assets/Services-NNNNNNNN.js"], styles: ["assets/Services-OOOOOOOO.css"] });
    // and the build asks for it on each offer page
    expect(build).toContain("sceneFileFor(`/products/${slug}`)");
  });
});

describe("short addresses a post can say aloud (critic's note 22)", () => {
  const app = readFileSync(path.join(root, "client", "src", "App.tsx"), "utf8");
  const routes = new Set([...app.matchAll(/path="([^"]+)"/g)].map(match => match[1]));
  it("each goes to a page the store has, none takes an address the app already answers, and the build serves each one as a 307", () => {
    expect(SHORT_PAGES.length).toBeGreaterThan(0);
    for (const page of SHORT_PAGES) {
      expect(routes.has(page.to), page.to).toBe(true);
      expect(routes.has(page.from), page.from).toBe(false);
      expect(page.from).toMatch(/^\/[a-z]{2,8}$/);
    }
    expect(new Set(SHORT_PAGES.map(page => page.from)).size).toBe(SHORT_PAGES.length);
    expect(build).toMatch(/SHORT_PAGES\.map\(page => \(\{ src: `\^\$\{page\.from\}\/\?\$`, status: 307/);
  });

  it("the drawn copy draws the store's text faces optional only, so no swap face of the same family waits behind them (ZDE jump, 2027-01-02)", () => {
    const css = "@font-face{font-family:IBM Plex Sans Arabic;font-weight:600;font-display:swap;src:url(/a)}@font-face{font-family:Inter;font-display:swap;src:url(/b)}@font-face{font-family:Noto Nastaliq Urdu;font-display:swap;src:url(/c)}.x{font-display:swap}";
    const out = storeFaces(css);
    expect(out).toContain("font-family:IBM Plex Sans Arabic;font-weight:600;font-display:optional");
    expect(out).toContain("font-family:Inter;font-display:optional");
    expect(out).toContain("font-family:Noto Nastaliq Urdu;font-display:swap");
    expect(out).toContain(".x{font-display:swap}");
  });
});
