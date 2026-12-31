// @vitest-environment jsdom
import React from "react";
import { XML_TRY_LINE } from "@shared/storeCatalog";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductDetail from "./ProductDetail";
import { CHOSEN_PRODUCT_KEY } from "@shared/productCatalog";
import { ALL_SCENES } from "@/components/store/scenes/allScenes";
import { registerScenes } from "@/components/store/scenes/registry";
// these tests read the page at once, as the drawing at build time does: every scene is at hand (the browser loads them one at a time, registry.test.ts)
registerScenes(ALL_SCENES);

const state = vi.hoisted(() => ({ authenticated: false, language: "ar" as "ar" | "en" | "ur", code: "pmo", navigate: vi.fn(), startLogin: vi.fn(), access: undefined as undefined | { state: string } }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: state.authenticated, settled: true }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/const", () => ({ startLogin: state.startLogin }));
const leadMutation = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null as null | { message: string } }));
vi.mock("@/lib/trpc", () => ({ trpc: { productTrials: { access: { useQuery: (_input: unknown, options?: { enabled?: boolean }) => ({ data: options?.enabled === false ? undefined : state.access }) } }, storeCommerce: { lead: { useMutation: () => leadMutation }, paymentMode: { useQuery: () => ({ data: { mode: "test", bank: null } }) }, storefront: { useQuery: () => ({ data: { vatPercent: 15, items: [{ sku: "P6_SMALL", name: { ar: "جدول P6 صغير", en: "Small P6" }, unit: "service", amountHalalas: 111900, tools: [], vatHalalas: 16785, offer: null }] }, isLoading: false, isError: false }) } } } }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => ["/products/pmo", state.navigate], useParams: () => ({ code: state.code }) }));

afterEach(() => { cleanup(); sessionStorage.clear(); state.access = undefined; state.authenticated = false; state.language = "ar"; state.code = "pmo"; state.navigate.mockClear(); state.startLogin.mockClear(); document.title = ""; });

