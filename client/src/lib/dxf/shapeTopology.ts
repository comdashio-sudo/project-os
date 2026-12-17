// Q-83 (5): merging two villa outlines into one, and splitting one outline in two, by hand, before the layout is saved.
// - merge: the outline of both shapes together (two halves of a villa read as two shapes, or a villa drawn over part of its neighbour);
//   shapes that neither touch nor overlap are not merged;
// - split: a cut straight across the villa (across its long side) through the tapped spot, into two pieces; a cut that would cross the outline
//   more than twice (a bent outline) or leave a sliver is refused rather than guessed.
// Pure geometry on drawing coordinates; which shape keeps its id and link is decided by the caller (MasterPlanDrawing): the merged outline keeps the
// id of the shape that is linked to a villa (never two linked villas into one), and the larger piece of a split keeps the id and the link.

import type { DxfPoint } from "./dxfReader";
import { areaOf } from "./shapeEdit";

type P = DxfPoint;
const sub = (a: P, b: P): P => ({ x: a.x - b.x, y: a.y - b.y });
const crossOf = (a: P, b: P) => a.x * b.y - a.y * b.x;
const dotOf = (a: P, b: P) => a.x * b.x + a.y * b.y;
const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const signedArea = (points: readonly P[]) => { let twice = 0; points.forEach((a, i) => { const b = points[(i + 1) % points.length]!; twice += a.x * b.y - b.x * a.y; }); return twice / 2; };
const ccw = (points: readonly P[]): P[] => (signedArea(points) < 0 ? [...points].reverse() : [...points]);

function distanceToSegment(p: P, a: P, b: P): number {
  const ab = sub(b, a); const length2 = dotOf(ab, ab);
  if (length2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, dotOf(sub(p, a), ab) / length2));
  const q = lerp(a, b, t);
  return Math.hypot(p.x - q.x, p.y - q.y);
}

function insideRing(points: readonly P[], point: P): boolean {
  let result = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]!; const b = points[j]!;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) result = !result;
  }
  return result;
}

/** Corners that lie on the line between their neighbours (and repeated corners) dropped, so a merged outline has the corners a person would draw. */
export function simplifyRing(points: readonly P[], eps: number): P[] {
  let ring = points.filter((p, i) => { const q = points[(i + 1) % points.length]!; return Math.hypot(p.x - q.x, p.y - q.y) > eps; });
  let changed = true;
  while (changed && ring.length > 3) {
    changed = false;
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[(i + ring.length - 1) % ring.length]!; const b = ring[i]!; const c = ring[(i + 1) % ring.length]!;
      if (distanceToSegment(b, a, c) <= eps) { ring = ring.filter((_, k) => k !== i); changed = true; break; }
    }
  }
  return ring;
}

export type MergeResult = { ok: true; points: P[] } | { ok: false; code: "NOT_TOUCHING" | "NOT_ONE_OUTLINE" };

/**
 * The outline of two shapes together. Each edge is cut where it meets the other shape; the pieces inside the other shape go, a wall the two
 * shapes share goes (it is now inside the villa), and what is left is walked round into one outline. Shapes that only meet at a corner, or not
 * at all, are refused (`NOT_TOUCHING`).
 */
