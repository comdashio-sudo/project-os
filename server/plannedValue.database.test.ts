import pg from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb, runWithDbContext } from "./_core/database";
import { SYNTHETIC_CALENDAR } from "./domain/workingCalendarFixture";
import { DEFAULT_EAC_METHOD, liveEvm, loadProfitabilityRows } from "./profitability";
import { loadWorkingCalendars } from "./scheduleCalendarLoad";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Owner's order 16-12 on the test database, as the restricted application role (RLS applies): the PV of the boards (live EVM) and the monthly S-curve read each
// activity's P6 calendar through activities.calendar_id → schedule_calendars.definition, of the company's own project only, and give the SAME planned figure
// for the same instant. Synthetic data only: the calendar of workingCalendarFixture.ts (Sunday–Thursday 8 h, Friday and Saturday off).
const uuid = () => crypto.randomUUID();
const as = (tenantIds: string[]) => ({ userId: null, tenantIds, system: false });

describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("planned value over the P6 calendar (owner's order 16-12)", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let owner: pg.Client;
  const calA = uuid(), calB = uuid(), calBroken = uuid();

  beforeAll(async () => {
    owner = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await owner.connect();
    a = await createRoleFixture({ label: "pv-cal-a" }); b = await createRoleFixture({ label: "pv-cal-b" });
    const q = (text: string, values: unknown[]) => owner.query(text, values);
    await q("INSERT INTO schedule_calendars (id, tenant_id, project_id, external_id, name, definition) VALUES ($1,$2,$3,'C1','Five-day',$4), ($5,$6,$7,'C1','Five-day',$4), ($8,$2,$3,'C2','Unreadable','not a calendar')",
      [calA, a.tenantId, a.projectId, SYNTHETIC_CALENDAR, calB, b.tenantId, b.projectId, calBroken]);
    // three tasks of 1,600 each, Thursday 26 March 08:00 → Sunday 5 April 2026 17:00: on the five-day calendar 32 working hours in March and 24 in April.
    // X has the five-day calendar; Y a calendar whose definition cannot be read (calendar time, never a guessed calendar); Z none (calendar time).
    // (An activity cannot name another project's calendar: the database refuses it, ACTIVITY_CALENDAR_CROSS_PROJECT — asserted below.)
    const act = (code: string, calendarId: string | null) => q("INSERT INTO activities (id, tenant_id, project_id, code, name, external_id, task_type, planned_start_at, planned_finish_at, planned_value, duration_hours, calendar_id) VALUES ($1,$2,$3,$4,$4,$5,'TT_Task','2026-03-26T08:00:00Z','2026-04-05T17:00:00Z',1600,56,$6)",
      [uuid(), a.tenantId, a.projectId, code, `x-${code}`, calendarId]);
    await act("X", calA); await act("Y", calBroken); await act("Z", null);
    await q("INSERT INTO budget_lines (id, tenant_id, project_id, cost_code, original_amount, current_amount) VALUES ($1,$2,$3,'B1',4800,4800)", [uuid(), a.tenantId, a.projectId]);
  });
  afterAll(async () => { await owner.end(); });

  const calendarShare = 32 / 56;                           // X: 26, 29, 30, 31 March of 26 March → 5 April (Fridays and Saturdays off)
  const calendarTime = (136) / (249);                      // Y, Z: 1 April 00:00 − 26 March 08:00 = 136 h of 249 h
  const expectedPv = 1600 * calendarShare + 2 * 1600 * calendarTime;

  it("the loader returns the company's own calendars only; another company's are not read, by filter or by RLS", async () => {
    const db = (await getDb())!;
    await runWithDbContext(as([a.tenantId]), async () => {
      const own = await loadWorkingCalendars(db, a.tenantId, [a.projectId]);
      expect([...own.keys()].sort()).toEqual([calA, calBroken].sort());
      expect(own.get(calA)?.week.map(day => day.length)).toEqual([2, 2, 2, 2, 2, 0, 0]);
      expect(own.get(calBroken)).toBeNull();
      expect(own.has(calB)).toBe(false);
      // NEGATIVE: the other company's project under this company's filter, and the other company's filter under this company's context: nothing
      expect((await loadWorkingCalendars(db, a.tenantId, [b.projectId])).size).toBe(0);
      expect((await loadWorkingCalendars(db, b.tenantId, [b.projectId])).size).toBe(0);
    });
  });

  it("NEGATIVE: an activity naming another company's calendar is refused by the database", async () => {
    await expect(owner.query("INSERT INTO activities (id, tenant_id, project_id, code, name, planned_value, calendar_id) VALUES ($1,$2,$3,'FOREIGN','FOREIGN',1,$4)", [uuid(), a.tenantId, a.projectId, calB]))
      .rejects.toThrow(/ACTIVITY_CALENDAR_CROSS_PROJECT/);
  });

  it("the boards' PV spreads X over its calendar's working time, and Y (unreadable calendar) and Z (none) over calendar time", async () => {
    const db = (await getDb())!;
    const live = await runWithDbContext(as([a.tenantId]), async () => liveEvm(await loadProfitabilityRows(db, { tenantId: a.tenantId, projectId: a.projectId }), new Date("2026-03-31T21:00:00Z"), DEFAULT_EAC_METHOD)) // midnight in Riyadh (UTC+3): the real instant the month end on the schedule's clock is);
    expect("error" in live).toBe(false);
    if ("error" in live) return;
    expect(live.pv).toBeCloseTo(expectedPv, 6);
    expect(live.bac).toBe(4800);
  });

  it("the monthly S-curve gives the same planned figure as the PV at the end of March (one rule for both)", async () => {
    const report = await a.callerFor(a.people.pm).reportPeriods.monthly({ tenantId: a.tenantId, projectId: a.projectId, month: "2026-03" });
    const march = report.sCurve.points.find(point => point.month === "2026-03")!;
    expect(march.planned).toBeCloseTo((expectedPv / 4800) * 100, 3);
    // NEGATIVE: the old whole-day calendar-day curve would have said (6 of 11 days) for all three — a different figure from the PV
    expect(march.planned).not.toBeCloseTo((6 / 11) * 100, 1);
  });
});
