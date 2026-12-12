/** @vitest-environment jsdom */
// Q-102 (batch 4): the executive's «waiting on management» section — full data, none, not available with its reason, stale with its age, two sources
// that disagree (both shown, neither chosen), one failed source (named, the rest shown), and the whole read failing (the section only).
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExecutiveExceptions } from "./ExecutiveExceptions";

const state = vi.hoisted(() => ({ language: "en" as "ar" | "en", data: undefined as unknown, error: null as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: state.language === "ar", language: state.language, isRtl: state.language === "ar" }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => <a href={href} className={className}>{children}</a> }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Executive source error safely" }));
vi.mock("@/lib/trpc", () => ({ trpc: { dashboards: { executiveExceptions: { useQuery: () => ({ isLoading: false, error: state.error, data: state.data, refetch: vi.fn() }) } } } }));

const AS_OF = new Date("2026-12-12T08:00:00Z");
const delay = (code: string, extra: Record<string, unknown>) => ({ projectId: `p-${code}`, code, name: `Project ${code}`, state: "late", days: null, reason: null, baselineAt: new Date("2026-11-01T00:00:00Z"), forecastAt: new Date("2026-11-21T00:00:00Z"), forecastSource: "current_schedule", actualAt: null, conflict: null, dataDate: new Date("2026-12-10T00:00:00Z"), dataAgeDays: 2, stale: false, ...extra });
const item = (id: string, extra: Record<string, unknown>) => ({ id, kind: "decision", severity: "warning", projectId: "p-A", projectCode: "A", projectName: "Project A", label: "open_decision", detail: "Approve recovery plan", impactDays: null, impactCost: null, dueAt: null, since: null, ...extra });
const FULL = {
  asOf: AS_OF, projectCount: 4, failed: [],
  delays: [
    delay("A", { state: "late", days: 20 }),
    delay("B", { state: "unavailable", reason: "no_baseline", baselineAt: null, forecastAt: null, forecastSource: null }),
    delay("C", { state: "conflict", conflict: { projectForecastDays: 30, scheduleDays: 5 }, forecastSource: "project_forecast" }),
    delay("D", { state: "on_time", days: -3, dataAgeDays: 40, stale: true }),
  ],
  items: [
    item("delay:p-A", { kind: "delay", severity: "critical", label: "forecast_finish_delayed", detail: "20", impactDays: 20 }),
    item("decision:1", { kind: "decision", impactDays: 10, impactCost: 50_000, since: new Date("2026-12-01T00:00:00Z") }),
    item("conflict:p-C", { kind: "forecast_conflict", projectId: "p-C", projectCode: "C", label: "forecast_conflict", detail: "30/5" }),
  ],
};

describe("ExecutiveExceptions", () => {
  afterEach(() => { cleanup(); state.language = "en"; state.data = undefined; state.error = null; });

  it("full data: the delay in days with its source and dates, and the items in the server's ranking, each linked to the page that holds its data", () => {
    state.data = FULL;
    render(<ExecutiveExceptions tenantId="t-1" />);
    const late = document.querySelector('[data-delay-project="A"]')!;
    expect(late.getAttribute("data-delay-days")).toBe("20");
    expect(late.textContent).toContain("20 days late");
    expect(late.textContent).toContain("from the current schedule");
    expect(late.querySelector("a")!.getAttribute("href")).toBe("/projects/t-1/p-A/schedule");
    expect(Array.from(document.querySelectorAll("[data-item-kind]")).map(node => node.getAttribute("data-item-kind"))).toEqual(["delay", "decision", "forecast_conflict"]);
    const decision = document.querySelector('[data-item-kind="decision"]')!;
    expect(decision.textContent).toContain("10 days");
    expect(decision.textContent).toContain("Recorded cost impact");
    expect(decision.querySelector("a")!.getAttribute("href")).toBe("/projects/t-1/p-A/controls");
    expect(screen.getByText(/Computed at/)).toBeTruthy();
  });

  it("no baseline: «not available» and why, never 0", () => {
    state.data = FULL;
    render(<ExecutiveExceptions tenantId="t-1" />);
    const row = document.querySelector('[data-delay-project="B"]')!;
    expect(row.getAttribute("data-delay-state")).toBe("unavailable");
    expect(row.getAttribute("data-delay-days")).toBe("");
    expect(row.textContent).toContain("Not available: no approved baseline");
    expect(row.textContent).not.toMatch(/\b0 days\b/);
  });

  it("two sources that disagree: both differences are shown and no single delay is chosen", () => {
    state.data = FULL;
    render(<ExecutiveExceptions tenantId="t-1" />);
    const row = document.querySelector('[data-delay-project="C"]')!;
    expect(row.getAttribute("data-delay-state")).toBe("conflict");
    expect(row.getAttribute("data-delay-days")).toBe("");
    expect(row.textContent).toContain("project forecast +30 days, current schedule +5 days");
    expect(row.textContent).not.toContain("days late");
  });

  it("stale: the schedule's age is labelled", () => {
    state.data = FULL;
    render(<ExecutiveExceptions tenantId="t-1" />);
    const row = document.querySelector('[data-delay-project="D"]')!;
    expect(row.querySelector("[data-stale]")!.textContent).toBe("Stale: 40 days old");
    expect(row.textContent).toContain("3 days ahead");
  });

  it("no data: says nothing waits on a decision, and no projects in scope says so", () => {
    state.data = { asOf: AS_OF, projectCount: 2, delays: [], items: [], failed: [] };
    render(<ExecutiveExceptions tenantId="t-1" />);
    expect(screen.getByText("Nothing in your scope is waiting on a decision.")).toBeTruthy();
    cleanup();
    state.data = { asOf: AS_OF, projectCount: 0, delays: [], items: [], failed: [] };
    render(<ExecutiveExceptions tenantId="t-1" />);
    expect(screen.getByText("No projects in your executive scope.")).toBeTruthy();
  });

  it("one source failed: it is named and what the other sources returned is still shown (Arabic)", () => {
    state.language = "ar";
    state.data = { ...FULL, delays: null, failed: ["schedule"], items: FULL.items.filter(row => row.kind === "decision") };
    render(<ExecutiveExceptions tenantId="t-1" />);
    const note = document.querySelector("[data-exceptions-failed]")!;
    expect(note.getAttribute("data-exceptions-failed")).toBe("schedule");
    expect(note.textContent).toContain("تعذّرت قراءة: الجدول الزمني");
    expect(document.querySelector('[data-item-kind="decision"]')).toBeTruthy();
    expect(screen.getByText("ما ينتظر قرار الإدارة")).toBeTruthy();
  });

  it("the whole read fails: the section says so, nothing is thrown", () => {
    state.error = { message: "boom" };
    render(<ExecutiveExceptions tenantId="t-1" />);
    expect(screen.getByText("Executive source error safely")).toBeTruthy();
  });
});
