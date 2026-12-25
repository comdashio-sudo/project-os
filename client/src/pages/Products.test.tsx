// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import Products from "./Products";
import { CHOSEN_PRODUCT_KEY } from "@shared/productCatalog";
import { SALE_HELD, STORE_LISTED, ownFileOpen, pageGate } from "@shared/storeCatalog";

const state = vi.hoisted(() => ({ listAll: true, pricesPending: false, authenticated: false, language: "ar" as "ar" | "en" | "ur", navigate: vi.fn(), startLogin: vi.fn() }));
// the store lists STORE_LISTED (the owner's thirty, 2026-12-24). The tests of the whole catalogue's behaviour (sections, TASLEEM, packages, services) run with
// everything listed; the test «the store as it is» checks the real list (listAll false).
vi.mock("@shared/storeCatalog", async importOriginal => { const actual = await importOriginal<typeof import("@shared/storeCatalog")>(); return { ...actual, storeListed: (id: string) => state.listAll || actual.storeListed(id) }; });
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: state.authenticated, settled: true }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/const", () => ({ startLogin: state.startLogin }));
// the prices come from the server (StorePrices.test.tsx); here the store's own sections
vi.mock("@/components/store/StorePrices", () => ({ StorePrices: () => <section data-section="prices" /> }));
const leadMutation = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null as null | { message: string } }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { lead: { useMutation: () => leadMutation }, storefront: { useQuery: () => state.pricesPending ? { data: undefined, isPending: true, isLoading: true, isError: false } : ({ data: { vatPercent: 15, items: [
  { sku: "DOCS_EMPLOYEE", name: { ar: "موظف المستندات", en: "The documents employee" }, unit: "month", amountHalalas: 9900, tools: ["ZERO_DATA_ENTRY", "AUTOPILOT"], vatHalalas: 1485, offer: null },
  { sku: "INVEST", name: { ar: "محلل الجدوى", en: "Invest" }, unit: "month", amountHalalas: 9900, tools: ["INVEST"], vatHalalas: 1485, offer: null },
  { sku: "DASHIO_THREE", name: { ar: "الباقة", en: "Bundle" }, unit: "month", amountHalalas: 16900, tools: ["ZERO_DATA_ENTRY", "AUTOPILOT", "INVEST"], vatHalalas: 2535, offer: null },
] }, isLoading: false, isError: false }) } } } }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => ["/products", state.navigate] }));

