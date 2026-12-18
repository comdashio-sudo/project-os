import { describe, expect, it } from "vitest";
import { instantOf, plannedShareAt, plannedValueAt, plannedValuesAt, scheduleClockOf, SCHEDULE_UTC_OFFSET_MS } from "./plannedValue";
import { parseP6Calendar } from "./workingCalendar";
import { SYNTHETIC_CALENDAR } from "./workingCalendarFixture";

// Owner's order 16-12: the platform's one planned-value rule, on the synthetic calendar of workingCalendar.test.ts (Sunday–Thursday 08–12 and 13–17, a holiday
// on Tuesday 10 March 2026, a 4-hour day on Wednesday 11 March 2026). Invented values only.
const t = (iso: string) => Date.parse(`${iso}Z`);
const calendar = parseP6Calendar(SYNTHETIC_CALENDAR)!;

describe("planned value over the working time of the activity's calendar (owner's order 16-12)", () => {
  it("a partial first and last day: Sunday 13:00 → Tuesday 12:00 is 4 + 8 + 4 hours; at Monday's close 12 of 16 are planned", () => {
    const span = { start: t("2026-03-01T13:00:00"), finish: t("2026-03-03T12:00:00"), calendar };
    expect(plannedShareAt(span, t("2026-03-01T17:00:00"))).toBe(0.25);
    expect(plannedShareAt(span, t("2026-03-02T17:00:00"))).toBe(0.75);
    expect(plannedShareAt(span, t("2026-03-02T23:00:00"))).toBe(0.75); // the night adds nothing
  });

  it("a weekend and a holiday carry no planned value; the calendar-time rule (no calendar) would spread value over them", () => {
    const weekend = { start: t("2026-03-05T08:00:00"), finish: t("2026-03-08T17:00:00"), calendar };
    expect(plannedShareAt(weekend, t("2026-03-07T12:00:00"))).toBe(0.5); // Thursday done, Friday and Saturday nothing
    expect(plannedShareAt({ ...weekend, calendar: null }, t("2026-03-07T12:00:00"))).toBeCloseTo(52 / 81, 10);
    const holiday = { start: t("2026-03-09T08:00:00"), finish: t("2026-03-12T17:00:00"), calendar }; // 8 + 0 + 4 + 8 hours
    expect(plannedShareAt(holiday, t("2026-03-11T00:00:00"))).toBe(8 / 20);
    expect(plannedShareAt(holiday, t("2026-03-11T12:00:00"))).toBe(12 / 20);
    expect(plannedShareAt({ ...holiday, calendar: null }, t("2026-03-11T00:00:00"))).toBeCloseTo(40 / 81, 10);
  });

  it("0 before the start, all from the finish on; a zero-length activity is 0 then all", () => {
    const span = { start: t("2026-03-01T08:00:00"), finish: t("2026-03-02T17:00:00"), calendar };
    expect(plannedShareAt(span, t("2026-02-28T12:00:00"))).toBe(0);
    expect(plannedShareAt(span, t("2026-03-01T08:00:00"))).toBe(0);
    expect(plannedShareAt(span, t("2026-03-02T17:00:00"))).toBe(1);
    expect(plannedShareAt(span, t("2027-01-01T00:00:00"))).toBe(1);
    const milestone = { start: t("2026-03-02T17:00:00"), finish: t("2026-03-02T17:00:00"), calendar };
    expect([plannedShareAt(milestone, t("2026-03-02T16:59:00")), plannedShareAt(milestone, t("2026-03-02T17:00:00"))]).toEqual([0, 1]);
  });

  it("NEGATIVE: an activity with no working minute in its span (all on the holiday) falls back to calendar time, never a division by zero", () => {
    const onHoliday = { start: t("2026-03-10T08:00:00"), finish: t("2026-03-10T16:00:00"), calendar };
    expect(plannedShareAt(onHoliday, t("2026-03-10T12:00:00"))).toBe(0.5);
    expect(Number.isFinite(plannedShareAt(onHoliday, t("2026-03-10T09:00:00")))).toBe(true);
  });

  it("a date alone is a whole day: its 00:00 as a start, its 24:00 as a finish or an «as of» date; an instant is kept as it is", () => {
    expect(instantOf("2026-03-01", "start")).toBe(t("2026-03-01T00:00:00"));
    expect(instantOf("2026-03-01", "end")).toBe(t("2026-03-02T00:00:00"));
    expect(instantOf("2026-03-01T08:00:00Z", "end")).toBe(t("2026-03-01T08:00:00"));
    expect(instantOf(new Date(t("2026-03-01T08:00:00")), "start")).toBe(t("2026-03-01T08:00:00"));
    expect(Number.isNaN(instantOf("not a date", "start"))).toBe(true);
  });

  it("the value at a date and the curve: Σ value × share, the same figure whichever is asked", () => {
    const spans = [
      { value: 1600, start: t("2026-03-01T13:00:00"), finish: t("2026-03-03T12:00:00"), calendar },
      { value: 900, start: t("2026-03-01T08:00:00"), finish: t("2026-03-10T08:00:00"), calendar: null },
    ];
    const at = t("2026-03-02T17:00:00");
    expect(plannedValueAt(spans, at)).toBeCloseTo(1600 * 0.75 + 900 * (33 / 216), 8);
    expect(plannedValuesAt(spans, [t("2026-02-01T00:00:00"), at, t("2026-04-01T00:00:00")])).toEqual([0, plannedValueAt(spans, at), 2500]);
  });
});

describe("the schedule's clock: P6 dates are Riyadh wall-clock stored as UTC, «now» is real UTC", () => {
  it("moves a real instant 3 hours ahead (UTC+3 all year, no daylight saving): summer and winter alike", () => {
    expect(SCHEDULE_UTC_OFFSET_MS).toBe(3 * 3_600_000);
    expect(scheduleClockOf(new Date("2026-01-15T05:00:00Z")).toISOString()).toBe("2026-01-15T08:00:00.000Z");
    expect(scheduleClockOf(new Date("2026-07-15T21:30:00Z")).toISOString()).toBe("2026-07-16T00:30:00.000Z"); // past midnight in Riyadh: the next day
  });

  it("POSITIVE: at 05:00 UTC (08:00 Riyadh) a Sunday 08:00–17:00 activity has just started; at 14:00 UTC (17:00 Riyadh) it is done", () => {
    const span = { start: t("2026-03-01T08:00:00"), finish: t("2026-03-01T17:00:00"), calendar };
    expect(plannedShareAt(span, scheduleClockOf(new Date("2026-03-01T06:00:00Z")).getTime())).toBe(60 / 480);
    expect(plannedShareAt(span, scheduleClockOf(new Date("2026-03-01T14:00:00Z")).getTime())).toBe(1);
    // NEGATIVE (the old reading): the raw real instant said nothing planned at 09:00 Riyadh, and 6 of 8 hours at its end
    expect(plannedShareAt(span, Date.parse("2026-03-01T06:00:00Z"))).toBe(0);
    expect(plannedShareAt(span, Date.parse("2026-03-01T14:00:00Z"))).toBe(300 / 480);
  });
});
