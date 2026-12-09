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
}));

vi.mock("@/components/pmc/PortfolioDelayAnswer", () => ({ PortfolioDelayAnswer: ({ tenantId, enabled }: { tenantId: string; enabled?: boolean }) => <section data-portfolio-delay="mock" data-tenant={tenantId} data-enabled={String(enabled ?? true)} /> }));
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
      executiveMetrics: { useQuery: () => ({ isLoading: state.metricsLoading, error: state.error, data: state.data ? { totals: (state.data as { totals: unknown }).totals } : undefined }) },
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
