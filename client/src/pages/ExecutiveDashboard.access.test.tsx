/** @vitest-environment jsdom */
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ExecutiveDashboard from "./ExecutiveDashboard";
import { expectEmptySubmitRefused } from "@/test/checkedFormExpect";

const state = vi.hoisted(() => ({
  error: { message: "forbidden" } as unknown,
  data: undefined as unknown,
  projectsError: null as unknown,
  cashError: null as unknown,
  cashData: undefined as unknown,
  metricsRenderFailure: false,
  metricsLoading: false,
  metricsError: null as unknown,
}));

const card = (key: string, extra: Record<string, unknown>) => ({ key, state: "ok", value: null, source: null, reason: null, conflict: null, asOf: null, ageDays: null, stale: false, ...extra });
const OK_CARDS = [card("budget", { value: 100, source: "budget_lines", asOf: "2026-12-01T00:00:00.000Z", ageDays: 3 }), card("actual", { value: 60, source: "cost_entries", asOf: "2026-12-02T00:00:00.000Z", ageDays: 2 }), card("forecast", { state: "unavailable", reason: "NO_FORECAST_METHOD" })];

vi.mock("@/components/pmc/PortfolioDelayAnswer", () => ({ PortfolioDelayAnswer: ({ tenantId, enabled }: { tenantId: string; enabled?: boolean }) => <section data-portfolio-delay="mock" data-tenant={tenantId} data-enabled={String(enabled ?? true)} /> }));
vi.mock("@/components/ExecutiveExceptions", () => ({ ExecutiveExceptions: ({ tenantId }: { tenantId: string }) => <section data-executive-exceptions="mock" data-tenant={tenantId} /> }));
vi.mock("@/components/ExecutiveTopRisks", () => ({ ExecutiveTopRisks: ({ tenantId }: { tenantId: string }) => <section data-executive-top-risks="mock" data-tenant={tenantId} /> }));
vi.mock("@/components/ExecutiveProductivity", () => ({ ExecutiveProductivity: ({ tenantId }: { tenantId: string }) => <section data-executive-productivity="mock" data-tenant={tenantId} /> }));
vi.mock("@/components/OwnerSelect", () => ({ OwnerSelect: () => null }));
vi.mock("wouter", () => ({
  useParams: () => ({ tenantId: "tenant-1" }),
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: (false) ? "ar" : "en", isRtl: false }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/components/EnterpriseNavigation", () => ({ EnterpriseNavigation: () => <nav>Navigation</nav> }));
vi.mock("@/components/DashboardSectionReporter", () => ({ DashboardSectionReporter: () => null }));
vi.mock("./PortfolioCashFlowChart", () => ({ default: () => <div>Cash chart</div> }));
vi.mock("lucide-react", async importOriginal => {
  const actual = await importOriginal<typeof import("lucide-react")>();
  return { ...actual, Scale: (props: React.SVGProps<SVGSVGElement>) => { if (state.metricsRenderFailure) throw new Error("deliberate executive metrics render failure"); return <svg {...props} />; } };
});
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: (error: { message?: string }) => error.message === "forbidden" ? "Access denied safely" : "Executive source error safely" }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ dashboards: { invalidate: vi.fn() } }),
    dashboards: {
      executiveMetrics: { useQuery: () => ({ isLoading: state.metricsLoading, error: state.metricsError ?? state.error, data: state.metricsError ? undefined : state.data ? { totals: (state.data as { totals: unknown }).totals, costCards: (state.data as { costCards?: unknown }).costCards ?? OK_CARDS } : undefined }) },
      executiveProjects: { useQuery: () => ({ isLoading: false, error: state.projectsError ?? state.error, data: state.projectsError || state.error ? undefined : state.data ? { projects: (state.data as { projects: unknown }).projects } : undefined }) },
      executiveDecisions: { useQuery: () => ({ isLoading: false, error: state.error, data: state.data ? { decisions: (state.data as { decisions: unknown }).decisions } : undefined }) },
      executiveCashFlow: { useQuery: () => ({ isLoading: false, error: state.cashError, data: state.cashData }) },
    },
    search: { quick: { useQuery: () => ({ data: undefined, error: null, isFetching: false }) } },
    navigation: { get: { useQuery: ({ tenantId, projectId }: { tenantId: string; projectId?: string }) => ({ data: projectId === "project-1" ? [{ id: "project-controls", href: `/projects/${tenantId}/${projectId}/controls` }] : [] }) } },
    profitability: { portfolio: { useQuery: () => ({ isLoading: false, error: null, data: { total: { currency: "SAR", fpac: 0 }, projects: [], unavailable: [] } }) } },
    executive: { createDecision: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null, isSuccess: false }) } },
  },
}));

