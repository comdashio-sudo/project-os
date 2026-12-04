import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { siteToday } from "./wo22Shared";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";
import { portfolioDelayOf, sortPortfolioDelay, type PortfolioDelayProject } from "./portfolioDelay";

// I4 04-12 15:45 (4 د): the company dashboards' first-view answer per project (dashboards.portfolioDelay). Synthetic data only.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("I4: the company dashboards' per-project delay answer", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client;
  let unplanned: string; let empty: string;
  const scopeOf = (fixture: Fixture, projectId = fixture.projectId) => ({ tenantId: fixture.tenantId, projectId });
  async function seed(fixture: Fixture, projectId: string, withPlan: boolean) {
    const zone = randomUUID(); const block = randomUUID(); const group = randomUUID(); const stage = randomUUID(); const act1 = randomUUID(); const act2 = randomUUID();
    const t = fixture.tenantId;
    await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'Z1', 'المنطقة 1 (عرض)')", [zone, t, projectId]);
    await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, 'B1', 'مجموعة 1')", [block, t, projectId, zone]);
    for (const number of [1, 2, 3, 4]) await client.query("INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code) VALUES ($1, $2, $3, $4, $5, 'A')", [randomUUID(), t, projectId, block, number]);
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'G1', 'القسم 1')", [group, t, projectId]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, 'S1', 'المرحلة 1')", [stage, t, projectId, group]);
    await client.query("INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, weight_percent) VALUES ($1, $2, $3, $4, $5, 'A', 'ACT01', 'الحفر (عرض)', 50), ($6, $2, $3, $4, $5, 'A', 'ACT02', 'صب الأسقف (عرض)', 50)", [act1, t, projectId, group, stage, act2]);
    // a plan that puts both activities at 100% two months ago: every villa not complete is behind
    if (withPlan) for (const act of [act1, act2]) await client.query("INSERT INTO pmc_baselines (id, tenant_id, project_id, activity_definition_id, period_at, planned_percent) VALUES ($1, $2, $3, $4, now() - interval '60 days', 100)", [randomUUID(), t, projectId, act]);
  }

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "i4pa" }); b = await createRoleFixture({ label: "i4pb" });
    unplanned = randomUUID(); empty = randomUUID();
    for (const [id, code] of [[unplanned, "RR-NOPLAN"], [empty, "RR-EMPTY"]] as const) await client.query("INSERT INTO projects (id, tenant_id, code, name, project_type, currency, status) SELECT $1, tenant_id, $3, $4, project_type, currency, status FROM projects WHERE id = $2", [id, a.projectId, code, `${code} (عرض)`]);
    await seed(a, a.projectId, true); await seed(a, unplanned, false); await seed(b, b.projectId, true);
    // villas 1–2 complete on both activities, villa 3 only on ACT01, villa 4 nothing: villa 4 is the furthest behind
    await a.asOwner.pmc.updateProgress({ ...scopeOf(a), activityCode: "ACT01", villas: ["1", "2", "3"], status: "COMPLETE", date: siteToday() });
    await a.asOwner.pmc.updateProgress({ ...scopeOf(a), activityCode: "ACT02", villas: ["1", "2"], status: "COMPLETE", date: siteToday() });
    // an older change (two months back): the answer reads only this month's history, and must still equal the board, which reads all of it
    await client.query("INSERT INTO pmc_unit_activity_history (id, tenant_id, project_id, unit_activity_progress_id, from_status, to_status, changed_by_user_id, changed_at) SELECT gen_random_uuid(), tenant_id, project_id, id, 'NOT_STARTED', 'IN_PROGRESS', $2, now() - interval '70 days' FROM pmc_unit_activity_progress WHERE tenant_id = $1 AND project_id = $3", [a.tenantId, a.owner.id, a.projectId]);
    // company B's project is far ahead and must never appear in A's answer
    await b.asOwner.pmc.updateProgress({ ...scopeOf(b), activityCode: "ACT01", villas: ["1", "2", "3", "4"], status: "COMPLETE", date: siteToday() });
  });
  afterAll(async () => {
    for (const fixture of [a, b]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM audit_logs WHERE tenant_id = $1", [fixture.tenantId]).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("POSITIVE: each project with villas answers with the project board's own figures — data date, planned, actual, variance — and names the villa and activity furthest behind", async () => {
    const answer = await a.asOwner.dashboards.portfolioDelay({ tenantId: a.tenantId });
    const board = await a.asOwner.pmc.progressBoard(scopeOf(a));
    const planned = answer.projects.find(project => project.projectId === a.projectId)!;
    expect(planned).toMatchObject({ planned: board.kpi.plannedToday, actual: board.kpi.actual, variance: board.kpi.variance, villas: 4 });
    expect(new Date(planned.dataDate!).getTime()).toBe(new Date(board.dataDate!).getTime());
    expect(planned.planned).toBe(100);
    expect(planned.variance!).toBeLessThan(0);
    expect(planned.worstVilla).toMatchObject({ unitNumber: 4, blockCode: "B1", variancePercent: -100 });
    expect(planned.lateVillas).toBe(2);
    // the whole answer is the board's, field by field (the board read every history row; the answer only this month's and the newest)
    const { canOpenLog, ...fields } = planned;
    expect(canOpenLog).toBe(true);
    expect(JSON.parse(JSON.stringify(fields))).toEqual(JSON.parse(JSON.stringify(portfolioDelayOf({ id: a.projectId, code: planned.code, name: planned.name }, board as never))));
  });

  it("NEGATIVE: a project with villas but no plan has its plan and variance null (never 0) and names no villa; a project with no villa is not listed; another company's project never appears", async () => {
    const answer = await a.asOwner.dashboards.portfolioDelay({ tenantId: a.tenantId });
    const ids = answer.projects.map(project => project.projectId);
    expect(ids).toContain(unplanned);
    expect(ids).not.toContain(empty);
    expect(ids).not.toContain(b.projectId);
    const noPlan = answer.projects.find(project => project.projectId === unplanned)!;
    expect(noPlan).toMatchObject({ planned: null, variance: null, worstVilla: null, worstActivity: null, lateVillas: 0, dataDate: null, actual: null });
    // the most behind comes first; one without a variance after every known one
    expect(ids.indexOf(a.projectId)).toBeLessThan(ids.indexOf(unplanned));
  });

  it("the dashboards' own readers (executive.read, pmo.read) get the answer, with the log link only where they hold project.pmc.read; a person with none of the three is refused (FORBIDDEN), not answered with an empty list", async () => {
    for (const role of ["executive", "pmo"] as const) {
      const answer = await a.callerFor(a.people[role]).dashboards.portfolioDelay({ tenantId: a.tenantId });
      expect(answer.projects.map(project => project.projectId)).toContain(a.projectId);
      expect(answer.projects.every(project => project.canOpenLog === false)).toBe(true);
    }
    expect((await a.asOwner.dashboards.portfolioDelay({ tenantId: a.tenantId })).projects.every(project => project.canOpenLog)).toBe(true);
    const roles = Object.keys(a.people) as Array<keyof typeof a.people>;
    const refused: string[] = [];
    for (const role of roles) {
      try { await a.callerFor(a.people[role]).dashboards.portfolioDelay({ tenantId: a.tenantId }); } catch (error) { expect((error as { code?: string }).code).toBe("FORBIDDEN"); refused.push(String(role)); }
    }
    expect(refused.length).toBeGreaterThan(0);
    console.log(`[I4 portfolioDelay] answered for ${roles.length - refused.length} of ${roles.length} roles; refused: ${refused.join(", ")}`);
    await expect(b.asOwner.dashboards.portfolioDelay({ tenantId: a.tenantId })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("sortPortfolioDelay: most behind first, unknown variance last, then by code", () => {
    const row = (code: string, variance: number | null) => ({ projectId: code, code, name: code, dataDate: null, planned: null, actual: null, variance, villas: 1, lateVillas: 0, lateActivities: 0, worstVilla: null, worstActivity: null }) satisfies PortfolioDelayProject;
    expect(sortPortfolioDelay([row("P-3", null), row("P-2", 4), row("P-10", -2), row("P-1", -9), row("P-0", null)]).map(r => r.code)).toEqual(["P-1", "P-10", "P-2", "P-0", "P-3"]);
  });
});
