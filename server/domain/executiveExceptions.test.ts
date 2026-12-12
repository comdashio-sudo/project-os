// Q-102 (batch 4): the executive delay per project and the «needs a decision» ranking — full data, none, stale, conflicting sources.
import { describe, expect, it } from "vitest";
import { buildExecutiveItems, executiveDelayOf, rankExecutiveItems, type ExecutiveItem } from "./executiveExceptions";
import { pmoScheduleOf, type PmoScheduleInput } from "./pmoSchedule";

const NOW = new Date("2026-12-12T00:00:00Z");
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const schedule = (extra: Partial<PmoScheduleInput> & { forecastFinishAt?: Date | null; currentFinish?: string; baselineFinish?: string | null; dataDate?: string }) => {
  const activities = [
    { id: "a1", code: "A1", name: "Works", status: "in_progress", taskType: "TT_Task", plannedStartAt: day("2026-10-01"), plannedFinishAt: day(extra.currentFinish ?? "2026-11-21"), actualFinishAt: null, totalFloatHours: null },
  ];
  return pmoScheduleOf({
    project: { id: "p1", code: "P1", name: "Project one", forecastFinishAt: extra.forecastFinishAt ?? null },
    baseline: extra.baselineFinish === null ? null : { dataDate: day("2026-09-01"), activities: [{ activityId: "a1", plannedFinishAt: day(extra.baselineFinish ?? "2026-11-01") }] },
    latestSnapshot: { dataDate: day(extra.dataDate ?? "2026-12-10") },
    activities: extra.activities ?? activities,
    evm: null, now: NOW,
  });
};

describe("executiveDelayOf", () => {
  it("full data: forecast − baseline in days, with the source of the forecast and the data date", () => {
    expect(executiveDelayOf(schedule({}))).toMatchObject({ state: "late", days: 20, forecastSource: "current_schedule", stale: false, dataAgeDays: 2, reason: null, conflict: null });
    expect(executiveDelayOf(schedule({ currentFinish: "2026-10-29" }))).toMatchObject({ state: "on_time", days: -3 });
  });

  it("no data: no baseline or no schedule is «unavailable» with its reason, never 0", () => {
    expect(executiveDelayOf(schedule({ baselineFinish: null }))).toMatchObject({ state: "unavailable", days: null, reason: "no_baseline" });
    expect(executiveDelayOf(schedule({ activities: [], baselineFinish: null }))).toMatchObject({ state: "unavailable", days: null, reason: "no_schedule" });
  });

  it("stale: a schedule older than 14 days keeps its delay and is marked stale with its age", () => {
    expect(executiveDelayOf(schedule({ dataDate: "2026-11-01" }))).toMatchObject({ state: "late", days: 20, stale: true, dataAgeDays: 41 });
  });

  it("conflicting sources: the project forecast and the current schedule disagree — both differences, no single delay", () => {
    const delay = executiveDelayOf(schedule({ forecastFinishAt: day("2026-12-01") }));
    expect(delay).toMatchObject({ state: "conflict", days: null, conflict: { projectForecastDays: 30, scheduleDays: 20 } });
  });
});

const item = (id: string, extra: Partial<ExecutiveItem>): ExecutiveItem => ({ id, kind: "risk", severity: "warning", projectId: "p1", projectCode: "P1", projectName: "Project one", label: "high_risk", detail: "", impactDays: null, impactCost: null, dueAt: null, since: null, ...extra });

describe("rankExecutiveItems / buildExecutiveItems", () => {
  it("ranks critical first, then the largest impact in days, then the nearest date, then the project code", () => {
    const ranked = rankExecutiveItems([
      item("w-late-date", { dueAt: day("2026-12-20") }),
      item("w-early-date", { dueAt: day("2026-12-01") }),
      item("w-impact", { impactDays: 5 }),
      item("c-small", { severity: "critical", impactDays: 2 }),
      item("c-big", { severity: "critical", impactDays: 30 }),
    ]);
    expect(ranked.map(row => row.id)).toEqual(["c-big", "c-small", "w-impact", "w-early-date", "w-late-date"]);
  });

  it("builds the delay, the conflict and the open decisions; a decided one is left out; money only where it may be seen", () => {
    const projects = [{ id: "p1", code: "P1", name: "Project one" }, { id: "p2", code: "P2", name: "Project two" }];
    const items = buildExecutiveItems({
      projects,
      delays: [executiveDelayOf(schedule({})), { ...executiveDelayOf(schedule({ forecastFinishAt: day("2026-12-01") })), projectId: "p2", code: "P2" }],
      decisions: [
        { id: "d1", projectId: "p1", problem: "Approve recovery", status: "submitted", scheduleImpactDays: 7, costImpact: 1_000, createdAt: day("2026-12-01") },
        { id: "d2", projectId: "p2", problem: "Extra crew", status: "draft", scheduleImpactDays: null, costImpact: 500, createdAt: day("2026-12-02") },
        { id: "d3", projectId: "p1", problem: "Already decided", status: "approved", scheduleImpactDays: 50, costImpact: 9, createdAt: day("2026-11-01") },
      ],
      controls: [], changes: [],
      moneyVisible: projectId => projectId === "p1",
    });
    expect(items.map(row => row.id)).toEqual(["delay:p1", "decision:d1", "decision:d2", "conflict:p2"]);
    expect(items.find(row => row.id === "delay:p1")).toMatchObject({ severity: "critical", impactDays: 20 });
    expect(items.find(row => row.id === "decision:d1")!.impactCost).toBe(1_000);
    expect(items.find(row => row.id === "decision:d2")!.impactCost).toBeNull();
    expect(items.some(row => row.id === "decision:d3")).toBe(false);
  });

  it("no data: a failed or empty source gives no items (the loader names the failure)", () => {
    expect(buildExecutiveItems({ projects: [], delays: null, decisions: null, controls: null, changes: [], moneyVisible: () => true })).toEqual([]);
  });
});
