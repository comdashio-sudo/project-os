// Q-83 (3): the drawing as a finished picture — the geometry behind it, pure and testable without a browser:
// - each villa's oriented box: the smallest rectangle around it at its own angle, so its number is written along the villa (as a CAD plan writes it) and sized
//   to the villa itself, not to the square around a turned villa (which let a number run over its neighbours on an oblique plan);
// - each block's frame (the hull of its villas, a margin out) and where its name goes: inside the block when its villas show no numbers, else above or below
//   it; a name that would land on another name or on another block is left out at that zoom (it shows when zoomed in), never drawn over;
// - the export's page: the whole plan (not the part in view), at a scale where every villa holds its number, under a canvas size a mid-range phone can draw,
//   with a header and a key in bands of their own, so nothing is cut or drawn over.
// All coordinates here are the picture's (y downward), the same as the SVG's after the drawing's y is flipped.

export type Pt = { x: number; y: number };
export type OrientedBox = { cx: number; cy: number; width: number; height: number; angleDeg: number };

const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** The convex hull, counter-clockwise in a y-up sense (monotone chain); fewer than 3 distinct points come back as they are. */
export function convexHull(points: readonly Pt[]): Pt[] {
  const sorted = Array.from(new Map(points.map(p => [`${p.x},${p.y}`, p])).values()).sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return sorted;
  const lower: Pt[] = []; const upper: Pt[] = [];
  for (const p of sorted) { while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop(); lower.push(p); }
  for (let i = sorted.length - 1; i >= 0; i -= 1) { const p = sorted[i]!; while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop(); upper.push(p); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/**
 * The smallest-area rectangle around the outline at one of its hull's edge angles (the minimum one always lies on an edge), turned so its angle is in
 * (-45°, 45°]: the text along it reads left to right and is never upside down or standing on its end.
 */
export function orientedBox(points: readonly Pt[]): OrientedBox {
  const hull = convexHull(points);
  if (hull.length < 3) {
    const xs = points.map(p => p.x); const ys = points.map(p => p.y);
    const minX = Math.min(...xs); const maxX = Math.max(...xs); const minY = Math.min(...ys); const maxY = Math.max(...ys);
    return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, width: maxX - minX, height: maxY - minY, angleDeg: 0 };
  }
  let best: OrientedBox | null = null; let bestArea = Infinity;
  for (let i = 0; i < hull.length; i += 1) {
    const a = hull[i]!; const b = hull[(i + 1) % hull.length]!;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const cos = Math.cos(angle); const sin = Math.sin(angle);
    let minU = Infinity; let maxU = -Infinity; let minV = Infinity; let maxV = -Infinity;
    for (const p of hull) { const u = p.x * cos + p.y * sin; const v = -p.x * sin + p.y * cos; minU = Math.min(minU, u); maxU = Math.max(maxU, u); minV = Math.min(minV, v); maxV = Math.max(maxV, v); }
    const area = (maxU - minU) * (maxV - minV);
    if (area < bestArea - 1e-9) {
      bestArea = area;
      const u = (minU + maxU) / 2; const v = (minV + maxV) / 2;
      best = { cx: u * cos - v * sin, cy: u * sin + v * cos, width: maxU - minU, height: maxV - minV, angleDeg: (angle * 180) / Math.PI };
    }
  }
  const box = best!;
  // bring the angle into (-45, 45]: each quarter turn swaps the sides
  let angle = ((box.angleDeg % 180) + 180) % 180; // [0, 180)
  let { width, height } = box;
  if (angle > 135) angle -= 180;
  else if (angle > 45) { angle -= 90; [width, height] = [height, width]; }
  return { ...box, width, height, angleDeg: Math.abs(angle) < 1e-9 ? 0 : angle };
}

/**
 * Which way a villa's text runs: along the box's angle (within ±45°), or along its other side (a quarter turn, within ±90°: never upside down) when that holds
 * a richer text or one at least a quarter larger — a narrow villa then carries its number along its length, as a CAD plan writes it. `detailFor` is the text
 * a box of that width and height can hold (villaDetail with the scale applied); `rank` orders its levels.
 */
export function labelRun<D extends { fontPx: number; level: string }>(box: OrientedBox, detailFor: (width: number, height: number) => D, rank: (level: string) => number): { detail: D; angleDeg: number; width: number; height: number } {
  const along = detailFor(box.width, box.height);
  const across = detailFor(box.height, box.width);
  const better = rank(across.level) > rank(along.level) || (rank(across.level) === rank(along.level) && across.fontPx >= along.fontPx * 1.25);
  if (!better) return { detail: along, angleDeg: box.angleDeg, width: box.width, height: box.height };
  return { detail: across, angleDeg: box.angleDeg > 0 ? box.angleDeg - 90 : box.angleDeg + (box.angleDeg < 0 ? 90 : -90), width: box.height, height: box.width };
}
export const DETAIL_RANK: Record<string, number> = { colour: 0, number: 1, numberPercent: 2, full: 3 };

/** The four corners of a rectangle of `width` × `height` centred on (cx, cy) and turned by `angleDeg`. */
export function rectCorners(cx: number, cy: number, width: number, height: number, angleDeg: number): Pt[] {
  const t = (angleDeg * Math.PI) / 180; const cos = Math.cos(t); const sin = Math.sin(t);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => { const u = (sx! * width) / 2; const v = (sy! * height) / 2; return { x: cx + u * cos - v * sin, y: cy + u * sin + v * cos }; });
}

