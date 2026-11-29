// Q-74 part 1: linking a drawing that carries NO numbers in it (a vector PDF whose digits are outlines, not text). The text matcher (dxfMatch.ts) links
// nothing there, and rule 5 forbids guessing from geometry — so the structure only ever PROPOSES, and a person confirms:
//   1. shapes much larger than a villa (a page frame, a title box) are set aside;
//   2. the rest are grouped into blocks by touching or near-touching (a gap under one villa width);
//   3. a group is matched to a project block by its COUNT of shapes = the block's count of villas: one group and one block of that count is automatic; equal
//      counts need ONE choice by the person (which block this group is); a count no block has is refused, never guessed;
//   4. inside a block the villas take the numbering of two (or more) facing rows: row i, left to right, gets the block's numbers i, i+R, i+2R… (a block of two
//      rows of seven: 455,457…467 above and 456,458…468 below), and the person may mirror the direction or swap which row is lowest.
// Nothing here is confirmed, saved or sent anywhere: the result is a list of proposals the person confirms block by block.
import type { DxfDrawing, DxfPolygon } from "./dxfReader";

export type StructUnit = { id: string; code: string; blockCode: string | null };
export type ShapeGroup = { id: string; polygonIds: string[]; rows: string[][]; /** the group's centre and size, in drawing units (the order the blocks are laid out in is read from them) */ cx: number; cy: number; width: number; height: number };
export type Verdict =
  | { state: "ready"; blockCode: string; chosen: boolean; /** found from the order the blocks are laid out in, not from a count alone */ inferred?: boolean }
  | { state: "choose"; candidates: string[] }
  | { state: "refused"; reason: "no_block_of_this_size" | "rows_uneven" | "no_block_field" | "numbers_missing" };
export type Flips = { mirror: boolean; swapRows: boolean };

type Pt = { x: number; y: number };
type Shape = { id: string; pts: Pt[]; area: number; cx: number; cy: number; size: number; minX: number; minY: number; maxX: number; maxY: number };

/** A shape's true area and centroid (not its bounding box: a villa turned on a slope has a bigger box than itself). */
function shapeOf(polygon: DxfPolygon): Shape {
  const pts = polygon.points; let twice = 0; let sx = 0; let sy = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]!; const cross = p.x * q.y - q.x * p.y; twice += cross; sx += (p.x + q.x) * cross; sy += (p.y + q.y) * cross; });
  const area = Math.abs(twice) / 2;
  const xs = pts.map(p => p.x); const ys = pts.map(p => p.y);
  const minX = Math.min(...xs); const maxX = Math.max(...xs); const minY = Math.min(...ys); const maxY = Math.max(...ys);
  const centroid = Math.abs(twice) > 1e-9 ? { x: sx / (3 * twice), y: sy / (3 * twice) } : { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  return { id: polygon.id, pts, area, cx: centroid.x, cy: centroid.y, size: Math.sqrt(area), minX, minY, maxX, maxY };
}
const median = (values: number[]): number => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)] ?? 0; };

/** The villa number in a unit's code: its last run of digits. */
export function numberOfCode(code: string): number | null {
  const runs = code.match(/\d+/g);
  if (!runs) return null;
  const n = Number(runs[runs.length - 1]);
  return Number.isInteger(n) ? n : null;
}

function segmentDistance(a: Pt, b: Pt, c: Pt, d: Pt): number {
  const pointToSegment = (p: Pt, u: Pt, v: Pt) => { const dx = v.x - u.x; const dy = v.y - u.y; const len = dx * dx + dy * dy; const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - u.x) * dx + (p.y - u.y) * dy) / len)); return Math.hypot(p.x - (u.x + t * dx), p.y - (u.y + t * dy)); };
  const orient = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  if (orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0) return 0; // the segments cross
  return Math.min(pointToSegment(a, c, d), pointToSegment(b, c, d), pointToSegment(c, a, b), pointToSegment(d, a, b));
}
/** The nearest two outlines come to each other (0 when they touch or overlap): the gap between two villas, however they are turned. */
function shapeGap(a: Shape, b: Shape, limit: number): number {
  if (a.minX - b.maxX > limit || b.minX - a.maxX > limit || a.minY - b.maxY > limit || b.minY - a.maxY > limit) return Infinity;
  let best = Infinity;
  for (let i = 0; i < a.pts.length; i += 1) for (let j = 0; j < b.pts.length; j += 1) { best = Math.min(best, segmentDistance(a.pts[i]!, a.pts[(i + 1) % a.pts.length]!, b.pts[j]!, b.pts[(j + 1) % b.pts.length]!)); if (best === 0) return 0; }
  return best;
}

