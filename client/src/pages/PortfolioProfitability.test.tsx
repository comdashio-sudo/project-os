/** @vitest-environment jsdom */
import React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PortfolioProfitability } from "./PortfolioProfitability";

const state = vi.hoisted(() => ({ arabic: false, query: {} as Record<string, unknown> }));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: state.arabic, language: (state.arabic) ? "ar" : "en", isRtl: state.arabic }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { profitability: { portfolio: { useQuery: () => state.query } } } }));
afterEach(() => { cleanup(); state.arabic = false; state.query = {}; });

describe("PortfolioProfitability", () => {
  it("lists losing projects first with a coloured movement and links to each project", () => {
    state.query = { isLoading: false, error: null, data: { total: { currency: "SAR", fpac: 130 }, projects: [{ projectId: "p2", code: "B", name: "Loss", currency: "SAR", fpac: -70, movement: -20 }, { projectId: "p1", code: "A", name: "Gain", currency: "SAR", fpac: 200, movement: null }], unavailable: [{ projectId: "p3", code: "C", name: "No data", reason: "EVM_UNAVAILABLE" }] } };
    render(<PortfolioProfitability tenantId="t" />);
    const rows = screen.getAllByTestId("portfolio-row");
    expect(rows.map(row => row.textContent)).toEqual([expect.stringContaining("B · Loss"), expect.stringContaining("A · Gain")]);
    expect(rows[0].textContent).toContain("-70 SAR");
    expect(rows[0].textContent).toContain("▼ -20 SAR");
    expect(rows[1].textContent).toContain("No earlier snapshot");
    expect(within(rows[0]).getByText("Open").getAttribute("href")).toBe("/projects/t/p2/profitability");
    expect(screen.getByTestId("portfolio-total").textContent).toBe("130 SAR");
    expect(screen.getByText(/could not be calculated: C/)).toBeTruthy();
  });

  it("withholds the total when currencies differ, and shows loading, error and empty states", () => {
    state.query = { isLoading: false, error: null, data: { total: null, projects: [{ projectId: "p1", code: "A", name: "n", currency: "SAR", fpac: 1, movement: 0 }], unavailable: [] } };
    const { unmount } = render(<PortfolioProfitability tenantId="t" />);
    expect(screen.queryByTestId("portfolio-total")).toBeNull();
    expect(screen.getByText(/different currencies/)).toBeTruthy();
    unmount();
    state.query = { isLoading: true, error: null, data: undefined };
    const loading = render(<PortfolioProfitability tenantId="t" />);
    expect(screen.getByText("Calculating profitability…")).toBeTruthy();
    loading.unmount();
    state.query = { isLoading: false, error: new Error("x"), data: undefined };
    const failed = render(<PortfolioProfitability tenantId="t" />);
    expect(screen.getByRole("alert")).toBeTruthy();
    failed.unmount();
    state.query = { isLoading: false, error: null, data: { total: { currency: null, fpac: 0 }, projects: [], unavailable: [] } };
    render(<PortfolioProfitability tenantId="t" />);
    expect(screen.getByText("No active projects in your scope.")).toBeTruthy();
  });

  it("renders in Arabic", () => {
    state.arabic = true;
    state.query = { isLoading: true, error: null, data: undefined };
    render(<PortfolioProfitability tenantId="t" />);
    expect(screen.getByText("جارٍ احتساب الربحية…")).toBeTruthy();
    expect(screen.getByText("ربحية المشاريع")).toBeTruthy();
  });

  it("Q-102: names why each project could not be calculated", () => {
    state.arabic = true;
    state.query = { isLoading: false, error: null, data: { total: { currency: "SAR", fpac: 1 }, projects: [{ projectId: "p1", code: "A", name: "n", currency: "SAR", fpac: 1, movement: 0 }], unavailable: [{ projectId: "p2", code: "B", name: "x", reason: "NO_CONTRACT_VALUE" }, { projectId: "p3", code: "C", name: "y", reason: "NO_COST_BASIS" }, { projectId: "p4", code: "D", name: "z", reason: "SOMETHING_NEW" }] } };
    render(<PortfolioProfitability tenantId="t" />);
    expect(screen.getByText("مشاريع تعذر احتسابها: B (لا قيمة عقد)، C (لا ميزانية ولا تكلفة فعلية)، D")).toBeTruthy();
  });

  it("Q-102: dates each movement by its snapshot, flags a stale one with its age, and names why a movement is missing", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-12T12:00:00.000Z"));
    try {
      state.query = { isLoading: false, error: null, data: { total: { currency: "SAR", fpac: 4 }, unavailable: [], projects: [
        { projectId: "p1", code: "A", name: "fresh", currency: "SAR", fpac: 1, movement: 5, movementSince: "2026-12-01T00:00:00.000Z", movementReason: null },
        { projectId: "p2", code: "B", name: "old", currency: "SAR", fpac: 1, movement: -5, movementSince: "2026-09-01T00:00:00.000Z", movementReason: null },
        { projectId: "p3", code: "C", name: "first", currency: "SAR", fpac: 1, movement: null, movementSince: null, movementReason: "NO_PREVIOUS_SNAPSHOT" },
        { projectId: "p4", code: "D", name: "broken", currency: "SAR", fpac: 1, movement: null, movementSince: null, movementReason: "EVM_UNAVAILABLE" },
      ] } };
      const { container } = render(<PortfolioProfitability tenantId="t" />);
      const row = (code: string) => screen.getAllByTestId("portfolio-row").find(r => r.textContent?.startsWith(code))!;
      expect(row("A").querySelector("[data-movement-since]")?.getAttribute("data-movement-since")).toBe("2026-12-01T00:00:00.000Z");
      expect(row("A").querySelector("[data-movement-stale]")).toBeNull();
      expect(row("B").querySelector("[data-movement-stale]")?.getAttribute("data-movement-stale")).toBe("102");
      expect(row("B").textContent).toContain("Stale: 102 days old");
      expect(row("C").textContent).toContain("No earlier snapshot");
      expect(row("C").querySelector("[data-movement-since]")).toBeNull();
      expect(row("D").querySelector("[data-movement-reason]")?.getAttribute("data-movement-reason")).toBe("EVM_UNAVAILABLE");
      expect(row("D").textContent).toContain("Earned value could not be calculated");
      expect(row("D").textContent).not.toContain("No earlier snapshot");
      expect(container.querySelector("[data-portfolio-formula]")?.textContent).toBe("FPAC = adjusted contract value − estimate at completion (EAC)");
    } finally {
      vi.useRealTimers();
    }
  });

  it("Q-102: says it in Arabic too", () => {
    state.arabic = true;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-12T12:00:00.000Z"));
    try {
      state.query = { isLoading: false, error: null, data: { total: { currency: "SAR", fpac: 1 }, unavailable: [], projects: [{ projectId: "p2", code: "B", name: "old", currency: "SAR", fpac: 1, movement: -5, movementSince: "2026-09-01T00:00:00.000Z", movementReason: null }] } };
      render(<PortfolioProfitability tenantId="t" />);
      expect(screen.getByTestId("portfolio-row").textContent).toContain("قديمة: عمرها 102 يومًا");
      expect(screen.getByTestId("portfolio-row").textContent).toContain("منذ لقطة");
    } finally {
      vi.useRealTimers();
    }
  });
});