export function pointInPolygon(polygon: readonly Pt[], point: Pt): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!; const b = polygon[j]!;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function segmentsCross(p1: Pt, p2: Pt, q1: Pt, q2: Pt): boolean {
  const d1 = cross(q1, q2, p1); const d2 = cross(q1, q2, p2); const d3 = cross(p1, p2, q1); const d4 = cross(p1, p2, q2);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/** Whether two outlines share any area or touch across an edge (one inside the other counts). */
export function polygonsIntersect(a: readonly Pt[], b: readonly Pt[]): boolean {
  for (let i = 0; i < a.length; i += 1) for (let j = 0; j < b.length; j += 1) if (segmentsCross(a[i]!, a[(i + 1) % a.length]!, b[j]!, b[(j + 1) % b.length]!)) return true;
  return pointInPolygon(b, a[0]!) || pointInPolygon(a, b[0]!);
}

export type Rect = { minX: number; minY: number; maxX: number; maxY: number };
export const boundsOfPoints = (points: readonly Pt[]): Rect => ({ minX: Math.min(...points.map(p => p.x)), minY: Math.min(...points.map(p => p.y)), maxX: Math.max(...points.map(p => p.x)), maxY: Math.max(...points.map(p => p.y)) });
export const rectsOverlap = (a: Rect, b: Rect) => a.minX < b.maxX && b.minX < a.maxX && a.minY < b.maxY && b.minY < a.maxY;
const rectPolygon = (r: Rect): Pt[] => [{ x: r.minX, y: r.minY }, { x: r.maxX, y: r.minY }, { x: r.maxX, y: r.maxY }, { x: r.minX, y: r.maxY }];

// ── blocks ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type BlockFrame = { block: string; hull: Pt[]; frame: Pt[]; bounds: Rect; centre: Pt; villaCount: number };

/** The hull pushed out by `margin` along each vertex's outward direction (a hull is convex, so the result is too). */
function offsetHull(hull: readonly Pt[], margin: number): Pt[] {
  if (hull.length < 3 || margin <= 0) return [...hull];
  const centre = { x: hull.reduce((s, p) => s + p.x, 0) / hull.length, y: hull.reduce((s, p) => s + p.y, 0) / hull.length };
  // the outward normal of each edge, then each vertex moved by the sum of its two edges' normals, scaled so both edges move by `margin`
  const n = hull.length;
  const normals = hull.map((a, i) => { const b = hull[(i + 1) % n]!; const dx = b.x - a.x; const dy = b.y - a.y; const len = Math.hypot(dx, dy) || 1; let nx = dy / len; let ny = -dx / len; const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if ((mid.x + nx - centre.x) ** 2 + (mid.y + ny - centre.y) ** 2 < (mid.x - centre.x) ** 2 + (mid.y - centre.y) ** 2) { nx = -nx; ny = -ny; } return { x: nx, y: ny }; });
  return hull.map((p, i) => {
    const n1 = normals[(i - 1 + n) % n]!; const n2 = normals[i]!;
    const sx = n1.x + n2.x; const sy = n1.y + n2.y; const dot = 1 + n1.x * n2.x + n1.y * n2.y;
    const k = dot > 0.2 ? margin / dot : margin; // a very sharp corner is capped, not sent to infinity
    return { x: p.x + sx * k, y: p.y + sy * k };
  });
}

/**
 * One frame per block: the hull of its villas' corners, `margin` out. Villas with no block are not framed. The order is the blocks' natural order
 * («BLK 2» before «BLK 10»), which is also the order their names are placed in.
 */
export function blockFrames(villas: ReadonlyArray<{ block: string | null | undefined; points: readonly Pt[] }>, margin: number): BlockFrame[] {
  const byBlock = new Map<string, Pt[]>(); const counts = new Map<string, number>();
  for (const villa of villas) {
    if (!villa.block) continue;
    (byBlock.get(villa.block) ?? byBlock.set(villa.block, []).get(villa.block)!).push(...villa.points);
    counts.set(villa.block, (counts.get(villa.block) ?? 0) + 1);
  }
  return Array.from(byBlock.entries()).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([block, points]) => {
    const hull = convexHull(points);
    const frame = offsetHull(hull, margin);
    const bounds = boundsOfPoints(frame);
    return { block, hull, frame, bounds, centre: { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 }, villaCount: counts.get(block)! };
  });
}

