// Q-103 (owner's order 12-12 00:06): the PMO board's schedule comparison per project — baseline against the current schedule, the actual and the
// forecast, the schedule's data date, the milestones, the critical path, and SPI/CPI only when their inputs exist. Pure: every figure here is computed
// from the rows the loader (server/pmoSchedule.ts) passes in, and every formula is written in docs/PMO_FORMULAS.md with the same names.
// A figure whose input is missing is null with a named reason — never 0 — so the screen says «غير متاح» and why.

export const MILESTONE_TYPES = ["TT_Mile", "TT_FinMile"] as const;
/** A schedule whose data date is older than this many days is marked stale (its age is shown either way). */
export const STALE_SCHEDULE_DAYS = 14;
/** How many open critical activities are named per project (the count covers all of them). */
export const CRITICAL_PATH_NAMED = 10;

const DAY = 86_400_000;

export type PmoScheduleActivity = {
  id: string; code: string; name: string; status: string; taskType: string | null;
  plannedStartAt: Date | null; plannedFinishAt: Date | null; actualFinishAt: Date | null; totalFloatHours: number | null;
};
export type PmoBaselineActivity = { activityId: string; plannedFinishAt: Date | null };
export type PmoEvmInput = { pv: number; ev: number; ac: number; bac: number; periodAt: Date };
export type PmoScheduleInput = {
  project: { id: string; code: string; name: string; forecastFinishAt: Date | null };
  /** the schedule the project is compared against (schedule_snapshots.is_baseline), with its activities' planned finish */
  baseline: { dataDate: Date | null; activities: PmoBaselineActivity[] } | null;
  /** the newest schedule snapshot (its data date is the schedule's data date) */
  latestSnapshot: { dataDate: Date | null } | null;
  activities: PmoScheduleActivity[];
  evm: PmoEvmInput | null;
  now: Date;
};

export type RatioReason = "no_evm_snapshot" | "bac_zero" | "pv_zero" | "ac_zero";
export type Ratio = { value: number; reason: null } | { value: null; reason: RatioReason };

const maxDate = (dates: Array<Date | null>): Date | null => dates.reduce<Date | null>((best, date) => (date && (!best || date > best) ? date : best), null);
export const daysBetween = (from: Date | null, to: Date | null): number | null => (from && to ? Math.round((to.getTime() - from.getTime()) / DAY) + 0 : null);
const round4 = (value: number) => Math.round(value * 10_000) / 10_000;

/**
 * SPI = EV / PV and CPI = EV / AC from the latest EVM snapshot. Not available (with the reason) when there is no snapshot, when BAC is zero (no
 * budget to earn against, so EV means nothing), when PV is zero (SPI) or when AC is zero (CPI — progress with no cost recorded).
 */
export function evmRatios(evm: PmoEvmInput | null): { spi: Ratio; cpi: Ratio; periodAt: Date | null } {
  if (!evm) return { spi: { value: null, reason: "no_evm_snapshot" }, cpi: { value: null, reason: "no_evm_snapshot" }, periodAt: null };
  const finite = (value: number) => Number.isFinite(value);
  if (!finite(evm.bac) || evm.bac <= 0) return { spi: { value: null, reason: "bac_zero" }, cpi: { value: null, reason: "bac_zero" }, periodAt: evm.periodAt };
  const spi: Ratio = finite(evm.pv) && evm.pv > 0 && finite(evm.ev) ? { value: round4(evm.ev / evm.pv), reason: null } : { value: null, reason: "pv_zero" };
  const cpi: Ratio = finite(evm.ac) && evm.ac > 0 && finite(evm.ev) ? { value: round4(evm.ev / evm.ac), reason: null } : { value: null, reason: "ac_zero" };
  return { spi, cpi, periodAt: evm.periodAt };
}

export type MilestoneState = "achieved" | "late" | "on_track" | "no_date";
export type PmoScheduleRow = ReturnType<typeof pmoScheduleOf>;

