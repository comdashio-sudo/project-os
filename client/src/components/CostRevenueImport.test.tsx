/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Owner's order 12-12: the cost-and-revenue screen. Synthetic figures only. It must (1) read the figures as exact halalas, (2) show «imported / matched / approved» apart with the source,
// the last import date and a plain «not fully approved» note, (3) show NO figure when nothing was imported, (4) let a person approve an exception only with a written reason.
const h = vi.hoisted(() => ({
  language: "en" as "ar" | "en" | "ur", summary: null as unknown, calls: [] as Array<[string, unknown]>,
  mutation: (name: string) => () => ({ mutate: (input: unknown) => { h.calls.push([name, input]); }, isPending: false, error: null, data: undefined, reset: () => undefined }),
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: h.language, isArabic: h.language === "ar", isRtl: h.language !== "en", setLanguage: () => undefined }) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: (error: { message: string }) => `localized:${error.message}` }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ costRevenue: { summary: { invalidate: vi.fn() } }, profitability: { invalidate: vi.fn() } }),
  costRevenue: { summary: { useQuery: () => ({ data: h.summary, error: null, isFetching: false }) }, preview: { useMutation: h.mutation("preview") }, save: { useMutation: h.mutation("save") }, undo: { useMutation: h.mutation("undo") }, approve: { useMutation: h.mutation("approve") } },
} }));
import { CostRevenueFigures, CostRevenueImport, parseHalalas } from "./CostRevenueImport";

const tier = (precast: number, nonPrecast: number, count: number) => ({ precast, nonPrecast, total: precast + nonPrecast, count });
const current = (overrides: Record<string, unknown> = {}) => ({
  available: true, source: { importId: "i1", fileName: "cost-synthetic.xlsx", sheet: "Cost sheet", importedAt: new Date("2026-12-11T10:00:00Z"), lastApprovedAt: null },
  figures: { precastHalalas: 200000, nonPrecastHalalas: 125050, totalHalalas: 325050, roundingResidualHalalas: 0 }, vatRateBp: 1500, vatOnFigures: 48758,
  tiers: { imported: tier(200000, 125050, 4), matched: tier(0, 100050, 1), approved: tier(0, 0, 0) }, vatOnApproved: 0, revenue: { imported: 50000, approved: 0 }, exceptions: 3, allApproved: false,
  lines: [{ id: "l-plaster", rowKey: "plaster#1", kind: "non_precast", sheet: "Cost sheet", row: 8, section: "", originalItem: "Plaster", amountHalalas: 20000, revenueHalalas: 0, revenueApproved: false, matchStatus: "unmatched", matchBy: null, wbs: null, change: "new", state: "imported", approvedAt: null, note: null }],
  wbsOptions: [{ id: "w1", code: "CR-1", name: "Excavation Works" }], ...overrides,
});
beforeEach(() => { h.language = "en"; h.summary = current(); h.calls = []; });
afterEach(() => cleanup());

describe("parseHalalas", () => {
  it("reads money exactly (no floating point), with separators and Eastern digits, and refuses anything that is not a number", () => {
    expect(parseHalalas("98,595,413.71")).toBe(9859541371); expect(parseHalalas("114665316.79")).toBe(11466531679); expect(parseHalalas("213260730.5")).toBe(21326073050);
    expect(parseHalalas(String.fromCharCode(0x661, 0x662) + ".50")).toBe(1250); expect(parseHalalas("0.07")).toBe(7);
    for (const bad of ["", "abc", "1.234", "-5", "1,2,x"]) expect(parseHalalas(bad)).toBeNull();
  });
});

describe("CostRevenueFigures", () => {
  it("shows imported, matched and approved apart, with the source, the VAT apart, and says the figures are not fully approved", () => {
    render(<CostRevenueFigures tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-cost-tier='imported']")!.textContent).toContain("3,250.50");
    expect(document.querySelector("[data-cost-tier='matched']")!.textContent).toContain("1,000.50");
    expect(document.querySelector("[data-cost-tier='approved']")!.textContent).toContain("0.00");
    expect(document.querySelector("[data-cost-source]")!.textContent).toContain("cost-synthetic.xlsx / Cost sheet");
    expect(document.querySelector("[data-cost-not-approved]")!.textContent).toContain("not fully approved");
    expect(document.querySelector("[data-cost-figures]")!.textContent).toContain("VAT on the total (apart) (15%)");
  });
  it("uses the three state words in Arabic: مستورد / مطابق / معتمد", () => {
    h.language = "ar"; render(<CostRevenueFigures tenantId="t" projectId="p" />);
    const text = document.querySelector("[data-cost-figures]")!.textContent!;
    for (const word of ["مستورد", "مطابق", "معتمد"]) expect(text).toContain(word);
  });
  it("shows NO figure when nothing was imported (never a zero that looks like a number)", () => {
    h.summary = { available: false, reason: "NO_IMPORT" }; render(<CostRevenueFigures tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-cost-tier]")).toBeNull();
    expect(document.querySelector("[data-cost-figures]")!.textContent).toContain("no figure is shown");
  });
  it("when everything is approved the «not fully approved» note goes", () => {
    h.summary = current({ allApproved: true, exceptions: 0 }); render(<CostRevenueFigures tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-cost-not-approved]")).toBeNull();
  });
});

describe("CostRevenueImport: exceptions", () => {
  it("an exception cannot be approved without a written reason; with one it is sent with the chosen WBS decision", () => {
    render(<CostRevenueImport tenantId="t" projectId="p" />);
    const row = document.querySelector("[data-cost-exception='plaster#1']")!; const approve = Array.from(row.querySelectorAll("button")).at(-1)!;
    expect(approve.hasAttribute("disabled")).toBe(true);
    fireEvent.change(row.querySelector("input")!, { target: { value: "Agreed with the cost officer" } });
    expect(approve.hasAttribute("disabled")).toBe(false);
    fireEvent.click(approve);
    expect(h.calls.filter(([name]) => name === "approve")).toEqual([["approve", { tenantId: "t", projectId: "p", importId: "i1", decisions: [{ lineId: "l-plaster", wbsItemId: null, note: "Agreed with the cost officer" }] }]]);
  });
});
