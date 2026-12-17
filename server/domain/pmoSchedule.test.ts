import { describe, expect, it } from "vitest";
import { CRITICAL_PATH_NAMED, STALE_SCHEDULE_DAYS, daysBetween, evmRatios, pmoScheduleOf, sortPmoSchedule, type PmoScheduleActivity, type PmoScheduleInput } from "./pmoSchedule";

// Q-103: every formula of the PMO schedule comparison (docs/PMO_FORMULAS.md), with its edge cases. New feature: there was no such comparison before.
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const NOW = day("2026-12-12");
const act = (code: string, over: Partial<PmoScheduleActivity> = {}): PmoScheduleActivity => ({
  id: `id-${code}`, code, name: `نشاط ${code} (عرض)`, status: "not_started", taskType: "TT_Task",
  plannedStartAt: day("2026-11-01"), plannedFinishAt: day("2026-12-31"), actualFinishAt: null, totalFloatHours: null, ...over,
});
const input = (over: Partial<PmoScheduleInput> = {}): PmoScheduleInput => ({
  project: { id: "p1", code: "PRJ-1", name: "مشروع عرض", forecastFinishAt: null },
  baseline: null, latestSnapshot: null, activities: [], evm: null, now: NOW, ...over,
});

describe("Q-103: SPI / CPI only when their inputs exist", () => {
  it("SPI = EV / PV and CPI = EV / AC from the snapshot, rounded to 4 places", () => {
    const r = evmRatios({ pv: 500, ev: 450, ac: 600, bac: 1000, periodAt: day("2026-12-01") });
    expect(r.spi).toEqual({ value: 0.9, reason: null });
    expect(r.cpi).toEqual({ value: 0.75, reason: null });
    expect(evmRatios({ pv: 3, ev: 1, ac: 3, bac: 10, periodAt: NOW }).spi.value).toBe(0.3333);
  });
  it("no snapshot → both not available, reason no_evm_snapshot (never 0)", () => {
    expect(evmRatios(null)).toMatchObject({ spi: { value: null, reason: "no_evm_snapshot" }, cpi: { value: null, reason: "no_evm_snapshot" } });
  });
  it("division by zero: PV 0 → SPI not available (pv_zero) while CPI stays; progress with no cost (AC 0) → CPI not available (ac_zero)", () => {
    const noPlan = evmRatios({ pv: 0, ev: 100, ac: 80, bac: 1000, periodAt: NOW });
    expect(noPlan.spi).toEqual({ value: null, reason: "pv_zero" });
    expect(noPlan.cpi).toEqual({ value: 1.25, reason: null });
    const noCost = evmRatios({ pv: 100, ev: 100, ac: 0, bac: 1000, periodAt: NOW });
    expect(noCost.cpi).toEqual({ value: null, reason: "ac_zero" });
    expect(noCost.spi.value).toBe(1);
  });
  it("BAC zero (no budget to earn against) → both not available (bac_zero), even if PV and AC are positive", () => {
    expect(evmRatios({ pv: 100, ev: 50, ac: 50, bac: 0, periodAt: NOW })).toMatchObject({ spi: { value: null, reason: "bac_zero" }, cpi: { value: null, reason: "bac_zero" } });
    expect(evmRatios({ pv: Number.NaN, ev: 50, ac: 50, bac: 100, periodAt: NOW }).spi.reason).toBe("pv_zero");
  });
});

