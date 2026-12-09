import { describe, expect, it } from "vitest";
import { labelStep } from "./WeeklyDeckSlides";

// owner's order 07-12 22:54: the monthly PDF's daily charts drew 31 labels «12-01 … 12-31» into each other; a label is drawn only where it has room
describe("labelStep (axis labels in the report charts)", () => {
  const days = Array.from({ length: 31 }, (_u, i) => `12-${String(i + 1).padStart(2, "0")}`);
  it("31 days of 5 characters in 20 px slots: every 2nd label (38 px each), never two touching", () => {
    expect(labelStep(days, 20)).toBe(2);
    expect(labelStep(days, 20) * 20).toBeGreaterThanOrEqual(5 * 6 + 8);
  });
  it("NEGATIVE: a week of 7 days in wide slots keeps every label", () => {
    expect(labelStep(days.slice(0, 7), 80)).toBe(1);
  });
});
