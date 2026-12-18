import { scheduleClockOf } from "./plannedValue";
import { describe, expect, it } from "vitest";
import { calculateOperationalEvm } from "./operationalEvm";
import { SYNTHETIC_CALENDAR } from "./workingCalendarFixture";

describe("calculateOperationalEvm", () => {
  it("يجمع PV وEV وAC وBAC من مصادر تشغيلية محددة وقابلة للتتبع", () => {
    const result = calculateOperationalEvm({
      periodAt: new Date("2026-08-10T00:00:00.000Z"),
      activities: [
        { plannedValue: "100", plannedStartAt: new Date("2026-08-01T00:00:00.000Z"), plannedFinishAt: new Date("2026-08-11T00:00:00.000Z") },
        { plannedValue: "40", plannedStartAt: null, plannedFinishAt: null },
      ],
      budgets: [{ currentAmount: "200" }],
      costs: [
        { amount: "80", status: "posted", entryType: "actual", incurredAt: new Date("2026-08-09T00:00:00.000Z") },
        { amount: "10", status: "draft", entryType: "actual", incurredAt: new Date("2026-08-09T00:00:00.000Z") },
      ],
      wbs: [{ id: "wbs-1", plannedValue: "100" }, { id: "wbs-2", plannedValue: "100" }],
      progress: [
        { wbsItemId: "wbs-1", progressPercent: "25", status: "submitted", measuredAt: new Date("2026-08-08T00:00:00.000Z") },
        { wbsItemId: "wbs-1", progressPercent: "50", status: "submitted", measuredAt: new Date("2026-08-09T00:00:00.000Z") },
        { wbsItemId: "wbs-2", progressPercent: "100", status: "draft", measuredAt: new Date("2026-08-09T00:00:00.000Z") },
      ],
      eacMethod: "ac_plus_remaining",
    });

    expect(result).toMatchObject({ pv: 90, ev: 50, ac: 80, bac: 200, cv: -30, sv: -40, eac: 230, etc: 150, vac: -30 });
    expect(result.sources).toEqual({ scheduledActivities: 1, scheduledActivityValue: 100, budgetLines: 1, postedActualCostEntries: 1, latestSubmittedProgressEntries: 1, wbsItemsWithProgress: 1 });
  });

  it("لا ينسب قيمة إلى مصدر غير موجود ويعطي EVM صفريًا مع طريقة EAC صالحة", () => {
    const result = calculateOperationalEvm({ periodAt: new Date("2026-08-10T00:00:00.000Z"), activities: [], budgets: [], costs: [], wbs: [], progress: [], eacMethod: "ac_plus_remaining" });

    expect(result).toMatchObject({ pv: 0, ev: 0, ac: 0, bac: 0, eac: 0, etc: 0, vac: 0, cpi: null, spi: null });
    expect(result.sources).toEqual({ scheduledActivities: 0, scheduledActivityValue: 0, budgetLines: 0, postedActualCostEntries: 0, latestSubmittedProgressEntries: 0, wbsItemsWithProgress: 0 });
  });
  // owner's order 16-12: the PV follows each activity's P6 calendar (synthetic: Sunday–Thursday 08–12 and 13–17, Friday and Saturday off)
  const base = { budgets: [{ currentAmount: "1600" }], costs: [], wbs: [], progress: [], eacMethod: "ac_plus_remaining" as const };
  const weekend = { plannedValue: "1600", plannedStartAt: new Date("2026-03-05T08:00:00Z"), plannedFinishAt: new Date("2026-03-08T17:00:00Z") }; // Thursday → Sunday: 16 working hours
  it("PV over the working time of the activity's calendar: on Saturday noon half is planned (Thursday done, Friday and Saturday off)", () => {
    const result = calculateOperationalEvm({ ...base, periodAt: new Date("2026-03-07T12:00:00Z"), activities: [{ ...weekend, calendarId: "cal-1" }], calendars: [{ id: "cal-1", definition: SYNTHETIC_CALENDAR }] });
    expect(result.pv).toBe(800);
  });

  it("NEGATIVE: no calendar, an unknown calendar id or an unreadable definition keeps the calendar-time spread (never a guessed calendar)", () => {
    const calendarTime = 1600 * (52 / 81);
    const at = new Date("2026-03-07T12:00:00Z");
    expect(calculateOperationalEvm({ ...base, periodAt: at, activities: [weekend] }).pv).toBeCloseTo(calendarTime, 8);
    expect(calculateOperationalEvm({ ...base, periodAt: at, activities: [{ ...weekend, calendarId: "cal-x" }], calendars: [{ id: "cal-1", definition: SYNTHETIC_CALENDAR }] }).pv).toBeCloseTo(calendarTime, 8);
    expect(calculateOperationalEvm({ ...base, periodAt: at, activities: [{ ...weekend, calendarId: "cal-1" }], calendars: [{ id: "cal-1", definition: "broken" }] }).pv).toBeCloseTo(calendarTime, 8);
  });

  it("the schedule's clock: a real instant (UTC) reads PV at the Riyadh wall clock the P6 dates are on; costs stay at the real instant", () => {
    // Sunday 8 March 2026, 06:00 UTC = 09:00 in Riyadh: 8 Thursday hours + 1 Sunday hour of 16 → 900. Read at the raw instant (06:00 on the schedule's clock,
    // before Sunday's 08:00) the plan said 800 — the 3-hour offset
    const real = new Date("2026-03-08T06:00:00Z");
    const activities = [{ ...weekend, calendarId: "cal-1" }]; const calendars = [{ id: "cal-1", definition: SYNTHETIC_CALENDAR }];
    expect(calculateOperationalEvm({ ...base, periodAt: real, plannedAt: scheduleClockOf(real), activities, calendars }).pv).toBe(900);
    expect(calculateOperationalEvm({ ...base, periodAt: real, activities, calendars }).pv).toBe(800); // NEGATIVE: a period date is used as given
    // a cost incurred at 07:00 UTC (10:00 Riyadh) is after the real now and not counted, whatever the schedule's clock says
    const costs = [{ amount: "50", status: "posted", entryType: "actual", incurredAt: new Date("2026-03-08T07:00:00Z") }];
    expect(calculateOperationalEvm({ ...base, costs, periodAt: real, plannedAt: scheduleClockOf(real), activities, calendars }).ac).toBe(0);
  });
});