export function pmoScheduleOf(input: PmoScheduleInput) {
  const { project, baseline, activities, now } = input;
  const dataDate = input.latestSnapshot?.dataDate ?? null;
  const dataAgeDays = dataDate ? Math.max(0, Math.floor((now.getTime() - dataDate.getTime()) / DAY)) : null;
  const total = activities.length;
  const completed = activities.filter(activity => activity.status === "completed").length;
  const baselineFinishById = new Map((baseline?.activities ?? []).map(row => [row.activityId, row.plannedFinishAt]));

  // finish dates: the latest planned finish of each schedule; the actual only once every activity is complete; the forecast is the project's own when
  // it has one, else the current schedule's finish while work remains (its source is returned so the screen says which)
  const baselineFinish = baseline ? maxDate(baseline.activities.map(row => row.plannedFinishAt)) : null;
  const currentFinish = total ? maxDate(activities.map(activity => activity.plannedFinishAt)) : null;
  const actualFinish = total && completed === total ? maxDate(activities.map(activity => activity.actualFinishAt)) : null;
  const forecast = actualFinish ? null : project.forecastFinishAt ? { at: project.forecastFinishAt, source: "project_forecast" as const } : currentFinish ? { at: currentFinish, source: "current_schedule" as const } : null;
  // conflicting sources: the project's own forecast and the current schedule's finish disagree. The forecast stays the project's (as above), but the
  // disagreement is returned in days (forecast − schedule) so the screen shows both dates instead of hiding one; null when they agree or one is missing.
  const conflictDays = !actualFinish && project.forecastFinishAt && currentFinish ? daysBetween(currentFinish, project.forecastFinishAt) : null;
  const forecastConflictDays = conflictDays ? conflictDays : null;

  // progress by count of activities (not weighted): planned to the data date from the baseline, actual = completed / total
  const plannedToDate = baseline && dataDate && baseline.activities.length
    ? round4((baseline.activities.filter(row => row.plannedFinishAt !== null && row.plannedFinishAt <= dataDate).length / baseline.activities.length) * 100)
    : null;
  const actualPercent = total ? round4((completed / total) * 100) : null;

  const milestones = activities.filter(activity => (MILESTONE_TYPES as readonly string[]).includes(activity.taskType ?? ""))
    .map(activity => {
      const baselineAt = baselineFinishById.get(activity.id) ?? null;
      const done = activity.status === "completed";
      const reference = done ? activity.actualFinishAt : activity.plannedFinishAt;
      const varianceDays = daysBetween(baselineAt, reference);
      const state: MilestoneState = done ? "achieved" : !activity.plannedFinishAt ? "no_date" : activity.plannedFinishAt < now || (varianceDays ?? 0) > 0 ? "late" : "on_track";
      return { code: activity.code, name: activity.name, baselineAt, plannedAt: activity.plannedFinishAt, actualAt: activity.actualFinishAt, varianceDays, state };
    })
    .sort((a, b) => (a.plannedAt?.getTime() ?? Number.POSITIVE_INFINITY) - (b.plannedAt?.getTime() ?? Number.POSITIVE_INFINITY) || a.code.localeCompare(b.code, undefined, { numeric: true }));

  // the critical path as P6 computed it: open activities with total float ≤ 0. A schedule with no float at all (planned by hand) has none to name.
  const hasFloat = activities.some(activity => activity.totalFloatHours !== null);
  const critical = activities.filter(activity => activity.status !== "completed" && activity.totalFloatHours !== null && activity.totalFloatHours <= 0)
    .sort((a, b) => (a.plannedStartAt?.getTime() ?? Number.POSITIVE_INFINITY) - (b.plannedStartAt?.getTime() ?? Number.POSITIVE_INFINITY) || a.code.localeCompare(b.code, undefined, { numeric: true }));
  const criticalPath = hasFloat
    ? { count: critical.length, named: critical.slice(0, CRITICAL_PATH_NAMED).map(activity => ({ code: activity.code, name: activity.name, plannedStartAt: activity.plannedStartAt, plannedFinishAt: activity.plannedFinishAt, totalFloatHours: activity.totalFloatHours })), reason: null }
    : { count: null, named: [], reason: total ? ("no_float" as const) : ("no_schedule" as const) };

  const ratios = evmRatios(input.evm);
  return {
    projectId: project.id, code: project.code, name: project.name,
    dataDate, dataAgeDays, stale: dataAgeDays !== null && dataAgeDays > STALE_SCHEDULE_DAYS,
    hasBaseline: Boolean(baseline), baselineDataDate: baseline?.dataDate ?? null,
    activities: total, completedActivities: completed,
    finish: {
      baseline: baselineFinish, current: currentFinish, actual: actualFinish, forecast: forecast?.at ?? null, forecastSource: forecast?.source ?? null,
      forecastConflictDays,
      currentVsBaselineDays: daysBetween(baselineFinish, currentFinish),
      forecastVsBaselineDays: daysBetween(baselineFinish, actualFinish ?? forecast?.at ?? null),
    },
    progress: { plannedToDate, actual: actualPercent, variance: plannedToDate !== null && actualPercent !== null ? round4(actualPercent - plannedToDate) : null },
    milestones: { total: milestones.length, achieved: milestones.filter(row => row.state === "achieved").length, late: milestones.filter(row => row.state === "late").length, rows: milestones },
    criticalPath,
    spi: ratios.spi, cpi: ratios.cpi, evmPeriodAt: ratios.periodAt,
  };
}

/** Furthest behind the baseline first; a project with no comparison after every known one, then by code. */
export function sortPmoSchedule<R extends { code: string; finish: { forecastVsBaselineDays: number | null } }>(rows: R[]): R[] {
  return rows.slice().sort((a, b) => (b.finish.forecastVsBaselineDays ?? Number.NEGATIVE_INFINITY) - (a.finish.forecastVsBaselineDays ?? Number.NEGATIVE_INFINITY) || a.code.localeCompare(b.code, undefined, { numeric: true }));
}
