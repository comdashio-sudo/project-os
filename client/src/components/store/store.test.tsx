// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ storefront: null as unknown, quote: null as unknown, mutate: vi.fn(), cardMutate: vi.fn(), language: "ar" as "ar" | "en", mode: "test" as "test" | "bank_transfer" | "moyasar", bank: null as null | { iban: string; holder: string; bankName: string | null } }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
const leadMutation = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null as null | { message: string } }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { lead: { useMutation: () => leadMutation },
  storefront: { useQuery: () => ({ data: state.storefront, isLoading: false }) },
  quote: { useQuery: () => ({ data: state.quote, refetch: vi.fn() }) },
  paymentMode: { useQuery: () => ({ data: { mode: state.mode, bank: state.bank } }) },
  testCheckout: { useMutation: () => ({ mutate: state.mutate, isPending: false, data: undefined, error: null }) },
  moyasarStart: { useMutation: () => ({ mutate: state.cardMutate, isPending: false, data: undefined, error: null }) },
} } }));
import { StorePrices } from "./StorePrices";
import { CheckoutPanel } from "./CheckoutPanel";

afterEach(() => { cleanup(); state.mutate.mockClear(); state.cardMutate.mockClear(); state.language = "ar"; state.mode = "test"; state.bank = null; });

describe("the store's prices and checkout (D126-STORE)", () => {
  it("shows the server's price before VAT with its VAT, and an offer with the original price struck through and the seats left", () => {
    state.storefront = { vatPercent: 15, items: [
      { sku: "DOCS_EMPLOYEE", name: { ar: "موظف المستندات", en: "The documents employee" }, unit: "month", amountHalalas: 9900, vatHalalas: 1485, tools: [], offer: null },
      { sku: "INVEST", name: { ar: "محلل الجدوى", en: "The feasibility analyst" }, unit: "month", amountHalalas: 9900, vatHalalas: 1485, tools: [],
        offer: { id: "o1", title: { ar: "عرض الإطلاق", en: "Launch offer" }, kind: "percent", value: 20, endsAt: "2026-12-31T20:00:00.000Z", netHalalas: 7920, netVatHalalas: 1188, seatsLeft: 3 } },
      { sku: "P6_MEDIUM", name: { ar: "جدول P6 متوسط", en: "Medium P6" }, unit: "service", amountHalalas: null, vatHalalas: null, tools: [], offer: null },
    ] };
    const { container } = render(<StorePrices />);
    const docs = container.querySelector('[data-price="DOCS_EMPLOYEE"]') as HTMLElement;
    expect(docs.textContent).toContain("99");
    expect(docs.textContent).toContain("14.85");
    const invest = container.querySelector('[data-price="INVEST"]') as HTMLElement;
    expect(invest.querySelector("[data-net]")?.textContent).toContain("79.20");
    expect(invest.querySelector("s[data-was]")?.textContent).toContain("99");
    expect(invest.querySelector("[data-seats]")?.textContent).toBe("بقي 3 مقاعد");
    expect((container.querySelector('[data-price="P6_MEDIUM"]') as HTMLElement).textContent).toContain("عرض سعر");
  });

  it("charges only what the server quotes; the consent box starts unticked and is sent as the buyer leaves it", async () => {
    state.language = "en";
    state.quote = { sku: "INVEST", unit: "month", listHalalas: 9900, discountHalalas: 1980, netHalalas: 7920, vatHalalas: 1188, totalHalalas: 9108, offer: { id: "o1", title: { ar: "عرض", en: "Launch" } }, needsIdentityForOffers: false, codeRejected: false };
    const user = userEvent.setup();
    const { container } = render(<CheckoutPanel sku="INVEST" onBought={() => undefined} />);
    expect(container.querySelector("[data-quote]")?.textContent).toContain("91.08");
    const box = screen.getByRole("checkbox", { name: "I'd like to receive offers about your other products" });
    expect(box.getAttribute("aria-checked") ?? String((box as HTMLInputElement).checked)).toMatch(/false/);
    await user.click(screen.getByRole("button", { name: "Pay (test payment)" }));
    expect(state.mutate).toHaveBeenCalledWith({ sku: "INVEST", code: null, consent: false });
    await user.click(box);
    await user.click(screen.getByRole("button", { name: "Pay (test payment)" }));
    expect(state.mutate).toHaveBeenLastCalledWith({ sku: "INVEST", code: null, consent: true });
  });

  it("D126 journey: in production the card explains the bank transfer and shows no test-payment button", () => {
    state.language = "en"; state.mode = "bank_transfer";
    state.quote = { sku: "DOCS_EMPLOYEE", unit: "month", listHalalas: 9900, discountHalalas: 0, netHalalas: 9900, vatHalalas: 1485, totalHalalas: 11385, offer: null, needsIdentityForOffers: false, codeRejected: false };
    const { container } = render(<CheckoutPanel sku="DOCS_EMPLOYEE" onBought={() => undefined} />);
    expect(container.querySelector("[data-quote]")?.textContent).toContain("113.85");
    expect(container.querySelector('[data-payment="bank_transfer"]')?.textContent).toContain("How to subscribe now");
    expect(screen.queryByRole("button", { name: "Pay (test payment)" })).toBeNull();
    expect(state.mutate).not.toHaveBeenCalled();
    // until the owner sets the account on the server, it says so plainly and promises no e-mail that nobody sends
    // until payment is linked, the buyer is sent to a real contact path (owner, 2026-12-23), never left at an empty box
    const missing = container.querySelector('[data-bank="missing"]') as HTMLElement;
    expect(missing.textContent).toContain("not linked yet");
    expect(missing.querySelector("h3")?.textContent).toBe("How to subscribe now"); // no «bank transfer» heading over a block with no bank account
    const contact = missing.querySelector('[data-cta="contact-tiktok"]') as HTMLAnchorElement;
    expect(contact.getAttribute("href")).toBe("https://www.tiktok.com/@dashio.sa");
    expect(contact.textContent).toContain("@dashio.sa");
  });

  it("shows the bank account the owner set on the server, the IBAN read left to right in groups of four, and asks for the account's e-mail in the note", () => {
    state.language = "ar"; state.mode = "bank_transfer";
    state.bank = { iban: "SA8400000000000000012345", holder: "شركة اختبار", bankName: "بنك اختبار" };
    state.quote = { sku: "DOCS_EMPLOYEE", unit: "month", listHalalas: 9900, discountHalalas: 0, netHalalas: 9900, vatHalalas: 1485, totalHalalas: 11385, offer: null, needsIdentityForOffers: false, codeRejected: false };
    const { container } = render(<CheckoutPanel sku="DOCS_EMPLOYEE" onBought={() => undefined} />);
    const block = container.querySelector('[data-bank="published"]') as HTMLElement;
    expect(block.querySelector("[data-iban]")?.textContent).toBe("SA84 0000 0000 0000 0001 2345");
    expect(block.querySelector("[data-iban]")?.getAttribute("dir")).toBe("ltr");
    expect(block.textContent).toContain("شركة اختبار");
    expect(block.textContent).toContain("بريد حسابك");
    expect(block.querySelector('[data-cta="copy-iban"]')).toBeTruthy();
  });
  it("with Moyasar set up here, the button opens the card payment with the server's quote and never records a test purchase (owner's P0 order 2026-12-22)", async () => {
    state.language = "en";
    state.mode = "moyasar";
    state.quote = { sku: "DOCS_EMPLOYEE", unit: "month", listHalalas: 9900, discountHalalas: 0, netHalalas: 9900, vatHalalas: 1485, totalHalalas: 11385, offer: null, needsIdentityForOffers: false, codeRejected: false };
    const { container } = render(<CheckoutPanel sku="DOCS_EMPLOYEE" onBought={() => undefined} />);
    expect(container.querySelector('[data-cta="test-checkout"]')).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Pay by card/ }));
    expect(state.cardMutate).toHaveBeenCalledWith({ sku: "DOCS_EMPLOYEE", code: null, consent: false });
    expect(state.mutate).not.toHaveBeenCalled();
  });
  it("says beside the card button that there is no refund after the first use, with the policy's link, only when card payment is on (owner, 2026-12-23)", () => {
    state.language = "en";
    state.quote = { sku: "DOCS_EMPLOYEE", unit: "month", listHalalas: 9900, discountHalalas: 0, netHalalas: 9900, vatHalalas: 1485, totalHalalas: 11385, offer: null, needsIdentityForOffers: false, codeRejected: false };
    state.mode = "moyasar";
    const card = render(<CheckoutPanel sku="DOCS_EMPLOYEE" onBought={() => undefined} />);
    const line = card.container.querySelector("[data-no-refund]") as HTMLElement;
    expect(line.textContent).toContain("No refund after the first use");
    expect(line.querySelector('a[href="/policies"]')).toBeTruthy();
    card.unmount();
    state.mode = "test";
    expect(render(<CheckoutPanel sku="DOCS_EMPLOYEE" onBought={() => undefined} />).container.querySelector("[data-no-refund]")).toBeNull();
  });
});
