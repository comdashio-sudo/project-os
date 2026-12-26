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
import ServiceCv from "./ServiceCv";
import ServiceDecks from "./ServiceDecks";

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
    fireEvent.change(within(form(container)).getByLabelText(/رقم الجوال/), { target: { value: "٠٥٠٠٠٠٠١٠١" } });
    fireEvent.change(within(form(container)).getByLabelText(/الوظيفة التي تريدها/), { target: { value: "معلم رياضيات" } });
    fireEvent.click(within(form(container)).getByRole("button", { name: "أرسل الطلب" }));
    expect(state.mutate).toHaveBeenCalledWith({ name: "أحمد", phone: "0500000101", product: "CV_ONE_LANGUAGE", message: "معلم رياضيات", language: "ar", page: "/services/cv", website: "" });
    state.sent = true; rerender(<ServiceCv />);
    const next = container.querySelector(".sv-next")?.textContent ?? "";
    expect(next).toContain("حتى 10 أسئلة"); expect(next).toContain("لا تحوّل شيئاً قبله");
  });

  it("the CV page keeps its promises small: figures from the buyer, nothing added, no job promised, a lapsed certificate only if they want it, samples invented", () => {
    const { container } = render(<ServiceCv />);
    const honest = container.querySelector("[data-honest]")?.textContent ?? "";
    for (const part of ["من سيرتك القديمة أو من إجاباتك", "لا نضيف خبرة لم تذكرها", "لا تظهر إلا إن أردت", "لا نعد بوظيفة", "ثلاث سير", "ولم نجربها بعد في Microsoft Word"]) expect(honest).toContain(part);
    expect(container.querySelector("#sample")?.textContent).toContain("شخصيتين مختلقتين");
    expect(container.querySelectorAll('[data-sample="cv"] > li')).toHaveLength(3);
    expect(container.textContent).toContain("لا يوجد طلب مستعجل لهذه الخدمة الآن");
  });

  it("the decks: 344 everywhere, two kinds only, both samples open slide by slide, and the figures check is shown on the sample", () => {
    const { container } = render(<ServiceDecks />);
    expect(Array.from(container.querySelectorAll("[data-flat] b")).map(price => price.textContent?.replace(/\D/g, ""))).toEqual(["344", "344", "344"]);
    expect(container.querySelector("main")?.textContent).not.toMatch(/مدرب|معلم|درس |دورة/);
    fireEvent.click(container.querySelectorAll(".dx-tabs button")[1]); fireEvent.click(container.querySelectorAll(".fl-strip button")[2]);
    expect(container.querySelector(".fl-deck figure img")?.getAttribute("src")).toBe("/store/samples/decks/investor-05.webp");
    expect(container.querySelector(".fl-deck figcaption")?.textContent).toBe("شريحة 5: المبيعات كل ربع");
    expect(container.querySelectorAll("[data-checks] > li")).toHaveLength(2);
    fireEvent.click(container.querySelectorAll('[data-cta="order-this"]')[1]);
    expect(form(container).querySelector(".sv-chosen")?.textContent).toMatch(/عرض للمستثمرين.*344.*شامل الضريبة.*4 أيام عمل/);
  });

  it("every picture and file on both pages is there, in the three languages, and no Arabic is left on the English pages", () => {
    for (const Page of [ServiceCv, ServiceDecks]) for (const language of LANGUAGES) {
      state.language = language;
      const { container } = render(<Page />);
      for (const tab of [0, 1]) {
        const button = container.querySelectorAll(".dx-tabs button")[tab]; if (button) fireEvent.click(button);
        const files = Array.from(container.querySelectorAll('#sample [href^="/store/"], #sample [src^="/store/"]')).map(node => node.getAttribute("href") ?? node.getAttribute("src")!);
        expect(files.length).toBeGreaterThan(3);
        for (const file of files) expect(existsSync(`client/public${file}`), file).toBe(true);
      }
      if (language === "en") expect(container.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
      cleanup();
    }
  });
});
