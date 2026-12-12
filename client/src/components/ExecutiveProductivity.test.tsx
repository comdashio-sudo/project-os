/** @vitest-environment jsdom */
// Q-102 (batch 5): executive productivity — full data, no reports, no access, a failed project (the rest shown), the whole read failing, and the
// portfolio line counting activities without adding productivities of different units.
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExecutiveProductivity, rollupProductivity, type ExecutiveProductivityProject } from "./ExecutiveProductivity";

const state = vi.hoisted(() => ({ language: "en" as "ar" | "en", data: undefined as unknown, error: null as unknown, input: null as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: state.language === "ar", language: state.language, isRtl: state.language === "ar" }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => <a href={href} className={className}>{children}</a> }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Executive source error safely" }));
vi.mock("@/lib/periodRange", () => ({ siteToday: () => "2026-12-12", periodFor: () => ({ from: "2026-12-01", to: "2026-12-31" }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { dashboards: { executiveProductivity: { useQuery: (input: unknown) => { state.input = input; return { isLoading: false, error: state.error, data: state.data, refetch: vi.fn() }; } } } } }));

const resource = (below: number, withTarget: number, worst: Record<string, unknown> | null, incomplete = 0) => ({ measured: withTarget, withTarget, belowTarget: below, incomplete, worst: worst as never });
const PROJECTS: ExecutiveProductivityProject[] = [
  { projectId: "p-A", code: "A", name: "Project A", reason: null, summary: { activities: 4, reason: null,
    labour: resource(2, 3, { activityCode: "BLK", name: "بلوك", nameEn: "Blockwork", measureUnit: "m2", actual: 1.2, target: 2, variancePercent: -40 }, 1),
    equipment: resource(0, 1, null) } },
  { projectId: "p-B", code: "B", name: "Project B", reason: null, summary: { activities: 2, reason: null,
    labour: resource(1, 2, { activityCode: "CON", name: "صب", nameEn: "Concrete", measureUnit: "m3", actual: 0.5, target: 1, variancePercent: -50 }),
    equipment: resource(1, 1, { activityCode: "EXC", name: "حفر", nameEn: "Excavation", measureUnit: "m3", actual: 3, target: 5, variancePercent: -40 }) } },
  { projectId: "p-C", code: "C", name: "Project C", reason: null, summary: { activities: 0, reason: "no_reports", labour: resource(0, 0, null), equipment: resource(0, 0, null) } },
  { projectId: "p-D", code: "D", name: "Project D", reason: "no_pmc_access", summary: null },
  { projectId: "p-E", code: "E", name: "Project E", reason: "source_failed", summary: null },
];

describe("rollupProductivity", () => {
  it("counts activities below target over those with a target across the projects with figures; never sums a productivity", () => {
    const roll = rollupProductivity(PROJECTS);
    expect(roll).toMatchObject({ total: 5, withFigures: 2, labour: { below: 3, withTarget: 5, incomplete: 1 }, equipment: { below: 1, withTarget: 2, incomplete: 0 } });
    expect(Object.fromEntries(roll.missing)).toEqual({ no_reports: ["C"], no_pmc_access: ["D"], source_failed: ["E"] });
    expect(JSON.stringify(roll)).not.toMatch(/"actual"|"target"/);
  });
});

describe("ExecutiveProductivity", () => {
  afterEach(() => { cleanup(); state.language = "en"; state.data = undefined; state.error = null; });

  it("full data: this month's period, the portfolio counts, and each project's activity furthest below target with its unit, linked to its page", () => {
    state.data = { from: "2026-12-01", to: "2026-12-31", projects: PROJECTS };
    render(<ExecutiveProductivity tenantId="t-1" />);
    expect(state.input).toEqual({ tenantId: "t-1", from: "2026-12-01", to: "2026-12-31" });
    expect(document.querySelector("[data-covered]")!.getAttribute("data-covered")).toBe("2/5");
    expect(document.querySelector("[data-labour-below]")!.getAttribute("data-labour-below")).toBe("3/5");
    const a = document.querySelector('[data-prod-project="A"]')!;
    expect(a.textContent).toContain("BLK · Blockwork");
    expect(a.textContent).toContain("m²/labour hour");
    expect(a.textContent).toContain("-40");
    expect(a.textContent).toContain("No activity below target");
    expect(a.querySelector("a")!.getAttribute("href")).toBe("/projects/t-1/p-A/productivity");
  });

  it("no data, no access, a failed project: «not available» and why, never 0, and the other projects still shown", () => {
    state.data = { from: "2026-12-01", to: "2026-12-31", projects: PROJECTS };
    render(<ExecutiveProductivity tenantId="t-1" />);
    expect(document.querySelector('[data-prod-project="C"]')!.textContent).toContain("Not available: no sent daily report in the period");
    expect(document.querySelector('[data-prod-project="D"]')!.textContent).toContain("Not available: no permission to read PMC data");
    expect(document.querySelector('[data-prod-project="E"]')!.getAttribute("data-prod-reason")).toBe("source_failed");
    expect(document.querySelector('[data-prod-project="B"]')!.textContent).toContain("EXC · Excavation");
  });

  it("no project has figures: the portfolio counts say «not available», not 0 (Arabic)", () => {
    state.language = "ar";
    state.data = { from: "2026-12-01", to: "2026-12-31", projects: PROJECTS.slice(2) };
    render(<ExecutiveProductivity tenantId="t-1" />);
    expect(document.querySelector("[data-labour-below]")!.textContent).toContain("غير متاح");
    expect(screen.getByText("الإنتاجية: العمالة والمعدات")).toBeTruthy();
  });

  it("no activity has a target: says so instead of «0 below target of 0»", () => {
    const none = (incomplete: number) => resource(0, 0, null, incomplete);
    state.data = { from: "2026-12-01", to: "2026-12-31", projects: [{ projectId: "p-F", code: "F", name: "Project F", reason: null, summary: { activities: 3, reason: null, labour: none(3), equipment: none(0) } }] };
    render(<ExecutiveProductivity tenantId="t-1" />);
    const row = document.querySelector('[data-prod-project="F"]')!;
    expect(row.textContent).toContain("Labour · No activity has a target set · 3 with incomplete data");
    expect(row.textContent).not.toContain("0 activities below target");
    expect(document.querySelector("[data-labour-below]")!.textContent).toContain("No activity has a target set");
  });

  it("the whole read fails: the section says so, nothing is thrown", () => {
    state.error = { message: "boom" };
    render(<ExecutiveProductivity tenantId="t-1" />);
    expect(screen.getByText("Executive source error safely")).toBeTruthy();
  });
});
