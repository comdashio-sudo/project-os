import { describe, expect, it } from "vitest";
import { parseProjectMonthlyPlan } from "./projectMonthlyPlan";

describe("project monthly plan", () => {
  it("converts cumulative percentages to stored fractions and monthly increments", () => {
    expect(parseProjectMonthlyPlan("2026-11\t86.72%\r\n2026-12 90.26")).toEqual([
      { month: "2026-11-01", plannedPercent: "0.86720000", cumulativePercent: "0.86720000" },
      { month: "2026-12-01", plannedPercent: "0.03540000", cumulativePercent: "0.90260000" },
    ]);
  });

  it.each(["", "2026-13 12", "2026-12 101", "2026-12 10\n2026-12 11", "2026-11 10\n2026-12 9"])("rejects invalid curve %j", text => {
    expect(parseProjectMonthlyPlan(text)).toBeNull();
  });
});
