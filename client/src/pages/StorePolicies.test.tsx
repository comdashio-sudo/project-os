// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ seller: { data: undefined as unknown, isSuccess: false, isError: false } }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => null }));
vi.mock("wouter", () => ({ Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { seller: { useQuery: () => state.seller } } } }));
import StorePolicies from "./StorePolicies";

afterEach(cleanup);
describe("the store's policies page (wording approved by the owner, 2026-12-23)", () => {
  it("shows only the seller details the owner has set, nothing at all for the rest, and always the store's TikTok contact", () => {
    state.seller = { data: { name: null, cr: null, vat: null, email: "help@example.test", phone: null }, isSuccess: true, isError: false };
    const { container } = render(<StorePolicies />);
    const seller = container.querySelector("[data-seller]") as HTMLElement;
    expect(seller.querySelectorAll("dt")).toHaveLength(2); // TikTok and the e-mail; no row for the name, CR, VAT number or phone
    expect(seller.textContent).toContain("help@example.test");
    expect(seller.querySelector("[data-contact-tiktok] a")?.getAttribute("href")).toBe("https://www.tiktok.com/@dashio.sa");
    for (const word of ["البائع", "السجل التجاري", "الرقم الضريبي", "AMRASCO", "لم يُنشر بعد"]) expect(seller.textContent).not.toContain(word);
  });
  it("in the copy drawn at build time, before the details arrive, shows the contact and no placeholder", () => {
    state.seller = { data: undefined, isSuccess: false, isError: false };
    const { container } = render(<StorePolicies />);
    expect(container.querySelectorAll("[data-pending]")).toHaveLength(0);
    expect(container.querySelector("[data-seller]")?.querySelectorAll("dt")).toHaveLength(1);
  });
  it("carries the owner's approved refund wording word for word", () => {
    state.seller = { data: { name: null, cr: null, vat: null, email: null, phone: null }, isSuccess: true, isError: false };
    const text = render(<StorePolicies />).container.textContent ?? "";
    for (const phrase of ["خلال يوم عمل واحد", "لا يُجدَّد تلقائياً", "قبل بدء التنفيذ", "سبعة أيام", "بعد أول استعمال", "ولا استرداد بعده إلا إن كان الخلل منا", "جرّب قبل أن تدفع", "من الوسائل أعلاه"]) expect(text).toContain(phrase);
  });
  it("promises nothing about card payment while the store takes none (PAYMENT.online is false)", () => {
    state.seller = { data: { name: null, cr: null, vat: null, email: null, phone: null }, isSuccess: true, isError: false };
    const { container } = render(<StorePolicies />);
    const text = container.textContent ?? "";
    expect(container.querySelectorAll("[data-policy]")).toHaveLength(3);
    for (const phrase of ["Moyasar", "البطاقة نفسها", "30 دقيقة", "مدى", "بوابة الدفع", "البريد أدناه"]) expect(text).not.toContain(phrase);
  });
  it("keeps the terms of sale, delivery and complaint sections, and the «being activated» line, off until their decisions (Moyasar's terms, art. 5 cl. 11)", () => {
    state.seller = { data: { name: null, cr: null, vat: null, email: null, phone: null }, isSuccess: true, isError: false };
    const text = render(<StorePolicies />).container.textContent ?? "";
    for (const phrase of ["شروط البيع", "التسليم", "الشكاوى والاستفسارات", "قيد التفعيل", "عبر ميسر"]) expect(text).not.toContain(phrase);
  });
});
