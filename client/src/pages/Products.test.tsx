// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { existsSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import Products from "./Products";
import { SALE_HELD, STORE_LISTED, ownFileOpen, pageGate } from "@shared/storeCatalog";
import { STORE_SERVICES, AI_SERVICES, OFFER_SERVICES, UNDER_CHECK } from "@shared/storeServices";
import { FLAT_OPEN } from "@shared/flatOpen";
import { frontItems } from "@/components/store/StoreFront";

const state = vi.hoisted(() => ({ pricesPending: false, authenticated: false, language: "ar" as "ar" | "en" | "ur", startLogin: vi.fn() }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: state.authenticated, settled: true }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar", setLanguage: vi.fn() }) }));
vi.mock("@/contexts/accountLanguage", () => ({ useAccountLanguage: () => ({ signedIn: false, save: vi.fn() }) }));
vi.mock("@/const", () => ({ startLogin: state.startLogin }));
const leadMutation = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null as null | { message: string } }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { lead: { useMutation: () => leadMutation }, storefront: { useQuery: () => state.pricesPending ? { data: undefined, isPending: true, isLoading: true, isError: false } : { data: { vatPercent: 15, items: [
  { sku: "INSTANT_DASHBOARD", name: { ar: "الداشبورد الفوري", en: "Instant Dashboard" }, unit: "month", amountHalalas: 7900, tools: ["INSTANT_DASHBOARD"], vatHalalas: 1185, offer: null },
  { sku: "PROFIT_LENS", name: { ar: "عدسة الربح", en: "Profit Lens" }, unit: "month", amountHalalas: 3900, tools: ["PROFIT_LENS"], vatHalalas: 585, offer: null },
] }, isLoading: false, isError: false } } } } }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => ["/", vi.fn()] }));

afterEach(() => { cleanup(); state.pricesPending = false; state.authenticated = false; state.language = "ar"; sessionStorage.clear(); window.history.replaceState(null, "", "/"); });

const search = (container: HTMLElement, words: string) => { fireEvent.change(container.querySelector("#sf-q") as HTMLInputElement, { target: { value: words } }); return container.querySelector(".sf-results") as HTMLElement; };
const found = (results: HTMLElement) => Array.from(results.querySelectorAll("[data-item]")).map(item => item.getAttribute("data-item"));

