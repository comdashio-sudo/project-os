import { describe, expect, it } from "vitest";
import { villaDetail } from "./masterPlanLabels";
import { obliquePlan } from "../test/obliquePlan";
import { MAX_EXPORT_PIXELS, MAX_EXPORT_SIDE, blockFrames, boundsOfPoints, convexHull, exportPage, orientedBox, placeBlockNames, pointInPolygon, polygonsIntersect, rectCorners, rectsOverlap, type Pt } from "./drawingShape";

const turned = (w: number, h: number, deg: number, cx = 0, cy = 0) => rectCorners(cx, cy, w, h, deg);

describe("Q-83 (3) a villa's oriented box", () => {
  it("a villa turned 38° is 10 × 14 along its own sides, not the 16.5 × 17.2 square around it; the angle stays within ±45° so the text never reads upside down", () => {
    const box = orientedBox(turned(10, 14, 38, 50, 60));
    expect(box.width).toBeCloseTo(10, 6); expect(box.height).toBeCloseTo(14, 6); expect(box.angleDeg).toBeCloseTo(38, 6);
    expect(box.cx).toBeCloseTo(50, 6); expect(box.cy).toBeCloseTo(60, 6);
    const xs = turned(10, 14, 38).map(p => p.x); const ys = turned(10, 14, 38).map(p => p.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(16); expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(17); // what the old measure used
    const steep = orientedBox(turned(10, 14, 120)); // 120° is −60°… brought to 30° with the sides swapped
    expect(steep.angleDeg).toBeCloseTo(30, 6); expect(steep.width).toBeCloseTo(14, 6); expect(steep.height).toBeCloseTo(10, 6);
    expect(orientedBox(turned(10, 14, 0)).angleDeg).toBe(0);
    expect(orientedBox(turned(10, 14, 180)).angleDeg).toBe(0);
  });

  it("on the 1,230-villa oblique plan, each villa's number written along it at the size villaDetail allows stays inside its own villa — the square around it did not", () => {
    const plan = obliquePlan();
    expect(plan).toHaveLength(1230);
    const pxPerUnit = 4; // the zoom at which a 10 × 14 villa shows its number
    let outsideOld = 0;
    for (const villa of plan) {
      const box = orientedBox(villa.points);
      const detail = villaDetail({ widthPx: box.width * pxPerUnit, heightPx: box.height * pxPerUnit, code: String(villa.number), number: villa.number });
      expect(detail.level).not.toBe("colour");
      const font = detail.fontPx / pxPerUnit; const textW = detail.lines[0]!.length * 0.8 * font; const textH = font * 1.2;
      for (const corner of rectCorners(box.cx, box.cy, textW, textH, box.angleDeg)) expect(pointInPolygon(villa.points, corner)).toBe(true);
      // the old measure: the axis-aligned square, the text upright
      const bounds = boundsOfPoints(villa.points);
      const old = villaDetail({ widthPx: (bounds.maxX - bounds.minX) * pxPerUnit, heightPx: (bounds.maxY - bounds.minY) * pxPerUnit, code: String(villa.number), number: villa.number });
      const oldFont = old.fontPx / pxPerUnit; const oldW = old.lines[0]!.length * 0.8 * oldFont;
      if (rectCorners(box.cx, box.cy, oldW, old.lines.length * oldFont * 1.2, 0).some(corner => !pointInPolygon(villa.points, corner))) outsideOld += 1;
    }
    expect(outsideOld).toBeGreaterThan(1000); // on this plan nearly every number used to run past its villa's walls
  });
});

describe("Q-83 (3) block frames and their names", () => {
  const plan = obliquePlan();
  const frames = blockFrames(plan, 10 * 0.22);

  it("58 frames, each around all of its block's villas and clear of every other block", () => {
    expect(frames).toHaveLength(58);
    expect(frames[1]!.block).toBe("BLK 02"); // natural order
    for (const frame of frames) {
      const own = plan.filter(villa => villa.block === frame.block);
      expect(frame.villaCount).toBe(own.length);
      for (const villa of own) for (const point of villa.points) expect(pointInPolygon(frame.frame, point)).toBe(true);
      for (const other of frames) if (other !== frame) expect(polygonsIntersect(frame.frame, other.frame)).toBe(false);
    }
  });

  it("zoomed in, every block is named above (or below) its frame, and no name sits on another name or on another block", () => {
    const names = placeBlockNames(frames, { fontSize: 3, numbersShown: () => true });
    expect(names).toHaveLength(58);
    expect(new Set(names.map(name => name.where))).not.toContain("inside");
    names.forEach((name, i) => {
      names.forEach((other, j) => { if (i !== j) expect(rectsOverlap(name.rect, other.rect)).toBe(false); });
      const rect = [{ x: name.rect.minX, y: name.rect.minY }, { x: name.rect.maxX, y: name.rect.minY }, { x: name.rect.maxX, y: name.rect.maxY }, { x: name.rect.minX, y: name.rect.maxY }];
      for (const frame of frames) expect(polygonsIntersect(rect, frame.frame)).toBe(false);
    });
  });

  it("NEGATIVE: zoomed out, where the villas show no numbers, a name goes inside its block; a name too large for any free place is left out, never drawn over", () => {
    const inside = placeBlockNames(frames, { fontSize: 8, insideFontSize: 12, numbersShown: () => false });
    expect(inside.length).toBe(58);
    expect(inside.every(name => name.where === "inside")).toBe(true);
    const huge = placeBlockNames(frames, { fontSize: 40, numbersShown: () => true });
    expect(huge.length).toBeLessThan(58);
    huge.forEach((name, i) => huge.forEach((other, j) => { if (i !== j) expect(rectsOverlap(name.rect, other.rect)).toBe(false); }));
  });

  it("convexHull drops the inner points", () => {
    expect(convexHull([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 0, y: 2 }])).toHaveLength(4);
  });
});