describe("product page (V4.0 §02)", () => {
  it("leads with the business result, then shows problem, solution, outputs, steps, modules, a labelled made-up sample, a price on quote and no amount of money", () => {
    const { container } = render(<ProductDetail />);
    // the business result is the page's heading, the product's name right under it
    expect(screen.getByRole("heading", { level: 1, name: "رؤية واحدة لتأخر ومخاطر كل مشاريعك" })).toBeTruthy();
    expect(container.querySelector("[data-name]")?.textContent).toContain("مكتب إدارة المشاريع");
    expect(screen.getByRole("heading", { name: "ما تحصل عليه" })).toBeTruthy();
    for (const name of ["المشكلة", "الحل", "كيف يعمل", "ما بداخله", "السعر"]) expect(screen.getByRole("heading", { name })).toBeTruthy();
    expect(screen.getAllByText("سجل المخاطر").length).toBeGreaterThan(0);
    expect(screen.getByRole("note").textContent).toContain("مثال توضيحي ببيانات مختلقة");
    expect(container.querySelector('[data-price="quote"]')?.textContent).toContain("بعرض سعر");
    expect(container.querySelector('[data-price="pending"]')).toBeNull();
    expect(container.textContent).not.toMatch(/\d\s*(ر\.?\s?س|SAR|ريال)/);
    expect(container.querySelector("video")).toBeNull(); // no video yet, so none is shown
    expect(document.title).toBe("مكتب إدارة المشاريع · DASHIO");
    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toContain("المحفظة");
  });

  it("starting a trial keeps the product for the sign-up form and sends a visitor to sign in", async () => {
    const user = userEvent.setup();
    render(<ProductDetail />);
    await user.click(screen.getAllByRole("button", { name: "ابدأ تجربة هذا المنتج" })[0]);
    expect(sessionStorage.getItem(CHOSEN_PRODUCT_KEY)).toBe("PMO");
    expect(state.startLogin).toHaveBeenCalledTimes(1);
  });

  it("links the other two products as the upgrade, and reads in English", () => {
    state.language = "en";
    state.code = "executive";
    const { container } = render(<ProductDetail />);
    expect(screen.getByRole("heading", { level: 1, name: "Senior management decisions from one board of exceptions" })).toBeTruthy();
    expect(container.querySelector("[data-name]")?.textContent).toContain("Executive");
    expect(Array.from(container.querySelectorAll('a[data-cta="upgrade"]')).map(link => link.getAttribute("href"))).toEqual(["/products/project", "/products/pmo"]);
    expect(screen.getByRole("note").textContent).toContain("Illustrative example with made-up data");
  });

  it("a TASLEEM product has its own page in the store and starts on TASLEEM's live trial page, never on a page TASLEEM has not published", () => {
    state.code = "tsl-itp";
    const { container } = render(<ProductDetail />);
    expect(container.querySelector('[data-brand="TASLEEM"]')).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "نسبة إنجاز يتفق عليها المقاول والاستشاري والمالك" })).toBeTruthy();
    expect(container.querySelector("[data-name]")?.textContent).toBe("خطة الفحص والأوزان");
    expect((container.querySelector('a[data-cta="open-tasleem"]') as HTMLAnchorElement).getAttribute("href")).toBe("https://app.tasleemsa.com/trial");
    expect((container.querySelector('a[data-cta="tasleem-pricing"]') as HTMLAnchorElement).getAttribute("href")).toBe("https://app.tasleemsa.com/pricing");
    expect(container.innerHTML).not.toContain("tasleemsa.com/products");
  });

  it("TASLEEM Money (not open to visitors yet) asks TASLEEM through its contact page and shows a real preview labelled as synthetic", () => {
    state.language = "en";
    state.code = "tsl-money";
    const { container } = render(<ProductDetail />);
    expect((container.querySelector('a[data-cta="ask-tasleem"]') as HTMLAnchorElement).getAttribute("href")).toBe("https://app.tasleemsa.com/en/contact");
    expect(container.querySelector('[data-preview="money-screens"] img')?.getAttribute("alt")).toContain("synthetic data");
    // its two approved prices, the same as on /for-companies, and one state everywhere on the page: under test, not on sale yet (site check, 2026-12-25)
    expect(container.querySelector("[data-money-price]")?.textContent).toBe("TASLEEM Money is under test and not on sale yet. Its price when it opens: SAR 99 a month per project, or SAR 45 per valuation, before VAT (113.85 or 51.75 with VAT). TASLEEM's plan prices are on its site.");
    expect(container.querySelector("[data-readiness]")?.textContent).toBe("Under test");
    expect(container.querySelector('[data-price-line="tasleem"]')?.textContent).toContain("Not on sale yet");
    expect(container.querySelector('[data-section="hero-facts"]')?.textContent).not.toContain("Part of a TASLEEM subscription");
  });
  it.each(["project", "executive", "tsl-valuations", "tsl-daily", "tsl-itp", "tsl-closeout"])("%s: a platform the quality check has not covered never reads «جاهز» beside a line that says otherwise", slug => {
    state.code = slug;
    const { container } = render(<ProductDetail />);
    expect(container.querySelector("[data-readiness]")?.textContent).toBe("تجريبي");
    const banner = container.querySelector('[data-section="testing"]')?.textContent ?? "";
    expect(banner).toContain("لم يكتمل فحص جودته بعد");
    expect(banner).not.toMatch(/لا تُعرض في المتجر|ولا تُباع/);
    // the list of what can be tried today stands after the page's own words: above them it filled two phone screens before the product's name
    const page = container.innerHTML;
    expect(page.indexOf('data-section="offer-hero"')).toBeLessThan(page.indexOf('data-section="elsewhere"'));
    expect(container.querySelector('[data-section="testing"] a')).toBeNull();
    expect(container.querySelectorAll('[data-section="elsewhere"] [data-cta="listed-tool"]').length).toBeGreaterThan(3);
    // a platform has no ready example to open (TASLEEM Money is not even on sale), so it is not named under «available now to try on a ready example»
    expect(container.querySelector('[data-section="elsewhere"]')?.textContent).not.toMatch(/TASLEEM|مكتب إدارة المشاريع/);
  });
  it("what is still being built says that, not that it is under test", () => {
    state.code = "follow-up-whatsapp";
    const { container } = render(<ProductDetail />);
    expect(container.querySelector('[data-section="testing"]')?.textContent).toContain("قيد البناء");
    expect(container.querySelector('[data-section="testing"]')?.textContent).not.toContain("قيد الاختبار");
  });
  it("the other TASLEEM products keep TASLEEM's own price page, with no Money price on them", () => {
    state.code = "tsl-daily";
    const { container } = render(<ProductDetail />);
    expect(container.querySelector('[data-price="tasleem"]')?.textContent).toContain("هذا الحل جزء من اشتراك منصة تسليم");
    expect(container.querySelector("[data-money-price]")).toBeNull();
  });

  it("a done-for-you service shows its approved price, never reads as closed, and is ordered from its own form with no account", async () => {
    const user = userEvent.setup();
    state.code = "p6-small";
    const { container } = render(<ProductDetail />);
    expect(container.querySelector('[data-price="P6_SMALL"]')?.textContent).toContain("1,119");
    expect(container.querySelector('[data-section="testing"]')).toBeNull();
    expect(container.textContent).not.toContain("قيد الاختبار");
    expect(container.querySelector('[data-payment="after-agreement"]')?.textContent).toContain("بتحويل بنكي بعد أن نتفق كتابةً");
    expect(container.querySelector('[data-cta="service-page"]')?.getAttribute("href")).toBe("/services/planning#p6-small");
    await user.click(container.querySelector('[data-cta="custom-service"]') as HTMLElement);
    expect(state.navigate).toHaveBeenCalledWith("/services/planning#order-p6-small");
    expect(state.startLogin).not.toHaveBeenCalled();
  });

  it("what is coming has a page but no trial or buy button", () => {
    state.code = "follow-up-whatsapp";
    const { container } = render(<ProductDetail />);
    expect(container.querySelector('[data-readiness="soon"]')).toBeTruthy();
    expect(container.querySelector('[data-cta="try-tool"], [data-cta="custom-service"], [data-cta="open-tasleem"], [data-cta="choose-product"]')).toBeNull();
    expect(container.querySelector("[data-limits]")?.textContent).toContain("محاكاة");
  });

  it("Zero Data Entry's page offers the e-invoice month checker (coordinator 2026-12-25): what it takes, what it doesn't check, where the files go, and no promise of reading PDFs or photos", () => {
    state.code = "zero-data-entry";
    const { container } = render(<ProductDetail />);
    expect(document.title).toBe("فحص فواتير الشهر الإلكترونية (XML) بقواعد هيئة الزكاة والضريبة والجمارك | داشيو");
    expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toContain("ارفع ملفات XML لفواتير الشهر");
    expect(container.querySelector('[data-section="audience"]')?.textContent).toContain("فواتير إلكترونية");
    // the free try line, near the start: what it takes, what it doesn't check, and that the check runs on the device with no account (2026-12-26)
    expect(container.textContent).toContain(XML_TRY_LINE.ar);
    const faq = container.querySelector('[data-section="faq"]') as HTMLElement;
    expect(faq.querySelectorAll("dt").length).toBe(3);
    expect(faq.textContent).toContain("هل يقرأ ملفات PDF أو صور الفواتير؟");
    expect(faq.textContent).toContain("يجري الفحص على جهازك، فلا تغادر ملفاتك جهازك ولا تُحفظ");
    expect(container.textContent).not.toMatch(/يطلب تسجيل الدخول|تُرسل الملفات إلى خادمنا وتُقرأ في الذاكرة ولا تُحفظ\. يطلب/);
    // the reader of PDF, Word and photos has not passed: the page promises none of it, and no week's trial clock
    expect(container.textContent).not.toMatch(/من PDF وWord|Word · PDF|يقرأ الفاتورة/);
    expect(container.querySelector('[data-scene="zero-data-entry-xml"]')).toBeTruthy();
    // the page claims nothing that is not built: no instant payment, no automatic activation
    expect(container.textContent).not.toMatch(/دفع فوري|تفعيل تلقائي/);
  });

  it("every page carries the template of 2026-12-23: a moving picture of its own work, three facts, today against tomorrow, who it is for, the questions and a closing band", () => {
    for (const [code, kind] of [["invest", "invest"], ["collections", "collections"], ["tsl-itp", "bars"], ["p6-small", "gantt"], ["pmo", "heat"], ["tsl-control", "ring"], ["tsl-daily", "week"], ["project", "tiles"], ["power-bi", "columns"], ["follow-up-whatsapp", "chat"]] as const) {
      state.code = code;
      const { container } = render(<ProductDetail />);
      expect(container.querySelector(`[data-section="offer-hero"] figure[data-stage="${kind}"], [data-section="offer-hero"] figure[data-scene="${kind}"]`), code).toBeTruthy();
      expect(container.querySelectorAll('[data-section="hero-facts"] li').length, code).toBeGreaterThanOrEqual(2);
      expect(container.querySelector(".pd-before")?.textContent, code).toContain("المشكلة");
      expect(container.querySelector(".pd-after")?.textContent, code).toContain("الحل");
      expect(container.querySelector('[data-section="audience"] .pd-who'), code).toBeTruthy();
      expect(container.querySelectorAll('[data-section="faq"] dt').length, code).toBeGreaterThan(0);
      expect(container.querySelector('[data-section="close"]'), code).toBeTruthy();
      cleanup();
    }
  });

  it("a closed tool tells a signed-in person whose try-out was running, or who paid, that reading is paused and their days stand still; Invest adds that saved studies are there", () => {
    state.authenticated = true;
    state.access = { state: "trial_active" };
    state.code = "invest";
    let view = render(<ProductDetail />);
    const invest = view.container.querySelector('[data-own-file="closed"]') as HTMLElement;
    expect(invest.getAttribute("data-own-file-paused")).toBe("days");
    expect(invest.querySelector(".sl-own-closed-title")?.textContent).toBe("أوقفنا قراءة الملفات مؤقتاً حتى نتأكد من دقة الأداة.");
    expect(invest.textContent).toContain("أيامك متوقفة ولا تنقص.");
    // one frame on a phone: the try-out panel is the frame; the closed panel and the form inside it draw none (coordinator, 2026-12-24)
    expect(invest.classList.contains("sl-panel")).toBe(false);
    expect(invest.querySelector("[data-lead-form]")?.hasAttribute("data-bare")).toBe(true);
    // a closed tool's form promises to tell them when it opens, not to set the product up
    expect(invest.textContent).toContain("ونخبرك بالبريد حين تُفتح الأداة.");
    expect(invest.textContent).not.toContain("لنفعّل لك المنتج");
    // one example number, kept on one line and left to right
    expect(invest.textContent).toContain("مثل \u2066+966\u00a05x\u00a0xxx\u00a0xxxx\u2069");
    expect(invest.textContent).not.toContain("+44");
    expect(invest.textContent).toContain("دراساتك المحفوظة ما زالت هنا.");
    expect(invest.querySelector("[data-lead-form]")).toBeTruthy();
    view.unmount();
    state.access = { state: "paid" };
    state.code = "zero-data-entry";
    state.language = "en";
    view = render(<ProductDetail />);
    // Zero Data Entry's page offers the e-invoice month checker, which is open (gate ZDE_XML): no closed panel there
    expect(view.container.querySelector('[data-own-file="closed"]')).toBeNull();
    view.unmount();
  });

  it("NEGATIVE: a visitor, and a signed-in person whose try-out already ended, read the plain closed line with no promise about days", () => {
    state.code = "invest";
    let view = render(<ProductDetail />);
    expect(view.container.querySelector('[data-own-file="closed"]')?.getAttribute("data-own-file-paused")).toBeNull();
    expect(view.container.textContent).not.toContain("أيامك متوقفة");
    view.unmount();
    state.authenticated = true;
    state.access = { state: "trial_expired" };
    view = render(<ProductDetail />);
    expect(view.container.textContent).toContain("نراجع دقة الأداة على ملفات أكثر");
    expect(view.container.textContent).not.toContain("أيامك متوقفة");
    view.unmount();
  });

  it("a tool closed to the buyer's own data shows no trial clock, says so with the form to leave a number, and says how payment works today, without claiming online payment", () => {
    state.code = "invest";
    const { container } = render(<ProductDetail />);
    // owner, 2026-12-23 (OWN_FILE_CLOSED): no clock and no trial on the buyer's file while the tool is closed; the line and the contact form instead
    expect(container.querySelector('[data-section="trial"] [data-clock]')).toBeNull();
    expect(container.querySelector('[data-section="trial"] [data-own-file="closed"] [data-lead-form="INVEST"]')).toBeTruthy();
    expect(container.querySelector('[data-section="trial"]')?.textContent).toContain("نراجع دقة الأداة على ملفات أكثر");
    // the one way in is its open try-out on made-up figures (the owner's list, 2026-12-24), never a trial on the buyer's own study
    expect(container.querySelector('[data-cta="try-tool"]')?.textContent).toBe("جرّبه الآن على مثال جاهز");
    expect(container.querySelector('[data-cta="subscribe"]')).toBeNull();
    // and it is not sold: no «Payment and activation» panel, no pay or subscription-request button (the server refuses too: PROJECT_OS_OWN_FILE_CLOSED)
    expect(container.querySelector('section[aria-label="الدفع والتفعيل"], [data-payment], [data-cta="request-subscription"]')).toBeNull();
    expect(screen.queryByRole("button", { name: /ادفع|دفع تجريبي|Pay/ })).toBeNull();
    const faq = container.querySelector('[data-section="faq"]') as HTMLElement;
    expect(faq.textContent).toContain("هل أستطيع تجربة الأداة على ملفي الآن؟");
    expect(faq.textContent).not.toMatch(/دفع فوري|تفعيل تلقائي/);
    expect(faq.textContent).not.toMatch(/تحويل|بنك|بيانات الحساب|IBAN|آيبان/);
    // live check 2026-12-24: a closed tool is not sold, so it has no payment panel (#979) and no «how do I pay today?» question either (after #979 that
    // question showed with an empty answer on closed tools); nothing on the page promises a payment method or an activation
    expect(container.querySelector("#buy")).toBeNull();
    expect(faq.textContent).not.toContain("كيف أدفع اليوم؟");
    expect(Array.from(faq.querySelectorAll("dd")).every(answer => (answer.textContent ?? "").trim().length > 0)).toBe(true);
    expect(container.textContent).not.toMatch(/لنرسل طريقة الدفع|نفعّل لك المنتج|ونرتّب اشتراكك/);
    expect(container.querySelectorAll("[data-lead-form]")).toHaveLength(1);
  });

  it("what is coming closes on the store, not on a trial or buy button", () => {
    state.code = "follow-up-whatsapp";
    const { container } = render(<ProductDetail />);
    expect(container.querySelector('[data-section="close"] [data-cta="back-to-store"]')).toBeTruthy();
    expect(container.querySelector(".sl-mbar")).toBeNull();
  });

  it("an unknown product says so instead of rendering an empty page", () => {
    state.code = "nothing";
    render(<ProductDetail />);
    expect(screen.getByRole("alert").textContent).toBe("هذا المنتج غير موجود.");
  });
  it("the Collections Agent says before its button that the week takes a sign-in and a mobile number", () => {
    for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      state.code = "collections";
      const { container } = render(<ProductDetail />);
      const line = container.querySelector("[data-needs-account]")!;
      expect(line.textContent, language).toMatch({ ar: /بتسجيل الدخول ورقم جوالك/, en: /takes a sign-in and your mobile number/, ur: /سائن ان اور موبائل نمبر/ }[language]);
      expect(line.nextElementSibling?.querySelector('[data-cta="try-tool"]'), language).toBeTruthy();
      cleanup();
    }
  });
  it("a ready solution that opens in the browser opens on its example: no 30-minute clock, no trial on the buyer's file while it is closed, and the form to leave a number", () => {
    for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      state.code = "report-factory"; // still closed (Menu Profit's dish part opened on 2026-12-25: the test below; Shop Stock opened on 2026-12-27)
      const { container } = render(<ProductDetail />);
      const text = container.textContent ?? "";
      expect(text, language).not.toMatch(/30 دقيقة|30 minutes|30-minute|30 منٹ/);
      expect(container.querySelector('[data-section="trial"]')?.textContent, language).toMatch(language === "ar" ? /نراجع دقة الأداة/ : language === "en" ? /checking the tool's accuracy/ : /درستگی مزید فائلوں/);
      expect(container.querySelector('[data-section="trial"] [data-lead-form="REPORT_FACTORY"]'), language).toBeTruthy();
      expect(container.querySelector('[data-section="hero-facts"]')?.textContent, language).not.toMatch(/على ملفك 30|30 دقيقة على/);
      expect(container.querySelector('[data-cta="try-tool"]')?.textContent, language).toBe({ ar: "جرّبه الآن على مثال جاهز", en: "Try it now on a ready example", ur: "ابھی تیار مثال پر آزمائیں" }[language]);
      cleanup();
    }
  });
  // quality passed Menu Profit and the coordinator opened its sale (2026-12-31): paid once by bank transfer, the free try on the owner's own figures beside it
  it("Menu Profit is tried free on the owner's own figures and sold once by transfer: how to get the full version in three steps, one form, no word of a subscription", () => {
    for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      state.code = "menu-profit";
      const { container } = render(<ProductDetail />);
      expect(container.querySelector('[data-section="trial"] [data-own-file="closed"]'), language).toBeNull();
      expect(container.querySelector('[data-own-file="held"], [data-cta="sale-held-lead"], [data-cta="subscribe"], [data-cta="request-subscription"]'), language).toBeNull();
      expect(container.querySelector('#buy [data-lead-form="MENU_PROFIT"]'), language).toBeTruthy();
      expect(container.querySelectorAll('#buy [data-payment="transfer-once"] li'), language).toHaveLength(3);
      expect(container.querySelector('#buy [data-no-refund]'), language).toBeTruthy();
      expect(container.querySelector('[data-cta="buy-once"]')?.getAttribute("href"), language).toBe("#buy");
      expect(container.querySelector('[data-section="after-pay"]')?.getAttribute("data-after-kind"), language).toBe("once");
      // no bank account and nothing said to open by itself
      expect(container.textContent, language).not.toMatch(/SA\d{2}|IBAN|آيبان|تفعيل تلقائي|automatic activation/i);
      expect(container.querySelectorAll("[data-lead-form]"), language).toHaveLength(1);
      // live check 2026-12-25 on Profit Lens: a held tool's FAQ said «we arrange your subscription with you»; while sale is held it says there is nothing to pay
      expect(container.textContent, language).not.toMatch(/ونرتّب اشتراكك|we arrange your subscription|سبسکرپشن طے کر دیں/);
      // live check 2026-12-25: the button and the facts said «on a ready example» beside «try it now on your own figures», and the form «when the tool opens»
      expect(container.querySelector('[data-readiness]')?.getAttribute("data-readiness"), language).toBe("ready");
      expect(container.querySelector('[data-cta="try-tool"]')?.textContent, language).toBe({ ar: "جرّبه الآن على أرقامك", en: "Try it now on your own figures", ur: "ابھی اپنے اعداد پر آزمائیں" }[language]);
      expect(container.querySelector('[data-section="hero-facts"]')?.textContent, language).toContain({ ar: "تدفعها مرة واحدة", en: "paid once", ur: "ایک بار" }[language]);
      expect(container.textContent, language).not.toMatch(/لم يُفتح بعد|has not opened yet|ابھی شروع نہیں|حين تُفتح الأداة|when the tool opens|السعر عند الفتح/i);
      // live check 2026-12-25, 22:00: the price is paid once, so the page never speaks of a subscription
      expect(container.textContent, language).not.toMatch(/الاشتراك|subscription|سبسکرپشن/i);
      cleanup();
    }
  });
  // coordinator, 2026-12-25: Life Budget 25c opens for a free try with its Excel file; no price, no sale
  it("Life Budget is tried free with its file, says by the title what it covers, and speaks of no price that is not there", () => {
    for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      state.code = "life-budget";
      const { container } = render(<ProductDetail />);
      expect(container.querySelector("h1 + [data-covers]")?.textContent, language).toContain({ ar: "اثنا عشر شهراً بالريال", en: "Twelve months in riyals", ur: "بارہ مہینے ریال میں" }[language]);
      expect(container.querySelector('[data-cta="try-tool"]')?.textContent, language).toBe({ ar: "جرّبه الآن مجاناً", en: "Try it now, free", ur: "ابھی مفت آزمائیں" }[language]);
      expect(container.querySelector('[data-own-file="held"] [data-lead-form="LIFE_BUDGET"]'), language).toBeTruthy();
      expect(container.querySelector("[data-readiness]")?.getAttribute("data-readiness"), language).toBe("open");
      expect(container.querySelector('[data-cta="subscribe"], #buy, [data-payment], [data-cta="have-code"]'), language).toBeNull();
      expect(container.textContent, language).not.toMatch(/السعر المعروض|the price shown|دکھائی گئی قیمت|حين تُفتح الأداة|when the tool opens/i);
      cleanup();
    }
  });
  // coordinator, 2026-12-25: Life Budget 25c opens for a free try with its Excel file; no price, no sale
  it("Life Budget is tried free with its file, says by the title what it covers, and speaks of no price that is not there", () => {
    for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      state.code = "life-budget";
      const { container } = render(<ProductDetail />);
      expect(container.querySelector("h1 + [data-covers]")?.textContent, language).toContain({ ar: "اثنا عشر شهراً بالريال", en: "Twelve months in riyals", ur: "بارہ مہینے ریال میں" }[language]);
      expect(container.querySelector('[data-cta="try-tool"]')?.textContent, language).toBe({ ar: "جرّبه الآن مجاناً", en: "Try it now, free", ur: "ابھی مفت آزمائیں" }[language]);
      expect(container.querySelector('[data-own-file="held"] [data-lead-form="LIFE_BUDGET"]'), language).toBeTruthy();
      expect(container.querySelector("[data-readiness]")?.getAttribute("data-readiness"), language).toBe("open");
      expect(container.querySelector('[data-cta="subscribe"], #buy, [data-payment], [data-cta="have-code"]'), language).toBeNull();
      expect(container.textContent, language).not.toMatch(/السعر المعروض|the price shown|دکھائی گئی قیمت|حين تُفتح الأداة|when the tool opens/i);
      cleanup();
    }
  });
  it("the Booking Agent and the Shift Planner are tried free, say what they cover, and show no price and no way to pay", () => {
    for (const [slug, id, covers] of [["booking-agent", "BOOKING_AGENT", { ar: "دفتر مواعيد لمحل واحد", en: "A diary for one place", ur: "ایک جگہ کے لیے" }], ["shift-planner", "SHIFT_PLANNER", { ar: "أسبوع واحد في كل مرة", en: "One week at a time", ur: "ایک وقت میں ایک ہفتہ" }]] as const) for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      state.code = slug;
      const { container } = render(<ProductDetail />);
      expect(container.querySelector("h1 + [data-covers]")?.textContent, `${slug} ${language}`).toContain(covers[language]);
      expect(container.querySelector('[data-cta="try-tool"]')?.textContent, `${slug} ${language}`).toBe({ ar: "جرّبه الآن مجاناً", en: "Try it now, free", ur: "ابھی مفت آزمائیں" }[language]);
      expect(container.querySelector(`[data-own-file="held"] [data-lead-form="${id}"]`), `${slug} ${language}`).toBeTruthy();
      expect(container.querySelector('[data-cta="subscribe"], #buy, [data-payment], [data-cta="have-code"]'), `${slug} ${language}`).toBeNull();
      cleanup();
    }
  });
  // coordinator, 2026-12-25: Exam Builder 25a opens for a free try with its files; no price, no sale, and its cover said by the title
  it("Exam Builder is tried free with its files, says by the title what it covers, and speaks of no price that is not there", () => {
    for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      state.code = "exam-builder";
      const { container } = render(<ProductDetail />);
      expect(container.querySelector("h1")?.textContent, language).toMatch({ ar: /رياضيات للصف السادس/, en: /sixth-grade maths/i, ur: /چھٹی جماعت/ }[language]);
      expect(container.querySelector("h1 + [data-covers]")?.textContent, language).toContain({ ar: "دروس الكتاب الـ66 في فصوله العشرة", en: "66 lessons in ten chapters", ur: "دس ابواب میں کتاب کے 66 اسباق" }[language]);
      expect(container.querySelector('[data-cta="try-tool"]')?.textContent, language).toBe({ ar: "جرّبه الآن مجاناً", en: "Try it now, free", ur: "ابھی مفت آزمائیں" }[language]);
      expect(container.querySelector('[data-own-file="held"] [data-lead-form="EXAM_BUILDER"]'), language).toBeTruthy();
      expect(container.querySelector('[data-readiness]')?.getAttribute("data-readiness"), language).toBe("open");
      expect(container.querySelector('[data-cta="subscribe"], #buy, [data-payment], [data-cta="have-code"]'), language).toBeNull();
      expect(container.textContent, language).not.toMatch(/السعر المعروض|the price shown|دکھائی گئی قیمت|على أرقامك|your own figures|اپنے اعداد پر|حين تُفتح الأداة|when the tool opens/i);
      cleanup();
    }
  });
});

