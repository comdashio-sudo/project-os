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
    // the plans as published on app.tasleemsa.com/pricing (read 2026-12-25 and 2027-01-01): the list price and the set-up fee; never «بعرض سعر»
    for (const price of ["4,000 ريال شهرياً", "6,000 ريال شهرياً", "9,000 ريال شهرياً", "10,000 ريال، وللمستخلصات 15,000"]) expect(tasleem).toContain(price);
    expect(tasleem).not.toContain("بعرض سعر");
    const card = container.querySelector('[data-platform="TASLEEM"]')?.textContent ?? "";
    expect(card).toContain("قبل ضريبة القيمة المضافة 15%");
    expect(card).not.toMatch(/مؤسسين|ديسمبر 2026/); // the founders' price ended on 2026-12-31
    expect(container.textContent).toContain("Money (قيد الاختبار)"); expect(tasleem).not.toMatch(/99 ريالاً|45 ريالاً|113\.85/); // not on sale, so no price of it here
    expect(card).not.toContain("معمول بهما");
    // every price has its total with the 15% VAT beside it, as on the rest of the store (live check, 2026-12-25)
    const numbers = (text: string) => (text.match(/\d[\d,.]*\d/g) ?? []).map(value => Number(value.replace(/,/g, "")));
    for (const language of ["ar", "en", "ur"] as const) {
      cleanup(); state.language = language;
      const rows = Array.from(render(<ForCompanies />).container.querySelectorAll('[data-pricing="TASLEEM"] li'));
      expect(rows, language).toHaveLength(4);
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

  it("sends a quote request with the company, the platform and the team, after checking the e-mail, and the number only if it was left", async () => {
    const user = userEvent.setup();
    render(<ForCompanies />);
    await user.type(screen.getByLabelText(/اسم الشركة/), "شركة البناء");
    await user.type(screen.getByLabelText(/^اسمك/), "سارة");
    await user.type(screen.getByLabelText(/^البريد/), "sara@example.com");
    await user.type(screen.getByLabelText(/^رقم الجوال/), "12");
    await user.click(screen.getByRole("button", { name: "أرسل طلب عرض السعر" }));
    expect(state.quote).not.toHaveBeenCalled();
    await user.clear(screen.getByLabelText(/^رقم الجوال/));
    await user.click(screen.getByRole("radio", { name: "تسليم" }));
    await user.click(screen.getByRole("button", { name: "أرسل طلب عرض السعر" }));
    expect(state.quote).toHaveBeenCalledWith(expect.objectContaining({ platform: "TASLEEM", intent: "quote", company: "شركة البناء", name: "سارة", email: "sara@example.com", teamSize: "11-50", website: "" }), expect.anything());
    expect(state.quote.mock.calls[0][0]).not.toHaveProperty("phone");
  });

  it.each([
    ["ar", "أرسل طلب عرض السعر", [[/^اسم الشركة/, "اكتب اسم الشركة.", "شركة"], [/^اسمك/, "اكتب اسمك (حرفان على الأقل).", "سارة"], [/^البريد/, "اكتب بريداً إلكترونياً صحيحاً", "sara@example.com"], [/^رقم الجوال/, "اكتب رقم جوال صحيحاً", ""]]],
    ["en", "Send the quote request", [[/^Company name/, "Enter the company name.", "Acme"], [/^Your name/, "Enter your name (at least two letters).", "Sara"], [/^E-mail/, "Enter a valid e-mail address", "sara@example.com"], [/^Mobile/, "Enter a valid mobile number", ""]]],
    ["ur", "پیشکش کی درخواست بھیجیں", [[/^کمپنی کا نام/, "کمپنی کا نام لکھیں۔", "Acme"], [/^آپ کا نام/, "اپنا نام لکھیں (کم از کم دو حروف)۔", "Sara"], [/^ای میل/, "درست ای میل لکھیں", "sara@example.com"], [/^موبائل/, "درست موبائل نمبر لکھیں", ""]]],
  ] as const)("a refused press takes the visitor to the first missing field, with its words beside it (%s)", async (language, send, steps) => {
    state.language = language;
    const seen: Element[] = [], before = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) { seen.push(this); };
    const user = userEvent.setup();
    render(<ForCompanies />);
    await user.type(screen.getByLabelText(steps[3][0]), "12"); // wrong too, and the last to be asked for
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
    expect(state.quote).toHaveBeenCalledTimes(1); // the number left empty is no longer in the way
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
