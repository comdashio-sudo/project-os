// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// The owner's order 17-12: «update the schedule from the works» — the preview shows what schedule.worksUpdatePreview returned (current, computed, change,
// status, the dates the works give, why an activity is skipped or not computed), and the confirm sends exactly the ticked activities with their previewed
// percent. Synthetic data only.
const h = vi.hoisted(() => ({ preview: undefined as unknown, plan: undefined as unknown, can: new Set<string>(), apply: vi.fn(), accept: vi.fn(), revert: vi.fn(), previewEnabled: false, applyError: null as unknown, revertError: null as unknown,
  history: { updates: [] as unknown[] }, revertPreview: undefined as unknown, revertInput: null as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/lib/permissions", () => ({ useCan: (permission: string | readonly string[]) => (Array.isArray(permission) ? permission : [permission]).some(code => h.can.has(code)) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ schedule: { live: { invalidate: vi.fn() }, computedProgress: { invalidate: vi.fn() }, activityPlan: { invalidate: vi.fn() }, worksUpdatePreview: { invalidate: vi.fn() }, worksUpdates: { invalidate: vi.fn() } } }),
  schedule: {
    activityPlan: { useQuery: (_: unknown, options: { enabled: boolean }) => ({ data: options.enabled ? h.plan : undefined, error: null }) },
    worksUpdatePreview: { useQuery: (_: unknown, options: { enabled: boolean }) => { h.previewEnabled = options.enabled; return { data: options.enabled ? h.preview : undefined, error: null, refetch: vi.fn() }; } },
    applyWorksUpdate: { useMutation: () => ({ mutate: h.apply, isPending: false, error: h.applyError }) },
    acceptActivitySuggestions: { useMutation: () => ({ mutate: h.accept, isPending: false, error: null }) },
    worksUpdates: { useQuery: (_: unknown, options: { enabled: boolean }) => ({ data: options.enabled ? h.history : undefined, error: null }) },
    revertWorksUpdatePreview: { useQuery: (input: unknown, options: { enabled: boolean }) => { if (options.enabled) h.revertInput = input; return { data: options.enabled ? h.revertPreview : undefined, error: null }; } },
    revertWorksUpdate: { useMutation: () => ({ mutate: h.revert, isPending: false, error: h.revertError }) },
  },
} }));

import { ScheduleFromWorks } from "./ScheduleFromWorks";

