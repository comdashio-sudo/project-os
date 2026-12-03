import { describe, expect, it } from "vitest";
import { allNotStarted, progressCounts, progressLook } from "./drawingProgressColour";
import { siteTotals, siteVillas, type SiteVilla } from "./masterPlanSiteMap";

// Q-83 (2): the colouring and the total of the master-plan map. Synthetic villas only.
describe("Q-83 (2) a villa's progress look on the drawing", () => {
  it("0% is the lightest green, 55% the fourth step, 100% the darkest, and no number is the grey «no data» — never 0%", () => {
    expect(progressLook({ overallPercent: 0 })).toMatchObject({ step: 0, cls: "notStarted", fill: "var(--map-progress-0)" });
    expect(progressLook({ overallPercent: 55 })).toMatchObject({ step: 4, cls: "inProgress", fill: "var(--map-progress-4)", ink: "var(--map-progress-ink-4)" });
    expect(progressLook({ overallPercent: 100 })).toMatchObject({ step: 8, cls: "complete", ink: "var(--map-progress-ink-8)" });
    expect(progressLook({ overallPercent: null })).toEqual({ step: null, cls: "noData", fill: "var(--map-no-data)", ink: "var(--map-no-data-ink)" });
    expect(progressLook(undefined).cls).toBe("noData"); // a villa the site map does not know
  });

  it("the counts add up to the linked villas; «nothing started» needs every villa to have a number and that number 0", () => {
    const rows: Record<string, { overallPercent: number | null }> = { "1": { overallPercent: 0 }, "2": { overallPercent: 40 }, "3": { overallPercent: 100 }, "4": { overallPercent: null } };
    expect(progressCounts(["1", "2", "3", "4", "9"], code => rows[code])).toEqual({ notStarted: 1, inProgress: 1, complete: 1, noData: 2 });
    expect(allNotStarted(["1"], code => rows[code])).toBe(true);
    expect(allNotStarted(["1", "4"], code => rows[code])).toBe(false);
    expect(allNotStarted([], code => rows[code])).toBe(false);
  });
});

const villa = (number: string, percent: number | null, weight?: number): SiteVilla => ({ polygonId: `p${number}`, points: [], box: { x: 0, y: 0, width: 1, height: 1 }, number, block: "B1", model: "A", percent, weight });

describe("Q-83 (2) the map's total is the dashboard's number", () => {
  it("the overall is weighted by each villa's weight and counts a villa with no number as 0 — the progress board's rule — not the plain mean", () => {
    // weights 3, 1, 1; progress 100, 0, none: the board says (3×100 + 1×0 + 1×0) / 5 = 60; the old plain mean of the two numbers said 50
    const totals = siteTotals([villa("1", 100, 3), villa("2", 0, 1), villa("3", null, 1)]);
    expect(totals.overall).toBe(60);
    expect(totals.weighted).toBe(true);
  });

  it("without every villa's weight it falls back to the mean of the villas that have a number, and says it is not weighted", () => {
    const noWeight = { ...villa("2", 0), weight: null };
    const totals = siteTotals([villa("1", 100, 3), noWeight, villa("3", null, 1)]);
    expect(totals.overall).toBe(50);
    expect(totals.weighted).toBe(false);
  });

  it("NEGATIVE: while the progress board is not read yet the overall is not said — a plain mean first would jump to the board's number seconds later", () => {
    const totals = siteTotals([villa("1", 100), villa("2", 0)]); // weight undefined: the board has not answered
    expect(totals.overall).toBeNull();
  });

  it("each villa on the map carries its weight from the progress board, by its number", () => {
    const square = (x: number) => [{ x, y: 0 }, { x: x + 1, y: 0 }, { x: x + 1, y: 1 }, { x, y: 1 }];
    const villas = siteVillas({
      polygons: [{ id: "a", points: square(0) }, { id: "b", points: square(2) }],
      links: [{ polygonId: "a", unitId: "u1" }, { polygonId: "b", unitId: "u2" }],
      units: [{ id: "u1", code: "1", blockCode: "B1", modelCode: "A" }, { id: "u2", code: "2", blockCode: "B1", modelCode: "A" }],
      progress: [{ unitNumber: 1, overallPercent: 80 }, { unitNumber: 2, overallPercent: 20 }],
      plan: [{ unitNumber: 1, variancePercent: null, weight: 1.5 }, { unitNumber: 2, variancePercent: null, weight: 0.5 }],
    });
    expect(villas.map(v => v.weight)).toEqual([1.5, 0.5]);
    expect(siteTotals(villas).overall).toBe(65); // (1.5×80 + 0.5×20) / 2
  });
});
