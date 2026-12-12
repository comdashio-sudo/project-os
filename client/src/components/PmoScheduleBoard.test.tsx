/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PmoScheduleBoard, type PmoScheduleRowView } from "./PmoScheduleBoard";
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
