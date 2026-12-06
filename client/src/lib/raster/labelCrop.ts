// The label of ONE shape, cut out for the reader (owner's order 06-12 13:23: the Asala master plan, a scanned PDF of 390 small villas, read 25 numbers).
// Three things made the old crop unreadable there, and each is answered here:
//   1. the crop was the shape's upright box, so on a turned villa the neighbours' boundary lines came in with the number — only pixels INSIDE the shape's own
//      (slightly shrunk) outline are looked at; everything else is page;
//   2. boundary strokes and specks inside the outline stretched the «ink» far beyond the digits — the ink is split into connected pieces, pieces that are
//      line-like, too small, or touch the outline are dropped, and the digits are the row of similar-height pieces with the most ink;
//   3. the number was a few pixels tall — the digits are cut from the DETAIL image (the same page at a higher resolution, `scale` times the shapes'
//      image) and enlarged so they are GLYPH_HEIGHT pixels tall, dark on a clean white ground, which is what Tesseract reads best.
// Pure: no canvas, no wasm.
import type { GrayImage, RasterShape } from "./rasterCore";

export const GLYPH_HEIGHT = 44;
/** The outline is pulled this share toward the shape's middle before reading, so the boundary line itself is outside. */
const OUTLINE_SHRINK = 0.06;
/** Ink is at least this much darker than the shape's fill (its median grey). */
const INK_MARGIN = 45;
const MIN_GLYPH_PIXELS = 5;

type Piece = { minX: number; minY: number; maxX: number; maxY: number; area: number; touches: boolean; pixels: number[] };

