import { describe, expect, it } from "vitest";
import { actualCurve, milestoneStates, monthEnds, plannedCurve } from "./monthlyCurve";
import { parseP6Calendar } from "./workingCalendar";
import { SYNTHETIC_CALENDAR } from "./workingCalendarFixture";

// D-53 (a): the S-curve and milestone rules, without a database (the database half is server/monthlyReport.database.test.ts).
describe("monthly S-curve and milestones (D-53 a)", () => {
  it("month ends from the first month to the last, across a year", () => {
    expect(monthEnds("2026-11-15", "2027-02-03")).toEqual(["2026-11-30", "2026-12-31", "2027-01-31", "2027-02-28"]);
    expect(monthEnds("2026-10-01", "2026-10-31")).toEqual(["2026-10-31"]);
  });

  it("the planned line spreads each P6 activity's value evenly over its planned days", () => {
    const schedule = [{ start: "2026-09-01", finish: "2026-09-30", plannedValue: 1000, durationHours: 0 }, { start: "2026-10-01", finish: "2026-11-30", plannedValue: 3000, durationHours: 0 }];
    const [sep, oct, nov] = plannedCurve(schedule, ["2026-09-30", "2026-10-31", "2026-11-30"]);
    expect(sep).toBe(25);
    expect(oct).toBeCloseTo(((1000 + 3000 * (31 / 61)) / 4000) * 100, 3);
    expect(nov).toBe(100);
    expect(plannedCurve(schedule, ["2026-08-31"])).toEqual([0]);
  });

  it("without any planned value the schedule is weighed by duration; with nothing to weigh the line is absent (null), never invented", () => {
    expect(plannedCurve([{ start: "2026-09-01", finish: "2026-09-10", plannedValue: 0, durationHours: 80 }, { start: "2026-09-11", finish: "2026-09-20", plannedValue: 0, durationHours: 240 }], ["2026-09-10"])).toEqual([25]);
    expect(plannedCurve([], ["2026-09-30"])).toEqual([null]);
  });

  it("the actual line: weight × villas first completed by the date ÷ villas of the project", () => {
    const firsts = [{ activityId: "wall", date: "2026-10-05" }, { activityId: "wall", date: "2026-10-20" }, { activityId: "slab", date: "2026-11-02" }];
    expect(actualCurve(firsts, new Map([["wall", 60], ["slab", 40]]), 10, ["2026-09-30", "2026-10-31", "2026-11-30"])).toEqual([0, 12, 16]);
    expect(actualCurve(firsts, new Map(), 0, ["2026-10-31"])).toEqual([null]);
  });

  it("milestones at the month's end: done, done late, late, due this month, ahead", () => {
    const states = milestoneStates([
      { code: "M1", name: "a", plannedDate: "2026-10-10", actualDate: "2026-10-08" },
      { code: "M2", name: "b", plannedDate: "2026-10-10", actualDate: "2026-10-15" },
      { code: "M3", name: "c", plannedDate: "2026-09-20", actualDate: null },
      { code: "M4", name: "d", plannedDate: "2026-10-25", actualDate: null },
      { code: "M5", name: "e", plannedDate: "2026-12-01", actualDate: "2026-12-02" }, // done after the month: not done yet at its end
    ], "2026-10-01", "2026-10-31");
    expect(states.map(s => [s.code, s.state, s.varianceDays, s.actualDate])).toEqual([["M1", "done", -2, "2026-10-08"], ["M2", "done_late", 5, "2026-10-15"], ["M3", "late", 41, null], ["M4", "due_this_month", null, null], ["M5", "ahead", null, null]]);
  });
  // owner's order 16-12: the curve uses the platform's one planned-value rule (server/domain/plannedValue.ts)
  it("with a P6 calendar the value is spread over its working days: a weekend and a holiday add nothing to the curve", () => {
    const calendar = parseP6Calendar(SYNTHETIC_CALENDAR)!; // Sunday–Thursday 8 h, Friday and Saturday off, holiday Tuesday 10 March 2026, 4 h on Wednesday 11 March
    // 1 March (Sunday) 08:00 → 12 March (Thursday) 17:00: Sun–Thu 40 h, Sun–Mon 16 h, the holiday 0, Wednesday 4 h, Thursday 8 h = 68 h
    const task = { start: "2026-03-01T08:00:00Z", finish: "2026-03-12T17:00:00Z", plannedValue: 680, durationHours: 0 };
    expect(plannedCurve([{ ...task, calendar }], ["2026-03-05", "2026-03-07", "2026-03-10", "2026-03-11"])).toEqual([58.8235, 58.8235, 82.3529, 88.2353]); // 40, 40, 56, 60 of 68 h
    // the same activity without a calendar: calendar time, so Friday and Saturday carry value
    const [thursday, saturday] = plannedCurve([task], ["2026-03-05", "2026-03-07"]);
    expect(saturday!).toBeGreaterThan(thursday!);
  });

  it("an activity at its planned instants: the curve at a date is the value at that date's 24:00, the same figure as the PV of the boards", () => {
    const task = { start: "2026-10-01T08:00:00Z", finish: "2026-11-30T17:00:00Z", plannedValue: 3000, durationHours: 0 };
    const elapsed = (Date.parse("2026-11-01T00:00:00Z") - Date.parse(task.start)) / (Date.parse(task.finish) - Date.parse(task.start));
    expect(plannedCurve([task], ["2026-10-31"])[0]).toBeCloseTo(elapsed * 100, 3);
  });

  it("NEGATIVE: an activity whose finish is before its start, or whose dates cannot be read, weighs nothing (never NaN)", () => {
    expect(plannedCurve([{ start: "2026-03-10", finish: "2026-03-01", plannedValue: 100, durationHours: 0 }], ["2026-03-31"])).toEqual([null]);
    expect(plannedCurve([{ start: "soon", finish: "2026-03-01", plannedValue: 100, durationHours: 0 }, { start: "2026-03-01", finish: "2026-03-02", plannedValue: 100, durationHours: 0 }], ["2026-03-01"])).toEqual([50]);
  });
});