/**
 * Q-77: the rows of a block along ITS OWN axis, not the screen's. A block may be tilted or bent on an arc, so rows are not "the same y".
 *   1. the shapes' centres are linked to their four nearest neighbours; one end of the block is the centre farthest along that net from any shape, and the
 *      distance along the net from it is each shape's place along the block (s);
 *   2. the block's centre line is a smooth curve fitted through all the centres by least squares (so it runs between the rows, with no bias at the bent ends);
 *   3. each shape's side is its signed distance from that line, measured across the line's own direction; shapes whose sides are close are one row;
 *   4. rows come out left of the direction of travel first, each in order of s.
 * The block is read from its left end (its top end when it runs more up and down than across), judged by the two ends of the centre line, so a straight block reads as before: top row, left to right.
 */
function rowsAlong(members: Shape[]): string[][] {
  const n = members.length;
  if (n === 1) return [[members[0]!.id]];
  const size = median(members.map(shape => shape.size));
  const straight = rowsStraight(members, size);
  if (straight && (n <= 6 || straight.every(row => row.length === straight[0]!.length))) return straight; // a handful of shapes has no curve to read
  return rowsCurved(members, size);
}

/** A block that runs straight, at any angle: its rows are the lines parallel to its principal axis. Null when its rows are not tight lines (then it is bent). */
function rowsStraight(members: Shape[], size: number): string[][] | null {
  const n = members.length;
  const mx = members.reduce((sum, shape) => sum + shape.cx, 0) / n; const my = members.reduce((sum, shape) => sum + shape.cy, 0) / n;
  let cxx = 0; let cyy = 0; let cxy = 0;
  for (const shape of members) { cxx += (shape.cx - mx) ** 2; cyy += (shape.cy - my) ** 2; cxy += (shape.cx - mx) * (shape.cy - my); }
  const flat = Math.abs(cxx - cyy) < 1e-6 * (cxx + cyy + 1) && Math.abs(cxy) < 1e-6 * (cxx + cyy + 1); // a square block: no axis of its own, take the horizontal
  const theta = flat ? 0 : 0.5 * Math.atan2(2 * cxy, cxx - cyy);
  let dx = Math.cos(theta); let dy = Math.sin(theta);
  if (Math.abs(dx) >= Math.abs(dy) ? dx < 0 : dy > 0) { dx = -dx; dy = -dy; } // start at the left end (the top end when it runs up and down)
  const t = members.map(shape => (shape.cx - mx) * dx + (shape.cy - my) * dy);
  const side = members.map(shape => dx * (shape.cy - my) - dy * (shape.cx - mx));
  const order = members.map((_, i) => i).sort((a, b) => side[b]! - side[a]!);
  const rows: number[][] = [];
  for (const i of order) { const last = rows[rows.length - 1]; if (last && Math.abs(side[last[last.length - 1]!]! - side[i]!) <= 0.4 * size) last.push(i); else rows.push([i]); }
  if (rows.some(row => Math.max(...row.map(i => side[i]!)) - Math.min(...row.map(i => side[i]!)) > 0.5 * size)) return null;
  return rows.map(row => row.sort((a, b) => t[a]! - t[b]!).map(i => members[i]!.id));
}

