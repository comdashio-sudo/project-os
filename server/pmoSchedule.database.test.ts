import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-103: the PMO board's schedule comparison (dashboards.pmoSchedule) on a real database, through the real router, as the restricted application
// role (RLS exercised). Two companies; in company A two projects — one with a baseline, a newer schedule, milestones, float and an EVM snapshot, one
// with nothing — and three readers: the executive and the PMO (company-wide) and the project manager (one project). Synthetic data only.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-103: the PMO schedule comparison per project", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client; let bare: string;
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000);

  async function seedSchedule(fixture: Fixture, projectId: string, slip: number) {
    const t = fixture.tenantId;
    const ids = { A: randomUUID(), B: randomUUID(), M: randomUUID() };
    const rows: Array<[string, string, string, string, string | null, Date, Date, number | null]> = [
      [ids.A, "A100", "الحفر (عرض)", "completed", "TT_Task", day(-60), day(-30), 40],
      [ids.B, "A200", "الصب (عرض)", "in_progress", "TT_Task", day(-20), day(20 + slip), 0],
      [ids.M, "M900", "تسليم المرحلة (عرض)", "not_started", "TT_Mile", day(20 + slip), day(20 + slip), 0],
    ];
    for (const [id, code, name, status, taskType, start, finish, float] of rows) {
      await client.query("INSERT INTO activities (id, tenant_id, project_id, code, name, status, task_type, planned_start_at, planned_finish_at, actual_finish_at, total_float_hours) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
        [id, t, projectId, code, name, status, taskType, start, finish, status === "completed" ? day(-29) : null, float]);
    }
    // the baseline promised A200 and the milestone at day +20; the newer (current) schedule's data date is 3 days ago
    const baseline = randomUUID(); const current = randomUUID();
    await client.query("INSERT INTO schedule_snapshots (id, tenant_id, project_id, source, data_date, is_baseline, activity_count, created_by_user_id, created_at) VALUES ($1,$2,$3,'xer',$4,true,3,$5, now() - interval '40 days'), ($6,$2,$3,'xer',$7,false,3,$5, now())",
      [baseline, t, projectId, day(-40), fixture.owner.id, current, day(-3)]);
    for (const [activityId, code, finish] of [[ids.A, "A100", day(-30)], [ids.B, "A200", day(20)], [ids.M, "M900", day(20)]] as const) {
      await client.query("INSERT INTO schedule_snapshot_activities (id, tenant_id, project_id, snapshot_id, activity_id, code, planned_finish_at, status) VALUES ($1,$2,$3,$4,$5,$6,$7,'not_started')", [randomUUID(), t, projectId, baseline, activityId, code, finish]);
    }
    await client.query("INSERT INTO evm_snapshots (id, tenant_id, project_id, period_at, pv, ev, ac, bac, cv, sv, cpi, spi, eac, etc, vac, eac_method) VALUES ($1,$2,$3,$4,500,450,600,1000,-150,-50,0.75,0.9,1333,733,-333,'bac_over_cpi')",
      [randomUUID(), t, projectId, day(-3)]);
  }

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q103a" }); b = await createRoleFixture({ label: "q103b" });
    bare = randomUUID();
    await client.query("INSERT INTO projects (id, tenant_id, code, name, project_type, currency, status) SELECT $1, tenant_id, 'Q103-BARE', 'مشروع بلا جدول (عرض)', project_type, currency, status FROM projects WHERE id = $2", [bare, a.projectId]);
    await seedSchedule(a, a.projectId, 10);
    await seedSchedule(b, b.projectId, 99);
  });
  afterAll(async () => {
    for (const fixture of [a, b]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM audit_logs WHERE tenant_id = $1", [fixture.tenantId]).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("POSITIVE: baseline against current, forecast, data date, milestone, critical path and SPI/CPI come from the project's own rows", async () => {
    const answer = await a.callerFor(a.people.pmo).dashboards.pmoSchedule({ tenantId: a.tenantId });
    const row = answer.projects.find(project => project.projectId === a.projectId)!;
    expect(row).toMatchObject({ hasBaseline: true, activities: 3, completedActivities: 1, stale: false, dataAgeDays: 3 });
    expect(row.finish.currentVsBaselineDays).toBe(10);
    expect(row.finish.forecastSource).toBe("current_schedule");
    expect(row.milestones).toMatchObject({ total: 1, late: 1 });
    expect(row.milestones.rows[0]).toMatchObject({ code: "M900", state: "late", varianceDays: 10 });
    // A200 and the milestone are open with float 0; A100 is complete
    expect(row.criticalPath.count).toBe(2);
    expect(row.criticalPath.named.map(item => item.code)).toEqual(["A200", "M900"]);
    expect(row.spi).toEqual({ value: 0.9, reason: null });
    expect(row.cpi).toEqual({ value: 0.75, reason: null });
    // no amount of money in the answer: only ratios
    expect(JSON.stringify(row)).not.toMatch(/"(pv|ev|ac|bac|eac|vac)"/);
  });

  it("CONFLICT (batch 4): the project's own forecast disagrees with the current schedule → the answer carries both and the difference in days", async () => {
    await client.query("UPDATE projects SET forecast_finish_at = (SELECT max(planned_finish_at) FROM activities WHERE project_id = $1) + interval '7 days' WHERE id = $1", [a.projectId]);
    try {
      const row = (await a.callerFor(a.people.pmo).dashboards.pmoSchedule({ tenantId: a.tenantId })).projects.find(project => project.projectId === a.projectId)!;
      expect(row.finish).toMatchObject({ forecastSource: "project_forecast", forecastConflictDays: 7 });
      expect(new Date(row.finish.forecast!).getTime() - new Date(row.finish.current!).getTime()).toBe(7 * 86_400_000);
    } finally {
      await client.query("UPDATE projects SET forecast_finish_at = NULL WHERE id = $1", [a.projectId]);
    }
    const agreeing = (await a.callerFor(a.people.pmo).dashboards.pmoSchedule({ tenantId: a.tenantId })).projects.find(project => project.projectId === a.projectId)!;
    expect(agreeing.finish.forecastConflictDays).toBeNull();
  });

  it("NEGATIVE: a project with no schedule and no EVM answers «not available» with the reason — never 0", async () => {
    const answer = await a.callerFor(a.people.pmo).dashboards.pmoSchedule({ tenantId: a.tenantId });
    const row = answer.projects.find(project => project.projectId === bare)!;
    expect(row).toMatchObject({ hasBaseline: false, dataDate: null, activities: 0, finish: { baseline: null, current: null, forecast: null, forecastVsBaselineDays: null }, progress: { plannedToDate: null, actual: null, variance: null } });
    expect(row.spi).toEqual({ value: null, reason: "no_evm_snapshot" });
    expect(row.criticalPath).toEqual({ count: null, named: [], reason: "no_schedule" });
    // the slipped project first, the one with no comparison after it
    expect(answer.projects.map(project => project.projectId).indexOf(a.projectId)).toBeLessThan(answer.projects.map(project => project.projectId).indexOf(bare));
  });

  it("ISOLATION: the executive and the PMO (company-wide) see both projects; the project manager only their project; another company's project never appears; an outsider is refused", async () => {
    for (const role of ["executive", "pmo"] as const) {
      const ids = (await a.callerFor(a.people[role]).dashboards.pmoSchedule({ tenantId: a.tenantId })).projects.map(project => project.projectId);
      expect(ids.sort()).toEqual([a.projectId, bare].sort());
    }
    const pm = (await a.callerFor(a.people.pm).dashboards.pmoSchedule({ tenantId: a.tenantId })).projects.map(project => project.projectId);
    expect(pm).toEqual([a.projectId]);
    const owner = (await a.asOwner.dashboards.pmoSchedule({ tenantId: a.tenantId })).projects.map(project => project.projectId);
    expect(owner).not.toContain(b.projectId);
    // company B's owner reads company A: refused, not an empty board
    await expect(b.asOwner.dashboards.pmoSchedule({ tenantId: a.tenantId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    // and B's own board holds only B's project, with B's slip (99 days), not A's
    const own = await b.asOwner.dashboards.pmoSchedule({ tenantId: b.tenantId });
    expect(own.projects.map(project => project.projectId)).toEqual([b.projectId]);
    expect(own.projects[0].finish.currentVsBaselineDays).toBe(99);
  });
});
