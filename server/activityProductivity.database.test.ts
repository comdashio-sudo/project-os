import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Productivity (owner's order 10-12 09:34): labour and equipment output per activity, from the daily reports. Synthetic company and project on the test
// database, read through the application role (row-level security on). The owner's case is here end to end: a daily report saved and sent through the
// API with 120 m² of plaster and 6 plasterers × 10 hours linked to the same activity gives 2 m² per labour hour.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("activity productivity from the daily reports", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let other: Fixture; let client: pg.Client;
  const ids = { pls: randomUUID(), plsB: randomUUID(), exc: randomUUID(), v1: randomUUID(), v2: randomUUID(), v3: randomUUID() };
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const report = (extra: Record<string, unknown> = {}) => a.asOwner.pmc.productivityReport({ ...scope(), from: "2026-11-01", to: "2026-11-30", ...extra });
  const codeOf = (promise: Promise<unknown>) => promise.then(() => null, error => String((error as { message?: string }).message));
  const send = async (reportDate: string, lines: Array<Record<string, unknown>>) => {
    const saved = await a.asOwner.siteReports.save({ ...scope(), reportDate, lines: lines as never });
    await a.asOwner.siteReports.submit({ ...scope(), reportId: saved.id });
    return saved.id;
  };
  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "prod" }); other = await createRoleFixture({ label: "prod-other" });
    const [t, p] = [a.tenantId, a.projectId];
    const zone = randomUUID(); const b1 = randomUUID(); const b2 = randomUUID(); const group = randomUUID(); const stage = randomUUID();
    await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'Z1', 'Zone 1 (synthetic)')", [zone, t, p]);
    await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, 'B1', 'Block 1'), ($5, $2, $3, $4, 'B2', 'Block 2')", [b1, t, p, zone, b2]);
    await client.query("INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code) VALUES ($1, $2, $3, $4, 1, 'A'), ($5, $2, $3, $4, 2, 'B'), ($6, $2, $3, $7, 3, 'A')", [ids.v1, t, p, b1, ids.v2, ids.v3, b2]);
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'G1', 'Works')", [group, t, p]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, 'S1', 'Stage')", [stage, t, p, group]);
    // PLS exists for two villa models (one code, two definitions): its quantities and hours are added across the models
    await client.query(`INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, name_en, weight_percent) VALUES
      ($1, $2, $3, $4, $5, 'A', 'PLS', 'اللياسة', 'Plaster', 60), ($6, $2, $3, $4, $5, 'B', 'PLS', 'اللياسة', 'Plaster', 100), ($7, $2, $3, $4, $5, 'A', 'EXC', 'الحفر', 'Excavation', 40)`, [ids.pls, t, p, group, stage, ids.plsB, ids.exc]);
  });
  afterAll(async () => {
    for (const fixture of [a, other]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("NEGATIVE: with no daily report there is nothing to show, and no figure is invented", async () => {
    expect((await report()).rows).toEqual([]);
  });

  it("the owner's case through the daily report: 120 m² and 6 workers × 10 h on the same activity = 2 m² per labour hour; no target yet, so no variance", async () => {
    await send("2026-11-03", [
      { lineType: "work", pmcUnitId: ids.v1, pmcActivityDefinitionId: ids.pls, reportedStatus: "IN_PROGRESS", actualQuantity: 120 },
      { lineType: "labour", label: "Plasterer", quantity: 6, hours: 10, pmcActivityDefinitionId: ids.pls },
      { lineType: "labour", label: "Helper (not linked to an activity)", quantity: 4, hours: 10 },
    ]);
    const [row] = (await report()).rows;
    expect(row).toMatchObject({ activityCode: "PLS", name: "اللياسة", measureUnit: null });
    expect(row.labour).toMatchObject({ quantity: 120, hours: 60, actual: 2, target: null, variance: null, missing: null });
    expect(row.equipment).toMatchObject({ actual: null, missing: "NO_HOURS" }); // no equipment hours were linked: incomplete, not zero
  });

  it("the unit and the target (project.pmc.manage) give the variance; the site engineer may not set them; a bad value and an unknown activity are refused", async () => {
    expect(await codeOf(a.callerFor(a.people.site).pmc.saveProductivitySetting({ ...scope(), activityCode: "PLS", measureUnit: "m2", labourTarget: 2.5, equipmentTarget: null }))).not.toBeNull();
    expect(await codeOf(a.asOwner.pmc.saveProductivitySetting({ ...scope(), activityCode: "NOPE", measureUnit: "m2", labourTarget: 2.5, equipmentTarget: null }))).toBe("PROJECT_OS_PRODUCTIVITY_ACTIVITY_NOT_FOUND");
    await a.asOwner.pmc.saveProductivitySetting({ ...scope(), activityCode: "PLS", measureUnit: "m2", labourTarget: 3, equipmentTarget: null });
    await a.asOwner.pmc.saveProductivitySetting({ ...scope(), activityCode: "PLS", measureUnit: "m2", labourTarget: 2.5, equipmentTarget: null }); // saved again: one row, the new value
    expect(Number((await client.query("SELECT count(*)::int AS n FROM activity_productivity_settings WHERE project_id = $1", [a.projectId])).rows[0].n)).toBe(1);
    expect(Number((await client.query("SELECT count(*)::int AS n FROM audit_logs WHERE tenant_id = $1 AND action = 'pmc.productivity_setting_saved'", [a.tenantId])).rows[0].n)).toBe(2);
    const [row] = (await report()).rows;
    expect(row.measureUnit).toBe("m2");
    expect(row.labour).toMatchObject({ actual: 2, target: 2.5, variance: -0.5, variancePercent: -20 });
  });

  it("the total is Σ quantity ÷ Σ hours across days, villa models and blocks; equipment has its own figure; a day with no hours is set aside, not averaged in", async () => {
    // day 2: model B villa in block B1, 30 m² by 2 × 10 h (1.5 on the day)  → PLS total 150 ÷ 80 = 1.875
    await send("2026-11-04", [{ lineType: "work", pmcUnitId: ids.v2, pmcActivityDefinitionId: ids.plsB, reportedStatus: "IN_PROGRESS", actualQuantity: 30 }, { lineType: "labour", label: "Plasterer", quantity: 2, hours: 10, pmcActivityDefinitionId: ids.plsB }]);
    // day 3: a quantity with no hours linked — incomplete for that day
    await send("2026-11-05", [{ lineType: "work", pmcUnitId: ids.v3, pmcActivityDefinitionId: ids.pls, reportedStatus: "IN_PROGRESS", actualQuantity: 500 }]);
    // excavation by an excavator: 300 m³ with 2 machines × 8 h = 18.75 m³ per equipment hour, and 4 workers × 8 h = 9.375 per labour hour
    await send("2026-11-06", [{ lineType: "work", pmcUnitId: ids.v3, pmcActivityDefinitionId: ids.exc, reportedStatus: "IN_PROGRESS", actualQuantity: 300 }, { lineType: "equipment", label: "Excavator", quantity: 2, hours: 8, pmcActivityDefinitionId: ids.exc }, { lineType: "labour", label: "Labourer", quantity: 4, hours: 8, pmcActivityDefinitionId: ids.exc }]);
    await a.asOwner.pmc.saveProductivitySetting({ ...scope(), activityCode: "EXC", measureUnit: "m3", labourTarget: null, equipmentTarget: 15 });
    const all = await report();
    const pls = all.rows.find(row => row.activityCode === "PLS")!; const exc = all.rows.find(row => row.activityCode === "EXC")!;
    expect(pls.labour).toMatchObject({ quantity: 150, hours: 80, actual: 1.875, target: 2.5, variance: -0.625, variancePercent: -25, reportsWithoutHours: 1 });
    expect(pls.days.map(day => [day.date, day.labour.actual, day.labour.missing])).toEqual([["2026-11-03", 2, null], ["2026-11-04", 1.5, null], ["2026-11-05", null, "NO_HOURS"]]);
    expect(exc.equipment).toMatchObject({ quantity: 300, hours: 16, actual: 18.75, target: 15, variance: 3.75, variancePercent: 25 });
    expect(exc.labour).toMatchObject({ actual: 9.375, target: null, variance: null });
    expect(all.blocks).toEqual(["B1", "B2"]);
    expect(all.activities.map(activity => activity.code)).toEqual(["EXC", "PLS"]);
  });

  it("filters: the activity, the block and the period narrow the figures", async () => {
    expect((await report({ activityCode: "EXC" })).rows.map(row => row.activityCode)).toEqual(["EXC"]);
    const b1 = (await report({ blockCode: "B1" })).rows;
    expect(b1.map(row => [row.activityCode, row.labour.actual])).toEqual([["PLS", 1.875]]); // both matched plaster days were in B1; excavation and the 500 m² day were in B2
    expect((await report({ blockCode: "B2", activityCode: "PLS" })).rows[0].labour).toMatchObject({ actual: null, missing: "NO_HOURS" });
    expect((await a.asOwner.pmc.productivityReport({ ...scope(), from: "2026-11-03", to: "2026-11-03" })).rows[0].labour).toMatchObject({ quantity: 120, hours: 60, actual: 2 });
    expect(await codeOf(a.asOwner.pmc.productivityReport({ ...scope(), from: "2026-11-30", to: "2026-11-01" }))).toBe("PROJECT_OS_PRODUCTIVITY_PERIOD_INVALID");
  });

  it("a draft report does not count; a report that is sent does", async () => {
    const draft = await a.asOwner.siteReports.save({ ...scope(), reportDate: "2026-11-10", lines: [{ lineType: "work", pmcUnitId: ids.v1, pmcActivityDefinitionId: ids.pls, reportedStatus: "IN_PROGRESS", actualQuantity: 1000 }, { lineType: "labour", label: "Plasterer", quantity: 1, hours: 1, pmcActivityDefinitionId: ids.pls }] });
    expect((await report()).rows.find(row => row.activityCode === "PLS")!.labour).toMatchObject({ quantity: 150, hours: 80 });
    await a.asOwner.siteReports.submit({ ...scope(), reportId: draft.id });
    expect((await report()).rows.find(row => row.activityCode === "PLS")!.labour).toMatchObject({ quantity: 1150, hours: 81 });
  });

  it("isolation: another company reads nothing of this project and may not set its targets", async () => {
    expect(await codeOf(other.asOwner.pmc.productivityReport({ ...scope(), from: "2026-11-01", to: "2026-11-30" }))).not.toBeNull();
    expect(await codeOf(other.asOwner.pmc.productivityReport({ tenantId: other.tenantId, projectId: a.projectId, from: "2026-11-01", to: "2026-11-30" }))).not.toBeNull();
    expect(await codeOf(other.asOwner.pmc.saveProductivitySetting({ ...scope(), activityCode: "PLS", measureUnit: "m2", labourTarget: 9, equipmentTarget: null }))).not.toBeNull();
    expect((await other.asOwner.pmc.productivityReport({ tenantId: other.tenantId, projectId: other.projectId, from: "2026-11-01", to: "2026-11-30" })).rows).toEqual([]);
  });
});