export function mergeOutlines(first: readonly P[], second: readonly P[]): MergeResult {
  const a = ccw(first); const b = ccw(second);
  const all = [...a, ...b];
  const xs = all.map(p => p.x); const ys = all.map(p => p.y);
  const eps = Math.max(Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1e-7, 1e-12);
  // 1) every edge of each ring cut at the corners of the other ring that lie on it and where it crosses the other ring's edges
  const cut = (ring: P[], other: P[]) => ring.flatMap((p, i) => {
    const q = ring[(i + 1) % ring.length]!; const d = sub(q, p); const length2 = dotOf(d, d);
    const ts: number[] = [];
    other.forEach((r, j) => {
      const s = other[(j + 1) % other.length]!;
      if (distanceToSegment(r, p, q) <= eps) ts.push(dotOf(sub(r, p), d) / length2);
      const e = sub(s, r); const denominator = crossOf(d, e);
      if (Math.abs(denominator) > 1e-15) {
        const t = crossOf(sub(r, p), e) / denominator; const u = crossOf(sub(r, p), d) / denominator;
        if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
      }
    });
    const stops = [0, ...ts.filter(t => t > 0 && t < 1).sort((x, y) => x - y), 1];
    const pieces: [P, P][] = [];
    for (let k = 0; k + 1 < stops.length; k += 1) {
      const from = lerp(p, q, stops[k]!); const to = lerp(p, q, stops[k + 1]!);
      if (Math.hypot(to.x - from.x, to.y - from.y) > eps) pieces.push([from, to]);
    }
    return pieces;
  });
  const piecesA = cut(a, b); const piecesB = cut(b, a);
  // 2) classify each piece by its middle against the other ring: outside stays, inside goes; on the other ring's edge it is a shared wall
  const onRing = (point: P, ring: P[]) => { for (let j = 0; j < ring.length; j += 1) { const r = ring[j]!; const s = ring[(j + 1) % ring.length]!; if (distanceToSegment(point, r, s) <= eps) return sub(s, r); } return null; };
  let touching = false;
  const kept: [P, P][] = [];
  for (const [from, to] of piecesA) {
    const middle = lerp(from, to, 0.5); const along = onRing(middle, b);
    if (along) { touching = true; if (dotOf(along, sub(to, from)) > 0) kept.push([from, to]); continue; } // the same wall drawn twice is kept once; a shared wall goes
    if (insideRing(b, middle)) { touching = true; continue; }
    kept.push([from, to]);
  }
  for (const [from, to] of piecesB) {
    const middle = lerp(from, to, 0.5);
    if (onRing(middle, a)) continue;
    if (insideRing(a, middle)) { touching = true; continue; }
    kept.push([from, to]);
  }
  if (!touching) return { ok: false, code: "NOT_TOUCHING" };
  // 3) walk the remaining pieces from the lowest-leftmost corner; at a corner with several ways on, the sharpest right turn keeps to the outside
  const same = (p: P, q: P) => Math.hypot(p.x - q.x, p.y - q.y) <= eps * 10;
  const used = new Set<number>();
  let start = 0;
  kept.forEach(([from], index) => { const best = kept[start]![0]; if (from.y < best.y - eps || (Math.abs(from.y - best.y) <= eps && from.x < best.x)) start = index; });
  const ring: P[] = [];
  let current = start;
  for (let guard = 0; guard <= kept.length; guard += 1) {
    used.add(current);
    const [from, to] = kept[current]!;
    ring.push(from);
    if (same(to, kept[start]![0]) && ring.length > 2) break;
    const heading = sub(to, from);
    let next = -1; let bestTurn = Infinity;
    kept.forEach(([candidateFrom, candidateTo], index) => {
      if (used.has(index) || !same(candidateFrom, to)) return;
      const way = sub(candidateTo, candidateFrom);
      const turn = Math.atan2(crossOf(heading, way), dotOf(heading, way)); // > 0 left, < 0 right
      if (turn < bestTurn) { bestTurn = turn; next = index; }
    });
    if (next < 0) return { ok: false, code: "NOT_ONE_OUTLINE" };
    current = next;
  }
  const outline = simplifyRing(ring, eps * 10);
  // what was walked must hold both shapes: a walk that closed early is not one outline
  if (outline.length < 3 || areaOf(outline) + eps < Math.max(areaOf(a), areaOf(b))) return { ok: false, code: "NOT_ONE_OUTLINE" };
  // pieces left unwalked are a courtyard closed in by the two shapes: the villa's outline is the outer walk
  return { ok: true, points: outline };
}

export type SplitResult = { ok: true; pieces: [P[], P[]] } | { ok: false; code: "CUT_MISSES" | "CUT_BENT_OUTLINE" | "CUT_TOO_THIN" };

/** The direction across the villa: square to its longest side (a villa drawn as one with its neighbour is cut between the two). */
export function acrossDirection(points: readonly P[]): P {
  let best = { x: 1, y: 0 }; let longest = -1;
  points.forEach((p, i) => { const q = points[(i + 1) % points.length]!; const length = Math.hypot(q.x - p.x, q.y - p.y); if (length > longest) { longest = length; best = { x: (q.x - p.x) / length, y: (q.y - p.y) / length }; } });
  return { x: -best.y, y: best.x };
}

/**
 * The outline cut in two by the straight line through `at` in `direction` (by default across the villa). The line must cross the outline exactly
 * twice (`CUT_MISSES` when it does not reach it, `CUT_BENT_OUTLINE` when a bent outline would fall into more than two pieces), and each piece must
 * hold at least 5% of the villa (`CUT_TOO_THIN`: a tap on the very edge is a slip, not a villa).
 */
