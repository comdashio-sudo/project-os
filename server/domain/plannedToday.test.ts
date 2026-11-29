import { describe, expect, it } from "vitest";
import { plannedToday } from "./plannedToday";

const at = (iso: string) => new Date(`${iso}T00:00:00Z`);
describe("Q-63 (3): an activity's plan today, from its baseline points — by hand", () => {
  const points = [{ at: at("2026-09-01"), percent: 30 }, { at: at("2026-10-01"), percent: 68 }];
  it("inside a month with a point: last month's end + (the month's point − that) × the share of the month gone", () => {
    // 15 Oct 12:00 → 14.5 of 31 days → 30 + 38 × 14.5/31 = 47.77
    expect(plannedToday(points, new Date("2026-10-15T12:00:00Z"))).toBe(47.77);
    expect(plannedToday(points, new Date("2026-10-01T00:00:00Z"))).toBe(30); // the first instant of the month: still last month's end
  });
  it("a month with no point carries the last one forward; before the first point nothing was planned; the first month rises from 0", () => {
    expect(plannedToday(points, new Date("2026-12-10T00:00:00Z"))).toBe(68);
    expect(plannedToday(points, new Date("2026-08-20T00:00:00Z"))).toBe(0);
    expect(plannedToday(points, new Date("2026-09-16T00:00:00Z"))).toBe(15); // 0 + 30 × 15/30
  });
  it("NEGATIVE: no baseline means no plan (null), never 0", () => {
    expect(plannedToday([], new Date("2026-10-15T00:00:00Z"))).toBeNull();
  });
});
