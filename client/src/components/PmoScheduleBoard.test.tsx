/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PmoScheduleBoard, type PmoScheduleRowView } from "./PmoScheduleBoard";

// Q-103 (batch 2): the PMO schedule board shows the server's figures, says «Not available» with the reason — never 0 — and filters by project,
// portfolio and program. New screen: it did not exist before. Synthetic data only.
const lang = vi.hoisted(() => ({ language: "en" as "en" | "ar" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: lang.language === "ar", language: lang.language, isRtl: lang.language === "ar" }) }));
afterEach(() => { cleanup(); lang.language = "en"; });
// the ds list is Radix (no native select in jsdom): a plain select stands in, as in ScheduleCompare.test.tsx
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: ({ options, value, onValueChange }: { options: Array<{ value: string; label: string }>; value: string; onValueChange: (value: string) => void }) => <select value={value} onChange={event => onValueChange(event.target.value)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select> }));

const slipped: PmoScheduleRowView = {
  projectId: "p1", code: "PRJ-1", name: "Villas east (demo)", dataDate: "2026-12-09T00:00:00.000Z", dataAgeDays: 3, stale: false, hasBaseline: true, activities: 3, completedActivities: 1,
  finish: { baseline: "2026-12-31T00:00:00.000Z", current: "2027-01-10T00:00:00.000Z", actual: null, forecast: "2027-01-10T00:00:00.000Z", forecastSource: "current_schedule", currentVsBaselineDays: 10, forecastVsBaselineDays: 10 },
  progress: { plannedToDate: 50, actual: 33.3333, variance: -16.6667 },
  milestones: { total: 1, achieved: 0, late: 1, rows: [{ code: "M900", name: "Handover (demo)", baselineAt: "2026-12-31T00:00:00.000Z", plannedAt: "2027-01-10T00:00:00.000Z", actualAt: null, varianceDays: 10, state: "late" }] },
  criticalPath: { count: 12, named: [{ code: "A200", name: "Casting (demo)", plannedStartAt: "2026-11-20T00:00:00.000Z", plannedFinishAt: "2027-01-10T00:00:00.000Z" }], reason: null },
  spi: { value: 0.9, reason: null }, cpi: { value: 0.75, reason: null },
};
const bare: PmoScheduleRowView = {
  projectId: "p2", code: "PRJ-2", name: "No schedule (demo)", dataDate: null, dataAgeDays: null, stale: false, hasBaseline: false, activities: 0, completedActivities: 0,
  finish: { baseline: null, current: null, actual: null, forecast: null, forecastSource: null, currentVsBaselineDays: null, forecastVsBaselineDays: null },
  progress: { plannedToDate: null, actual: null, variance: null },
  milestones: { total: 0, achieved: 0, late: 0, rows: [] },
  criticalPath: { count: null, named: [], reason: "no_schedule" },
  spi: { value: null, reason: "no_evm_snapshot" }, cpi: { value: null, reason: "no_evm_snapshot" },
};
const props = {
  rows: [slipped, bare],
  projects: [{ id: "p1", portfolioId: "f1", programId: "g1" }, { id: "p2", portfolioId: "f2", programId: null }],
  portfolios: [{ id: "f1", code: "PF-1", name: "Housing" }, { id: "f2", code: "PF-2", name: "Other" }],
  programs: [{ id: "g1", code: "PG-1", name: "Villas" }],
};
const rowOf = (code: string) => document.querySelector(`tr[data-project="${code}"]`) as HTMLElement;

describe("Q-103 (batch 2): PMO schedule board", () => {
  it("POSITIVE: a project's dates, variance, progress, late milestones, critical path and SPI/CPI are the server's figures", () => {
    render(<PmoScheduleBoard {...props} />);
    const row = rowOf("PRJ-1");
    expect(row.textContent).toContain("3 days ago");
    expect(row.textContent).toContain("+10 days");
    expect(row.textContent).toContain("from current schedule");
    expect(row.textContent).toContain("50.0% / 33.3%");
    expect(row.textContent).toContain("1 / 1");
    expect(row.textContent).toContain("12");
    expect(row.textContent).toContain("0.90");
    expect(row.textContent).toContain("0.75");
    // the details name the late milestone and the critical activity, with «and N more» for the rest
    expect(screen.getByText("M900 · Handover (demo)")).toBeTruthy();
    expect(screen.getByText("A200 · Casting (demo)")).toBeTruthy();
    expect(screen.getByText("and 11 more")).toBeTruthy();
  });

  it("NEGATIVE: a project with no schedule and no EVM says «Not available» with each reason, and shows no 0", () => {
    render(<PmoScheduleBoard {...props} />);
    const row = rowOf("PRJ-2");
    expect(within(row).getAllByText("Not available").length).toBeGreaterThanOrEqual(6);
    expect(row.textContent).toContain("no schedule snapshot");
    expect(row.textContent).toContain("no baseline");
    expect(row.textContent).toContain("no earned-value snapshot");
    const numbers = Array.from(row.querySelectorAll("td")).slice(1).map(cell => cell.textContent ?? "");
    expect(numbers.some(text => /(^|\D)0(\.0+)?(%|$)/.test(text))).toBe(false);
  });

  it("stale schedule is marked, and the zone/phase/contractor limit is said, not filtered by an invented field", () => {
    render(<PmoScheduleBoard {...props} rows={[{ ...slipped, dataAgeDays: 20, stale: true }]} />);
    expect(within(rowOf("PRJ-1")).getByText("Stale")).toBeTruthy();
    expect(screen.getByText(/Zone, phase and contractor are not fields of the activity schedule/)).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: /zone/i })).toBeNull();
  });

  it("filters: by portfolio and by program keep only their projects; a combination with no match says so", () => {
    render(<PmoScheduleBoard {...props} />);
    const selects = screen.getAllByRole("combobox");
    expect(selects).toHaveLength(3);
    fireEvent.change(selects[1], { target: { value: "f2" } });
    expect(rowOf("PRJ-1")).toBeNull();
    expect(rowOf("PRJ-2")).toBeTruthy();
    fireEvent.change(selects[2], { target: { value: "g1" } });
    expect(screen.getByText("No project matches the filters.")).toBeTruthy();
    fireEvent.change(selects[1], { target: { value: "all" } });
    expect(rowOf("PRJ-1")).toBeTruthy();
    expect(rowOf("PRJ-2")).toBeNull();
  });

  it("no project in scope says so; Arabic headings and reasons are Arabic", () => {
    render(<PmoScheduleBoard {...props} rows={[]} />);
    expect(screen.getByText("No project in your scope.")).toBeTruthy();
    cleanup(); lang.language = "ar";
    render(<PmoScheduleBoard {...props} />);
    expect(screen.getByText("مقارنة الجدول لكل مشروع")).toBeTruthy();
    expect(rowOf("PRJ-2").textContent).toContain("لا لقطة قيمة مكتسبة");
  });
});