export function splitOutline(points: readonly P[], at: P, direction: P = acrossDirection(points)): SplitResult {
  const ring = ccw(points);
  const hits: { edge: number; point: P; along: number }[] = [];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!; const e = sub(q, p); const denominator = crossOf(direction, e);
    if (Math.abs(denominator) < 1e-15) return; // an edge along the cut adds no crossing
    const u = crossOf(sub(p, at), direction) / denominator; // where on the edge: p + u·e
    if (u < 0 || u >= 1) return; // a corner on the cut counts once, for the edge that starts there
    const point = lerp(p, q, u);
    hits.push({ edge: i, point, along: dotOf(sub(point, at), direction) });
  });
  if (hits.length < 2) return { ok: false, code: "CUT_MISSES" };
  if (hits.length > 2) return { ok: false, code: "CUT_BENT_OUTLINE" };
  const [h1, h2] = hits as [typeof hits[number], typeof hits[number]];
  const walk = (from: typeof h1, to: typeof h1) => {
    const piece: P[] = [from.point];
    for (let k = (from.edge + 1) % ring.length; ; k = (k + 1) % ring.length) { piece.push(ring[k]!); if (k === to.edge) break; }
    piece.push(to.point);
    return piece;
  };
  const xs = ring.map(p => p.x); const ys = ring.map(p => p.y);
  const eps = Math.max(Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1e-7, 1e-12);
  const one = simplifyRing(walk(h1, h2), eps); const two = simplifyRing(walk(h2, h1), eps);
  const total = areaOf(ring);
  if (one.length < 3 || two.length < 3 || areaOf(one) < total * 0.05 || areaOf(two) < total * 0.05) return { ok: false, code: "CUT_TOO_THIN" };
  return { ok: true, pieces: areaOf(one) >= areaOf(two) ? [one, two] : [two, one] };
}

// ── the edits a merge or a split makes, and who keeps the link ─────────────────────────────────────────────────────────────────────────────────────────
type Linkable = { state: string; unitId: string | null } | undefined;
export type MergeEdit = { ok: true; keptId: string; removedId: string; edits: Record<string, P[] | null> } | { ok: false; code: "SAME_SHAPE" | "BOTH_LINKED" | "NOT_TOUCHING" | "NOT_ONE_OUTLINE" };

/**
 * Merging the chosen shape with a tapped one. The merged outline keeps the id of the shape linked to a villa (so the link stays as it is), the chosen
 * shape's when neither is linked; the other shape is taken away. Two shapes linked to two villas are not merged (`BOTH_LINKED`): one villa would lose
 * its place on the drawing without the person deciding which.
 */
export function mergeEdit(input: { chosenId: string; tappedId: string; pointsOf: (id: string) => P[] | undefined; itemOf: (id: string) => Linkable }): MergeEdit {
  if (input.chosenId === input.tappedId) return { ok: false, code: "SAME_SHAPE" };
  const linked = (id: string) => { const item = input.itemOf(id); return item?.state === "confirmed" && Boolean(item.unitId); };
  if (linked(input.chosenId) && linked(input.tappedId)) return { ok: false, code: "BOTH_LINKED" };
  const chosen = input.pointsOf(input.chosenId); const tapped = input.pointsOf(input.tappedId);
  if (!chosen || !tapped) return { ok: false, code: "NOT_TOUCHING" };
  const merged = mergeOutlines(chosen, tapped);
  if (!merged.ok) return merged;
  const keptId = linked(input.tappedId) ? input.tappedId : input.chosenId;
  const removedId = keptId === input.chosenId ? input.tappedId : input.chosenId;
  return { ok: true, keptId, removedId, edits: { [keptId]: merged.points, [removedId]: null } };
}

export type SplitEdit = { ok: true; keptId: string; newId: string; edits: Record<string, P[]> } | { ok: false; code: "CUT_MISSES" | "CUT_BENT_OUTLINE" | "CUT_TOO_THIN" };

/** Splitting the chosen shape at the tapped spot: the larger piece keeps the shape's id (and so its link), the smaller is a new unlinked shape. */
export function splitEdit(input: { chosenId: string; at: P; points: P[]; newId: string }): SplitEdit {
  const result = splitOutline(input.points, input.at);
  if (!result.ok) return result;
  return { ok: true, keptId: input.chosenId, newId: input.newId, edits: { [input.chosenId]: result.pieces[0], [input.newId]: result.pieces[1] } };
}
