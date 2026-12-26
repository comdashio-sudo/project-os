// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur", mutate: vi.fn(), isSuccess: false, error: null as null | { message: string } }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("wouter", () => ({ useLocation: () => ["/products/zero-data-entry", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { lead: { useMutation: () => ({ mutate: state.mutate, isPending: false, isSuccess: state.isSuccess, error: state.error }) } } } }));
import { LeadForm } from "./LeadForm";

afterEach(() => { cleanup(); state.mutate.mockClear(); state.language = "ar"; state.isSuccess = false; state.error = null; });

describe("the request-contact form (coordinator's order 2026-12-23)", () => {
  it("an error already shown changes language with the page (language check 2026-12-23), and a number with any country code is accepted", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<LeadForm product="ZERO_DATA_ENTRY" />);
    await user.click(screen.getByRole("button", { name: "أرسل طلب التواصل" }));
    expect(screen.getByText("اكتب اسمك (حرفان على الأقل).")).toBeTruthy();
    state.language = "en";
    rerender(<LeadForm product="ZERO_DATA_ENTRY" />);
    expect(screen.getByText("Enter your name (at least two letters).")).toBeTruthy();
    expect(screen.queryByText("اكتب اسمك (حرفان على الأقل).")).toBeNull();
    await user.type(screen.getByLabelText(/^Name/), "Sam");
    await user.type(screen.getByLabelText(/^Mobile/), "+44 7700 900123");
    await user.click(screen.getByRole("button", { name: /Send/ }));
    expect(state.mutate).toHaveBeenCalledTimes(1);
  });

  it("asks for a name and a valid number before it sends anything", async () => {
    const user = userEvent.setup();
    render(<LeadForm product="ZERO_DATA_ENTRY" />);
    await user.click(screen.getByRole("button", { name: "أرسل طلب التواصل" }));
    expect(state.mutate).not.toHaveBeenCalled();
    expect(screen.getByText("اكتب اسمك (حرفان على الأقل).")).toBeTruthy();
    expect(screen.getByText("اكتب رقم جوال صحيحاً مع رمز الدولة، مثل \u2066+966 5x xxx xxxx\u2069 أو \u2066+44 7xxx xxxxxx\u2069.")).toBeTruthy();
  });

  it.each([
    ["ar", "أرسل طلب التواصل", /^الاسم/, /^رقم الجوال/, ["اكتب اسمك (حرفان على الأقل).", "اكتب رقم جوال صحيحاً"]],
    ["en", "Send the request", /^Name/, /^Mobile/, ["Enter your name (at least two letters).", "Enter a valid mobile number"]],
    ["ur", "درخواست بھیجیں", /^نام/, /^موبائل/, ["اپنا نام لکھیں (کم از کم دو حروف)۔", "درست موبائل نمبر لکھیں"]],
  ] as const)("a refused press takes the visitor to the first missing field, with its words beside it (%s)", async (language, send, name, phone, words) => {
    state.language = language;
    const seen: Element[] = [], before = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) { seen.push(this); };
    const user = userEvent.setup();
    render(<LeadForm product="ZERO_DATA_ENTRY" />);
    expect(seen).toEqual([]); // opening the page moves nothing
    const at = async (label: RegExp, says: string) => { await user.click(screen.getByRole("button", { name: send })); const field = screen.getByLabelText(label); expect(document.activeElement).toBe(field); expect(seen.at(-1)).toBe(field); expect((field.getAttribute("aria-describedby") ?? "").split(" ").map(id => document.getElementById(id)?.textContent).join(" ")).toContain(says); };
    await at(name, words[0]);
    await user.type(screen.getByLabelText(name), "Sam"); await at(phone, words[1]);
    expect(state.mutate).not.toHaveBeenCalled();
    Element.prototype.scrollIntoView = before;
  });

  it("sends the name, the number, the product and the page, with the hidden field empty", async () => {
    const user = userEvent.setup();
    render(<LeadForm product="ZERO_DATA_ENTRY" />);
    await user.type(screen.getByLabelText(/^الاسم/), "أحمد");
    await user.type(screen.getByLabelText(/رقم الجوال/), "055 123 4567");
    await user.click(screen.getByRole("button", { name: "أرسل طلب التواصل" }));
    expect(state.mutate).toHaveBeenCalledWith(expect.objectContaining({ name: "أحمد", phone: "055 123 4567", product: "ZERO_DATA_ENTRY", page: "/products/zero-data-entry", website: "", language: "ar" }));
  });

  it("takes a number typed in Arabic digits, as an Arabic keyboard gives it, and sends it in 0-9 (seen live 2026-12-26: it was refused)", async () => {
    const user = userEvent.setup();
    render(<LeadForm product="ZERO_DATA_ENTRY" />);
    await user.type(screen.getByLabelText(/^الاسم/), "أحمد");
    await user.type(screen.getByLabelText(/رقم الجوال/), "٠٥٠ ٠٠٠ ٠١٠١");
    await user.click(screen.getByRole("button", { name: "أرسل طلب التواصل" }));
    expect(state.mutate).toHaveBeenCalledWith(expect.objectContaining({ phone: "050 000 0101" }));
  });

  it("keeps TikTok as the second way, says what the data is for, and hides the bot field from people", () => {
    const { container } = render(<LeadForm product="STORE" />);
    expect((container.querySelector('[data-cta="contact-tiktok"]') as HTMLAnchorElement).href).toBe("https://www.tiktok.com/@dashio.sa");
    expect(container.textContent).toContain("نستعمل الاسم والرقم للتواصل معك بخصوص هذا الطلب فقط");
    const trap = container.querySelector(".sl-lead-trap") as HTMLElement;
    expect(trap.getAttribute("aria-hidden")).toBe("true");
    expect(trap.querySelector("input")?.tabIndex).toBe(-1);
  });

  it("on a tool that is open and not yet sold, promises to tell when the sale opens, not the tool", () => {
    const { container } = render(<LeadForm product="COLLECTIONS" saleClosed />);
    expect(container.querySelector(".sl-lead-line")?.textContent).toBe("اترك اسمك ورقمك، ونخبرك على واتساب أو بالاتصال حين يُفتح البيع.");
  });

  it("thanks the visitor in English once the request arrived, and says plainly when it did not", () => {
    state.language = "en"; state.isSuccess = true;
    const { container, rerender } = render(<LeadForm product="STORE" />);
    expect(container.querySelector('[data-lead="sent"]')?.textContent).toContain("Your request arrived");
    state.isSuccess = false; state.error = { message: "PROJECT_OS_STORE_LEAD_NOT_SENT" };
    rerender(<LeadForm product="STORE" />);
    expect(container.querySelector('[data-lead="failed"]')?.textContent).toContain("Message us on TikTok");
  });
});
