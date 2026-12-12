/** @vitest-environment jsdom */
// Q-102 (batch 8): the executive's top risks — full data (exposure with its parts, linked to the project's risk register), no data (an empty register
// and «no open risk» said in words), stale (its age), conflict (residual above inherent: both shown, neither chosen), a failed source (said, no list),
// the whole read failing (the section only), and Arabic. Synthetic data only.
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExecutiveTopRisks } from "./ExecutiveTopRisks";

const state = vi.hoisted(() => ({ language: "en" as "ar" | "en", data: undefined as unknown, error: null as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: state.language === "ar", language: state.language, isRtl: state.language === "ar" }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => <a href={href} className={className}>{children}</a> }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Executive source error safely" }));
vi.mock("@/lib/trpc", () => ({ trpc: { dashboards: { executiveExceptions: { useQuery: () => ({ isLoading: false, error: state.error, data: state.data, refetch: vi.fn() }) } } } }));

const risk = (code: string, extra: Record<string, unknown> = {}) => ({
  id: `r-${code}`, projectId: "p-A", projectCode: "SYN-A", projectName: "Synthetic A", code, title: `Synthetic risk ${code}`, status: "open",
  probability: 4, severity: 5, exposure: 20, residualExposure: null, residualConflict: false, hasOwner: true,
  dueAt: new Date("2026-12-20T00:00:00Z"), overdue: false, nextReviewAt: null, reviewOverdue: false, updatedAt: new Date("2026-12-10T00:00:00Z"), ageDays: 2, stale: false, ...extra,
});
const base = { asOf: new Date("2026-12-12T08:00:00Z"), projectCount: 2, delays: [], items: [], failed: [] as string[] };
const withRisks = (topRisks: unknown, extra: Record<string, unknown> = {}) => ({ ...base, topRisks, ...extra });

describe("ExecutiveTopRisks", () => {
  afterEach(() => { cleanup(); state.language = "en"; state.data = undefined; state.error = null; });

  it("FULL DATA: the server's order, exposure with its parts and formula, owner and dates, each linked to its project's risk register", () => {
    state.data = withRisks({ recorded: 7, open: 6, items: [risk("R-1"), risk("R-2", { probability: 3, severity: 3, exposure: 9, residualExposure: 4, hasOwner: false, overdue: true, dueAt: new Date("2026-12-01T00:00:00Z") })] });
    render(<ExecutiveTopRisks tenantId="t-1" />);
    expect(Array.from(document.querySelectorAll("[data-top-risk]")).map(node => node.getAttribute("data-top-risk"))).toEqual(["R-1", "R-2"]);
    expect(document.querySelector("[data-top-risks-formula]")!.textContent).toBe("Exposure = probability × severity (each 1 to 5) · Highest 2 of 6 open risks");
    const first = document.querySelector('[data-top-risk="R-1"]')!;
    expect(first.textContent).toContain("Exposure 20 = 4 × 5");
    expect(first.querySelector("a")!.getAttribute("href")).toBe("/projects/t-1/p-A/risks");
    const second = document.querySelector('[data-top-risk="R-2"]')!;
    expect(second.textContent).toContain("Residual 4");
    expect(second.querySelector('[data-owner="no"]')).not.toBeNull();
    expect(second.querySelector("[data-overdue]")).not.toBeNull();
  });

  it("NO DATA: an empty register says «not available» and why; a register with only closed risks says there is no open risk — never a 0", () => {
    state.data = withRisks({ recorded: 0, open: 0, items: [] });
    const { container, unmount } = render(<ExecutiveTopRisks tenantId="t-1" />);
    expect(container.querySelector("[data-top-risks-state]")!.getAttribute("data-top-risks-state")).toBe("none_recorded");
    expect(screen.getByText("Not available: no risk has been recorded for the projects in your scope yet.")).toBeTruthy();
    unmount();
    state.data = withRisks({ recorded: 3, open: 0, items: [] });
    render(<ExecutiveTopRisks tenantId="t-1" />);
    expect(screen.getByText("No open risk in your scope.")).toBeTruthy();
    expect(document.querySelector("[data-top-risk]")).toBeNull();
  });

  it("STALE: a risk not changed for more than 30 days carries «stale» with its age; a passed review date is flagged", () => {
    state.data = withRisks({ recorded: 1, open: 1, items: [risk("R-OLD", { stale: true, ageDays: 41, nextReviewAt: "2026-11-30", reviewOverdue: true })] });
    render(<ExecutiveTopRisks tenantId="t-1" />);
    expect(document.querySelector("[data-stale]")!.textContent).toBe("Stale: 41 days old");
    expect(document.querySelector("[data-review-overdue]")).not.toBeNull();
  });

  it("CONFLICT: a residual above the inherent exposure shows both and says neither is chosen", () => {
    state.data = withRisks({ recorded: 1, open: 1, items: [risk("R-ODD", { probability: 2, severity: 2, exposure: 4, residualExposure: 25, residualConflict: true })] });
    render(<ExecutiveTopRisks tenantId="t-1" />);
    const row = document.querySelector('[data-top-risk="R-ODD"]')!;
    expect(row.textContent).toContain("Exposure 4 = 2 × 2");
    expect(row.textContent).toContain("Residual 25");
    expect(row.querySelector("[data-residual-conflict]")!.textContent).toBe("Conflict: the residual is above the inherent exposure; neither is chosen");
  });

  it("SOURCE FAILURE: the control records failed → «not available» with the reason, no list and no empty-state sentence", () => {
    state.data = withRisks(null, { failed: ["controls"] });
    render(<ExecutiveTopRisks tenantId="t-1" />);
    expect(document.querySelector("[data-top-risks-state]")!.getAttribute("data-top-risks-state")).toBe("failed");
    expect(screen.getByRole("status").textContent).toBe("Not available: the risk register could not be read; the rest of the dashboard is shown.");
    expect(screen.queryByText("No open risk in your scope.")).toBeNull();
  });

  it("the whole read failing shows the section's error only", () => {
    state.error = { message: "PROJECT_OS_PERMISSION_DENIED", data: { code: "FORBIDDEN" } };
    render(<ExecutiveTopRisks tenantId="t-1" />);
    expect(document.querySelector("[data-testid='executive-top-risks']")).toBeNull();
    expect(screen.getByText("Executive source error safely")).toBeTruthy();
  });

  it("reads in Arabic", () => {
    state.language = "ar";
    state.data = withRisks({ recorded: 1, open: 1, items: [risk("R-1")] });
    render(<ExecutiveTopRisks tenantId="t-1" />);
    expect(screen.getByText("أهم المخاطر")).toBeTruthy();
    expect(document.querySelector('[data-top-risk="R-1"]')!.textContent).toContain("التعرّض 20 = 4 × 5");
  });
});
