import { convexHull } from "./drawingShape";
// Q-76 (the owner, 29-11: «the map is not acceptable as a final result»; adviser's row 78): the master plan as a site map people read at a glance — each
// block in a light frame with «Block N · X villas» under it, the villa's number inside it, its colour a clear green scale of its progress, and a colour key
// with the total. Pure functions over what the page already loads (the saved drawing's shapes and links, the villas, their progress): nothing here links,
// saves or changes anything, so the linking (Q-74) is untouched.

export type SitePoint = { x: number; y: number };
export type SiteBox = { x: number; y: number; width: number; height: number };
/** A villa as the map draws it: its shape (y already pointing down, as on screen), its number, block, model and progress (null = no data). */
export type SiteVilla = { polygonId: string; points: SitePoint[]; box: SiteBox; number: string; block: string | null; model: string | null; percent: number | null;
  /** The status class the server worked out from the exact (unrounded) progress; a villa nobody has updated is «noData», never «not started». Absent: read from the percent. */
  state?: ProgressClass;
  /** owner's order 14-12: when items are chosen in the filter the map speaks about THEM — the status of the one item, or the combined status of several —
   *  and each chosen item's own status is kept for the villa's card. Absent: the villa as a whole. */
  scope?: ProgressClass; scopeItems?: Array<{ code: string; name?: string; status: ProgressClass }>;
  /** Q-76 batch 3: the villa against its own plan today, in percentage points (progress − plan; negative = behind); null without a baseline; undefined while the
   *  plan is not read yet (so «no baseline» is never said before the board has answered). */
  againstPlan?: number | null;
  /** Q-83 (2): the villa's weight in the project's progress (the villa register's weight, the progress board's), for the total the dashboard shows;
   *  undefined while the board is not read yet, null when it has no weight for this villa */
  weight?: number | null;
  /** owner's order 07-12 (map lenses): the villa's delivery phase (the villa register's phase, else its zone), its last update and the item it is on */
  phase?: string | null; lastUpdatedAt?: string | null; current?: string | null };

/** Nine steps of progress: 0 (nothing done), 1–7 (under way, by sevenths), 8 (complete). */
export const PROGRESS_STEPS = 9;
/**
 * The nine greens, light to dark, and the text that reads on each — the tokens --map-progress-N / --map-progress-ink-N (index.css): dark text on the first six,
 * white on the last three, each pair ≥ 4.5:1 (the lowest 4.70 on step 5 and 5.08 on step 6; checked in the test from index.css).
 * «No data» is a neutral grey, apart from the lightest green, so an empty villa never reads as «not started».
 */
export const PROGRESS_FILL = Array.from({ length: 9 }, (_unused, step) => `var(--map-progress-${step})`);
export const PROGRESS_TEXT = Array.from({ length: 9 }, (_unused, step) => `var(--map-progress-ink-${step})`);
export const NO_DATA_FILL = "var(--map-no-data)";
export const NO_DATA_TEXT = "var(--map-no-data-ink)";
/** A villa's number is drawn only when its shape is at least this many screen pixels across; below, the tooltip and the tap still say it. */
export const MIN_NUMBER_PX = 11;

const clamp = (value: number) => Math.max(0, Math.min(100, value));

/** The step of a percentage: null when there is no number, 0 at 0%, 8 at 100%, and 1–7 for the sevenths in between. */
export function progressStep(percent: number | null | undefined): number | null {
  if (percent === null || percent === undefined || !Number.isFinite(percent)) return null;
  const value = clamp(percent);
  if (value <= 0) return 0;
  if (value >= 100) return PROGRESS_STEPS - 1;
  return 1 + Math.min(6, Math.floor(value / (100 / 7)));
}

