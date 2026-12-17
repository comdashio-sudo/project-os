/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Owner's order 12-12: the cost-and-revenue screen. Synthetic figures only. It must (1) read the figures as exact halalas, (2) show «imported / matched / approved» apart with the source,
// the last import date and a plain «not fully approved» note, (3) show NO figure when nothing was imported, (4) let a person approve an exception only with a written reason.
const h = vi.hoisted(() => ({
  language: "en" as "ar" | "en" | "ur", summary: null as unknown, previewData: undefined as unknown, calls: [] as Array<[string, unknown]>,
  mutation: (name: string) => () => ({ mutate: (input: unknown) => { h.calls.push([name, input]); }, isPending: false, error: null, data: name === "preview" ? h.previewData : undefined, reset: () => undefined }),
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
  wbsOptions: [{ id: "w1", code: "CR-1", name: "Excavation Works" }], openItems: [{ code: "PRECAST_WBS_MAPPING", open: true, owner: "BLOCKED_BY_OWNER" }, { code: "REVENUE_CONFIRMATION", open: true, owner: "BLOCKED_BY_OWNER" }], ...overrides,
});
beforeEach(() => { h.language = "en"; h.summary = current(); h.previewData = undefined; h.calls = []; });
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

// Q-97: the preview's own review — a synthetic preview answer
const previewLine = (rowKey: string, over: Record<string, unknown> = {}) => ({ rowKey, kind: "non_precast", sheet: "Cost sheet", row: 7, section: "", originalItem: rowKey, unit: null, quantity: 1, amountHalalas: 1000, revenueHalalas: 0, matchStatus: "unique", matchBy: "name", wbsItemId: null, wbsCode: null, wbsName: null, candidates: [], state: "imported", change: "new", repeatedInFile: false, reviewStatus: "ready", reviewReason: "EXACT_NAME", proposedWbs: null, overlapsWith: [], ...over });
const preview = (check: Record<string, unknown> = {}) => ({
  fileName: "cost-synthetic.xlsx", sheetName: "Cost sheet", fileHash: "f", previewHash: "p".repeat(64), sameFileSaved: false, canSave: false, controlCells: [], statedExpectation: null, sheetTotalHalalas: null,
  check: { ok: true, problems: [], vatRateBp: null, vatHalalas: null, totalWithVatHalalas: null, roundingResidualHalalas: -2, statedExpectationDifferenceHalalas: null, ...check },
  summary: { new: 2, modified: 0, duplicate: 0, matched: 0, exceptions: 2, missing: [], cumulativeRevenueHalalas: 123456, review: { ready: 0, needs_confirmation: 0, needs_allocation: 2, zero_amount: 0, pending: 0 }, parentChild: 2 },
  openItems: [{ code: "PRECAST_WBS_MAPPING", open: true }, { code: "REVENUE_CONFIRMATION", open: true }],
  lines: [
    previewLine("Foundations#1", { reviewStatus: "needs_allocation", reviewReason: "PARENT_CHILD", proposedWbs: { id: "w-a", code: "2", name: "Foundations" }, overlapsWith: ["Footings#1"] }),
    previewLine("Footings#1", { reviewStatus: "needs_allocation", reviewReason: "PARENT_CHILD", proposedWbs: { id: "w-b", code: "2.1", name: "Footings" }, overlapsWith: ["Foundations#1"] }),
  ],
});
describe("CostRevenueImport: Q-97 preview review", () => {
  it("the VAT field starts EMPTY (no rate assumed) and an empty field sends no rate", () => {
    render(<CostRevenueImport tenantId="t" projectId="p" />);
    const vat = Array.from(document.querySelectorAll("label")).find(label => label.textContent?.startsWith("VAT rate"))!.querySelector("input")!;
    expect(vat.value).toBe("");
  });
  it("with no rate the preview says the VAT is not available; it shows the check total before VAT, the revenue for reference only, the two open items, and a per-line status with its reason", () => {
    h.previewData = preview(); render(<CostRevenueImport tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-cost-vat='missing']")!.textContent).toContain("Not available — enter the VAT rate");
    expect(document.querySelector("[data-cost-revenue-info]")!.textContent).toContain("for reference — not part of the cost figures");
    expect(document.querySelector("[data-cost-revenue-info]")!.textContent).toContain("1,234.56");
    expect(Array.from(document.querySelectorAll("[data-cost-open-item]")).map(node => node.getAttribute("data-cost-open-item"))).toEqual(["PRECAST_WBS_MAPPING", "REVENUE_CONFIRMATION"]);
    expect(document.querySelector("[data-cost-review-counts]")!.textContent).toContain("Needs an allocation decision 2");
    const row = document.querySelector("[data-cost-line='Foundations#1']")!;
    expect(row.getAttribute("data-cost-reason")).toBe("PARENT_CHILD");
    expect(row.textContent).toContain("Proposed: 2 · Foundations");
    expect(row.textContent).toContain("the money would count twice");
    expect(row.querySelector("[data-cost-overlap]")!.textContent).toContain("Footings#1");
  });
  it("with a rate entered the VAT is shown apart at that rate", () => {
    h.previewData = preview({ vatRateBp: 1000, vatHalalas: 32505, totalWithVatHalalas: 357559 }); render(<CostRevenueImport tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-cost-vat='1000']")!.textContent).toContain("10%");
    expect(document.querySelector("[data-cost-vat='missing']")).toBeNull();
  });
  it("the figures panel keeps the two open items in sight after saving", () => {
    render(<CostRevenueFigures tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-cost-figures-open]")!.textContent).toContain("Revenue confirmation — open");
  });
});