function rowsCurved(members: Shape[], size: number): string[][] {
  const n = members.length;
  const dist = (i: number, j: number) => Math.hypot(members[i]!.cx - members[j]!.cx, members[i]!.cy - members[j]!.cy);
  const edges: number[][] = members.map(() => []);
  for (let i = 0; i < n; i += 1) { const order = members.map((_, j) => j).filter(j => j !== i).sort((a, b) => dist(i, a) - dist(i, b)).slice(0, 4); for (const j of order) { if (!edges[i]!.includes(j)) edges[i]!.push(j); if (!edges[j]!.includes(i)) edges[j]!.push(i); } }
  const along = (from: number): number[] => { // shortest distance along the net (Dijkstra on a few dozen shapes)
    const d = members.map(() => Infinity); const done = members.map(() => false); d[from] = 0;
    for (let step = 0; step < n; step += 1) { let u = -1; for (let i = 0; i < n; i += 1) if (!done[i] && (u < 0 || d[i]! < d[u]!)) u = i; if (u < 0 || d[u] === Infinity) break; done[u] = true; for (const v of edges[u]!) d[v] = Math.min(d[v]!, d[u]! + dist(u, v)); }
    return d.map(value => (value === Infinity ? 0 : value));
  };
  const farthest = (d: number[]) => d.reduce((best, value, i) => (value > d[best]! ? i : best), 0);
  const start = farthest(along(0));
  const s = along(start);
  const order = members.map((_, i) => i).sort((a, b) => s[a]! - s[b]!);
  // the block's centre line: a smooth curve through the centres, fitted by least squares over the whole block (a running mean is biased at the ends of a bend)
  const span = Math.max(...s) - Math.min(...s) || 1; const t = s.map(value => (2 * (value - Math.min(...s))) / span - 1);
  const degree = Math.min(5, Math.max(2, Math.floor(n / 4)), n - 1); // few parameters for few shapes: a curve that passes through every centre would have no rows
  const coefficients = (values: number[]): number[] => {
    const size1 = degree + 1; const a: number[][] = Array.from({ length: size1 }, () => new Array(size1 + 1).fill(0));
    for (let i = 0; i < n; i += 1) for (let r = 0; r < size1; r += 1) { for (let c = 0; c < size1; c += 1) a[r]![c]! += t[i]! ** (r + c); a[r]![size1]! += values[i]! * t[i]! ** r; }
    for (let col = 0; col < size1; col += 1) { let pivot = col; for (let r = col + 1; r < size1; r += 1) if (Math.abs(a[r]![col]!) > Math.abs(a[pivot]![col]!)) pivot = r; [a[col], a[pivot]] = [a[pivot]!, a[col]!]; const lead = a[col]![col]! || 1e-12; for (let r = 0; r < size1; r += 1) { if (r === col) continue; const factor = a[r]![col]! / lead; for (let c = col; c <= size1; c += 1) a[r]![c]! -= factor * a[col]![c]!; } }
    return a.map((row, i) => row[size1]! / (row[i]! || 1e-12));
  };
  const cx = coefficients(members.map(shape => shape.cx)); const cy = coefficients(members.map(shape => shape.cy));
  const at = (c: number[], u: number) => c.reduce((sum, value, power) => sum + value * u ** power, 0);
  const SAMPLES = 256; const curve = Array.from({ length: SAMPLES }, (_, i) => { const u = -1.02 + (2.04 * i) / (SAMPLES - 1); return { x: at(cx, u), y: at(cy, u) }; });
  const lateral = new Map<number, number>();
  order.forEach(i => {
    let nearest = 0; let best = Infinity;
    curve.forEach((point, j) => { const d = Math.hypot(point.x - members[i]!.cx, point.y - members[i]!.cy); if (d < best) { best = d; nearest = j; } });
    const before = curve[Math.max(0, nearest - 1)]!; const after = curve[Math.min(SAMPLES - 1, nearest + 1)]!;
    const tx = after.x - before.x; const ty = after.y - before.y; const length = Math.hypot(tx, ty) || 1;
    lateral.set(i, (tx * (members[i]!.cy - curve[nearest]!.y) - ty * (members[i]!.cx - curve[nearest]!.x)) / length);
  });
  const sides = [...order].sort((a, b) => lateral.get(b)! - lateral.get(a)!);
  const rows: number[][] = [];
  for (const i of sides) { const last = rows[rows.length - 1]; if (last && Math.abs(lateral.get(last[last.length - 1]!)! - lateral.get(i)!) <= 0.4 * size) last.push(i); else rows.push([i]); }
  const ordered = rows.map(row => row.sort((a, b) => s[a]! - s[b]!).map(i => members[i]!.id));
  // the way of travel: from the block's left end (its top end when it runs more up and down), judged by the centre line's two ends, not by two single shapes
  const dx = at(cx, 1) - at(cx, -1); const dy = at(cy, 1) - at(cy, -1);
  if (Math.abs(dx) >= Math.abs(dy) ? dx < 0 : dy > 0) return ordered.reverse().map(row => row.reverse()); // travelling the other way: the left row is the other one and every row is read backwards
  return ordered;
}

