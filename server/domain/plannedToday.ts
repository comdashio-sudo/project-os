// Q-63 (3): what an activity was PLANNED to have done by today — from its baseline points (a planned completion % at the end of a month), by the same rule the project's
// board uses: the point of a month is the plan at the END of that month, so today's plan lies between the end of last month and this month's point, by the share of the
// month gone (linear inside the month); a month with no point carries the last one forward; before the first point nothing was planned yet. Pure; null with no baseline at all.
export type BaselinePoint = { at: Date; percent: number };
const monthStart = (date: Date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
const r2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export function plannedToday(points: readonly BaselinePoint[], now: Date): number | null {
  if (!points.length) return null;
  const thisMonth = monthStart(now);
  const nextMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  const sorted = [...points].sort((a, b) => a.at.getTime() - b.at.getTime());
  // the plan at the end of the last month that ended before this one (0 before the first point)
  const before = sorted.filter(point => monthStart(point.at) < thisMonth);
  const last = before.length ? before[before.length - 1].percent : 0;
  const inMonth = sorted.filter(point => monthStart(point.at) === thisMonth);
  if (!inMonth.length) return r2(last);
  const target = inMonth[inMonth.length - 1].percent; // a month's last point is its end
  const share = (now.getTime() - thisMonth) / (nextMonth - thisMonth);
  return r2(last + (target - last) * share);
}
