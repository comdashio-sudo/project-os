// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ can: true, data: undefined as unknown, stalled: undefined as unknown }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true, isRtl: true }) }));
vi.mock("@/lib/permissions", () => ({ useCanPage: () => state.can }));
vi.mock("@/lib/trpc", () => ({ trpc: { pmc: { progressBoard: { useQuery: () => ({ data: state.data }) }, stalledUnits: { useQuery: () => ({ data: state.stalled }) } } } }));

import { ProjectBoardAnalysis } from "./ProjectBoardAnalysis";

const sections = [
  { code: "CIV", name: "مدني", nameEn: "Civil", actual: 75, planned: null },
  { code: "FIN", name: "تشطيب", nameEn: "Finishing", actual: 37.5, planned: null },
];
const board = (over: Record<string, unknown> = {}) => ({
  units: [{}], kpi: { actual: 60, plannedToday: 75, variance: -15, spi: 0.44 },
  breakdown: { sections, rowKind: "zone", rows: [{ key: "Z1", villas: 2, actual: 80, cells: [{ code: "CIV", actual: 100 }, { code: "FIN", actual: 50 }] }, { key: "Z2", villas: 2, actual: 40, cells: [{ code: "CIV", actual: 50 }, { code: "FIN", actual: null }] }], hasItemPlan: false, itemsBehind: [], nextTwoWeeks: [] },
  forecast: { pacePerMonth: 2.58, forecastFinish: "2029-09-06", reason: null, planFinish: "2028-06-30", daysLate: 432, slipDays: 142, neededPerMonth: 4.53 },
  ...over,
});
afterEach(() => { cleanup(); state.can = true; state.stalled = undefined; });

