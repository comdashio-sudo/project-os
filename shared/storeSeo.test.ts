import { describe, expect, it } from "vitest";
import { OFFER_STATE, STORE_PAGE_SEO, STORE_SEO, SEO_LANGUAGES, offerSeo, pageUrl } from "./storeSeo";

// Coordinator's order 2026-12-24: every store page has its own search words in three languages, short enough to show whole, and never promising more
// than the page can do today.
describe("the store's search words", () => {
  const entries = [...Object.values(STORE_PAGE_SEO), ...Object.values(STORE_SEO)];
  it("every page and product has a title and a description in Arabic, English and Urdu, of a length a search result shows", () => {
    for (const entry of entries) for (const language of SEO_LANGUAGES) {
      expect(entry.title[language].length, entry.title.en).toBeGreaterThan(10);
      expect(entry.title[language].length, entry.title[language]).toBeLessThanOrEqual(70);
      expect(entry.description[language].length, entry.description[language]).toBeGreaterThan(50);
      expect(entry.description[language].length, entry.description[language]).toBeLessThanOrEqual(170);
    }
  });
  it("claims no rating, no number of customers, no «best» and no guarantee", () => {
    const all = JSON.stringify([entries, OFFER_STATE]);
    expect(all).not.toMatch(/★|تقييم|rating|reviews|عميل راضٍ|customers trust|الأفضل|best|ضمان|guarantee|100%|مجاناً للأبد/i);
  });
  it("a tool closed to the buyer's own file says so, in the title and the description, in every language", () => {
    const seo = offerSeo({ id: "ZERO_DATA_ENTRY", name: { ar: "x", en: "x" }, outcome: { ar: "x", en: "x" }, state: "sample_only" });
    expect(seo.title.ar).toBe("استخراج بيانات الفواتير إلى Excel من PDF وWord (تجربة على مثال) | DASHIO");
    expect(seo.description.en).toMatch(/Try it now on a ready sample; the trial on your own file opens soon\.$/);
    expect(seo.description.ur).toContain(OFFER_STATE.sample_only.line.ur);
  });
  it("a product without its own words gets its name and outcome, with its state", () => {
    const seo = offerSeo({ id: "NO_SUCH", name: { ar: "أداة", en: "A tool", ur: "ٹول" }, outcome: { ar: "تفعل شيئاً", en: "It does a thing" }, state: "testing" });
    expect(seo.title).toEqual({ ar: "أداة (قيد الاختبار) | DASHIO", en: "A tool (in testing) | DASHIO", ur: "ٹول (جانچ میں) | DASHIO" });
    expect(seo.description.ar).toBe("تفعل شيئاً. قيد الاختبار: لم تُفتح للبيع بعد.");
    expect(seo.description.ur).toBe("It does a thing. جانچ میں: ابھی فروخت کے لیے نہیں۔");
    expect(offerSeo({ id: "NO_SUCH", name: { ar: "أداة", en: "A tool" }, outcome: { ar: "تفعل", en: "Does" }, state: "open" }).title.en).toBe("A tool | DASHIO");
  });
  it("Arabic is the plain address; English and Urdu add ?lang=", () => {
    expect(pageUrl("/products/profit-lens", "ar")).toBe("https://dashio.tasleemsa.com/products/profit-lens");
    expect(pageUrl("/", "ur")).toBe("https://dashio.tasleemsa.com/?lang=ur");
  });
});