export type ProgressClass = "notStarted" | "inProgress" | "complete" | "noData";
export const PROGRESS_CLASSES: ProgressClass[] = ["notStarted", "inProgress", "complete", "noData"];
const STATE_CLASS: Record<string, ProgressClass> = { no_data: "noData", not_started: "notStarted", in_progress: "inProgress", complete: "complete" };
/** The class of a villa: the server's exact class when it sent one, else read from the percent. */
export const classOf = (villa: Pick<SiteVilla, "percent" | "state" | "scope">): ProgressClass => villa.scope ?? villa.state ?? progressClass(villa.percent);
export function progressClass(percent: number | null): ProgressClass {
  const step = progressStep(percent);
  return step === null ? "noData" : step === 0 ? "notStarted" : step === PROGRESS_STEPS - 1 ? "complete" : "inProgress";
}

export function boxOf(points: ReadonlyArray<SitePoint>): SiteBox | null {
  if (!points.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) { if (p.x < minX) minX = p.x; if (p.y < minY) minY = p.y; if (p.x > maxX) maxX = p.x; if (p.y > maxY) maxY = p.y; }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

const percentOf = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? clamp(number) : null;
};

/**
 * The villas on the map: each saved shape linked to a villa, with the villa's number, block and model, and its progress read by number. A shape with no
 * link is not a villa (a frame, a road, a label) and is left out; a link to a villa the list no longer has is left out too. y is flipped once over all the
 * shapes (the drawing's y grows upward), so the map keeps the drawing's layout whatever file it came from.
 */
// Q-83 (4): one collator for the 1,230-villa sort (localeCompare with options builds one per comparison: ~13,000 of them, ~0.2 s on a phone)
const numericOrder = new Intl.Collator(undefined, { numeric: true });
export function siteVillas(input: {
  polygons: ReadonlyArray<{ id: string; points: ReadonlyArray<SitePoint> }>;
  links: ReadonlyArray<{ polygonId: string; unitId: string }>;
  units: ReadonlyArray<{ id: string; code: string; blockCode: string | null; modelCode: string | null }>;
  progress: ReadonlyArray<{ unitNumber: number; overallPercent?: number | string | null; progressPercent?: number | string | null; phase?: string | null; zoneCode?: string | null; progressState?: string | null; lastUpdatedAt?: Date | string | null; currentActivity?: { code: string; name: string } | null }>;
  /** Q-76 batch 3: each villa against its plan today (pmc.progressBoard's variancePercent, by number). */
  plan?: ReadonlyArray<{ unitNumber: number; variancePercent: number | null; weight?: number | null }>;
}): SiteVilla[] {
  const polygonById = new Map(input.polygons.map(polygon => [polygon.id, polygon]));
  const unitById = new Map(input.units.map(unit => [unit.id, unit]));
  const percentByNumber = new Map(input.progress.map(row => [String(row.unitNumber), percentOf(row.overallPercent ?? row.progressPercent)]));
  const rowByNumber = new Map(input.progress.map(row => [String(row.unitNumber), row]));
  const weightByNumber = new Map((input.plan ?? []).map(row => [String(row.unitNumber), typeof row.weight === "number" && Number.isFinite(row.weight) ? row.weight : null]));
  const planByNumber = new Map((input.plan ?? []).map(row => [String(row.unitNumber), row.variancePercent === null || !Number.isFinite(row.variancePercent) ? null : row.variancePercent]));
  const linked = input.links.map(link => ({ polygon: polygonById.get(link.polygonId), unit: unitById.get(link.unitId) })).filter(entry => entry.polygon && entry.unit && entry.polygon.points.length >= 3);
  const all = linked.flatMap(entry => entry.polygon!.points);
  const box = boxOf(all);
  if (!box) return [];
  const flip = (y: number) => box.y + (box.y + box.height) - y;
  return linked.map(({ polygon, unit }) => {
    const points = polygon!.points.map(point => ({ x: point.x, y: flip(point.y) }));
    const row = rowByNumber.get(unit!.code);
    const last = row?.lastUpdatedAt ? new Date(row.lastUpdatedAt) : null;
    return { polygonId: polygon!.id, points, box: boxOf(points)!, number: unit!.code, block: unit!.blockCode, model: unit!.modelCode, percent: percentByNumber.get(unit!.code) ?? null, state: row?.progressState ? STATE_CLASS[row.progressState] : undefined,
      phase: row ? (row.phase || row.zoneCode || null) : null, lastUpdatedAt: last && !Number.isNaN(last.getTime()) ? last.toISOString() : null, current: row?.currentActivity ? `${row.currentActivity.code} · ${row.currentActivity.name}` : null, againstPlan: input.plan === undefined ? undefined : planByNumber.get(unit!.code) ?? null, weight: input.plan === undefined ? undefined : weightByNumber.get(unit!.code) ?? null };
  }).sort((a, b) => numericOrder.compare(a.number, b.number));
}