// Live, 2026-12-26 (strained phone): «جرّب» was a <button>, so pressed on the page drawn at build time, before the app took over at ~3.4 s, it did
// nothing. A press that only opens another address is now a real link, so the browser follows it before any script has loaded.
describe("a try press that only opens another address is a real link", () => {
  it("Zero Data Entry's «جرّب» is a link to the e-invoice checker, and once the app runs it keeps the choice and moves inside the app", () => {
    state.code = "zero-data-entry";
    const { container } = render(<ProductDetail />);
    const press = container.querySelector('[data-cta="try-tool"]') as HTMLAnchorElement;
    expect(press.tagName).toBe("A");
    expect(press.getAttribute("href")).toBe("/zero-data-entry/xml");
    fireEvent.click(press);
    expect(state.navigate).toHaveBeenCalledWith("/zero-data-entry/xml");
    expect(sessionStorage.getItem(CHOSEN_PRODUCT_KEY)).toBe("ZERO_DATA_ENTRY");
  });
  it("NEGATIVE: a press with a modifier key keeps the browser's own behaviour (a new tab), and a press that signs in stays a button", () => {
    state.code = "zero-data-entry";
    const { container } = render(<ProductDetail />);
    fireEvent.click(container.querySelector('[data-cta="try-tool"]') as HTMLElement, { ctrlKey: true });
    expect(state.navigate).not.toHaveBeenCalled();
    cleanup();
    state.code = "pmo";
    const view = render(<ProductDetail />);
    expect(view.container.querySelector('[data-cta="product-trial"]')?.tagName).toBe("BUTTON");
  });
});
