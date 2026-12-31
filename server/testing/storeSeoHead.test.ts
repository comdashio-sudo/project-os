import { describe, expect, it } from "vitest";
import { inLanguage, languagePageFile, robotsTxt, seoHead, sitemapXml, withSeoHead } from "../../scripts/lib/storePages.mjs";
import { DEFAULT_OG_IMAGE, OG_IMAGE_SIZE, SEO_LANGUAGES, SITE_NAME, SITE_ORIGIN, PAGE_CHANGED, pageUrl } from "../../shared/storeSeo";
import { FLAT_PAGES } from "../../shared/storeServices";

const options = { origin: SITE_ORIGIN, siteName: SITE_NAME, image: DEFAULT_OG_IMAGE, imageSize: OG_IMAGE_SIZE, languages: SEO_LANGUAGES, pageUrl };
const words = (text: string) => ({ ar: `${text} عربي`, en: `${text} English`, ur: `${text} اردو` });
const product = (prices: object[]) => ({ path: "/products/x", slug: "x", kind: "product", state: prices.length ? "open" : "sample_only", image: null, prices,
  seo: { title: words("Title \"<x>\" | DASHIO"), description: words("Description") } });

describe("a store page's <head> for search and link previews", () => {
  it("marks the page with its language and direction, and stops the build if the page's first line has changed", () => {
    expect(inLanguage('<html lang="ar" dir="rtl"><body>', "en")).toBe('<html lang="en" dir="ltr"><body>');
    expect(inLanguage('<html lang="ar" dir="rtl"><body>', "ur")).toBe('<html lang="ur" dir="rtl"><body>');
    expect(() => inLanguage("<html><body>", "en")).toThrow();
  });
  it("has its own title, description, canonical, the three language addresses and the sharing card, escaped", () => {
    const head = seoHead(product([]), "en", options);
    expect(head).toContain("<title>Title &quot;&lt;x&gt;&quot; | DASHIO English</title>");
    expect(head).toContain('<meta name="description" content="Description English" />');
    expect(head).toContain('<link rel="canonical" href="https://dashio.tasleemsa.com/products/x?lang=en" />');
    for (const [language, href] of [["ar", "/products/x"], ["en", "/products/x?lang=en"], ["ur", "/products/x?lang=ur"], ["x-default", "/products/x"]])
      expect(head).toContain(`<link rel="alternate" hreflang="${language}" href="https://dashio.tasleemsa.com${href}" />`);
    expect(head).toContain('<meta property="og:image" content="https://dashio.tasleemsa.com/store/og/store.png" />');
    expect(head).toContain('<meta property="og:locale" content="en_US" />');
    expect(head).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });
  it("gives product data only with a true price, VAT included, and never a rating or a stock claim", () => {
    expect(seoHead(product([]), "ar", options)).not.toContain("application/ld+json");
    const head = seoHead(product([{ sku: "S", amountHalalas: 9900, vatHalalas: 1485, unit: "month" }]), "ar", options);
    const data = JSON.parse(head.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]);
    expect(data["@type"]).toBe("Product");
    expect(data.offers[0]).toMatchObject({ "@type": "Offer", price: "113.85", priceCurrency: "SAR" });
    expect(JSON.stringify(data)).not.toMatch(/availability|InStock|aggregateRating|review/);
  });
  it("hands the app the page's words in all three languages, and keeps a script tag inside the words harmless", () => {
    const page = product([]); page.seo.title.ar = "a</script><script>x";
    const head = seoHead(page, "ar", options);
    const own = JSON.parse(head.match(/<script type="application\/json" id="store-seo">(.*?)<\/script>/)![1]);
    expect(own).toMatchObject({ path: "/products/x", title: { en: page.seo.title.en } });
    expect(head).not.toContain("</script><script>x");
  });
  it("replaces the page's one <title>, and refuses a page without one", () => {
    expect(withSeoHead("<head>\n    <title>Dashio</title>\n</head>", "    <title>New $1</title>")).toBe("<head>\n    <title>New $1</title>\n</head>");
    expect(() => withSeoHead("<head></head>", "x")).toThrow();
  });
  it("keeps the English and Urdu copies beside the Arabic page", () => {
    expect(languagePageFile("products.html", "en")).toBe("store-pages/en/products.html");
    expect(languagePageFile("store-pages/profit-lens.html", "ur")).toBe("store-pages/ur/profit-lens.html");
    expect(languagePageFile("store-pages/_policies.html", "ar")).toBe("store-pages/_policies.html");
  });
  it("lists every page in every language in sitemap.xml, and robots.txt lets search engines in and points to it", () => {
    const xml = sitemapXml(["/", "/products/x"], SEO_LANGUAGES, pageUrl);
    expect(xml.match(/<url>/g)?.length).toBe(6);
    expect(xml).toContain("<loc>https://dashio.tasleemsa.com/products/x?lang=ur</loc>");
    // a date only where a page really changed, and only a page the store has
    const dated = sitemapXml(["/", "/products/x"], SEO_LANGUAGES, pageUrl, ["/free/cv"], { "/": "2026-12-31", "/free/cv": "2026-12-31" }); expect(dated.match(/<lastmod>2026-12-31<\/lastmod>/g)).toHaveLength(4);
    for (const [path, day] of Object.entries(PAGE_CHANGED)) { expect(day, path).toMatch(/^20\d\d-\d\d-\d\d$/); expect(["/", "/services", "/free/cv", "/free/vat-invoice-check", ...FLAT_PAGES.map(page => page.path)], path).toContain(path); }
    const robots = robotsTxt(SITE_ORIGIN);
    expect(robots).toMatch(/^User-agent: \*\nAllow: \//);
    expect(robots).toContain("Sitemap: https://dashio.tasleemsa.com/sitemap.xml");
    expect(robots).not.toMatch(/Disallow: \/products|Disallow: \/policies|Disallow: \/\n/);
  });
});
