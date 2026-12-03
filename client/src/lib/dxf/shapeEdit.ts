// Q-83 (1): correcting where a villa sits on the drawing, by hand, before it is saved. Pure functions over the drawing's polygons:
// - move a villa's outline to a tapped spot, nudge it, or move its nearest corner to a tapped spot;
// - shift or scale a whole block (a group of outlines) about its own centre;
// - the «needs review» list: outlines that overlap a neighbour, whose area is far from the typical villa, or whose number the matcher could not decide;
// - an undo history of these edits.
// Edits are kept apart from the drawing as read (an overlay by polygon id), so the view, the block reading and the links stay as they were;
// the saved layout is the drawing with the overlay applied, and the server writes one audit row for each save naming the outlines that moved.

import type { DxfDrawing, DxfPoint, DxfPolygon } from "./dxfReader";
import type { ReviewItem } from "./dxfReview";

export type ShapeEdits = Record<string, DxfPoint[]>;

export function centroidOf(points: readonly DxfPoint[]): DxfPoint {
  // the centre of the outline's area (a villa drawn with more corners on one side keeps its centre), the corners' mean for a degenerate outline
  let twiceArea = 0; let cx = 0; let cy = 0;
  points.forEach((a, i) => { const b = points[(i + 1) % points.length]!; const cross = a.x * b.y - b.x * a.y; twiceArea += cross; cx += (a.x + b.x) * cross; cy += (a.y + b.y) * cross; });
  if (Math.abs(twiceArea) < 1e-12) return { x: points.reduce((sum, p) => sum + p.x, 0) / points.length, y: points.reduce((sum, p) => sum + p.y, 0) / points.length };
  return { x: cx / (3 * twiceArea), y: cy / (3 * twiceArea) };
}

export function areaOf(points: readonly DxfPoint[]): number {
  let twice = 0;
  points.forEach((a, i) => { const b = points[(i + 1) % points.length]!; twice += a.x * b.y - b.x * a.y; });
  return Math.abs(twice) / 2;
}

export const translate = (points: readonly DxfPoint[], dx: number, dy: number): DxfPoint[] => points.map(p => ({ x: p.x + dx, y: p.y + dy }));

/** The outline moved, unchanged in shape, so that its centre lands on the tapped spot. */
export function moveTo(points: readonly DxfPoint[], target: DxfPoint): DxfPoint[] {
  const centre = centroidOf(points);
  return translate(points, target.x - centre.x, target.y - centre.y);
}

/** The corner nearest the tapped spot moves there; the other corners stay. */
export function moveNearestCorner(points: readonly DxfPoint[], target: DxfPoint): DxfPoint[] {
  let nearest = 0; let best = Infinity;
  points.forEach((p, i) => { const d = Math.hypot(p.x - target.x, p.y - target.y); if (d < best) { best = d; nearest = i; } });
  return points.map((p, i) => (i === nearest ? { x: target.x, y: target.y } : { x: p.x, y: p.y }));
}

export const scaleAbout = (points: readonly DxfPoint[], centre: DxfPoint, factor: number): DxfPoint[] => points.map(p => ({ x: centre.x + (p.x - centre.x) * factor, y: centre.y + (p.y - centre.y) * factor }));

/** The step of one nudge: a tenth of the outline's smaller side, so a nudge is the same on a 1:500 plan and a 1:2000 plan. */
export function nudgeStep(points: readonly DxfPoint[]): number {
  const xs = points.map(p => p.x); const ys = points.map(p => p.y);
  return Math.max(Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 10, 1e-9);
}

/**
 * A whole block shifted by (dx, dy) and scaled by `factor` about the centre of the block's box — the outlines keep their places relative to each other.
 * `current` gives each outline's points as they are now (the edits so far applied). Returns the edits for the block's outlines only.
 */
export function transformGroup(current: (polygonId: string) => DxfPoint[] | undefined, polygonIds: readonly string[], change: { dx?: number; dy?: number; factor?: number }): ShapeEdits {
  const shapes = polygonIds.flatMap(id => { const points = current(id); return points ? [[id, points] as const] : []; });
  if (!shapes.length) return {};
  const all = shapes.flatMap(([, points]) => points);
  const xs = all.map(p => p.x); const ys = all.map(p => p.y);
  const centre = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const factor = change.factor ?? 1;
  return Object.fromEntries(shapes.map(([id, points]) => [id, translate(scaleAbout(points, centre, factor), change.dx ?? 0, change.dy ?? 0)]));
}

/** The drawing as it will be saved: each edited outline takes its edited points. The same object when nothing is edited. */
export function applyEdits(drawing: DxfDrawing, edits: ShapeEdits): DxfDrawing {
  if (!Object.keys(edits).length) return drawing;
  return { ...drawing, polygons: drawing.polygons.map(polygon => (edits[polygon.id] ? { ...polygon, points: edits[polygon.id]! } : polygon)) };
}

// ── undo ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type EditHistory = { edits: ShapeEdits; past: ShapeEdits[] };
export const emptyHistory = (): EditHistory => ({ edits: {}, past: [] });
/** One more edit; the history keeps the 100 states before it. */
export function pushEdit(history: EditHistory, change: ShapeEdits): EditHistory {
  if (!Object.keys(change).length) return history;
  return { edits: { ...history.edits, ...change }, past: [...history.past, history.edits].slice(-100) };
}
export function undo(history: EditHistory): EditHistory {
  if (!history.past.length) return history;
  return { edits: history.past[history.past.length - 1]!, past: history.past.slice(0, -1) };
}

