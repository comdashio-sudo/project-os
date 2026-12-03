// Q-83 (3): the drawing exported for print — PNG and PDF — as a finished page, not a screenshot of the view:
// - the whole plan, whatever the zoom on screen, with a header (what it is, when, coloured by what) and the key with its counts, each in a band of its own;
// - every villa's number (and its progress when it fits) written along the villa and sized to it, the block frames and their names, nothing over anything;
// - drawn straight on a canvas with the page's own fonts (an SVG drawn as a picture cannot use them, so Arabic fell back to whatever the system had): the PNG
//   at the largest single canvas a mid-range phone draws; the PDF four times larger, drawn in tiles, on a page of the plan's own proportions sized to print at
//   250 dpi (A3 to A0 on its long side).
import { formatNumber } from "@/components/ds/format";
import { villaDetail } from "./masterPlanLabels";
import { DETAIL_RANK, blockFrames, boundsOfPoints, exportPage, labelRun, orientedBox, placeBlockNames, rectCorners, type ExportPage, type Pt, type Rect } from "./drawingShape";

/** The PNG: one canvas, under what a mid-range phone draws. The PDF: drawn in tiles of at most TILE_PX a side, so it can be four times larger and print sharp. */
export const PNG_LIMITS = { maxPixels: 16_000_000, maxSide: 8192 };
export const PDF_LIMITS = { maxPixels: 64_000_000, maxSide: 16_384 };
export const TILE_PX = 4000;

/** The page's own inks: printed paper, not the screen's theme (a dark theme must not print white text on white paper). */
export const PAPER = {
  white: "#ffffff", // design-rules: allow hardcoded-colour — the paper of the exported page, drawn on a canvas
  ink: "#111827", // design-rules: allow hardcoded-colour — text on the exported paper, independent of the screen's theme
  softInk: "#374151", // design-rules: allow hardcoded-colour — the subtitle on the exported paper
  frame: "#1f2937", // design-rules: allow hardcoded-colour — block frames on the exported paper
  keyEdge: "#6b7280", // design-rules: allow hardcoded-colour — the key swatches' edge on the exported paper
  unlinked: "#b91c1c", // design-rules: allow hardcoded-colour — the dashed edge of «not linked» in the exported key
};

export type ExportVilla = { points: Pt[]; fill: string; fillOpacity?: number; stroke: string; dashed?: boolean; code: string | null; number: number | null; percent: number | null; ink: string; block: string | null };
export type ExportKeyEntry = { colour: string; label: string; count?: number; dashed?: boolean };
export type ExportSpec = { villas: ExportVilla[]; title: string; subtitle: string; key: ExportKeyEntry[]; dir: "rtl" | "ltr"; background?: { href: string; width: number; height: number } | null };
/** The width in pixels of `text` at `fontPx` (bold or not), in the page's font. */
export type Measure = (text: string, fontPx: number, bold?: boolean) => number;

export type VillaLabel = { cx: number; cy: number; angleDeg: number; fontPx: number; lines: string[]; ink: string };
export type ExportLayout = {
  page: ExportPage;
  toCanvas: (p: Pt) => Pt;
  villas: Array<{ villa: ExportVilla; points: Pt[]; label: VillaLabel | null }>;
  frames: Array<{ block: string; points: Pt[] }>;
  names: Array<{ block: string; x: number; y: number; fontPx: number; rect: Rect }>;
  key: Array<{ entry: ExportKeyEntry; text: string; swatch: Rect; textX: number; textY: number; fontPx: number }>;
  header: { title: { x: number; y: number; fontPx: number }; subtitle: { x: number; y: number; fontPx: number }; align: "left" | "right" };
  base: number;
};

const median = (values: number[]) => { const sorted = values.filter(v => v > 0).sort((a, b) => a - b); return sorted.length ? sorted[Math.floor(sorted.length / 2)]! : 1; };
const keyText = (entry: ExportKeyEntry) => (entry.count === undefined ? entry.label : `${entry.label} (${formatNumber(entry.count)})`);

