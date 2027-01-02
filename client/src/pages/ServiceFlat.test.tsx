// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur", at: "/services/cv", items: [] as unknown[], mutate: vi.fn(), sent: false }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => [state.at, vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: state.items }, isError: false }) }, lead: { useMutation: () => ({ mutate: state.mutate, isPending: false, isSuccess: state.sent, error: null }) } } } }));
// as the store will be once the owner opens them all (shared/flatOpen.ts); Services.test.tsx holds the store as it is today
vi.mock("@shared/flatOpen", () => ({ FLAT_OPEN: ["AI_ADS", "COMPANY_PROFILES", "CV_WRITING", "PRODUCT_PICTURES", "AI_SUPPORT", "AI_APPS", "SMALL_TABLE", "SALES_ANSWER", "SMALL_CLAIM", "SHOP_SITE", "MONTH_PLAN", "MARKETING_STAFF", "MOTION_VIDEO", "MADE_FOR_YOU", "INVITATIONS", "MENU_DESIGN", "MONTHLY_CONTENT", "AI_REPLIES", "AI_VISIBILITY", "PRESENTATIONS"], FLAT_HELD: ["AD_TEMPLATE", "CV_TWO_LANGUAGES", "BROCHURE_THREE_FOLD", "POSTS_THREE", "VIDEO_LUXURY"] }));
import { AI_SERVICES, LEAD_SERVICES, LEAD_SOON, SAMPLE_PAGE_PATHS } from "@shared/storeServices";
import ServiceBookingApp, { BOOKING_SAMPLE } from "./ServiceBookingApp";
import ServiceCv from "./ServiceCv";
import ServiceMadeForYou from "./ServiceMadeForYou";
import ServiceAgent from "./ServiceAgent";
import ServiceDeck from "./ServiceDeck";
import ServiceReading from "./ServiceReading";
import ServiceMenu from "./ServiceMenu";
import ServiceMotion from "./ServiceMotion";
import ServicePlan from "./ServicePlan";
import ServiceInvite from "./ServiceInvite";
import ServiceStaff from "./ServiceStaff";
import ServiceSite from "./ServiceSite";
import ServiceTeam from "./ServiceTeam";
import ServiceMonth from "./ServiceMonth";
import ServiceOffer from "./ServiceOffer";
import ServiceProductPictures from "./ServiceProductPictures";
import ServiceProfile from "./ServiceProfile";
import ServiceShopAssistant, { ASSISTANT_SAMPLE } from "./ServiceShopAssistant";
import ServiceVideoAd from "./ServiceVideoAd";

/** the launch prices over: the server says so for each service that had one */
const launchOver = () => { state.items = ["VIDEO_AD_ONE", "PRODUCT_PICTURE_ONE", "INVOICES_TO_EXCEL_30", "SALES_FILE_ANALYSIS", "CLAIM_REVIEW_SMALL", "VIDEO_MINUTE", "DECK_SMALL", "SHOP_REPLY_AGENT", "AI_READABLE_SITE"].map(sku => ({ sku, amountHalalas: null, launch: null })); };
afterEach(() => { cleanup(); state.language = "ar"; state.at = "/services/cv"; state.items = []; state.sent = false; state.mutate.mockClear(); });
const LANGUAGES = ["ar", "en", "ur"] as const;
const form = (container: HTMLElement) => container.querySelector('[data-order="form"]') as HTMLElement;

