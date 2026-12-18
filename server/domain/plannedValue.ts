// Owner's order 16-12: ONE planned-value rule for the platform — the PMO board and levels (operational EVM PV), the monthly S-curve (monthly report, operations
// overview) and the share of a schedule activity planned at the data date (Q-88). Before it, each had its own spread, all over calendar days, and they gave
// different figures for the same date (one counted the whole day of the date and the finish day, another the exact instant).
//
// The rule, for one activity with a planned value V, a start S and a finish F, at an instant t:
//   t ≤ S → 0;  t ≥ F → V;  otherwise V × (working time from S to t) ÷ (working time from S to F),
// where working time is the working minutes of the activity's P6 calendar (server/domain/workingCalendar.ts), as P6 spreads it: no weekend, no holiday, only
// the hours of its days. With NO calendar (none linked, or its definition cannot be read), or a calendar with no working minute in [S, F], working time is
// calendar time (24 hours a day, every day): the rule the platform's EVM already used — stated, never a guessed calendar. An activity with F ≤ S is 0 before
// F and V from F on.
//
// A date written alone (YYYY-MM-DD) is a whole day: as a start it is its 00:00, as a finish or an «as of» date its 24:00 (the end of the day), so the planned
// value AT a month end includes that whole day. An instant (a timestamp) is used as it is.
import { workingMinutesBetween, type WorkingCalendar } from "./workingCalendar";

const DAY_MS = 86_400_000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// The clock of the schedule. The P6 importer keeps a P6 date as the wall-clock time the schedule wrote, stored as if it were UTC (p6Xer.p6Date: «no time
// zone: the schedule's own clock»; workingCalendar.ts reads the calendar's 08:00 as 08:00 UTC of the instant). A real instant — the server's «now» — is UTC,
// so compared as it is, «now» ran 3 hours behind the schedule in Riyadh (Asia/Riyadh is UTC+3 all year, no daylight saving: the platform's site clock, as
// siteToday in server/wo22Shared.ts). The fix is here, where PV meets a real instant, not in the importer: the stored dates, and every date shown from them,
// stay as P6 wrote them. Only a REAL instant goes through scheduleClockOf; a data date, a P6 date or a date written alone (a month end) is already on the
// schedule's clock and is used as it is.
export const SCHEDULE_UTC_OFFSET_MS = 3 * 3_600_000;

/** A real instant moved to the schedule's wall clock (Asia/Riyadh written as UTC), to compare with the stored P6 dates. */
export function scheduleClockOf(instant: Date): Date {
  return new Date(instant.getTime() + SCHEDULE_UTC_OFFSET_MS);
}

export type PlannedSpan = { start: number; finish: number; calendar?: WorkingCalendar | null };
export type ValuedSpan = PlannedSpan & { value: number };

/** An instant (ms) from a Date, a timestamp text, or a date alone (its start or its end as `edge` says). NaN when it cannot be read. */
export function instantOf(value: Date | string, edge: "start" | "end"): number {
  if (value instanceof Date) return value.getTime();
  if (DATE_ONLY.test(value)) { const day = Date.parse(`${value}T00:00:00Z`); return edge === "end" ? day + DAY_MS : day; }
  return Date.parse(value);
}

/** The planned share (0–1) of an activity at instant `at` (ms). */
export function plannedShareAt(span: PlannedSpan, at: number): number {
  const { start, finish, calendar } = span;
  if (!(finish > start)) return at >= finish ? 1 : 0;
  if (at <= start) return 0;
  if (at >= finish) return 1;
  if (calendar) {
    const total = workingMinutesBetween(calendar, start, finish);
    if (total > 0) return Math.min(1, Math.max(0, workingMinutesBetween(calendar, start, at) / total));
  }
  return (at - start) / (finish - start);
}

/** Σ value × planned share at `at`. */
export function plannedValueAt(spans: ValuedSpan[], at: number): number {
  return spans.reduce((sum, span) => sum + span.value * plannedShareAt(span, at), 0);
}

/** The cumulative planned value at each instant (a curve). */
export function plannedValuesAt(spans: ValuedSpan[], ats: number[]): number[] {
  return ats.map(at => plannedValueAt(spans, at));
}