/** Setting aside the shapes far larger than a villa, then grouping the rest into blocks by how near their outlines come. Deterministic: groups are numbered from the top-left. */
export function groupShapes(drawing: DxfDrawing): { groups: ShapeGroup[]; setAside: string[] } {
  const shapes = drawing.polygons.filter(polygon => polygon.points.length >= 3).map(shapeOf).filter(shape => shape.area > 0);
  if (!shapes.length) return { groups: [], setAside: [] };
  const typical = median(shapes.map(shape => shape.area));
  const kept = shapes.filter(shape => shape.area <= typical * 6);
  const setAside = shapes.filter(shape => shape.area > typical * 6).map(shape => shape.id);
  const reach = median(kept.map(shape => shape.size)); // a gap under one villa joins two shapes into one block
  const cell = Math.max(reach * 2, 1e-6);
  const grid = new Map<string, number[]>();
  kept.forEach((shape, index) => { const key = `${Math.floor(shape.cx / cell)},${Math.floor(shape.cy / cell)}`; (grid.get(key) ?? grid.set(key, []).get(key)!).push(index); });
  const parent = kept.map((_, index) => index);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]!]!; i = parent[i]!; } return i; };
  kept.forEach((shape, i) => {
    const gx = Math.floor(shape.cx / cell); const gy = Math.floor(shape.cy / cell);
    for (let ox = -2; ox <= 2; ox += 1) for (let oy = -2; oy <= 2; oy += 1) for (const j of grid.get(`${gx + ox},${gy + oy}`) ?? []) if (j > i && find(i) !== find(j) && shapeGap(shape, kept[j]!, reach) <= reach) parent[find(j)] = find(i);
  });
  const byRoot = new Map<number, Shape[]>();
  kept.forEach((shape, i) => { const root = find(i); (byRoot.get(root) ?? byRoot.set(root, []).get(root)!).push(shape); });
  const groups = Array.from(byRoot.values())
    .sort((a, b) => Math.max(...b.map(shape => shape.cy)) - Math.max(...a.map(shape => shape.cy)) || Math.min(...a.map(shape => shape.cx)) - Math.min(...b.map(shape => shape.cx)))
    .map((members, index): ShapeGroup => {
      const minX = Math.min(...members.map(shape => shape.minX)); const maxX = Math.max(...members.map(shape => shape.maxX)); const minY = Math.min(...members.map(shape => shape.minY)); const maxY = Math.max(...members.map(shape => shape.maxY));
      return { id: `G${index + 1}`, polygonIds: members.map(shape => shape.id), rows: rowsAlong(members), cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, width: maxX - minX, height: maxY - minY };
    });
  return { groups, setAside };
}

