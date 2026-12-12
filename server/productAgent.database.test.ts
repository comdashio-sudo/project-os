import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-104: the in-product analysis agent (agent.ask) on a real database, through the real router, as the restricted application role (RLS exercised).
// Two companies; in company A two projects (one scheduled and slipped by 10 days, one with nothing) and the executive, the PMO and the project manager
// (one project). Synthetic data only. The agent is read-only: the tests also count what it could have written.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-104: the in-product analysis agent", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client; let bare: string;
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000);

  async function seedSchedule(fixture: Fixture, projectId: string, slip: number) {
    const t = fixture.tenantId; const id = randomUUID();
    await client.query("INSERT INTO activities (id, tenant_id, project_id, code, name, status, task_type, planned_start_at, planned_finish_at, total_float_hours) VALUES ($1,$2,$3,'A200','الصب (عرض)','in_progress','TT_Task',$4,$5,0)", [id, t, projectId, day(-20), day(20 + slip)]);
    const baseline = randomUUID(); const current = randomUUID();
    await client.query("INSERT INTO schedule_snapshots (id, tenant_id, project_id, source, data_date, is_baseline, activity_count, created_by_user_id, created_at) VALUES ($1,$2,$3,'xer',$4,true,1,$5, now() - interval '40 days'), ($6,$2,$3,'xer',$7,false,1,$5, now())", [baseline, t, projectId, day(-40), fixture.owner.id, current, day(-3)]);
    await client.query("INSERT INTO schedule_snapshot_activities (id, tenant_id, project_id, snapshot_id, activity_id, code, planned_finish_at, status) VALUES ($1,$2,$3,$4,$5,'A200',$6,'not_started')", [randomUUID(), t, projectId, baseline, id, day(20)]);
  }
  const writes = async (tenantId: string) => {
    const audit = Number((await client.query("SELECT count(*)::int AS n FROM audit_logs WHERE tenant_id = $1", [tenantId])).rows[0].n);
    const acts = (await client.query("SELECT coalesce(sum(extract(epoch FROM updated_at)),0)::text AS s, count(*)::int AS n FROM activities WHERE tenant_id = $1", [tenantId])).rows[0];
    return { audit, acts: `${acts.n}:${acts.s}` };
  };

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q104a" }); b = await createRoleFixture({ label: "q104b" });
    bare = randomUUID();
    await client.query("INSERT INTO projects (id, tenant_id, code, name, project_type, currency, status) SELECT $1, tenant_id, 'Q104-BARE', 'مشروع بلا جدول (عرض)', project_type, currency, status FROM projects WHERE id = $2", [bare, a.projectId]);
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

  it("POSITIVE: «what is late» names the slipped project with its days, its source and data date; the project with no schedule lowers the confidence and is named, not counted as on time", async () => {
    const reply = await a.callerFor(a.people.pmo).agent.ask({ tenantId: a.tenantId, question: "ما المشاريع المتأخرة؟" });
    expect(reply).toMatchObject({ kind: "answer", intent: "schedule_delays", executed: false, headline: { code: "DELAYS_FOUND", count: 1, total: 2 }, sources: [{ id: "dashboards.pmoSchedule" }] });
    expect(reply.items).toHaveLength(1);
    expect(reply.items[0]).toMatchObject({ projectId: a.projectId, kind: "delay_days", value: 10, link: { href: `/pmo/${a.tenantId}` } });
    expect(reply.items[0].asOf).toBeTruthy();
    expect(reply.sources[0].asOf).toBeTruthy();
    // the bare project has no data date and no baseline: confidence is medium and says why
    expect(reply.confidence).toBe("medium");
    expect(reply.confidenceReasons).toEqual(expect.arrayContaining(["NO_DATA_DATE", "MISSING_BASELINE"]));
    expect(JSON.stringify(reply)).not.toMatch(/"(budget|cost|amount|pv|ev|ac|bac)"/);
  });

  it("FRESHNESS: the project with no data date is listed as such; old data is listed with its age and LOWERS the confidence to low when every project's data is old", async () => {
    const all = await a.callerFor(a.people.pmo).agent.ask({ tenantId: a.tenantId, question: "is the data stale" });
    expect(all).toMatchObject({ kind: "answer", intent: "data_freshness", headline: { code: "SOME_OLD", count: 1, total: 2 }, nextStep: "REFRESH_SCHEDULE" });
    expect(all.items[0]).toMatchObject({ projectId: bare, kind: "no_data_date" });
    await client.query("UPDATE schedule_snapshots SET data_date = $1 WHERE project_id = $2 AND is_baseline = false", [day(-40), a.projectId]);
    try {
      const pm = await a.callerFor(a.people.pm).agent.ask({ tenantId: a.tenantId, question: "is the data stale" });
      expect(pm.items.map(item => item.projectId)).toEqual([a.projectId]);
      expect(pm.items[0]).toMatchObject({ kind: "stale", value: 40 });
      expect(pm.confidence).toBe("low");
      expect(pm.confidenceReasons).toContain("ALL_STALE");
    } finally {
      await client.query("UPDATE schedule_snapshots SET data_date = $1 WHERE project_id = $2 AND is_baseline = false", [day(-3), a.projectId]);
    }
  });

  it("EXCEPTIONS: answers from the board's own exceptions, dated now, with its source named; whoever the board refuses, the agent refuses the same way", async () => {
    const reply = await a.callerFor(a.people.pmo).agent.ask({ tenantId: a.tenantId, question: "any critical risk today?" });
    expect(reply).toMatchObject({ kind: "answer", intent: "today_exceptions", executed: false, sources: [{ id: "dashboards.pmoTodayExceptions" }], confidence: "high" });
    expect(reply.headline.count).toBe(reply.headline.total);
    const board = await a.callerFor(a.people.pmo).dashboards.pmoTodayExceptions({ tenantId: a.tenantId });
    expect(reply.headline.total).toBe(board.todayExceptions.length);
    // parity with the board: the executive is refused by it, so the agent gives the executive no exceptions either (it widens nothing)
    await expect(a.callerFor(a.people.executive).dashboards.pmoTodayExceptions({ tenantId: a.tenantId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const executive = await a.callerFor(a.people.executive).agent.ask({ tenantId: a.tenantId, question: "any critical risk today?" });
    expect(executive).toMatchObject({ kind: "unavailable", unavailableReason: "NO_PERMISSION", items: [] });
  });

  it("ISOLATION: the project manager hears only about their project; another company's project never appears; a person with no grant in the company is told so, not given an empty answer", async () => {
    const pm = await a.callerFor(a.people.pm).agent.ask({ tenantId: a.tenantId, question: "which projects are behind schedule" });
    expect(pm.items.map(item => item.projectId)).toEqual([a.projectId]);
    expect(pm.headline.total).toBe(1);
    const own = await b.asOwner.agent.ask({ tenantId: b.tenantId, question: "which projects are behind schedule" });
    expect(own.items.map(item => item.projectId)).toEqual([b.projectId]);
    expect(own.items[0].value).toBe(99);
    // a person who is not a member of the company is refused at the door (same as the board), for a data question, an action request and a nonsense question alike
    for (const question of ["which projects are behind schedule", "send an email to the team", "hello"]) await expect(b.asOwner.agent.ask({ tenantId: a.tenantId, question })).rejects.toThrow("PROJECT_OS_TENANT_ACCESS_DENIED");
  });

  it("NEGATIVE — it cannot act: a request to send, change, approve, invite or delete returns a draft with executed: false and changes nothing in the database", async () => {
    const before = await writes(a.tenantId);
    for (const question of ["ارسل تقرير التأخير إلى المدير", "send the delay report to the minister", "اعتمد التكلفة", "delete the late activities", "update the forecast finish", "invite a new engineer"]) {
      const reply = await a.callerFor(a.people.pmo).agent.ask({ tenantId: a.tenantId, question });
      expect(reply).toMatchObject({ kind: "refused_action", executed: false, nextStep: "REVIEW_DRAFT", items: [], sources: [] });
      expect(reply.draft).toMatchObject({ requiresApproval: true, executed: false });
    }
    expect(await writes(a.tenantId)).toEqual(before);
  });

  it("UNKNOWN: a question it cannot place is not guessed at", async () => {
    const reply = await a.callerFor(a.people.pmo).agent.ask({ tenantId: a.tenantId, question: "كم ثمن الإسمنت" });
    expect(reply).toMatchObject({ kind: "unknown", nextStep: "ASK_ONE_OF", items: [] });
  });
});
