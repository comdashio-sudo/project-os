// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ canRead: true, canProgress: false, board: {} as unknown, boardEnabled: false, query: {} as unknown, input: undefined as unknown, options: undefined as unknown }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false, isRtl: false }) }));
vi.mock("@/lib/permissions", () => ({ useCanPage: (page: string) => (page === "progress" ? state.canProgress : state.canRead), useCan: (permission: string) => permission === "project.pmc.update" && Boolean((state as { canUpdate?: boolean }).canUpdate) }));
vi.mock("@/lib/trpc", () => ({ trpc: { pmc: { progressBoard: { useQuery: (_input: unknown, options: { enabled: boolean }) => { state.boardEnabled = options.enabled; return state.board; } } }, reportPeriods: { monthly: { useQuery: (input: unknown, options: unknown) => { state.input = input; state.options = options; return state.query; } } } } }));

import { ProjectBoardHero, latestProgress, programmeDay, siteDay } from "./ProjectBoardHero";

const points = [
  { month: "2026-09", planned: 20, actual: 18 },
  { month: "2026-10", planned: 35, actual: 31.4 },
  { month: "2026-11", planned: 48, actual: null },
];

beforeEach(() => { state.canProgress = false; state.board = { isLoading: false, data: undefined }; state.canRead = true; state.query = { isLoading: false, error: null, data: { sCurve: { plannedSource: "p6", points } } }; });
afterEach(cleanup);