// ── needs review ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type ReviewFlag = "overlap" | "area_small" | "area_large" | "number_unclear";
export type FlaggedShape = { polygonId: string; flags: ReviewFlag[]; overlapsWith: string[] };

function shrink(points: readonly DxfPoint[], factor: number): DxfPoint[] { return scaleAbout(points, centroidOf(points), factor); }

function inside(points: readonly DxfPoint[], point: DxfPoint): boolean {
  let result = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]!; const b = points[j]!;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) result = !result;
  }
  return result;
}

function properCross(p1: DxfPoint, p2: DxfPoint, q1: DxfPoint, q2: DxfPoint): boolean {
  const d = (a: DxfPoint, b: DxfPoint, c: DxfPoint) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const d1 = d(q1, q2, p1); const d2 = d(q1, q2, p2); const d3 = d(p1, p2, q1); const d4 = d(p1, p2, q2);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/**
 * Two outlines overlap when, each drawn 6% smaller about its own centre, they still cross or one holds the other. Villas that share a wall touch
 * along it and are not flagged; an outline moved half onto its neighbour is.
 */
export function outlinesOverlap(a: readonly DxfPoint[], b: readonly DxfPoint[]): boolean {
  const sa = shrink(a, 0.94); const sb = shrink(b, 0.94);
  for (let i = 0; i < sa.length; i += 1) for (let j = 0; j < sb.length; j += 1) if (properCross(sa[i]!, sa[(i + 1) % sa.length]!, sb[j]!, sb[(j + 1) % sb.length]!)) return true;
  return inside(sb, sa[0]!) || inside(sa, sb[0]!);
}

const median = (values: number[]) => { const sorted = [...values].sort((x, y) => x - y); const mid = Math.floor(sorted.length / 2); return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2; };

/**
 * The outlines a person should look at, each with why. Only villa outlines are judged (an outline far larger than a villa — a road, a park, the site
 * boundary — is not one, and is left out, as the block reading leaves it out): an overlap with a neighbour; an area under half or over twice the typical
 * villa's; a number the matcher could not decide (several numbers in the outline, a number two outlines claim, a number shared by two villas).
 * Neighbours are found through a grid, so 1,230 villas are checked in a few milliseconds.
 */
export function shapesNeedingReview(polygons: readonly DxfPolygon[], items: readonly ReviewItem[]): FlaggedShape[] {
  const shapes = polygons.filter(polygon => polygon.points.length >= 3).map(polygon => {
    const xs = polygon.points.map(p => p.x); const ys = polygon.points.map(p => p.y);
    return { polygon, area: areaOf(polygon.points), minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  }).filter(shape => shape.area > 0);
  if (!shapes.length) return [];
  const typical = median(shapes.map(shape => shape.area));
  const villas = shapes.filter(shape => shape.area <= typical * 6);
  const flags = new Map<string, { flags: Set<ReviewFlag>; overlapsWith: Set<string> }>();
  const flag = (id: string, what: ReviewFlag, other?: string) => { const entry = flags.get(id) ?? flags.set(id, { flags: new Set(), overlapsWith: new Set() }).get(id)!; entry.flags.add(what); if (other) entry.overlapsWith.add(other); };
  for (const shape of villas) {
    if (shape.area < typical * 0.5) flag(shape.polygon.id, "area_small");
    else if (shape.area > typical * 2) flag(shape.polygon.id, "area_large");
  }
  const cell = Math.max(Math.sqrt(typical) * 2, 1e-9);
  const grid = new Map<string, number[]>();
  villas.forEach((shape, index) => {
    for (let gx = Math.floor(shape.minX / cell); gx <= Math.floor(shape.maxX / cell); gx += 1) for (let gy = Math.floor(shape.minY / cell); gy <= Math.floor(shape.maxY / cell); gy += 1) {
      const key = `${gx},${gy}`; (grid.get(key) ?? grid.set(key, []).get(key)!).push(index);
    }
  });
  const checked = new Set<string>();
  for (const members of Array.from(grid.values())) for (let m = 0; m < members.length; m += 1) for (let n = m + 1; n < members.length; n += 1) {
    const i = Math.min(members[m]!, members[n]!); const j = Math.max(members[m]!, members[n]!);
    const key = `${i}:${j}`; if (checked.has(key)) continue; checked.add(key);
    const a = villas[i]!; const b = villas[j]!;
    if (a.maxX <= b.minX || b.maxX <= a.minX || a.maxY <= b.minY || b.maxY <= a.minY) continue;
    if (outlinesOverlap(a.polygon.points, b.polygon.points)) { flag(a.polygon.id, "overlap", b.polygon.id); flag(b.polygon.id, "overlap", a.polygon.id); }
  }
  const unclear = new Set(["several_texts_in_polygon", "duplicate_unit_code", "several_polygons_for_unit"]);
  const villaIds = new Set(villas.map(shape => shape.polygon.id));
  for (const item of items) if (item.state !== "confirmed" && item.reason && unclear.has(item.reason) && villaIds.has(item.polygonId)) flag(item.polygonId, "number_unclear");
  const order = new Map(polygons.map((polygon, index) => [polygon.id, index]));
  return Array.from(flags.entries()).sort(([a], [b]) => order.get(a)! - order.get(b)!).map(([polygonId, entry]) => ({ polygonId, flags: Array.from(entry.flags), overlapsWith: Array.from(entry.overlapsWith) }));
}
