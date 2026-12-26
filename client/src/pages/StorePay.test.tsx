// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ data: null as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false }) }));
vi.mock("wouter", () => ({ useParams: () => ({ intent: "0b7a3c58-2f2e-4c55-9d7b-3c8f6b2a1e01" }), Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));
vi.mock("@/components/store/StoreInvoices", () => ({ StoreInvoices: ({ intentId }: { intentId?: string }) => <section data-store-invoices={intentId ?? "all"} /> }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { moyasarIntent: { useQuery: () => ({ data: state.data, error: null, dataUpdatedAt: 1 }) } } } }));
import StorePay from "./StorePay";

const base = { id: "0b7a3c58-2f2e-4c55-9d7b-3c8f6b2a1e01", sku: "DOCS_EMPLOYEE", name: { ar: "موظف المستندات", en: "The documents employee" }, netHalalas: 9900, vatHalalas: 1485, totalHalalas: 11385, live: false, expiresAt: "2026-12-23T00:00:00.000Z" };
afterEach(() => { cleanup(); window.history.replaceState({}, "", "/"); });

describe("the card payment page (owner's P0 order 2026-12-22)", () => {
  it("shows the server's frozen total and says plainly that a test environment charges nothing", () => {
    state.data = { ...base, status: "pending", form: null };
    const { container } = render(<StorePay />);
    expect(container.querySelector("[data-total]")?.textContent).toContain("113.85");
    expect(container.querySelector("[data-test-mode]")).not.toBeNull();
  });
  it("after the return from Moyasar it trusts only the server's state: paid opens, pending waits, an expired order is said to be expired", () => {
    window.history.replaceState({}, "", "/pay/x?id=pay_123&status=paid");
    state.data = { ...base, status: "pending", form: null };
    const first = render(<StorePay />);
    expect(screen.getByRole("status").textContent).toContain("checking the payment");
    first.unmount();
    state.data = { ...base, status: "paid", form: null };
    const second = render(<StorePay />);
    expect(screen.getByRole("status").textContent).toContain("Paid");
    second.unmount();
    window.history.replaceState({}, "", "/pay/x");
    state.data = { ...base, status: "expired", form: null };
    render(<StorePay />);
    expect(screen.getByRole("status").textContent).toContain("expired");
  });
  it("once paid, takes the buyer straight to the bought tool, ready for the first file (owner, 2026-12-23), and offers the same as a button", () => {
    vi.useFakeTimers();
    const assign = vi.fn();
    Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, search: "?id=pay_123", assign } });
    state.data = { ...base, tools: ["ZERO_DATA_ENTRY", "AUTOPILOT"], status: "paid", form: null };
    const { container } = render(<StorePay />);
    expect(container.querySelector('[data-cta="open-bought-tool"]')?.getAttribute("href")).toBe("/zero-data-entry/xml") // the ZDE screen the store now opens (#1014);
    // this sale's tax invoice, downloadable from the moment of payment (owner's order 2026-12-23)
    expect(container.querySelector("[data-store-invoices]")?.getAttribute("data-store-invoices")).toBe("0b7a3c58-2f2e-4c55-9d7b-3c8f6b2a1e01");
    vi.advanceTimersByTime(1600);
    expect(assign).toHaveBeenCalledWith("/zero-data-entry/xml");
    cleanup();
    state.data = { ...base, sku: "PROFIT_LENS", tools: ["PROFIT_LENS"], status: "pending", form: null };
    expect(render(<StorePay />).container.querySelector('[data-cta="open-bought-tool"]')).toBeNull();
    vi.useRealTimers();
  });
});
