// Owner, 2026-12-23 («لا يوجد قبول لاي خطأ») and the coordinator's approved design (2026-12-24): while a tool is closed to buyers' own files, the days of a
// try-out or of paid access that were running when it closed stand still. Nothing is written to the database (a trial's start and end are fixed there by a
// trigger and a length rule): the effective end is worked out from the stored end and the closed periods recorded in shared/storeCatalog.ts.
export type ClosedPeriod = { readonly from: string; readonly to?: string };

/** The closed periods as [start, end] in milliseconds, sorted, with overlapping or touching periods joined into one; an open period runs to `now`. */
export function mergedPeriods(periods: readonly ClosedPeriod[], now: number): Array<[number, number]> {
  const spans = periods
    .map(period => [Date.parse(period.from), period.to ? Date.parse(period.to) : now] as [number, number])
    .filter(([from, to]) => Number.isFinite(from) && Number.isFinite(to) && to > from)
    .sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [from, to] of spans) {
    const last = merged[merged.length - 1];
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else merged.push([from, to]);
  }
  return merged;
}

/**
 * The end of a window that started at `start` and was stored to end at `storedEnd`, once every closed period that fell inside it is added back. Walked in
 * time order: each period that begins before the (already moved) end pushes the end later by the part of it after the start, so two closings in one
 * window add up, a closing that starts after the window has ended adds nothing, and overlapping periods count once. With a period still open, the end
 * moves with `now`, so the time left stands still.
 */
export function effectiveEnd(start: Date, storedEnd: Date, periods: readonly ClosedPeriod[], now: number): Date {
  let end = storedEnd.getTime();
  const begin = start.getTime();
  for (const [from, to] of mergedPeriods(periods, now)) {
    if (from >= end) break;
    const counted = to - Math.max(from, begin);
    if (counted > 0) end += counted;
  }
  return new Date(end);
}
