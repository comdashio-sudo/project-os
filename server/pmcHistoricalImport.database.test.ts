import pg from "pg";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { analyzePmcImport, confirmPmcImport } from "./pmcImportService";
import { authorizeExternalImport } from "./externalImports";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";
import { completionExportColumns, type CompletionExportText } from "../client/src/lib/completionExport";

const qcText: CompletionExportText = { villa: "Villa", block: "Block", phase: "Phase", model: "Model", activity: "Activity", weight: "Weight", status: "Status", started: "Started", completed: "Completed", qc: "QC", lastBy: "Last by",
  statuses: { NOT_STARTED: "Not started", IN_PROGRESS: "In progress", UNDER_REVIEW: "Under review", COMPLETE: "Complete" }, received: "Received", notReceived: "Not received", unknown: "—", noReceipt: "No quality receipt" };

// Q-17 item 10 — the owner's decision 210-5 (2026-11-13): a status file of work finished before the platform is imported as «historical». Under the company's
// "block" quality rule its completions are not refused for want of an inspection; every cell it writes carries the mark; a later save on the site clears it and
// puts the cell back under the rule; and the database lets a completion through only for a marked row inside the import's own transaction. Synthetic data only.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("210-5: the historical status import and the quality block", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client; let act01 = ""; let block = "";
  const units: Record<string, string> = {};
  const villas = ["700", "701", "702"];
  async function statusFile(list: string[], status = "Complete") {
    const book = new ExcelJS.Workbook(); const sheet = book.addWorksheet("status");
    sheet.addRow(["Unit", "Activity", "Status"]); for (const villa of list) sheet.addRow([Number(villa), "ACT01", status]);
    return Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
  }
  const scope = () => ({ userId: a.owner.id, tenantId: a.tenantId, projectId: a.projectId });
  const cells = async () => (await client.query("SELECT u.unit_number AS villa, p.status, p.historical FROM pmc_unit_activity_progress p JOIN pmc_units u ON u.id = p.unit_id WHERE p.tenant_id = $1 AND p.activity_definition_id = $2 ORDER BY u.unit_number", [a.tenantId, act01])).rows;

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "h210a" });
    b = await createRoleFixture({ label: "h210b" });
    const zone = randomUUID(); const group = randomUUID(); const stage = randomUUID(); block = randomUUID(); act01 = randomUUID();
    await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'Z1', 'Zone 1 (synthetic)')", [zone, a.tenantId, a.projectId]);
    await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, 'BLK 1', 'Block 1')", [block, a.tenantId, a.projectId, zone]);
    for (const villa of [...villas, "703"]) { units[villa] = randomUUID(); await client.query("INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code) VALUES ($1, $2, $3, $4, $5, 'C')", [units[villa], a.tenantId, a.projectId, block, Number(villa)]); }
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'Q01', 'Group 1')", [group, a.tenantId, a.projectId]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, 'S1', 'Stage 1')", [stage, a.tenantId, a.projectId, group]);
    await client.query("INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, weight_percent) VALUES ($1, $2, $3, $4, $5, 'C', 'ACT01', 'Excavation', 100)", [act01, a.tenantId, a.projectId, group, stage]);
    await a.asOwner.policy.set({ tenantId: a.tenantId, qcCompletionMode: "block", qcAcceptedCodes: ["A", "B"], materialApprovalMode: "off" });
  });
  afterAll(async () => {
    for (const fixture of [a, b]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("NEGATIVE (the rule stands): under «block» an ordinary status file that completes villas with no inspection is refused at the analysis, and nothing is written", async () => {
    const base64 = await statusFile(villas);
    const report = await analyzePmcImport({ ...scope(), kind: "status", format: "xlsx", base64 });
    expect(report.errors.map(error => error.code)).toEqual(["QC_NOT_ACCEPTED", "QC_NOT_ACCEPTED", "QC_NOT_ACCEPTED"]);
    expect(report.canConfirm).toBe(false);
    await expect(confirmPmcImport({ ...scope(), kind: "status", format: "xlsx", base64, approvedHash: report.fileHash })).rejects.toThrow("PROJECT_OS_IMPORT_VALIDATION_FAILED");
    expect(await cells()).toEqual([]);
  });

  it("POSITIVE: the same file imported as historical passes, its report says so, every cell it wrote is marked, its history and audit say «historical»", async () => {
    const base64 = await statusFile(villas);
    const report = await analyzePmcImport({ ...scope(), kind: "status", format: "xlsx", base64, historical: true });
    expect(report.errors).toEqual([]);
    expect(report.details).toMatchObject({ historical: true, completing: 3 });
    await confirmPmcImport({ ...scope(), kind: "status", format: "xlsx", base64, approvedHash: report.fileHash, historical: true });
    expect(await cells()).toEqual(villas.map(villa => ({ villa: Number(villa), status: "COMPLETE", historical: true })));
    const notes = await client.query("SELECT DISTINCT h.note FROM pmc_unit_activity_history h WHERE h.tenant_id = $1", [a.tenantId]);
    expect(notes.rows).toEqual([{ note: "import (historical)" }]);
    const audit = await client.query("SELECT metadata FROM audit_logs WHERE tenant_id = $1 AND action = 'pmc.import_confirmed' ORDER BY created_at DESC LIMIT 1", [a.tenantId]);
    const meta = typeof audit.rows[0].metadata === "string" ? JSON.parse(audit.rows[0].metadata) : audit.rows[0].metadata;
    expect(meta).toMatchObject({ kind: "status", historical: true });
    // the villa card shows the mark
    const card = await a.asOwner.pmc.unitCard({ tenantId: a.tenantId, projectId: a.projectId, unitNumber: 700 });
    expect(card?.activities.map(activity => activity.historical)).toEqual([true]);
    // 04-12 15:45 (5) د: the import completes the execution and writes no QC receipt — the completion report (and its Excel file, built from the same
    // columns) shows both: «Complete» and «No quality receipt», never «—»
    const completion = await a.asOwner.pmc.completionReport({ tenantId: a.tenantId, projectId: a.projectId, villa: "700" });
    expect(completion.rows.map(row => ({ status: row.status, qcReceived: row.qcReceived }))).toEqual([{ status: "COMPLETE", qcReceived: null }]);
    const cellsOut = completionExportColumns(qcText).map(column => column.value(completion.rows[0]));
    expect(cellsOut).toContain("Complete"); expect(cellsOut).toContain("No quality receipt");
    const villaCard = await a.asOwner.cells.card({ tenantId: a.tenantId, projectId: a.projectId, unitId: units["700"] });
    expect(villaCard.items?.map(item => ({ status: item.status, qcReceived: item.qcReceived }))).toEqual([{ status: "COMPLETE", qcReceived: null }]);
    // the card reads the receipt row the report reads: a receipt written later (here with no event beside it) is «received» on both, never one of each
    const receipt = randomUUID();
    await client.query("INSERT INTO pmc_qc_receipts (id, tenant_id, project_id, unit_id, activity_definition_id, received, received_on) VALUES ($1, $2, $3, $4, $5, true, current_date)", [receipt, a.tenantId, a.projectId, units["700"], act01]);
    try {
      const [after] = (await a.asOwner.pmc.completionReport({ tenantId: a.tenantId, projectId: a.projectId, villa: "700" })).rows;
      const cardAfter = await a.asOwner.cells.card({ tenantId: a.tenantId, projectId: a.projectId, unitId: units["700"] });
      expect([after.qcReceived, cardAfter.items?.[0]?.qcReceived]).toEqual([true, true]);
    } finally { await client.query("DELETE FROM pmc_qc_receipts WHERE id = $1", [receipt]); }
  });

  it("NEGATIVE: a save on the site clears the mark, and the cell is back under the rule — completing it again without an inspection is refused", async () => {
    await a.asOwner.pmc.setUnitActivityStatus({ tenantId: a.tenantId, projectId: a.projectId, unitId: units["700"], activityDefinitionId: act01, status: "IN_PROGRESS" });
    expect((await cells())[0]).toEqual({ villa: 700, status: "IN_PROGRESS", historical: false });
    await expect(a.asOwner.pmc.setUnitActivityStatus({ tenantId: a.tenantId, projectId: a.projectId, unitId: units["700"], activityDefinitionId: act01, status: "COMPLETE" })).rejects.toThrow("QC_NOT_ACCEPTED");
    const card = await a.asOwner.pmc.unitCard({ tenantId: a.tenantId, projectId: a.projectId, unitNumber: 700 });
    expect(card?.activities.map(activity => activity.historical)).toEqual([false]);
  });

  it("NEGATIVE (the database): a row marked historical without the import's transaction flag is still refused; with the flag, inside one transaction, it passes", async () => {
    await expect(client.query("INSERT INTO pmc_unit_activity_progress (id, tenant_id, project_id, unit_id, activity_definition_id, status, historical) VALUES ($1, $2, $3, $4, $5, 'COMPLETE', true)", [randomUUID(), a.tenantId, a.projectId, units["703"], act01])).rejects.toThrow("QC_NOT_ACCEPTED");
    // the flag alone, on an unmarked row, is not enough either
    await client.query("BEGIN");
    await client.query("SELECT set_config('project_os.pmc_historical_import', 'on', true)");
    await expect(client.query("INSERT INTO pmc_unit_activity_progress (id, tenant_id, project_id, unit_id, activity_definition_id, status) VALUES ($1, $2, $3, $4, $5, 'COMPLETE')", [randomUUID(), a.tenantId, a.projectId, units["703"], act01])).rejects.toThrow("QC_NOT_ACCEPTED");
    await client.query("ROLLBACK");
    await client.query("BEGIN");
    await client.query("SELECT set_config('project_os.pmc_historical_import', 'on', true)");
    await client.query("INSERT INTO pmc_unit_activity_progress (id, tenant_id, project_id, unit_id, activity_definition_id, status, historical) VALUES ($1, $2, $3, $4, $5, 'COMPLETE', true)", [randomUUID(), a.tenantId, a.projectId, units["703"], act01]);
    await client.query("ROLLBACK"); // a check only: nothing kept
    // the flag does not outlive its transaction
    await expect(client.query("INSERT INTO pmc_unit_activity_progress (id, tenant_id, project_id, unit_id, activity_definition_id, status, historical) VALUES ($1, $2, $3, $4, $5, 'COMPLETE', true)", [randomUUID(), a.tenantId, a.projectId, units["703"], act01])).rejects.toThrow("QC_NOT_ACCEPTED");
  });

  it("NEGATIVE: «historical» is refused for any file but statuses, and for another company's project", async () => {
    const base64 = await statusFile(["703"]);
    await expect(analyzePmcImport({ ...scope(), kind: "weights", format: "xlsx", base64, historical: true })).rejects.toThrow("PROJECT_OS_PMC_IMPORT_HISTORICAL_STATUS_ONLY");
    await expect(authorizeExternalImport({ ...scope(), moduleCode: "pmc.weights", context: { historical: true } })).rejects.toThrow("PROJECT_OS_PMC_IMPORT_HISTORICAL_STATUS_ONLY");
    await expect(authorizeExternalImport({ ...scope(), moduleCode: "pmc.status", context: { historical: true } })).resolves.toBeTruthy();
    // tenant isolation: B's owner cannot import into A's project, historical or not
    await expect(analyzePmcImport({ userId: b.owner.id, tenantId: a.tenantId, projectId: a.projectId, kind: "status", format: "xlsx", base64, historical: true })).rejects.toThrow();
    await expect(analyzePmcImport({ userId: b.owner.id, tenantId: b.tenantId, projectId: a.projectId, kind: "status", format: "xlsx", base64, historical: true })).rejects.toThrow();
    expect((await cells()).map(cell => cell.villa)).not.toContain(703);
  });
});