describe("Q-103: baseline ↔ current ↔ actual ↔ forecast", () => {
  const baseline = { dataDate: day("2026-10-01"), activities: [{ activityId: "id-A", plannedFinishAt: day("2026-11-30") }, { activityId: "id-B", plannedFinishAt: day("2026-12-10") }] };
  it("finish dates: baseline = latest baseline planned finish, current = latest planned finish now, variance in days; forecast falls back to the current schedule and says so", () => {
    const row = pmoScheduleOf(input({ baseline, latestSnapshot: { dataDate: day("2026-12-05") }, activities: [act("A", { plannedFinishAt: day("2026-12-05") }), act("B", { plannedFinishAt: day("2026-12-20") })] }));
    expect(row.finish).toMatchObject({ baseline: day("2026-12-10"), current: day("2026-12-20"), actual: null, forecast: day("2026-12-20"), forecastSource: "current_schedule", currentVsBaselineDays: 10, forecastVsBaselineDays: 10 });
  });
  it("the project's own forecast wins over the schedule's finish; the actual appears only when every activity is complete (then no forecast)", () => {
    const forecasted = pmoScheduleOf(input({ project: { id: "p1", code: "PRJ-1", name: "x", forecastFinishAt: day("2027-01-09") }, baseline, activities: [act("A"), act("B")] }));
    expect(forecasted.finish).toMatchObject({ forecast: day("2027-01-09"), forecastSource: "project_forecast", forecastVsBaselineDays: 30 });
    const done = pmoScheduleOf(input({ baseline, activities: [act("A", { status: "completed", actualFinishAt: day("2026-12-01") }), act("B", { status: "completed", actualFinishAt: day("2026-12-08") })] }));
    expect(done.finish).toMatchObject({ actual: day("2026-12-08"), forecast: null, forecastSource: null, forecastVsBaselineDays: -2 });
  });
  it("CONFLICT: the project's forecast and the current schedule's finish disagree → the difference in days is returned (both dates kept); agreeing, missing or finished → none", () => {
    const project = (forecastFinishAt: Date | null) => ({ id: "p1", code: "PRJ-1", name: "x", forecastFinishAt });
    const open = [act("A", { plannedFinishAt: day("2026-12-05") }), act("B", { plannedFinishAt: day("2026-12-20") })];
    const conflict = pmoScheduleOf(input({ project: project(day("2027-01-09")), baseline, activities: open }));
    expect(conflict.finish).toMatchObject({ forecast: day("2027-01-09"), current: day("2026-12-20"), forecastConflictDays: 20 });
    expect(pmoScheduleOf(input({ project: project(day("2026-12-10")), baseline, activities: open })).finish.forecastConflictDays).toBe(-10);
    expect(pmoScheduleOf(input({ project: project(day("2026-12-20")), baseline, activities: open })).finish.forecastConflictDays).toBeNull();
    expect(pmoScheduleOf(input({ project: project(null), baseline, activities: open })).finish.forecastConflictDays).toBeNull();
    const done = [act("A", { status: "completed", actualFinishAt: day("2026-12-01") }), act("B", { status: "completed", actualFinishAt: day("2026-12-08") })];
    expect(pmoScheduleOf(input({ project: project(day("2027-01-09")), baseline, activities: done })).finish.forecastConflictDays).toBeNull();
  });
  it("no baseline → baseline finish, variances and planned-to-date null (not 0); no activities → nothing current", () => {
    const row = pmoScheduleOf(input({ activities: [act("A")] }));
    expect(row).toMatchObject({ hasBaseline: false, finish: { baseline: null, currentVsBaselineDays: null, forecastVsBaselineDays: null }, progress: { plannedToDate: null, actual: 0, variance: null } });
    const empty = pmoScheduleOf(input());
    expect(empty).toMatchObject({ activities: 0, finish: { current: null, forecast: null }, progress: { actual: null }, criticalPath: { count: null, reason: "no_schedule" } });
  });
  it("progress by count: planned to the data date from the baseline against completed / total; variance = actual − planned", () => {
    const row = pmoScheduleOf(input({ baseline, latestSnapshot: { dataDate: day("2026-12-01") }, activities: [act("A", { status: "completed" }), act("B")] }));
    expect(row.progress).toEqual({ plannedToDate: 50, actual: 50, variance: 0 });
    const late = pmoScheduleOf(input({ baseline, latestSnapshot: { dataDate: day("2026-12-11") }, activities: [act("A", { status: "completed" }), act("B")] }));
    expect(late.progress).toEqual({ plannedToDate: 100, actual: 50, variance: -50 });
  });
  it("data date and its age; older than the stale limit is marked stale; no snapshot → no data date (not today)", () => {
    expect(pmoScheduleOf(input({ latestSnapshot: { dataDate: day("2026-12-02") } }))).toMatchObject({ dataAgeDays: 10, stale: false });
    const old = pmoScheduleOf(input({ latestSnapshot: { dataDate: new Date(NOW.getTime() - (STALE_SCHEDULE_DAYS + 1) * 86_400_000) } }));
    expect(old).toMatchObject({ dataAgeDays: STALE_SCHEDULE_DAYS + 1, stale: true });
    expect(pmoScheduleOf(input())).toMatchObject({ dataDate: null, dataAgeDays: null, stale: false });
  });
});