const change = (code: string, over: Record<string, unknown>) => ({ activityId: `id-${code}`, code, name: `Activity ${code}`, from: 0, to: 0, delta: 0, statusFrom: "not_started", statusTo: "not_started", actualStart: null, actualFinish: null, start: null, finish: null, datesOnly: false, skip: null, ...over });
const evidence = (suggested: string | null, over: Record<string, unknown> = {}) => ({ suggested, at: suggested ? { unitNumber: 3, blockCode: "BLK 01", zoneCode: "Z01", itemCode: "A001" } : null, cells: 20, startedCells: 18, undatedCells: 2, ...over });
const preview = {
  linkedActivities: 4,
  summary: { activities: 5, computed: 4, toUpdate: 2, completing: 1, starting: 2, lowered: 0, datesToDecide: 2, skipped: { FINISHED_IN_SCHEDULE: 1, UNCHANGED: 1 }, notComputed: { NOT_LINKED: 1, NO_UNITS: 0, NO_WEIGHT: 0 } },
  bounds: { today: "2026-05-01", earliest: "2025-10-03", plannedProjectStart: "2026-01-01", toleranceDays: 90 },
  changes: [
    change("W-Z01", { from: 0, to: 100, delta: 100, statusTo: "completed", start: evidence("2026-02-10"), finish: evidence("2026-03-15", { at: { unitNumber: 9, blockCode: "BLK 01", zoneCode: "Z01", itemCode: "A002" } }) }),
    change("W-Z02", { from: 0, to: 15, delta: 15, statusTo: "in_progress", start: evidence(null, { startedCells: 1, undatedCells: 1 }) }),
    change("K-ALL", { from: 40, to: 60, delta: 20, statusFrom: "in_progress", statusTo: "in_progress", actualStart: "2026-01-20" }),
    change("F-ALL", { skip: "UNCHANGED" }),
    change("D-ALL", { from: 100, to: 80, delta: -20, statusFrom: "completed", statusTo: "in_progress", skip: "FINISHED_IN_SCHEDULE" }),
  ],
};
afterEach(() => { cleanup(); h.apply.mockReset(); h.accept.mockReset(); h.revert.mockReset(); h.applyError = null; h.revertError = null; h.history = { updates: [] }; h.revertPreview = undefined; h.revertInput = null; });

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
    expect(done).toContain("Not started → Completed");
    // the evidence: suggested date, villa, block, item, cells counted, started, without a date
    const start = document.querySelector('[data-works-activity="W-Z01"] [data-date-evidence="start"]')!.textContent!;
    expect(start).toContain("Suggested: 2026-02-10"); expect(start).toContain("villa 3"); expect(start).toContain("BLK 01"); expect(start).toContain("item A001");
    expect(start).toContain("20 cells, 18 started, 2 without a date");
    expect(document.querySelector('[data-works-activity="W-Z01"] [data-date-evidence="finish"]')!.textContent).toContain("villa 9");
    // no dated change: said, and «accept the suggestion» is not offered
    const w2 = document.querySelector('[data-works-activity="W-Z02"] [data-date-evidence="start"]')!;
    expect(w2.textContent).toContain("No dated change"); expect(w2.textContent).not.toContain("Accept the suggestion");
    // a date the schedule holds: shown as kept, no choice
    expect(document.querySelector('[data-works-activity="K-ALL"] [data-date-kept="start"]')!.textContent).toContain("2026-01-20");
    expect(document.querySelector('[data-works-activity="K-ALL"] [role="radiogroup"]')).toBeNull();
    expect(document.querySelector("[data-date-bounds]")!.textContent).toContain("2025-10-03");
    expect(document.querySelector('[data-works-activity="F-ALL"]')!.textContent).toContain("No change");
    expect(document.querySelector('[data-works-activity="D-ALL"]')!.textContent).toContain("not reopened");
    expect(document.querySelector('[data-not-computed="NOT_LINKED"]')!.textContent).toContain("Not linked: 1");
    expect(document.querySelector("[data-apply-works]")!.textContent).toContain("(3)");
  });

  it("confirm sends the ticked activities with the previewed percent; every date is left empty unless the reviewer decided it", () => {
    h.preview = preview; h.can = new Set(["project.schedule.manage"]);
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    fireEvent.click(document.querySelector("[data-preview-works]")!);
    fireEvent.click(document.querySelector('[aria-label="Update W-Z02"]')!);
    fireEvent.click(document.querySelector("[data-apply-works]")!);
    expect(h.apply).toHaveBeenCalledWith({ tenantId: "t", projectId: "p", expected: [{ activityId: "id-W-Z01", to: 100, start: null, finish: null }, { activityId: "id-K-ALL", to: 60, start: null, finish: null }] });
  });

  it("the reviewer accepts a suggestion or enters another date: exactly that decision is sent", () => {
    h.preview = preview; h.can = new Set(["project.schedule.manage"]);
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    fireEvent.click(document.querySelector("[data-preview-works]")!);
    const radio = (code: string, field: string, label: string) => Array.from(document.querySelectorAll(`[data-works-activity="${code}"] [data-date-evidence="${field}"] [role="radio"]`)).find(node => node.textContent === label)! as HTMLElement;
    fireEvent.click(radio("W-Z01", "start", "Accept the suggestion"));
    fireEvent.click(radio("W-Z01", "finish", "Enter a date"));
    fireEvent.change(document.querySelector('[aria-label="Date Finish W-Z01"]')!, { target: { value: "2026-03-20" } });
    fireEvent.click(radio("W-Z02", "start", "Enter a date"));
    fireEvent.change(document.querySelector('[aria-label="Date Start W-Z02"]')!, { target: { value: "2026-03-18" } });
    fireEvent.click(document.querySelector("[data-apply-works]")!);
    expect(h.apply).toHaveBeenCalledWith({ tenantId: "t", projectId: "p", expected: [
      { activityId: "id-W-Z01", to: 100, start: { decision: "suggested", date: "2026-02-10" }, finish: { decision: "entered", date: "2026-03-20" } },
      { activityId: "id-W-Z02", to: 15, start: { decision: "entered", date: "2026-03-18" }, finish: null },
      { activityId: "id-K-ALL", to: 60, start: null, finish: null },
    ] });
  });

  it("NEGATIVE: a date after today, too early, missing, or a finish before the start — named under the row and the confirm is disabled", () => {
    h.preview = preview; h.can = new Set(["project.schedule.manage"]);
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    fireEvent.click(document.querySelector("[data-preview-works]")!);
    const radio = (code: string, field: string, label: string) => Array.from(document.querySelectorAll(`[data-works-activity="${code}"] [data-date-evidence="${field}"] [role="radio"]`)).find(node => node.textContent === label)! as HTMLElement;
    const button = () => document.querySelector("[data-apply-works]") as HTMLButtonElement;
    fireEvent.click(radio("W-Z02", "start", "Enter a date"));
    expect(document.querySelector('[data-works-activity="W-Z02"] [data-date-issue]')!.getAttribute("data-date-issue")).toBe("dateMissing"); expect(button().disabled).toBe(true);
    fireEvent.change(document.querySelector('[aria-label="Date Start W-Z02"]')!, { target: { value: "2026-05-02" } });
    expect(document.querySelector('[data-works-activity="W-Z02"] [data-date-issue]')!.textContent).toContain("after today"); expect(button().disabled).toBe(true);
    fireEvent.change(document.querySelector('[aria-label="Date Start W-Z02"]')!, { target: { value: "2025-10-02" } });
    expect(document.querySelector('[data-works-activity="W-Z02"] [data-date-issue]')!.getAttribute("data-date-issue")).toBe("dateEarly");
    fireEvent.click(radio("W-Z02", "start", "Leave empty"));
    expect(button().disabled).toBe(false);
    fireEvent.click(radio("W-Z01", "start", "Accept the suggestion"));
    fireEvent.click(radio("W-Z01", "finish", "Enter a date"));
    fireEvent.change(document.querySelector('[aria-label="Date Finish W-Z01"]')!, { target: { value: "2026-02-01" } });
    expect(document.querySelector('[data-works-activity="W-Z01"] [data-date-issue="finishBeforeStart"]')).toBeTruthy(); expect(button().disabled).toBe(true);
    // unticking the activity removes it from the confirm, and with it the problem
    fireEvent.click(document.querySelector('[aria-label="Update W-Z01"]')!);
    expect(button().disabled).toBe(false);
  });

  it("an activity offered for its dates only is sent only once a date is decided for it", () => {
    h.preview = { ...preview, changes: [change("P-ALL", { from: 30.68, to: 30.68, delta: 0, statusFrom: "in_progress", statusTo: "in_progress", datesOnly: true, start: evidence("2026-02-10") })] };
    h.can = new Set(["project.schedule.manage"]);
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    fireEvent.click(document.querySelector("[data-preview-works]")!);
    expect(document.querySelector('[data-works-activity="P-ALL"] [data-dates-only]')).toBeTruthy();
    expect((document.querySelector("[data-apply-works]") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(Array.from(document.querySelectorAll('[data-works-activity="P-ALL"] [role="radio"]')).find(node => node.textContent === "Accept the suggestion")!);
    fireEvent.click(document.querySelector("[data-apply-works]")!);
    expect(h.apply).toHaveBeenCalledWith({ tenantId: "t", projectId: "p", expected: [{ activityId: "id-P-ALL", to: 30.68, start: { decision: "suggested", date: "2026-02-10" }, finish: null }] });
  });

  it("the recent updates: «restore the previous values» previews what goes back (refused ones by reason) and confirms the restorable ones", () => {
    h.preview = preview; h.can = new Set(["project.schedule.manage"]);
    h.history = { updates: [
      { auditId: "u-1", appliedAt: "2026-04-20T08:30:00.000Z", activities: 3, version: 2, mine: true, revertedAt: null },
      { auditId: "u-0", appliedAt: "2026-04-01T08:30:00.000Z", activities: 2, version: 1, mine: true, revertedAt: "2026-04-02T09:00:00.000Z" },
    ] };
    h.revertPreview = { auditId: "u-1", appliedAt: "2026-04-20T08:30:00.000Z", alreadyReverted: false, restorable: 1, refused: 1, activities: [
      { activityId: "id-W-Z01", code: "W-Z01", name: "Activity W-Z01", current: { percentComplete: 100, status: "completed", actualStart: "2026-02-10", actualFinish: "2026-03-15", remainingHours: 0 }, restoreTo: { percentComplete: 0, status: "not_started", actualStart: null, actualFinish: null, remainingHours: 80 }, refused: null },
      { activityId: "id-P-ALL", code: "P-ALL", name: "Activity P-ALL", current: { percentComplete: 35, status: "in_progress", actualStart: null, actualFinish: null, remainingHours: 10 }, restoreTo: null, refused: { reason: "CHANGED_SINCE", fields: ["percentComplete"] } },
    ] };
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    expect(document.querySelector('[data-works-update="u-0"]')!.textContent).toContain("Restored");
    expect(document.querySelector('[data-revert-open="u-0"]')).toBeNull();
    const open = document.querySelector('[data-revert-open="u-1"]') as HTMLButtonElement;
    expect(open.className).toContain("min-h-11");
    fireEvent.click(open);
    expect(h.revertInput).toEqual({ tenantId: "t", projectId: "p", auditId: "u-1" });
    expect(document.querySelector('[data-revert-activity="W-Z01"]')!.textContent).toContain("Not started");
    expect(document.querySelector('[data-revert-activity="P-ALL"]')!.textContent).toContain("Changed after the update (percent)");
    fireEvent.click(document.querySelector("[data-revert-confirm]")!);
    expect(h.revert).toHaveBeenCalledWith({ tenantId: "t", projectId: "p", auditId: "u-1", expected: ["id-W-Z01"] });
  });

  it("NEGATIVE: restored already or nothing restorable — no confirm; the server's refusal is shown in words", () => {
    h.can = new Set(["project.schedule.manage"]);
    h.history = { updates: [{ auditId: "u-1", appliedAt: "2026-04-20T08:30:00.000Z", activities: 1, version: 2, mine: true, revertedAt: null }] };
    h.revertPreview = { auditId: "u-1", appliedAt: "2026-04-20T08:30:00.000Z", alreadyReverted: false, restorable: 0, refused: 1, activities: [{ activityId: "id-F", code: "F", name: "F", current: null, restoreTo: null, refused: { reason: "ACTIVITY_GONE", fields: [] } }] };
    h.revertError = { message: "x", data: { code: "CONFLICT", projectError: { code: "PROJECT_OS_SCHEDULE_WORKS_ALREADY_REVERTED" } } };
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    fireEvent.click(document.querySelector('[data-revert-open="u-1"]')!);
    expect((document.querySelector("[data-revert-confirm]") as HTMLButtonElement).disabled).toBe(true);
    expect(document.querySelector('[data-revert-activity="F"]')!.textContent).toContain("no longer in the schedule");
    expect(document.querySelector("[data-revert-error]")!.textContent).toContain("restored only once");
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

  it("with the PMC management permission, «accept every suggestion» asks the server; a suggestion to review is listed with its reason and not counted", () => {
    h.preview = preview; h.can = new Set(["project.schedule.manage", "project.pmc.manage"]);
    h.plan = { activities: [
      { id: "a1", code: "R-1", name: "Raft Z1", link: null, suggestion: { activityId: "a1", itemCodes: ["A001"], scope: "blocks", scopeValues: ["B10", "B11", "B12"], score: 0.8, by: "name", review: null } },
      { id: "a2", code: "R-2", name: "Raft Z2", link: { activityId: "a2", itemCodes: ["A002"], scope: "all", scopeValues: [] }, suggestion: null },
      { id: "a3", code: "R-3", name: "Raft Z3", link: null, suggestion: null },
      { id: "a4", code: "R-4", name: "Raft Z4", link: null, suggestion: { activityId: "a4", itemCodes: ["A001"], scope: "blocks", scopeValues: ["B10"], score: 0.8, by: "name", review: { reason: "BLOCK_NOT_IN_REGISTER", values: ["19"] } } },
    ] };
    render(<ScheduleFromWorks tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-suggestions-count]")!.textContent).toContain("1");
    expect(document.querySelector("[data-accept-suggestions]")!.textContent).toContain("(1)");
    const review = document.querySelector('[data-review-activity="R-4"]')!.textContent!;
    expect(review).toContain("not in the project's block register"); expect(review).toContain("19");
    fireEvent.click(document.querySelector("[data-accept-suggestions]")!);
    // the server picks the suggestions (and skips the flagged ones): the screen sends no list of its own
    expect(h.accept).toHaveBeenCalledWith({ tenantId: "t", projectId: "p" });
  });
});
