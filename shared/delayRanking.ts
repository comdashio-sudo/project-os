// I4 04-12 15:45 (4 د): where the delay is — the villas furthest under their own plan today and the activities furthest under this month's plan,
// ranked from pmc.progressBoard's own figures (nothing is recomputed here but the order). Shared by the project strip (DelayAnswer) and the
// company dashboards' per-project answer (server/portfolioDelay.ts), so both name the same villa and the same activity for the same project.
export const DELAY_TOP = 5;

export type DelayBoard = {
  /** the last recorded change; null when nothing was ever recorded — then the actual is unknown, not 0 */
  dataDate?: Date | string | null;
  kpi: { plannedToday: number | null };
  counts: { villas: number; unknown: number };
  units: Array<{ unitNumber: number; blockCode: string; progressPercent: number | null; plannedPercent: number | null; variancePercent: number | null }>;
  monthWorks: Array<{ code: string; name: string; model: string; actual: number; planned: number | null; behind: boolean }>;
};

export function delayRanking<B extends DelayBoard>(board: B, top = DELAY_TOP) {
  const late = board.units.filter(u => u.variancePercent !== null && u.variancePercent < -0.0001).sort((a, b) => a.variancePercent! - b.variancePercent! || a.unitNumber - b.unitNumber) as B["units"];
  const lateActivities = board.monthWorks.filter(w => w.behind && w.planned !== null).map(w => ({ ...w, gap: w.actual - (w.planned ?? 0) })).sort((a, b) => a.gap - b.gap || a.code.localeCompare(b.code)) as Array<B["monthWorks"][number] & { gap: number }>;
  // with no villa known at all, or nothing ever recorded on the site (no data date), the actual is unknown, not 0
  const actualKnown = board.counts.villas > board.counts.unknown && board.dataDate !== null;
  return { villas: late.slice(0, top), activities: lateActivities.slice(0, top), lateVillaCount: late.length, lateActivityCount: lateActivities.length, actualKnown };
}
