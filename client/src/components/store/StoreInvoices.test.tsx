// @vitest-environment jsdom
import { render, fireEvent } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

const calls: { id: string }[] = [];
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: {
  myInvoices: { useQuery: () => ({ data: [
    { id: "a", number: 12, label: "INV-000012", kind: "invoice", intentId: "sale-1", issuedAt: "2026-12-23T10:15:30.000Z", item: { ar: "موظف المستندات", en: "Documents employee" }, netHalalas: 9900, vatHalalas: 1485, totalHalalas: 11385, originalLabel: null },
    { id: "b", number: 13, label: "CN-000013", kind: "credit_note", intentId: "sale-1", issuedAt: "2026-12-24T08:00:00.000Z", item: { ar: "موظف المستندات", en: "Documents employee" }, netHalalas: 9900, vatHalalas: 1485, totalHalalas: 11385, originalLabel: "INV-000012" },
    { id: "c", number: 14, label: "INV-000014", kind: "invoice", intentId: "sale-2", issuedAt: "2026-12-24T09:00:00.000Z", item: { ar: "الاستثمار", en: "Invest" }, netHalalas: 4900, vatHalalas: 735, totalHalalas: 5635, originalLabel: null },
  ] }) },
  invoicePdf: { useMutation: () => ({ mutate: (input: { id: string }) => calls.push(input), isPending: false, error: null }) },
} } }));
import { StoreInvoices } from "./StoreInvoices";

describe("the buyer's store invoices (owner's order 2026-12-23)", () => {
  it("lists the invoices and credit notes, the note naming the invoice it cancels, and downloads the one pressed", () => {
    const { container } = render(<StoreInvoices />);
    expect(container.querySelectorAll("[data-invoice]")).toHaveLength(3);
    const note = container.querySelector('[data-invoice="CN-000013"]')!;
    expect(note.textContent).toContain("إشعار دائن");
    expect(note.textContent).toContain("يلغي INV-000012");
    fireEvent.click(note.querySelector('[data-cta="download-invoice"]')!);
    expect(calls).toEqual([{ id: "b" }]);
  });

  it("shows only one sale's documents on its payment page", () => {
    const { container } = render(<StoreInvoices intentId="sale-2" />);
    expect(Array.from(container.querySelectorAll("[data-invoice]")).map(node => node.getAttribute("data-invoice"))).toEqual(["INV-000014"]);
  });
});
