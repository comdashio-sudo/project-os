// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => ["/services/invoice-reminders", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) } } } }));
import ServiceAutomation from "./ServiceAutomation";

afterEach(() => { cleanup(); state.language = "ar"; });

describe("one repeated job, automated, on its own page (owner, 2026-12-25)", () => {
  it("opens on a morning of three reminders, each with its own invoice, and the owner's summary names what was left to them", () => {
    const { container } = render(<ServiceAutomation />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    const letters = Array.from(container.querySelectorAll(".rm-mails li")).map(node => node.textContent ?? "");
    expect(letters).toHaveLength(3);
    expect(letters.join(" ")).toMatch(/INV-1016 بمبلغ 1,370 ريال تأخرت 7 أيام/);
    expect(container.querySelector(".rm-sum")?.textContent).toMatch(/INV-1018: بلا بريد.*INV-1044: مكتوبة مرتين/);
  });

  it("a quiet morning says so; the mornings move one by one between the first and the last", () => {
    const { container } = render(<ServiceAutomation />);
    fireEvent.click(container.querySelectorAll(".dx-tabs button")[1]);
    expect(container.querySelectorAll(".rm-mails li")).toHaveLength(0);
    expect(container.querySelector(".rm-none")?.textContent).toContain("لم تُرسل رسالة");
    const before = container.querySelector(".db-month b")?.textContent;
    fireEvent.click(container.querySelectorAll(".db-month button")[1]);
    expect(container.querySelector(".db-month b")?.textContent).not.toBe(before);
  });

  it("holds one task and a whole workflow at their approved prices, opens the register, and says how the sample ran", () => {
    const { container } = render(<ServiceAutomation />);
    const boxes = Array.from(container.querySelectorAll(".sv-buy")).map(box => box.textContent ?? "");
    [["419", "499"], ["1,119", "1,339"]].forEach((prices, index) => { for (const price of prices) expect(boxes[index], price).toContain(price); });
    expect(container.querySelector('[data-order="form"] .sv-chosen')?.textContent).toContain("419");
    expect(container.querySelector('[data-cta="open-sample"]')?.getAttribute("href")).toBe("/store/samples/invoice-register.xlsx");
    expect(container.querySelector("[data-sample] figcaption")?.textContent).toMatch(/مختلقة.*لم تصل رسالة إلى أحد/);
    expect(container.querySelector(".dx-honest")?.textContent).toContain("ولم نشغّلها بعد داخل Google نفسه");
    // not tried inside Google yet: the opening leads with Excel and says the buyer's own job is tried on a copy first
    expect(container.querySelector(".sl-lead")?.textContent).toMatch(/^فواتير مورديك في ملف Excel.*لم نشغّله بعد داخل حساب حقيقي.*نجرّبه على نسخة من ملفك قبل أن تستخدمه/);
    // and on each of the two paid cards, before its own order button (critic 19, 2027-01-01)
    const cards = Array.from(container.querySelectorAll("[data-service-item]")); expect(cards).toHaveLength(2);
    for (const card of cards) expect(card.querySelector("[data-condition]")?.textContent).toContain("لم يعمل بعد داخل حساب Google حقيقي");
  });

  it("the suppliers' invoices come first after the opening: made-up files, what it was not tried on, who needs less, and one press orders the whole workflow", () => {
    const { container } = render(<ServiceAutomation />);
    expect(Array.from(container.querySelectorAll("main [data-section]")).map(node => node.getAttribute("data-section")).slice(0, 2)).toEqual(["service-hero", "supplier-invoices"]);
    const box = container.querySelector('[data-section="supplier-invoices"]')!;
    expect(box.querySelector("img")?.getAttribute("src")).toBe("/store/samples/before-after/invoices-ar.webp");
    for (const words of ["مختلقة", "41 فاتورة", "240 فاتورة", "وضعنا هذه الأخطاء بأنفسنا", "لا الورق المصوّر", "ولا على ويندوز"]) expect(box.textContent, words).toContain(words);
    expect(box.textContent).not.toMatch(/ساع|دقيق|أفضل من/); // no time saved and no comparison is promised
    expect(box.querySelector("[data-fits] a")?.getAttribute("href")).toBe("/services/documents-to-excel");
    expect(box.querySelector('[data-cta="second-example"]')?.getAttribute("href")).toBe("/services/automation#month-match");
    expect(box.querySelector('[data-cta="open-invoices-report"]')?.getAttribute("href")).toBe("/store/samples/supplier-invoices-report.xlsx");
    fireEvent.click(box.querySelector('[data-cta="order-invoices"]')!);
    expect(container.querySelector('[data-order="form"] .sv-chosen')?.textContent).toContain("1,119");
  });

  it("no Arabic on the English page", () => {
    state.language = "en";
    const { container } = render(<ServiceAutomation />);
    expect(container.querySelector("main")?.textContent).not.toMatch(/[\u0600-\u06FF]/);
  });
});
