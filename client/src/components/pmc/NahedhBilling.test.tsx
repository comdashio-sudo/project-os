// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Owner's order 2026-12-22: the billing of a stored Nahedh report on the screen. Synthetic amounts.
const h = vi.hoisted(() => ({ query: vi.fn(), excel: vi.fn(), data: undefined as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { pmc: { nahedhBilling: { useQuery: (input: unknown) => { h.query(input); return { data: h.data, isLoading: false, error: null }; } }, exportNahedhBilling: { useMutation: () => ({ mutate: h.excel, isPending: false, error: null }) } } } }));
import { BILLING_TEXT, NahedhBilling, amountOf } from "./NahedhBilling";
const data = (over = {}) => ({ month: "2026-12", asOf: "2026-12-21", previousAsOf: "2026-11-30", currency: "SAR", contractValue: 1000, contractValueSaved: 1000, progress: 0.625, toDate: 625, computedBefore: 500, billedBefore: 500, current: 125, added: 3, withdrawn: 1, missing: { units: 0, items: [] }, divisions: [{ name: "Site", weight: 0.8, value: 800, toDate: 525, before: 450 }], ...over });
afterEach(() => cleanup());
beforeEach(() => { h.query.mockClear(); h.excel.mockClear(); h.data = data(); });
const show = () => render(<NahedhBilling tenantId="t" projectId="p" reportId="r" onClose={() => undefined} />);

describe("NahedhBilling", () => {
  it("the figures of the claim, by division, with the period's approvals and what is not included; the Excel asks for the same figures", () => {
    show();
    expect(document.querySelector("[data-billing-totals]")!.textContent).toBe("Approved progress62.50%Value of work to date625.00 SARValue of this period125.00 SAR");
    expect(document.querySelector("[data-billing-previous]")!.textContent).toContain("Approvals in the period: 3 — withdrawn: 1");
    expect(document.body.textContent).toContain("VAT, retention");
    fireEvent.click(screen.getByRole("button", { name: "Billing file (Excel)" }));
    expect(h.excel).toHaveBeenCalledWith({ tenantId: "t", projectId: "p", reportId: "r", locale: "en" });
  });
  it("an amount typed is used for this claim only after «Calculate»; what is not a number is not sent", () => {
    show();
    fireEvent.change(screen.getByLabelText("Contract value"), { target: { value: "2,000.50" } }); fireEvent.change(screen.getByLabelText("Billed before"), { target: { value: "abc" } });
    expect(h.query).toHaveBeenLastCalledWith({ tenantId: "t", projectId: "p", reportId: "r", locale: "en" });
    fireEvent.click(screen.getByRole("button", { name: "Calculate" }));
    expect(h.query).toHaveBeenLastCalledWith({ tenantId: "t", projectId: "p", reportId: "r", locale: "en", contractValue: 2000.5 });
    expect([amountOf("١٢٣٬٤٥٦٫٥"), amountOf("0"), amountOf("-5"), amountOf("")]).toEqual([123456.5, 0, undefined, undefined]);
  });
  it("NEGATIVE: without a contract value there is no Excel; without an earlier report it says so; the earlier report's lost items are an alert", () => {
    h.data = data({ contractValue: 0 }); show(); expect(screen.getByRole("note").textContent).toBe(BILLING_TEXT.en.noContract); expect(document.querySelector("[data-billing-excel]")).toBeNull(); cleanup();
    h.data = data({ previousAsOf: null, missing: { units: 0, items: [] } }); show(); expect(document.querySelector("[data-billing-previous]")!.textContent).toBe(BILLING_TEXT.en.noPrevious); cleanup();
    h.data = data({ missing: { units: 1, items: ["x"] } }); show(); expect(document.querySelector("[data-billing-missing]")!.getAttribute("role")).toBe("alert");
  });
});
