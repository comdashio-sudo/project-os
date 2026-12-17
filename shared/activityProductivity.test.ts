import { describe, expect, it } from "vitest";
import { productivityRows, type ProductivityPair, type ProductivitySetting } from "./activityProductivity";

const pair = (over: Partial<ProductivityPair>): ProductivityPair => ({ reportId: "r1", date: "2026-12-01", activityCode: "PLS", quantity: null, labourHours: null, equipmentHours: null, blocks: ["B01"], ...over });
const settings: ProductivitySetting[] = [{ activityCode: "PLS", measureUnit: "m2", labourTarget: 2.5, equipmentTarget: null }];

describe("activity productivity (owner's order 10-12)", () => {
  it("the owner's case: 120 m² ÷ 60 labour hours = 2 m² per labour hour; against a target of 2.5 the variance is −0.5 (−20%)", () => {
    const [row] = productivityRows([pair({ quantity: 120, labourHours: 60 })], settings);
    expect(row.measureUnit).toBe("m2");
    expect(row.labour).toMatchObject({ quantity: 120, hours: 60, actual: 2, target: 2.5, variance: -0.5, variancePercent: -20, missing: null });
  });

  it("the total is Σ quantities ÷ Σ hours, not the average of the daily ratios", () => {
    // day 1: 100 ÷ 20 = 5; day 2: 20 ÷ 40 = 0.5; the average of ratios would be 2.75 — the total is 120 ÷ 60 = 2
    const [row] = productivityRows([pair({ reportId: "a", date: "2026-12-01", quantity: 100, labourHours: 20 }), pair({ reportId: "b", date: "2026-12-02", quantity: 20, labourHours: 40 })], settings);
    expect(row.days.map(day => day.labour.actual)).toEqual([5, 0.5]);
    expect(row.labour).toMatchObject({ quantity: 120, hours: 60, actual: 2 });
  });

  it("activities are never added together: each code is its own row with its own unit", () => {
    const rows = productivityRows([pair({ quantity: 120, labourHours: 60 }), pair({ reportId: "c", activityCode: "EXC", quantity: 300, labourHours: 10, equipmentHours: 20 })], [...settings, { activityCode: "EXC", measureUnit: "m3", labourTarget: null, equipmentTarget: 12 }]);
    expect(rows.map(row => [row.activityCode, row.measureUnit, row.labour.actual])).toEqual([["EXC", "m3", 30], ["PLS", "m2", 2]]);
    expect(rows[0].equipment).toMatchObject({ actual: 15, target: 12, variance: 3, variancePercent: 25 });
  });

  it("NEGATIVE: a quantity without hours, or hours without a quantity, gives no figure — it is incomplete, with the reason", () => {
    const [noHours] = productivityRows([pair({ quantity: 120 })], settings);
    expect(noHours.labour).toMatchObject({ actual: null, variance: null, missing: "NO_HOURS", reportsWithoutHours: 1 });
    const [noQuantity] = productivityRows([pair({ labourHours: 60 })], settings);
    expect(noQuantity.labour).toMatchObject({ actual: null, missing: "NO_QUANTITY", reportsWithoutQuantity: 1 });
    // equipment was never recorded for the activity: incomplete on its own, the labour figure stands
    const [mixed] = productivityRows([pair({ quantity: 120, labourHours: 60 })], settings);
    expect(mixed.equipment).toMatchObject({ actual: null, missing: "NO_HOURS" });
    expect(mixed.labour.actual).toBe(2);
  });

  it("an unmatched report does not bend the matched figure: 120 ÷ 60 stays 2 beside a day that has a quantity and no hours", () => {
    const [row] = productivityRows([pair({ quantity: 120, labourHours: 60 }), pair({ reportId: "b", date: "2026-12-02", quantity: 500 })], settings);
    expect(row.labour).toMatchObject({ quantity: 120, hours: 60, actual: 2, reportsWithoutHours: 1, missing: null });
  });

  it("no setting: the figure is still computed, with no unit and no target (so no variance)", () => {
    const [row] = productivityRows([pair({ quantity: 120, labourHours: 60 })], []);
    expect(row).toMatchObject({ measureUnit: null, labour: { actual: 2, target: null, variance: null } });
  });

  it("block filter: only reports whose work on the activity is all in that block count; a day spread over two blocks is set aside and counted", () => {
    const pairs = [pair({ reportId: "a", quantity: 120, labourHours: 60, blocks: ["B01"] }), pair({ reportId: "b", quantity: 80, labourHours: 20, blocks: ["B02"] }), pair({ reportId: "c", quantity: 50, labourHours: 10, blocks: ["B01", "B02"] })];
    const [b01] = productivityRows(pairs, settings, { blockCode: "B01" });
    expect(b01.labour).toMatchObject({ quantity: 120, hours: 60, actual: 2 });
    expect(b01.reportsOutsideBlock).toBe(1);
    expect(productivityRows(pairs, settings, { blockCode: "B09" })).toEqual([]);
    expect(productivityRows(pairs, settings, { activityCode: "EXC" })).toEqual([]);
  });
});

describe("Q-108: the activity filter is «any of the chosen items»", () => {
  const rowsIn = [pair({ quantity: 10, labourHours: 5 }), pair({ reportId: "c", activityCode: "EXC", quantity: 30, labourHours: 10 }), pair({ reportId: "d", activityCode: "CON", quantity: 8, labourHours: 4 })];
  it("two chosen items give exactly those two rows; one older single code gives that one; both together are merged", () => {
    expect(productivityRows(rowsIn, settings, { activityCodes: ["PLS", "EXC"] }).map(row => row.activityCode)).toEqual(["EXC", "PLS"]);
    expect(productivityRows(rowsIn, settings, { activityCode: "CON" }).map(row => row.activityCode)).toEqual(["CON"]);
    expect(productivityRows(rowsIn, settings, { activityCode: "CON", activityCodes: ["PLS"] }).map(row => row.activityCode)).toEqual(["CON", "PLS"]);
  });
  it("NEGATIVE: the block filter still applies together with several items, and an empty list means every item", () => {
    expect(productivityRows(rowsIn, settings, { activityCodes: ["PLS", "EXC"], blockCode: "B09" })).toEqual([]);
    expect(productivityRows(rowsIn, settings, { activityCodes: [] })).toHaveLength(3);
  });
});