export type NamePlacement = { block: string; x: number; y: number; fontSize: number; where: "inside" | "above" | "below"; rect: Rect };

/**
 * Where each block's name is written, in picture units. `fontSize` is the name's size in picture units; `charWidth` the advance of a character as a share of
 * it. A block whose villas show no numbers (`numbersShown(block)` false) has its name inside it, on a halo over the colours, when it fits there; otherwise
 * the name goes just above the frame, else just below. A name is left out when every place would cover another name or another block's frame: two names
 * never sit on each other and a name never covers another block's villas. Placed in the blocks' order.
 */
export function placeBlockNames(frames: readonly BlockFrame[], options: { fontSize: number; charWidth?: number; numbersShown: (block: string) => boolean; insideFontSize?: number }): NamePlacement[] {
  const charWidth = options.charWidth ?? 0.62;
  const placed: NamePlacement[] = [];
  const frameRects = frames.map(frame => ({ block: frame.block, frame: frame.frame, bounds: frame.bounds }));
  const sizeOf = (text: string, font: number) => ({ width: text.length * font * charWidth + font * 0.6, height: font * 1.3 });
  const free = (rect: Rect, own: string, allowOwn: boolean) => {
    if (placed.some(other => rectsOverlap(other.rect, rect))) return false;
    const poly = rectPolygon(rect);
    return frameRects.every(other => (other.block === own ? allowOwn || !polygonsIntersect(poly, other.frame) : !rectsOverlap(other.bounds, rect) || !polygonsIntersect(poly, other.frame)));
  };
  for (const frame of frames) {
    const text = frame.block;
    const tries: Array<{ where: NamePlacement["where"]; x: number; y: number; font: number }> = [];
    if (!options.numbersShown(frame.block)) {
      // inside: as large as the block's own box allows, up to insideFontSize, never smaller than the outside size
      const box = orientedBox(frame.hull);
      const font = Math.min(options.insideFontSize ?? options.fontSize * 1.4, (Math.min(box.width, box.height) * 0.8) / 1.3, (Math.max(box.width, box.height) * 0.85) / (text.length * charWidth + 0.6));
      if (font >= options.fontSize) tries.push({ where: "inside", x: box.cx, y: box.cy, font });
    }
    const { height } = sizeOf(text, options.fontSize);
    tries.push({ where: "above", x: frame.centre.x, y: frame.bounds.minY - height / 2 - options.fontSize * 0.15, font: options.fontSize });
    tries.push({ where: "below", x: frame.centre.x, y: frame.bounds.maxY + height / 2 + options.fontSize * 0.15, font: options.fontSize });
    for (const attempt of tries) {
      const size = sizeOf(text, attempt.font);
      const rect = { minX: attempt.x - size.width / 2, maxX: attempt.x + size.width / 2, minY: attempt.y - size.height / 2, maxY: attempt.y + size.height / 2 };
      if (free(rect, frame.block, attempt.where === "inside")) { placed.push({ block: frame.block, x: attempt.x, y: attempt.y, fontSize: attempt.font, where: attempt.where, rect }); break; }
    }
  }
  return placed;
}