export type BlockFrame = { block: string; count: number; box: SiteBox; labelAt: SitePoint; outline: SitePoint[] };

/** A hull pushed out by `margin` along each vertex's bisector (each edge moves out by about the margin), so the outline clears its villas. */
function grown(hull: ReadonlyArray<SitePoint>, margin: number): SitePoint[] {
  if (hull.length < 3) return hull.slice();
  return hull.map((p, i) => {
    const prev = hull[(i - 1 + hull.length) % hull.length]!, next = hull[(i + 1) % hull.length]!;
    const n = (a: SitePoint, b: SitePoint) => { const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1; return { x: dy / len, y: -dx / len }; }; // outward for a counter-clockwise hull
    const n1 = n(prev, p), n2 = n(p, next); const bx = n1.x + n2.x, by = n1.y + n2.y; const blen = Math.hypot(bx, by) || 1;
    const cos = Math.max(0.35, (n1.x * n2.x + n1.y * n2.y + 1) / 2) ** 0.5; // a sharp corner is not pushed out without end
    return { x: p.x + (bx / blen) * (margin / cos), y: p.y + (by / blen) * (margin / cos) };
  });
}

/** The typical villa size (the median of the smaller side), the unit the frames and the labels are measured in. */
export function villaSize(villas: ReadonlyArray<SiteVilla>): number {
  const sides = villas.map(villa => Math.min(villa.box.width, villa.box.height)).filter(side => side > 0).sort((a, b) => a - b);
  return sides.length ? sides[Math.floor(sides.length / 2)] : 1;
}

/**
 * One frame per block, from the villas' block (the villa list, not the drawing): the box around its villas with a margin of a third of a villa, and the
 * point under it where «Block N · X villas» is written. Villas with no block get no frame.
 */
export function blockFrames(villas: ReadonlyArray<SiteVilla>): BlockFrame[] {
  const margin = villaSize(villas) / 3;
  const byBlock = new Map<string, SiteVilla[]>();
  for (const villa of villas) if (villa.block) byBlock.set(villa.block, [...(byBlock.get(villa.block) ?? []), villa]);
  return Array.from(byBlock, ([block, members]) => {
    const inner = boxOf(members.flatMap(member => member.points))!;
    const box = { x: inner.x - margin, y: inner.y - margin, width: inner.width + 2 * margin, height: inner.height + 2 * margin };
    // owner's order 07-12 20:30: a block's frame follows its villas (a tilted row stays a tilted outline), so frames of neighbouring blocks no longer cross
    const outline = grown(convexHull(members.flatMap(member => member.points)), margin);
    const low = outline.reduce((a, b) => (b.y > a.y ? b : a), outline[0] ?? { x: box.x + box.width / 2, y: box.y + box.height });
    const middle = outline.length ? outline.reduce((t, p) => t + p.x, 0) / outline.length : box.x + box.width / 2;
    return { block, count: members.length, box, outline, labelAt: { x: (middle + low.x) / 2, y: low.y + margin * 1.6 } };
  }).sort((a, b) => a.block.localeCompare(b.block, undefined, { numeric: true }));
}