type Block = { code: string; unitIds: string[]; firstNumber: number };
/** The project's blocks, each with its villas in ascending number; a block with a missing or repeated number is left out (named by `numbersMissing`). */
export function blocksOf(units: StructUnit[]): { blocks: Block[]; numbersMissing: string[]; hasBlockField: boolean } {
  const byBlock = new Map<string, Array<{ id: string; n: number | null }>>();
  for (const unit of units) if (unit.blockCode) (byBlock.get(unit.blockCode) ?? byBlock.set(unit.blockCode, []).get(unit.blockCode)!).push({ id: unit.id, n: numberOfCode(unit.code) });
  const blocks: Block[] = []; const numbersMissing: string[] = [];
  for (const [code, list] of Array.from(byBlock.entries())) {
    const numbers = list.map(entry => entry.n);
    if (numbers.some(n => n === null) || new Set(numbers).size !== numbers.length) { numbersMissing.push(code); continue; }
    const sortedList = [...list].sort((a, b) => a.n! - b.n!);
    blocks.push({ code, unitIds: sortedList.map(entry => entry.id), firstNumber: sortedList[0]!.n! });
  }
  return { blocks: blocks.sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true })), numbersMissing, hasBlockField: byBlock.size > 0 };
}

/**
 * Q-74 part 1, learning the order: project blocks are numbered in the order they were laid out (block 1 holds villas 1…n1, block 2 the next n2…). Read the
 * groups in each plausible scan — bands left to right or right to left, top down or bottom up, straight or snake, rows of blocks or columns of blocks (16 ways) —
 * and keep a scan only if the sizes of the groups, in that order, are exactly the sizes of the project's blocks in their number order. A person's choice of block
 * for a group (an anchor) removes the scans that disagree with it. A group is then given its block only where every scan left standing agrees.
 */
function scanOrders(groups: ShapeGroup[]): ShapeGroup[][] {
  const orders: ShapeGroup[][] = []; const seen = new Set<string>();
  for (const byColumn of [false, true]) {
    const band = (group: ShapeGroup) => (byColumn ? group.cx : group.cy);
    const along = (group: ShapeGroup) => (byColumn ? group.cy : group.cx);
    // two blocks are in one band when their centres are within a third of the usual distance between neighbouring blocks (a bent block's centre is off its cell by less than that)
    const tolerance = 0.35 * median(groups.map(group => Math.min(...groups.filter(other => other !== group).map(other => Math.hypot(group.cx - other.cx, group.cy - other.cy)))));
    const sorted = [...groups].sort((a, b) => band(a) - band(b));
    const bands: ShapeGroup[][] = [];
    for (const group of sorted) { const last = bands[bands.length - 1]; if (last && Math.abs(band(last[0]!) - band(group)) <= tolerance) last.push(group); else bands.push([group]); }
    for (const bandsDescending of [false, true]) for (const firstAscending of [true, false]) for (const snake of [false, true]) {
      const ordered = bandsDescending ? [...bands].reverse() : bands;
      const list = ordered.flatMap((members, index) => { const ascending = snake && index % 2 === 1 ? !firstAscending : firstAscending; return [...members].sort((a, b) => (ascending ? along(a) - along(b) : along(b) - along(a))); });
      const key = list.map(group => group.id).join(",");
      if (!seen.has(key)) { seen.add(key); orders.push(list); }
    }
  }
  return orders;
}

function inferBlocksByOrder(groups: ShapeGroup[], blocks: Block[], chosen: Record<string, string>): Record<string, string> {
  if (groups.length < 2 || groups.length !== blocks.length) return {};
  const unitsOf = new Map(blocks.map(block => [block.code, block.unitIds.length]));
  const byFirstVilla = [...blocks].sort((a, b) => a.firstNumber - b.firstNumber);
  const standing = scanOrders(groups).filter(order => order.every((group, i) => group.polygonIds.length === byFirstVilla[i]!.unitIds.length && unitsOf.has(byFirstVilla[i]!.code))
    && Object.entries(chosen).every(([groupId, code]) => { const at = order.findIndex(group => group.id === groupId); return at < 0 || byFirstVilla[at]!.code === code; }));
  if (!standing.length) return {};
  const out: Record<string, string> = {};
  for (const group of groups) {
    const codes = new Set(standing.map(order => byFirstVilla[order.findIndex(entry => entry.id === group.id)]!.code));
    if (codes.size === 1) out[group.id] = Array.from(codes)[0]!;
  }
  return out;
}