describe("Q-19 (3): the project board's hero", () => {
  it("counts the day of the programme from the earliest planned start (day 1 is that day), and none before it or without a start", () => {
    expect(programmeDay([new Date("2026-11-10T00:00:00Z"), "2026-11-01T00:00:00Z", null], "2026-11-19")).toBe(19);
    expect(programmeDay([], "2026-11-19")).toBeNull();
    expect(programmeDay(["2026-12-01T00:00:00Z"], "2026-11-19")).toBeNull();
    expect(siteDay(new Date("2026-11-19T22:30:00Z"))).toBe("2026-11-20"); // the site's day (UTC+3), as the daily report counts it
  });

  it("takes the latest month that has an actual, with that month's plan", () => {
    expect(latestProgress(points)).toEqual({ actual: 31.4, planned: 35 });
    expect(latestProgress([{ month: "2026-11", planned: 5, actual: null }])).toBeNull();
  });

  it("shows weighted actual against plan with the deviation, reading the monthly report of this month", () => {
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(screen.getByRole("region", { name: "Weighted progress" })).toBeTruthy();
    expect(document.querySelector("[data-hero-actual]")?.textContent).toMatch(/31\.4/);
    expect(document.querySelector("[data-hero-planned]")?.textContent).toMatch(/35/);
    expect(screen.getByText(/Behind/)).toBeTruthy();
    expect(screen.getByRole("img", { name: "Progress curve: actual against planned" })).toBeTruthy();
    expect((state.input as { month: string }).month).toBe(siteDay().slice(0, 7));
  });

  it("owner's order 06-12: on a villas project the card is the villa-item cells (the completion report's calc) against the P6 plan, with the cells' data date — the daily-report monthly report is not asked", () => {
    state.canProgress = true; state.canRead = true;
    state.board = { isLoading: false, data: { hasBaseline: true, dataDate: "2026-11-30T09:00:00.000Z", kpi: { actual: 42.6, plannedToday: 51.2 }, curve: points, units: [{}] } };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(document.querySelector("[data-hero-actual]")?.textContent).toMatch(/42\.6/);
    expect(document.querySelector("[data-hero-planned]")?.textContent).toMatch(/51\.2/);
    expect(document.querySelector("[data-data-date]")?.textContent).toMatch(/2026|Nov/);
    expect(screen.getByText(/Behind/)).toBeTruthy();
    expect((state.options as { enabled: boolean }).enabled).toBe(false);
  });

  it("owner's order 09-12 17:32 (the approved concept): with side cards the figures become a ring beside the map, the side cards and the card beside the curve are placed; without them nothing changes", () => {
    state.canProgress = true; state.canRead = true;
    const curve = [{ month: "2026-09-01", planned: 20, actual: 10 }, { month: "2026-10-01", planned: 40, actual: 15 }];
    state.board = { isLoading: false, data: { hasBaseline: true, dataDate: "2026-10-30T09:00:00.000Z", kpi: { actual: 25, plannedToday: 50 }, curve, units: [{}], forecast: { pacePerMonth: null } } };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} map={<div data-map />} side={<div data-side-card />} curveSide={<div data-sections-card />} />);
    const ring = document.querySelector("[data-hero-ring]")!;
    expect(ring.getAttribute("aria-label")).toMatch(/25\.0%.*50\.0%/);
    // the actual arc is a quarter of the circle, the plan arc half of it
    const c = 2 * Math.PI * 66;
    expect(ring.querySelectorAll("circle")[2]!.getAttribute("stroke-dasharray")).toBe(`${0.25 * c} ${c}`);
    expect(ring.querySelector("[data-ring-planned]")!.getAttribute("stroke-dasharray")).toBe(`${0.5 * c} ${c}`);
    expect(document.querySelector("[data-command-side] [data-side-card]")).not.toBeNull();
    expect(document.querySelector("[data-command-curve-side] [data-sections-card]")).not.toBeNull();
    expect(document.querySelector("[data-hero-actual]")?.textContent).toBe("25.0%"); // the figure stays in the page for a reader of the screen and for a narrow screen
    cleanup();
    state.board = { isLoading: false, data: { hasBaseline: false, dataDate: "2026-10-30T09:00:00.000Z", kpi: { actual: 25, plannedToday: null }, curve, units: [{}], forecast: { pacePerMonth: null } } };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} side={<div />} />);
    expect(document.querySelector("[data-ring-planned]")).toBeNull(); // NEGATIVE: no plan, no plan arc — never a 0
    cleanup();
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(document.querySelector("[data-hero-ring]")).toBeNull(); // NEGATIVE: a board without side cards keeps the strip
    expect(document.querySelector("[data-command-side]")).toBeNull();
  });

  it("owner's order 07-12 20:27: «Update progress» (only for whoever may update) and «Completion report» beside the figures; the curve carries the forecast at the current pace", () => {
    state.canProgress = true; state.canRead = true;
    const curve = [{ month: "2026-09-01", planned: 20, actual: 10 }, { month: "2026-10-01", planned: 40, actual: 15 }, { month: "2026-11-01", planned: 60, actual: 20 }, { month: "2026-12-01", planned: 80, actual: null }, { month: "2027-01-01", planned: 100, actual: null }];
    state.board = { isLoading: false, data: { hasBaseline: true, dataDate: "2026-11-30T09:00:00.000Z", kpi: { actual: 20, plannedToday: 60 }, curve, units: [{}], forecast: { pacePerMonth: 5 } } };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(document.querySelector("[data-hero-report]")?.getAttribute("href")).toBe("/projects/t/p/completion-report");
    expect(document.querySelector("[data-hero-update]")).toBeNull(); // NEGATIVE: no update for a reader
    // the forecast starts at the last actual (index 2, 20%) and runs 5 points a month to the plan's last month (index 4, 30%)
    expect(document.querySelector("[data-curve-forecast]")?.getAttribute("points")).toBe("500,240 1000,210"); // y = (1 − v/100) × 300
    cleanup();
    (state as { canUpdate?: boolean }).canUpdate = true;
    state.board = { isLoading: false, data: { hasBaseline: true, dataDate: "2026-11-30T09:00:00.000Z", kpi: { actual: 20, plannedToday: 60 }, curve, units: [{}], forecast: { pacePerMonth: null } } };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(document.querySelector("[data-hero-update]")?.getAttribute("href")).toBe("/m/t/p/progress");
    expect(document.querySelector("[data-curve-forecast]")).toBeNull(); // NEGATIVE: no pace, no forecast line
    (state as { canUpdate?: boolean }).canUpdate = false;
  });

  it("a villas project without a P6 plan shows its actual and says there is no plan; one without villas falls back to the monthly report", () => {
    state.canProgress = true;
    state.board = { isLoading: false, data: { hasBaseline: false, dataDate: "2026-11-30T09:00:00.000Z", kpi: { actual: 12, plannedToday: null }, curve: [], units: [{}] } };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(document.querySelector("[data-hero-actual]")?.textContent).toMatch(/12/);
    expect(document.querySelector("[data-hero-planned]")?.textContent).toBe("Data not available");
    cleanup();
    state.board = { isLoading: false, data: { hasBaseline: false, dataDate: null, kpi: { actual: 0, plannedToday: null }, curve: [], units: [] } };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(document.querySelector("[data-hero-actual]")?.textContent).toMatch(/31\.4/);
    expect((state.options as { enabled: boolean }).enabled).toBe(true);
  });

  it("NEGATIVE: a board that failed to answer says so — it is not read as a project without villas", () => {
    state.canProgress = true; state.board = { isLoading: false, error: new Error("down"), data: undefined };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(screen.getByText("Progress could not be loaded right now.")).toBeTruthy();
    expect((state.options as { enabled: boolean }).enabled).toBe(false);
  });

  it("without the monthly report's permission draws no card and asks nothing; the date still shows", () => {
    state.canRead = false;
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(screen.queryByRole("region", { name: "Weighted progress" })).toBeNull();
    expect((state.options as { enabled: boolean }).enabled).toBe(false);
    expect(document.querySelector("[data-board-date]")?.textContent).toMatch(/Today/);
  });

  it("with no figures says where progress comes from, and with no P6 plan says there is no planned line — nothing is invented", () => {
    state.query = { isLoading: false, error: null, data: { sCurve: { plannedSource: null, points: [{ month: "2026-11", planned: null, actual: null }] } } };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(screen.getByText(/No figures yet/)).toBeTruthy();
    expect(screen.queryByRole("img", { name: /Progress curve/ })).toBeNull();
    cleanup();
    state.query = { isLoading: false, error: null, data: { sCurve: { plannedSource: null, points: [{ month: "2026-11", planned: null, actual: 12 }] } } };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(document.querySelector("[data-hero-planned]")?.textContent).toBe("Data not available");
    expect(screen.getByText("The planned progress curve needs an approved monthly curve or a baseline linked to item weights.")).toBeTruthy();
  });

  it("Q-19 (D): shows the data date and opens the monthly report of that month; no counted report is «Data not available», never 0%", () => {
    state.query = { isLoading: false, error: null, data: { dataDate: "2026-10-28", sCurve: { plannedSource: "p6", points } } };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(document.querySelector("[data-data-date]")?.textContent).toMatch(/Data date/);
    expect(document.querySelector("[data-data-date]")?.textContent).not.toMatch(/not available/);
    expect(document.querySelector("[data-hero-link]")?.getAttribute("href")).toBe("/projects/t/p/monthly-report?month=2026-10#month-curve");
    expect(screen.getByRole("region", { name: "Weighted progress" }).className).toContain("bg-card");
    cleanup();
    state.query = { isLoading: false, error: null, data: { dataDate: null, sCurve: { plannedSource: "p6", points: [{ month: "2026-11", planned: 48, actual: 0 }] } } };
    render(<ProjectBoardHero tenantId="t" projectId="p" starts={[]} />);
    expect(document.querySelector("[data-hero-actual]")?.textContent).toBe("Data not available");
    expect(document.querySelector("[data-data-date]")?.textContent).toMatch(/Data not available/);
    expect(document.body.textContent).not.toMatch(/0(\.0)?%/);
  });
});