describe("Q-103: milestones and the critical path", () => {
  it("milestones are the P6 milestone types: achieved, late (past its date or behind the baseline), on track, no date — with the variance against the baseline", () => {
    const row = pmoScheduleOf(input({
      baseline: { dataDate: null, activities: [{ activityId: "id-M1", plannedFinishAt: day("2026-11-01") }, { activityId: "id-M2", plannedFinishAt: day("2027-01-01") }, { activityId: "id-M3", plannedFinishAt: day("2027-02-01") }] },
      activities: [
        act("M1", { taskType: "TT_Mile", status: "completed", plannedFinishAt: day("2026-11-01"), actualFinishAt: day("2026-11-04") }),
        act("M2", { taskType: "TT_FinMile", plannedFinishAt: day("2027-01-15") }),
        act("M3", { taskType: "TT_Mile", plannedFinishAt: day("2027-02-01") }),
        act("M4", { taskType: "TT_Mile", plannedFinishAt: null }),
        act("T1"),
      ],
    }));
    expect(row.milestones.total).toBe(4);
    const by = Object.fromEntries(row.milestones.rows.map(m => [m.code, m]));
    expect(by.M1).toMatchObject({ state: "achieved", varianceDays: 3 });
    expect(by.M2).toMatchObject({ state: "late", varianceDays: 14 });
    expect(by.M3).toMatchObject({ state: "on_track", varianceDays: 0 });
    expect(by.M4).toMatchObject({ state: "no_date", varianceDays: null });
    expect(row.milestones).toMatchObject({ achieved: 1, late: 1 });
    expect(row.milestones.rows.map(m => m.code)).toEqual(["M1", "M2", "M3", "M4"]);
  });
  it("critical path = open activities with total float ≤ 0, named in start order (at most the named limit, the count covers all); no float anywhere → not available (no_float)", () => {
    const many = Array.from({ length: CRITICAL_PATH_NAMED + 3 }, (_, i) => act(`C${i + 1}`, { totalFloatHours: 0, plannedStartAt: new Date(day("2026-11-01").getTime() + i * 86_400_000) }));
    const row = pmoScheduleOf(input({ activities: [...many, act("F", { totalFloatHours: 40 }), act("DONE", { status: "completed", totalFloatHours: -8 })] }));
    expect(row.criticalPath.count).toBe(CRITICAL_PATH_NAMED + 3);
    expect(row.criticalPath.named).toHaveLength(CRITICAL_PATH_NAMED);
    expect(row.criticalPath.named[0].code).toBe("C1");
    expect(row.criticalPath.named.map(item => item.code)).not.toContain("DONE");
    expect(pmoScheduleOf(input({ activities: [act("A"), act("B")] })).criticalPath).toEqual({ count: null, named: [], reason: "no_float" });
  });
});

describe("Q-103: order of the board", () => {
  it("furthest behind the baseline first, unknown comparison last, then by code", () => {
    const row = (code: string, d: number | null) => ({ code, finish: { forecastVsBaselineDays: d } });
    expect(sortPmoSchedule([row("B", null), row("A", 3), row("C", 30), row("D", -5), row("A2", null)]).map(r => r.code)).toEqual(["C", "A", "D", "A2", "B"]);
  });
  it("a finish a few hours before the baseline is 0 days, never -0 (the screen showed \"-0 days\")", () => {
    const baseline = new Date("2027-01-01T12:00:00Z");
    expect(Object.is(daysBetween(baseline, new Date("2027-01-01T09:00:00Z")), 0)).toBe(true);
    expect(daysBetween(baseline, new Date("2027-01-02T12:00:00Z"))).toBe(1);
    expect(daysBetween(null, baseline)).toBeNull();
  });
});