afterEach(() => { cleanup(); state.listAll = true; state.pricesPending = false; sessionStorage.clear(); window.history.replaceState(null, "", "/"); state.authenticated = false; state.language = "ar"; state.navigate.mockClear(); state.startLogin.mockClear(); });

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
    // what is only coming has no card at all, so no price line either (owner, 2026-12-23)
    expect(container.querySelector('article[data-product="FOLLOW_UP_WHATSAPP"]')).toBeNull();
  });

  it("opens on problems, not on DASHIO's and TASLEEM's own sections, and every card leads with the result and names its brand", () => {
    const container = showAll(render(<Products />).container);
    expect(screen.getByRole("heading", { name: "ماذا تريد أن تنجز اليوم؟" })).toBeTruthy();
    for (const old of ["أدوات داشيو المستقلة", "باقات داشيو", "منتجات تسليم"]) expect(container.textContent).not.toContain(old);
    // the six sections of the owner's list, in its order, each with something to try today (owner, 2026-12-24; no «قريباً» section on the first page, 2026-12-23)
    expect(Array.from(container.querySelectorAll("[data-need]")).map(need => need.getAttribute("data-need"))).toEqual(["automation", "business", "agents", "careers", "education", "engineering"]);
    expect(container.querySelector("[data-need] [data-count]")?.textContent).not.toContain("قريباً");
    for (const need of Array.from(container.querySelectorAll("[data-need] img"))) expect(need.getAttribute("src")).toMatch(/^\/store\/sections\/[a-z]+\.svg$/);
    // the opening (owner's pick «نافذة حية», 2026-12-24): «متجر» in the one title, who it is for, one button to the window, never a trial on the buyer's data
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector('[data-section="hero"] h1')?.textContent).toBe("متجر داشيو: موظفون رقميون ينجزون شغلك");
    expect(container.querySelector('[data-section="hero"] .sl-lead')?.textContent).toMatch(/^لأصحاب المحلات ومحاسبيهم: تعطيه ملفاً أو بضعة أرقام فيسلّمك نتيجة جاهزة/); // all three window tools open to the visitor's own data (#1012, #1014)
    expect(container.querySelector('[data-cta="hero-window"]')?.getAttribute("href")).toBe("#store-window");
    expect(container.querySelector('[data-cta="hero-trial"]')).toBeNull();
    expect(container.querySelector('[data-section="trial"] [data-cta="hero-free-template"]')?.getAttribute("href")).toBe("/free/vat-invoice-check");
    expect(container.textContent).not.toContain("الأكثر طلباً");
    expect(container.querySelector('[data-section="lead"] [data-lead-form="STORE"]')).toBeTruthy();
    // no headline speaks only to construction sites
    expect(container.querySelector("h1")?.textContent).not.toMatch(/موقعك|الموقع/);
    const zero = container.querySelector('article[data-product="ZERO_DATA_ENTRY"]') as HTMLElement;
    expect(zero.querySelector("h3")?.textContent).toBe("فواتير الشهر الإلكترونية مفحوصة بقواعد الهيئة، فاتورةً فاتورة");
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

  it("no price on the list stands without its total with VAT (the owner's approved /policies: every price before and with VAT)", () => {
    const container = showAll(render(<Products />).container);
    const live = Array.from(container.querySelectorAll('[data-price-line="live"]'));
    expect(live.length).toBeGreaterThan(0);
    for (const line of live) expect(line.querySelector("[data-with-vat]")?.textContent, line.textContent ?? "").toMatch(/شامل الضريبة/);
    expect(container.querySelector('article[data-product="ZERO_DATA_ENTRY"] [data-with-vat]')?.textContent).toContain("113.85");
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
    expect(ids(container)).toEqual(["ZERO_DATA_ENTRY", "INSTANT_DASHBOARD", "PROFIT_LENS"]);
    await user.click(container.querySelector('[data-need="business"]') as HTMLElement);
    expect(ids(container)).toContain("PROFIT_LENS");
    expect(ids(container)).toContain("FEASIBILITY_STUDY");
    expect(ids(container)).not.toContain("TSL-DOCS");
    await user.click(container.querySelector('[data-need="engineering"]') as HTMLElement);
    expect(ids(container)).toContain("TSL-DOCS");
    expect(ids(container)).not.toContain("PROFIT_LENS");
    await user.click(container.querySelector('[data-need="careers"]') as HTMLElement);
    // what works on ready choices stands after what works on the visitor's own answers
    expect(ids(container)).toEqual(["CV_STUDIO", "LIFE_BUDGET", "WEDDING_PLANNER", "TRAVEL_PLANNER", "INTERVIEW_SIMULATOR", "ENGLISH_COACH"]);
  });

  it("the store as it is (owner, 2026-12-24 «علي بكل المنتجات اللذي رشحها تكون بالمتجر»): his thirty products and the collections agent under six sections, each with its honest state; nothing untested outside the list is named", () => {
    state.listAll = false;
    for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      const { container } = render(<Products />);
      expect(ids(container), language).toEqual(["ZERO_DATA_ENTRY", "INSTANT_DASHBOARD", "PROFIT_LENS"]);
      const lines = Array.from(container.querySelectorAll('[data-section="catalog"] [data-catalog-item]'));
      const listed = lines.map(line => line.getAttribute("data-catalog-item"));
      expect(listed, language).toHaveLength(31);
      expect(new Set(listed).size, language).toBe(31);
      expect([...listed].sort(), language).toEqual([...STORE_LISTED].sort());
      expect(Array.from(container.querySelectorAll("[data-catalog]")).map(group => [group.getAttribute("data-catalog"), group.querySelectorAll("li").length]), language)
        .toEqual([["automation", 4], ["business", 5], ["agents", 6], ["careers", 6], ["education", 6], ["engineering", 4]]);
      // every line opens the product's own page and says its state in words: nothing closed to the buyer's own data reads «ready»
      for (const line of lines) {
        const id = line.getAttribute("data-catalog-item")!;
        expect(line.getAttribute("href"), id).toMatch(/^\/products\/[a-z0-9-]+$/);
        expect(line.querySelector("[data-readiness]")?.textContent?.trim().length, id).toBeGreaterThan(0);
        // by the gate the product's page opens (pageGate): Zero Data Entry's page opens the e-invoice checker, held from sale, so it reads «open»
        if (!ownFileOpen(pageGate(id))) expect(["trial", "choices"], id).toContain(line.getAttribute("data-state"));
        if (SALE_HELD.includes(pageGate(id))) expect(line.getAttribute("data-state"), id).toBe("open"); // passed its check: never said to be unchecked
        expect(line.textContent, id).not.toMatch(/\d\s*(ر\.?\s?س|SAR|ريال)/); // no price on the list of what is not for sale yet
      }
      const state_ = (id: string) => container.querySelector(`[data-catalog-item="${id}"]`)?.getAttribute("data-state");
      expect([state_("SHIFT_PLANNER"), state_("SUPPORT_AGENT"), state_("TSL-MONEY"), state_("PMO"), state_("COLLECTIONS")], language).toEqual(["trial", "choices", "testing", "trial", "open"]); // COLLECTIONS: passed its check, open for its week, not sold yet; PMO: not covered by the quality check yet (2026-12-25)
      expect(container.querySelector('[data-section="coming-later"]'), language).toBeNull();
      for (const need of Array.from(container.querySelectorAll("[data-need]"))) expect(Number((need.querySelector("[data-count]")?.textContent ?? "").replace(/\D/g, "")), language).toBeGreaterThan(0);
      for (const hidden of ["CASHFLOW_SIMULATOR", "AUTOPILOT", "TSL-VALUATIONS"]) expect(container.querySelector(`[data-catalog-item="${hidden}"], article[data-product="${hidden}"]`), `${language} ${hidden}`).toBeNull();
      // the contact route for a custom tool, under the list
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
    // Money (not open to visitors yet) is on the owner's list, so it has its card: «under test», and its button asks TASLEEM instead of opening a sign-in
    const money = container.querySelector('article[data-product="TSL-MONEY"]') as HTMLElement;
    expect(money.querySelector('[data-readiness="testing"]')?.textContent).toBe("Under test");
    expect(money.querySelector('[data-price-line="tasleem"]')?.textContent).toContain("Not on sale yet");
    expect(money.querySelector('a[data-cta="open-tasleem"]')).toBeNull();
    expect(container.querySelector('article[data-product="TSL-DAILY"] [data-readiness="trial"]')).toBeTruthy();
    expect((container.querySelector('article[data-product="TSL-DAILY"] a[data-cta="details"]') as HTMLAnchorElement).getAttribute("href")).toBe("/products/tsl-daily");
    for (const link of Array.from(container.querySelectorAll("a[href]"))) expect(link.getAttribute("href")).not.toMatch(/token|key|secret|session/i);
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
    expect(container.querySelector('article[data-product="ZERO_DATA_ENTRY"] [data-cta="see-example"]')?.getAttribute("href")).toBe("/products/zero-data-entry");
    expect(container.querySelector('article[data-product="ZERO_DATA_ENTRY"] [data-cta="try-tool"]')).toBeNull();
    // the Investment Risk Simulator has an open try-out on made-up figures, so it leads there while its own screen is closed
    expect(container.querySelector('article[data-product="INVEST"] [data-cta="try-tool"]')?.textContent).toBe("جرّبه الآن على مثال جاهز");
    await user.click(container.querySelector('article[data-product="MENU_PROFIT"] [data-cta="try-tool"]') as HTMLElement);
    expect(state.navigate).not.toHaveBeenCalledWith(expect.stringMatching(/^\/try\//));
  });

  it("the window holds the three listed tools, opens on Zero Data Entry catching 1,380 against a stated 1,400, and sells nothing while they are closed", () => {
    const { container } = render(<Products />);
    const window_ = container.querySelector('[data-section="window"]') as HTMLElement;
    // one tab per listed tool, as radio buttons with no script, the first one chosen in the drawing and in the app alike
    expect(Array.from(window_.querySelectorAll("input[type=radio]")).map(input => [input.id, (input as HTMLInputElement).checked])).toEqual([["sw-zde", true], ["sw-dash", false], ["sw-lens", false]]);
    expect(Array.from(window_.querySelectorAll("label[for]")).map(label => label.getAttribute("for"))).toEqual(["sw-zde", "sw-dash", "sw-lens"]);
    // Zero Data Entry's tab offers the e-invoice month checker (coordinator, 2026-12-25): the try-out month's own result, a free try from its page, and
    // nothing of the reader's caught-invoice example, which promised reading PDFs
    expect(window_.querySelector('[data-pane="zde"] [data-found]')).toBeNull();
    expect(window_.querySelector('[data-pane="zde"] [data-scene="zero-data-entry-xml"]')).toBeTruthy();
    expect(window_.querySelector('[data-pane="zde"]')?.textContent).toContain("ارفع ملفات XML لفواتير الشهر");
    expect(window_.querySelector('[data-cta="window-try-zde"]')?.getAttribute("href")).toBe("/products/zero-data-entry");
    // NEGATIVE: no price in the window
    expect(window_.textContent).not.toMatch(/ريال شهرياً|مرة واحدة/);
    // Instant Dashboard 7.8 passed 278 files with no wrong total (coordinator, 2026-12-25): a free try on the visitor's own sales file, from its page
    expect(window_.querySelector('[data-cta="window-try-dash"]')?.getAttribute("href")).toBe("/products/instant-dashboard");
    expect(window_.querySelector('[data-cta="window-notify-dash"]')).toBeNull();
    // Profit Lens passed its 50 hidden cases (coordinator, 2026-12-25): a free try on the buyer's own figures, from its page, still with no price here
    expect(window_.querySelector('[data-cta="window-try-lens"]')?.getAttribute("href")).toBe("/products/profit-lens");
    // nothing that waits on the app: the window's links are plain links, its tabs plain labels
    expect(window_.querySelectorAll("button:not([data-scene] button)").length).toBe(0);
    expect(container.querySelector(".sl-mbar")?.hasAttribute("data-shown")).toBe(false);
    expect(container.querySelector("[data-clock]")).toBeNull();
    // the store has more than the window shows: one link to every product and section, and no count of products anywhere in the opening
    expect(window_.querySelector('[data-cta="window-all"]')?.getAttribute("href")).toBe("#store-needs");
    expect(container.querySelector("#store-needs")).toBeTruthy();
    expect(container.querySelector('[data-section="hero"]')?.textContent).not.toMatch(/(ثلاث|ثلاثة|\d+) (أدوات|منتجات|حلول)/);
  });

  it("the window draws the same in English, with no Arabic in it", () => {
    state.language = "en";
    const { container } = render(<Products />);
    const window_ = container.querySelector('[data-section="window"]') as HTMLElement;
    expect(window_.textContent).toContain("11,256.48");
    for (const buy of Array.from(window_.querySelectorAll(".sw-buy"))) expect(buy.textContent).not.toMatch(/[\u0600-\u06FF]/);
    // the hero's two lines, as approved, in the reader's language and never the Arabic ones
    const proof = Array.from(container.querySelectorAll(".sw-proof li"), li => li.textContent);
    expect(proof).toEqual(["Catches the error and says where", "Every figure points to its cell"]);
  });
});

// Owner 2026-12-23 («لم اعرف كيف اعود للقائمة»): the list keeps the buyer's place while he is on it, not when it unmounts, because by then the address and the
// scroll already belong to the offer page he opened (the first build kept /products/shop-stock as the way back, seen in the 390 px screenshots).
describe("the list keeps the place the buyer leaves it at", () => {
  it("keeps this page, the section and the scroll at the moment of the press", async () => {
    window.history.replaceState(null, "", "/products?need=business");
    const { container, unmount } = render(<Products />);
    Object.defineProperty(window, "scrollY", { value: 2400, configurable: true });
    window.dispatchEvent(new Event("scroll"));
    const link = container.querySelector('[data-section="offers"] a') as HTMLElement;
    fireEvent.pointerDown(link);
    window.history.replaceState(null, "", "/products/shop-stock");
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
    unmount();
    // and the page the press leads to, so that page knows the buyer came from the list
    expect(JSON.parse(sessionStorage.getItem("dashio.store.return")!)).toEqual({ path: "/products", need: "business", y: 2400, next: link.getAttribute("href")!.split("?")[0] });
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
