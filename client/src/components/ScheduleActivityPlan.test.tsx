// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Q-88: the activity plan shows what schedule.activityPlan returned — planned / actual / variance per section, villa and activity, the reason when a figure
// cannot be computed (never 0) — and an editor saves only the activities a person changed. Synthetic data only.
const h = vi.hoisted(() => ({ data: undefined as unknown, can: new Set<string>(), save: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/lib/permissions", () => ({ useCan: (permission: string) => h.can.has(permission) }));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: ({ options, value, onValueChange, "aria-label": label }: { options: Array<{ value: string; label: string }>; value: string; onValueChange: (value: string) => void; "aria-label"?: string }) => (
  <select aria-label={label} value={value} onChange={event => onValueChange(event.target.value)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ schedule: { activityPlan: { invalidate: vi.fn() } } }),
  schedule: {
    activityPlan: { useQuery: (_: unknown, options: { enabled: boolean }) => ({ data: options.enabled ? h.data : undefined, error: null, refetch: vi.fn() }) },
    saveActivityLinks: { useMutation: () => ({ mutate: h.save, isPending: false, error: null }) },
  },
} }));

import { ScheduleActivityPlan } from "./ScheduleActivityPlan";

const view = {
  dataDate: "2026-02-16T00:00:00.000Z", hasBaseline: true, overlaps: 0, plannedMethod: "baseline_linear", linkedScope: { planned: 75, actual: 60, variance: -15, weight: 100 }, coverage: { totalWeight: 400, coveredWeight: 100, percent: 25, excludedItems: [{ code: "A099", weight: 300 }], overlapPairs: [] },
  readiness: { activities: 3, linked: 2, computed: 1, byReason: { NOT_LINKED: 1, NO_DATES: 1, NO_UNITS: 0, NO_WEIGHT: 0 } },
  activities: [
    { id: "a1", code: "Z02-S01", name: "Section 01 works Zone 02", link: { activityId: "a1", itemCodes: ["A001", "A002"], scope: "zones", scopeValues: ["Z02"], suggestedScore: null }, suggestion: null, planned: 100, actual: 47.0588, variance: -52.9412, reason: null, dateSource: "baseline", units: 29, weight: 29, sectionCodes: ["G01"] },
    { id: "a2", code: "Z03-S02", name: "Section 02 works Zone 03", link: { activityId: "a2", itemCodes: ["A018"], scope: "all", scopeValues: [], suggestedScore: null }, suggestion: null, planned: null, actual: null, variance: null, reason: "NO_DATES", dateSource: null, units: 491, weight: 245.5, sectionCodes: ["G02"] },
    { id: "a3", code: "Z04-S01", name: "Blockwork BLK 04", link: null, suggestion: { activityId: "a3", itemCodes: ["A001"], scope: "blocks", scopeValues: ["BLK 04"], score: 0.8 }, planned: null, actual: null, variance: null, reason: "NOT_LINKED", dateSource: null, units: 0, weight: 0, sectionCodes: [] },
  ],
  sections: [{ key: "g1", code: "G01", name: "Section 01", planned: 100, actual: 8.6857, variance: -91.3143, weight: 100, activities: 1 }],
  villas: [{ key: "2", planned: 21.4286, actual: 6.7227, variance: -14.7059, weight: 59.5, activities: 7 }, { key: "1", planned: 21.4286, actual: 21.4286, variance: 0, weight: 59.5, activities: 7 }],
  items: [{ code: "A001", name: "Item 001", groupCode: "G01" }, { code: "A002", name: "Item 002", groupCode: "G01" }, { code: "A018", name: "Item 018", groupCode: "G02" }],
  zones: ["Z01", "Z02", "Z03", "Z04"], blocks: ["BLK 01", "BLK 02", "BLK 03", "BLK 04"],
};
afterEach(() => { cleanup(); h.save.mockReset(); });

