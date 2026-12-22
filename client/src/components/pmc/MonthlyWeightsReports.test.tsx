// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Owner's order 2026-12-20: the monthly weights report list and export on the PMC monthly tab. Synthetic figures only.
const h = vi.hoisted(() => ({
  language: "en" as "ar" | "en" | "ur",
  canManage: true, seesMoney: false,
  list: {} as Record<string, unknown>,
  exported: vi.fn(), downloaded: vi.fn(), stored: vi.fn(), invalidated: vi.fn(),
  exportError: null as unknown,
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: h.language === "ar", language: h.language, isRtl: h.language !== "en" }) }));
vi.mock("@/lib/permissions", () => ({ useCan: (permission: string) => permission === "project.budget.manage" && h.seesMoney, WriteGate: ({ children }: { children: React.ReactNode }) => (h.canManage ? <>{children}</> : null) }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ pmc: { weightsReports: { invalidate: h.invalidated } } }),
    pmc: {
      weightsReports: { useQuery: () => h.list },
      exportWeightsReport: { useMutation: () => ({ mutate: h.exported, isPending: false, error: h.exportError }) },
      downloadWeightsReport: { useMutation: () => ({ mutate: h.downloaded, isPending: false, error: null, variables: undefined }) },
      storeWeightsReportMonth: { useMutation: () => ({ mutate: h.stored, isPending: false, error: null }) },
    },
  },
}));

vi.mock("./NahedhBilling", () => ({ NahedhBilling: ({ reportId }: { reportId: string }) => <div data-billing-open={reportId} /> }));
import { MonthlyWeightsReports, WEIGHTS_REPORT_TEXT, lastDayOf } from "./MonthlyWeightsReports";
afterEach(() => cleanup());
beforeEach(() => { h.language = "en"; h.canManage = true; h.seesMoney = false; h.exportError = null; for (const fn of [h.exported, h.downloaded, h.stored]) fn.mockReset(); });
const report = (month: string, automatic: boolean) => ({ id: `id-${month}`, month, asOf: lastDayOf(month), fileName: `r-${month}.xlsx`, size: 1, sha256: "x", units: 30, items: 136, progressPercent: 41.25, byUser: automatic ? null : 1, automatic, createdAt: new Date() });

describe("MonthlyWeightsReports", () => {
  it("the export asks for the last day of the month that is due, in the person's language; a chosen day is sent as chosen", () => {
    h.list = { isLoading: false, error: null, data: { reports: [], monthDue: "2026-11" } };
    render(<MonthlyWeightsReports tenantId="t1" projectId="p1" />);
    expect((screen.getByLabelText("Month") as HTMLInputElement).value).toBe("2026-11");
    expect((screen.getByLabelText("As of") as HTMLInputElement).value).toBe("2026-11-30");
    fireEvent.click(screen.getByRole("button", { name: "Export Excel" }));
    expect(h.exported).toHaveBeenCalledWith({ tenantId: "t1", projectId: "p1", asOf: "2026-11-30", locale: "en" });
    fireEvent.change(screen.getByLabelText("Month"), { target: { value: "2026-02" } });
    expect((screen.getByLabelText("As of") as HTMLInputElement).value).toBe("2026-02-28");
    fireEvent.change(screen.getByLabelText("As of"), { target: { value: "2026-02-15" } });
    fireEvent.click(screen.getByRole("button", { name: "Export Excel" }));
    expect(h.exported).toHaveBeenLastCalledWith({ tenantId: "t1", projectId: "p1", asOf: "2026-02-15", locale: "en" });
    expect(document.querySelector("[data-weights-none]")).toBeTruthy();
    // touch-sized buttons
    expect(screen.getByRole("button", { name: "Export Excel" }).className).toContain("min-h-11");
  });

  it("the stored months, newest first, each downloadable; who made it (the cron or a person)", () => {
    h.list = { isLoading: false, error: null, data: { reports: [report("2026-11", true), report("2026-10", false)], monthDue: "2026-11" } };
    render(<MonthlyWeightsReports tenantId="t1" projectId="p1" />);
    const rows = document.querySelectorAll("[data-weights-list] tbody tr");
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain("2026-11");
    expect(rows[0].textContent).toContain("41.25%");
    expect(rows[0].textContent).toContain("automatically");
    expect(rows[1].textContent).toContain("by hand");
    fireEvent.click(screen.getAllByRole("button", { name: "Download" })[1]);
    expect(h.downloaded).toHaveBeenCalledWith({ tenantId: "t1", projectId: "p1", reportId: "id-2026-10" });
    fireEvent.click(screen.getByRole("button", { name: "Store the month's report" }));
    expect(h.stored).toHaveBeenCalledWith({ tenantId: "t1", projectId: "p1", month: "2026-11" });
  });

  it("the billing opens from a stored Nahedh report only, and only for whoever reads the project's money", () => {
    h.list = { isLoading: false, error: null, data: { reports: [report("2026-11", true), { ...report("2026-10", false), source: "nahedh" }], monthDue: "2026-11" } };
    render(<MonthlyWeightsReports tenantId="t1" projectId="p1" />);
    expect(screen.queryByRole("button", { name: "Billing" })).toBeNull(); cleanup();
    h.seesMoney = true; render(<MonthlyWeightsReports tenantId="t1" projectId="p1" />);
    const buttons = screen.getAllByRole("button", { name: "Billing" }); expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]); expect(document.querySelector("[data-billing-open]")!.getAttribute("data-billing-open")).toBe("id-2026-10");
  });

  it("NEGATIVE: without PMC management there is no store button; a refused export says why in the person's language", () => {
    h.canManage = false;
    h.language = "ar";
    h.exportError = { data: { projectError: { messages: { ar: "تاريخ التقرير غير صحيح.", en: "bad date", ur: "x" } } } };
    h.list = { isLoading: false, error: null, data: { reports: [], monthDue: "2026-11" } };
    render(<MonthlyWeightsReports tenantId="t1" projectId="p1" />);
    expect(document.querySelector("[data-weights-store]")).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe("تاريخ التقرير غير صحيح.");
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(WEIGHTS_REPORT_TEXT.ar.title);
  });

  it("the «استيراد ملف ناهض» button is in the section; the stored list says each report's source", () => {
    h.list = { isLoading: false, error: null, data: { reports: [{ ...report("2026-11", false), source: "nahedh" }, { ...report("2026-11", true), id: "p", source: "platform" }], monthDue: "2026-11" } };
    render(<MonthlyWeightsReports tenantId="t1" projectId="p1" />);
    expect(screen.getByRole("button", { name: "Import a Nahedh file" }).className).toContain("min-h-11");
    expect(Array.from(document.querySelectorAll("[data-weights-source]")).map(cell => cell.textContent)).toEqual(["Nahedh (consultant)", "Platform"]);
  });

  it("the three languages carry the same keys", () => {
    const keys = (value: object) => Object.keys(value).sort();
    expect(keys(WEIGHTS_REPORT_TEXT.ur)).toEqual(keys(WEIGHTS_REPORT_TEXT.en));
    expect(keys(WEIGHTS_REPORT_TEXT.ar)).toEqual(keys(WEIGHTS_REPORT_TEXT.en));
  });
});
