import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { syntheticSite } from "./masterPlanSiteMap.fixture";
import { pointInPolygon } from "./drawingShape";
import { LATE_MARGIN, isLate, MIN_NUMBER_PX, NO_DATA_FILL, PROGRESS_FILL, blockFrames, numberFits, progressClass, progressStep, siteBounds, siteTotals, siteVillas } from "./masterPlanSiteMap";

// Q-76 batch 1: the site map's rules — the nine-step progress scale, the villas read from the saved drawing, a frame per block from the villa list, when a
// number is drawn, and the key's counts. A synthetic project of 1,230 villas in 58 blocks (21 or 22 a block) and seven models. Synthetic data only.
describe("Q-76: the progress scale", () => {
  it("nine steps: 0 at 0%, 8 at 100%, 1–7 in between by sevenths; no number is no step", () => {
    expect([0, 0.1, 14.2, 14.3, 50, 85.8, 99.9, 100, 140, -5].map(progressStep)).toEqual([0, 1, 1, 2, 4, 7, 7, 8, 8, 0]);
    expect([null, undefined, Number.NaN].map(value => progressStep(value as number | null))).toEqual([null, null, null]);
    expect([0, 1, 100, null].map(progressClass)).toEqual(["notStarted", "inProgress", "complete", "noData"]);
    expect(new Set(PROGRESS_FILL).size).toBe(9);
    expect(PROGRESS_FILL).not.toContain(NO_DATA_FILL); // «no data» is never a shade of «not started»
  });
});

