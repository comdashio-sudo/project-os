// Q-83 (2): the drawing screen of a PMC project, with no activity chosen, coloured by each villa's own weighted progress — the same nine greens, the same
// «no data» grey and the same four classes as the site map (masterPlanSiteMap.ts), so the two pictures of one project never disagree.
// Before this, the drawing's default was «the unit's status in the plan», which a PMC villa does not have (the server sends ""), so every linked villa was
// painted «not started» and the screen said «nothing has started yet» while the same villas were labelled 55%, 61%…
import { NO_DATA_FILL, NO_DATA_TEXT, PROGRESS_CLASSES, PROGRESS_FILL, PROGRESS_TEXT, progressClass, progressStep, type ProgressClass } from "./masterPlanSiteMap";

/** What the site map says about one villa: its weighted progress, or null when its model's weights do not total 100 (no number can be given). */
export type VillaProgressRow = { overallPercent?: number | null } | undefined;

const percentOf = (row: VillaProgressRow): number | null => (row && typeof row.overallPercent === "number" && Number.isFinite(row.overallPercent) ? row.overallPercent : null);

/** A villa's fill and text colour on the drawing, and its class: a villa the site map does not know, or knows without a number, is «no data» — never 0%. */
export function progressLook(row: VillaProgressRow): { fill: string; ink: string; step: number | null; cls: ProgressClass } {
  const step = progressStep(percentOf(row));
  return step === null ? { fill: NO_DATA_FILL, ink: NO_DATA_TEXT, step, cls: "noData" } : { fill: PROGRESS_FILL[step]!, ink: PROGRESS_TEXT[step]!, step, cls: progressClass(percentOf(row)) };
}

/** The key's count of each class over the villas linked on the drawing. */
export function progressCounts(codes: readonly string[], rowOf: (code: string) => VillaProgressRow): Record<ProgressClass, number> {
  const counts = Object.fromEntries(PROGRESS_CLASSES.map(name => [name, 0])) as Record<ProgressClass, number>;
  for (const code of codes) counts[progressLook(rowOf(code)).cls] += 1;
  return counts;
}

/** «Nothing has started yet» is said only when every linked villa has a number and that number is 0 — a villa with no data is not «not started». */
export function allNotStarted(codes: readonly string[], rowOf: (code: string) => VillaProgressRow): boolean {
  return codes.length > 0 && codes.every(code => percentOf(rowOf(code)) === 0);
}
