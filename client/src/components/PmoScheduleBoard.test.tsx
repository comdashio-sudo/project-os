/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PmoScheduleBoard, type PmoProductivityInput, type PmoScheduleRowView } from "./PmoScheduleBoard";
import { buildExportLayout, buildTableWorkbook, type ExportColumn } from "@/lib/excelExport";

// batch 3a: the export is built in the browser; the workbook writer and the download are stubbed, and what the button handed them is read back
vi.mock("@/lib/excelExport", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/excelExport")>()), buildTableWorkbook: vi.fn(async () => new ArrayBuffer(8)), downloadWorkbook: vi.fn() }));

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

describe("Q-103 (batch 3a): the periodic report export matches the screen", () => {
  type Handed = { columns: ExportColumn<PmoScheduleRowView>[]; rows: PmoScheduleRowView[]; meta: { title: string; filters?: string } };
  async function exportNow(): Promise<Handed> {
    vi.mocked(buildTableWorkbook).mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Export to Excel" }));
    await waitFor(() => expect(buildTableWorkbook).toHaveBeenCalledTimes(1));
    return vi.mocked(buildTableWorkbook).mock.calls[0][0] as unknown as Handed;
  }
  const layoutOf = (handed: Handed) => buildExportLayout(handed.columns, handed.rows, { title: handed.meta.title, filters: handed.meta.filters, exportedAt: new Date("2026-12-12T09:00:00Z"), locale: "en" });
  const cellOf = (layout: ReturnType<typeof layoutOf>, rowIndex: number, header: string) => { const index = layout.headerRow.indexOf(header); expect(index, header).toBeGreaterThanOrEqual(0); return layout.rows[rowIndex][index].value; };

  it("POSITIVE: the file holds the rows the table shows, and each figure is the one on screen (dates as dates, numbers as numbers)", async () => {
    render(<PmoScheduleBoard {...props} />);
    const handed = await exportNow();
    expect(handed.rows.map(row => row.code)).toEqual(Array.from(document.querySelectorAll("tr[data-project]")).map(tr => tr.getAttribute("data-project")));
    const layout = layoutOf(handed);
    const screenRow = rowOf("PRJ-1").textContent ?? "";
    expect(cellOf(layout, 0, "Project")).toBe("PRJ-1 · Villas east (demo)");
    expect(cellOf(layout, 0, "Data date")).toEqual(new Date("2026-12-09T00:00:00.000Z"));
    expect(cellOf(layout, 0, "Data age (days)")).toBe(3); expect(screenRow).toContain("3 days ago");
    expect(cellOf(layout, 0, "Vs baseline (days)")).toBe(10); expect(screenRow).toContain("+10 days");
    expect(cellOf(layout, 0, "Forecast source")).toBe("from current schedule"); expect(screenRow).toContain("from current schedule");
    expect(cellOf(layout, 0, "Planned to data date %")).toBe(50); expect(cellOf(layout, 0, "Actual %")).toBeCloseTo(33.3333); expect(screenRow).toContain("50.0% / 33.3%");
    expect(cellOf(layout, 0, "Late milestones")).toBe(1); expect(cellOf(layout, 0, "Milestones")).toBe(1); expect(screenRow).toContain("1 / 1");
    expect(cellOf(layout, 0, "Critical path")).toBe(12);
    expect(cellOf(layout, 0, "SPI")).toBe(0.9); expect(cellOf(layout, 0, "CPI")).toBe(0.75); expect(screenRow).toContain("0.90"); expect(screenRow).toContain("0.75");
    expect(handed.meta.title).toBe("PMO periodic report — schedule comparison per project");
    expect(handed.meta.filters).toBe("Project: All · Portfolio: All · Program: All");
  });

  it("NEGATIVE: a missing figure is exported as «Not available — reason», the same reason as on screen; never 0 and never an empty cell", async () => {
    render(<PmoScheduleBoard {...props} />);
    const layout = layoutOf(await exportNow());
    const screenRow = rowOf("PRJ-2").textContent ?? "";
    for (const [header, reason] of [["Data date", "no schedule snapshot"], ["Baseline finish", "no baseline"], ["Current finish", "no schedule"], ["Critical path", "no schedule"], ["SPI", "no earned-value snapshot"], ["CPI", "no earned-value snapshot"]] as const) {
      expect(cellOf(layout, 1, header)).toBe(`Not available — ${reason}`);
      expect(screenRow).toContain(reason);
    }
    expect(layout.rows[1].some(cell => cell.value === 0)).toBe(false);
  });

  it("FILTERS: with a portfolio chosen the file holds only the project the table shows, and names the filter in its header", async () => {
    render(<PmoScheduleBoard {...props} />);
    fireEvent.change(screen.getAllByRole("combobox")[1], { target: { value: "f2" } });
    const handed = await exportNow();
    expect(handed.rows.map(row => row.code)).toEqual(["PRJ-2"]);
    expect(rowOf("PRJ-1")).toBeNull();
    expect(handed.meta.filters).toBe("Project: All · Portfolio: PF-2 · Other · Program: All");
  });
});

describe("Q-103 (batch 3b): productivity of the period on the PMO board", () => {
  type Handed = { columns: ExportColumn<PmoScheduleRowView>[]; rows: PmoScheduleRowView[]; meta: { title: string; filters?: string } };
  async function exportNow(): Promise<Handed> {
    vi.mocked(buildTableWorkbook).mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Export to Excel" }));
    await waitFor(() => expect(buildTableWorkbook).toHaveBeenCalledTimes(1));
    return vi.mocked(buildTableWorkbook).mock.calls[0][0] as unknown as Handed;
  }
  const layoutOf = (handed: Handed) => buildExportLayout(handed.columns, handed.rows, { title: handed.meta.title, filters: handed.meta.filters, exportedAt: new Date("2026-12-12T09:00:00Z"), locale: "en" });
  const cellOf = (layout: ReturnType<typeof layoutOf>, rowIndex: number, header: string) => { const index = layout.headerRow.indexOf(header); expect(index, header).toBeGreaterThanOrEqual(0); return layout.rows[rowIndex][index].value; };
  const prodRow = (code: string) => document.querySelector(`tr[data-prod-project="${code}"]`) as HTMLElement;
  const none = { measured: 0, withTarget: 0, belowTarget: 0, incomplete: 0, worst: null };
  const measured = {
    projectId: "p1", code: "PRJ-1", name: "Villas east (demo)", reason: null,
    summary: { activities: 2, reason: null, equipment: none,
      labour: { measured: 1, withTarget: 1, belowTarget: 1, incomplete: 1, worst: { activityCode: "PLS", name: "لياسة (تجريبي)", nameEn: "Plaster (demo)", measureUnit: "m2" as const, actual: 2, target: 2.5, variancePercent: -20 } } },
  };
  const productivity = (over: Partial<PmoProductivityInput> = {}): PmoProductivityInput => ({
    period: "thisMonth", onPeriod: vi.fn(), from: "2026-12-01", to: "2026-12-31", state: "ready", onRetry: vi.fn(),
    projects: [measured, { projectId: "p2", code: "PRJ-2", name: "No schedule (demo)", reason: "no_pmc_access", summary: null }], ...over,
  });

  it("POSITIVE: a project's counts and its activity furthest below target are the server's figures, in its unit per labour hour", () => {
    render(<PmoScheduleBoard {...props} productivity={productivity()} />);
    const row = prodRow("PRJ-1").textContent ?? "";
    expect(row).toContain("1 / 1");
    expect(row).toContain("PLS · Plaster (demo)");
    expect(row).toContain("2 m²/labour hour vs 2.5 (-20.0%)");
    expect(row).toContain("1 · 0");
    expect(screen.getByText("Dec 1, 2026 to Dec 31, 2026")).toBeTruthy();
  });

  it("NEGATIVE: a project without PMC read access, without reports or whose source failed says «Not available» with the reason — never 0", () => {
    render(<PmoScheduleBoard {...props} productivity={productivity()} />);
    expect(prodRow("PRJ-2").textContent).toContain("no permission to read this project's PMC data");
    expect(prodRow("PRJ-2").textContent).not.toMatch(/\b0\b/);
    cleanup();
    render(<PmoScheduleBoard {...props} productivity={productivity({ projects: [{ ...measured, summary: { activities: 0, reason: "no_reports", labour: none, equipment: none } }, { projectId: "p2", code: "PRJ-2", name: "No schedule (demo)", reason: "source_failed", summary: null }] })} />);
    expect(prodRow("PRJ-1").textContent).toContain("no sent daily report in the period");
    expect(prodRow("PRJ-2").textContent).toContain("this project's reports could not be read");
  });

  it("SOURCE FAILURE: when productivity cannot be loaded the schedule table stays, the section says so and offers a retry", () => {
    const onRetry = vi.fn();
    render(<PmoScheduleBoard {...props} productivity={productivity({ state: "error", onRetry })} />);
    expect(rowOf("PRJ-1")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("the schedule comparison above is not affected");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("PERIOD: choosing another period asks the page for it", () => {
    const onPeriod = vi.fn();
    render(<PmoScheduleBoard {...props} productivity={productivity({ onPeriod })} />);
    fireEvent.change(screen.getAllByRole("combobox")[3], { target: { value: "lastWeek" } });
    expect(onPeriod).toHaveBeenCalledWith("lastWeek");
  });

  it("FILTERS: the portfolio filter applies to the productivity table too", () => {
    render(<PmoScheduleBoard {...props} productivity={productivity()} />);
    fireEvent.change(screen.getAllByRole("combobox")[1], { target: { value: "f2" } });
    expect(prodRow("PRJ-1")).toBeNull();
    expect(prodRow("PRJ-2")).toBeTruthy();
  });

  it("EXPORT: the file carries the productivity figures and reasons as on screen, and names the period in its header", async () => {
    render(<PmoScheduleBoard {...props} productivity={productivity()} />);
    const handed = await exportNow();
    const layout = layoutOf(handed);
    expect(cellOf(layout, 0, "Activities in period")).toBe(2);
    expect(cellOf(layout, 0, "Labour: activities below target")).toBe(1);
    expect(cellOf(layout, 0, "Labour: activities with a target")).toBe(1);
    expect(cellOf(layout, 0, "Labour: furthest below target")).toBe("PLS · Plaster (demo): 2 m²/labour hour vs 2.5 (-20.0%)");
    expect(cellOf(layout, 0, "Equipment: furthest below target")).toBe("—");
    expect(cellOf(layout, 0, "Incomplete data — labour")).toBe(1);
    expect(cellOf(layout, 1, "Activities in period")).toBe("Not available — no permission to read this project's PMC data");
    expect(handed.meta.filters).toBe("Project: All · Portfolio: All · Program: All · Productivity period: This month — Dec 1, 2026 to Dec 31, 2026");
  });

  it("ARABIC: the activity is named in Arabic with the Arabic unit", () => {
    lang.language = "ar";
    render(<PmoScheduleBoard {...props} productivity={productivity()} />);
    expect(prodRow("PRJ-1").textContent).toContain("PLS · لياسة (تجريبي)");
    expect(prodRow("PRJ-1").textContent).toContain("م²/ساعة عامل");
  });
});

describe("Q-103 (batch 4): conflicting sources are shown, not hidden", () => {
  const conflicting: PmoScheduleRowView = { ...slipped, finish: { ...slipped.finish, forecast: "2027-01-20T00:00:00.000Z", forecastSource: "project_forecast", forecastConflictDays: 10, forecastVsBaselineDays: 20 } };
  it("POSITIVE: the project's forecast and the current schedule disagree → both dates on screen with the difference, and the same number in the file", async () => {
    render(<PmoScheduleBoard {...props} rows={[conflicting, bare]} />);
    const badge = rowOf("PRJ-1").querySelector("[data-forecast-conflict]")!;
    expect(badge.textContent).toBe("Conflict: the current schedule finishes Jan 10, 2027; the project forecast differs by +10 days");
    vi.mocked(buildTableWorkbook).mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Export to Excel" }));
    await waitFor(() => expect(buildTableWorkbook).toHaveBeenCalledTimes(1));
    const handed = vi.mocked(buildTableWorkbook).mock.calls[0][0] as unknown as { columns: ExportColumn<PmoScheduleRowView>[]; rows: PmoScheduleRowView[] };
    const layout = buildExportLayout(handed.columns, handed.rows, { title: "t", exportedAt: new Date("2026-12-12T09:00:00Z"), locale: "en" });
    const index = layout.headerRow.indexOf("Forecast vs current schedule (days)");
    expect(layout.rows[0][index].value).toBe(10);
    expect(layout.rows[1][index].value).toBe("—");
  });
  it("NEGATIVE: sources that agree (or a forecast from the schedule itself) show no conflict", () => {
    render(<PmoScheduleBoard {...props} />);
    expect(document.querySelector("[data-forecast-conflict]")).toBeNull();
  });
  it("ARABIC: the conflict is said in Arabic", () => {
    lang.language = "ar";
    render(<PmoScheduleBoard {...props} rows={[conflicting]} />);
    expect(rowOf("PRJ-1").querySelector("[data-forecast-conflict]")!.textContent).toContain("تعارض:");
  });
});
