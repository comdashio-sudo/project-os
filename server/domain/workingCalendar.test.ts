import { describe, expect, it } from "vitest";
import { hoursOn, intervalsOn, parseP6Calendar, workingMinutesBetween } from "./workingCalendar";

import { SYNTHETIC_CALENDAR } from "./workingCalendarFixture";

// The synthetic calendar of workingCalendarFixture.ts: Sunday–Thursday 08–12 and 13–17, Friday and Saturday off, a holiday on Tuesday 10 March 2026, a 4-hour day
// on Wednesday 11 March 2026 (1 March 2026 is a Sunday).
const DAY = 86_400_000;
const t = (iso: string) => Date.parse(`${iso}Z`);

describe("P6 working calendar (owner's order 16-12)", () => {
  const calendar = parseP6Calendar(SYNTHETIC_CALENDAR)!;

  it("reads the week (1 = Sunday … 7 = Saturday), the intervals in either order, a holiday and a day with other hours", () => {
    expect(calendar).not.toBeNull();
    expect([0, 1, 2, 3, 4, 5, 6].map(n => hoursOn(calendar, t("2026-03-01T00:00:00") + n * DAY))).toEqual([8, 8, 8, 8, 8, 0, 0]);
    expect(intervalsOn(calendar, t("2026-03-01T00:00:00"))).toEqual([[480, 720], [780, 1020]]);
    expect(hoursOn(calendar, t("2026-03-10T00:00:00"))).toBe(0); // the holiday (a Tuesday)
    expect(hoursOn(calendar, t("2026-03-11T00:00:00"))).toBe(4); // the short day
    expect(hoursOn(calendar, t("2026-03-17T00:00:00"))).toBe(8); // the next Tuesday is an ordinary day
  });

  it("counts working minutes between instants: inside a day, across the lunch break, across a weekend, a holiday and a short day", () => {
    expect(workingMinutesBetween(calendar, t("2026-03-01T08:00:00"), t("2026-03-01T17:00:00"))).toBe(480);
    expect(workingMinutesBetween(calendar, t("2026-03-01T10:00:00"), t("2026-03-01T14:00:00"))).toBe(180); // 10–12 and 13–14
    expect(workingMinutesBetween(calendar, t("2026-03-05T13:00:00"), t("2026-03-08T12:00:00"))).toBe(480); // Thursday afternoon + Sunday morning
    expect(workingMinutesBetween(calendar, t("2026-03-09T08:00:00"), t("2026-03-12T17:00:00"))).toBe((8 + 0 + 4 + 8) * 60);
    expect(workingMinutesBetween(calendar, t("2026-03-06T00:00:00"), t("2026-03-08T00:00:00"))).toBe(0); // Friday and Saturday
  });

  it("NEGATIVE: an end not after its start is 0, never negative", () => {
    expect(workingMinutesBetween(calendar, t("2026-03-02T12:00:00"), t("2026-03-02T09:00:00"))).toBe(0);
    expect(workingMinutesBetween(calendar, t("2026-03-02T12:00:00"), t("2026-03-02T12:00:00"))).toBe(0);
  });

  it("the running total gives the same minutes as a day-by-day count over years, before and after the first range asked", () => {
    const fresh = parseP6Calendar(SYNTHETIC_CALENDAR)!;
    const walk = (from: number, to: number) => { let sum = 0; for (let day = from; day < to; day += DAY) sum += hoursOn(fresh, day) * 60; return sum; };
    expect(workingMinutesBetween(fresh, t("2026-03-01T00:00:00"), t("2026-04-01T00:00:00"))).toBe(walk(t("2026-03-01T00:00:00"), t("2026-04-01T00:00:00")));
    expect(workingMinutesBetween(fresh, t("2031-01-01T00:00:00"), t("2034-06-01T00:00:00"))).toBe(walk(t("2031-01-01T00:00:00"), t("2034-06-01T00:00:00")));
    expect(workingMinutesBetween(fresh, t("2020-01-05T00:00:00"), t("2020-01-06T00:00:00"))).toBe(480);
  });

  it("a 24-hour day is written s|00:00|f|00:00: midnight as a finish is the end of the day", () => {
    const allDay = parseP6Calendar("(0||CalendarData()((0||DaysOfWeek()((0||1()((0||0(s|00:00|f|00:00)())))(0||2()())(0||3()())(0||4()())(0||5()())(0||6()())(0||7()())))))")!;
    expect(hoursOn(allDay, t("2026-03-01T00:00:00"))).toBe(24);
    expect(hoursOn(allDay, t("2026-03-02T00:00:00"))).toBe(0);
  });

  it("NEGATIVE: a definition that cannot be read, or a week with no working hour, gives null (the callers keep calendar time; a calendar is never guessed)", () => {
    expect(parseP6Calendar(null)).toBeNull();
    expect(parseP6Calendar("")).toBeNull();
    expect(parseP6Calendar("not a calendar")).toBeNull();
    expect(parseP6Calendar("(0||CalendarData()((0||Exceptions()())))")).toBeNull();
    expect(parseP6Calendar("(0||CalendarData()((0||DaysOfWeek()((0||1()())(0||2()())(0||3()())(0||4()())(0||5()())(0||6()())(0||7()())))))")).toBeNull();
  });
});
