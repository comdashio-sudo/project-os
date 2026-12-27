// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { existsSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur", mutate: vi.fn(), sent: false }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => ["/services/cv", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: state.mutate, isPending: false, isSuccess: state.sent, error: null }) } } } }));
// as the store will be once the owner opens the three (shared/flatOpen.ts); Services.test.tsx holds the store as it is today
vi.mock("@shared/flatOpen", () => ({ FLAT_OPEN: ["AI_ADS", "COMPANY_PROFILES", "CV_WRITING"] }));
import { AI_SERVICES, LEAD_SERVICES, LEAD_SOON, SAMPLE_PAGE_PATHS } from "@shared/storeServices";
import ServiceCv from "./ServiceCv";
import ServiceProfile from "./ServiceProfile";
import ServiceVideoAd from "./ServiceVideoAd";

afterEach(() => { cleanup(); state.language = "ar"; state.sent = false; state.mutate.mockClear(); });
const LANGUAGES = ["ar", "en", "ur"] as const;
const form = (container: HTMLElement) => container.querySelector('[data-order="form"]') as HTMLElement;

describe("the services at one price, each on its own page (owner, 2026-12-26)", () => {
  it("the CV: 79 and 129 with the VAT on the first screen and beside each order button; the one pressed fills the form with the same total and no speed", () => {
    const { container } = render(<ServiceCv />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    for (const where of [".sv-top", '[data-service-price="CV_WRITING"]']) expect(Array.from(container.querySelectorAll(`${where} [data-flat] b`)).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["79", "129"]);
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[1]);
    const chosen = form(container).querySelector(".sv-chosen")?.textContent ?? "";
    for (const part of ["سيرة ذاتية بالعربية والإنجليزية", "129", "شامل الضريبة", "يومان", "المدة من وصول دفعك وإجاباتك"]) expect(chosen).toContain(part);
    expect(chosen).not.toMatch(/\d\.\d|قبل الضريبة|عادي|مستعجل/);
    expect(form(container).querySelector('input[type="radio"], input[type="file"]')).toBeNull();
    expect(form(container).textContent).toContain("لا ترسل رقم الهوية");
  });

  it("sends the choice's own code with no speed, and says after sending what happens next in this service's own words", () => {
    const { container, rerender } = render(<ServiceCv />);
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[0]);
    fireEvent.change(within(form(container)).getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
    fireEvent.change(within(form(container)).getByLabelText(/البريد الإلكتروني/), { target: { value: "buyer@example.com" } });
    fireEvent.change(within(form(container)).getByLabelText(/الوظيفة التي تريدها/), { target: { value: "معلم رياضيات" } });
    fireEvent.click(within(form(container)).getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", email: "buyer@example.com", product: "CV_ONE_LANGUAGE", message: "معلم رياضيات", language: "ar", page: "/services/cv", website: "" });
    state.sent = true; rerender(<ServiceCv />);
    const next = container.querySelector(".sv-next")?.textContent ?? "";
    expect(next).toContain("حتى 10 أسئلة"); expect(next).toContain("لا تحوّل شيئاً قبله");
  });

  it("an order opened from the store's assistant says so in its page line, so it is counted as the assistant's", () => {
    window.history.replaceState(null, "", "/services/cv?from=assistant#order");
    try {
      const { container } = render(<ServiceCv />);
      fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[0]);
      fireEvent.change(within(form(container)).getByLabelText(/^الاسم/), { target: { value: "أحمد" } });
      fireEvent.change(within(form(container)).getByLabelText(/البريد الإلكتروني/), { target: { value: "buyer@example.com" } });
      fireEvent.click(within(form(container)).getByRole("button", { name: "أرسل الطلب" }));
      expect(state.mutate).toHaveBeenCalledWith(expect.objectContaining({ product: "CV_ONE_LANGUAGE", page: "/assistant/services/cv" }));
    } finally { window.history.replaceState(null, "", "/"); }
  });

  it("the CV page keeps its promises small: figures from the buyer, nothing added, no job promised, a lapsed certificate only if they want it, samples invented", () => {
    const { container } = render(<ServiceCv />);
    const honest = container.querySelector("[data-honest]")?.textContent ?? "";
    for (const part of ["من سيرتك القديمة أو من إجاباتك", "لا نضيف خبرة لم تذكرها", "لا تظهر إلا إن أردت", "لا نعد بوظيفة", "ولم نجربها بعد في Microsoft Word"]) expect(honest).toContain(part);
    expect(container.querySelector("#sample")?.textContent).toContain("شخصيتين مختلقتين");
    expect(container.querySelectorAll('[data-sample="cv"] > li')).toHaveLength(3);
    expect(container.textContent).toContain("لا يوجد طلب مستعجل لهذه الخدمة الآن");
  });

  it("the video ad: 99 for one leads the first screen and the form, 249 for three is a line under it, both beside their order buttons, one round for one and two for the three, and a chosen three fills the form with 249", () => {
    const { container } = render(<ServiceVideoAd />);
    const figures = (where: string) => Array.from(container.querySelectorAll(`${where} [data-flat] b`)).map(price => price.textContent?.replace(/\D/g, ""));
    expect(figures(".sv-top")).toEqual(["99"]); expect(figures('[data-service-price="AI_ADS"]')).toEqual(["99", "249"]);
    expect(container.querySelector(".sv-top [data-more]")?.textContent).toMatch(/ثلاثة فيديوهات لمتجر واحد.*249.*شامل الضريبة/);
    expect(form(container).querySelector(".sv-chosen")?.textContent).toMatch(/فيديو إعلاني واحد.*99.*شامل الضريبة/);
    expect(form(container).textContent).toContain("صورة قبل وصورة بعد من شغلك");
    expect(container.querySelector(".sv-terms")?.textContent).toMatch(/جولة واحدة للفيديو الواحد، وجولتان للثلاثة معاً/);
    expect(container.textContent).not.toMatch(/48 ساعة|جولتا تعديل ضمن/);
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[1]);
    expect(form(container).querySelector(".sv-chosen")?.textContent).toMatch(/ثلاثة فيديوهات إعلانية لمتجر واحد.*249.*شامل الضريبة.*3 أيام عمل/);
  });

  it("the video ad's samples: each beside what its seller sent, loaded only on play, with the music's credit, and the page says they are made up and promises no views", () => {
    const { container } = render(<ServiceVideoAd />);
    for (const [index, ad, music] of [[0, "barber", "Start Menu Screen"], [1, "ac-cleaning", "Cat's-Eye Waltz"]] as const) {
      fireEvent.click(container.querySelectorAll(".dx-tabs button")[index]);
      const video = container.querySelector("video")!;
      expect(video.getAttribute("src")).toBe(`/store/samples/ads/${ad}.mp4`); expect(video.getAttribute("preload")).toBe("none"); expect(video.hasAttribute("controls")).toBe(true);
      for (const file of [video.getAttribute("src"), video.getAttribute("poster")]) expect(existsSync(`client/public${file}`), String(file)).toBe(true);
      expect(container.querySelector("[data-example]")?.textContent).toMatch(ad === "barber" ? /صورة توضيحية/ : /مصنوع للعرض/); // what is ours in it, and the page says so
      const credit = container.querySelector(".fl-ad-credit")?.textContent ?? "";
      for (const part of [music, "0xabad1dea", "CC BY 4.0", "مختصرة"]) expect(credit).toContain(part);
    }
    const honest = container.querySelector("[data-honest]")?.textContent ?? "";
    for (const part of ["لا نعد بمشاهدات ولا بمبيعات", "لبائعين مختلقين", "لم ننفذ بعد طلباً لمشترٍ حقيقي"]) expect(honest).toContain(part);
  });

  it("the company profile: 344 everywhere, this kind only, both samples open slide by slide, each with the figure we asked about", () => {
    const { container } = render(<ServiceProfile />);
    expect(Array.from(container.querySelectorAll("[data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["344", "344"]);
    expect(container.querySelector("main")?.textContent).not.toMatch(/مدرب|معلم|درس |ملاحظات للمتحدث/);
    expect(container.querySelector("[data-checks]")?.textContent).toMatch(/12 بعقد شهري و18 حسب الطلب، ومجموعهما 30.*23 منها/);
    fireEvent.click(container.querySelectorAll(".dx-tabs button")[1]); fireEvent.click(container.querySelectorAll(".fl-strip button")[4]);
    expect(container.querySelector(".fl-deck figure img")?.getAttribute("src")).toBe("/store/samples/profiles/maintenance-06.webp");
    expect(container.querySelector(".fl-deck figcaption")?.textContent).toBe("شريحة 6: الفريق");
    expect(container.querySelector("[data-checks]")?.textContent).toContain("ومجموعهم 54");
    fireEvent.click(container.querySelector('[data-cta="order-this"]')!);
    expect(form(container).querySelector(".sv-chosen")?.textContent).toMatch(/ملف تعريفي لشركة.*344.*شامل الضريبة.*4 أيام عمل/);
  });

  it("no page of the three promises WhatsApp or a call as the way we answer", () => {
    for (const Page of [ServiceCv, ServiceProfile, ServiceVideoAd]) for (const language of LANGUAGES) {
      state.language = language;
      const { container } = render(<Page />), text = `${container.querySelector(".sv-hero")?.textContent} ${container.querySelector(".sv-how")?.textContent} ${form(container).textContent}`;
      if (Page !== ServiceVideoAd) expect(container.textContent, language).not.toMatch(/واتساب|whatsapp|واٹس/i);
      expect(text, language).not.toMatch(/على واتساب|on whatsapp|واٹس ایپ پر|بالاتصال|by phone/i);
      cleanup();
    }
  });

  it("once open, each stands among the services that can be ordered, before those in development, and the other decks stay in development", () => {
    expect(LEAD_SERVICES.map(lead => lead.id)).toEqual(["documents", "automation", "dashboards", "ad-videos", "branch-closing", "presentations", "cv"]);
    expect(LEAD_SOON.map(lead => lead.id)).toEqual(["product-pictures"]);
    expect(LEAD_SERVICES.find(lead => lead.id === "presentations")).toMatchObject({ ai: "COMPANY_PROFILES", path: "/services/company-profile" });
    expect(AI_SERVICES.find(item => item.id === "PRESENTATIONS")?.state).toBe("soon");
    for (const path of ["/services/video-ad", "/services/company-profile", "/services/cv"]) expect(SAMPLE_PAGE_PATHS).toContain(path);
  });

  it("every picture and file on the three pages is there, in the three languages, and no Arabic is left on the English pages", () => {
    for (const Page of [ServiceCv, ServiceProfile, ServiceVideoAd]) for (const language of LANGUAGES) {
      state.language = language;
      const { container } = render(<Page />);
      for (const tab of [0, 1]) {
        const button = container.querySelectorAll(".dx-tabs button")[tab]; if (button) fireEvent.click(button);
        const files = Array.from(container.querySelectorAll('#sample [href^="/store/"], #sample [src^="/store/"]')).map(node => node.getAttribute("href") ?? node.getAttribute("src")!);
        expect(files.length).toBeGreaterThan(1);
        for (const file of files) expect(existsSync(`client/public${file}`), file).toBe(true);
      }
      if (language === "en") expect(container.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
      cleanup();
    }
  });
});
