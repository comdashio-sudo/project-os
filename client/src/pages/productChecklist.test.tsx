// @vitest-environment jsdom
import { STORE_LISTED } from "@shared/storeCatalog";
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductDetail from "./ProductDetail";
import { buildOffers, forSale } from "@/components/store/offers";
import { ownFileOpen, PAGE_GATE, toolSlug } from "@shared/storeCatalog";
import { ALL_SCENES } from "@/components/store/scenes/allScenes";
import { registerScenes } from "@/components/store/scenes/registry";
// these tests read the page at once, as the drawing at build time does: every scene is at hand (the browser loads them one at a time, registry.test.ts)
registerScenes(ALL_SCENES);

// Owner's order V6 (2026-12-23): every product page FOR SALE (live, not «قريباً», with an approved store price: offers.ts forSale) carries all seven:
//   1 a live example of the real result      the hero's working scene or stage (a figure), or a video
//   2 a way to try it before buying          [data-section="trial"] with its way in (a tool's trial, a service's «قبل أن تدفع» with its request)
//   3 a clear price                          [data-section="price"] showing the approved price row
//   4 exactly what the buyer receives        [data-section="outputs"] with at least one item
//   5 how it is delivered after paying       [data-section="after-pay"] [data-after="delivery"]
//   6 support and the refund rule            [data-after="support"] and [data-after="refund"] with the link to /policies
//   7 similar products the buyer can buy     [data-section="similar"] with 1 to 3 other offers, each for sale
// The test names the product and the missing item, so a page that drops one block fails on its own line.
const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur", code: "" }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: false }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/const", () => ({ startLogin: vi.fn() }));
// every SKU a for-sale offer is priced by, as the server lists it (made-up amounts: the test checks that a price shows, not what it is)
const prices = vi.hoisted(() => ({ items: [] as unknown[] }));
vi.mock("@/lib/trpc", () => ({ trpc: { productTrials: { access: { useQuery: () => ({ data: undefined, isLoading: false }) } }, storeCommerce: {
  lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) },
  paymentMode: { useQuery: () => ({ data: { mode: "test", bank: null } }) },
  storefront: { useQuery: () => ({ data: { vatPercent: 15, items: prices.items }, isLoading: false, isPending: false, isError: false }) },
} } }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => ["/products", vi.fn()], useParams: () => ({ code: state.code }) }));

// every priced tool is closed to the buyer's own data today (OWN_FILE_CLOSED) or held from sale (SALE_HELD), so nothing on its page is for sale: the seven items are the page each tool opens
// with, checked with the switch open, and the page as it stands today is checked below
const gate = vi.hoisted(() => ({ open: true }));
vi.mock("@shared/storeCatalog", async original => { const real = await original<typeof import("@shared/storeCatalog")>(); const held = () => (gate.open ? [] : real.SALE_HELD);
  return { ...real, ownFileOpen: (id: string) => gate.open || real.ownFileOpen(id), get SALE_HELD() { return held(); }, saleOpen: (id: string) => (gate.open || real.ownFileOpen(id)) && !held().includes(id) }; });

const offers = buildOffers();
const onSale = offers.filter(forSale);
const skus = Array.from(new Set(onSale.flatMap(offer => offer.pitch.priceSkus)));
prices.items = skus.map((sku, index) => ({
  sku, name: { ar: `سعر ${index + 1}`, en: `Price ${index + 1}` }, unit: offers.some(offer => offer.kind === "service" && offer.id === sku) ? "service" : "once",
  amountHalalas: 1000 * (index + 1), vatHalalas: 150 * (index + 1), offer: null,
  tools: onSale.filter(offer => offer.kind === "tool" && offer.pitch.priceSkus.includes(sku)).map(offer => offer.id),
}));

/** What is missing on one rendered page, by the owner's seven items. */
function missingOn(container: HTMLElement): string[] {
  const has = (selector: string) => Boolean(container.querySelector(selector));
  const missing: string[] = [];
  if (!has('[data-section="offer-hero"] figure, video')) missing.push("1 live example of the result");
  if (!has('[data-section="trial"] [data-cta]')) missing.push("2 a way to try before buying");
  if (!has('[data-section="price"][data-price="live"] li[data-price]')) missing.push("3 a clear price");
  if (!container.querySelectorAll('[data-section="outputs"] li').length) missing.push("4 what the buyer receives");
  if (!container.querySelector('[data-section="after-pay"] [data-after="delivery"] p')?.textContent?.trim()) missing.push("5 delivery after paying");
  if (!container.querySelector('[data-section="after-pay"] [data-after="support"] p')?.textContent?.includes("@dashio.sa")) missing.push("6 support");
  if (!has('[data-section="after-pay"] [data-after="refund"] a[href="/policies"]')) missing.push("6 refund rule with the policies link");
  const similar = Array.from(container.querySelectorAll<HTMLElement>('[data-section="similar"] [data-similar]'));
  if (!similar.length || similar.length > 3) missing.push("7 similar products");
  for (const card of similar) {
    const other = offers.find(one => one.id === card.dataset.similar);
    if (!other || !forSale(other)) missing.push(`7 similar product not for sale: ${card.dataset.similar}`);
    if (!card.querySelector('[data-price-line="live"]')) missing.push(`7 similar product without its price: ${card.dataset.similar}`);
  }
  return missing;
}