/** Where everything goes on the page. Pure: the browser part only measures text and paints what this returns. */
export function layoutExport(spec: ExportSpec, measure: Measure, limits: { maxPixels: number; maxSide: number } = PNG_LIMITS): ExportLayout {
  const boxes = spec.villas.map(villa => orientedBox(villa.points));
  const typical = median(boxes.filter((_, i) => spec.villas[i]!.code).map(box => Math.min(box.width, box.height)));
  // the block frames and their names in picture units, fixed to the typical villa (not to the scale), so the plan's bounds can hold them before the scale is known
  const frames = blockFrames(spec.villas.map(villa => ({ block: villa.block, points: villa.points })), typical * 0.22);
  const nameSize = typical * 0.42;
  const names = placeBlockNames(frames, { fontSize: nameSize, numbersShown: () => true });
  const all = [...spec.villas.flatMap(villa => villa.points), ...frames.flatMap(frame => frame.frame), ...names.flatMap(name => [{ x: name.rect.minX, y: name.rect.minY }, { x: name.rect.maxX, y: name.rect.maxY }])];
  const bounds = boundsOfPoints(all.length ? all : [{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  const keyWidths = spec.key.map(entry => 26 + 8 + measure(keyText(entry), 16));
  const page = exportPage({ bounds, typicalVillaSide: typical, headerLines: 2, keyWidths, ...limits });
  const base = Math.round(page.keyRowHeight / 1.9);
  const toCanvas = (p: Pt): Pt => ({ x: page.plan.minX + (p.x - page.origin.x) * page.scale, y: page.plan.minY + (p.y - page.origin.y) * page.scale });

  const villas = spec.villas.map((villa, index) => {
    const box = boxes[index]!;
    const points = villa.points.map(toCanvas);
    if (!villa.code) return { villa, points, label: null };
    // villaDetail sizes for the screen (9–16 px); a villa larger on the page than ~40 px is sized as if it were 40 px, then scaled up, so its text grows with it
    const run = labelRun(box, (width, height) => {
      const w = width * page.scale; const h = height * page.scale; const k = Math.max(1, Math.min(w, h) / 40);
      const detail = villaDetail({ widthPx: w / k, heightPx: h / k, code: villa.code!, number: villa.number, percent: villa.percent });
      return { ...detail, fontPx: detail.fontPx * k };
    }, level => DETAIL_RANK[level] ?? 0);
    if (run.detail.level === "colour") return { villa, points, label: null };
    const centre = toCanvas({ x: box.cx, y: box.cy });
    return { villa, points, label: { cx: centre.x, cy: centre.y, angleDeg: run.angleDeg, fontPx: run.detail.fontPx, lines: run.detail.lines, ink: villa.ink } };
  });

  const key = (() => {
    const out: ExportLayout["key"] = [];
    page.keyRows.forEach((row, r) => row.forEach(cell => {
      const entry = spec.key[cell.index]!;
      const y = page.key.minY + r * page.keyRowHeight;
      const left = spec.dir === "rtl" ? page.key.maxX - cell.x - cell.width : page.key.minX + cell.x;
      const swatchW = base * 1.6; const swatchH = base * 1.1;
      const swatchX = spec.dir === "rtl" ? left + cell.width - swatchW : left;
      out.push({ entry, text: keyText(entry), swatch: { minX: swatchX, maxX: swatchX + swatchW, minY: y + (page.keyRowHeight - swatchH) / 2, maxY: y + (page.keyRowHeight + swatchH) / 2 }, textX: spec.dir === "rtl" ? swatchX - base * 0.5 : swatchX + swatchW + base * 0.5, textY: y + page.keyRowHeight / 2, fontPx: base });
    }));
    return out;
  })();

  const align = spec.dir === "rtl" ? "right" : "left";
  const hx = align === "right" ? page.header.maxX : page.header.minX;
  return {
    page, toCanvas, villas,
    frames: frames.map(frame => ({ block: frame.block, points: frame.frame.map(toCanvas) })),
    names: names.map(name => { const c = toCanvas({ x: name.x, y: name.y }); return { block: name.block, x: c.x, y: c.y, fontPx: name.fontSize * page.scale, rect: { minX: page.plan.minX + (name.rect.minX - page.origin.x) * page.scale, maxX: page.plan.minX + (name.rect.maxX - page.origin.x) * page.scale, minY: page.plan.minY + (name.rect.minY - page.origin.y) * page.scale, maxY: page.plan.minY + (name.rect.maxY - page.origin.y) * page.scale } }; }),
    key,
    header: { title: { x: hx, y: page.header.minY + base * 1.1, fontPx: Math.round(base * 1.45) }, subtitle: { x: hx, y: page.header.minY + base * 2.75, fontPx: base }, align },
    base,
  };
}

/** The drawing calls this file makes on a 2D context: enough for the real canvas and for a recording stand-in in the tests. */
export type PaintContext = Pick<CanvasRenderingContext2D, "fillStyle" | "strokeStyle" | "lineWidth" | "font" | "textAlign" | "textBaseline" | "globalAlpha" | "lineJoin"
  | "beginPath" | "moveTo" | "lineTo" | "closePath" | "fill" | "stroke" | "fillRect" | "strokeRect" | "fillText" | "strokeText" | "save" | "restore" | "translate" | "rotate" | "setLineDash"> & { direction?: CanvasDirection; drawImage?: CanvasRenderingContext2D["drawImage"] };

/** Paints a laid-out page. `fontFamily` is the page's CSS font list. `image` is the plan's picture when it may be drawn (a local file only). */
export function paintExport(ctx: PaintContext, layout: ExportLayout, spec: ExportSpec, fontFamily: string, image?: CanvasImageSource | null): void {
  const { page } = layout;
  ctx.fillStyle = PAPER.white; ctx.fillRect(0, 0, page.width, page.height);
  if (image && spec.background && ctx.drawImage) {
    const tl = layout.toCanvas({ x: 0, y: 0 }); const br = layout.toCanvas({ x: spec.background.width, y: spec.background.height });
    ctx.save(); ctx.beginPath(); ctx.moveTo(page.plan.minX, page.plan.minY); ctx.lineTo(page.plan.maxX, page.plan.minY); ctx.lineTo(page.plan.maxX, page.plan.maxY); ctx.lineTo(page.plan.minX, page.plan.maxY); ctx.closePath();
    (ctx as CanvasRenderingContext2D).clip?.();
    ctx.drawImage(image, tl.x, tl.y, br.x - tl.x, br.y - tl.y); ctx.restore();
  }
  const path = (points: Pt[]) => { ctx.beginPath(); points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); };
  const hairline = Math.max(1, page.scale * 0.04);
  ctx.lineJoin = "round";
  // villas
  for (const { villa, points } of layout.villas) {
    path(points);
    if (villa.fill !== "none") { ctx.globalAlpha = villa.fillOpacity ?? 1; ctx.fillStyle = villa.fill; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.setLineDash(villa.dashed ? [hairline * 4, hairline * 2.5] : []); ctx.strokeStyle = villa.stroke; ctx.lineWidth = villa.dashed ? hairline * 1.5 : hairline; ctx.stroke();
  }
  ctx.setLineDash([]);
  // block frames
  ctx.strokeStyle = PAPER.frame; ctx.lineWidth = Math.max(1.5, hairline * 2.2);
  for (const frame of layout.frames) { path(frame.points); ctx.stroke(); }
  // villa numbers, along each villa
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const { label } of layout.villas) {
    if (!label) continue;
    ctx.save(); ctx.translate(label.cx, label.cy); if (label.angleDeg) ctx.rotate((label.angleDeg * Math.PI) / 180);
    ctx.fillStyle = label.ink;
    label.lines.forEach((line, row) => {
      ctx.font = `${row === 0 ? 700 : 400} ${label.fontPx}px ${fontFamily}`;
      ctx.fillText(line, 0, (row - (label.lines.length - 1) / 2) * label.fontPx * 1.2);
    });
    ctx.restore();
  }
  // block names on a white halo
  for (const name of layout.names) {
    ctx.font = `700 ${name.fontPx}px ${fontFamily}`;
    ctx.strokeStyle = PAPER.white; ctx.lineWidth = name.fontPx * 0.28; ctx.strokeText(name.block, name.x, name.y);
    ctx.fillStyle = PAPER.ink; ctx.fillText(name.block, name.x, name.y);
  }
  // header
  if (spec.dir) ctx.direction = spec.dir;
  ctx.textAlign = layout.header.align; ctx.textBaseline = "middle";
  ctx.fillStyle = PAPER.ink; ctx.font = `700 ${layout.header.title.fontPx}px ${fontFamily}`; ctx.fillText(spec.title, layout.header.title.x, layout.header.title.y);
  ctx.fillStyle = PAPER.softInk; ctx.font = `400 ${layout.header.subtitle.fontPx}px ${fontFamily}`; ctx.fillText(spec.subtitle, layout.header.subtitle.x, layout.header.subtitle.y);
  // key
  for (const item of layout.key) {
    const { swatch } = item;
    if (item.entry.colour !== "none") { ctx.fillStyle = item.entry.colour; ctx.fillRect(swatch.minX, swatch.minY, swatch.maxX - swatch.minX, swatch.maxY - swatch.minY); }
    ctx.setLineDash(item.entry.dashed ? [4, 2.5] : []); ctx.strokeStyle = item.entry.dashed ? PAPER.unlinked : PAPER.keyEdge; ctx.lineWidth = 1.2;
    ctx.strokeRect(swatch.minX, swatch.minY, swatch.maxX - swatch.minX, swatch.maxY - swatch.minY); ctx.setLineDash([]);
    ctx.fillStyle = PAPER.ink; ctx.font = `400 ${item.fontPx}px ${fontFamily}`; ctx.textAlign = spec.dir === "rtl" ? "right" : "left"; ctx.fillText(item.text, item.textX, item.textY);
  }
}

/**
 * A CSS colour (a var(), a keyword, oklch…) as the browser computes it, so a canvas paints what the screen shows. Each distinct value is computed once, on
 * one hidden probe: asking the page's style for each of 1,230 villas forced a style pass over the whole page every time and froze it for over 30 s.
 */
export function colourResolver(): { resolve: (value: string) => string; dispose: () => void } {
  const cache = new Map<string, string>();
  let probe: HTMLSpanElement | null = null;
  const resolve = (value: string) => {
    if (!value || value === "none" || typeof document === "undefined" || !/var\(|currentcolor/i.test(value)) return value;
    const known = cache.get(value);
    if (known !== undefined) return known;
    if (!probe) { probe = document.createElement("span"); probe.style.display = "none"; document.body.appendChild(probe); }
    probe.style.color = value;
    const out = getComputedStyle(probe).color || value;
    cache.set(value, out);
    return out;
  };
  return { resolve, dispose: () => { probe?.remove(); probe = null; } };
}

/** What painting needs from the browser: the page's fonts loaded, a text measure in them, the colours resolved, the plan's picture when it may be drawn. */
async function prepare(spec: ExportSpec): Promise<{ fontFamily: string; measure: Measure; resolved: ExportSpec; image: HTMLImageElement | null }> {
  await (document as Document & { fonts?: FontFaceSet }).fonts?.ready;
  const fontFamily = getComputedStyle(document.documentElement).getPropertyValue("--font-arabic").trim() || "sans-serif";
  const measureCanvas = document.createElement("canvas").getContext("2d")!;
  const measure: Measure = (text, fontPx, bold) => { measureCanvas.font = `${bold ? 700 : 400} ${fontPx}px ${fontFamily}`; return measureCanvas.measureText(text).width; };
  const colours = colourResolver(); const resolve = colours.resolve;
  const resolvedSpec = (): ExportSpec => ({ ...spec, villas: spec.villas.map(villa => ({ ...villa, fill: resolve(villa.fill), stroke: resolve(villa.stroke), ink: resolve(villa.ink) })), key: spec.key.map(entry => ({ ...entry, colour: resolve(entry.colour) })) });
  const resolved = resolvedSpec();
  colours.dispose();
  let image: HTMLImageElement | null = null;
  if (spec.background && /^(blob:|data:)/.test(spec.background.href)) {
    const picture = new Image();
    if (await new Promise<boolean>(resolve => { picture.onload = () => resolve(true); picture.onerror = () => resolve(false); picture.src = spec.background!.href; })) image = picture;
  }
  return { fontFamily, measure, resolved, image };
}

function download(blob: Blob, fileName: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob); link.download = fileName; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/**
 * The PDF page for a picture of `width` × `height` pixels: the picture's own proportions (nothing cut, no band left empty), sized so it prints at `dpi`,
 * from A3's long side (420 mm) to A0's (1,189 mm).
 */
export function pdfPageFor(width: number, height: number, dpi = 250): { orientation: "landscape" | "portrait"; widthMm: number; heightMm: number } {
  const landscape = width >= height;
  const long = Math.round(Math.min(1189, Math.max(420, (Math.max(width, height) / dpi) * 25.4)));
  const short = Math.round((long * Math.min(width, height)) / Math.max(width, height) * 10) / 10;
  return { orientation: landscape ? "landscape" : "portrait", widthMm: landscape ? long : short, heightMm: landscape ? short : long };
}

/** The tiles a page of `width` × `height` is drawn in, each at most TILE_PX a side. */
export function tilesOf(width: number, height: number, tile = TILE_PX): Array<{ x: number; y: number; width: number; height: number }> {
  const out: Array<{ x: number; y: number; width: number; height: number }> = [];
  for (let y = 0; y < height; y += tile) for (let x = 0; x < width; x += tile) out.push({ x, y, width: Math.min(tile, width - x), height: Math.min(tile, height - y) });
  return out;
}

/** Exports the page as a PNG or a PDF file. Returns the page's size and how many villas carry their number, for the screen's confirmation. */
export async function exportDrawingFile(format: "png" | "pdf", spec: ExportSpec, fileName: string): Promise<{ width: number; height: number; labelled: number; names: number }> {
  const { fontFamily, measure, resolved, image } = await prepare(spec);
  const layout = layoutExport(resolved, measure, format === "pdf" ? PDF_LIMITS : PNG_LIMITS);
  const facts = { width: layout.page.width, height: layout.page.height, labelled: layout.villas.filter(entry => entry.label).length, names: layout.names.length };
  if (format === "png") {
    const canvas = document.createElement("canvas"); canvas.width = layout.page.width; canvas.height = layout.page.height;
    paintExport(canvas.getContext("2d")!, layout, resolved, fontFamily, image);
    const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("png"))), "image/png"));
    canvas.width = 0; canvas.height = 0;
    download(png, fileName);
    return facts;
  }
  const { jsPDF } = await import("jspdf");
  const pageSize = pdfPageFor(layout.page.width, layout.page.height);
  const mmPerPx = pageSize.widthMm / layout.page.width;
  const pdf = new jsPDF({ orientation: pageSize.orientation, unit: "mm", format: [pageSize.widthMm, pageSize.heightMm], compress: true });
  pdf.setProperties({ title: spec.title, subject: spec.subtitle });
  // one tile at a time on one canvas, so a phone holds at most TILE_PX² pixels while the page is four times that
  const canvas = document.createElement("canvas");
  for (const tile of tilesOf(layout.page.width, layout.page.height)) {
    canvas.width = tile.width; canvas.height = tile.height;
    const ctx = canvas.getContext("2d")!;
    ctx.save(); ctx.translate(-tile.x, -tile.y); paintExport(ctx, layout, resolved, fontFamily, image); ctx.restore();
    pdf.addImage(canvas, "PNG", tile.x * mmPerPx, tile.y * mmPerPx, tile.width * mmPerPx, tile.height * mmPerPx, undefined, "FAST");
  }
  canvas.width = 0; canvas.height = 0;
  download(pdf.output("blob"), fileName);
  return facts;
}

export const rotatedLabelCorners = (label: VillaLabel, width: number) => rectCorners(label.cx, label.cy, width, label.lines.length * label.fontPx * 1.2, label.angleDeg);