const evenRows = (group: ShapeGroup) => group.rows.length > 0 && group.rows.every(row => row.length === group.rows[0]!.length);

/**
 * The verdict for every group. `chosen` maps a group to the block the person named. A group is automatic only when it and one project block are the only
 * ones of their count; equal counts ask for one choice (and a block already chosen for another group is no longer offered).
 */
export function matchGroups(groups: ShapeGroup[], units: StructUnit[], chosen: Record<string, string> = {}): Record<string, Verdict> {
  const { blocks, numbersMissing, hasBlockField } = blocksOf(units);
  const verdicts: Record<string, Verdict> = {};
  const taken = new Set(Object.values(chosen));
  const inferred = hasBlockField ? inferBlocksByOrder(groups, blocks, chosen) : {};
  for (const group of groups) {
    const size = group.polygonIds.length;
    if (!hasBlockField) { verdicts[group.id] = { state: "refused", reason: "no_block_field" }; continue; }
    const named = chosen[group.id];
    const sameSize = blocks.filter(block => block.unitIds.length === size);
    if (named) {
      const block = blocks.find(entry => entry.code === named);
      verdicts[group.id] = block && block.unitIds.length === size && evenRows(group) ? { state: "ready", blockCode: named, chosen: true } : { state: "refused", reason: evenRows(group) ? "no_block_of_this_size" : "rows_uneven" };
      continue;
    }
    if (!sameSize.length) { verdicts[group.id] = { state: "refused", reason: numbersMissing.length ? "numbers_missing" : "no_block_of_this_size" }; continue; }
    if (!evenRows(group)) { verdicts[group.id] = { state: "refused", reason: "rows_uneven" }; continue; }
    if (inferred[group.id]) { verdicts[group.id] = { state: "ready", blockCode: inferred[group.id]!, chosen: false, inferred: true }; continue; }
    const groupsOfSize = groups.filter(entry => entry.polygonIds.length === size).length;
    if (sameSize.length === 1 && groupsOfSize === 1 && !taken.has(sameSize[0]!.code)) verdicts[group.id] = { state: "ready", blockCode: sameSize[0]!.code, chosen: false };
    else verdicts[group.id] = { state: "choose", candidates: sameSize.filter(block => !taken.has(block.code)).map(block => block.code) };
  }
  return verdicts;
}

/** The proposed links of one group in its block: row i (left to right) takes the block's numbers i, i+R, i+2R… */
export function linksOf(group: ShapeGroup, block: Block, flips: Flips = { mirror: false, swapRows: false }): Array<{ polygonId: string; unitId: string }> {
  if (!evenRows(group) || block.unitIds.length !== group.polygonIds.length) return [];
  const rows = flips.swapRows ? [...group.rows].reverse() : group.rows;
  const links: Array<{ polygonId: string; unitId: string }> = [];
  rows.forEach((row, i) => (flips.mirror ? [...row].reverse() : row).forEach((polygonId, k) => links.push({ polygonId, unitId: block.unitIds[i + rows.length * k]! })));
  return links;
}

/** Every proposal the structure makes, from the verdicts: [group id] → its links (only `ready` groups). */
export function proposalsOf(groups: ShapeGroup[], units: StructUnit[], verdicts: Record<string, Verdict>, flips: Record<string, Flips> = {}): Record<string, Array<{ polygonId: string; unitId: string }>> {
  const { blocks } = blocksOf(units);
  const out: Record<string, Array<{ polygonId: string; unitId: string }>> = {};
  for (const group of groups) {
    const verdict = verdicts[group.id];
    if (verdict?.state !== "ready") continue;
    const block = blocks.find(entry => entry.code === verdict.blockCode);
    if (block) out[group.id] = linksOf(group, block, flips[group.id]);
  }
  return out;
}