describe("ExecutiveDashboard access", () => {
  afterEach(() => { cleanup(); state.error = { message: "forbidden" }; state.data = undefined; state.projectsError = null; state.cashError = null; state.cashData = undefined; state.metricsRenderFailure = false; state.metricsLoading = false; });

  it("shows a localized denial and omits executive controls when executive data is forbidden", () => {
    render(<ExecutiveDashboard />);
    expect(screen.getByText("Access denied safely")).toBeTruthy();
    expect(screen.queryByText("Leadership view")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save decision draft" })).toBeNull();
  });

  it("renders the Dashio product label only inside an authorized executive dashboard", () => {
    state.error = null;
    state.data = {
      totals: { budget: 100, actual: 60, forecast: 90 },
      projects: [{ id: "project-1", code: "EX-01", name: "Executive evidence", status: "active", health: { status: "green" }, forecastCost: 90, remainingBudget: 40, totalExposure: 0 }],
      decisions: [],
    };
    state.cashData = { cashFlow: { plannedBudget: 100, actualCost: 60, committedAmount: 0, remainingBudget: 40, totalExposure: 0 }, cashFlowByPortfolio: [], cashFlowByProject: [] };
    render(<ExecutiveDashboard />);

    expect(screen.getByText("Dashio")).toBeTruthy(); expect(screen.queryByText("PROJECT OS")).toBeNull(); // I3: the retired name is not shown
    expect(screen.getAllByText("EX-01 · Executive evidence").length).toBeGreaterThan(0);
  });

  it("I4 (4 د): the first-view answer «where the projects stand» is on the dashboard, right under the title, and reads only after the headline has answered (never in its tRPC batch)", () => {
    state.error = null;
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [], decisions: [] };
    render(<ExecutiveDashboard />);
    const answer = document.querySelector("[data-portfolio-delay]")!;
    expect(answer.getAttribute("data-tenant")).toBe("tenant-1");
    expect(answer.getAttribute("data-enabled")).toBe("true");
    expect(answer.compareDocumentPosition(screen.getByText("Current budget")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    cleanup();
    state.metricsLoading = true;
    render(<ExecutiveDashboard />);
    expect(document.querySelector("[data-portfolio-delay]")!.getAttribute("data-enabled")).toBe("false");
  });

  it("Q-102 (batch 4): «waiting on management» is on the dashboard for the tenant, before the money cards", () => {
    state.error = null;
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [], decisions: [] };
    render(<ExecutiveDashboard />);
    const section = document.querySelector("[data-executive-exceptions]")!;
    expect(section.getAttribute("data-tenant")).toBe("tenant-1");
    expect(section.compareDocumentPosition(screen.getByText("Current budget")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("Q-102 (batch 5): the productivity section is on the dashboard for the tenant", () => {
    state.error = null;
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [], decisions: [] };
    render(<ExecutiveDashboard />);
    expect(document.querySelector("[data-executive-productivity]")!.getAttribute("data-tenant")).toBe("tenant-1");
  });

  it("Q-102 (batch 8): the top risks section is on the dashboard for the tenant, right after «waiting on management»", () => {
    state.error = null;
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [], decisions: [] };
    render(<ExecutiveDashboard />);
    const section = document.querySelector("[data-executive-top-risks]")!;
    expect(section.getAttribute("data-tenant")).toBe("tenant-1");
    expect(document.querySelector("[data-executive-exceptions]")!.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("Q-102 (batch 11): each cash-flow figure carries its formula, and each source its date — a stale one with its age, an empty one says so", () => {
    state.error = null;
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [], decisions: [] };
    state.cashData = { cashFlow: { plannedBudget: 100, actualCost: 60, committedAmount: 10, remainingBudget: 30, totalExposure: 70 }, cashFlowByPortfolio: [], cashFlowByProject: [],
      cashFlowSources: { budget: { asOf: "2026-12-10T00:00:00.000Z", ageDays: 2, stale: false }, cost: { asOf: "2026-10-01T00:00:00.000Z", ageDays: 72, stale: true }, commitment: null } };
    render(<ExecutiveDashboard />);
    const formula = (key: string) => document.querySelector(`[data-cash-formula="${key}"]`)?.textContent;
    expect(formula("budget")).toBe("Σ current amount of the budget lines");
    expect(formula("actual")).toBe("Σ posted cost entries");
    expect(formula("committed")).toBe("Σ (commitment value − settled) over approved commitments (no drafts, none cancelled)");
    expect(formula("exposure")).toBe("actual + commitments + inventory value");
    expect(formula("remaining")).toBe("planned − total exposure");
    expect(document.querySelector("[data-cash-source='budget']")?.getAttribute("data-as-of")).toBe("2026-12-10T00:00:00.000Z");
    expect(document.querySelector("[data-cash-source='budget'] [data-cash-stale]")).toBeNull();
    expect(document.querySelector("[data-cash-source='cost'] [data-cash-stale]")?.textContent).toBe("(Stale: 72 days old)");
    expect(document.querySelector("[data-cash-source='commitment']")?.textContent).toBe(" · Commitments no records");
  });

  it("Q-102 (batch 12): unapproved drafts are left out of the figures and the page says how many and how much; none, no line", () => {
    state.error = null;
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [], decisions: [] };
    state.cashData = { cashFlow: { plannedBudget: 100, actualCost: 60, committedAmount: 10, remainingBudget: 30, totalExposure: 70 }, cashFlowByPortfolio: [], cashFlowByProject: [], cashFlowSources: null,
      unapproved: { costCount: 2, costAmount: 75, commitmentCount: 1, commitmentAmount: 300 } };
    const { unmount } = render(<ExecutiveDashboard />);
    const line = document.querySelector("[data-cash-unapproved]")?.textContent ?? "";
    expect(line).toMatch(/^Unapproved, left out of the figures: 2 draft cost entries \(.*75.*\) · 1 draft commitments \(.*300.*\)$/);
    unmount();
    state.cashData = { cashFlow: { plannedBudget: 100, actualCost: 60, committedAmount: 10, remainingBudget: 30, totalExposure: 70 }, cashFlowByPortfolio: [], cashFlowByProject: [], cashFlowSources: null,
      unapproved: { costCount: 0, costAmount: 0, commitmentCount: 0, commitmentAmount: 0 } };
    render(<ExecutiveDashboard />);
    expect(document.querySelector("[data-cash-unapproved]")).toBeNull();
  });

  it("Q-102 (batch 10): the attention list dates each health assessment, flags a stale one with its age, and shows no forecast figure without a source", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-12T12:00:00.000Z"));
    try {
      state.error = null;
      state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, decisions: [], projects: [
        { id: "p-fresh", code: "EX-01", name: "Fresh", status: "active", health: { status: "green", periodAt: "2026-12-01T00:00:00.000Z" }, forecastCost: 777 },
        { id: "p-old", code: "EX-02", name: "Old", status: "active", health: { status: "amber", periodAt: "2026-09-01T00:00:00.000Z" }, forecastCost: 0 },
        { id: "p-none", code: "EX-03", name: "None", status: "active", health: null, forecastCost: 0 },
      ] };
      render(<ExecutiveDashboard />);
      const row = (code: string) => document.querySelector(`[data-attention-row="${code}"]`)!;
      expect(row("EX-01").querySelector("[data-health-as-of]")?.getAttribute("data-health-as-of")).toBe("2026-12-01T00:00:00.000Z");
      expect(row("EX-01").querySelector("[data-health-stale]")).toBeNull();
      expect(row("EX-02").querySelector("[data-health-stale]")?.getAttribute("data-health-stale")).toBe("102");
      expect(row("EX-02").textContent).toContain("Stale: 102 days old");
      expect(row("EX-03").textContent).toContain("Not assessed");
      expect(row("EX-03").querySelector("[data-health-as-of]")).toBeNull();
      // the stored forecast_cost column has no writer and no formula: it is never shown as a figure
      expect(row("EX-01").textContent).not.toContain("777");
      expect(row("EX-01").querySelector("[data-forecast-unavailable]")?.getAttribute("data-forecast-unavailable")).toBe("NO_FORECAST_METHOD");
      expect(row("EX-01").textContent).toContain("forecast profit is in «Project profitability»");
    } finally {
      vi.useRealTimers();
    }
  });

  it("D-28 (G-170): an empty cash-flow section says where the figures come from and links to the projects", () => {
    state.error = null;
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [], decisions: [] };
    state.cashData = { cashFlow: null, cashFlowByPortfolio: [], cashFlowByProject: [] };
    render(<ExecutiveDashboard />);
    expect(screen.getByText("It appears once a project's planned cash flow is entered in the project baseline.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open the projects" }).getAttribute("href")).toBe("/projects/tenant-1");
  });

  it("keeps executive indicators and decisions available when only the cash-flow source fails", () => {
    state.error = null;
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [{ id: "project-1", code: "EX-01", name: "Executive evidence", status: "active", health: { status: "green" }, forecastCost: 90 }], decisions: [{ id: "decision-1", problem: "Approve recovery", status: "open" }] };
    state.cashError = { message: "cash source unavailable" };
    render(<ExecutiveDashboard />);
    expect(screen.getByText("Leadership view")).toBeTruthy();
    expect(screen.getByText("Approve recovery")).toBeTruthy();
    expect(screen.getByText("This section could not be loaded. The rest of the dashboard remains available.")).toBeTruthy();
  });

  it("keeps executive indicators and decisions available when only the projects source fails", () => {
    state.error = null;
    state.projectsError = { message: "projects source unavailable" };
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [], decisions: [{ id: "decision-1", problem: "Approve recovery", status: "open" }] };
    state.cashData = { cashFlow: { plannedBudget: 100, actualCost: 60, committedAmount: 0, remainingBudget: 40, totalExposure: 0 }, cashFlowByPortfolio: [], cashFlowByProject: [] };
    render(<ExecutiveDashboard />);
    expect(screen.getByText("Leadership view")).toBeTruthy();
    expect(screen.getByText("Approve recovery")).toBeTruthy();
    expect(screen.getByText("Executive source error safely")).toBeTruthy();
  });

  it("keeps an empty executive section distinct from a source error and a denied dashboard", () => {
    state.error = null;
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [], decisions: [] };
    state.cashError = { message: "cash source unavailable" };
    render(<ExecutiveDashboard />);
    expect(screen.getAllByText("No portfolio data is available in the current access scope.").length).toBeGreaterThan(0);
    expect(screen.getByText("This section could not be loaded. The rest of the dashboard remains available.")).toBeTruthy();
    expect(screen.queryByText("Access denied safely")).toBeNull();
  });

  it("contains a deliberate metrics render failure while decisions remain available", () => {
    state.error = null;
    state.metricsRenderFailure = true;
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [], decisions: [{ id: "decision-1", problem: "Approve recovery", status: "open" }] };
    state.cashData = { cashFlow: { plannedBudget: 100, actualCost: 60, committedAmount: 0, remainingBudget: 40, totalExposure: 0 }, cashFlowByPortfolio: [], cashFlowByProject: [] };
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<ExecutiveDashboard />);
    expect(screen.getByText("This section could not be loaded. The rest of the dashboard remains available.")).toBeTruthy();
    expect(screen.getByText("Approve recovery")).toBeTruthy();
    consoleError.mockRestore();
  });
});

