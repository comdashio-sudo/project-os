import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BRANCHES, dashboardSays, DASHBOARD_SAMPLE, FIRST_ROWS, ITEMS, monthFigures, MONTHLY, TARGETS } from "./storeDashboardSample";

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

describe("the dashboard's worked sample", () => {
  it("holds every month, branch and item, and adds up to the file's own rows", () => {
    expect(MONTHLY).toHaveLength(11); expect(TARGETS).toHaveLength(11);
    for (const month of MONTHLY) { expect(month).toHaveLength(BRANCHES); for (const branch of month) expect(branch).toHaveLength(ITEMS); }
    // the total of the 4,008 rows of the file («المطابقة» sheet), in halalas
    expect(sum(MONTHLY.map((_, month) => monthFigures(month, null).sales))).toBe(543799960);
    expect(334 * BRANCHES * ITEMS).toBe(DASHBOARD_SAMPLE.rows);
    for (let month = 0; month < 11; month += 1) {
      const all = monthFigures(month, null), parts = [0, 1, 2].map(branch => monthFigures(month, branch));
      for (const key of ["orders", "sales", "cost", "target"] as const) expect(all[key], `${month} ${key}`).toBe(sum(parts.map(part => part[key])));
    }
  });
  it("says what the file says for November: Al-Malqa above its target while its material cost grew, Al-Olaya far below", () => {
    expect(Math.round(dashboardSays(10, 1).gap / 100)).toBe(14986);
    expect(Math.round(dashboardSays(10, 1).cost * 10) / 10).toBe(3.9);
    expect(Math.round(dashboardSays(10, 2).gap / 100)).toBe(-30109);
    expect(dashboardSays(10, 2).cost).toBe(0);
  });
  it("the buyer's file is there, and the first rows are whole", () => {
    const file = "client/public/store/samples/sales-dashboard.xlsx";
    expect(existsSync(file)).toBe(true); expect(statSync(file).size).toBeLessThan(300_000);
    expect(FIRST_ROWS).toHaveLength(8);
  });
});