describe("Q-76: the villas, the block frames and the key", () => {
  const site = syntheticSite();
  const villas = siteVillas(site);

  it("owner's order 07-12 20:30: a block's outline follows its tilted villas — every villa corner inside it, tighter than the upright box", () => {
    const frames = blockFrames(villas);
    const area = (pts: ReadonlyArray<{ x: number; y: number }>) => Math.abs(pts.reduce((sum, p, i) => { const q = pts[(i + 1) % pts.length]!; return sum + p.x * q.y - q.x * p.y; }, 0)) / 2;
    for (const frame of frames) {
      expect(frame.outline.length).toBeGreaterThanOrEqual(3);
      for (const villa of villas.filter(item => item.block === frame.block)) for (const corner of villa.points) expect(pointInPolygon(frame.outline, corner)).toBe(true);
    }
    // a row of 6 villas turned 35°: its outline hugs the row, far smaller than the upright box that used to cross its neighbours
    const turn = (x: number, y: number) => ({ x: x * Math.cos(0.61) - y * Math.sin(0.61), y: x * Math.sin(0.61) + y * Math.cos(0.61) });
    const row = Array.from({ length: 6 }, (_u, i) => { const points = [turn(i * 10, 0), turn(i * 10 + 10, 0), turn(i * 10 + 10, 14), turn(i * 10, 14)]; const xs = points.map(p => p.x), ys = points.map(p => p.y);
      return { polygonId: `p${i}`, points, box: { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }, number: String(i + 1), block: "T", model: null, percent: null } as (typeof villas)[number]; });
    const [tilted] = blockFrames(row);
    for (const villa of row) for (const corner of villa.points) expect(pointInPolygon(tilted!.outline, corner)).toBe(true);
    expect(area(tilted!.outline)).toBeLessThan(tilted!.box.width * tilted!.box.height * 0.7);
  });

  it("POSITIVE: 1,230 villas in 58 frames, each frame around its villas with «N villas», the numbers in order", () => {
    expect(villas).toHaveLength(1230);
    const frames = blockFrames(villas);
    expect(frames).toHaveLength(58);
    expect(frames.reduce((sum, frame) => sum + frame.count, 0)).toBe(1230);
    expect(frames.find(frame => frame.block === "1")!.count).toBe(22);
    expect(frames.find(frame => frame.block === "58")!.count).toBe(21);
    for (const frame of frames) for (const villa of villas.filter(item => item.block === frame.block)) {
      expect(villa.box.x).toBeGreaterThan(frame.box.x); expect(villa.box.x + villa.box.width).toBeLessThan(frame.box.x + frame.box.width);
      expect(villa.box.y).toBeGreaterThan(frame.box.y); expect(villa.box.y + villa.box.height).toBeLessThan(frame.box.y + frame.box.height);
    }
    expect(frames[0].labelAt.y).toBeGreaterThan(frames[0].box.y + frames[0].box.height); // the label is under its frame
    const bounds = siteBounds(villas, frames)!;
    for (const frame of frames) expect(frame.labelAt.y).toBeLessThan(bounds.y + bounds.height); // and inside the map
    expect(villas[0].number).toBe("1001");
  });

  it("the key counts every villa once; the overall is the progress board's (weighted, no number = 0), and the plain mean only when the board has no weights", () => {
    // Q-83 (2): with the board read (each villa weighs 1 here), the overall is the dashboard's number: the sum of the villas' progress, a villa with no number
    // counting 0, over all 1,230 — not the mean of the villas that have a number (that one is higher, and the map then disagreed with the dashboard)
    const weighted = siteTotals(siteVillas({ ...site, plan: site.progress.map(row => ({ unitNumber: row.unitNumber, variancePercent: null, weight: 1 })) }));
    expect(weighted.villas).toBe(1230);
    expect(Object.values(weighted.counts).reduce((sum, count) => sum + count, 0)).toBe(1230);
    expect(weighted.counts.noData).toBe(site.progress.filter(row => row.overallPercent === null).length);
    expect(weighted.overall).toBe(Math.round((site.progress.reduce((sum, row) => sum + (row.overallPercent ?? 0), 0) / 1230) * 10) / 10);
    expect(weighted.weighted).toBe(true);
    // the board read but with no weight for the villas: the mean of the villas that have a number, said as not weighted
    const unweighted = siteTotals(siteVillas({ ...site, plan: [] }));
    const known = site.progress.map(row => row.overallPercent).filter((value): value is number => value !== null);
    expect(unweighted.overall).toBe(Math.round((known.reduce((a, b) => a + b, 0) / known.length) * 10) / 10);
    expect(unweighted.weighted).toBe(false);
    // the board not read yet: no overall at all
    expect(siteTotals(villas).overall).toBeNull();
  });

  it("a number is drawn only when its villa is at least 11 screen pixels across", () => {
    const villa = villas[0]; // 10 × 14 drawing units: its smaller side is 10
    expect(MIN_NUMBER_PX).toBe(11);
    expect(numberFits(villa, 1.1)).toBe(true);
    expect(numberFits(villa, 1.09)).toBe(false);
  });

  it("NEGATIVE: a shape with no link, a link to a villa no longer listed, and a villa with no block are not framed or not drawn", () => {
    const some = siteVillas({
      polygons: [{ id: "frame", points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }] }, ...site.polygons.slice(0, 2)],
      links: [{ polygonId: site.polygons[0].id, unitId: "u-1001" }, { polygonId: site.polygons[1].id, unitId: "gone" }],
      units: [{ id: "u-1001", code: "1001", blockCode: null, modelCode: "A" }], progress: [],
    });
    expect(some.map(villa => villa.number)).toEqual(["1001"]);
    expect(some[0].percent).toBeNull(); // no progress row: «no data», never 0%
    expect(blockFrames(some)).toEqual([]);
    expect(siteVillas({ polygons: [], links: [], units: [], progress: [] })).toEqual([]);
  });

  it("y is flipped once over the drawing (its y grows upward): the villa highest on the drawing is at the top of the map", () => {
    const flipped = siteVillas({ polygons: [{ id: "low", points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }] }, { id: "high", points: [{ x: 0, y: 100 }, { x: 10, y: 100 }, { x: 10, y: 110 }, { x: 0, y: 110 }] }], links: [{ polygonId: "low", unitId: "a" }, { polygonId: "high", unitId: "b" }], units: [{ id: "a", code: "1", blockCode: "1", modelCode: null }, { id: "b", code: "2", blockCode: "1", modelCode: null }], progress: [] });
    expect(flipped.find(villa => villa.number === "2")!.box.y).toBeLessThan(flipped.find(villa => villa.number === "1")!.box.y);
  });
});

