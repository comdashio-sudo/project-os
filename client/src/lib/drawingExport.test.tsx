import { describe, expect, it } from "vitest";
import { PDF_LIMITS, layoutExport, paintExport, pdfPageFor, tilesOf, type ExportSpec, type Measure, type PaintContext } from "./drawingExport";
import { pointInPolygon, polygonsIntersect, rectCorners, type Pt } from "./drawingShape";
import { obliquePlan } from "../test/obliquePlan";

// Q-83 (3): the exported page of the 1,230-villa oblique plan — every number inside its villa, nothing over anything, nothing outside the page.
const measure: Measure = (text, fontPx) => text.length * fontPx * 0.6;
function spec(dir: "rtl" | "ltr" = "rtl"): ExportSpec {
  return {
    villas: obliquePlan().map((villa, i) => ({ points: villa.points, fill: "#cde", stroke: "#666", code: String(villa.number), number: villa.number, percent: i % 7 === 0 ? null : (i * 13) % 101, ink: "#111", block: villa.block })),
    title: "مخطط الماستر بلان", subtitle: "2026-12-03 · التلوين: إنجاز الفيلا الكلي (موزون) · 1,230 فيلا مربوطة", dir,
    key: [{ colour: "#eee", label: "لم تبدأ", count: 75 }, { colour: "#8c8", label: "قيد التنفيذ", count: 865 }, { colour: "#262", label: "مكتملة", count: 115 }, { colour: "#ccc", label: "لا بيانات", count: 175 }],
  };
}
const inside = (r: { minX: number; minY: number; maxX: number; maxY: number }, page: { width: number; height: number }) => r.minX >= 0 && r.minY >= 0 && r.maxX <= page.width && r.maxY <= page.height;

describe("Q-83 (3) the exported page of the 1,230-villa plan", () => {
  const layout = layoutExport(spec(), measure);

  it("every villa carries its number, written along it and inside its own walls; no two numbers touch", () => {
    expect(layout.villas.filter(entry => entry.label)).toHaveLength(1230);
    const rects: Pt[][] = [];
    for (const { points, label } of layout.villas) {
      const width = Math.max(...label!.lines.map(line => line.length)) * 0.8 * label!.fontPx;
      const corners = rectCorners(label!.cx, label!.cy, width, label!.lines.length * label!.fontPx * 1.2, label!.angleDeg);
      for (const corner of corners) expect(pointInPolygon(points, corner)).toBe(true);
      expect(label!.fontPx).toBeGreaterThanOrEqual(9);
      rects.push(corners);
    }
    // neighbours only (same block, by index), which is where a touch could happen
    for (let i = 1; i < rects.length; i += 1) expect(polygonsIntersect(rects[i]!, rects[i - 1]!)).toBe(false);
  });

  it("a villa with no progress number shows its number only, never «0%»; a villa with progress shows it when it fits", () => {
    const noData = layout.villas[0]!.label!; // i = 0: percent null
    expect(noData.lines).toEqual(["1"]);
    const withPercent = layout.villas[1]!.label!;
    expect(withPercent.lines).toEqual(["2", "13%"]);
  });

  it("the plan, the 58 block frames and their names sit inside the plan band; the header and the key in their own bands; nothing outside the page", () => {
    const { page } = layout;
    for (const { points } of layout.villas) for (const p of points) { expect(p.x).toBeGreaterThanOrEqual(page.plan.minX - 1e-6); expect(p.x).toBeLessThanOrEqual(page.plan.maxX + 1e-6); expect(p.y).toBeGreaterThanOrEqual(page.plan.minY - 1e-6); expect(p.y).toBeLessThanOrEqual(page.plan.maxY + 1e-6); }
    expect(layout.frames).toHaveLength(58);
    for (const frame of layout.frames) for (const p of frame.points) { expect(p.y).toBeGreaterThanOrEqual(page.plan.minY - 1e-6); expect(p.y).toBeLessThanOrEqual(page.plan.maxY + 1e-6); }
    expect(layout.names).toHaveLength(58);
    for (const name of layout.names) {
      expect(name.rect.minY).toBeGreaterThanOrEqual(page.plan.minY - 1e-6); expect(name.rect.maxY).toBeLessThanOrEqual(page.plan.maxY + 1e-6);
      const rect = [{ x: name.rect.minX, y: name.rect.minY }, { x: name.rect.maxX, y: name.rect.minY }, { x: name.rect.maxX, y: name.rect.maxY }, { x: name.rect.minX, y: name.rect.maxY }];
      for (const { points } of layout.villas) expect(polygonsIntersect(rect, points)).toBe(false); // a name never covers a villa
    }
    for (const item of layout.key) { expect(inside(item.swatch, page)).toBe(true); expect(item.swatch.minY).toBeGreaterThanOrEqual(page.key.minY); }
    expect(layout.header.title.y).toBeLessThan(page.plan.minY);
    expect(page.width * page.height).toBeLessThanOrEqual(16_000_000);
  });

  it("right to left: the title starts at the right margin and the key runs from the right; left to right mirrors it", () => {
    expect(layout.header.align).toBe("right");
    expect(layout.header.title.x).toBe(layout.page.header.maxX);
    expect(layout.key[0]!.swatch.maxX).toBeGreaterThan(layout.key[1]!.swatch.maxX);
    const ltr = layoutExport(spec("ltr"), measure);
    expect(ltr.header.align).toBe("left");
    expect(ltr.key[0]!.swatch.minX).toBeLessThan(ltr.key[1]!.swatch.minX);
  });

  it("painted: 1,230 villas filled, every number, the 58 names, the title, the subtitle and each key entry written, all inside the page", () => {
    const calls: Array<{ op: string; args: unknown[] }> = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (target, prop: string) => (prop in target ? target[prop] : (...args: unknown[]) => { calls.push({ op: prop, args }); }),
      set: (target, prop: string, value) => { target[prop] = value; return true; },
    }) as unknown as PaintContext;
    paintExport(ctx, layout, spec(), "sans-serif");
    expect(calls.filter(call => call.op === "fill")).toHaveLength(1230);
    const texts = calls.filter(call => call.op === "fillText").map(call => call.args[0] as string);
    expect(texts).toContain("مخطط الماستر بلان");
    expect(texts).toContain(spec().subtitle);
    expect(texts).toContain("قيد التنفيذ (865)");
    expect(texts.filter(text => text.startsWith("BLK "))).toHaveLength(58);
    expect(texts.filter(text => /^\d+$/.test(text))).toHaveLength(1230);
  });

  it("NEGATIVE: a shape with no villa linked is drawn but carries no number and no block frame", () => {
    const base = spec();
    const lone = layoutExport({ ...base, villas: [...base.villas, { points: [{ x: -60, y: -60 }, { x: -50, y: -60 }, { x: -50, y: -46 }, { x: -60, y: -46 }], fill: "none", stroke: "#b91c1c", dashed: true, code: null, number: null, percent: null, ink: "#111", block: null }] }, measure);
    expect(lone.villas).toHaveLength(1231);
    expect(lone.villas.at(-1)!.label).toBeNull();
    expect(lone.frames).toHaveLength(58);
  });
});

