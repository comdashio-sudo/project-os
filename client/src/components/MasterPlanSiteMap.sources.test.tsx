/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Q-76 batch 1: the page's progress map reads four sources. A source that fails is said with a retry (never read as «no villa linked», which would make the
// map silently vanish); with nothing linked there is no map at all; with linked villas the map is drawn. Synthetic data only.
const state = vi.hoisted(() => ({ fail: "" as string, linked: true, noVillaPlan: false, extraVillas: 0, noPlan: false, mayUpdate: true, went: "" }));
const query = (name: string, data: unknown) => ({ data: state.fail === name ? undefined : data, error: state.fail === name ? { message: "PROJECT_OS_REQUEST_FAILED" } : null, refetch: vi.fn() });
vi.mock("@/lib/trpc", () => ({ trpc: {
  masterPlans: {
    // owner's order 07-12 13:02: the plan version, its units and its layout come in one read
    siteDrawing: { useQuery: () => query("drawing", state.noPlan ? { versionId: null, units: null, layout: null } : { versionId: "version-1",
      units: { source: "pmc", villasDenied: false, units: [{ id: "u-1", code: "101", name: "101", status: "", progressPercent: "", blockCode: "1", modelCode: "A" }] },
      layout: { polygons: [{ id: "p-1", ref: "S1", label: "V", points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 14 }, { x: 0, y: 14 }] }], links: state.linked ? [{ polygonId: "p-1", unitId: "u-1" }] : [] } }) },
    // Q-93 batch 2: the villa's BOQ beside its block and the project (a reader of BOQ money)
    boqByVilla: { useQuery: () => ({ isLoading: false, error: null, data: { moneyVisible: true, currency: "SAR", planned: 1850, executed: 1850, approved: 850, invoiced: 850, gaps: { activitiesWithoutLink: 0, unpricedApprovedLines: 0 },
      blocks: [{ blockId: "b-1", code: "1", name: "1", planned: 1850, executed: 1850, approved: 850, invoiced: 850, villas: [{ unitId: "u-1", unitNumber: 101, modelCode: "A", planned: 1850, executed: 1850, approved: 850, invoiced: 850 }] }] } }) },
  },
  pmc: { unitCard: { useQuery: (input: { unitNumber: number }) => ({ isLoading: false, error: null, data: { activities: [{ definitionId: "d1", code: "A1", name: "Walls", weightPercent: "60", status: "COMPLETE", lastChangedAt: "2026-11-30T00:00:00.000Z" }, { definitionId: "d2", code: "A2", name: "Paint", weightPercent: "40", status: "IN_PROGRESS", lastChangedAt: null }], asked: input.unitNumber } }) }, siteMap: { useQuery: () => query("progress", { units: [{ unitNumber: 101, overallPercent: 40 }] }) }, progressBoard: { useQuery: () => query("board", { units: [{ unitNumber: 101, variancePercent: state.noVillaPlan ? null : -8 }, ...Array.from({ length: state.extraVillas }, (_u, i) => ({ unitNumber: 200 + i, variancePercent: null }))] }) } },
} }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en" }) }));
vi.mock("@/lib/permissions", () => ({ useCan: () => state.mayUpdate }));
vi.mock("wouter", () => ({ useLocation: () => ["/", (to: string) => { state.went = to; }] }));
vi.mock("@/components/SectionResilience", () => ({ SectionMessage: ({ kind, onRetry }: { kind: string; onRetry?: () => void }) => <p data-section-message={kind}>{onRetry ? "retry" : ""}</p> }));
import { MasterPlanSiteMap } from "./MasterPlanSiteMap";

afterEach(() => { cleanup(); state.fail = ""; state.linked = true; state.noPlan = false; state.mayUpdate = true; state.went = ""; sessionStorage.clear(); });

