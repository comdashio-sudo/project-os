import { describe, expect, it } from "vitest";
import { pointsDeviation } from "./format";

describe("pointsDeviation (owner's order 09-12 18:59): the deviation of the figures as shown", () => {
  it("is the difference of the one-decimal figures, so the three numbers on the screen add up", () => {
    expect(pointsDeviation(14.96, 34.64)).toBe(-19.6); // 15.0 − 34.6; the unrounded difference would read −19.7
    expect(pointsDeviation(22.75, 36.38)).toBe(-13.6);
    expect(pointsDeviation(40, 40.04)).toBe(0);
  });
  it("NEGATIVE: no plan, no deviation (never 0)", () => {
    expect(pointsDeviation(15, null)).toBeNull();
  });
});
