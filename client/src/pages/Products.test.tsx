// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import Products from "./Products";
import { CHOSEN_PRODUCT_KEY } from "@shared/productCatalog";
import { StoreDrawing } from "@/components/store/StoreOffers";

const state = vi.hoisted(() => ({ listAll: true, pricesPending: false, authenticated: false, language: "ar" as "ar" | "en" | "ur", navigate: vi.fn(), startLogin: vi.fn() }));
// owner, 2026-12-23 22:05: the store lists only STORE_LISTED until the rest pass their quality cards. The tests of the whole catalogue's behaviour (sections,
// TASLEEM, packages) run with everything listed, as it will be again; the tests at the end check the store as it is tonight (listAll false).
vi.mock("@shared/storeCatalog", async importOriginal => { const actual = await importOriginal<typeof import("@shared/storeCatalog")>(); return { ...actual, storeListed: (id: string) => state.listAll || actual.storeListed(id) }; });
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: state.authenticated, settled: true }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/const", async importOriginal => ({ ...(await importOriginal<typeof import("@/const")>()), startLogin: state.startLogin }));
// the prices come from the server (StorePrices.test.tsx); here the store's own sections
vi.mock("@/components/store/StorePrices", () => ({ StorePrices: () => <section data-section="prices" /> }));
const leadMutation = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null as null | { message: string } }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { lead: { useMutation: () => leadMutation }, storefront: { useQuery: () => state.pricesPending ? { data: undefined, isPending: true, isLoading: true, isError: false } : ({ data: { vatPercent: 15, items: [
  { sku: "DOCS_EMPLOYEE", name: { ar: "موظف المستندات", en: "The documents employee" }, unit: "month", amountHalalas: 9900, tools: ["ZERO_DATA_ENTRY", "AUTOPILOT"], vatHalalas: 1485, offer: null },
  { sku: "INVEST", name: { ar: "محلل الجدوى", en: "Invest" }, unit: "month", amountHalalas: 9900, tools: ["INVEST"], vatHalalas: 1485, offer: null },
  { sku: "DASHIO_THREE", name: { ar: "الباقة", en: "Bundle" }, unit: "month", amountHalalas: 16900, tools: ["ZERO_DATA_ENTRY", "AUTOPILOT", "INVEST"], vatHalalas: 2535, offer: null },
] }, isLoading: false, isError: false }) } } } }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => ["/products", state.navigate] }));

afterEach(() => { cleanup(); state.listAll = true; state.pricesPending = false; sessionStorage.clear(); state.authenticated = false; state.language = "ar"; state.navigate.mockClear(); state.startLogin.mockClear(); });

// the store opens on the four most requested; the whole catalogue is one press away
const showAll = (container: HTMLElement) => { fireEvent.click(container.querySelector('[data-cta="show-all"]') as HTMLElement); return container; };
const ids = (container: HTMLElement) => Array.from(container.querySelectorAll('[data-section="offers"] article[data-product]')).map(card => card.getAttribute("data-product"));

