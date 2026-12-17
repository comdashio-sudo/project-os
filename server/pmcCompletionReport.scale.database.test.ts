import pg from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 600_000, hookTimeout: 900_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// I4 04-12 15:45 (4 د): the completion report's first cold load timed out on 66,776 rows. The two «recent change» joins read a cell's history by
// unit_activity_progress_id, a column no index led with, so each of the page's rows scanned the project's whole history. This file seeds a synthetic
// project of ~244,000 villa × activity rows (1,795 villas × 136 activities; ~60% of the cells with two history rows each) and times the first page.
// The seed is heavy, so it runs only when asked: PROJECT_OS_SCALE_BENCH=1 pnpm test:db server/pmcCompletionReport.scale.database.test.ts
// The always-on guard of the same cause (the plan reads the history by its index) is in pmcCompletionReport.database.test.ts.
const VILLAS = 1795; const ACTIVITIES = 136;
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL) || process.env.PROJECT_OS_SCALE_BENCH !== "1")("I4: the completion report on ~244k rows", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let client: pg.Client;
  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "i4scale" });
    const t = a.tenantId; const p = a.projectId; const who = a.owner.id;
    // a long Arabic project name, as the order asks (synthetic)
    await client.query("UPDATE projects SET name = $3 WHERE id = $2 AND tenant_id = $1", [t, p, "مشروع الفلل السكنية التجريبي الكبير للمراحل الأولى والثانية والثالثة مع الأعمال الخارجية والبنية التحتية (عرض)"]);
    await client.query(`INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) SELECT gen_random_uuid(), $1::varchar, $2::varchar, 'Z' || lpad(g::text, 2, '0'), 'المنطقة ' || g || ' (عرض)' FROM generate_series(1, 17) g`, [t, p]);
    await client.query(`INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) SELECT gen_random_uuid(), $1::varchar, $2::varchar, z.id, 'B' || substr(z.code, 2), 'مجموعة ' || z.code FROM pmc_zones z WHERE z.tenant_id = $1 AND z.project_id = $2`, [t, p]);
    await client.query(`INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code, phase)
      SELECT gen_random_uuid(), $1::varchar, $2::varchar, (SELECT id FROM pmc_blocks WHERE tenant_id = $1 AND project_id = $2 ORDER BY code OFFSET (g % 17) LIMIT 1), g, 'A', 'PH' || (1 + g % 3) FROM generate_series(1, ${VILLAS}) g`, [t, p]);
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES (gen_random_uuid(), $1, $2, 'G1', 'القسم 1 (عرض)')", [t, p]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) SELECT gen_random_uuid(), $1::varchar, $2::varchar, id, 'S1', 'المرحلة 1 (عرض)' FROM pmc_activity_groups WHERE tenant_id = $1 AND project_id = $2", [t, p]);
    await client.query(`INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, weight_percent)
      SELECT gen_random_uuid(), $1::varchar, $2::varchar, s.group_id, s.id, 'A', 'ACT' || lpad(g::text, 3, '0'), 'النشاط ' || g || ' (عرض)', round(100.0 / ${ACTIVITIES}, 4) FROM pmc_activity_stages s, generate_series(1, ${ACTIVITIES}) g WHERE s.tenant_id = $1 AND s.project_id = $2`, [t, p]);
    await client.query(`INSERT INTO pmc_unit_activity_progress (id, tenant_id, project_id, unit_id, activity_definition_id, status, last_changed_by_user_id, last_changed_at)
      SELECT gen_random_uuid(), $1::varchar, $2::varchar, u.id, d.id, CASE WHEN u.unit_number % 3 = 0 THEN 'IN_PROGRESS' ELSE 'COMPLETE' END::pmc_unit_activity_progress_status, $3::int, now() - (u.unit_number % 90) * interval '1 day'
      FROM pmc_units u JOIN pmc_activity_definitions d ON d.model_code = u.model_code AND d.tenant_id = $1 AND d.project_id = $2
      WHERE u.tenant_id = $1 AND u.project_id = $2 AND (u.unit_number * 7 + right(d.code, 3)::int) % 5 < 3`, [t, p, who]);
    await client.query(`INSERT INTO pmc_unit_activity_history (id, tenant_id, project_id, unit_activity_progress_id, from_status, to_status, changed_by_user_id, changed_at, note)
      SELECT gen_random_uuid(), $1::varchar, $2::varchar, c.id, 'NOT_STARTED'::pmc_unit_activity_history_from_status, 'IN_PROGRESS'::pmc_unit_activity_history_to_status, $3::int, c.last_changed_at - interval '20 days', NULL FROM pmc_unit_activity_progress c WHERE c.tenant_id = $1 AND c.project_id = $2
      UNION ALL SELECT gen_random_uuid(), $1::varchar, $2::varchar, c.id, 'IN_PROGRESS'::pmc_unit_activity_history_from_status, 'COMPLETE'::pmc_unit_activity_history_to_status, $3::int, c.last_changed_at, NULL FROM pmc_unit_activity_progress c WHERE c.tenant_id = $1 AND c.project_id = $2 AND c.status = 'COMPLETE'`, [t, p, who]);
    await client.query("ANALYZE pmc_units; ANALYZE pmc_activity_definitions; ANALYZE pmc_unit_activity_progress; ANALYZE pmc_unit_activity_history");
  });
  afterAll(async () => {
    // PROJECT_OS_SCALE_KEEP=1 leaves the synthetic company in the test database (for screenshots of the same data); it is never kept otherwise
    if (a && process.env.PROJECT_OS_SCALE_KEEP === "1") console.log(`[I4 scale] kept tenant=${a.tenantId} project=${a.projectId} owner=${a.owner.id}`);
    else if (a) {
      await deleteTenantData({ db: (await getDb())!, tenantId: a.tenantId, actorUserId: a.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM audit_logs WHERE tenant_id = $1", [a.tenantId]).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [a.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("the first page (with its count, filters and figure), a deep page and a filtered page each answer well inside the request limit", async () => {
    const scope = { tenantId: a.tenantId, projectId: a.projectId };
    const time = async <T>(run: () => Promise<T>) => { const start = performance.now(); const value = await run(); return { value, ms: Math.round(performance.now() - start) }; };
    const first = await time(() => a.asOwner.pmc.completionReport({ ...scope, limit: 500 }));
    const deep = await time(() => a.asOwner.pmc.completionReport({ ...scope, offset: 240_000, limit: 500 }));
    const filtered = await time(() => a.asOwner.pmc.completionReport({ ...scope, activityCode: "ACT077", status: "IN_PROGRESS", limit: 500 }));
    const history = Number((await client.query("SELECT count(*)::int AS n FROM pmc_unit_activity_history WHERE tenant_id = $1", [a.tenantId])).rows[0].n);
    console.log(`[I4 scale] rows=${first.value.total} history=${history} first=${first.ms}ms deep=${deep.ms}ms filtered=${filtered.ms}ms (rows ${filtered.value.total})`);
    expect(first.value.total).toBe(VILLAS * ACTIVITIES);
    expect(first.value.rows).toHaveLength(500);
    expect(first.value.summary?.rows).toBe(VILLAS * ACTIVITIES);
    // Vercel's function limit is the hard wall; the screen must answer well before it
    for (const ms of [first.ms, deep.ms, filtered.ms]) expect(ms).toBeLessThan(5_000);
  });

  it("I4 (4 د): the first-view answers on the same rows — the board (data date, plan, actual, late villas/activities) and the log filtered to one villa or one activity", async () => {
    const scope = { tenantId: a.tenantId, projectId: a.projectId };
    const time = async <T>(run: () => Promise<T>) => { const start = performance.now(); const value = await run(); return { value, ms: Math.round(performance.now() - start) }; };
    const board = await time(() => a.asOwner.pmc.progressBoard(scope));
    const log = await time(() => a.asOwner.pmc.progressLog(scope));
    const villa = await time(() => a.asOwner.pmc.progressLog({ ...scope, from: undefined, villa: "3" }));
    const activity = await time(() => a.asOwner.pmc.progressLog({ ...scope, activityCode: "ACT077" }));
    console.log(`[I4 scale] board=${board.ms}ms log(30 days)=${log.ms}ms log(villa 3)=${villa.ms}ms (${villa.value.entries.length} entries) log(ACT077)=${activity.ms}ms`);
    expect(board.value.dataDate).not.toBeNull();
    expect(villa.value.entries.length).toBeGreaterThan(0);
    expect(villa.value.entries.every(entry => entry.villas.length === 1 && entry.villas[0] === "3")).toBe(true);
    for (const ms of [board.ms, log.ms, villa.ms, activity.ms]) expect(ms).toBeLessThan(10_000);
  });

  it("I4 (4 د): the company dashboards' per-project answer (dashboards.portfolioDelay) on the same rows, with a synthetic plan — timed against the project's own board", async () => {
    const t = a.tenantId; const p = a.projectId;
    // a synthetic plan: each activity rises linearly to 100% over twelve monthly points, the last three months ahead
    await client.query(`INSERT INTO pmc_baselines (id, tenant_id, project_id, activity_definition_id, period_at, planned_percent)
      SELECT gen_random_uuid(), $1::varchar, $2::varchar, d.id, date_trunc('month', now()) + (m - 9) * interval '1 month' + interval '27 days', round(100.0 * m / 12, 4)
      FROM pmc_activity_definitions d, generate_series(1, 12) m WHERE d.tenant_id = $1 AND d.project_id = $2 ON CONFLICT DO NOTHING`, [t, p]);
    const time = async <T>(run: () => Promise<T>) => { const start = performance.now(); const value = await run(); return { value, ms: Math.round(performance.now() - start) }; };
    const board = await time(() => a.asOwner.pmc.progressBoard({ tenantId: t, projectId: p }));
    const runs = [] as number[]; let answer: Awaited<ReturnType<typeof a.asOwner.dashboards.portfolioDelay>> | null = null;
    for (let i = 0; i < 3; i++) { const run = await time(() => a.asOwner.dashboards.portfolioDelay({ tenantId: t })); runs.push(run.ms); answer = run.value; }
    const row = answer!.projects.find(project => project.projectId === p)!;
    console.log(`[I4 scale] portfolioDelay=${runs.join("/")}ms (board alone ${board.ms}ms) planned=${row.planned} actual=${row.actual} variance=${row.variance} worstVilla=${row.worstVilla?.unitNumber} worstActivity=${row.worstActivity?.code} lateVillas=${row.lateVillas}`);
    expect(row).toMatchObject({ planned: board.value.kpi.plannedToday, actual: board.value.kpi.actual, variance: board.value.kpi.variance });
    expect(row.planned).not.toBeNull();
    for (const ms of runs) expect(ms).toBeLessThan(10_000);
  });
});
