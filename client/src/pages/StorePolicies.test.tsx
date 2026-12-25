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
    expect(container.querySelectorAll("[data-policy]")).toHaveLength(5); // the three of 2026-12-23, then delivery and complaints (2026-12-24); terms of sale wait for the seller's name
    for (const phrase of ["Moyasar", "البطاقة نفسها", "30 دقيقة", "مدى", "بوابة الدفع", "البريد أدناه"]) expect(text).not.toContain(phrase);
  });
  it("shows the approved delivery and complaint sections, with the services payment line word for word (online through Moyasar only, no bank transfer: owner, 2026-12-25 00:18), and never the «being activated» line before the request is sent (owner, 2026-12-24)", () => {
    state.seller = { data: { name: null, cr: null, vat: null, email: null, phone: null }, isSuccess: true, isError: false };
    const text = render(<StorePolicies />).container.textContent ?? "";
    for (const phrase of ["التسليم", "الشكاوى", "تُدفع الخدمات المنفّذة إلكترونياً عبر ميسر بعد تفعيل الدفع. نتفق كتابياً على نطاق العمل وموعد التسليم قبل الدفع، ويبدأ العمل بعد تأكيد الدفع واستلام ملفاتك.", "خلال يوم عمل واحد"]) expect(text).toContain(phrase);
    for (const phrase of ["قيد التفعيل", "الدفع بالبطاقة عبر ميسر", "تحويل بنكي", "حساب البائع", "SA84", "IBAN", "آيبان", "استفسار", "بالريال السعودي"]) expect(text).not.toContain(phrase);
  });
  it("NEGATIVE: the terms of sale, which name «the seller above», never show beside an empty seller: not before the details arrive, not without a name", () => {
    for (const seller of [{ data: undefined, isSuccess: false, isError: false }, { data: { name: null, cr: null, vat: null, email: null, phone: null }, isSuccess: true, isError: false }, { data: undefined, isSuccess: false, isError: true }]) {
      state.seller = seller;
      const text = render(<StorePolicies />).container.textContent ?? "";
      expect(text).not.toContain("شروط البيع");
      expect(text).not.toContain("البائع المذكور أعلاه");
      cleanup();
    }
  });
  it("once the owner's seller name has arrived, the terms of sale show under it", () => {
    state.seller = { data: { name: "شركة اختبار (للاختبار فقط)", cr: null, vat: null, email: null, phone: null }, isSuccess: true, isError: false };
    const { container } = render(<StorePolicies />);
    expect(container.querySelector("[data-seller]")?.textContent).toContain("شركة اختبار (للاختبار فقط)");
    expect(container.textContent).toContain("البائع المذكور أعلاه هو المسؤول عن البيع وخدمة العملاء وحل أي خلاف.");
    expect(container.querySelectorAll("[data-policy]")).toHaveLength(6);
  });
  it("NEGATIVE: no language of the policies offers a bank transfer: services are paid online through Moyasar only (owner, 2026-12-25 00:18)", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync("client/src/pages/StorePolicies.tsx", "utf8");
    for (const phrase of ["تحويل بنكي", "bank transfer", "بینک ٹرانسفر", "IBAN"]) expect(source).not.toContain(phrase);
    for (const phrase of ["تُدفع الخدمات المنفّذة إلكترونياً عبر ميسر", "paid online through Moyasar", "میسر کے ذریعے آن لائن"]) expect(source).toContain(phrase);
  });
});
