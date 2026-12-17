// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// The owner's order 17-12: «update the schedule from the works» — the preview shows what schedule.worksUpdatePreview returned (current, computed, change,
// status, the dates the works give, why an activity is skipped or not computed), and the confirm sends exactly the ticked activities with their previewed
// percent. Synthetic data only.
const h = vi.hoisted(() => ({ preview: undefined as unknown, plan: undefined as unknown, can: new Set<string>(), apply: vi.fn(), accept: vi.fn(), previewEnabled: false, applyError: null as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/lib/permissions", () => ({ useCan: (permission: string | readonly string[]) => (Array.isArray(permission) ? permission : [permission]).some(code => h.can.has(code)) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ schedule: { live: { invalidate: vi.fn() }, computedProgress: { invalidate: vi.fn() }, activityPlan: { invalidate: vi.fn() }, worksUpdatePreview: { invalidate: vi.fn() } } }),
  schedule: {
    activityPlan: { useQuery: (_: unknown, options: { enabled: boolean }) => ({ data: options.enabled ? h.plan : undefined, error: null }) },
    worksUpdatePreview: { useQuery: (_: unknown, options: { enabled: boolean }) => { h.previewEnabled = options.enabled; return { data: options.enabled ? h.preview : undefined, error: null, refetch: vi.fn() }; } },
    applyWorksUpdate: { useMutation: () => ({ mutate: h.apply, isPending: false, error: h.applyError }) },
    saveActivityLinks: { useMutation: () => ({ mutate: h.accept, isPending: false, error: null }) },
  },
} }));

import { ScheduleFromWorks } from "./ScheduleFromWorks";

const change = (code: string, over: Record<string, unknown>) => ({ activityId: `id-${code}`, code, name: `Activity ${code}`, from: 0, to: 0, delta: 0, statusFrom: "not_started", statusTo: "not_started", actualStartTo: null, actualFinishTo: null, startUndated: false, finishUndated: false, skip: null, ...over });
const preview = {
  linkedActivities: 4,
  summary: { activities: 5, computed: 4, toUpdate: 2, completing: 1, starting: 2, lowered: 0, skipped: { FINISHED_IN_SCHEDULE: 1, UNCHANGED: 1 }, notComputed: { NOT_LINKED: 1, NO_UNITS: 0, NO_WEIGHT: 0 } },
  changes: [
    change("W-Z01", { from: 0, to: 100, delta: 100, statusTo: "completed", actualStartTo: "2026-02-10", actualFinishTo: "2026-03-15" }),
    change("W-Z02", { from: 0, to: 15, delta: 15, statusTo: "in_progress", startUndated: true }),
    change("F-ALL", { skip: "UNCHANGED" }),
    change("D-ALL", { from: 100, to: 80, delta: -20, statusFrom: "completed", statusTo: "in_progress", skip: "FINISHED_IN_SCHEDULE" }),
  ],
};
afterEach(() => { cleanup(); h.apply.mockReset(); h.accept.mockReset(); h.applyError = null; });

describe("ScheduleFromWorks (owner's order 17-12)", () => {
  it("hidden for someone who cannot manage the schedule (and the preview is never asked for)", () => {
    h.preview = preview; h.can = new Set(["project.pmc.read"]);
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-schedule-from-works]")).toBeNull();
    expect(h.previewEnabled).toBe(false);
  });

  it("the preview is asked for on a click; it shows current, computed, change, status and dates, the skipped and the not computed by name", () => {
    h.preview = preview; h.can = new Set(["project.schedule.manage"]);
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    expect(h.previewEnabled).toBe(false);
    expect(document.querySelector("[data-works-rows]")).toBeNull();
    fireEvent.click(document.querySelector("[data-preview-works]")!);
    const done = document.querySelector('[data-works-activity="W-Z01"]')!.textContent!;
    expect(done).toContain("0.00%"); expect(done).toContain("100.00%"); expect(done).toContain("+100.00%");
    expect(done).toContain("Not started → Completed"); expect(done).toContain("2026-02-10"); expect(done).toContain("2026-03-15");
    expect(document.querySelector('[data-works-activity="W-Z02"] [data-undated]')).toBeTruthy();
    expect(document.querySelector('[data-works-activity="F-ALL"]')!.textContent).toContain("No change");
    expect(document.querySelector('[data-works-activity="D-ALL"]')!.textContent).toContain("not reopened");
    expect(document.querySelector('[data-not-computed="NOT_LINKED"]')!.textContent).toContain("Not linked: 1");
    expect(document.querySelector("[data-apply-works]")!.textContent).toContain("(2)");
  });

  it("confirm sends the ticked activities with the previewed percent only; unticking one leaves it out", () => {
    h.preview = preview; h.can = new Set(["project.schedule.manage"]);
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    fireEvent.click(document.querySelector("[data-preview-works]")!);
    fireEvent.click(document.querySelector('[aria-label="Update W-Z02"]')!);
    fireEvent.click(document.querySelector("[data-apply-works]")!);
    expect(h.apply).toHaveBeenCalledWith({ tenantId: "t", projectId: "p", expected: [{ activityId: "id-W-Z01", to: 100 }] });
  });

  it("NEGATIVE: the works changed since the preview — the server's refusal is shown in words; nothing to update — no confirm button", () => {
    h.preview = preview; h.can = new Set(["project.manage"]); h.applyError = { message: "The works or the schedule changed", data: { code: "CONFLICT", projectError: { code: "PROJECT_OS_SCHEDULE_WORKS_CHANGED" } } };
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-works-error]")!.textContent).toContain("changed after the preview");
    cleanup(); h.applyError = null;
    h.preview = { ...preview, summary: { ...preview.summary, toUpdate: 0 }, changes: [change("F-ALL", { skip: "UNCHANGED" })] };
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    fireEvent.click(document.querySelector("[data-preview-works]")!);
    expect(document.querySelector("[data-works-nothing]")).toBeTruthy();
    expect(document.querySelector("[data-apply-works]")).toBeNull();
  });

  it("with the PMC management permission, every pending suggestion is accepted in one save", () => {
    h.preview = preview; h.can = new Set(["project.schedule.manage", "project.pmc.manage"]);
    h.plan = { activities: [
      { id: "a1", link: null, suggestion: { activityId: "a1", itemCodes: ["A001"], scope: "blocks", scopeValues: ["BLK 01"], score: 0.8, by: "name" } },
      { id: "a2", link: { activityId: "a2", itemCodes: ["A002"], scope: "all", scopeValues: [] }, suggestion: null },
      { id: "a3", link: null, suggestion: null },
    ] };
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-suggestions-count]")!.textContent).toContain("1");
    fireEvent.click(document.querySelector("[data-accept-suggestions]")!);
    expect(h.accept).toHaveBeenCalledWith({ tenantId: "t", projectId: "p", links: [{ activityId: "a1", itemCodes: ["A001"], scope: "blocks", scopeValues: ["BLK 01"] }] });
  });
});
