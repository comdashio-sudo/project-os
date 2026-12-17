// D-53 (a), §6: the monthly report's S-curve and milestones, as pure functions (the service, server/monthlyReport.ts, reads the rows).
//
// - PLANNED: the imported P6 schedule (activities with an external id). Each activity's weight is spread by the platform's one planned-value rule
//   (server/domain/plannedValue.ts): over the working time of its P6 calendar when it has one, else over calendar time. A date alone is a whole day (the finish
//   day and the curve's date included); a timestamp is used as it is. The weight is its planned value; when the schedule carries no values at all, its duration.
// - ACTUAL: the daily reports (the same rule as the weekly engine, D-48): an activity's share is its weight in its model × the villas completed by then (first approved
//   completion) ÷ the villas of the project. So a planned figure is never read from the actuals, and an actual one never from the schedule.
import { instantOf, plannedShareAt } from "./plannedValue";
import type { WorkingCalendar } from "./workingCalendar";

const DAY_MS = 86_400_000;
const day = (value: string) => Date.parse(`${value}T00:00:00Z`);
const round = (value: number, places = 4) => Math.round(value * 10 ** places) / 10 ** places;

/** Month ends from the first month to the last, as YYYY-MM-DD. */
export function monthEnds(from: string, to: string): string[] {
  const out: string[] = [];
  let year = Number(from.slice(0, 4)), month = Number(from.slice(5, 7)) - 1;
  const lastKey = to.slice(0, 7);
  for (let guard = 0; guard < 240; guard++) {
    const end = new Date(Date.UTC(year, month + 1, 0)).toISOString().slice(0, 10);
    out.push(end);
    if (end.slice(0, 7) >= lastKey) break;
    month += 1; if (month === 12) { month = 0; year += 1; }
  }
  return out;
}

export type ScheduledActivity = { start: string; finish: string; plannedValue: number; durationHours: number; calendar?: WorkingCalendar | null };
/** The planned cumulative percentage (0–100) at each date (a date alone = the end of that day); null when the schedule has nothing to weigh. */
export function plannedCurve(activities: ScheduledActivity[], dates: string[]): Array<number | null> {
  const spans = activities.map(activity => ({ activity, start: instantOf(activity.start, "start"), finish: instantOf(activity.finish, "end"), calendar: activity.calendar ?? null }))
    .filter(span => Number.isFinite(span.start) && Number.isFinite(span.finish) && span.finish >= span.start);
  const byValue = spans.some(span => span.activity.plannedValue > 0);
  const weightOf = (activity: ScheduledActivity) => (byValue ? activity.plannedValue : activity.durationHours);
  const total = spans.reduce((sum, span) => sum + weightOf(span.activity), 0);
  if (!(total > 0)) return dates.map(() => null);
  return dates.map(date => {
    const at = instantOf(date, "end");
    const done = spans.reduce((sum, span) => sum + weightOf(span.activity) * plannedShareAt(span, at), 0);
    return round((done / total) * 100);
  });
}

/** The actual cumulative percentage (0–100) at each date from the first completions of villas: Σ weight% × villas done ÷ villas of the project. */
export function actualCurve(firstCompletions: Array<{ activityId: string; date: string }>, weightPercent: Map<string, number>, totalUnits: number, dates: string[]): Array<number | null> {
  if (totalUnits <= 0) return dates.map(() => null);
  return dates.map(date => round(firstCompletions.reduce((sum, row) => sum + (row.date <= date ? (weightPercent.get(row.activityId) ?? 0) : 0), 0) / totalUnits));
}

export type Milestone = { code: string; name: string; plannedDate: string | null; actualDate: string | null };
/** Each milestone's state at the report's end: done (and whether late), late (due and not done), due this month, or ahead. */
export function milestoneStates(milestones: Milestone[], monthStart: string, monthEnd: string) {
  return milestones.map(milestone => {
    const done = milestone.actualDate !== null && milestone.actualDate <= monthEnd;
    const state = done ? (milestone.plannedDate !== null && milestone.actualDate! > milestone.plannedDate ? "done_late" : "done")
      : milestone.plannedDate !== null && milestone.plannedDate < monthStart ? "late"
      : milestone.plannedDate !== null && milestone.plannedDate <= monthEnd ? "due_this_month" : "ahead";
    const varianceDays = milestone.plannedDate === null ? null : Math.round(((done ? day(milestone.actualDate!) : day(monthEnd)) - day(milestone.plannedDate)) / DAY_MS);
    return { ...milestone, actualDate: done ? milestone.actualDate : null, state, varianceDays: state === "ahead" || state === "due_this_month" ? null : varianceDays };
  });
}