afterEach(() => { cleanup(); state.language = "ar"; gate.open = true; });

describe("every product page for sale carries the owner's seven items (order V6, 2026-12-23)", () => {
  it("the store has offers for sale, and only live priced ones count", () => {
    // owner, 2026-12-23 22:05: only what the store lists today (STORE_LISTED) is for sale until the rest pass their quality cards
    expect(onSale.length).toBeGreaterThanOrEqual(3);
    expect(onSale.every(offer => offer.kind !== "soon" && offer.pitch.readiness === "live" && STORE_LISTED.includes(offer.id))).toBe(true);
  });

  for (const offer of onSale) {
    it(`${offer.id}: all seven items`, () => {
      for (const language of ["ar", "en", "ur"] as const) {
        state.language = language;
        state.code = toolSlug(offer.id);
        const { container } = render(<ProductDetail />);
        expect(missingOn(container), `${offer.id} (${language}) is missing`).toEqual([]);
        // nothing promised that is not built: no instant payment, no automatic activation
        expect(container.querySelector('[data-section="after-pay"]')?.textContent ?? "", offer.id).not.toMatch(/دفع فوري|تفعيل تلقائي|instant payment|automatic activation/i);
        cleanup();
      }
    });
  }

  it("the after-payment block says the rule of its kind: a ready tool, a subscription, a done-for-you service", () => {
    const text = (code: string) => { state.code = code; const { container } = render(<ProductDetail />); const block = container.querySelector('[data-section="after-pay"]') as HTMLElement; const out = { kind: block.dataset.afterKind, text: block.textContent ?? "" }; cleanup(); return out; };
    const once = text("instant-dashboard");
    expect(once.kind).toBe("once");
    expect(once.text).toContain("بالبريد الذي اشتريت به");
    expect(once.text).toContain("سبعة أيام");
    const monthly = text("zero-data-entry");
    expect(monthly.kind).toBe("subscription");
    expect(monthly.text).toContain("لا يتجدد وحده");
    // a page the store does not list today (in testing) promises nothing after paying
    state.code = "cashflow-simulator";
    expect(render(<ProductDetail />).container.querySelector('[data-section="after-pay"]')).toBeNull();
  });

  it("a tool closed to the buyer's own data suggests no payment today: no after-payment block, no order button, and the price is the one it opens with", () => {
    gate.open = false;
    const closed = onSale.filter(offer => offer.kind === "tool" && !ownFileOpen(PAGE_GATE[offer.id]?.gate ?? offer.id)); // a page that offers another gate's tool goes by that gate (Zero Data Entry's XML checker)
    expect(closed.length).toBeGreaterThanOrEqual(3);
    const opening = { ar: "السعر عند الفتح", en: "Price when it opens", ur: "کھلنے پر قیمت" } as const;
    // the example's own subject may be a payment (a quote's payment terms, a cash-flow plan): the words that ask this buyer to pay are what may not appear
    const PAY = /بعد الدفع|بعد الشراء|بعد الاشتراك|اطلب الاشتراك|الدفع والتفعيل|After you (?:pay|buy)|after you (?:pay|buy)|once subscribed|once you subscribe|Payment and activation|ادائیگی کے بعد|خریداری کے بعد|سبسکرپشن کے بعد/;
    for (const offer of closed) for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      state.code = toolSlug(offer.id);
      const { container } = render(<ProductDetail />);
      const where = `${offer.id} (${language})`;
      expect(container.querySelector('[data-section="after-pay"], [data-cta="subscribe"], [data-cta="request-subscription"], #buy'), where).toBeNull();
      expect(container.querySelector('[data-section="price"] h2')?.textContent, where).toBe(opening[language]);
      for (const line of Array.from(container.querySelectorAll('[data-section="price"] [data-price-line="live"]'))) expect(line.textContent, where).toContain(opening[language]);
      expect(container.textContent?.match(PAY)?.[0], where).toBeUndefined();
      expect(container.querySelector("#lead"), where).toBeTruthy();
      cleanup();
    }
  });

  it("a page not for sale (a package on quote, a TASLEEM product, what is coming) shows no after-payment block", () => {
    for (const code of ["pmo", "tsl-itp", "follow-up-whatsapp"]) {
      state.code = code;
      const { container } = render(<ProductDetail />);
      expect(container.querySelector('[data-section="after-pay"]'), code).toBeNull();
      cleanup();
    }
  });
});
