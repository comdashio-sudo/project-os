import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-103 (batch 3b): the PMO board's productivity per project (dashboards.pmoProductivity), read through the application role (row-level security on).
// Two synthetic companies; in the first, a PMC project with sent daily reports and a second project with none. The board lists the projects of the
// person's scope (project.read / pmo.read / executive.read); each project's figures pass its own project.pmc.read gate. New procedure: these fail without it.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-103 (batch 3b): PMO productivity per project", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client; let bare: string;
  const ids = { pls: randomUUID(), exc: randomUUID(), v1: randomUUID() };
  const period = { from: "2026-11-01", to: "2026-11-30" };
  const codeOf = (promise: Promise<unknown>) => promise.then(() => null, error => String((error as { message?: string }).message));
  const board = (fixture: Fixture, who: keyof Fixture["people"], extra: Partial<typeof period> = {}) => fixture.callerFor(fixture.people[who]).dashboards.pmoProductivity({ tenantId: fixture.tenantId, ...period, ...extra });

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q103p-a" }); b = await createRoleFixture({ label: "q103p-b" });
    const [t, p] = [a.tenantId, a.projectId];
    const zone = randomUUID(); const block = randomUUID(); const group = randomUUID(); const stage = randomUUID();
    await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'Z1', 'Zone 1 (synthetic)')", [zone, t, p]);
    await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, 'B1', 'Block 1')", [block, t, p, zone]);
    await client.query("INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code) VALUES ($1, $2, $3, $4, 1, 'A')", [ids.v1, t, p, block]);
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'G1', 'Works')", [group, t, p]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, 'S1', 'Stage')", [stage, t, p, group]);
    await client.query(`INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, name_en, weight_percent) VALUES
      ($1, $2, $3, $4, $5, 'A', 'PLS', 'اللياسة', 'Plaster', 60), ($6, $2, $3, $4, $5, 'A', 'EXC', 'الحفر', 'Excavation', 40)`, [ids.pls, t, p, group, stage, ids.exc]);
    const scope = { tenantId: t, projectId: p };
    const send = async (reportDate: string, lines: Array<Record<string, unknown>>) => {
      const saved = await a.asOwner.siteReports.save({ ...scope, reportDate, lines: lines as never });
      await a.asOwner.siteReports.submit({ ...scope, reportId: saved.id });
    };
    // plaster: 120 m² by 6 × 10 h = 2 m²/worker-hour against a target of 2.5 (−20 %); excavation: 300 m³ with no hours linked (incomplete)
    await send("2026-11-03", [
      { lineType: "work", pmcUnitId: ids.v1, pmcActivityDefinitionId: ids.pls, reportedStatus: "IN_PROGRESS", actualQuantity: 120 },
      { lineType: "labour", label: "Plasterer", quantity: 6, hours: 10, pmcActivityDefinitionId: ids.pls },
    ]);
    await send("2026-11-04", [{ lineType: "work", pmcUnitId: ids.v1, pmcActivityDefinitionId: ids.exc, reportedStatus: "IN_PROGRESS", actualQuantity: 300 }]);
    await a.asOwner.pmc.saveProductivitySetting({ ...scope, activityCode: "PLS", measureUnit: "m2", labourTarget: 2.5, equipmentTarget: null });
    bare = randomUUID();
    await client.query("INSERT INTO projects (id, tenant_id, code, name, project_type, currency, status) SELECT $1, tenant_id, 'Q103P-BARE', 'مشروع بلا تقارير (عرض)', project_type, currency, status FROM projects WHERE id = $2", [bare, p]);
  });
  afterAll(async () => {
    for (const fixture of [a, b]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("POSITIVE: the project's summary comes from its sent daily reports — counted per activity, the worst named in its own unit", async () => {
    const answer = await board(a, "owner");
    expect(answer).toMatchObject(period);
    const row = answer.projects.find(project => project.projectId === a.projectId)!;
    expect(row.reason).toBeNull();
    expect(row.summary).toMatchObject({ activities: 2, reason: null, labour: { measured: 1, withTarget: 1, belowTarget: 1, incomplete: 1 } });
    expect(row.summary!.labour.worst).toEqual({ activityCode: "PLS", name: "اللياسة", nameEn: "Plaster", measureUnit: "m2", actual: 2, target: 2.5, variancePercent: -20 });
    expect(row.summary!.equipment).toMatchObject({ measured: 0, belowTarget: 0, worst: null });
  });

  it("NEGATIVE: a project with no report, or a period with none, says «no_reports» and shows no figure; a reversed period is refused", async () => {
    const bareRow = (await board(a, "owner")).projects.find(project => project.projectId === bare)!;
    expect(bareRow).toMatchObject({ reason: null, summary: { activities: 0, reason: "no_reports", labour: { measured: 0, worst: null } } });
    const empty = (await board(a, "owner", { from: "2026-10-01", to: "2026-10-31" })).projects.find(project => project.projectId === a.projectId)!;
    expect(empty.summary).toMatchObject({ activities: 0, reason: "no_reports" });
    expect(await codeOf(board(a, "owner", { from: "2026-11-30", to: "2026-11-01" }))).toBe("PROJECT_OS_PRODUCTIVITY_PERIOD_INVALID");
  });

  it("ISOLATION: the PM sees their project's figures only; the PMO and the executive see both projects but, without project.pmc.read, «no_pmc_access» and no figure; another company is refused and sees none of these projects", async () => {
    const pm = await board(a, "pm");
    expect(pm.projects.map(project => project.projectId)).toEqual([a.projectId]);
    expect(pm.projects[0].summary?.labour.worst?.activityCode).toBe("PLS");
    for (const who of ["pmo", "executive"] as const) {
      const answer = await board(a, who);
      expect(answer.projects.map(project => project.projectId).sort()).toEqual([a.projectId, bare].sort());
      for (const project of answer.projects) expect(project).toMatchObject({ summary: null, reason: "no_pmc_access" });
    }
    expect(await codeOf(b.asOwner.dashboards.pmoProductivity({ tenantId: a.tenantId, ...period }))).not.toBeNull();
    const own = await b.asOwner.dashboards.pmoProductivity({ tenantId: b.tenantId, ...period });
    expect(own.projects.map(project => project.projectId)).not.toContain(a.projectId);
    expect(own.projects.map(project => project.projectId)).not.toContain(bare);
  });

  it("Q-102 (batch 5) executiveProductivity: the executive.read scope only — the owner (company-wide) gets the same figures as the board; the executive both projects, «no_pmc_access» without project.pmc.read; the PM (project.read, no executive.read) refused; another company refused", async () => {
    const exec = (fixture: Fixture, who: keyof Fixture["people"], tenantId = fixture.tenantId) => fixture.callerFor(fixture.people[who]).dashboards.executiveProductivity({ tenantId, ...period });
    const owner = await exec(a, "owner");
    expect(owner).toMatchObject(period);
    const row = owner.projects.find(project => project.projectId === a.projectId)!;
    expect(row.summary!.labour.worst).toEqual({ activityCode: "PLS", name: "اللياسة", nameEn: "Plaster", measureUnit: "m2", actual: 2, target: 2.5, variancePercent: -20 });
    expect(owner.projects.find(project => project.projectId === bare)!.summary).toMatchObject({ reason: "no_reports" });
    const executive = await exec(a, "executive");
    expect(executive.projects.map(project => project.projectId).sort()).toEqual([a.projectId, bare].sort());
    for (const project of executive.projects) expect(project).toMatchObject({ summary: null, reason: "no_pmc_access" });
    expect(await codeOf(exec(a, "pm"))).not.toBeNull();
    expect(await codeOf(b.asOwner.dashboards.executiveProductivity({ tenantId: a.tenantId, ...period }))).not.toBeNull();
    expect((await b.asOwner.dashboards.executiveProductivity({ tenantId: b.tenantId, ...period })).projects.map(project => project.projectId)).toEqual([b.projectId]);
    expect(await codeOf(exec(a, "owner").then(() => a.asOwner.dashboards.executiveProductivity({ tenantId: a.tenantId, from: "2026-11-30", to: "2026-11-01" })))).toBe("PROJECT_OS_PRODUCTIVITY_PERIOD_INVALID");
  });
});