describe("ScheduleActivityPlan (Q-88)", () => {
  it("hidden for someone without project.pmc.read", () => {
    h.data = view; h.can = new Set();
    render(<ScheduleActivityPlan tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-activity-plan]")).toBeNull();
  });

  it("a reader sees the data date, planned / actual / variance per section, villa and activity, and a named reason where nothing is computed — never 0", () => {
    h.data = view; h.can = new Set(["project.pmc.read"]);
    render(<ScheduleActivityPlan tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-data-date]")!.textContent).toContain("2026");
    const section = document.querySelector('[data-section="G01"]')!.textContent!;
    expect(section).toContain("100.00%"); expect(section).toContain("8.69%"); expect(section).toContain("-91.31%");
    // the villas most behind first
    expect(Array.from(document.querySelectorAll("[data-villa]")).map(node => node.getAttribute("data-villa"))).toEqual(["2", "1"]);
    const behind = document.querySelector('[data-activity="Z02-S01"] [data-figures]')!.textContent!;
    expect(behind).toContain("100.00%"); expect(behind).toContain("47.06%"); expect(behind).toContain("-52.94%");
    expect(document.querySelector('[data-activity="Z03-S02"] [data-reason="NO_DATES"]')!.textContent).toBe("No dates");
    expect(document.querySelector('[data-activity="Z03-S02"] [data-figures]')!.textContent).not.toContain("0.00%");
    expect(document.querySelector('[data-activity="Z04-S01"] [data-reason="NOT_LINKED"]')).toBeTruthy();
    expect(document.querySelector("[data-activity-plan-readonly]")).toBeTruthy();
    expect(document.querySelector("[data-save-activity-links]")).toBeNull();
    expect(document.querySelector("[data-edit-activity]")).toBeNull();
  });

  it("finding a villa shows its row only", () => {
    h.data = view; h.can = new Set(["project.pmc.read"]);
    render(<ScheduleActivityPlan tenantId="t" projectId="p" />);
    fireEvent.change(document.querySelector('[data-activity-plan-villas] input')!, { target: { value: "1" } });
    expect(Array.from(document.querySelectorAll("[data-villa]")).map(node => node.getAttribute("data-villa"))).toEqual(["1"]);
  });

  it("an editor uses a suggestion, links another activity to a whole section on two zones, and saves only those two", () => {
    h.data = view; h.can = new Set(["project.pmc.read", "project.pmc.manage"]);
    render(<ScheduleActivityPlan tenantId="t" projectId="p" />);
    fireEvent.click(document.querySelector('[data-activity="Z04-S01"] [data-suggestion] button')!);
    fireEvent.click(document.querySelector('[data-edit-activity="Z03-S02"]')!);
    const editor = document.querySelector('[data-activity="Z03-S02"] [data-activity-editor]')!;
    fireEvent.click(Array.from(editor.querySelectorAll("button")).find(button => button.textContent === "G02")!);
    fireEvent.change(editor.querySelector("select")!, { target: { value: "zones" } });
    for (const zone of ["Z03", "Z04"]) fireEvent.click(Array.from(editor.querySelectorAll("label, button, [role=checkbox]")).find(node => node.textContent === zone)!);
    fireEvent.click(document.querySelector("[data-save-activity-links]")!);
    expect(h.save).toHaveBeenCalledTimes(1);
    const sent = h.save.mock.calls[0][0] as { links: Array<{ activityId: string }> };
    expect(sent.links).toEqual([
      { activityId: "a3", itemCodes: ["A001"], scope: "blocks", scopeValues: ["BLK 04"] },
      { activityId: "a2", itemCodes: ["A018"], scope: "zones", scopeValues: ["Z03", "Z04"] },
    ]);
  });

  it("owner's order 14-12: the coverage of the project's weight, the linked-scope figure named as such, the planning method in words, and the items left out", () => {
    render(<ScheduleActivityPlan tenantId="t" projectId="p" />);
    const box = document.querySelector("[data-activity-plan-coverage]")!;
    expect(box.querySelector("[data-coverage-percent]")!.textContent).toContain("25");
    expect(box.textContent).toContain("On the linked scope only (not the whole project's progress)");
    expect(box.querySelector("[data-planned-method]")!.textContent).toContain("linear estimate");
    expect(box.querySelector("[data-excluded-items]")!.textContent).toContain("A099");
  });
});
