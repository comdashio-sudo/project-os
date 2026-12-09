// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ can: true, data: undefined as unknown }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true, isRtl: true }) }));
vi.mock("@/lib/permissions", () => ({ useCanPage: () => state.can }));
vi.mock("@/lib/trpc", () => ({ trpc: { pmc: { progressBoard: { useQuery: () => ({ data: state.data }) } } } }));

import { ProjectBoardAnalysis } from "./ProjectBoardAnalysis";

const sections = [
  { code: "CIV", name: "مدني", nameEn: "Civil", actual: 75, planned: null },
  { code: "FIN", name: "تشطيب", nameEn: "Finishing", actual: 37.5, planned: null },
];
const board = (over: Record<string, unknown> = {}) => ({
  units: [{}], kpi: { actual: 60, spi: 0.44 },
  breakdown: { sections, rowKind: "zone", rows: [{ key: "Z1", villas: 2, cells: [{ code: "CIV", actual: 100 }, { code: "FIN", actual: 50 }] }, { key: "Z2", villas: 2, cells: [{ code: "CIV", actual: 50 }, { code: "FIN", actual: null }] }] },
  forecast: { pacePerMonth: 2.58, forecastFinish: "2029-09-06", reason: null, planFinish: "2028-06-30", daysLate: 432, slipDays: 142, neededPerMonth: 4.53 },
  ...over,
});
afterEach(() => { cleanup(); state.can = true; });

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
});
