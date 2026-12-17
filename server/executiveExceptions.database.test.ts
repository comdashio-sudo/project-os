import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { getExecutiveExceptions } from "./executiveExceptions";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-102 (batch 4): the executive's «waiting on management» (dashboards.executiveExceptions) on a real database, through the real router, as the
// restricted application role (RLS exercised). Company A: one project with a baseline and a newer schedule that slipped 10 days, an open decision and
// a decided one; one project with no schedule and a high risk. Company B: its own project and decision. Synthetic data only.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-102: the executive's exceptions and delay in days", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client; let bare: string; let current: string;
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000);

  async function seedSchedule(fixture: Fixture, projectId: string, slip: number) {
    const t = fixture.tenantId;
    const ids = { A: randomUUID(), B: randomUUID() };
    await client.query("INSERT INTO activities (id, tenant_id, project_id, code, name, status, task_type, planned_start_at, planned_finish_at) VALUES ($1,$2,$3,'A100','الحفر (عرض)','completed','TT_Task',$4,$5), ($6,$2,$3,'A200','الصب (عرض)','in_progress','TT_Task',$7,$8)",
      [ids.A, t, projectId, day(-60), day(-30), ids.B, day(-20), day(20 + slip)]);
    const baseline = randomUUID(); const latest = randomUUID();
    await client.query("INSERT INTO schedule_snapshots (id, tenant_id, project_id, source, data_date, is_baseline, activity_count, created_by_user_id, created_at) VALUES ($1,$2,$3,'xer',$4,true,2,$5, now() - interval '40 days'), ($6,$2,$3,'xer',$7,false,2,$5, now())",
      [baseline, t, projectId, day(-40), fixture.owner.id, latest, day(-3)]);
    for (const [activityId, finish] of [[ids.A, day(-30)], [ids.B, day(20)]] as const) {
      await client.query("INSERT INTO schedule_snapshot_activities (id, tenant_id, project_id, snapshot_id, activity_id, code, planned_finish_at, status) VALUES ($1,$2,$3,$4,$5,'X',$6,'not_started')", [randomUUID(), t, projectId, baseline, activityId, finish]);
    }
    return latest;
  }
  const decision = (fixture: Fixture, projectId: string, problem: string, status: string, days: number | null) =>
    client.query("INSERT INTO decisions (id, tenant_id, project_id, problem, options, status, schedule_impact_days, cost_impact) VALUES ($1,$2,$3,$4,'A or B',$5,$6,1000)", [randomUUID(), fixture.tenantId, projectId, problem, status, days]);

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q102ea" }); b = await createRoleFixture({ label: "q102eb" });
    bare = randomUUID();
    await client.query("INSERT INTO projects (id, tenant_id, code, name, project_type, currency, status) SELECT $1, tenant_id, 'Q102-BARE', 'مشروع بلا جدول (عرض)', project_type, currency, status FROM projects WHERE id = $2", [bare, a.projectId]);
    current = await seedSchedule(a, a.projectId, 10);
    await seedSchedule(b, b.projectId, 99);
    await decision(a, a.projectId, "Approve recovery crew (demo)", "submitted", 5);
    await decision(a, a.projectId, "Already decided (demo)", "approved", 50);
    await decision(b, b.projectId, "Company B decision (demo)", "submitted", 3);
    await client.query("INSERT INTO risks (id, tenant_id, project_id, code, title, probability, severity, status) VALUES ($1,$2,$3,'R-1','Supplier failure (demo)',5,4,'open')", [randomUUID(), a.tenantId, bare]);
  });
  afterAll(async () => {
    for (const fixture of [a, b]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM audit_logs WHERE tenant_id = $1", [fixture.tenantId]).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("FULL: the delay in days from the schedule with its source; no schedule is «not available»; the items ranked critical, then impact days", async () => {
    const answer = await a.callerFor(a.people.executive).dashboards.executiveExceptions({ tenantId: a.tenantId });
    expect(answer.failed).toEqual([]);
    expect(answer.projectCount).toBe(2);
    expect(answer.delays!.find(row => row.projectId === a.projectId)).toMatchObject({ state: "late", days: 10, forecastSource: "current_schedule", stale: false, dataAgeDays: 3 });
    expect(answer.delays!.find(row => row.projectId === bare)).toMatchObject({ state: "unavailable", days: null, reason: "no_schedule" });
    expect(answer.items.map(item => item.kind)).toEqual(["risk", "delay", "decision"]);
    expect(answer.items.find(item => item.kind === "decision")).toMatchObject({ detail: "Approve recovery crew (demo)", impactDays: 5 });
    expect(JSON.stringify(answer)).not.toContain("Already decided");
  });

  it("Q-102 batch 8 TOP RISKS: the open risks of the executive's scope, exposure = probability × severity with its parts, the register count beside them", async () => {
    const answer = await a.callerFor(a.people.executive).dashboards.executiveExceptions({ tenantId: a.tenantId });
    expect(answer.topRisks).toMatchObject({ recorded: 1, open: 1 });
    expect(answer.topRisks!.items).toHaveLength(1);
    expect(answer.topRisks!.items[0]).toMatchObject({ code: "R-1", projectId: bare, projectCode: "Q102-BARE", probability: 5, severity: 4, exposure: 20, residualExposure: null, residualConflict: false, hasOwner: false, stale: false });
  });

  it("Q-102 batch 8 STALE and CONFLICT: a risk unchanged for 40 days is marked with its age; a residual above the inherent exposure is flagged, both kept", async () => {
    // inserted with its age (an UPDATE would stamp updated_at = now()); removed afterwards — the isolated test database only
    const old = randomUUID();
    await client.query("INSERT INTO risks (id, tenant_id, project_id, code, title, probability, severity, residual_probability, residual_severity, status, updated_at) VALUES ($1,$2,$3,'R-OLD','Old odd risk (demo)',5,4,5,5,'open', now() - interval '40 days')", [old, a.tenantId, a.projectId]);
    try {
      const top = (await a.callerFor(a.people.executive).dashboards.executiveExceptions({ tenantId: a.tenantId })).topRisks!;
      expect(top).toMatchObject({ recorded: 2, open: 2 });
      expect(top.items.find(item => item.code === "R-OLD")).toMatchObject({ stale: true, ageDays: 40, exposure: 20, residualExposure: 25, residualConflict: true });
    } finally {
      await client.query("DELETE FROM risks WHERE id = $1", [old]);
    }
  });

  it("CONFLICT: the project's own forecast disagrees with the schedule → both differences, no single delay, and an item asking which", async () => {
    await client.query("UPDATE projects SET forecast_finish_at = (SELECT max(planned_finish_at) FROM activities WHERE project_id = $1) + interval '7 days' WHERE id = $1", [a.projectId]);
    try {
      const answer = await a.callerFor(a.people.executive).dashboards.executiveExceptions({ tenantId: a.tenantId });
      expect(answer.delays!.find(row => row.projectId === a.projectId)).toMatchObject({ state: "conflict", days: null, conflict: { projectForecastDays: 17, scheduleDays: 10 } });
      expect(answer.items.some(item => item.kind === "forecast_conflict" && item.projectId === a.projectId)).toBe(true);
      expect(answer.items.some(item => item.kind === "delay")).toBe(false);
    } finally {
      await client.query("UPDATE projects SET forecast_finish_at = NULL WHERE id = $1", [a.projectId]);
    }
  });

  it("STALE: a schedule whose data date is 30 days old keeps its delay and is marked stale with its age", async () => {
    await client.query("UPDATE schedule_snapshots SET data_date = now() - interval '30 days' WHERE id = $1", [current]);
    try {
      const row = (await a.callerFor(a.people.executive).dashboards.executiveExceptions({ tenantId: a.tenantId })).delays!.find(item => item.projectId === a.projectId)!;
      expect(row).toMatchObject({ state: "late", days: 10, stale: true, dataAgeDays: 30 });
    } finally {
      await client.query("UPDATE schedule_snapshots SET data_date = now() - interval '3 days' WHERE id = $1", [current]);
    }
  });

  it("SOURCE FAILURE: the schedule source fails → it is named, the decisions and risks are still returned", async () => {
    const answer = await getExecutiveExceptions({ userId: a.people.executive.id, tenantId: a.tenantId, failSource: "schedule" });
    expect(answer.failed).toEqual(["schedule"]);
    expect(answer.delays).toBeNull();
    expect(answer.items.map(item => item.kind)).toEqual(["risk", "decision"]);
    expect(answer.topRisks!.items.map(item => item.code)).toEqual(["R-1"]);
  });

  it("Q-102 batch 8 SOURCE FAILURE: the control records fail → named, the top risks are null (not an empty list), the delays and decisions still returned", async () => {
    const answer = await getExecutiveExceptions({ userId: a.people.executive.id, tenantId: a.tenantId, failSource: "controls" });
    expect(answer.failed).toEqual(["controls"]);
    expect(answer.topRisks).toBeNull();
    expect(answer.delays!.length).toBe(2);
    expect(answer.items.some(item => item.kind === "decision")).toBe(true);
  });

  it("ISOLATION: no executive.read is refused; another company's owner is refused; each company sees only its own rows", async () => {
    await expect(a.callerFor(a.people.pm).dashboards.executiveExceptions({ tenantId: a.tenantId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(b.asOwner.dashboards.executiveExceptions({ tenantId: a.tenantId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const own = await b.asOwner.dashboards.executiveExceptions({ tenantId: b.tenantId });
    expect(own.delays!.map(row => row.projectId)).toEqual([b.projectId]);
    expect(own.delays![0].days).toBe(99);
    expect(JSON.stringify(own)).not.toContain("Approve recovery crew");
    expect(own.topRisks).toEqual({ recorded: 0, open: 0, items: [] });
    expect(JSON.stringify(own)).not.toContain("Supplier failure");
    expect(JSON.stringify(await a.asOwner.dashboards.executiveExceptions({ tenantId: a.tenantId }))).not.toContain("Company B decision");
  });
});
