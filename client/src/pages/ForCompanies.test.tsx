// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur", quote: vi.fn(), intent: vi.fn() }));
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
    // every price has its total with the 15% VAT beside it, as on the rest of the store (live check, 2026-12-25)
    const numbers = (text: string) => (text.match(/\d[\d,.]*\d/g) ?? []).map(value => Number(value.replace(/,/g, "")));
    for (const language of ["ar", "en", "ur"] as const) {
      cleanup(); state.language = language;
      const rows = Array.from(render(<ForCompanies />).container.querySelectorAll('[data-pricing="TASLEEM"] li'));
      expect(rows, language).toHaveLength(5);
      for (const row of rows) {
        const line = row.querySelector("b")!, total = line.querySelector("[data-with-vat]")!;
        const after = numbers(total.textContent!), before = numbers(line.textContent!.replace(total.textContent!, ""));
        expect(after.map(value => Math.round(value * 100)), `${language} ${row.textContent}`).toEqual(before.map(value => Math.round(value * 115)));
      }
    }
    cleanup(); state.language = "ar"; const page = render(<ForCompanies />).container;
    expect(page.textContent).toContain("خلال يوم عمل");
    expect(page.textContent).not.toContain("في اليوم نفسه");
    expect(page.querySelector('[data-pricing="DASHIO"]')?.textContent).toContain("بعرض سعر");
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

  it.each([
    ["ar", "أرسل طلب عرض السعر", [[/^اسم الشركة/, "اكتب اسم الشركة.", "شركة"], [/^اسمك/, "اكتب اسمك (حرفان على الأقل).", "سارة"], [/^الجوال أو واتساب/, "اكتب رقم جوال صحيحاً", "0501112222"], [/^البريد/, "اكتب بريداً صحيحاً أو اتركه فارغاً.", ""]]],
    ["en", "Send the quote request", [[/^Company name/, "Enter the company name.", "Acme"], [/^Your name/, "Enter your name (at least two letters).", "Sara"], [/^Mobile/, "Enter a valid mobile number", "0501112222"], [/^E-mail/, "Enter a valid e-mail or leave it empty.", ""]]],
    ["ur", "پیشکش کی درخواست بھیجیں", [[/^کمپنی کا نام/, "کمپنی کا نام لکھیں۔", "Acme"], [/^آپ کا نام/, "اپنا نام لکھیں (کم از کم دو حروف)۔", "Sara"], [/^موبائل/, "درست موبائل نمبر لکھیں", "0501112222"], [/^ای میل/, "درست ای میل لکھیں یا خالی چھوڑیں۔", ""]]],
  ] as const)("a refused press takes the visitor to the first missing field, with its words beside it (%s)", async (language, send, steps) => {
    state.language = language;
    const seen: Element[] = [], before = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) { seen.push(this); };
    const user = userEvent.setup();
    render(<ForCompanies />);
    await user.type(screen.getByLabelText(steps[3][0]), "not an address"); // wrong too, and the last to be asked for
    expect(seen).toEqual([]);
    for (const [label, says, fill] of steps) {
      await user.click(screen.getByRole("button", { name: send }));
      const field = screen.getByLabelText(label);
      expect(document.activeElement).toBe(field); expect(seen.at(-1)).toBe(field);
      expect((field.getAttribute("aria-describedby") ?? "").split(" ").map(id => document.getElementById(id)?.textContent).join(" ")).toContain(says);
      expect(state.quote).not.toHaveBeenCalled();
      await user.clear(field); if (fill) await user.type(field, fill);
    }
    await user.click(screen.getByRole("button", { name: send }));
    expect(state.quote).toHaveBeenCalledTimes(1); // the e-mail left empty is no longer in the way
    Element.prototype.scrollIntoView = before;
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
