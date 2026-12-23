import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DRAWN_LANGUAGES, DRAWN_PAGES, FIRST_PAINT_ID, LANGUAGE_FONTS, STORE_FONTS, STORE_PAGES, drawnHead, languageFile, languageRoutes, languageUrl, offerPageFile, offerSlugs, pageAssets, storePageHtml } from "../../scripts/lib/storePages.mjs";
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
    expect(html).toContain('<link rel="modulepreload" crossorigin href="/assets/Products-CCCCCCCC.js" />');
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
    expect(build.indexOf("...STORE_PAGES.flatMap(")).toBeLessThan(build.indexOf('dest: "/index.html"'));
    expect(build.indexOf('handle: "filesystem"')).toBeLessThan(build.indexOf("...STORE_PAGES.flatMap("));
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
    expect(html).not.toContain('rel="stylesheet"');
    expect(html).toContain('<style data-inline="/assets/index-BBBBBBBB.css">body{color:red}</style>');
    expect(html).toContain('<style data-inline="/assets/LiveStage-GGGGGGGG.css">.x{y:z}</style>');
    expect(html).not.toContain("</style><script>x");
    expect(html).toContain('<script type="module" crossorigin src="/assets/index-AAAAAAAA.js">');
    expect(html).not.toContain('fetchpriority="low"');
    const rules = JSON.parse(html.match(/<script type="speculationrules">([\s\S]*?)<\/script>/)![1]!);
    expect(rules.prerender[0].eagerness).toBe("moderate");
    // a press on a drawn button is kept for the app (client/public/store-early.js), and shows at once that it was taken
    expect(html).toContain('<script src="/store-early.js" async></script>');
    expect(html.indexOf("/store-early.js")).toBeLessThan(html.indexOf('src="/assets/index-AAAAAAAA.js"'));
    expect(html).toContain("#store-first-paint [data-waiting] { opacity: .7; cursor: progress; }");
    // a page that is not drawn keeps its stylesheet links and no speculation
    const plain = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), STORE_FONTS, "", "", file => css[file]!);
    expect(plain).toContain('<link rel="stylesheet" crossorigin href="/assets/index-BBBBBBBB.css">');
    expect(plain).not.toContain("speculationrules");
    expect(plain).not.toContain("store-early.js");
    expect(plain).not.toContain('fetchpriority="low" src=');
  });
});

describe("the store's pages are drawn in the visitor's language (owner 2026-12-23, «no buyer lost from any country»)", () => {
  it("draws English left to right and Urdu right to left, each asking at once only for its own script's fonts", () => {
    const en = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), undefined, "<main>drawn</main>", "", null, "en");
    expect(en).toContain('<html lang="en" dir="ltr">');
    expect(en).not.toContain("ibm-plex-sans-arabic");
    expect(en).not.toContain("alexandria-arabic");
    for (const font of LANGUAGE_FONTS.en) expect(en).toContain(`<link rel="preload" href="${font}" as="font" type="font/woff2" crossorigin />`);
    const ur = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), undefined, "<main>drawn</main>", "", null, "ur");
    expect(ur).toContain('<html lang="ur" dir="rtl">');
    expect(ur).toContain(`href="${LANGUAGE_FONTS.ur[0]}"`);
    const ar = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), undefined, "<main>drawn</main>");
    expect(ar).toContain('<html lang="ar" dir="rtl">');
    expect(ar).toContain(`href="${STORE_FONTS[0]}"`);
  });

  it("serves ?lang= first, then the cookie of a choice made on this device, then Arabic for a visitor whose language is not known", () => {
    expect(DRAWN_LANGUAGES).toEqual(["ar", "en", "ur"]);
    expect(languageFile("products.html", "ar")).toBe("products.html");
    expect(languageFile("store-pages/invest.html", "en")).toBe("lang/en/store-pages/invest.html");
    const routes = languageRoutes("^/products/?$", "products.html", { "Cache-Control": "no-cache" });
    expect(routes.map(route => [route.has?.[0]?.type ?? "none", route.has?.[0]?.value ?? "", route.dest])).toEqual([
      ["query", "ar", "/products.html"], ["query", "en", "/lang/en/products.html"], ["query", "ur", "/lang/ur/products.html"],
      ["cookie", "en", "/lang/en/products.html"], ["cookie", "ur", "/lang/ur/products.html"],
      ["none", "", "/products.html"],
    ]);
    for (const route of routes) { expect(route.src).toBe("^/products/?$"); expect(route.headers).toEqual({ "Cache-Control": "no-cache" }); }
    expect(routes.find(route => route.has?.[0]?.type === "cookie")!.has![0]!.key).toBe("dashio_lang");
  });
});

describe("a drawn page's head is read by a shared link and a search engine with no script running", () => {
  const drawn = '<main><h1 class="x">Turn <em>invoices</em> into tables</h1><p class="lead">Upload a PDF &amp; see it checked.</p><p>second</p></main>';
  it("gives its own title, description and share card in its language, its address and its other language versions", () => {
    const head = drawnHead(drawn, "/products/zero-data-entry", "en");
    expect(head).toContain("<title>Turn invoices into tables · DASHIO</title>");
    expect(head).toContain('<meta name="description" content="Upload a PDF &amp; see it checked." />');
    expect(head).toContain('<meta property="og:title" content="Turn invoices into tables · DASHIO" />');
    expect(head).toContain('<meta property="og:description" content="Upload a PDF &amp; see it checked." />');
    expect(head).toContain('<meta property="og:url" content="https://dashio.tasleemsa.com/products/zero-data-entry?lang=en" />');
    expect(head).toContain('<meta property="og:image" content="https://dashio.tasleemsa.com/brand/appicon-512.png" />');
    expect(head).toContain('<meta property="og:locale" content="en_US" />');
    expect(head).toContain('<link rel="canonical" href="https://dashio.tasleemsa.com/products/zero-data-entry?lang=en" />');
    for (const language of ["ar", "en", "ur"]) expect(head).toContain(`<link rel="alternate" hreflang="${language}" href="${languageUrl("/products/zero-data-entry", language)}" />`);
    expect(head).toContain('<link rel="alternate" hreflang="x-default" href="https://dashio.tasleemsa.com/products/zero-data-entry" />');
  });
  it("takes an offer's own title and description over the drawing's, and escapes them", () => {
    const head = drawnHead(drawn, "/products", "ar", { title: 'Store "one" <b>', description: "x".repeat(400) });
    expect(head).toContain("<title>Store &quot;one&quot; &lt;b&gt;</title>");
    expect(head.match(/name="description" content="([^"]*)"/)![1]!.length).toBeLessThanOrEqual(200);
    expect(head).toContain('<meta property="og:locale" content="ar_SA" />');
  });
  it("replaces the app's one-word title in the page", () => {
    const html = storePageHtml(indexHtml, pageAssets(manifest, "src/pages/Products.tsx"), undefined, drawn, "", null, "en", drawnHead(drawn, "/products", "en"));
    expect(html).not.toContain("<title>Dashio</title>");
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html).toContain("<title>Turn invoices into tables · DASHIO</title>");
  });
});
