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
  it("shows the seller's details from the owner's settings, and «not published yet» for one he has not set, never a made-up value", () => {
    state.seller = { data: { name: "شركة اختبار (مختلقة)", cr: null, vat: null, email: "help@example.test", phone: null }, isSuccess: true, isError: false };
    const { container } = render(<StorePolicies />);
    const seller = container.querySelector("[data-seller]") as HTMLElement;
    expect(seller.textContent).toContain("شركة اختبار (مختلقة)");
    expect(seller.textContent).toContain("help@example.test");
    expect(seller.querySelectorAll("[data-unset]")).toHaveLength(3);
    expect(container.textContent).toContain("الاسترداد");
    expect(container.textContent).toContain("خلال يوم عمل واحد");
    expect(container.textContent).toContain("لا يُجدَّد تلقائياً");
    expect(container.textContent).toContain("قبل بدء التنفيذ");
  });
  it("while the details are on their way (and in the copy drawn at build time) holds their place quietly, not «not published yet»", () => {
    state.seller = { data: undefined, isSuccess: false, isError: false };
    const { container } = render(<StorePolicies />);
    expect(container.querySelectorAll("[data-pending]")).toHaveLength(5);
    expect(container.textContent).not.toContain("لم يُنشر بعد");
  });
  it("promises nothing about card payment while the store takes none (PAYMENT.online is false)", () => {
    state.seller = { data: { name: null, cr: null, vat: null, email: null, phone: null }, isSuccess: true, isError: false };
    const { container } = render(<StorePolicies />);
    const text = container.textContent ?? "";
    expect(container.querySelectorAll("[data-policy]")).toHaveLength(3);
    for (const phrase of ["Moyasar", "البطاقة نفسها", "30 دقيقة", "مدى"]) expect(text).not.toContain(phrase);
  });
});