/** The whole map: every villa and every frame with its label, and a margin — what «fit to screen» shows. */
export function siteBounds(villas: ReadonlyArray<SiteVilla>, frames: ReadonlyArray<BlockFrame>): SiteBox | null {
  const size = villaSize(villas);
  const points = [...villas.flatMap(villa => villa.points), ...frames.flatMap(frame => [{ x: frame.box.x, y: frame.box.y }, { x: frame.box.x + frame.box.width, y: frame.labelAt.y + size * 0.6 }])];
  const box = boxOf(points);
  if (!box) return null;
  const pad = size / 2;
  return { x: box.x - pad, y: box.y - pad, width: box.width + 2 * pad, height: box.height + 2 * pad };
}

/** A model badge is drawn only when its villa is at least this many screen pixels across (it sits on the villa's top edge, above the number). */
export const MIN_BADGE_PX = 26;
export const badgeFits = (villa: SiteVilla, pixelsPerUnit: number) => Boolean(villa.model) && Math.min(villa.box.width, villa.box.height) * pixelsPerUnit >= MIN_BADGE_PX;

/** Whether a villa's number is drawn at this scale (screen pixels per drawing unit). */
export const numberFits = (villa: SiteVilla, pixelsPerUnit: number) => Math.min(villa.box.width, villa.box.height) * pixelsPerUnit >= MIN_NUMBER_PX;

/** The key's counts and the total: how many villas, how many in each class, and the progress of the whole (the mean of the villas that have a number). */
/** A villa is late when it is more than this many percentage points behind its own plan today (below, a rounding of the plan is not a delay). */
export const LATE_MARGIN = 1;
/** Late: behind its plan today by more than the margin, and not complete. Without a plan (no baseline) a villa is never late — it is not known. */
export const isLate = (villa: SiteVilla) => villa.againstPlan !== null && villa.againstPlan !== undefined && villa.againstPlan < -LATE_MARGIN && progressStep(villa.percent) !== PROGRESS_STEPS - 1;

export function siteTotals(villas: ReadonlyArray<SiteVilla>) {
  const counts = Object.fromEntries(PROGRESS_CLASSES.map(name => [name, 0])) as Record<ProgressClass, number>;
  for (const villa of villas) counts[classOf(villa)] += 1;
  // late is said over the colour (an outline), so a late villa is also counted in its progress class; null when no villa has a plan to be late against
  // undefined: the plan is not read yet (nothing is said); null: read, and no villa has a plan (no baseline); else how many are late
  const late = villas.every(villa => villa.againstPlan === undefined) ? undefined : villas.some(villa => villa.againstPlan !== null && villa.againstPlan !== undefined) ? villas.filter(isLate).length : null;
  // Q-83 (2): the overall is the dashboard's rule (the progress board's «actual», screen 10's progressFromCells): each villa by its weight, a villa with no
  // number counted as 0 — so with every villa of the project on the map, the map and the dashboard say the same number. While the board is not read yet
  // the overall is not said (null, «—»): a plain mean shown first would jump to another number seconds later (52.5% → 45.1% on 1,230 villas). With the
  // board read but a villa without a weight, it falls back to the plain mean of the villas that have a number, and says so (weighted: false).
  const pending = villas.some(villa => villa.weight === undefined && "weight" in villa);
  const weighted = villas.length > 0 && villas.every(villa => typeof villa.weight === "number" && villa.weight > 0);
  const known = villas.map(villa => villa.percent).filter((value): value is number => value !== null);
  const totalWeight = weighted ? villas.reduce((sum, villa) => sum + villa.weight!, 0) : 0;
  const overall = pending ? null : weighted
    ? Math.round((villas.reduce((sum, villa) => sum + villa.weight! * (villa.percent ?? 0), 0) / totalWeight) * 10) / 10
    : known.length ? Math.round((known.reduce((sum, value) => sum + value, 0) / known.length) * 10) / 10 : null;
  return { villas: villas.length, counts, late, overall, weighted };
}

/** A shape's centre for its number: the centre of its box (the shapes of a villa plan are near-rectangles). */
export const centreOf = (villa: SiteVilla): SitePoint => ({ x: villa.box.x + villa.box.width / 2, y: villa.box.y + villa.box.height / 2 });