describe("ExecutiveDashboard checks its forms in the page's language (D-65)", () => {
  it("its forms stop an empty submit and say so in English under the first field", () => {
    cleanup();
    state.error = null;
    state.data = { totals: { budget: 100, actual: 60, forecast: 90 }, projects: [{ id: "project-1", code: "EX-01", name: "Executive evidence", status: "active", health: { status: "green" }, forecastCost: 90, remainingBudget: 40, totalExposure: 0 }], decisions: [] };
    render(<ExecutiveDashboard />);
    const forms = Array.from(document.querySelectorAll<HTMLFormElement>("form")).filter(node => node.querySelector("[required]"));
    expect(forms.length).toBeGreaterThan(0);
    expectEmptySubmitRefused(forms[0], "en", vi.fn());
  });
});

describe("Q-102: the executive money cards say their source and date, or «not available» and why, and show a conflict without choosing", () => {
  afterEach(() => { cleanup(); state.error = { message: "forbidden" }; state.data = undefined; });
  const show = (costCards: unknown[]) => { state.error = null; state.data = { totals: { budget: 0, actual: 0, forecast: 0 }, costCards, projects: [], decisions: [] }; render(<ExecutiveDashboard />); };
  const cardEl = (key: string) => document.querySelector(`[data-cost-card="${key}"]`)!;

  it("full data: the value, its source and formula, and its last update", () => {
    show(OK_CARDS);
    expect(cardEl("budget").querySelector("[data-cost-value]")!.textContent).toBe("100");
    expect(cardEl("budget").querySelector("[data-cost-source]")!.textContent).toBe("Source: budget lines — sum of each line's current amount");
    expect(cardEl("budget").querySelector("[data-cost-as-of]")!.textContent).toBe("Last updated: 2026-12-01");
    expect(cardEl("actual").querySelector("[data-cost-source]")!.textContent).toBe("Source: cost entries — sum of the posted entries (no drafts, none voided)");
    expect(cardEl("budget").querySelector("[data-cost-stale]")).toBeNull();
  });

  it("no data: «Not available» and the reason, never 0 — the forecast has no company-wide method", () => {
    show([card("budget", { state: "unavailable", reason: "NO_BUDGET_LINES" }), card("actual", { state: "unavailable", reason: "NO_COST_ENTRIES" }), card("forecast", { state: "unavailable", reason: "NO_FORECAST_METHOD" })]);
    for (const key of ["budget", "actual", "forecast"]) { expect(cardEl(key).querySelector("[data-cost-value]")).toBeNull(); expect(cardEl(key).querySelector("[data-cost-unavailable]")!.textContent).toContain("Not available"); }
    expect(cardEl("budget").textContent).toContain("No budget lines in your projects yet.");
    expect(cardEl("forecast").textContent).toContain("«Project profitability» below");
    expect(cardEl("actual").textContent).not.toMatch(/(^|\D)0(\D|$)/);
  });

  it("stale: the card is marked with its age", () => {
    show([card("budget", { value: 100, source: "budget_lines", asOf: "2026-10-01T00:00:00.000Z", ageDays: 71, stale: true }), OK_CARDS[1], OK_CARDS[2]]);
    expect(cardEl("budget").querySelector("[data-cost-stale]")!.textContent).toBe("Stale: 71 days old");
  });

  it("two figures disagree: both are shown, neither is chosen as the value", () => {
    show([OK_CARDS[0], card("actual", { state: "conflict", source: "cost_entries", conflict: { stored: 75, computed: 60 } }), OK_CARDS[2]]);
    const conflict = cardEl("actual").querySelector("[data-cost-conflict]")!;
    expect(conflict.textContent).toContain("Two figures disagree; neither is chosen");
    expect(conflict.textContent).toContain("Recorded on the project: 75");
    expect(conflict.textContent).toContain("Computed from the source: 60");
    expect(cardEl("actual").querySelector("[data-cost-value]")).toBeNull();
  });

  it("a source failing: only the money section says it could not be loaded (no 0), and the decisions stay", () => {
    state.error = null; state.metricsError = { message: "metrics source unavailable" };
    state.data = { totals: { budget: 0, actual: 0, forecast: 0 }, projects: [], decisions: [{ id: "d1", problem: "Approve recovery", status: "open" }] };
    render(<ExecutiveDashboard />);
    state.metricsError = null;
    expect(document.querySelector("[data-cost-card]")).toBeNull();
    expect(screen.getByText("Executive source error safely")).toBeTruthy();
    expect(screen.getByText("Approve recovery")).toBeTruthy();
  });
});
