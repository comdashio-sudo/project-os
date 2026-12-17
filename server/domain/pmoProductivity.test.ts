import { describe, expect, it } from "vitest";
import { productivityRows, type ProductivityPair, type ProductivitySetting } from "../../shared/activityProductivity";
import { pmoProductivityOf, type PmoProductivityActivity } from "./pmoProductivity";

// Q-103 (batch 3b): the PMO productivity summary per project. New code: these fail without it. Synthetic figures only.
const pair = (reportId: string, activityCode: string, quantity: number | null, labourHours: number | null, equipmentHours: number | null = null): ProductivityPair =>
  ({ reportId, date: "2026-12-01", activityCode, quantity, labourHours, equipmentHours, blocks: ["B01"] });
const named = (pairs: ProductivityPair[], settings: ProductivitySetting[]): PmoProductivityActivity[] =>
  productivityRows(pairs, settings).map(row => ({ ...row, name: `${row.activityCode} (demo)`, nameEn: null }));

describe("Q-103 (batch 3b): PMO productivity summary", () => {
  it("POSITIVE: 120 m² over 60 worker-hours is 2 m²/worker-hour; activities are counted, the one furthest under its target is named with its own unit", () => {
    const rows = named([pair("r1", "PLS", 120, 60), pair("r2", "EXC", 90, 30, 10), pair("r3", "BLK", 50, 25)],
      [{ activityCode: "PLS", measureUnit: "m2", labourTarget: 2.5, equipmentTarget: null }, { activityCode: "EXC", measureUnit: "m3", labourTarget: 2, equipmentTarget: 8 }, { activityCode: "BLK", measureUnit: "m2", labourTarget: 2.2, equipmentTarget: null }]);
    const summary = pmoProductivityOf(rows);
    expect(rows.find(row => row.activityCode === "PLS")?.labour.actual).toBe(2);
    expect(summary).toMatchObject({ activities: 3, reason: null, labour: { measured: 3, withTarget: 3, belowTarget: 2, incomplete: 0 } });
    // PLS: 2 vs 2.5 = −20%; BLK: 2 vs 2.2 = −9.09%; EXC: 3 vs 2 = +50% → PLS is the worst, in m²
    expect(summary.labour.worst).toEqual({ activityCode: "PLS", name: "PLS (demo)", nameEn: null, measureUnit: "m2", actual: 2, target: 2.5, variancePercent: -20 });
    // equipment: only EXC has hours (90 m³ over 10 equipment-hours = 9, target 8 → above), so none is below
    expect(summary.equipment).toMatchObject({ measured: 1, withTarget: 1, belowTarget: 0, worst: null });
    // no figure adds activities together: units differ (m² and m³)
    expect(Object.keys(summary.labour)).not.toContain("total");
  });

  it("NEGATIVE: no counted report in the period says «no_reports» with nothing measured, never a 0 figure", () => {
    expect(pmoProductivityOf([])).toEqual({ activities: 0, reason: "no_reports",
      labour: { measured: 0, withTarget: 0, belowTarget: 0, incomplete: 0, worst: null }, equipment: { measured: 0, withTarget: 0, belowTarget: 0, incomplete: 0, worst: null } });
  });

  it("EDGE: a quantity without hours, or hours without a quantity, is «incomplete» and does not make a figure; no target means nothing is «below»", () => {
    const rows = named([pair("r1", "PLS", 100, null), pair("r2", "EXC", null, 40), pair("r3", "BLK", 60, 30)], [{ activityCode: "BLK", measureUnit: "m2", labourTarget: null, equipmentTarget: null }]);
    const summary = pmoProductivityOf(rows);
    expect(summary.labour).toEqual({ measured: 1, withTarget: 0, belowTarget: 0, incomplete: 2, worst: null });
    expect(rows.find(row => row.activityCode === "PLS")?.labour.missing).toBe("NO_HOURS");
    expect(rows.find(row => row.activityCode === "EXC")?.labour.missing).toBe("NO_QUANTITY");
  });
});