describe("Q-76: the map's tokens (index.css)", () => {
  const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
  const token = (name: string) => { const match = css.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`)); if (!match) throw new Error(name); return match[1]; };
  const luminance = (hex: string) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

  it("each of the nine greens and «no data» has its text colour at ≥ 4.5:1, and the greens darken step by step", () => {
    for (let step = 0; step < 9; step += 1) expect(contrast(token(`map-progress-${step}`), token(`map-progress-ink-${step}`)), `step ${step}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("map-no-data"), token("map-no-data-ink"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("map-badge"), token("map-badge-ink"))).toBeGreaterThanOrEqual(4.5);
    const shades = Array.from({ length: 9 }, (_unused, step) => luminance(token(`map-progress-${step}`)));
    expect(shades.every((value, index) => index === 0 || value < shades[index - 1])).toBe(true);
    expect(token("map-no-data").toLowerCase()).not.toBe(token("map-progress-0").toLowerCase());
  });
});

describe("Q-76 batch 3: late — a villa behind its own plan today", () => {
  const site = syntheticSite();
  const plan = site.progress.map(row => ({ unitNumber: row.unitNumber, variancePercent: row.unitNumber % 5 === 0 ? -12.5 : row.unitNumber % 7 === 0 ? -0.6 : 3 }));
  const villas = siteVillas({ ...site, plan });

  it("POSITIVE: more than one point behind and not complete is late; the key counts them over their progress classes", () => {
    expect(LATE_MARGIN).toBe(1);
    const late = villas.filter(isLate);
    expect(late.length).toBeGreaterThan(0);
    expect(late.every(villa => villa.againstPlan! < -1 && villa.percent !== 100)).toBe(true);
    const totals = siteTotals(villas);
    expect(totals.late).toBe(late.length);
    expect(Object.values(totals.counts).reduce((sum, count) => sum + count, 0)).toBe(1230); // late is over the classes, never a fifth class
  });

  it("NEGATIVE: within a point is not late, ahead is not late, a complete villa is not late, and without any plan «late» is not known (null, not 0)", () => {
    const one = (againstPlan: number | null, percent: number | null) => ({ ...villas[0], againstPlan, percent });
    expect(isLate(one(-0.6, 40))).toBe(false);
    expect(isLate(one(3, 40))).toBe(false);
    expect(isLate(one(-20, 100))).toBe(false);
    expect(isLate(one(null, 40))).toBe(false);
    expect(isLate(one(-1.01, 40))).toBe(true);
    expect(siteTotals(siteVillas(site)).late).toBeUndefined(); // the plan not read yet: nothing is said
    expect(siteTotals(siteVillas({ ...site, plan: [] })).late).toBeNull(); // read, and no villa has a plan: «no baseline»
  });
});

describe("Q-83 (4) 1,230 villas are put in number order without a fresh locale comparison per pair", () => {
  const many = (count: number) => {
    const order = Array.from({ length: count }, (_, i) => (i * 7919) % count); // a scrambled order
    return {
      polygons: order.map(i => ({ id: `p${i}`, points: [{ x: i, y: 0 }, { x: i + 1, y: 0 }, { x: i + 1, y: 1 }, { x: i, y: 1 }] })),
      links: order.map(i => ({ polygonId: `p${i}`, unitId: `u${i}` })),
      units: order.map(i => ({ id: `u${i}`, code: String(i + 1), blockCode: "1", modelCode: null })),
      progress: [],
    };
  };

  it("sorts 1,230 villas 1, 2, … 10, … 1230 without calling String.localeCompare (the old sort called it ~11,000 times, each building a new collator)", () => {
    const spy = vi.spyOn(String.prototype, "localeCompare");
    try {
      const villas = siteVillas(many(1230));
      expect(spy).not.toHaveBeenCalled();
      expect(villas.map(villa => villa.number)).toEqual(Array.from({ length: 1230 }, (_, i) => String(i + 1)));
    } finally {
      spy.mockRestore();
    }
  });

  it("numbers that are not plain digits keep the numeric order (A-2 before A-10)", () => {
    const site = many(2);
    site.units = [{ id: "u0", code: "A-10", blockCode: "1", modelCode: null }, { id: "u1", code: "A-2", blockCode: "1", modelCode: null }];
    expect(siteVillas(site).map(villa => villa.number)).toEqual(["A-2", "A-10"]);
  });
});
