// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ order: { data: undefined as unknown, error: null as unknown } }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("wouter", () => ({ Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>, useParams: () => ({ id: "11111111-2222-3333-4444-555555555555" }) }));
vi.mock("@/components/pageFrame", () => ({ PageTitle: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { serviceOrder: { useQuery: () => state.order }, serviceOrderPay: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) } } } }));
import ServiceOrderPay from "./ServiceOrderPay";

const base = { id: "11111111-2222-3333-4444-555555555555", sku: "POWER_BI", name: { ar: "لوحة Power BI", en: "Power BI dashboard" }, speed: "normal", scope: "Five pages from one Excel source.",
  deliverBy: "2027-01-05", netHalalas: 166900, vatHalalas: 25035, totalHalalas: 191935, paidAt: null, createdAt: "2026-12-25T10:00:00.000Z" };
const account = { holder: "Account Holder Name", bank: "مصرف تجريبي", iban: "SA9480000000000000000001", reference: "DASHIO-11111111" };

afterEach(cleanup);
describe("the buyer's service order page", () => {
  it("shows the agreed scope, the date and the server's amount; until Moyasar is live, the transfer account exactly as the owner saved it, with the order's reference", () => {
    state.order = { data: { ...base, status: "awaiting_payment", payable: false, transfer: account }, error: null };
    const { container } = render(<ServiceOrderPay />);
    expect(container.querySelector("[data-scope]")?.textContent).toBe(base.scope);
    expect(container.querySelector('[data-row="deliver"] dd')?.textContent).toBe("2027-01-05");
    const transfer = container.querySelector("[data-transfer]") as HTMLElement;
    expect(transfer.querySelector('[data-row="holder"] dd')?.textContent).toBe("Account Holder Name");
    expect(transfer.querySelector('[data-row="iban"] dd')?.textContent).toBe(account.iban);
    expect(transfer.querySelector('[data-row="reference"] dd')?.textContent).toBe("DASHIO-11111111");
    expect(container.querySelector('[data-cta="service-pay-card"]')).toBeNull();
  });
  it("NEGATIVE: with Moyasar live (the server sends no transfer) only the card is offered, and no account detail is on the page", () => {
    state.order = { data: { ...base, status: "awaiting_payment", payable: true, transfer: null }, error: null };
    const { container } = render(<ServiceOrderPay />);
    expect(container.querySelector('[data-cta="service-pay-card"]')).toBeTruthy();
    expect(container.querySelector("[data-transfer]")).toBeNull();
    expect(container.textContent).not.toMatch(/SA\d{22}|تحويل بنكي|Account Holder/);
  });
  it("a paid order says so and shows no way to pay again", () => {
    state.order = { data: { ...base, status: "paid", payable: false, transfer: null }, error: null };
    const { container } = render(<ServiceOrderPay />);
    expect(container.querySelector("[data-order-status]")?.textContent).toBe("دُفع هذا الطلب. نبدأ العمل بعد استلام ملفاتك.");
    expect(container.querySelector('[data-cta="service-pay-card"]')).toBeNull();
    expect(container.querySelector("[data-transfer]")).toBeNull();
  });
});
