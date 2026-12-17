import pg from "pg";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { analyzePmcImport, confirmPmcImport } from "./pmcImportService";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-98 (owner's queue 09-12): the productivity targets from an Excel file with a row-by-row preview (new / modified from → to / unchanged / refused with the
// sheet's row), and the edge cases of the productivity report: an activity's unit changed after reports were written in it, a report with a quantity and
// no hours and the reverse, two activities in different units never added together. Synthetic company and project on the test database, read through the
// application role (row-level security on).
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-98: productivity targets from Excel, and the report's edge cases", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  type Effects = { sheet: string | null; counts: Record<string, number>; rows: Array<{ row: number; effect: string; key: string; detail?: string }> };
  let a: Fixture; let other: Fixture; let client: pg.Client;
  const ids = { pls: randomUUID(), exc: randomUUID(), tile: randomUUID(), v1: randomUUID() };
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const codeOf = (promise: Promise<unknown>) => promise.then(() => null, error => String((error as { message?: string }).message));
  const appCode = (promise: Promise<unknown>) => promise.then(() => null, error => String((error as { shape?: { data?: { projectError?: { code?: string } } }; message?: string }).shape?.data?.projectError?.code ?? (error as { message?: string }).message));
  const file = async (header: Array<string>, lines: Array<Array<string | number | null>>) => {
    const book = new ExcelJS.Workbook(); const sheet = book.addWorksheet("المستهدفات (مختلق)");
    sheet.addRow(header);
    for (const line of lines) sheet.addRow(line.map(cell => cell ?? ""));
    return Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
  };
  const AR = ["رمز النشاط", "الوحدة", "المستهدف لكل ساعة عامل", "المستهدف لكل ساعة معدة"];
  const analyze = (base64: string, userId = a.owner.id) => analyzePmcImport({ userId, ...scope(), kind: "productivityTargets", format: "xlsx", base64 });
  const confirm = async (base64: string) => { const report = await analyze(base64); return confirmPmcImport({ userId: a.owner.id, ...scope(), kind: "productivityTargets", format: "xlsx", base64, approvedHash: report.fileHash }); };
  const effectsOf = (report: Awaited<ReturnType<typeof analyze>>) => (report.details as { effects: Effects }).effects;
  const stored = async () => (await client.query<{ code: string; unit: string; labour: string | null; equipment: string | null }>(
    "SELECT activity_code AS code, measure_unit AS unit, labour_target::float8::text AS labour, equipment_target::float8::text AS equipment FROM activity_productivity_settings WHERE project_id = $1 ORDER BY activity_code", [a.projectId])).rows;
  const report = () => a.asOwner.pmc.productivityReport({ ...scope(), from: "2026-11-01", to: "2026-11-30" });
  const send = async (reportDate: string, lines: Array<Record<string, unknown>>) => {
    const saved = await a.asOwner.siteReports.save({ ...scope(), reportDate, lines: lines as never });
    await a.asOwner.siteReports.submit({ ...scope(), reportId: saved.id });
  };

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q98" }); other = await createRoleFixture({ label: "q98-other" });
    const [t, p] = [a.tenantId, a.projectId];
    const zone = randomUUID(), block = randomUUID(), group = randomUUID(), stage = randomUUID();
    await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'Z1', 'Zone 1 (synthetic)')", [zone, t, p]);
    await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, 'B1', 'Block 1')", [block, t, p, zone]);
    await client.query("INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code) VALUES ($1, $2, $3, $4, 1, 'A')", [ids.v1, t, p, block]);
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'G1', 'Works')", [group, t, p]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, 'S1', 'Stage')", [stage, t, p, group]);
    await client.query(`INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, name_en, weight_percent) VALUES
      ($1, $2, $3, $4, $5, 'A', 'PLS', 'اللياسة', 'Plaster', 40), ($6, $2, $3, $4, $5, 'A', 'EXC', 'الحفر', 'Excavation', 30), ($7, $2, $3, $4, $5, 'A', 'TIL', 'البلاط', 'Tiling', 30)`, [ids.pls, t, p, group, stage, ids.exc, ids.tile]);
  });
  afterAll(async () => {
    for (const fixture of [a, other]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("a first file: every row is new in the preview, nothing is written before the confirmation, and the confirmation writes them with one audit row", async () => {
    const base64 = await file(AR, [["PLS", "م²", 2.5, null], ["EXC", "م3", 9, 18]]);
    const preview = await analyze(base64);
    expect(preview).toMatchObject({ errorCount: 0, canConfirm: true, counts: { create: 2, update: 0, unchanged: 0 } });
    expect(effectsOf(preview)).toMatchObject({ sheet: "المستهدفات (مختلق)", counts: { new: 2, modified: 0, unchanged: 0 } });
    expect(effectsOf(preview).rows.map(row => [row.row, row.effect, row.key])).toEqual([[2, "new", "PLS"], [3, "new", "EXC"]]);
    expect(await stored()).toEqual([]);
    await confirm(base64);
    expect(await stored()).toEqual([{ code: "EXC", unit: "m3", labour: "9", equipment: "18" }, { code: "PLS", unit: "m2", labour: "2.5", equipment: null }]);
    expect(Number((await client.query("SELECT count(*)::int AS n FROM audit_logs WHERE tenant_id = $1 AND action = 'pmc.import_confirmed' AND metadata::jsonb->>'kind' = 'productivityTargets'", [a.tenantId])).rows[0].n)).toBe(1);
    // the report reads them: the targets are the page's own settings
    expect((await report()).settings.map(setting => [setting.activityCode, setting.measureUnit, setting.labourTarget, setting.equipmentTarget])).toEqual(expect.arrayContaining([["PLS", "m2", 2.5, null], ["EXC", "m3", 9, 18]]));
  });

  it("the same file again: 0 new, everything unchanged, nothing to confirm", async () => {
    const preview = await analyze(await file(AR, [["PLS", "م²", 2.5, null], ["EXC", "م3", 9, 18]]));
    expect(preview).toMatchObject({ errorCount: 0, canConfirm: false, counts: { create: 0, update: 0, unchanged: 2 } });
    expect(effectsOf(preview).counts).toMatchObject({ new: 0, modified: 0, unchanged: 2 });
  });

  it("one target changed: exactly one modified row (from → to), the others unchanged; only that setting changes", async () => {
    const base64 = await file(["activity code", "unit", "labour target", "equipment target"], [["PLS", "m2", 3, null], ["EXC", "m3", 9, 18]]);
    const preview = await analyze(base64);
    expect(preview.counts).toEqual({ create: 0, update: 1, unchanged: 1 });
    expect(effectsOf(preview).rows).toEqual([{ row: 2, effect: "modified", key: "PLS", detail: "labourTarget 2.5 → 3" }, { row: 3, effect: "unchanged", key: "EXC" }]);
    await confirm(base64);
    expect(await stored()).toEqual([{ code: "EXC", unit: "m3", labour: "9", equipment: "18" }, { code: "PLS", unit: "m2", labour: "3", equipment: null }]);
  });

  it("NEGATIVE: an unknown activity, an unreadable unit, a zero target and a repeated activity are refused with their row; the file is not saved at all", async () => {
    const base64 = await file(AR, [["TIL", "م²", 4, null], ["NOPE", "م²", 1, null], ["EXC", "barrels", 9, 18], ["PLS", "م²", 0, null], ["TIL", "م²", 5, null]]);
    const preview = await analyze(base64);
    expect(preview.canConfirm).toBe(false);
    expect(effectsOf(preview).rows.map(row => [row.row, row.effect])).toEqual([[2, "new"], [3, "unmatched"], [4, "invalid"], [5, "invalid"], [6, "duplicate"]]);
    expect(preview.errors.map(error => [error.rowNumber, error.code])).toEqual(expect.arrayContaining([[3, "PMC_ACTIVITY_NOT_FOUND"], [4, "PMC_PRODUCTIVITY_UNIT_INVALID"], [5, "IMPORT_INVALID_NUMBER"], [6, "IMPORT_DUPLICATE_FILE_KEY"]]));
    expect(await codeOf(confirmPmcImport({ userId: a.owner.id, ...scope(), kind: "productivityTargets", format: "xlsx", base64, approvedHash: preview.fileHash }))).toBe("PROJECT_OS_IMPORT_VALIDATION_FAILED");
    expect((await stored()).map(row => row.code)).toEqual(["EXC", "PLS"]); // TIL, the one good row, was not written either
  });

  it("the unit of an activity with quantities in daily reports: the file refuses the change; the page asks for a confirmation and audits the change with the count", async () => {
    await send("2026-11-03", [{ lineType: "work", pmcUnitId: ids.v1, pmcActivityDefinitionId: ids.pls, reportedStatus: "IN_PROGRESS", actualQuantity: 120 }, { lineType: "labour", label: "Plasterer", quantity: 6, hours: 10, pmcActivityDefinitionId: ids.pls }]);
    // the file: PLS m2 → m3 is refused (its 120 were written in m²); EXC has no report, so its unit may change from the file
    const preview = await analyze(await file(AR, [["PLS", "م3", 3, null], ["EXC", "م.ط", 9, 18]]));
    expect(preview.canConfirm).toBe(false);
    expect(preview.errors).toEqual([{ rowNumber: 2, code: "PMC_PRODUCTIVITY_UNIT_CHANGE_HAS_REPORTS", field: "measureUnit", detail: "PLS: m2 → m3 (1)" }]);
    expect(effectsOf(preview).rows.map(row => [row.key, row.effect, row.detail])).toEqual([["PLS", "invalid", "PMC_PRODUCTIVITY_UNIT_CHANGE_HAS_REPORTS: PLS: m2 → m3 (1)"], ["EXC", "modified", "measureUnit m3 → lm"]]);
    // the page: refused without the confirmation, and nothing changed
    expect(await appCode(a.asOwner.pmc.saveProductivitySetting({ ...scope(), activityCode: "PLS", measureUnit: "m3", labourTarget: 3, equipmentTarget: null }))).toBe("PROJECT_OS_PRODUCTIVITY_UNIT_CHANGE_NEEDS_CONFIRM");
    expect((await stored()).find(row => row.code === "PLS")!.unit).toBe("m2");
    // the same unit with a new target needs no confirmation
    await a.asOwner.pmc.saveProductivitySetting({ ...scope(), activityCode: "PLS", measureUnit: "m2", labourTarget: 2, equipmentTarget: null });
    // confirmed: saved, and the audit row says from what unit and how many reports were written in it
    await a.asOwner.pmc.saveProductivitySetting({ ...scope(), activityCode: "PLS", measureUnit: "m3", labourTarget: 2, equipmentTarget: null, confirmUnitChange: true });
    expect((await stored()).find(row => row.code === "PLS")!.unit).toBe("m3");
    const [audit] = (await client.query<{ metadata: string }>("SELECT metadata FROM audit_logs WHERE tenant_id = $1 AND action = 'pmc.productivity_setting_saved' ORDER BY created_at DESC LIMIT 1", [a.tenantId])).rows;
    expect(JSON.parse(audit.metadata)).toMatchObject({ activityCode: "PLS", measureUnit: "m3", unitChangedFrom: "m2", reportsInPreviousUnit: 1 });
    // an activity with no report changes its unit from the page without a confirmation
    await a.asOwner.pmc.saveProductivitySetting({ ...scope(), activityCode: "EXC", measureUnit: "lm", labourTarget: 9, equipmentTarget: 18 });
    expect((await stored()).find(row => row.code === "EXC")!.unit).toBe("lm");
  });

  it("edge cases of the report: a quantity with no hours and hours with no quantity say «incomplete» and why; two activities in different units stay two rows; 120 m² ÷ 60 h is still 2", async () => {
    // TIL: hours with no quantity on one day; EXC: a quantity with no hours
    await send("2026-11-04", [{ lineType: "labour", label: "Tiler", quantity: 3, hours: 8, pmcActivityDefinitionId: ids.tile }]);
    await send("2026-11-05", [{ lineType: "work", pmcUnitId: ids.v1, pmcActivityDefinitionId: ids.exc, reportedStatus: "IN_PROGRESS", actualQuantity: 40 }]);
    const rows = (await report()).rows;
    expect(rows.map(row => [row.activityCode, row.measureUnit])).toEqual([["EXC", "lm"], ["PLS", "m3"], ["TIL", null]]);
    expect(rows.find(row => row.activityCode === "TIL")!.labour).toMatchObject({ actual: null, missing: "NO_QUANTITY", reportsWithoutQuantity: 1 });
    expect(rows.find(row => row.activityCode === "EXC")!.labour).toMatchObject({ actual: null, missing: "NO_HOURS", reportsWithoutHours: 1 });
    // PLS keeps its own figure in its own unit; nothing adds PLS and EXC (no total across activities exists in the report)
    expect(rows.find(row => row.activityCode === "PLS")!.labour).toMatchObject({ quantity: 120, hours: 60, actual: 2 });
    expect(Object.keys(await report())).not.toContain("total");
  });

  it("NEGATIVE: the site engineer may not import targets, and another company may not import into this project", async () => {
    const base64 = await file(AR, [["TIL", "م²", 4, null]]);
    expect(await codeOf(analyze(base64, a.people.site.id))).not.toBeNull();
    expect(await codeOf(analyzePmcImport({ userId: other.owner.id, ...scope(), kind: "productivityTargets", format: "xlsx", base64 }))).not.toBeNull();
    expect(await codeOf(analyzePmcImport({ userId: other.owner.id, tenantId: other.tenantId, projectId: a.projectId, kind: "productivityTargets", format: "xlsx", base64 }))).not.toBeNull();
    expect((await stored()).map(row => row.code)).toEqual(["EXC", "PLS"]);
  });
});