describe("Q-83 (3) the export page", () => {
  it("the 1,230-villa plan: under the phone's canvas limits the typical villa gets about 34 px (the PDF, drawn in tiles, twice that), with the header, the plan and the key in bands that never overlap", () => {
    const plan = obliquePlan();
    const bounds = boundsOfPoints(plan.flatMap(villa => villa.points));
    const page = exportPage({ bounds, typicalVillaSide: 10, headerLines: 2, keyWidths: [150, 160, 140, 120, 130, 140] });
    expect(page.width * page.height).toBeLessThanOrEqual(MAX_EXPORT_PIXELS);
    expect(Math.max(page.width, page.height)).toBeLessThanOrEqual(MAX_EXPORT_SIDE);
    expect(page.scale * 10).toBeGreaterThanOrEqual(33); // a villa's short side, in pixels: what 16 M pixels allow for 1,230 villas
    const big = exportPage({ bounds, typicalVillaSide: 10, headerLines: 2, keyWidths: [150], maxPixels: 64_000_000, maxSide: 16_384 });
    expect(big.scale * 10).toBeGreaterThanOrEqual(66);
    expect(page.header.maxY).toBeLessThanOrEqual(page.plan.minY);
    expect(page.plan.maxY).toBeLessThanOrEqual(page.key.minY);
    expect(page.key.maxY).toBeLessThanOrEqual(page.height);
    expect(page.plan.maxX).toBeLessThanOrEqual(page.width);
    expect((bounds.maxX - bounds.minX) * page.scale).toBeLessThanOrEqual(page.plan.maxX - page.plan.minX + 1e-6);
    for (const row of page.keyRows) for (const cell of row) expect(cell.x + cell.width).toBeLessThanOrEqual(page.key.maxX - page.key.minX + 1e-6);
  });

  it("NEGATIVE: a plan far wider than a page is scaled down to the limits, not cut; a small plan is not blown past what its villas need", () => {
    const wide = exportPage({ bounds: { minX: 0, minY: 0, maxX: 20000, maxY: 800 }, typicalVillaSide: 10, headerLines: 2, keyWidths: [100] });
    expect(Math.max(wide.width, wide.height)).toBeLessThanOrEqual(MAX_EXPORT_SIDE);
    expect(wide.width * wide.height).toBeLessThanOrEqual(MAX_EXPORT_PIXELS);
    expect(wide.plan.maxX - wide.plan.minX).toBeGreaterThanOrEqual(Math.floor(20000 * wide.scale));
    const small = exportPage({ bounds: { minX: 0, minY: 0, maxX: 100, maxY: 60 }, typicalVillaSide: 10, headerLines: 2, keyWidths: [100] });
    expect(small.scale).toBeCloseTo(7.2, 6);
  });
});