describe("the map's lenses (owner's order 07-12)", () => {
  it("the lens recolours the villas and the key follows it; «against plan» counts the villa's band; the card shows status, progress and last update", () => {
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" initialModelColors={false} />);
    const fill = () => document.querySelector('[data-villa="101"] polygon')!.getAttribute("fill");
    expect(fill()).toMatch(/var\(--map-progress-/);
    expect(document.querySelector("[data-site-map-scale]")).not.toBeNull();
    fireEvent.click(document.querySelector('[data-lens="variance"]')!);
    expect(fill()).toBe("var(--map-variance-2)"); // −8 points: the «−10 … 0» band
    expect(document.querySelector('[data-key-variance="slight"]')!.textContent).toContain("1");
    expect(document.querySelector("[data-site-map-scale]")).toBeNull();
    fireEvent.click(document.querySelector('[data-lens="type"]')!);
    expect(document.querySelector('[data-key-model="A"]')).not.toBeNull();
    fireEvent.click(document.querySelector('[data-lens="phase"]')!);
    expect(fill()).toBe("var(--map-no-data)"); // no phase given: shown as not set, never as a phase
    fireEvent.click(document.querySelector('[data-villa="101"]')!);
    expect(document.querySelector("[data-villa-card-open]")!.getAttribute("href")).toBe("/m/t-1/p-1/unit/101");
  });

  it("owner's order 07-12 22:54: «In progress only» beside all / behind / complete, a 44 px target, and it keeps a villa under way (40%)", () => {
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" initialModelColors={false} />);
    const chip = document.querySelector('[data-quick-view="inProgress"]')!;
    expect(chip.textContent).toBe("In progress only");
    expect(chip.className).toMatch(/\bmin-h-11\b/);
    fireEvent.click(chip);
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector('[data-quick-view="all"]')!.getAttribute("aria-pressed")).toBe("false");
    expect(document.querySelector("[data-site-map-chosen]")).toBeNull();
    expect(screen.getAllByText("1 / 1").length).toBeGreaterThan(0); // the one villa (40%) still matches
    fireEvent.click(document.querySelector('[data-quick-view="complete"]')!);
    expect(screen.getAllByText("0 / 1").length).toBeGreaterThan(0); // NEGATIVE: it is not complete
  });

  it("owner's order 13-12: the villa-status bar sits above the map; «Not started» does not keep a villa at 40%; the choice survives leaving the screen; «Clear all» removes it", () => {
    const first = render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" initialModelColors={false} />);
    expect(document.querySelector("[data-map-bar] [data-villa-status-bar]")).not.toBeNull();
    fireEvent.click(document.querySelector('[data-villa-status="notStarted"]')!);
    expect(document.querySelector("[data-matching-count]")!.textContent).toBe("Matching villas: 0 of 1");
    expect(document.querySelector("[data-no-results]")).not.toBeNull();
    expect(document.querySelector('[data-filter-badge="villaStatus"]')).not.toBeNull(); // the choice stays visible while nothing matches
    fireEvent.click(document.querySelector('[data-villa-status="inProgress"]')!);
    expect(document.querySelector("[data-matching-count]")!.textContent).toBe("Matching villas: 1 of 1");
    first.unmount();
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" initialModelColors={false} />);
    expect(document.querySelector('[data-villa-status="inProgress"]')!.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(document.querySelector("[data-clear-all]")!);
    expect(document.querySelector('[data-villa-status="all"]')!.getAttribute("aria-pressed")).toBe("true");
  });

  it("owner's idea 07-12 11:48: the villa's panel shows the villa's and its block's progress, its place in the block, and its items with weight and earned share", () => {
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" initialModelColors={false} />);
    fireEvent.click(document.querySelector('[data-villa="101"]')!);
    expect(document.querySelector("[data-villa-card-percent]")!.textContent).toBe("40%");
    expect(document.querySelector("[data-villa-card-block-percent]")!.textContent).toBe("40%");
    expect(document.querySelector("[data-villa-card-position]")!.textContent).toBe("1 of 1 in Block 1");
    expect(document.querySelectorAll("[data-villa-item]")).toHaveLength(2);
    expect(document.querySelector('[data-villa-item="A1"]')!.textContent).toContain("60%");
    expect(document.querySelector('[data-villa-item="A2"] td:last-child')!.textContent).toBe("0%"); // not complete: nothing earned yet
    expect(document.querySelector("[data-villa-items-earned]")!.textContent).toBe("60%");
    // Q-93 batch 2: the villa's BOQ (riyals from the server) sits above its items in the same panel
    expect(document.querySelector('[data-villa-card-items] [data-villa-boq="shown"]')).not.toBeNull();
    expect(document.querySelector('[data-villa-boq-cell="villa-planned"]')!.textContent).toBe("1,850");
    fireEvent.click(document.querySelector("[data-villa-card-close]")!);
    expect(document.querySelector("[data-villa-card]")).toBeNull();
    expect(document.querySelector("[data-site-map-svg]")).not.toBeNull(); // back on the map, still there
  });

  it("owner's order 07-12 13:47: «update progress» in the villa's panel opens the update screen on that villa, and the map comes back on the same villa and lens", () => {
    const first = render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" initialModelColors={false} />);
    fireEvent.click(document.querySelector('[data-lens="type"]')!);
    fireEvent.click(document.querySelector('[data-villa="101"]')!);
    fireEvent.click(document.querySelector("[data-villa-card-update]")!);
    expect(state.went).toBe("/m/t-1/p-1/progress?villa=101&return=map");
    first.unmount();
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" initialModelColors={false} />);
    expect(document.querySelector("[data-site-map-chosen]")!.getAttribute("data-site-map-chosen")).toBe("101"); // the same villa's panel is open
    expect(document.querySelector('[data-lens="type"]')!.getAttribute("aria-pressed")).toBe("true"); // the same lens
    cleanup();
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" initialModelColors={false} />);
    expect(document.querySelector("[data-site-map-chosen]")).toBeNull(); // read once: a later visit opens the map as usual
  });

  it("NEGATIVE: a person who may not update (a viewer) has no «update progress» in the villa's panel", () => {
    state.mayUpdate = false;
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" initialModelColors={false} />);
    fireEvent.click(document.querySelector('[data-villa="101"]')!);
    expect(document.querySelector("[data-villa-card]")).not.toBeNull();
    expect(document.querySelector("[data-villa-card-update]")).toBeNull();
  });

  it("NEGATIVE: without a plan per villa the «against plan» lens is off and says why", () => {
    state.noVillaPlan = true;
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" initialModelColors={false} />);
    const variance = document.querySelector('[data-lens="variance"]') as HTMLButtonElement;
    expect(variance.disabled).toBe(true);
    expect(variance.textContent).toContain("No villa-level plan");
    state.noVillaPlan = false;
  });

  it("NEGATIVE: a villas project with no master plan saved says so, with the way to the plan — no map, no error", () => {
    state.noPlan = true;
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" />);
    expect(document.querySelector("[data-site-map]")).toBeNull();
    expect(document.querySelector('[data-section-message="error"]')).toBeNull();
    expect(document.querySelector("[data-site-map-unlinked='all']")!.textContent).toContain("No master plan is saved");
  });

  it("moving between two projects asks each one's own map", () => {
    const { rerender } = render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" />);
    expect(document.querySelector('[data-villa="101"]')).not.toBeNull();
    state.noPlan = true;
    rerender(<MasterPlanSiteMap tenantId="t-1" projectId="p-2" />);
    expect(document.querySelector('[data-villa="101"]')).toBeNull();
    expect(document.querySelector("[data-site-map-unlinked='all']")).not.toBeNull();
  });

  it("a project whose villas are partly linked says how many are not", () => {
    state.extraVillas = 2;
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" />);
    expect(document.querySelector("[data-site-map-unlinked]")!.getAttribute("data-site-map-unlinked")).toBe("2");
    state.extraVillas = 0;
  });
});

describe("MasterPlanSiteMap sources (Q-76 batch 1)", () => {
  it("POSITIVE: a linked villa is drawn with its block, number and progress", () => {
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" />);
    expect(document.querySelector('[data-villa="101"] title')!.textContent).toBe("Villa 101 · Block 1 · model A · progress 40% · behind its plan by 8 points");
    expect(document.querySelector("[data-key-late]")!.getAttribute("data-key-late")).toBe("1");
    expect(document.querySelector("[data-site-map-total]")!.textContent).toBe("1 villas · overall progress 40%");
  });

  it("NEGATIVE: each failed source is an error with a retry, not an empty map; nothing linked is no map", () => {
    for (const name of ["drawing", "progress", "board"]) {
      state.fail = name;
      render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" />);
      expect(document.querySelector('[data-section-message="error"]')?.textContent, name).toBe("retry");
      expect(document.querySelector("[data-site-map]"), name).toBeNull();
      cleanup();
    }
    state.fail = ""; state.linked = false;
    // owner's order 07-12: a villas project with nothing linked says so, with the way to the master plan — no map, and no silent empty space
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" />);
    expect(document.querySelector("[data-site-map]")).toBeNull();
    expect(document.querySelector("[data-site-map-unlinked='all']")!.textContent).toContain("none of 1 villas is linked");
    expect(document.querySelector("[data-site-map-unlinked='all'] a")!.getAttribute("href")).toBe("/projects/t-1/p-1/import/master-plan");
  });

  it("one status filter: the quick view, the bar and the distribution tiles are the same choice", () => {
    render(<MasterPlanSiteMap tenantId="t-1" projectId="p-1" initialModelColors={false} />);
    fireEvent.click(document.querySelector('[data-quick-view="complete"]')!);
    expect(document.querySelector('[data-villa-status="complete"]')!.getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector("[data-villa-status-bar]")!.getAttribute("data-status-scope")).toBe("villa"); // no item chosen: about the villa as a whole
    fireEvent.click(document.querySelector('[data-villa-status=""], [data-villa-status="all"]')!);
    expect(document.querySelector('[data-quick-view="all"]')!.getAttribute("aria-pressed")).toBe("true");
  });
});