// ── the export's page ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** iOS Safari refuses a canvas over 16,777,216 pixels and many phones run short of memory well before; the export stays under both. */
export const MAX_EXPORT_PIXELS = 16_000_000;
export const MAX_EXPORT_SIDE = 8192;
/** The export aims for the typical villa's shorter side at this many pixels: a 4-digit number and its percent at about 20 px. */
export const TARGET_VILLA_PX = 72;

export type ExportPage = {
  scale: number; // canvas pixels per picture unit
  width: number; height: number; // the canvas
  margin: number;
  header: Rect; plan: Rect; key: Rect; // bands on the canvas, top to bottom, never overlapping
  origin: Pt; // the picture point drawn at the plan band's top-left corner
  keyRows: Array<Array<{ index: number; x: number; width: number }>>;
  keyRowHeight: number;
};

/**
 * The canvas for a whole plan of `bounds` (picture units): a scale that gives the typical villa `TARGET_VILLA_PX` on its shorter side, lowered to stay under
 * MAX_EXPORT_PIXELS and MAX_EXPORT_SIDE, never above 1:1 of what the villa needs; the header band on top, the plan, then the key's entries flowed into rows
 * by their measured widths (`keyWidths`, in pixels at a 16 px font; the key is drawn at the page's base size).
 */
export function exportPage(input: { bounds: Rect; typicalVillaSide: number; headerLines: number; keyWidths: number[]; base?: number; maxPixels?: number; maxSide?: number; targetVillaPx?: number }): ExportPage {
  const maxPixels = input.maxPixels ?? MAX_EXPORT_PIXELS; const maxSide = input.maxSide ?? MAX_EXPORT_SIDE;
  const planW = Math.max(input.bounds.maxX - input.bounds.minX, 1e-9); const planH = Math.max(input.bounds.maxY - input.bounds.minY, 1e-9);
  // the bands depend on the canvas width, the canvas width on the scale: first a scale from the plan alone, then the bands, then the area check again
  const wanted = (input.targetVillaPx ?? TARGET_VILLA_PX) / Math.max(input.typicalVillaSide, 1e-9);
  const layout = (scale: number) => {
    const base = input.base ?? Math.max(14, Math.min(28, Math.round((planW * scale) / 120)));
    const margin = Math.round(base * 2);
    const headerH = Math.round(base * (1.9 + 1.5 * Math.max(0, input.headerLines - 1)) + base);
    const width = Math.ceil(planW * scale) + margin * 2;
    const keyRowHeight = Math.round(base * 1.9);
    const rows: Array<Array<{ index: number; x: number; width: number }>> = [];
    let row: Array<{ index: number; x: number; width: number }> = []; let used = 0; const room = width - margin * 2; const gap = base;
    input.keyWidths.forEach((w, index) => {
      const entry = Math.min(w * (base / 16), room);
      if (row.length && used + gap + entry > room) { rows.push(row); row = []; used = 0; }
      row.push({ index, x: used + (row.length ? gap : 0), width: entry }); used += (row.length > 1 ? gap : 0) + entry;
    });
    if (row.length) rows.push(row);
    const keyH = rows.length ? rows.length * keyRowHeight + base : 0;
    const planPx = Math.ceil(planH * scale);
    const height = margin + headerH + planPx + (keyH ? base + keyH : 0) + margin;
    return { base, margin, headerH, width, height, keyRowHeight, rows, keyH, planPx };
  };
  let scale = wanted;
  for (let i = 0; i < 24; i += 1) {
    const l = layout(scale);
    const over = Math.max(l.width * l.height / maxPixels, l.width / maxSide, l.height / maxSide);
    if (over <= 1) break;
    scale /= Math.max(1.01, Math.sqrt(over)); // the area goes with the square of the scale, a side with the scale: the loop settles in a few steps
  }
  const l = layout(scale);
  const header = { minX: l.margin, maxX: l.width - l.margin, minY: l.margin, maxY: l.margin + l.headerH };
  const plan = { minX: l.margin, maxX: l.margin + Math.ceil(planW * scale), minY: header.maxY, maxY: header.maxY + l.planPx };
  const key = { minX: l.margin, maxX: l.width - l.margin, minY: plan.maxY + (l.keyH ? l.base : 0), maxY: plan.maxY + (l.keyH ? l.base + l.keyH : 0) };
  return { scale, width: l.width, height: l.height, margin: l.margin, header, plan, key, origin: { x: input.bounds.minX, y: input.bounds.minY }, keyRows: l.rows, keyRowHeight: l.keyRowHeight };
}