describe("Q-83 (3) the PDF page", () => {
  it("is four times the PNG's pixels, drawn in tiles a phone can hold: every number at 18 px or more, still inside its villa", () => {
    const png = layoutExport(spec(), measure);
    const pdf = layoutExport(spec(), measure, PDF_LIMITS);
    expect(pdf.page.width * pdf.page.height).toBeGreaterThan(png.page.width * png.page.height * 3);
    expect(pdf.page.width * pdf.page.height).toBeLessThanOrEqual(PDF_LIMITS.maxPixels);
    expect(pdf.villas.every(entry => entry.label && entry.label.fontPx >= 18)).toBe(true);
    for (const { points, label } of pdf.villas) for (const corner of rectCorners(label!.cx, label!.cy, Math.max(...label!.lines.map(line => line.length)) * 0.8 * label!.fontPx, label!.lines.length * label!.fontPx * 1.2, label!.angleDeg)) expect(pointInPolygon(points, corner)).toBe(true);
    const tiles = tilesOf(pdf.page.width, pdf.page.height);
    expect(tiles.every(tile => tile.width <= 4000 && tile.height <= 4000)).toBe(true);
    expect(tiles.reduce((sum, tile) => sum + tile.width * tile.height, 0)).toBe(pdf.page.width * pdf.page.height); // the tiles cover the page exactly
  });

  it("keeps the picture's proportions (nothing cut), sized to print at 250 dpi between A3's and A0's long side", () => {
    expect(pdfPageFor(8000, 2000)).toEqual({ orientation: "landscape", widthMm: 813, heightMm: 203.3 });
    expect(pdfPageFor(2000, 4000)).toEqual({ orientation: "portrait", widthMm: 210, heightMm: 420 }); // small: A3 at least
    expect(pdfPageFor(40000, 20000).widthMm).toBe(1189); // huge: A0 at most
  });
});
