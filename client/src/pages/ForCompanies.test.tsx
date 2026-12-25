// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en", quote: vi.fn(), intent: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar", setLanguage: vi.fn(), toggleLanguage: vi.fn() }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => null }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: {
  companyQuote: { useMutation: () => ({ mutate: state.quote, isPending: false, isSuccess: false, error: null }) },
  companyIntent: { useMutation: () => ({ mutate: state.intent }) },
} } }));
import ForCompanies from "./ForCompanies";

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); state.quote.mockClear(); state.intent.mockClear(); state.language = "ar"; });

describe("the companies page (owner's order 2026-12-23)", () => {
  it("shows both platforms with their modules, writes TASLEEM's prices as its own pricing page publishes them, and Money as under test", () => {
    const { container } = render(<ForCompanies />);
    expect(container.querySelector('[data-platform="DASHIO"]')).toBeTruthy();
    const tasleem = container.querySelector('[data-pricing="TASLEEM"]')?.textContent ?? "";
    // the plans as published on app.tasleemsa.com/pricing (read 2026-12-25): the list price, the founders' price beside it, and the set-up fee; never «بعرض سعر»
    for (const price of ["4,000 ريال شهرياً، وللمؤسسين 2,000", "6,000 ريال شهرياً، وللمؤسسين 3,000", "9,000 ريال شهرياً، وللمؤسسين 4,500", "10,000 ريال، وللمستخلصات 15,000"]) expect(tasleem).toContain(price);
    expect(tasleem).not.toContain("بعرض سعر");
    const card = container.querySelector('[data-platform="TASLEEM"]')?.textContent ?? "";
    expect(card).toContain("قبل ضريبة القيمة المضافة 15%");
    expect(card).toContain("31 ديسمبر 2026");
    expect(tasleem).toContain("Money، قيد الاختبار ولا يُباع بعد99 ريالاً شهرياً للمشروع، أو 45 ريالاً للمستخلص");
    expect(card).not.toContain("معمول بهما");
    expect(container.querySelector('[data-pricing="DASHIO"]')?.textContent).toContain("بعرض سعر");
  });

  it("sends a quote request with the company, the platform and the team, after checking the number", async () => {
    const user = userEvent.setup();
    render(<ForCompanies />);
    await user.type(screen.getByLabelText(/اسم الشركة/), "شركة البناء");
    await user.type(screen.getByLabelText(/^اسمك/), "سارة");
    await user.type(screen.getByLabelText(/الجوال أو واتساب/), "12");
    await user.click(screen.getByRole("button", { name: "أرسل طلب عرض السعر" }));
    expect(state.quote).not.toHaveBeenCalled();
    await user.clear(screen.getByLabelText(/الجوال أو واتساب/));
    await user.type(screen.getByLabelText(/الجوال أو واتساب/), "0501112222");
    await user.click(screen.getByRole("radio", { name: "تسليم" }));
    await user.click(screen.getByRole("button", { name: "أرسل طلب عرض السعر" }));
    expect(state.quote).toHaveBeenCalledWith(expect.objectContaining({ platform: "TASLEEM", intent: "quote", company: "شركة البناء", name: "سارة", phone: "0501112222", teamSize: "11-50", website: "" }), expect.anything());
  });

  it("tells the owner once when the same browser opens the companies prices a second time, with nothing personal", () => {
    render(<ForCompanies />);
    expect(state.intent).not.toHaveBeenCalled();
    cleanup();
    render(<ForCompanies />);
    expect(state.intent).toHaveBeenCalledWith({ signal: "pricing_repeat", views: 2, language: "ar" });
    cleanup();
    render(<ForCompanies />);
    expect(state.intent).toHaveBeenCalledTimes(1);
  });

  it("tells the owner once when the form was started and the page left unsent", async () => {
    const user = userEvent.setup();
    render(<ForCompanies />);
    await user.type(screen.getByLabelText(/اسم الشركة/), "ش");
    window.dispatchEvent(new Event("pagehide"));
    window.dispatchEvent(new Event("pagehide"));
    expect(state.intent).toHaveBeenCalledWith({ signal: "form_abandoned", language: "ar" });
    expect(state.intent).toHaveBeenCalledTimes(1);
  });
});