describe("ProjectBoardAnalysis (owner's order 07-12 20:27, the command-centre concept)", () => {
  it("sections, zone × section matrix, the finish forecast and the delay, from the board's figures", () => {
    state.data = board();
    render(<ProjectBoardAnalysis tenantId="t" projectId="p" />);
    expect(document.querySelectorAll("[data-section]").length).toBe(2);
    expect(document.querySelector("[data-section-plan]")).toBeNull(); // NEGATIVE: no item plan, no plan marker — and it says why
    expect(document.querySelector("[data-sections-no-plan]")?.textContent).toMatch(/خط أساس/);
    expect(Array.from(document.querySelectorAll("[data-matrix-row]")).map(r => r.getAttribute("data-matrix-row"))).toEqual(["Z1", "Z2"]);
    expect(document.querySelector('[data-matrix-row="Z2"] [data-matrix-cell="FIN"]')?.textContent).toBe("—"); // a missing figure is a dash, never 0
    expect(document.querySelector("[data-forecast-finish]")?.textContent).toMatch(/2029/);
    expect(document.querySelector("[data-forecast-late]")?.textContent).toMatch(/432/);
    expect(document.querySelector("[data-delay-slip]")?.textContent).toMatch(/142/);
    expect(document.querySelector("[data-two-weeks-missing]")?.textContent).toMatch(/جدولًا زمنيًا/);
  });
  it("shows an imported schedule on the board even without a weighted plan", () => {
    state.data = board();
    const date = new Date();
    date.setDate(date.getDate() + 1);
    render(<ProjectBoardAnalysis tenantId="t" projectId="p" activities={[
      { id: "a", code: "A100", name: "Planned work", status: "not_started", plannedStartAt: date, plannedFinishAt: null },
      { id: "b", code: "A200", name: "Completed work", status: "completed", plannedStartAt: date, plannedFinishAt: date },
    ]} />);
    expect(document.querySelector("[data-board-schedule-count]")?.textContent).toContain("2");
    expect(document.querySelector("[data-board-two-weeks]")?.textContent).toContain("A100");
    expect(document.querySelector("[data-board-two-weeks]")?.textContent).not.toContain("A200");
    expect(document.querySelector("[data-two-weeks-missing]")).toBeNull();
  });

  it("item 4 (09-12): the two weeks run from the board's data date, not from today", () => {
    state.data = board({ dataDate: "2026-01-10T09:00:00.000Z" });
    const at = (d: string) => new Date(d);
    render(<ProjectBoardAnalysis tenantId="t" projectId="p" activities={[
      { id: "a", code: "A100", name: "Inside the window", status: "not_started", plannedStartAt: at("2026-01-20T08:00:00Z"), plannedFinishAt: null },
      { id: "b", code: "A200", name: "After the window", status: "not_started", plannedStartAt: at("2026-01-30T08:00:00Z"), plannedFinishAt: null },
      { id: "c", code: "A300", name: "Before the data date", status: "in_progress", plannedStartAt: null, plannedFinishAt: at("2026-01-05T08:00:00Z") },
    ]} />);
    const text = document.querySelector("[data-board-two-weeks]")?.textContent ?? "";
    expect(text).toContain("A100");
    expect(text).not.toContain("A200"); // NEGATIVE: 20 days after the data date
    expect(text).not.toContain("A300"); // NEGATIVE: before the data date
  });

  it("owner's order 09-12 18:59 (4): the delay today and the expected finish difference are two figures, each with how it is computed; QC due and the critical path open their source, or say «not available»", () => {
    state.data = board({ signals: { qcDue: 41, critical: null } });
    render(<ProjectBoardAnalysis tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-delay-days]")?.textContent).toMatch(/142/);
    expect(document.querySelector("[data-delay-how]")?.textContent).toMatch(/منحنى خطة P6/);
    expect(document.querySelector("[data-forecast-late]")?.textContent).toMatch(/432/);
    expect(document.querySelector("[data-forecast-days]")?.textContent).toMatch(/\+432/);
    expect(document.querySelector("[data-forecast-how]")?.textContent).toMatch(/ثلاثة أشهر/);
    expect(document.querySelector('[data-summary-line="slip"]')?.textContent).toMatch(/التأخر الحالي 142/);
    expect(document.querySelector('[data-summary-line="finish"]')?.textContent).toMatch(/\+432/);
    expect(document.querySelector('[data-summary-line="actual"]')?.textContent).toMatch(/-15\.0.*نقطة مئوية/);
    const qc = document.querySelector('[data-board-signal="qcDue"]')!;
    expect(qc.textContent).toMatch(/41/);
    expect(qc.querySelector("[data-signal-source]")?.getAttribute("href")).toBe("/m/t/p/qc");
    const critical = document.querySelector('[data-board-signal="critical"]')!;
    expect(critical.querySelector("[data-signal-none]")).not.toBeNull(); // NEGATIVE: no float in the schedule — «not available», never 0
    expect(critical.querySelector("[data-signal-source]")).toBeNull();
  });

  it("a section with a plan gets its marker and the delay lists the sections furthest behind it", () => {
    state.data = board({ breakdown: { sections: [{ ...sections[0], planned: 95 }, { ...sections[1], planned: 40 }], rowKind: "block", rows: [] } });
    render(<ProjectBoardAnalysis tenantId="t" projectId="p" />);
    expect(document.querySelectorAll("[data-section-plan]").length).toBe(2);
    expect(document.querySelector("[data-delay-sections] li")?.textContent).toMatch(/مدني/); // 20 points behind before 2.5
  });
  it("NEGATIVE: no pace — no date, the reason instead; no P6 plan — no slip; no permission or no villas — nothing drawn", () => {
    state.data = board({ forecast: { pacePerMonth: 0, forecastFinish: null, reason: "no-progress", planFinish: null, daysLate: null, slipDays: null, neededPerMonth: null } });
    render(<ProjectBoardAnalysis tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-forecast-finish]")).toBeNull();
    expect(document.querySelector("[data-forecast-missing]")?.textContent).toMatch(/لا تقدم/);
    expect(document.querySelector("[data-delay-slip]")?.textContent).toMatch(/لا خطة P6/);
    cleanup();
    state.can = false; render(<ProjectBoardAnalysis tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-board-analysis]")).toBeNull();
    cleanup();
    state.can = true; state.data = board({ units: [] }); render(<ProjectBoardAnalysis tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-board-analysis]")).toBeNull();
  });

  it("owner's order 07-12 22:54: a summary from the board's figures, each delay or deviation with its source; the lowest zone; stalled units", () => {
    state.data = board(); state.stalled = { counts: { stalled: 20, long: 9, active: 300 } };
    render(<ProjectBoardAnalysis tenantId="t" projectId="p" />);
    const line = (key: string) => document.querySelector(`[data-summary-line="${key}"]`);
    expect(line("actual")?.textContent).toMatch(/60\.0%.*75\.0%.*-15/);
    expect(line("actual")?.querySelector("[data-summary-source]")?.getAttribute("href")).toBe("/projects/t/p/completion-report");
    expect(line("slip")?.textContent).toMatch(/142/);
    expect(line("slip")?.querySelector("[data-summary-source]")?.getAttribute("href")).toBe("/projects/t/p/planning#planning-curve");
    expect(line("lowest")?.textContent).toMatch(/Z2.*40\.0%/);
    expect(line("stalled")?.textContent).toMatch(/29/);
    expect(line("stalled")?.querySelector("[data-summary-source]")?.getAttribute("href")).toBe("/projects/t/p/stalled");
    expect(line("item")).toBeNull(); // NEGATIVE: no detailed programme, no item sentence
    expect(document.querySelector("[data-items-missing]")?.textContent).toMatch(/P6/);
  });
  it("a block row links the completion report filtered on that block; with the detailed programme, the items behind and the next two weeks", () => {
    state.data = board({ breakdown: { sections, rowKind: "block", rows: [{ key: "BLK 01", villas: 26, actual: 12, cells: [] }, { key: "BLK 02", villas: 26, actual: 18, cells: [] }], hasItemPlan: true,
      itemsBehind: [{ code: "IP-001", name: "Footings", model: "A", villas: 130, actual: 20, planned: 45, plannedIn14Days: 50 }],
      nextTwoWeeks: [{ code: "IP-009", name: "Slab", model: "B", villas: 130, actual: 0, planned: 0, plannedIn14Days: 8, starting: true }] } });
    render(<ProjectBoardAnalysis tenantId="t" projectId="p" />);
    expect(document.querySelector('[data-summary-line="lowest"] [data-summary-source]')?.getAttribute("href")).toBe("/projects/t/p/completion-report?block=BLK%2001");
    expect(document.querySelector('[data-summary-line="item"]')?.textContent).toMatch(/IP-001.*20\.0%.*45\.0%/);
    expect(document.querySelectorAll("[data-items-behind] [data-item]").length).toBe(1);
    expect(document.querySelector("[data-two-weeks-items]")?.textContent).toMatch(/IP-009.*يبدأ/);
    expect(document.querySelector("[data-two-weeks-missing]")).toBeNull();
  });
});
