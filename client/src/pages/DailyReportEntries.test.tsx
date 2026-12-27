// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Q-82 batch 2: the daily reports in the entries table — figures as sent, the corrected one marked, a double-click correction on a sent report only. Synthetic data only.
const figures = (overrides: Record<string, string> = {}) => ({ mainLabourCount: "40", subLabourCount: "12", workHours: "9", remainingDays: "120", dayProgressPercent: "1.5", summary: "Pour slab B1 (synthetic)", obstacles: "—", recommendations: "—", ...overrides });
const h = vi.hoisted(() => ({ correctCalls: [] as Array<Record<string, unknown>> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ pmc: { invalidate: vi.fn() } }),
  pmc: {
    reportEntries: { useQuery: () => ({ data: { reports: [
      { id: "r1", reportDate: "2026-12-02", reportNumber: 7, label: null, status: "submitted", preparedByUserId: 1, preparedByName: "Site engineer (synthetic)", figures: figures(), corrected: { mainLabourCount: "44" }, corrections: 1, canCorrect: true },
      { id: "r2", reportDate: "2026-12-01", reportNumber: null, label: null, status: "draft", preparedByUserId: 1, preparedByName: "Site engineer (synthetic)", figures: figures({ summary: "—" }), corrected: {}, corrections: 0, canCorrect: false },
      { id: "r3", reportDate: "2026-11-20", reportNumber: 3, label: null, status: "approved", preparedByUserId: 2, preparedByName: "Planner (synthetic)", figures: figures(), corrected: {}, corrections: 0, canCorrect: false },
    ], truncated: false, manager: false, fields: [] }, isLoading: false, isError: false, error: null, refetch: vi.fn() }) },
    correctReportField: { useMutation: (options?: { onSuccess?: () => void }) => ({ isPending: false, error: null, mutate: (input: Record<string, unknown>) => { h.correctCalls.push(input); options?.onSuccess?.(); } }) },
  },
} }));

import DailyReportEntries from "./DailyReportEntries";

const view = () => render(<DailyReportEntries tenantId="t" projectId="p" from="2026-11-01" to="2026-12-02" setFrom={vi.fn()} setTo={vi.fn()} today="2026-12-02" />);
afterEach(() => { cleanup(); h.correctCalls.length = 0; });

describe("DailyReportEntries (Q-82 batch 2)", () => {
  it("one row per report; the corrected figure is shown, marked, with what was sent beside it; a draft and another's old report are not open", () => {
    view();
    const rows = Array.from(document.querySelectorAll("[data-report-row]"));
    expect(rows.map(row => row.getAttribute("data-report-row"))).toEqual(["open", "draft", "locked"]);
    const labour = rows[0].querySelector('[data-report-cell="mainLabourCount"]')!;
    expect(labour.textContent).toContain("44");
    expect(labour.textContent).toMatch(/Corrected.*Sent: 40/);
    expect(rows[1].textContent).toContain("Not sent yet: edited in the report screen");
    expect((rows[0].querySelector("a") as HTMLAnchorElement).getAttribute("href")).toBe("/m/t/p/report?date=2026-12-02");
  });

  it("a double-click on a figure of an open report opens it; save sends that report, field and value; the same value cannot be saved", () => {
    view();
    const rows = Array.from(document.querySelectorAll("[data-report-row]"));
    fireEvent.doubleClick(rows[0].querySelector('[data-report-cell="workHours"]')!);
    const input = screen.getByRole("textbox", { name: "Work hours" }) as HTMLInputElement;
    expect(input.value).toBe("9");
    const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(input, { target: { value: "10" } });
    fireEvent.click(save);
    expect(h.correctCalls).toEqual([{ tenantId: "t", projectId: "p", reportId: "r1", field: "workHours", value: "10" }]);
    expect(screen.getByRole("status").textContent).toContain("recorded beside the report");
  });

  it("NEGATIVE: a double-click on a draft or a locked report opens nothing", () => {
    view();
    const rows = Array.from(document.querySelectorAll("[data-report-row]"));
    fireEvent.doubleClick(rows[1].querySelector('[data-report-cell="workHours"]')!);
    fireEvent.doubleClick(rows[2].querySelector('[data-report-cell="summary"]')!);
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });
});