describe("the services at one price, each on its own page (owner, 2026-12-26)", () => {
  it("the CV: 49 with the VAT, for everyone and with no later price, on the first screen and beside the order button; pressed, it fills the form with the same total and no speed, and the price of two languages is nowhere", () => {
    const { container } = render(<ServiceCv />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    for (const where of [".sv-top", '[data-service-price="CV_WRITING"]']) expect(Array.from(container.querySelectorAll(`${where} [data-flat] b`)).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["49"]);
    for (const part of [".sv-top", "#order"]) expect(container.querySelector(part)?.textContent, part).not.toMatch(/129|ثم \D*79|لأول/);
    fireEvent.click(container.querySelector('[data-cta="order-this"]')!);
    const chosen = form(container).querySelector(".sv-chosen")?.textContent ?? "";
    for (const part of ["سيرة ذاتية بلغة واحدة", "49", "شامل الضريبة", "خلال 24 ساعة", "المدة من وصول دفعك وإجاباتك كاملة، في أي يوم من الأسبوع"]) expect(chosen).toContain(part);
    expect(chosen).not.toMatch(/\d\.\d|قبل الضريبة|عادي|مستعجل/);
    expect(form(container).querySelector('input[type="radio"], input[type="file"]')).toBeNull();
    expect(form(container).textContent).toContain("لا ترسل رقم الهوية");
  });

  it("sends the choice's own code with no speed, and says after sending what happens next in this service's own words", () => {
    const { container, rerender } = render(<ServiceCv />);
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[0]);
    fireEvent.change(within(form(container)).getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(within(form(container)).getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    fireEvent.change(within(form(container)).getByLabelText(/الوظيفة التي تريدها/), { target: { value: "معلم رياضيات" } });
    fireEvent.click(within(form(container)).getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "CV_ONE_LANGUAGE", message: "معلم رياضيات", language: "ar", page: "/services/cv", website: "" });
    state.sent = true; rerender(<ServiceCv />);
    const next = container.querySelector(".sv-next")?.textContent ?? "";
    expect(next).toContain("بيانات التحويل خلال يوم عمل واحد"); expect(next).toContain("حتى 10 أسئلة"); expect(next).toContain("لا تحوّل شيئاً قبلها");
  });

  it("a small fixed service: what you get, when and how you pay stand in the form before sending, sending is the agreement, and the larger choice keeps its written scope (2026-12-31)", () => {
    const plain = (text?: string | null) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
    const { container } = render(<ServiceCv />); fireEvent.click(container.querySelector('[data-cta="order-this"]')!);
    // the terms under the price tell the same way as the form: no second, longer agreement before the transfer (found on the walk of 2026-12-31)
    const terms = plain(container.querySelector('[data-section="limits"]')?.textContent);
    expect(terms).toContain("بإرسال الطلب توافق على النطاق والسعر"); expect(terms).not.toContain("بعد أن نتفق كتابةً");
    const deal = plain(form(container).querySelector("[data-deal]")?.textContent);
    for (const part of ["تستلم", "نسختين", "الموعد", "خلال 24 ساعة", "الدفع", "49 ريال", "بتحويل بنكي", "ولا تدفع شيئاً قبلها"]) expect(deal).toContain(part);
    expect(form(container).querySelector("[data-agree]")?.textContent).toMatch(/توافق على هذا النطاق والسعر.*فلا شيء عليك/); expect(container.textContent).not.toMatch(/آيبان|IBAN/);
    cleanup(); state.at = "/services/video-ad"; const video = render(<ServiceVideoAd />).container;
    fireEvent.click(video.querySelectorAll('[data-cta="order-this"]')[0]); expect(plain(form(video).querySelector("[data-deal]")?.textContent)).toMatch(/سعر 79 ريال لأول فيديو لمحلك، والفيديو التالي 99 ريال/);
    expect(plain(video.querySelector('[data-section="service-how"]')?.textContent)).toContain("الخيار الأكبر في هذه الصفحة نكتب لك نطاقه أولاً");
    fireEvent.click(video.querySelectorAll('[data-cta="order-this"]')[1]); expect(form(video).querySelector("[data-deal], [data-agree]")).toBeNull(); expect(form(video).querySelector(".sv-chosen")?.textContent).toContain("249");
  });

  it("an order opened from the store's assistant says so in its page line, so it is counted as the assistant's", () => {
    window.history.replaceState(null, "", "/services/cv?from=assistant#order");
    try {
      const { container } = render(<ServiceCv />);
      fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[0]);
      fireEvent.change(within(form(container)).getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
      fireEvent.change(within(form(container)).getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
      fireEvent.click(within(form(container)).getByRole("button", { name: "أرسل الطلب" }));
      expect(state.mutate).toHaveBeenCalledWith(expect.objectContaining({ product: "CV_ONE_LANGUAGE", page: "/assistant/services/cv" }));
    } finally { window.history.replaceState(null, "", "/"); }
  });

  it("the CV page keeps its promises small: figures from the buyer, nothing added, no job promised, a lapsed certificate only if they want it, samples invented", () => {
    const { container } = render(<ServiceCv />);
    const honest = container.querySelector("[data-honest]")?.textContent ?? "";
    for (const part of ["من سيرتك القديمة أو من إجاباتك", "لا نضيف خبرة لم تذكرها", "لا تظهر إلا إن أردت", "لا نعد بوظيفة", "ولم يفحصها برنامج فرز"]) expect(honest).toContain(part);
    // the free guide goes with the finished CV and is no promise of a job (2026-12-31)
    const gift = container.querySelector(".sv-hero [data-gift]")?.textContent ?? ""; for (const part of ["100 جهة في الرياض", "ولا يعدك بوظيفة", "مع سيرتك الجاهزة"]) expect(gift).toContain(part);
    expect(container.querySelector("#sample")?.textContent).toContain("شخصيتين مختلقتين");
    expect(container.querySelectorAll('[data-sample="cv"] > li')).toHaveLength(3);
    expect(container.textContent).toContain("لا يوجد طلب مستعجل لهذه الخدمة الآن");
  });

  it("the video ad: 99 for one leads the first screen and the form, 249 for three is a line under it, both beside their order buttons, one round for one and two for the three, and a chosen three fills the form with 249 (once the launch price is over)", () => {
    launchOver();
    const { container } = render(<ServiceVideoAd />);
    const figures = (where: string) => Array.from(container.querySelectorAll(`${where} [data-flat] b`)).map(price => price.textContent?.replace(/\D/g, ""));
    expect(figures(".sv-top")).toEqual(["99"]); expect(figures('[data-service-price="AI_ADS"]')).toEqual(["99", "249"]);
    expect(container.querySelector(".sv-top [data-more]")?.textContent).toMatch(/ثلاثة فيديوهات لمتجر واحد.*249.*شامل الضريبة/);
    expect(form(container).querySelector(".sv-chosen")?.textContent).toMatch(/فيديو إعلاني واحد.*99.*شامل الضريبة/);
    expect(form(container).textContent).toContain("صورة قبل وصورة بعد من شغلك");
    expect(container.querySelector(".sv-terms")?.textContent).toMatch(/جولة تعديل واحدة خلال 7 أيام/); expect(container.querySelector('[data-flat="VIDEO_AD_THREE"]')?.textContent).toContain("وجولتا تعديل للثلاثة معاً");
    expect(container.textContent).not.toMatch(/48 ساعة|جولتا تعديل ضمن/);
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[1]);
    expect(form(container).querySelector(".sv-chosen")?.textContent).toMatch(/ثلاثة فيديوهات إعلانية لمتجر واحد.*249.*شامل الضريبة.*3 أيام عمل/);
  });

  it("beside the order form: TikTok and Instagram with the one word to send; the refund, the limits and the terms stand once, under the price, and nothing speaks of a first buyer", () => {
    for (const [Page, at, word] of [[ServiceMonth, "/services/month-content", "شهر"], [ServiceVideoAd, "/services/video-ad", "إعلان"], [ServiceCv, "/services/cv", "سيرة» أو «وظيفة"]] as const) {
      state.at = at;
      const { container } = render(<Page />), direct = container.querySelector('[data-order="form"] [data-contact="direct"]') as HTMLElement;
      expect(direct.textContent, at).toContain(`واكتب «${word}»`);
      expect(Array.from(direct.querySelectorAll("a")).map(link => link.getAttribute("href"))).toEqual(["https://www.tiktok.com/@dashio.sa", "https://www.instagram.com/dashio.sa"]);
      expect(form(container).querySelectorAll("input:not([name=website])"), at).toHaveLength(2);
      expect(container.querySelectorAll("[data-service-refund]"), at).toHaveLength(1);
      const order = Array.from(container.querySelectorAll(".sv-buy, [data-section=limits], [data-section=service-how], #order")).map(part => part.getAttribute("data-section") ?? "price");
      expect(order, at).toEqual(["price", "limits", "service-how", "order"]);
      expect(container.querySelector('[data-section="service-how"] .sv-terms'), at).toBeNull(); expect(container.querySelector('[data-section="limits"] [data-outside]'), at).toBeTruthy();
      expect(container.textContent, at).not.toMatch(/لمشترٍ حقيقي/);
      // the days beside the price, and on a phone the samples before the price and the order button
      expect(container.querySelector(".sv-top .sv-fig b + em")?.textContent, at).toMatch(/عمل|24 ساعة/); expect(container.querySelector(".fl-peek img, .fl-talk"), at).toBeTruthy();
      cleanup();
    }
  });

  it("the video ad's samples: each beside what its seller sent, loaded only on play, with the music's credit, and the page says they are made up and promises no views", () => {
    const { container } = render(<ServiceVideoAd />);
    for (const [index, ad, music] of [[0, "ads/cafe", "The Sky Clears"], [1, "ads/perfume", "Moody And Sad"], [2, "ads/flowers", "Cat's-Eye Waltz"]] as const) {
      fireEvent.click(container.querySelectorAll(".dx-tabs button")[index]);
      const video = container.querySelector("video")!;
      expect(video.getAttribute("src")).toBe(`/store/samples/${ad}.mp4`); expect(video.getAttribute("preload")).toBe("none"); expect(video.hasAttribute("controls")).toBe(true);
      for (const file of [video.getAttribute("src"), video.getAttribute("poster")]) expect(existsSync(`client/public${file}`), String(file)).toBe(true);
      expect(container.querySelector("[data-example]")?.textContent).toMatch(/في طلبك نستعمل صورك أنت/);
      expect(container.textContent).toMatch(/المحلات ورسائلها وأسعارها مختلقة/); expect(container.innerHTML).not.toMatch(/كرسي|chair|barber|حلاق/); // the owner rejected those (2026-12-30)
      const credit = container.querySelector(".fl-ad-credit")?.textContent ?? "";
      for (const part of [music, "0xabad1dea", "CC BY 4.0", "مختصرة"]) expect(credit).toContain(part);
    }
    const honest = container.querySelector("[data-honest]")?.textContent ?? "";
    for (const part of ["لا نعد بمشاهدات ولا بمبيعات", "لبائعين مختلقين", "كامل المبلغ قبل بدء التنفيذ"]) expect(honest).toContain(part);
  });

  it("a menu at 99: the photo that was sent beside the menu it became, the price question answered with our own price only, two rounds, and one line for the request", () => {
    state.at = "/services/menu";
    const { container } = render(<ServiceMenu />);
    expect(Array.from(container.querySelectorAll(".sv-top [data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["99"]);
    expect(Array.from(container.querySelectorAll(".fl-peek img")).map(image => image.getAttribute("src"))).toEqual(["/store/samples/made/menu-cafe.webp", "/store/samples/made/menu-cafe-2.webp"]);
    expect(container.querySelectorAll('[data-sample="menu"] .fl-menus img')).toHaveLength(2);
    expect(container.querySelector('[data-sample="menu"] a')?.getAttribute("href")).toBe("/store/samples/made/menu-cafe.webp");
    expect((container.querySelector("[data-menu-price]")?.textContent ?? "").match(/\d{2,}/g)).toEqual(["99", "30"]); expect(container.querySelectorAll("[data-menu-asks] li")).toHaveLength(6);
    expect(container.textContent).toContain("وطلبك بمقاس A4 للطباعة"); expect(container.querySelector("[data-honest]")?.textContent).toMatch(/ولم نطبع نموذجاً بعد/);
    expect(container.textContent).toContain("جولتا تعديل خلال 7 أيام"); expect(container.textContent).not.toMatch(/جولة تعديل واحدة/);
    const order = within(form(container));
    fireEvent.change(order.getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(order.getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    fireEvent.change(order.getByLabelText(/وكم صنفاً عندك/), { target: { value: "مقهى، 24 صنفاً" } });
    fireEvent.click(order.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "MENU_TWO_SIDES", message: "مقهى، 24 صنفاً", language: "ar", page: "/services/menu", website: "" });
  });

  it("a website put right for whoever reads it, at 199: before and after, and no promise of being mentioned or found", () => {
    state.at = "/services/ai-reading";
    const { container } = render(<ServiceReading />);
    expect(Array.from(container.querySelectorAll(".sv-top [data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["199"]);
    expect((container.querySelector(".sv-top [data-launch]")?.textContent ?? "").replace(/[\u2066-\u2069]/g, "")).toMatch(/ثم 349/);
    const lines = Array.from(container.querySelectorAll('[data-sample="reading"] > li')); expect(lines).toHaveLength(6);
    for (const line of lines) expect(line.querySelector("[data-old] dd")?.textContent).not.toBe(line.querySelector("[data-new] dd")?.textContent);
    const honest = container.querySelector("[data-honest]")?.textContent ?? "";
    for (const part of ["لا نعد بأن يذكرك أي مساعد ذكاء", "ولا بترتيب", "ولم نجرّبه بعد على موقع حي يقرؤه Google أو مساعد ذكاء عام", "لا نطلب كلمة سر"]) expect(honest).toContain(part);
    expect(container.querySelector("[data-reading-asks]")?.textContent).toContain("لا أحد يضمن ذلك، ولا نعد به"); expect(container.textContent).toContain("لنادٍ مختلق");
    expect(container.querySelector('[data-cta="open-sample"]')?.getAttribute("href")).toBe("/store/samples/reading/gym-before-after.pdf");
    const order = within(form(container));
    fireEvent.change(order.getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(order.getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    fireEvent.change(order.getByLabelText(/رابط موقعك/), { target: { value: "example.com، WordPress" } });
    fireEvent.click(order.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "AI_READABLE_SITE", message: "example.com، WordPress", language: "ar", page: "/services/ai-reading", website: "" });
  });

  it("a deck from the buyer's own files at 344: what he sent, what disagreed, the slides, and the files themselves; the forecast is no promise", () => {
    state.at = "/services/presentations";
    const { container } = render(<ServiceDeck />);
    expect(Array.from(container.querySelectorAll(".sv-top [data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["344"]);
    const small = container.querySelector("[data-aside] a"); expect(small?.getAttribute("href")).toBe("/services/made-for-you"); expect(small?.textContent).toMatch(/5 إلى 7 شرائح.*49/); // our posts sell the small deck with the same word (critic, 2026-12-31)
    const [yasmin, sahafa] = [[160000, 170000, 178000, 177000], [157000, 165500, 170000, 177000]].map(months => months.reduce((sum, month) => sum + month, 0));
    const checks = container.querySelector("[data-checks]")?.textContent ?? "";
    expect(yasmin + sahafa).toBe(1354500); for (const part of ["1,354,500", "22%", "15,500", "475 ألفاً"]) expect(checks).toContain(part);
    expect(container.querySelectorAll(".fl-strip button")).toHaveLength(6); fireEvent.click(container.querySelectorAll(".fl-strip button")[4]); expect(container.querySelector("figcaption")?.textContent).toContain("شريحة 10");
    for (const file of ["cafe-investor.pdf", "cafe-investor.pptx", "cafe-numbers.xlsx"]) expect(container.querySelector(`[href="/store/samples/decks/${file}"]`)).toBeTruthy();
    const honest = container.querySelector("[data-honest]")?.textContent ?? "";
    for (const part of ["سألناك، ولا نختار عنك", "لا في PowerPoint نفسه", "وليست نصيحة استثمار", "ولا نعد بنتيجة الاجتماع"]) expect(honest).toContain(part);
    expect(container.textContent).toContain("وليست وعداً"); expect(container.textContent).toMatch(/حتى 15 شريحة/);
    const order = within(form(container));
    fireEvent.change(order.getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(order.getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    fireEvent.change(order.getByLabelText(/لمن العرض/), { target: { value: "شركاء، 12 يناير" } });
    fireEvent.click(order.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "DECK_FROM_FILES", message: "شركاء، 12 يناير", language: "ar", page: "/services/presentations", website: "" });
  });

  it("the agent for a shop's replies at 199: the conversation comes before the price, its sums are right, and it says who sends, what was tried and what was not", () => {
    state.at = "/services/ai-agent";
    const { container } = render(<ServiceAgent />);
    expect(Array.from(container.querySelectorAll(".sv-top [data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["199"]);
    expect(container.querySelector(".fl-talk")!.compareDocumentPosition(container.querySelector(".sv-top")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const talks = Array.from(container.querySelectorAll("#sample [data-talk]")); expect(talks).toHaveLength(3);
    const [sum, trick, hand] = talks.map(talk => talk.querySelector("[data-who=agent]")!.textContent ?? "");
    expect(12 * 7 + 4 * 6 + 35 + 15).toBe(158); for (const part of ["84 ريال", "24 ريال", "35 ريال", "15 ريال", "الإجمالي: 158 ريال"]) expect(sum).toContain(part);
    expect(trick).toContain(`${6 * 8} ريال`); expect(hand).not.toMatch(/\d/); // a price below the list is the owner's own decision
    const honest = container.querySelector("[data-honest]")?.textContent ?? "";
    for (const part of ["في حسابك على Gemini أو Claude", "لا يرد على الزبائن وحده", "ولم نجرّبه بعد داخل حساب مشترٍ", "يعود مبلغك كاملاً", "لا نطلب كلمة سرك", "ولا نعد بمبيعات"]) expect(honest).toContain(part);
    expect((container.querySelector(".sv-top [data-launch]")?.textContent ?? "").replace(/[\u2066-\u2069]/g, "")).toMatch(/لأول 10 طلبات مدفوعة، ثم 349/); expect(container.textContent).toContain("مغسلة ملابس مختلقة");
    expect(container.querySelector(".sl-lead")?.textContent).toContain("لا لحساب ChatGPT الشخصي، ونتأكد معك من عمله فيه عند التسليم");
    expect(container.querySelector('[data-cta="agent-prices"]')?.getAttribute("href")).toBe("/store/samples/agent/prices.csv");
    const order = within(form(container));
    fireEvent.change(order.getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(order.getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    fireEvent.change(order.getByLabelText(/وعن ماذا يسأل زبائنك/), { target: { value: "مغسلة، السعر والتوصيل" } });
    fireEvent.click(order.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "SHOP_REPLY_AGENT", message: "مغسلة، السعر والتوصيل", language: "ar", page: "/services/ai-agent", website: "" });
  });

  it("a website for a shop: 399 then 599, nothing made before paying, two whole samples that open, and three fields to order", () => {
    state.at = "/services/shop-website";
    const { container } = render(<ServiceSite />), plain = (text?: string | null) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
    expect(container.querySelector("h1")?.textContent).toBe("موقع لمحلك: أسعارك ودوامك وطلب جاهز"); expect(container.textContent).not.toMatch(/الشاشة الأولى|خمسة محلات|قبل ما تدفع/); expect(container.querySelector('[data-contact="direct"]')?.textContent).toContain("واكتب «موقعي»"); expect(container.querySelector(".sv-top [data-others]")).toBeNull(); expect(container.querySelector("[data-aside] a")?.getAttribute("href")).toBe("/services/booking-app");
    expect(Array.from(container.querySelectorAll(".sv-top [data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["399"]);
    expect(plain(container.querySelector(".sv-top .sv-launch")?.textContent)).toMatch(/لأول 10 .*ثم 599.*شامل الضريبة/);
    const limits = Array.from(container.querySelectorAll("[data-honest] li")).map(item => plain(item.textContent));
    expect(limits.filter(line => /لأول 10/.test(line))).toEqual([expect.stringMatching(/^سعر 399.*لأول 10 طلبات مدفوعة\. وبعدها 599.*شامل الضريبة/)]);
    for (const id of ["restaurant", "clinic"]) {
      const from = `/store/samples/site/${id}`; expect(container.querySelector(`[data-cta="open-${id}"]`)?.getAttribute("href")).toBe(`${from}/index.html`);
      const page = readFileSync(`client/public${from}/index.html`, "utf8"); for (const part of ["noindex", "نموذج من داشيو", 'src="site.js"']) expect(page, id).toContain(part);
      expect(page.replace(/<script src="site.js"><\/script>/, ""), "the store's policy runs no script written into a page").not.toMatch(/<script/); expect(readFileSync(`client/public${from}/site.js`, "utf8")).toContain('SAMPLE=true,PHONE=""');
      for (const [, file] of Array.from(page.matchAll(/(?:src|href)="((?:img|fonts)\/[^"]+)"/g))) expect(existsSync(`client/public${from}/${file}`), file).toBe(true);
      for (const shown of ["ar", "en"]) expect(existsSync(`client/public${from}-${shown}.webp`)).toBe(true);
    }
    for (const part of ["لا نسلّم الموقع قبل الدفع", "حساب استضافة تفتحه أنت باسمك", "ولا دفع إلكتروني فيه", "لا نكتب وعداً بنتيجة", "كامل المبلغ قبل بدء التنفيذ"]) expect(container.querySelector("[data-honest]")?.textContent).toContain(part);
    expect(container.querySelector("#sample")?.textContent).toContain("وليسا عملاء");
    const order = within(form(container)); expect(form(container).querySelector("[role=combobox]")).toBeNull();
    fireEvent.change(order.getByLabelText(/^اسم محلك/), { target: { value: "مشاوي المثال" } });
    fireEvent.change(order.getByLabelText(/بريدك أو جوالك/), { target: { value: "0500000000" } });
    fireEvent.change(order.getByLabelText(/ما مجال محلك/), { target: { value: "مطعم في الرياض" } });
    fireEvent.click(order.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "مشاوي المثال", phone: "0500000000", product: "SHOP_SITE_ONE", message: "مطعم في الرياض", language: "ar", page: "/services/shop-website", website: "" });
  });

  it("the month's plan: 49 with the VAT and no launch price, two whole made-up plans to open, no promise and no video in it, and one order line that says what is bought", () => {
    state.at = "/services/month-plan";
    const { container } = render(<ServicePlan />), plain = (text?: string | null) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
    expect(Array.from(container.querySelectorAll(".sv-top [data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["49"]);
    expect(container.querySelector(".sv-top .sv-launch")).toBeNull(); expect(container.querySelector(".sv-top .sv-fig b + em")?.textContent).toMatch(/عمل/);
    for (const [index, shop, asked] of [[0, "laundry", "الأحد إلى الثلاثاء"], [1, "cafe", "من 2 إلى 5 العصر"]] as const) {
      fireEvent.click(container.querySelectorAll(".dx-tabs button")[index]);
      const sample = container.querySelector(`[data-sample="plan"][data-shop="${shop}"]`)!; expect(sample.querySelector("blockquote")?.textContent).toContain(asked);
      expect(sample.querySelector("[data-cta=plan-file]")?.getAttribute("href")).toBe(`/store/samples/plan/${shop}.pdf`); expect(existsSync(`client/public/store/samples/plan/${shop}.pdf`)).toBe(true);
      expect(sample.querySelectorAll("figure img")).toHaveLength(2);
    }
    for (const part of ["لا نخترع عرضاً ولا خصماً", "هذا السعر لا يشمل فيديو جاهزاً", "لم ينفّذ محل حقيقي خطة منها بعد", "ولا نعد بمشاهدات ولا طلبات"]) expect(container.querySelector("[data-honest]")?.textContent).toContain(part);
    expect(container.textContent).toContain("و«إجاباتك كاملة» تعني هذه الثلاثة، ومن يظهر في التصوير."); expect(container.textContent).not.toContain("يوما عمل");
    expect(container.querySelector("#sample")?.textContent).toContain("وليسا شغل عملاء"); expect(plain(container.querySelector("[data-aside]")?.textContent)).toContain("319");
    const order = within(form(container)); expect(plain(form(container).textContent)).toMatch(/12 منشوراً.*تحويل بنكي/);
    fireEvent.change(order.getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(order.getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    fireEvent.change(order.getByLabelText(/ما محلك/), { target: { value: "مغسلة في الملقا" } });
    fireEvent.click(order.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "MONTH_PLAN_ONE", message: "مغسلة في الملقا", language: "ar", page: "/services/month-plan", website: "" });
  });

  it("the invitation, brochure or short ad: 39 with the VAT and no launch price, how it differs from the 79 ad, three made-up samples as pictures (no film before the owner accepts its voice), no guests' data asked, and one order line", () => {
    state.at = "/services/invitations";
    const { container } = render(<ServiceInvite />), plain = (text?: string | null) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
    expect(Array.from(container.querySelectorAll(".sv-top [data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["39"]);
    expect(container.querySelector(".sv-top .sv-launch")).toBeNull(); expect(container.querySelector("[data-aside] a")?.getAttribute("href")).toBe("/services/video-ad");
    for (const [index, of, line] of [[0, "wedding", "دعوة زواج"], [1, "graduation", "دعوة تخرّج"], [2, "brochure", "بروشور من صفحة واحدة"]] as const) {
      fireEvent.click(container.querySelectorAll(".dx-tabs button")[index]);
      expect(container.querySelector("#sample video")).toBeNull(); expect(container.querySelector("#sample figure img")?.getAttribute("src")).toBe(`/store/samples/invite/${of}-card.webp`);
      expect(container.querySelector("#sample [data-example]")?.textContent).toContain(line); expect(container.querySelector("[data-cta=invitation-card]")?.getAttribute("href")).toBe(`/store/samples/invite/${of}-card.webp`);
    }
    expect(container.querySelector("#sample")?.textContent).toContain("مختلقة");
    for (const part of ["لا نحتاج أسماء ضيوفك ولا أرقامهم", "تؤكدها كتابةً", "أم القرى", "وليس ملفاً للمطبعة", "ولم نضع هنا نموذجاً له ولا نموذج إعلان بعد", "مولّد بالذكاء الاصطناعي"]) expect(container.querySelector("[data-honest]")?.textContent).toContain(part);
    const order = within(form(container)); expect(plain(form(container).textContent)).toMatch(/جولتا تعديل.*تحويل بنكي/); expect(container.textContent).toContain("«دعوة»");
    fireEvent.change(order.getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(order.getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    fireEvent.change(order.getByLabelText(/ماذا تريد/), { target: { value: "تخرّج في يونيو" } });
    fireEvent.click(order.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "INVITATION_ONE", message: "تخرّج في يونيو", language: "ar", page: "/services/invitations", website: "" });
  });

  it("the motion video: 99 then 199 with music and no voice-over, two made-up samples loaded only on play, and one order line", () => {
    state.at = "/services/motion-video";
    const { container } = render(<ServiceMotion />), plain = (text?: string | null) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
    expect(Array.from(container.querySelectorAll(".sv-top [data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["99"]);
    expect(plain(container.querySelector(".sv-top .sv-launch")?.textContent)).toMatch(/لأول 10 .*ثم 199/); expect(container.querySelector("[data-others]")?.textContent).toContain("79");
    const photos = container.querySelector("[data-aside] a"); expect(photos?.getAttribute("href")).toBe("/services/made-for-you"); expect(photos?.textContent).toMatch(/رسوم نرسمها لك، ولا تحتاج صوراً.*من صورك أنت.*بالسعر نفسه/);
    for (const [index, film, music] of [[0, "motion/shop", "Start Menu Screen"], [1, "motion/estate", "Cat's-Eye Waltz"]] as const) {
      fireEvent.click(container.querySelectorAll(".dx-tabs button")[index]);
      const video = container.querySelector("video")!; expect(video.getAttribute("src")).toBe(`/store/samples/${film}.mp4`); expect(video.getAttribute("preload")).toBe("none");
      for (const file of [video.getAttribute("src"), video.getAttribute("poster")]) expect(existsSync(`client/public${file}`), String(file)).toBe(true);
      for (const part of [music, "0xabad1dea", "CC BY 4.0"]) expect(container.querySelector("[data-credit]")?.textContent).toContain(part);
    }
    for (const part of ["بلا تعليق صوتي", "إن أرسلت تسجيلاً بصوتك", "موافقة مكتوبة من ولي أمره", "ولا نعد بمشاهدات", "كامل المبلغ قبل بدء التنفيذ"]) expect(container.querySelector("[data-honest]")?.textContent).toContain(part);
    expect(container.querySelector("#sample")?.textContent).toContain("وليست شغل عملاء"); expect(container.textContent).toContain("ونعرض فيه طريقة طلبك أو حجزك أنت، مهما كانت");
    const order = within(form(container));
    fireEvent.change(order.getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(order.getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    fireEvent.change(order.getByLabelText(/ماذا يقول الفيديو/), { target: { value: "كيف تطلب من متجري" } });
    fireEvent.click(order.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "VIDEO_MINUTE", message: "كيف تطلب من متجري", language: "ar", page: "/services/motion-video", website: "" });
  });

  it("the team of three (coordinator, 2026-12-31): a face, one job, what stays with the owner and a price each; nothing is chosen for the buyer; one is ordered as itself, all three at their sum with no discount", () => {
    state.at = "/services/digital-team";
    const { container } = render(<ServiceTeam />), plain = (text?: string | null) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
    const members = Array.from(container.querySelectorAll(".tm-cards [data-member]"));
    expect(members.map(member => [member.getAttribute("data-flat"), /\d+/.exec(plain(member.querySelector(".tm-price strong")?.textContent))?.[0], member.querySelector('[data-cta^="see-"]')?.getAttribute("href")])).toEqual([["SHOP_REPLY_AGENT", "199", "/services/ai-agent"], ["INVOICES_TO_EXCEL_30", "49", "/services/invoices-to-table"], ["MENU_TWO_SIDES", "99", "/services/menu"]]);
    // the reply writer's own card says that the shop's owner sends the reply, and where it runs
    for (const part of ["وترسله أنت", "لا يرد على زبائنك وحده", "Gemini أو Claude", "لا لحساب ChatGPT الشخصي"]) expect(members[0].querySelector("[data-owner]")?.textContent).toContain(part);
    expect(plain(members[0].textContent)).toMatch(/لأول 10 .*ثم 349/); expect(plain(members[1].textContent)).toMatch(/لأول 50 .*ثم 99/);
    // the profit calculator is free and is offered as that, never as the paid job
    expect(members[2].querySelector('[data-cta="free-menu-profit"]')?.textContent).toContain("مجاناً"); expect(members[2].querySelector("dl")?.textContent).not.toContain("ربح");
    expect(plain(container.querySelector("[data-team=all]")?.textContent)).toContain(`${199 + 49 + 99} ريال`); expect(container.querySelector("[data-team=all]")?.textContent).toContain("بلا خصم"); expect(container.querySelector("[data-team=all]")?.textContent).toContain("وليس راتباً شهرياً");
    expect(container.querySelector("[data-honest]")?.textContent).toContain("ليسوا أشخاصاً"); expect(container.querySelector("[data-honest]")?.textContent).toContain("ولم نجرّبه بعد داخل حساب مشترٍ"); expect(container.querySelectorAll("video, [data-scene]")).toHaveLength(0);
    expect(container.querySelector("#order form")).toBeNull();
    fireEvent.click(container.querySelector('[data-cta="order-invoices"]')!);
    expect(plain(form(container).querySelector(".sv-chosen")?.textContent)).toMatch(/حتى 30 سطراً.*49 ريال/);
    fireEvent.click(container.querySelector('[data-cta="order-all"]')!);
    expect(plain(form(container).querySelector(".sv-chosen b")?.textContent)).toBe("الثلاثة معاً: 347 ريال شامل الضريبة"); expect(form(container).querySelectorAll("[data-in-set]")).toHaveLength(3);
    expect(form(container).textContent).not.toMatch(/مستعجل/);
    const order = within(form(container));
    fireEvent.change(order.getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(order.getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    fireEvent.click(order.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "SHOP_REPLY_AGENT", also: ["INVOICES_TO_EXCEL_30", "MENU_TWO_SIDES"], message: "", language: "ar", page: "/services/digital-team", website: "" });
  });

  it("the team's sum follows the day's prices: once the launch prices are over it is 547, and no launch line stands", () => {
    state.at = "/services/digital-team"; launchOver();
    const { container } = render(<ServiceTeam />);
    expect(container.querySelector("[data-team=all]")?.textContent).toContain(String(349 + 99 + 99)); expect(container.querySelector("[data-launch]")).toBeNull();
  });

  it("made to order: a video at 99 then 199 and a deck at 49 then 79, one line for the request, a sample of each made for made-up work, and says so", () => {
    state.at = "/services/made-for-you";
    const { container } = render(<ServiceMadeForYou />);
    expect(Array.from(container.querySelectorAll(".sv-top [data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["99", "49"]);
    expect((container.querySelector(".sv-top")?.textContent ?? "").replace(/[\u2066-\u2069]/g, "")).toMatch(/ثم 199.*ثم 79/);
    expect(container.querySelector("[data-aside] a")?.getAttribute("href")).toBe("/services/presentations"); expect(container.querySelector("[data-aside]")?.textContent).toMatch(/حتى 15 شريحة.*344/); expect(container.querySelector('[data-contact="direct"]')?.textContent).toContain("«طلب» أو «عرض»");
    expect(container.querySelector("video")?.getAttribute("preload")).toBe("none"); expect(container.querySelector("[data-credit]")?.textContent).toContain("CC BY 4.0");
    expect(container.querySelector("[data-cta=motion]")?.getAttribute("href")).toBe("/services/motion-video"); expect(container.querySelectorAll("[data-deck]")).toHaveLength(3); expect(container.querySelector("#sample")?.textContent).toContain("نموذج صنعناه لعمل مختلق");
    for (const part of ["موافقة مكتوبة من ولي أمره", "ولا نكتب واجباً يُقيَّم", "كامل المبلغ قبل بدء التنفيذ"]) expect(container.querySelector("[data-honest]")?.textContent).toContain(part);
    // on a phone the first screen shows the samples, then the price, then the order button; the rest comes after
    const parts = Array.from(container.querySelectorAll(".fl-peek, .sv-top, [data-cta=order-service], .sl-lead")).map(part => part.className.split(" ")[0]);
    expect(parts.slice(0, 4)).toEqual(["fl-peek", "sv-top", "sl-btn", "sl-lead"]); expect(container.querySelectorAll(".fl-peek img")).toHaveLength(2);
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[1]);
    const order = within(form(container));
    fireEvent.change(order.getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(order.getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    expect(form(container).querySelectorAll("textarea")).toHaveLength(1);
    fireEvent.change(order.getByLabelText(/ماذا تريد، ولمن، ومتى تحتاجه/), { target: { value: "عرض لاجتماع عمل يوم الأحد" } });
    fireEvent.click(order.getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "DECK_SMALL", message: "عرض لاجتماع عمل يوم الأحد", language: "ar", page: "/services/made-for-you", website: "" });
  });

  it("the marketing employee: 299 leads and the other two are named under it, one week and one month of made-up shops, what it is and is not, and each package ordered at its own total", () => {
    state.at = "/services/marketing-employee";
    const { container } = render(<ServiceStaff />), plain = (text?: string | null) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
    expect(Array.from(container.querySelectorAll(".sv-top [data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["299"]);
    const top = plain(container.querySelector(".sv-top")?.textContent);
    for (const part of ["كل أسبوع: 3 منشورات", "الدفعة الأولى خلال 3 أيام عمل", "449", "899"]) expect(top).toContain(part);
    expect(container.querySelectorAll('[data-sample="week"] img')).toHaveLength(3); expect(container.querySelectorAll("[data-rivals] > div")).toHaveLength(3);
    expect(container.querySelector("[data-whole-month] img")?.getAttribute("src")).toBe("/store/samples/staff/abaya-month.webp"); expect(container.querySelector("#sample")?.textContent).toContain("مولّدة للنموذج");
    for (const part of ["وليست شخصاً يداوم في متجرك", "ولا نطلب كلمة سر حسابك", "على سعر لم تبع به فعلاً", "لمن وافق أن تصله رسائلك", "تفتحه أنت باسمك", "15 منشوراً بدل 12", "لأول اشتراك لكل متجر", "4 فيديوهات قصيرة في الشهر بـ319", "ولا تجديد تلقائي", "كامل المبلغ قبل بدء التنفيذ"]) expect(container.querySelector("[data-honest]")?.textContent).toContain(part);
    expect(plain(container.querySelector("[data-other]")?.textContent)).toMatch(/319.*49/); expect(container.textContent).toContain("«مغناطيس» أو «موظف»"); expect(container.querySelector("h1")?.textContent).toBe("مغناطيس: موظف التسويق لمتجرك"); expect(Array.from(container.querySelectorAll("[data-way] li p b")).map(step => step.textContent)).toEqual(["أرسل صور منتجاتك وأسعارها من جوالك", "شاهد منشورات أسبوعك ووافق أو اطلب تعديلاً", "تصلك جاهزة للنشر مع اليوم والساعة"]); expect(container.querySelector("#start")?.nextElementSibling?.id).toBe("calculator"); expect(container.querySelector("#start")?.textContent).toContain("لا تحميل ولا كلمة سر."); expect(container.textContent).not.toMatch(/ننشره نحن|على حساباتك وحدها/); expect(container.querySelector("[data-gift]")?.textContent).toContain("أسبوع إضافي مجاناً");
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[2]);
    const chosen = plain(form(container).querySelector(".sv-chosen")?.textContent);
    for (const part of ["كامل", "899", "شامل الضريبة", "الدفعة الأولى خلال 3 أيام عمل"]) expect(chosen).toContain(part);
    // a package is for one app: the form asks which, and doesn't send without it (owner, 2027-01-02, 12:03)
    fireEvent.change(within(form(container)).getByLabelText(/^الاسم/), { target: { value: "أحمد" } }); fireEvent.change(within(form(container)).getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    state.mutate.mockClear(); fireEvent.click(within(form(container)).getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).not.toHaveBeenCalled(); expect(within(form(container)).getByLabelText(/لأي تطبيق/).getAttribute("aria-invalid")).toBe("true");
  });
  it("«اشترك» beside an unpaid app opens the calculator on that app", () => {
    state.at = "/services/marketing-employee"; window.history.replaceState(null, "", "/services/marketing-employee?app=instagram");
    try { const { container } = render(<ServiceStaff />); expect(Array.from(container.querySelectorAll("#calculator [data-platform]")).map(item => item.getAttribute("data-platform"))).toEqual(["instagram"]); } finally { window.history.replaceState(null, "", "/"); }
  });

  it("the posts calculator: each platform has its own counter and price, one total, and the order form opens with them; a package chosen after it is an order of the package (owner, 2027-01-02)", () => {
    state.at = "/services/marketing-employee";
    const { container } = render(<ServiceStaff />), calc = container.querySelector<HTMLElement>("#calculator")!, plain = (text?: string | null) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
    const total = () => calc.querySelector("[data-plan-total]")?.getAttribute("data-plan-total"), press = (platform: string, step: string) => fireEvent.click(calc.querySelector(`[data-platform="${platform}"] [data-step="${step}"]`)!);
    expect(calc.nextElementSibling?.id).toBe("sample"); expect(total()).toBe("29900"); expect(calc.querySelectorAll("[data-platform]")).toHaveLength(1);
    expect(calc.querySelector<HTMLButtonElement>('[data-step="less"]')?.disabled).toBe(true);
    press("tiktok", "more"); expect(total()).toBe("59900"); expect(calc.querySelector('[data-platform="tiktok"] output')?.textContent).toBe("منشور واحد كل يوم");
    // two and three a day are off for now: the counter stops at one
    expect(calc.querySelector<HTMLButtonElement>('[data-step="more"]')?.disabled).toBe(true);
    fireEvent.click(calc.querySelector('[data-add="instagram"]')!); expect(total()).toBe("89800"); expect(calc.querySelector("[data-plan-posts]")?.getAttribute("data-plan-posts")).toBe("42");
    for (const part of ["أسبوع إضافي مجاناً مع أول شهر", "أول 10 مشتركين", "لا يتجدد وحده", "898", "10 صور على الأقل", "لهذه المنصة منشورات مختلفة"]) expect(plain(calc.textContent)).toContain(part);
    expect(calc.querySelector("s, del")).toBeNull(); expect(calc.querySelector("[data-instead]")).toBeNull();
    // Instagram and TikTok together at one number of posts: 499 in place of 598, 999 in place of 1,198 (owner, 2027-01-02)
    expect(Array.from(calc.querySelectorAll("[data-both]")).map(offer => plain(offer.textContent).match(/[\d,]{3,}/g))).toEqual([["499", "598"], ["999", "1,198"]]);
    expect(plain(container.querySelector("[data-aside]")?.textContent)).toMatch(/299.*لتطبيق واحد.*499.*بدل 598/);
    for (const [both, sum, singles] of [["W3", "49900", "59800"], ["D1", "99900", "119800"]]) {
      const offer = calc.querySelector(`[data-both="${both}"]`)!; fireEvent.click(offer);
      expect([total(), calc.querySelector("[data-instead]")?.getAttribute("data-instead"), offer.getAttribute("aria-pressed")]).toEqual([sum, singles, "true"]); expect(calc.querySelectorAll('[aria-pressed="true"]')).toHaveLength(1);
    }
    press("instagram", "less"); expect(total()).toBe("89800"); expect(calc.querySelector('[aria-pressed="true"]')).toBeNull();
    fireEvent.click(calc.querySelector('[data-cta="order-plan"]')!);
    const chosen = plain(form(container).querySelector(".sv-chosen")?.textContent);
    for (const part of ["مغناطيس", "تيك توك: منشور واحد كل يوم، وإنستغرام: 3 منشورات في الأسبوع", "898", "شامل الضريبة"]) expect(chosen).toContain(part);
    fireEvent.change(within(form(container)).getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(within(form(container)).getByLabelText(/بريدك أو جوالك/), { target: { value: "buyer@example.com" } });
    expect(form(container).querySelector("[data-plan-photos]")?.textContent).toContain("قبل الدفع 10 صور على الأقل");
    fireEvent.change(within(form(container)).getByLabelText(/من دلّك علينا؟/), { target: { value: "سارة" } });
    fireEvent.click(within(form(container)).getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "MARKETING_BASIC", message: "", plan: { tiktok: "D1", instagram: "W3" }, referrer: "سارة", language: "ar", page: "/services/marketing-employee", website: "" });
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[0]);
    expect(plain(form(container).querySelector(".sv-chosen")?.textContent)).toContain("299"); expect(plain(form(container).querySelector(".sv-chosen")?.textContent)).not.toContain("898");
    for (const line of Array.from(container.querySelectorAll("[data-promise]"))) { expect(line.textContent).toContain("لك منشوران بدل الواحد"); expect(line.textContent).toContain("حين يكون التأخير منا"); }
    expect(container.querySelectorAll("[data-promise]")).toHaveLength(2);
  });

  it("the marketing agent's sample: name, e-mail, shop and product, sent with no price and no order; the other services have no such button (owner, 2027-01-02)", () => {
    state.at = "/services/marketing-employee";
    const { container } = render(<ServiceStaff />), ask = container.querySelector<HTMLElement>("#try-sample")!, fields = within(ask);
    fireEvent.click(ask.querySelector('[data-cta="sample-submit"]')!); expect(state.mutate).not.toHaveBeenCalled();
    for (const [label, value] of [[/^اسمك/, "أحمد"], [/^بريدك/, "buyer@example.com"], [/^نوع محلك/, "محل عبايات"], [/^المنتج الذي في الصورة/, "عباية سوداء، 180"]] as const) fireEvent.change(fields.getByLabelText(label), { target: { value } });
    fireEvent.click(ask.querySelector('[data-cta="sample-submit"]')!);
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "MAGNET_SAMPLE", message: "نوع المحل: محل عبايات\nالمنتج وسعره: عباية سوداء، 180", language: "ar", page: "/services/marketing-employee", website: "" });
    cleanup(); state.at = "/services/menu";
    expect(render(<ServiceMenu />).container.querySelector('[data-cta="ask-sample"], #try-sample')).toBeNull();
  });

  it("a month of content: 799 leads with what each week brings, the other two small under it; each is ordered at its own total, once, with the first batch's date and no renewal", () => {
    state.at = "/services/month-content";
    const { container } = render(<ServiceMonth />), plain = (text?: string | null) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
    expect(Array.from(container.querySelectorAll(".sv-top [data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["799"]);
    const top = plain(container.querySelector(".sv-top")?.textContent);
    for (const part of ["كل أسبوع: فيديوهان وتصميمان", "الدفعة الأولى خلال 3 أيام عمل", "319", "1,179"]) expect(top).toContain(part);
    // four single videos: 79 once and 99 three times, more than the package of four
    expect(top).toMatch(/أربعة فيديوهات منفردة 376 ريال، والباقة 319 ريال/);
    expect(form(container).querySelector(".sv-chosen")?.textContent).toContain("8 فيديوهات و8 تصاميم");
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[2]);
    const chosen = plain(form(container).querySelector(".sv-chosen")?.textContent);
    for (const part of ["12 فيديو و12 تصميماً وخطة الشهر", "1,179", "شامل الضريبة", "الدفعة الأولى خلال 3 أيام عمل"]) expect(chosen).toContain(part);
    expect(container.querySelector("[data-honest]")?.textContent).toContain("ولا تجديد تلقائي"); expect(container.querySelector("[data-honest]")?.textContent).toContain("كامل المبلغ قبل بدء التنفيذ");
    expect(container.querySelector("#sample")?.textContent).toContain("لثلاثة محلات مختلقة"); expect(container.querySelector("video")?.getAttribute("preload")).toBe("none"); expect(container.querySelectorAll(".fl-stills img")).toHaveLength(4); expect(container.querySelector("[data-whole-month] img")?.getAttribute("src")).toBe("/store/samples/month/cafe-month.webp");
    cleanup(); state.at = "/services/video-ad"; const ad = render(<ServiceVideoAd />).container.querySelector('[data-cta="month-content"]');
    expect(ad?.getAttribute("href")).toBe("/services/month-content"); expect(plain(ad?.textContent)).toContain("799");
  });

  it("the launch price: the same figure at the top, beside the order button and in the form, how many first orders it is for and the price after; no number of places left, and a set of several only where it costs less than one by one", () => {
    for (const [Page, at, of, now, first, then] of [[ServiceVideoAd, "/services/video-ad", "AI_ADS", "79", "10", "99"], [ServiceProductPictures, "/services/product-pictures", "PRODUCT_PICTURES", "39", "50", "79"], [ServiceOffer, "/services/invoices-to-table", "SMALL_TABLE", "49", "50", "99"], [ServiceOffer, "/services/sales-analysis", "SALES_ANSWER", "199", "10", "481.85"], [ServiceOffer, "/services/contractor-bill", "SMALL_CLAIM", "149", "10", "299"]] as const) {
      state.at = at; state.items = [];
      const page = render(<Page />).container, figures = (where: string) => Array.from(page.querySelectorAll(`${where} [data-flat] b`)).map(price => price.textContent?.replace(/[^\d.]/g, ""));
      expect(page.querySelectorAll("h1"), at).toHaveLength(1);
      expect(figures(".sv-top"), at).toEqual([now]); expect(figures(`[data-service-price="${of}"]`), at).toEqual(of === "AI_ADS" ? [now, "249"] : [now]);
      expect(form(page).querySelector(".sv-chosen")?.textContent, at).toMatch(new RegExp(`(^|\\D)${now}(\\D|$)`));
      const line = (page.querySelector(".sv-top .sv-launch")?.textContent ?? "").replace(/[\u2066-\u2069]/g, "");
      expect(line, at).toContain(`لأول ${first}`); expect(line, at).toContain(then);
      expect(page.textContent, at).not.toMatch(/بقي \d|باقي \d|المتبقي|تحميل فوري|مقعد/);
      cleanup(); launchOver();
      const after = render(<Page />).container;
      expect(after.querySelector(".sv-top [data-flat] b")?.textContent?.replace(/[^\d.]/g, ""), at).toBe(then); expect(after.querySelector(".sv-launch"), at).toBeNull();
      cleanup();
    }
  });

  it("the three small services: what the buyer receives first, a made-up example before and after, its limit, and what was not tried", () => {
    for (const [at, limit, sample, honest] of [["/services/invoices-to-table", "حتى 30 سطراً", "بقعة", "لا في Excel نفسه"], ["/services/sales-analysis", "صفحة واحدة", "4,351", "ليست استشارة مالية"], ["/services/contractor-bill", "حتى 30 بنداً", "22,856", "لا نعد بأن نجد فرقاً"]] as const) {
      state.at = at;
      const { container } = render(<ServiceOffer />), text = container.querySelector("main")?.textContent ?? "";
      for (const part of [limit, sample, honest, "كامل المبلغ قبل بدء التنفيذ"]) expect(text, `${at} ${part}`).toContain(part);
      expect(text, at).toMatch(/مختلق|من صنعنا|صنعناها/);
      expect(form(container).querySelector('input[type="radio"], input[type="file"]'), at).toBeNull();
      cleanup();
    }
  });

  it("the company profile: 344 everywhere, this kind only, both samples open slide by slide, each with the figure we asked about", () => {
    const { container } = render(<ServiceProfile />);
    expect(Array.from(container.querySelectorAll("[data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["344", "344"]);
    expect(container.querySelector("main")?.textContent).not.toMatch(/مدرب|معلم|درس |ملاحظات للمتحدث/);
    expect(container.querySelector("[data-checks]")?.textContent).toMatch(/سارية للمصنع.*الشريحة 9/);
    expect(container.querySelectorAll(".fl-strip button")).toHaveLength(10); // every slide of the file
    fireEvent.click(container.querySelectorAll(".dx-tabs button")[1]); expect(container.querySelectorAll(".fl-strip button")).toHaveLength(9); fireEvent.click(container.querySelectorAll(".fl-strip button")[5]);
    expect(container.querySelector(".fl-deck figure img")?.getAttribute("src")).toBe("/store/samples/profiles/rental-06.webp");
    expect(container.querySelector(".fl-deck figcaption")?.textContent).toBe("شريحة 6: مثال بالأرقام");
    expect(container.querySelector("[data-checks]")?.textContent).toContain("الشريحة 7");
    for (const src of Array.from(container.querySelectorAll(".fl-strip img, .fl-deck .sl-ctas a")).map(at => at.getAttribute("src") ?? at.getAttribute("href"))) expect(existsSync(`client/public${src}`), String(src)).toBe(true);
    expect(container.querySelector("[data-honest]")?.textContent).toContain("كامل المبلغ قبل بدء التنفيذ");
    fireEvent.click(container.querySelector('[data-cta="order-this"]')!);
    expect(form(container).querySelector(".sv-chosen")?.textContent).toMatch(/ملف تعريفي لشركة.*344.*شامل الضريبة.*4 أيام عمل/);
  });

  it("product pictures: 79 for one product leads, 249 for four stands small under it, and each of the three samples shows its photo, its message and its three pictures (once the launch price is over)", () => {
    launchOver();
    const { container } = render(<ServiceProductPictures />);
    const figures = (where: string) => Array.from(container.querySelectorAll(`${where} [data-flat] b`)).map(price => price.textContent?.replace(/\D/g, ""));
    expect(figures(".sv-top")).toEqual(["79"]); expect(figures('[data-service-price="PRODUCT_PICTURES"]')).toEqual(["79", "249"]);
    expect(container.querySelector(".sv-top [data-more]")?.textContent).toMatch(/أربعة منتجات لمتجر واحد.*249.*شامل الضريبة/);
    for (const [index, product, price] of [[0, "clutch", "145"], [1, "honey", "160"], [2, "shoes", "75"]] as const) {
      fireEvent.click(container.querySelectorAll(".dx-tabs button")[index]);
      const sources = Array.from(container.querySelectorAll('[data-sample="product-pictures"] img')).map(image => image.getAttribute("src"));
      expect(sources).toEqual(["before", "store", "post", "offer"].map(kind => `/store/samples/product-pictures/${product}-${kind}.webp`));
      for (const file of sources) expect(existsSync(`client/public${file}`), String(file)).toBe(true);
      expect(container.querySelector("blockquote")?.textContent).toContain(price);
    }
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[1]);
    expect(form(container).querySelector(".sv-chosen")?.textContent).toMatch(/صور أربعة منتجات.*249.*شامل الضريبة.*3 أيام عمل/);
    const honest = container.querySelector("[data-honest]")?.textContent ?? "";
    for (const part of ["لا نضيف إليه شيئاً، ولا نخفي عيباً فيه", "لا نعد بمبيعات", "لمتاجر مختلقة", "كامل المبلغ قبل بدء التنفيذ"]) expect(honest).toContain(part);
  });

  it("the shop assistant: both speeds at their approved totals, up to 35 answers, the platform checked before any payment, and what was not tried yet said plainly", () => {
    const { container } = render(<ServiceShopAssistant />);
    for (const where of [".sv-top", '[data-service-price="AI_SUPPORT"]']) expect(Array.from(container.querySelectorAll(`${where} [data-flat] b`)).map(price => price.textContent?.replace(/[^\d.]/g, ""))).toEqual(["1286.85", "1539.85"]);
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[1]);
    expect(form(container).querySelector(".sv-chosen")?.textContent).toMatch(/مستعجل.*1,539\.85.*3 أيام عمل/);
    expect(container.querySelector(".sv-terms")?.textContent).toContain("مستعجل خلال 3 أيام عمل"); expect(container.textContent).not.toContain("لا يوجد طلب مستعجل");
    expect(container.querySelector('[data-service-item="AI_SUPPORT"]')?.textContent).toMatch(/حتى 35 جواباً/); expect(container.querySelector("[data-outside]")?.textContent).toContain("الرد داخل واتساب");
    const honest = container.querySelector("[data-honest]")?.textContent ?? "";
    for (const part of ["وإن لم تقبله فلا تدفع شيئاً", "لم نجرّبه بعد على جوال في اليد", "والإحالة إلى واتساب لم نجرّبها بعد", "بالعربية فقط", "كامل المبلغ قبل بدء التنفيذ"]) expect(honest).toContain(part);
    expect(container.textContent).not.toMatch(/\d+\s*[%٪]|أفضل من/);
  });

  it("the booking app: 2,563.35 at one speed, 3 screens at most, no online payment, and the sample is said to keep bookings on the visitor's own device", () => {
    const { container } = render(<ServiceBookingApp />);
    expect(Array.from(container.querySelectorAll("[data-flat] b")).map(price => price.textContent?.replace(/[^\d.]/g, ""))).toEqual(["2563.35", "2563.35"]);
    expect(form(container).querySelector(".sv-chosen")?.textContent).toMatch(/حتى 3 شاشات.*10 أيام عمل/);
    expect(container.textContent).toContain("لا يوجد طلب مستعجل لهذه الخدمة الآن");
    expect(container.querySelector("[data-outside]")?.textContent).toMatch(/خارج السعر.*الدفع الإلكتروني.*تقويم العطل/);
    const honest = container.querySelector("[data-honest]")?.textContent ?? "";
    for (const part of ["ثلاث شاشات على الأكثر", "لا دفع إلكتروني فيه", "يحفظ الحجز على جهازك فقط", "كامل المبلغ قبل بدء التنفيذ"]) expect(honest).toContain(part);
  });

  it("the two samples a visitor opens run under the store's own security policy: no script inside the page, nothing fetched from elsewhere, a way back, and said to be made up", () => {
    for (const [Page, path, back] of [[ServiceShopAssistant, ASSISTANT_SAMPLE, "/services/shop-assistant"], [ServiceBookingApp, BOOKING_SAMPLE, "/services/booking-app"]] as const) {
      const { container } = render(<Page />);
      expect(container.querySelector('[data-cta="try-sample"]')?.getAttribute("href")).toBe(path);
      const html = readFileSync(`client/public${path}`, "utf8"), script = html.match(/<script src="([^"]+)" defer><\/script>/)![1], code = readFileSync(`client/public${script}`, "utf8");
      expect(html.match(/<script/g)).toHaveLength(1); expect(html).not.toMatch(/ on[a-z]+="/); expect(html).toContain('name="robots" content="noindex"');
      expect(`${html}${code}`).not.toMatch(/fetch\(|XMLHttpRequest|(?:src|href)="https?:/); expect(`${html}${code}`).toContain(back); expect(`${html}${code}`).toMatch(/مختلق/);
      cleanup();
    }
  });

  it("no page of the first three promises WhatsApp or a call as the way we answer", () => {
    for (const Page of [ServiceCv, ServiceProfile, ServiceVideoAd]) for (const language of LANGUAGES) {
      state.language = language;
      const { container } = render(<Page />), text = `${container.querySelector(".sv-hero")?.textContent} ${container.querySelector(".sv-how")?.textContent} ${form(container).textContent}`;
      if (Page !== ServiceVideoAd) expect(container.textContent, language).not.toMatch(/واتساب|whatsapp|واٹس/i);
      expect(text, language).not.toMatch(/على واتساب|on whatsapp|واٹس ایپ پر|بالاتصال|by phone/i);
      cleanup();
    }
  });

  it("once open, each stands among the services that can be ordered, before those in development, and the company profile keeps its own place", () => {
    expect(LEAD_SERVICES.map(lead => lead.id)).toEqual(["shop-website", "month-content", "month-plan", "marketing-employee", "ad-videos", "motion-video", "made-for-you", "invitations", "menu", "cv", "deck-from-files", "ai-agent", "ai-reading", "product-pictures", "small-table", "documents", "sales-answer", "branch-closing", "automation", "small-claim", "dashboards", "presentations", "shop-assistant", "booking-app"]);
    expect(LEAD_SOON).toEqual([]);
    expect(LEAD_SERVICES.find(lead => lead.id === "presentations")).toMatchObject({ ai: "COMPANY_PROFILES", path: "/services/company-profile" });
    expect(LEAD_SERVICES.find(lead => lead.id === "deck-from-files")).toMatchObject({ ai: "PRESENTATIONS", path: "/services/presentations" });
    for (const path of ["/services/video-ad", "/services/company-profile", "/services/cv", "/services/product-pictures", "/services/shop-assistant", "/services/booking-app", "/services/month-plan", "/services/marketing-employee", "/services/invitations"]) expect(SAMPLE_PAGE_PATHS).toContain(path);
  });

  it("every picture and file on the pages is there, in the three languages, and no Arabic is left on the English pages", () => {
    for (const [Page, at] of [[ServiceCv, ""], [ServiceProfile, ""], [ServiceVideoAd, ""], [ServiceProductPictures, ""], [ServiceShopAssistant, ""], [ServiceBookingApp, ""], [ServiceOffer, "/services/invoices-to-table"], [ServiceOffer, "/services/sales-analysis"], [ServiceOffer, "/services/contractor-bill"], [ServiceSite, "/services/shop-website"], [ServicePlan, "/services/month-plan"], [ServiceStaff, "/services/marketing-employee"], [ServiceInvite, "/services/invitations"], [ServiceMotion, "/services/motion-video"], [ServiceMadeForYou, "/services/made-for-you"], [ServiceMenu, "/services/menu"], [ServiceAgent, "/services/ai-agent"], [ServiceReading, "/services/ai-reading"], [ServiceDeck, "/services/presentations"], [ServiceMonth, "/services/month-content"]] as const) for (const language of LANGUAGES) {
      state.language = language; state.at = at;
      const { container } = render(<Page />);
      for (const tab of [0, 1]) {
        const button = container.querySelectorAll(".dx-tabs button")[tab]; if (button) fireEvent.click(button);
        const files = Array.from(container.querySelectorAll('#sample [href^="/store/"], #sample [src^="/store/"]')).map(node => node.getAttribute("href") ?? node.getAttribute("src")!);
        expect(files.length).toBeGreaterThan(at ? 0 : 1);
        for (const file of files) expect(existsSync(`client/public${file}`), file).toBe(true);
      }
      if (language === "en") expect(container.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
      cleanup();
    }
  });
});
