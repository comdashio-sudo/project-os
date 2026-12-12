import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 180_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-105: acceptance across the three boards of Q-102 (executive), Q-103 (PMO) and Q-104 (the agent) in one matrix, on a real database, through the
// real router, as the restricted application role (RLS exercised). Each feature's own tests prove its figures; this file proves the one thing they
// share: every read on the three screens either refuses the reader or answers only inside the reader's scope. Two companies; in company A the
// fixture project (the project manager's) and a second project the project manager is NOT assigned to. Synthetic data only (*.example.test).
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-105: acceptance — every executive, PMO and agent read stays inside the reader's scope", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  type Caller = ReturnType<Fixture["callerFor"]>;
  let a: Fixture; let b: Fixture; let client: pg.Client; let other: string;
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000);
  const isoDay = (offset: number) => day(offset).toISOString().slice(0, 10);

  // every read the three screens make (ExecutiveDashboard + its sections, PortfolioProfitability, LevelPortfolio, PmoDashboard, the agent panel)
  const READS: Array<[string, (caller: Caller, tenantId: string) => Promise<unknown>]> = [
    ["dashboards.executiveMetrics", (c, tenantId) => c.dashboards.executiveMetrics({ tenantId })],
    ["dashboards.executiveProjects", (c, tenantId) => c.dashboards.executiveProjects({ tenantId })],
    ["dashboards.executiveCashFlow", (c, tenantId) => c.dashboards.executiveCashFlow({ tenantId })],
    ["dashboards.executiveDecisions", (c, tenantId) => c.dashboards.executiveDecisions({ tenantId })],
    ["dashboards.executiveExceptions", (c, tenantId) => c.dashboards.executiveExceptions({ tenantId })],
    ["dashboards.executiveProductivity", (c, tenantId) => c.dashboards.executiveProductivity({ tenantId, from: isoDay(-30), to: isoDay(0) })],
    ["profitability.portfolio", (c, tenantId) => c.profitability.portfolio({ tenantId })],
    ["scopes.portfolio", (c, tenantId) => c.scopes.portfolio({ tenantId })],
    ["dashboards.pmoSchedule", (c, tenantId) => c.dashboards.pmoSchedule({ tenantId })],
    ["dashboards.pmoProductivity", (c, tenantId) => c.dashboards.pmoProductivity({ tenantId, from: isoDay(-30), to: isoDay(0) })],
    ["dashboards.pmoPlanning", (c, tenantId) => c.dashboards.pmoPlanning({ tenantId })],
    ["dashboards.pmoTodayExceptions", (c, tenantId) => c.dashboards.pmoTodayExceptions({ tenantId })],
    ["agent.ask (late)", (c, tenantId) => c.agent.ask({ tenantId, question: "which projects are behind schedule" })],
    ["agent.ask (freshness)", (c, tenantId) => c.agent.ask({ tenantId, question: "is the data stale" })],
    ["agent.ask (exceptions)", (c, tenantId) => c.agent.ask({ tenantId, question: "what are today's exceptions" })],
  ];

  async function seedLateSchedule(fixture: Fixture, projectId: string, code: string) {
    // one late activity (planned finish 10 days ago, not complete) with a current schedule snapshot dated 2 days ago
    await client.query("INSERT INTO activities (id, tenant_id, project_id, code, name, status, task_type, planned_start_at, planned_finish_at, total_float_hours) VALUES ($1,$2,$3,$4,'نشاط متأخر (عرض)','in_progress','TT_Task',$5,$6,0)",
      [randomUUID(), fixture.tenantId, projectId, code, day(-40), day(-10)]);
    await client.query("INSERT INTO schedule_snapshots (id, tenant_id, project_id, source, data_date, is_baseline, activity_count, created_by_user_id) VALUES ($1,$2,$3,'xer',$4,false,1,$5)",
      [randomUUID(), fixture.tenantId, projectId, day(-2), fixture.owner.id]);
  }

  const answers = new Map<string, unknown>();
  async function read(fixture: Fixture, role: keyof Fixture["people"], name: string, call: (caller: Caller, tenantId: string) => Promise<unknown>) {
    const key = `${fixture.tenantId}:${String(role)}:${name}`;
    if (!answers.has(key)) {
      answers.set(key, await call(fixture.callerFor(fixture.people[role]), fixture.tenantId).then(value => ({ ok: true as const, value }), error => ({ ok: false as const, code: (error as { code?: string }).code ?? "UNKNOWN" })));
    }
    return answers.get(key) as { ok: true; value: unknown } | { ok: false; code: string };
  }

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q105a" }); b = await createRoleFixture({ label: "q105b" });
    other = randomUUID();
    await client.query("INSERT INTO projects (id, tenant_id, code, name, project_type, currency, status) SELECT $1, tenant_id, 'Q105-OTHER', 'مشروع آخر ليس لمدير المشروع (عرض)', project_type, currency, status FROM projects WHERE id = $2", [other, a.projectId]);
    await seedLateSchedule(a, a.projectId, "Q105-MINE-ACT");
    await seedLateSchedule(a, other, "Q105-OTHER-ACT");
    await seedLateSchedule(b, b.projectId, "Q105-B-ACT");
  });
  afterAll(async () => {
    for (const fixture of [a, b]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM audit_logs WHERE tenant_id = $1", [fixture.tenantId]).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("ANOTHER COMPANY: no reader of company A ever sees company B's project, and company B's owner is refused every read of company A (FORBIDDEN, not an empty board)", async () => {
    for (const role of ["owner", "executive", "pmo", "pm"] as const) {
      for (const [name, call] of READS) {
        const answer = await read(a, role, name, call);
        if (answer.ok) {
          const text = JSON.stringify(answer.value);
          expect(text, `${role} ${name}`).not.toContain(b.projectId);
          expect(text, `${role} ${name}`).not.toContain("Q105-B-ACT");
        }
      }
    }
    for (const [name, call] of READS) {
      await expect(call(b.asOwner, a.tenantId), name).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
  });

  it("PROJECT MANAGER: every read either refuses them or answers without the project they are not assigned to; the agent still answers about their own project", async () => {
    const outcomes: Record<string, string> = {};
    for (const [name, call] of READS) {
      const answer = await read(a, "pm", name, call);
      if (!answer.ok) { expect(answer.code, name).toBe("FORBIDDEN"); outcomes[name] = "FORBIDDEN"; continue; }
      const text = JSON.stringify(answer.value);
      expect(text, name).not.toContain(other);
      expect(text, name).not.toContain("Q105-OTHER");
      outcomes[name] = "scoped";
    }
    // the executive screens are not theirs; the PMO comparison and the agent are, narrowed to their project
    expect(outcomes["dashboards.executiveExceptions"]).toBe("FORBIDDEN");
    expect(outcomes["dashboards.pmoSchedule"]).toBe("scoped");
    expect(outcomes["agent.ask (late)"]).toBe("scoped");
    // the agent counts the projects it looked at: one — theirs (the same question asked by the executive counts two, below)
    const late = await read(a, "pm", "agent.ask (late)", READS.find(([name]) => name === "agent.ask (late)")![1]);
    expect((late as { value: { headline: { total: number } } }).value.headline.total).toBe(1);
  });

  it("EXECUTIVE and PMO: the check above is not vacuous — the company-wide readers DO see the second project where the board lists projects", async () => {
    for (const role of ["executive", "pmo"] as const) {
      const schedule = await read(a, role, "dashboards.pmoSchedule", READS.find(([name]) => name === "dashboards.pmoSchedule")![1]);
      expect(schedule.ok, role).toBe(true);
      const ids = ((schedule as { value: { projects: Array<{ projectId: string }> } }).value.projects).map(project => project.projectId);
      expect(ids.sort(), role).toEqual([a.projectId, other].sort());
      const late = await read(a, role, "agent.ask (late)", READS.find(([name]) => name === "agent.ask (late)")![1]);
      expect((late as { value: { headline: { total: number } } }).value.headline.total, role).toBe(2);
    }
  });

  it("THE AGENT CANNOT ACT for any of the three readers: send, change, approve, invite and delete come back as a draft with executed: false, and nothing is written", async () => {
    const writes = async () => {
      const audit = Number((await client.query("SELECT count(*)::int AS n FROM audit_logs WHERE tenant_id = $1", [a.tenantId])).rows[0].n);
      const acts = (await client.query("SELECT count(*)::int AS n, coalesce(sum(extract(epoch FROM updated_at)),0)::text AS s FROM activities WHERE tenant_id = $1", [a.tenantId])).rows[0];
      const invites = Number((await client.query("SELECT count(*)::int AS n FROM membership_invitations WHERE tenant_id = $1", [a.tenantId])).rows[0].n);
      return { audit, acts: `${acts.n}:${acts.s}`, invites };
    };
    const before = await writes();
    for (const role of ["executive", "pmo", "pm"] as const) {
      for (const question of ["أرسل تقرير التأخير بالبريد", "approve the cost entries", "invite a new engineer", "حدّث تاريخ الإنهاء المتوقع", "غيّر حالة النشاط إلى مكتمل", "delete the late activities"]) {
        const reply = await a.callerFor(a.people[role]).agent.ask({ tenantId: a.tenantId, question });
        expect(reply, `${role}: ${question}`).toMatchObject({ kind: "refused_action", executed: false });
        expect(reply.draft, `${role}: ${question}`).toMatchObject({ requiresApproval: true, executed: false });
      }
    }
    expect(await writes()).toEqual(before);
  });
});