export function cropLabel(image: GrayImage, shape: RasterShape, scale = 1): GrayImage | null {
  const corners = shape.points.map(point => ({ x: point.x * scale, y: point.y * scale }));
  const cx = corners.reduce((sum, point) => sum + point.x, 0) / corners.length;
  const cy = corners.reduce((sum, point) => sum + point.y, 0) / corners.length;
  const outline = corners.map(point => ({ x: cx + (point.x - cx) * (1 - OUTLINE_SHRINK), y: cy + (point.y - cy) * (1 - OUTLINE_SHRINK) }));
  const x0 = Math.max(0, Math.floor(Math.min(...outline.map(point => point.x))));
  const x1 = Math.min(image.width - 1, Math.ceil(Math.max(...outline.map(point => point.x))));
  const y0 = Math.max(0, Math.floor(Math.min(...outline.map(point => point.y))));
  const y1 = Math.min(image.height - 1, Math.ceil(Math.max(...outline.map(point => point.y))));
  const width = x1 - x0 + 1, height = y1 - y0 + 1;
  if (width < 6 || height < 6) return null;

  // which pixels of the box are inside the outline (even-odd rule, so any polygon works, not only a turned rectangle)
  const inside = new Uint8Array(width * height);
  const histogram = new Array<number>(256).fill(0);
  let count = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!pointInPolygon(x0 + x + 0.5, y0 + y + 0.5, outline)) continue;
      inside[y * width + x] = 1;
      histogram[image.data[(y0 + y) * image.width + x0 + x]]++;
      count++;
    }
  }
  if (count < 30) return null;
  // the fill is the median grey; the ink is clearly darker than it
  let light = 255;
  for (let level = 0, seen = 0; level < 256; level++) { seen += histogram[level]; if (seen >= count / 2) { light = level; break; } }
  let darkSum = 0, darkCount = 0;
  for (let level = 0; level < light - INK_MARGIN; level++) { darkSum += level * histogram[level]; darkCount += histogram[level]; }
  if (darkCount < MIN_GLYPH_PIXELS) return null;
  const dark = darkSum / darkCount;
  const cut = (dark + light) / 2;

  // connected pieces of ink (8-connected: a digit's thin diagonal stays one piece)
  const ink = new Uint8Array(width * height);
  for (let i = 0; i < ink.length; i++) if (inside[i] && image.data[(y0 + Math.floor(i / width)) * image.width + x0 + (i % width)] < cut) ink[i] = 1;
  const pieces: Piece[] = [];
  const seen = new Uint8Array(width * height);
  const stack: number[] = [];
  for (let start = 0; start < ink.length; start++) {
    if (!ink[start] || seen[start]) continue;
    const piece: Piece = { minX: width, minY: height, maxX: -1, maxY: -1, area: 0, touches: false, pixels: [] };
    stack.push(start); seen[start] = 1;
    while (stack.length) {
      const index = stack.pop()!;
      const x = index % width, y = (index - x) / width;
      piece.pixels.push(index); piece.area++;
      if (x < piece.minX) piece.minX = x; if (x > piece.maxX) piece.maxX = x; if (y < piece.minY) piece.minY = y; if (y > piece.maxY) piece.maxY = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || !inside[ny * width + nx]) { piece.touches = true; continue; }
        const next = ny * width + nx;
        if (ink[next] && !seen[next]) { seen[next] = 1; stack.push(next); }
      }
    }
    pieces.push(piece);
  }
  const glyphs = pieces.filter(piece => {
    const w = piece.maxX - piece.minX + 1, h = piece.maxY - piece.minY + 1;
    if (h < MIN_GLYPH_PIXELS || piece.area < MIN_GLYPH_PIXELS) return false;
    if (h > height * 0.7 || w > h * 1.4) return false; // a boundary stroke or a hatch, not a digit
    return piece.area >= w * h * 0.12; // a thin diagonal line fills almost none of its box
  });
  // the label is the row of similar-height pieces that holds the most ink. A row starts from a piece clear of the outline (a boundary stroke always touches
  // it); a digit of a wide number that reaches the outline still joins the row of its neighbours.
  let best: Piece[] = [];
  let bestArea = 0;
  for (const seed of glyphs) {
    if (seed.touches) continue;
    const seedHeight = seed.maxY - seed.minY + 1;
    const row = glyphs.filter(piece => {
      const h = piece.maxY - piece.minY + 1;
      const overlap = Math.min(piece.maxY, seed.maxY) - Math.max(piece.minY, seed.minY) + 1;
      return h >= seedHeight * 0.6 && h <= seedHeight * 1.6 && overlap >= Math.min(h, seedHeight) * 0.6;
    }).sort((a, b) => a.minX - b.minX);
    // neighbours in the row stand close together: a far piece is not part of this number
    const at = row.indexOf(seed);
    let from = at, to = at;
    while (from > 0 && row[from].minX - row[from - 1].maxX <= seedHeight) from--;
    while (to < row.length - 1 && row[to + 1].minX - row[to].maxX <= seedHeight) to++;
    const group = row.slice(from, to + 1);
    const area = group.reduce((sum, piece) => sum + piece.area, 0);
    if (area > bestArea) { best = group; bestArea = area; }
  }
  if (!best.length) return null;
  // the small marks of a code (the dash of B1-U-0001, a dot, a slash) are too short to be «similar height», but they stand in the row between its pieces
  {
    const top = Math.min(...best.map(piece => piece.minY)), bottom = Math.max(...best.map(piece => piece.maxY));
    const left = Math.min(...best.map(piece => piece.minX)), right = Math.max(...best.map(piece => piece.maxX));
    const rowHeight = bottom - top + 1;
    for (const piece of pieces) {
      if (best.includes(piece) || piece.touches || piece.area < 3) continue;
      if (piece.minY >= top - 1 && piece.maxY <= bottom + rowHeight * 0.25 && piece.minX > left && piece.maxX < right) best.push(piece);
    }
  }
  const keep = new Uint8Array(width * height);
  let gx0 = width, gx1 = -1, gy0 = height, gy1 = -1;
  for (const piece of best) {
    for (const index of piece.pixels) keep[index] = 1;
    if (piece.minX < gx0) gx0 = piece.minX; if (piece.maxX > gx1) gx1 = piece.maxX; if (piece.minY < gy0) gy0 = piece.minY; if (piece.maxY > gy1) gy1 = piece.maxY;
  }
  // the digits and the one-pixel soft edge around them (their anti-aliasing) are drawn; every other pixel is white page
  const soft = new Uint8Array(width * height);
  for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) {
    if (!keep[y * width + x]) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && inside[ny * width + nx] && (keep[ny * width + nx] || !ink[ny * width + nx])) soft[ny * width + nx] = 1;
    }
  }
  const glyphHeight = gy1 - gy0 + 1, glyphWidth = gx1 - gx0 + 1;
  const zoom = GLYPH_HEIGHT / glyphHeight;
  const pad = Math.round(GLYPH_HEIGHT / 2);
  const outWidth = Math.round(glyphWidth * zoom) + 2 * pad, outHeight = GLYPH_HEIGHT + 2 * pad;
  const data = new Uint8Array(outWidth * outHeight).fill(255);
  const grey = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height || !soft[y * width + x] ? light : image.data[(y0 + y) * image.width + x0 + x]);
  for (let oy = 0; oy < outHeight; oy++) {
    const sy = gy0 + (oy - pad + 0.5) / zoom - 0.5;
    const iy = Math.floor(sy), fy = sy - iy;
    for (let ox = 0; ox < outWidth; ox++) {
      const sx = gx0 + (ox - pad + 0.5) / zoom - 0.5;
      const ix = Math.floor(sx), fx = sx - ix;
      const value = (grey(ix, iy) * (1 - fx) + grey(ix + 1, iy) * fx) * (1 - fy) + (grey(ix, iy + 1) * (1 - fx) + grey(ix + 1, iy + 1) * fx) * fy;
      data[oy * outWidth + ox] = Math.max(0, Math.min(255, Math.round(((value - dark) / (light - dark)) * 255)));
    }
  }
  return { width: outWidth, height: outHeight, data };
}

function pointInPolygon(x: number, y: number, polygon: Array<{ x: number; y: number }>): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