// Owner's review 2026-12-25 («خطة رفع متجر DASHIO إلى 10/10»), approved 2026-12-26: the front is for shopping, the product's page for trying
describe("the store's front", () => {
  it("opens on what we sell to a shop and to one person, the lead offers with their totals, a shop's first and the CV last, then the search and the two ways in", () => {
    const { container } = render(<Products />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector("h1")?.textContent).toBe("موقع وإعلان ومنيو لمحلك، وردود بأسعارك");
    expect(container.querySelector(".sf-lead")?.textContent).toContain("السعر مكتوب ويشمل الضريبة");
    expect(container.querySelector('label[for="sf-q"]')?.textContent).toBe("ماذا تريد أن تنجز اليوم؟");
    expect(container.querySelector('[data-cta="hero-discover"]')?.getAttribute("href")).toBe("#needs");
    expect(container.querySelector('[data-cta="hero-order"]')?.getAttribute("href")).toBe("#now");
    const plain = (text?: string | null) => (text ?? "").replace(/[\u2066-\u2069]/g, ""), leads = Array.from(container.querySelectorAll(".sf-lead-card"));
    expect(leads.map(card => card.getAttribute("href"))).toEqual(["/services/shop-website", "/services/ai-agent", "/services/video-ad", "/services/menu", "/services/cv"]);
    // each total is today's own, with the VAT in it: the ad at its launch price and the price after it (shared/launchOffers.ts)
    expect(leads.map(card => plain(card.querySelector("strong")?.textContent).replace(/\D/g, ""))).toEqual(["399", "199", "79", "99", "49"]);
    expect(plain(leads[0].textContent)).toMatch(/لأول 10 .*ثم 599/); expect(plain(leads[1].textContent)).toMatch(/لأول 10 .*ثم 349/); expect(plain(leads[2].textContent)).toMatch(/لأول 10 .*فيديو واحد لكل محل، ثم 99/); for (const fixed of [leads[3], leads[4]]) expect(plain(fixed.textContent)).not.toMatch(/ثم|لأول/); for (const card of leads) expect(card.textContent).toContain("شامل الضريبة");
    for (const image of leads.map(card => card.querySelector("img")!)) { expect(existsSync(`client/public${image.getAttribute("src")}`)).toBe(true); expect(image.getAttribute("alt")).toContain("بيانات مختلقة"); expect(image.getAttribute("loading")).toBeNull(); }
    // the first screen's picture is its largest paint on a phone: asked for first (storePages.mjs preloads it), never lazily
    expect(leads[0].querySelector("img")?.getAttribute("fetchpriority")).toBe("high");
    // the offers stand before the free CV and the search; the store's order mailbox is in the footer
    expect(Array.from(container.querySelectorAll(".sf-leads, .sf-free, #sf-q")).map(part => part.className || part.id)).toEqual(["sf-leads", "sf-free", "sf-free", "sf-q"]);
    expect(container.querySelector('footer [data-cta="foot-mail"]')?.getAttribute("href")).toBe("mailto:orders@mail.tasleemsa.com");
    // no live demo on the front: those are on each product's page
    expect(container.querySelector("[data-scene], [data-section=window]")).toBeNull();
  });

  it("«موظفك الرقمي»: the team of three leads it, a face, a name and one job each at today's price, with the launch prices' terms, then four things already sold to a business, each at its own total, the daily task last and said not to have run inside a real Google account", () => {
    const { container } = render(<Products />), plain = (text?: string | null) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
    const rows = Array.from(container.querySelectorAll("[data-staff]"));
    expect(rows.map(row => row.getAttribute("data-staff"))).toEqual(["documents", "sales-answer", "branch-closing", "automation"]);
    const team = Array.from(container.querySelectorAll("[data-member]"));
    expect(team.map(member => [member.getAttribute("data-member"), /\d+/.exec(plain(member.querySelector("strong")?.textContent))?.[0], member.getAttribute("href"), member.querySelectorAll("img[data-face]").length])).toEqual([["replies", "199", "/services/digital-team", 1], ["invoices", "49", "/services/digital-team", 1], ["menu", "99", "/services/digital-team", 1]]);
    expect(plain(container.querySelector("[data-team-terms]")?.textContent)).toMatch(/شامل الضريبة.*ردّاد: .*لأول 10 .*ثم 349.*جدول: .*لأول 50 .*ثم 99/);
    expect(rows.map(row => /[\d,]+(\.\d+)?/.exec(plain(row.querySelector("strong")?.textContent))?.[0])).toEqual(["228.85", "199", "1,286.85", "481.85"]);
    for (const row of rows) expect(row.textContent).toContain("شامل الضريبة");
    expect(rows[3].textContent).toContain("لم تعمل بعد داخل حساب Google حقيقي");
    expect(container.querySelector('[data-section="hero"]')!.compareDocumentPosition(container.querySelector('[data-section="digital-worker"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("understands the problem, not only the name, in Arabic, English and Urdu, with nothing asked of a server", () => {
    const { container } = render(<Products />);
    expect(found(search(container, "فواتير"))).toEqual(expect.arrayContaining(["ZERO_DATA_ENTRY", "DOCS_TO_EXCEL_100", "DOCS_TO_EXCEL"]));
    expect(found(search(container, "راتب"))).toEqual(["LIFE_BUDGET"]);
    expect(found(search(container, "ملف PDF"))).toContain("DOCS_TO_EXCEL_100");
    expect(found(search(container, "مطعم")).sort()).toEqual(["MENU_DESIGN", "MENU_PROFIT", "SHOP_SITE"]);
    expect(found(search(container, "تطبيق معطل"))[0]).toBe("AI_APP_REPAIR");
    expect(found(search(container, "invoices"))).toContain("ZERO_DATA_ENTRY");
    expect(found(search(container, "تنخواہ"))).toEqual(["LIFE_BUDGET"]);
    // nothing found leads to «اطلب أداتك», never to an empty page
    const none = search(container, "زززز");
    expect(none.getAttribute("data-results")).toBe("0");
    expect(none.querySelector('[data-cta="search-none"]')?.getAttribute("href")).toBe("#store-custom");
  });

  // owner, 2026-12-23 (row 16 of his asks): «اطلب أداتك» stays on the front, drawn only once opened, and its requests go where they always went
  it("«اطلب أداتك» opens from a search that found nothing with the visitor's words written in, and sends as CUSTOM_TOOL", () => {
    const { container } = render(<Products />);
    const custom = container.querySelector('[data-section="custom-tool"]') as HTMLElement;
    expect(custom.id).toBe("store-custom");
    expect(custom.querySelector('[data-lead-form="CUSTOM_TOOL"]')).toBeNull();
    fireEvent.click(search(container, "ززز ققق").querySelector('[data-cta="search-none"]') as HTMLElement);
    const form = custom.querySelector('[data-lead-form="CUSTOM_TOOL"]') as HTMLElement;
    expect(form.querySelector("textarea")?.value).toBe("ززز ققق");
    const [name, email] = Array.from(form.querySelectorAll("input:not([name=website])")) as HTMLInputElement[];
    fireEvent.change(name, { target: { value: "أحمد" } });
    fireEvent.change(email, { target: { value: "ahmad@example.com" } });
    fireEvent.submit(form.querySelector("form") as HTMLFormElement);
    expect(leadMutation.mutate).toHaveBeenCalledWith(expect.objectContaining({ product: "CUSTOM_TOOL", message: "ززز ققق", name: "أحمد", email: "ahmad@example.com" }));
  });

  it("the old link to /products#store-custom opens the form", () => {
    window.history.replaceState(null, "", "/products#store-custom");
    const { container } = render(<Products />);
    expect(container.querySelector('#store-custom [data-lead-form="CUSTOM_TOOL"]')).toBeTruthy();
  });

  it("shows the nine sections with what is open now, never an empty section, and a way narrows them", () => {
    const { container } = render(<Products />);
    const tiles = () => Array.from(container.querySelectorAll(".sf-tile")).map(tile => tile.getAttribute("data-category"));
    expect(tiles()).toEqual(["ai", "commerce", "files", "code", "learning", "design", "engineering", "invest", "life"]);
    for (const count of Array.from(container.querySelectorAll(".sf-count"))) {
      expect(count.textContent).toMatch(/مفتوح|على مثال/);
      expect(Number(count.getAttribute("data-all"))).toBeGreaterThan(0);
    }
    // the way «ننجزها لك» holds only services: a section with none of them is not shown
    fireEvent.click(container.querySelector('.sf-ways button[data-path="done"]') as HTMLElement);
    expect(tiles()).not.toContain("life");
    expect(tiles()).toContain("files");
    fireEvent.click(container.querySelector('.sf-tile[data-category="files"]') as HTMLElement);
    const open = container.querySelector('[data-open="files"]') as HTMLElement;
    for (const item of Array.from(open.querySelectorAll("[data-item]"))) expect(item.getAttribute("data-path")).toBe("done");
  });

  // owner 2026-12-26 («عند الدخول الى اي قسم لا يوجد زر العودة للخلف او الصفحة الرئيسية»)
  it("an opened section carries «رجوع» and «الرئيسية» in its sticky head, is a step in the address, and «رجوع» closes it", () => {
    const { container } = render(<Products />);
    fireEvent.click(container.querySelector('.sf-tile[data-category="files"]') as HTMLElement);
    expect(window.location.search).toBe("?section=files");
    const head = container.querySelector('[data-open="files"] .sf-open-head[data-way-bar]') as HTMLElement;
    const back = head.querySelector('a[data-way="back"]') as HTMLAnchorElement;
    const home = head.querySelector('a[data-way="home"]') as HTMLAnchorElement;
    expect(back.textContent).toBe("رجوع");
    expect(back.getAttribute("href")).toBe("/products");
    expect(home.textContent).toBe("الرئيسية");
    expect(home.getAttribute("href")).toBe("/");
    fireEvent.click(home);
    expect(container.querySelector("[data-open]")).toBeNull();
    expect(window.location.search).toBe("");
    fireEvent.click(container.querySelector('.sf-tile[data-category="files"]') as HTMLElement);
    fireEvent.click(container.querySelector('[data-open="files"] a[data-way="back"]') as HTMLElement);
    expect(container.querySelector("[data-open]")).toBeNull();
  });

  it("a link to one of the old six sections opens the nearest of the nine", () => {
    window.history.replaceState(null, "", "/products?need=business");
    const { container } = render(<Products />);
    expect(container.querySelector("[data-open]")?.getAttribute("data-open")).toBe("commerce");
  });

  it("lists only tools that passed their check as open to try, each button saying what really happens", () => {
    const { container } = render(<Products />);
    const tools = container.querySelector('.sf-now-part[data-path="self"]') as HTMLElement;
    const ids = Array.from(tools.querySelectorAll("[data-item]")).map(item => item.getAttribute("data-item"));
    expect(ids).toContain("SHOP_STOCK"); // passed its 50 hidden files (2026-12-27e)
    expect(ids).not.toContain("REPORT_FACTORY"); // still closed
    for (const badge of Array.from(tools.querySelectorAll(".sf-state"))) expect(badge.getAttribute("data-state")).toMatch(/^(open|ready)$/);
    // a tool that takes figures says so; one that needs an account says so
    expect(tools.querySelector('[data-item="PROFIT_LENS"] [data-cta]')?.textContent).toBe("جرّب على أرقامك");
    if (ids.includes("COLLECTIONS")) expect(tools.querySelector('[data-item="COLLECTIONS"] [data-cta]')?.textContent).toBe("سجّل وجرّب");
  });

  it("tells each tool's state as its page does, says when a price is a month, and reads English where a line has no Urdu", () => {
    const { container, unmount } = render(<Products />);
    const cards = Array.from(container.querySelectorAll<HTMLElement>("#now .sf-card[data-item]")).filter(card => card.querySelector(".sf-state"));
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      const id = card.getAttribute("data-item")!, tag = card.querySelector(".sf-state")!.getAttribute("data-state");
      // by the gate the product's page opens (pageGate, #1024): Zero Data Entry's page opens the e-invoice checker, held from sale, so it reads «open»
      if (SALE_HELD.includes(pageGate(id))) expect(tag, id).toBe("open");
      if (!ownFileOpen(pageGate(id))) expect(["trial", "choices"], id).toContain(tag);
    }
    const zde = container.querySelector<HTMLElement>('#now .sf-card[data-item="ZERO_DATA_ENTRY"]')!;
    expect(zde.querySelector(".sf-state")?.getAttribute("data-state")).toBe("open");
    expect(zde.querySelector(".sf-state")?.textContent).toBe("مفتوح للتجربة");
    // a monthly price says so, as the product's page does (live check, 2026-12-26: 113.85 read as if paid once)
    expect(container.querySelector('#now .sf-card[data-item="PROFIT_LENS"] .sf-price [data-unit="month"]')?.textContent).toContain("شهرياً");
    unmount();
    state.language = "ur";
    const urdu = render(<Products />).container;
    const line = urdu.querySelector('#now .sf-card[data-item="ZERO_DATA_ENTRY"] .sf-item-line')?.textContent ?? "";
    // the store's Urdu for the line (storeMarketingUr.ts), as say() gives it on every other store page: never the Arabic line, never English beside Urdu
    expect(line).toBe("ادائیگی سے پہلے اپنے سپلائرز کی ای انوائسز جانچیں");
    for (const one of Array.from(urdu.querySelectorAll<HTMLElement>("#now .sf-card .sf-item-line"))) expect(one.textContent, one.closest("[data-item]")?.getAttribute("data-item") ?? "").not.toMatch(/^[A-Za-z]/);
    expect(urdu.querySelector('#now .sf-card[data-item="PROFIT_LENS"] [data-unit="month"]')?.textContent).toContain("ماہانہ");
  });

  it("every price leads with its total with VAT and keeps the price before VAT under it, and every service card shows its real sample and time", () => {
    const { container } = render(<Products />);
    for (const price of Array.from(container.querySelectorAll(".sf-price"))) {
      expect(price.querySelector("b")?.textContent).toContain("شامل الضريبة");
      expect(price.querySelector("small:last-child")?.textContent).toContain("قبل الضريبة");
    }
    const services = container.querySelector('.sf-now-part[data-path="done"]') as HTMLElement;
    for (const card of Array.from(services.querySelectorAll(".sf-card"))) {
      expect(card.querySelector("img")?.getAttribute("loading")).toBe("lazy");
      expect(card.querySelector(".sf-days")?.textContent).toMatch(/عمل|24 ساعة/);
    }
    // the video ad's price is the total itself: 99 with VAT, never VAT added on it
    expect(services.querySelector('[data-item="AI_ADS"] .sf-price b')?.textContent).toMatch(/79\D*ريال/);
    expect(services.querySelector('[data-item="AI_ADS"] .sf-price small:last-child')?.textContent).toContain("68.70");
  });

  it("a service under its final check is not among «services to order today», and shows no price and no days on any list (release's live look, 2026-12-27)", () => {
    const checked = frontItems().filter(item => item.state === "check");
    expect(checked.map(item => item.id).sort()).toEqual([...UNDER_CHECK].sort());
    for (const item of checked) { expect(item.halalas, item.id).toBeUndefined(); expect(item.days, item.id).toBeUndefined(); }
    window.history.replaceState(null, "", "/products?need=engineering");
    const { container } = render(<Products />);
    const today = Array.from(container.querySelectorAll('.sf-now-part[data-path="done"] .sf-card')).map(card => card.getAttribute("data-item")!);
    expect(today).toHaveLength(16 + ["AI_REPLIES", "AI_VISIBILITY", "PRESENTATIONS"].filter(id => FLAT_OPEN.includes(id)).length);
    expect(today.filter(id => UNDER_CHECK.includes(id))).toEqual([]);
    const row = container.querySelector('[data-open] [data-item="SCHEDULE_CHECK"]') as HTMLElement;
    expect(row.textContent).toMatch(/في الفحص الأخير.*اطلب عرض سعر/);
    expect(row.querySelector(".sf-price")).toBeNull();
  });

  it("names nothing outside the store's list, and counts each way with what is open now", () => {
    const { container } = render(<Products />);
    const allowed = new Set<string>([...STORE_LISTED, ...STORE_SERVICES.map(service => service.id), ...[...AI_SERVICES, ...OFFER_SERVICES].map(service => service.id)]);
    for (const item of Array.from(container.querySelectorAll("[data-item]"))) expect(allowed.has(item.getAttribute("data-item")!), item.getAttribute("data-item")!).toBe(true);
    for (const count of Array.from(container.querySelectorAll(".sp-path-count"))) expect(count.textContent).toMatch(/مفتوح|أداة|خدمة|موظف/);
  });

  it("the free CV is the first link after the five lead offers, a plain link to a page of its own (owner, 2026-12-27; the offers lead since 2026-12-30)", () => {
    const { container } = render(<Products />);
    const first = container.querySelectorAll('[data-section="hero"] a')[5]; expect(first?.getAttribute("href")).toBe("/free/cv"); expect(first?.textContent).toContain("مجاناً");
  });

  it("the bottom bar orders a service, and the free template and the lead form stay", () => {
    const { container } = render(<Products />);
    expect(container.querySelector('.sl-mbar [data-cta="bar-order"]')?.getAttribute("href")).toBe("#now");
    expect(container.querySelector(".sl-mbar")?.hasAttribute("data-shown")).toBe(false);
    expect(container.querySelector('[data-section="trial"] [data-cta="hero-free-template"]')?.getAttribute("href")).toBe("/free/vat-invoice-check");
    expect(container.querySelector('[data-section="lead"] [data-lead-form="STORE"]')).toBeTruthy();
    // no unmeasured promise in «لماذا داشيو؟»
    expect(container.querySelector('[data-section="why"]')?.textContent).not.toMatch(/أسرع|أوفر من التوظيف/);
  });

  it("a signed-in person sees «مساحة عملي» in the header, and a visitor the sign-in button", () => {
    state.authenticated = true;
    const signedIn = render(<Products />);
    expect(signedIn.container.querySelector('header [data-cta="my-workspace"]')?.getAttribute("href")).toBe("/workspace");
    signedIn.unmount();
    state.authenticated = false;
    const visitor = render(<Products />);
    expect(visitor.container.querySelector('[data-cta="my-workspace"]')).toBeNull();
  });

  it("has one language menu with the three languages, and the front in English carries no Arabic", () => {
    state.language = "en";
    const { container } = render(<Products />);
    const menu = container.querySelector(".sf-lang") as HTMLElement;
    expect(within(menu).getAllByRole("button").map(button => button.getAttribute("lang"))).toEqual(["ar", "en", "ur"]);
    for (const part of [".sf-hero", "#needs", "#now"]) expect(container.querySelector(part)?.textContent?.replace(/عربي|العربية/g, "")).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("keeps the buyer's place when a press leaves the front, for «كل الحلول» on the offer's page", () => {
    const { container } = render(<Products />);
    Object.defineProperty(window, "scrollY", { value: 1800, configurable: true });
    const link = container.querySelector('.sf-now-part[data-path="self"] .sf-card [data-cta]') as HTMLElement;
    fireEvent.pointerDown(link);
    expect(JSON.parse(sessionStorage.getItem("dashio.store.return")!)).toEqual({ path: "/", need: "ALL", y: 1800, next: link.getAttribute("href")!.split("?")[0] });
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });
});