describe("the store, arranged by what the customer needs (owner's P0, 2026-12-22)", () => {
  it("while the server's prices load, a priced card shows a neutral placeholder, never «announced at launch»", () => {
    state.pricesPending = true;
    const container = showAll(render(<Products />).container);
    for (const id of ["ZERO_DATA_ENTRY", "INVEST", "P6_SMALL"]) {
      const card = container.querySelector(`article[data-product="${id}"]`) as HTMLElement;
      expect(card.querySelector('[data-price-line="loading"]')).toBeTruthy();
      expect(card.textContent).not.toContain("السعر يُعلن عند الإطلاق");
    }
    // what is not available today has no card at all, so no price line either (owner, 2026-12-23)
    expect(container.querySelector('article[data-product="AUTOPILOT"], article[data-product="FOLLOW_UP_WHATSAPP"]')).toBeNull();
  });

  it("opens on problems, not on DASHIO's and TASLEEM's own sections, and every card leads with the result and names its brand", () => {
    const container = showAll(render(<Products />).container);
    expect(screen.getByRole("heading", { name: "ماذا تريد أن تنجز اليوم؟" })).toBeTruthy();
    for (const old of ["أدوات داشيو المستقلة", "باقات داشيو", "منتجات تسليم"]) expect(container.textContent).not.toContain(old);
    // only the sections with something that works today (owner, 2026-12-23: no «قريباً» section on the first page); the coming ones wait in «قادم لاحقاً»
    expect(Array.from(container.querySelectorAll("[data-need]")).map(need => need.getAttribute("data-need"))).toEqual(["business", "automation", "engineering"]);
    expect(container.querySelector("[data-need] [data-count]")?.textContent).not.toContain("قريباً");
    for (const need of Array.from(container.querySelectorAll("[data-need] img"))) expect(need.getAttribute("src")).toMatch(/^\/store\/sections\/[a-z]+\.svg$/);
    // the hero product (coordinator's order 2026-12-23): ZDE first, with its week trial, the free VAT template and the request-contact form
    expect(container.querySelector('[data-section="hero"] .sl-h1-main')?.textContent).toBe("أنجز في دقائق ما يأخذ منك يوماً كاملاً.");
    // owner, 2026-12-23: with the tools closed to the buyer's own file, the first screen leads with the examples and the form, never a trial on the buyer's data
    expect(container.querySelector('[data-cta="hero-examples"]')?.textContent).toBe("شاهد الأمثلة");
    expect(container.querySelector('[data-cta="hero-lead"]')?.getAttribute("href")).toBe("#store-lead");
    expect(container.querySelector('[data-cta="hero-trial"]')).toBeNull();
    // the hero keeps two buttons so the demo shows on a phone's first screen; the free template sits in the closing section (coordinator, 2026-12-23)
    expect(container.querySelectorAll('[data-section="hero"] .sl-ctas .sl-btn').length).toBe(2);
    expect(container.querySelector('[data-section="trial"] [data-cta="hero-free-template"]')?.getAttribute("href")).toBe("/free/vat-invoice-check");
    // the line under the headline names only what sells today, never a section that is still «قريباً»
    expect(container.querySelector('[data-section="hero"] .sl-h1-sub')?.textContent).toBe("أمثلة جاهزة اليوم في الأعمال والأتمتة والمشاريع الهندسية.");
    expect(container.textContent).not.toContain("الأكثر طلباً");
    expect(container.querySelector('[data-section="lead"] [data-lead-form="STORE"]')).toBeTruthy();
    // no headline speaks only to construction sites
    expect(container.querySelector("h1")?.textContent).not.toMatch(/موقعك|الموقع/);
    const zero = container.querySelector('article[data-product="ZERO_DATA_ENTRY"]') as HTMLElement;
    expect(zero.querySelector("h3")?.textContent).toBe("فواتيرك وتقاريرك جدولٌ مراجَع في دقيقة، بلا كتابة يدوية");
    expect(zero.querySelector('[data-brand="DASHIO"]')).toBeTruthy();
    expect(container.querySelector('article[data-product="TSL-DAILY"] [data-brand="TASLEEM"]')).toBeTruthy();
    // what can be tried today comes first, best sellers leading; nothing that is coming has a card
    expect(ids(container).slice(0, 8)).toEqual(["ZERO_DATA_ENTRY", "INSTANT_DASHBOARD", "PROFIT_LENS", "COLLECTIONS", "MENU_PROFIT", "SHOP_STOCK", "QUOTE_BUILDER", "CASHFLOW_SIMULATOR"]);
    expect(ids(container)).not.toContain("FOLLOW_UP_WHATSAPP");
  });

  it("shows the lowest approved price from the server, a package on quote, and TASLEEM's prices on its own site", () => {
    const container = showAll(render(<Products />).container);
    expect(container.querySelector('article[data-product="ZERO_DATA_ENTRY"] [data-price-line="live"]')?.textContent).toContain("99");
    expect(container.querySelector('article[data-product="PMO"] [data-price-line="quote"]')).toBeTruthy();
    expect(container.querySelector('article[data-product="TSL-ITP"] [data-price-line="tasleem"]')).toBeTruthy();
  });

  it("NEGATIVE (coordinator, 2026-12-23): the 169 SAR bundle sells Autopilot, a preview, so even an answer that still holds its row draws no bundle and no 169", () => {
    const { container } = render(<Products />);
    expect(container.querySelector('[data-section="bundle"]')).toBeNull();
    expect(container.textContent).not.toContain("169");
  });

  it("opens on the best sellers that work today, then shows a chosen section, and never a section with nothing that works", async () => {
    state.language = "en";
    const user = userEvent.setup();
    const { container } = render(<Products />);
    expect(ids(container)).toEqual(["ZERO_DATA_ENTRY", "INSTANT_DASHBOARD", "PROFIT_LENS", "COLLECTIONS", "MENU_PROFIT", "SHOP_STOCK", "QUOTE_BUILDER", "CASHFLOW_SIMULATOR"]);
    await user.click(container.querySelector('[data-need="business"]') as HTMLElement);
    expect(ids(container)).toContain("PROFIT_LENS");
    expect(ids(container)).toContain("FEASIBILITY_STUDY");
    expect(ids(container)).not.toContain("TSL-DOCS");
    await user.click(container.querySelector('[data-need="engineering"]') as HTMLElement);
    expect(ids(container)).toContain("TSL-DOCS");
    expect(ids(container)).not.toContain("PROFIT_LENS");
    for (const soon of ["careers", "education", "design"]) expect(container.querySelector(`[data-need="${soon}"]`)).toBeNull();
  });

  it("tonight's store (owner, 2026-12-23 22:05): only Zero Data Entry, Instant Dashboard and Profit Lens, then «اطلب أداتك»; nothing hidden is named, counted or sectioned", () => {
    state.listAll = false;
    for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      const { container } = render(<Products />);
      expect(ids(container), language).toEqual(["ZERO_DATA_ENTRY", "INSTANT_DASHBOARD", "PROFIT_LENS"]);
      // no «show all» to the hidden catalogue, no «coming later» line naming it, and no section that would open on an empty shelf
      expect(container.querySelector('[data-cta="show-all"], [data-section="coming-later"]'), language).toBeNull();
      for (const need of Array.from(container.querySelectorAll("[data-need]"))) expect(Number((need.querySelector("[data-count]")?.textContent ?? "").replace(/\D/g, "")), language).toBeGreaterThan(0);
      for (const hidden of ["COLLECTIONS", "MENU_PROFIT", "QUOTE_BUILDER", "INVEST", "AUTOPILOT", "TSL-DOCS"]) expect(container.querySelector(`article[data-product="${hidden}"]`), `${language} ${hidden}`).toBeNull();
      // the contact route for a custom tool, under the three
      expect(container.querySelector('[data-section="custom-tool"] [data-lead-form="CUSTOM_TOOL"]'), language).toBeTruthy();
      // no promise of a result on the buyer's own data before paying, in any language
      expect(container.querySelector('[data-section="hero"]')?.textContent ?? "", language).not.toMatch(/ملفك نفسه|your own file, others|30 دقيقة|أسبوع على ملفاتك/);
      cleanup();
    }
  });

  it("sends a TASLEEM visitor to TASLEEM's live trial page in their language, Money (not open to visitors yet) to TASLEEM's contact page, and never carries a secret", () => {
    state.language = "en";
    const container = showAll(render(<Products />).container);
    expect((container.querySelector('article[data-product="TSL-DAILY"] a[data-cta="open-tasleem"]') as HTMLAnchorElement).getAttribute("href")).toBe("https://app.tasleemsa.com/en/trial");
    // Money (not open to visitors yet) has no card on the store's list; it waits in «coming later»
    expect(container.querySelector('article[data-product="TSL-MONEY"]')).toBeNull();
    expect(container.querySelector('article[data-product="TSL-DAILY"] [data-readiness="live"]')).toBeTruthy();
    expect((container.querySelector('article[data-product="TSL-DAILY"] a[data-cta="details"]') as HTMLAnchorElement).getAttribute("href")).toBe("/products/tsl-daily");
    for (const link of Array.from(container.querySelectorAll("a[href]"))) expect(link.getAttribute("href")).not.toMatch(/token|key|secret|session/i);
  });

  it("the Zero Data Entry example finds 800 + 400 against an invoice's stated 1250, in the browser only", async () => {
    const user = userEvent.setup();
    const { container } = render(<Products />);
    const verdict = () => container.querySelector('[data-example="zero-data-entry"] [role="status"]') as HTMLElement;
    expect(verdict().getAttribute("data-verdict")).toBe("mismatch");
    const stated = within(container.querySelector('[data-example="zero-data-entry"]') as HTMLElement).getByLabelText("الإجمالي المكتوب في الفاتورة");
    await user.clear(stated); await user.type(stated, "1380");
    expect(verdict().getAttribute("data-verdict")).toBe("ok");
  });

  it("a visitor who chooses a company package is sent to sign in with the choice kept for the sign-up form", async () => {
    const user = userEvent.setup();
    const container = showAll(render(<Products />).container);
    await user.click(container.querySelector('article[data-product="EXECUTIVE"] [data-cta="choose-product"]') as HTMLElement);
    expect(sessionStorage.getItem(CHOSEN_PRODUCT_KEY)).toBe("EXECUTIVE");
    expect(state.startLogin).toHaveBeenCalledTimes(1);
    expect(state.navigate).not.toHaveBeenCalled();
  });

  // the root is the store for everyone (2026-12-23): a signed-in person gets a link to the workspace at its own address, a visitor the sign-in button
  it("a signed-in person sees «مساحة عملي» to the workspace in the header, and a visitor sees the sign-in button instead", () => {
    state.authenticated = true;
    const signedIn = render(<Products />);
    expect(signedIn.container.querySelector('header [data-cta="my-workspace"]')?.getAttribute("href")).toBe("/workspace");
    signedIn.unmount();
    state.authenticated = false;
    const visitor = render(<Products />);
    expect(visitor.container.querySelector('[data-cta="my-workspace"]')).toBeNull();
  });

  it("a signed-in person who picks a closed tool reaches its example, never a trial screen on their own data", async () => {
    state.authenticated = true;
    const user = userEvent.setup();
    const container = showAll(render(<Products />).container);
    // a tool closed to the buyer's own data (OWN_FILE_CLOSED) leads to its page and its ready example, never to a trial screen, signed in or not
    expect(container.querySelector('article[data-product="INVEST"] [data-cta="see-example"]')?.getAttribute("href")).toBe("/products/invest");
    expect(container.querySelector('article[data-product="INVEST"] [data-cta="try-tool"]')).toBeNull();
    await user.click(container.querySelector('article[data-product="MENU_PROFIT"] [data-cta="try-tool"]') as HTMLElement);
    expect(state.navigate).not.toHaveBeenCalledWith(expect.stringMatching(/^\/try\//));
  });

  it("the live-shift hero shows a synthetic tax invoice read to a mismatch, says it is an example, and keeps the mobile bar hidden on the first screen", () => {
    const { container } = render(<Products />);
    const stage = container.querySelector('[data-stage="live"]') as HTMLElement;
    expect(stage.getAttribute("role")).toBe("img");
    expect(stage.textContent).toContain("لا يقرأ ملفاً ولا يرسل شيئاً");
    expect(stage.querySelector(".sl-verdict")?.hasAttribute("data-in")).toBe(true); // no matchMedia in jsdom: the still picture, ending on the verdict
    expect(stage.querySelector(".sl-verdict")?.textContent).toContain("1,380"); // 1,200 before VAT + VAT 180 against a stated 1,400; no item lines, as the reader reads none
    expect(stage.textContent).not.toContain("الصنف");
    expect(container.querySelector(".sl-mbar")?.hasAttribute("data-shown")).toBe(false);
    // NEGATIVE (coordinator, 2026-12-23): no example countdown on the store page, it read as pressure on the buyer
    expect(container.querySelector("[data-clock]")).toBeNull();
  });
  it("the store's own two forms ask about a tool to agree on, never promise to set a product up (coordinator, 2026-12-24)", () => {
    const { container } = render(<Products />);
    for (const form of ['[data-lead-form="STORE"]', '[data-lead-form="CUSTOM_TOOL"]']) {
      const line = container.querySelector(`${form} .sl-lead-line`)?.textContent;
      expect(line, form).toBe("اترك اسمك ورقمك، ونتواصل معك على واتساب أو بالاتصال لنتفق على أداتك.");
    }
    expect(container.textContent).not.toContain("لنفعّل لك المنتج");
  });
});

describe("the store's sections answer on the drawn page before the app has started (owner 2026-12-23, «the store must be instant»)", () => {
  it("the drawn page carries, hidden, exactly what each ready section and «show all» show in the live list", async () => {
    state.language = "en";
    const drawn = render(<StoreDrawing.Provider value={true}><Products /></StoreDrawing.Provider>).container;
    const viewIds = (key: string) => Array.from(drawn.querySelectorAll(`[data-drawn-view="${key}"] article[data-product]`)).map(card => card.getAttribute("data-product"));
    expect(drawn.querySelectorAll("[data-drawn-view]").length).toBeGreaterThan(3);
    for (const view of Array.from(drawn.querySelectorAll("[data-drawn-view]"))) expect((view as HTMLElement).hidden).toBe(true);
    const drawnAll = viewIds("ALL"); const drawnBusiness = viewIds("business");
    cleanup();
    const live = render(<Products />).container;
    expect(live.querySelector("[data-drawn-view]")).toBeNull();
    showAll(live);
    expect(ids(live)).toEqual(drawnAll);
    cleanup();
    const user = userEvent.setup();
    const again = render(<Products />).container;
    await user.click(again.querySelector('[data-need="business"]') as HTMLElement);
    expect(ids(again)).toEqual(drawnBusiness);
  });

  it("the live list starts from the section chosen on the drawn page, read once", () => {
    state.language = "en";
    const holder = window as unknown as { __storeDrawnChoice?: unknown };
    holder.__storeDrawnChoice = { need: "business" };
    const { container } = render(<Products />);
    expect(container.querySelector('[data-need="business"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(ids(container)).toContain("FEASIBILITY_STUDY");
    expect(holder.__storeDrawnChoice).toBeUndefined();
    cleanup();
    holder.__storeDrawnChoice = { all: true };
    const all = render(<Products />).container;
    expect(all.querySelector('[data-cta="show-all"]')).toBeNull();
    expect(ids(all).length).toBeGreaterThan(4);
    cleanup();
    holder.__storeDrawnChoice = { need: "careers" }; // a section with nothing ready is not answered on the drawn page
    expect(ids(render(<Products />).container)).toEqual(["ZERO_DATA_ENTRY", "INSTANT_DASHBOARD", "PROFIT_LENS", "COLLECTIONS", "MENU_PROFIT", "SHOP_STOCK", "QUOTE_BUILDER", "CASHFLOW_SIMULATOR"]);
  });
});
