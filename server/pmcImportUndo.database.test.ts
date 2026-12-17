import ExcelJS from "exceljs";
import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { appRouter } from "./routers";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";

// I3 04-12 17:38 (4) (the owner, Asala acceptance): «delete a test file and explain its effect on its data», for a PMC status file, from «My imported files»
// (dataImports.rollbackPreview / rollback). Through the screen's path (signed PUT → background analysis → confirm job), on a real database, as the
// restricted role: the preview says how many cells go back and writes nothing; the undo puts each cell's previous status back by a new write (never a
// delete); a file whose villas changed after it is refused, naming the villas; another company sees nothing. Synthetic data only.
const SLUG = "asala-import-undo"; const SLUG2 = "asala-import-undo-other";
const P = "a5a1a000-0000-4000-8000-0000000000a1";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
let connection: fixtureDb.Connection; let s3: FakeS3; let tenantId = ""; let ownerId = 0;
const owner = () => appRouter.createCaller({ user: { id: ownerId, openId: "undo-owner", name: "Undo Owner", email: "undo-owner@undo.example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);

const other = () => appRouter.createCaller({ user: { id: otherId, openId: "undo-other", name: "Undo Other", email: "undo-other@undo-other.example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
let otherId = 0; let otherTenantId = "";
async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug IN (?, ?)", [SLUG, SLUG2]);
  for (const { id } of companies) {
    await connection.query("DELETE r FROM data_import_row_results r INNER JOIN data_imports i ON i.id = r.importId WHERE i.tenantId = ?", [id]);
    await connection.query("DELETE e FROM data_import_errors e INNER JOIN data_imports i ON i.id = e.importId WHERE i.tenantId = ?", [id]);
    for (const table of ["data_imports", "audit_logs", "subcontract_work_confirmation_lines", "subcontract_work_confirmations", "pmc_unit_activity_history", "pmc_unit_activity_progress", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "pmc_status_factors", "pmc_verification_statuses", "pmc_units", "pmc_blocks", "pmc_zones", "import_templates"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId IN ('undo-owner', 'undo-other')");
}

type View = Awaited<ReturnType<ReturnType<typeof owner>["dataImports"]["progress"]>>;
async function settle(importId: string): Promise<View> {
  for (const deadline = Date.now() + 90_000; ;) {
    const view = await owner().dataImports.progress({ tenantId, projectId: P, importId });
    if (view.status !== "analyzing" && view.status !== "importing") return view;
    if (Date.now() > deadline) throw new Error(`still ${view.status}`);
    await new Promise(resolve => setTimeout(resolve, 150));
  }
}
async function directImport(moduleCode: "pmc.locations" | "pmc.weights" | "pmc.status", name: string, bytes: Uint8Array) {
  const at = { tenantId, projectId: P };
  const target = await owner().dataImports.createUpload({ ...at, moduleCode, fileName: name, sourceFormat: "xlsx" });
  const put = await fetch(target.uploadUrl, { method: "PUT", headers: target.headers, body: Buffer.from(bytes) });
  if (!put.ok) throw new Error(`PUT failed ${put.status}`);
  const registered = await owner().dataImports.registerUpload({ ...at, moduleCode, fileName: name, sourceFormat: "xlsx", uploadKey: target.uploadKey });
  const analysed = await settle(registered.id);
  // a job that fails answers the confirm with its failure; the import's own row then says failed and why (what the screen polls)
  return { id: registered.id, analysed, confirm: async () => { await owner().dataImports.confirm({ ...at, importId: registered.id }).catch(() => undefined); return settle(registered.id); } };
}
async function workbook(rows: Array<Array<string | number>>) {
  const book = new ExcelJS.Workbook(); const sheet = book.addWorksheet("Sheet1");
  for (const row of rows) sheet.addRow(row);
  return new Uint8Array(await book.xlsx.writeBuffer());
}
const VILLAS = 6, ACTIVITIES = ["S1-A01", "S1-A02", "S2-A01"];
const statusFile = (villas: number[], status: string) => workbook([["رقم الوحدة", "رمز النشاط", "الحالة", "التاريخ"], ...villas.map(villa => ACTIVITIES.map(code => [villa, code, status, "2026-12-01"])).flat()]);
const statuses = async (villa: number) => (await connection.query<{ code: string; status: string }[]>("SELECT d.code, p.status FROM pmc_unit_activity_progress p JOIN pmc_units u ON u.id = p.unitId JOIN pmc_activity_definitions d ON d.id = p.activityDefinitionId WHERE p.tenantId = ? AND p.projectId = ? AND u.unitNumber = ? ORDER BY d.code", [tenantId, P, villa]))[0].map(row => `${row.code}:${row.status}`);
const importState = async (id: string) => (await connection.query<{ status: string }[]>("SELECT status FROM data_imports WHERE id = ?", [id]))[0][0].status;
const notes = async (like: string) => Number((await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_unit_activity_history WHERE tenantId = ? AND projectId = ? AND note LIKE ?", [tenantId, P, like]))[0][0].n);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const cells = async () => Number((await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_unit_activity_progress WHERE tenantId = ? AND projectId = ?", [tenantId, P]))[0][0].n);
const history = async () => Number((await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_unit_activity_history WHERE tenantId = ? AND projectId = ?", [tenantId, P]))[0][0].n);

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("PMC status file: «delete this import» puts each cell's previous status back, or names the villas that stop it", () => {
  let first = ""; let second = "";
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('undo-owner', 'Undo Owner', 'undo-owner@undo.example.test', 'user'), ('undo-other', 'Undo Other', 'undo-other@undo-other.example.test', 'user')");
    ownerId = (await connection.query<{ id: number }[]>("SELECT id FROM users WHERE openId = 'undo-owner'"))[0][0].id;
    otherId = (await connection.query<{ id: number }[]>("SELECT id FROM users WHERE openId = 'undo-other'"))[0][0].id;
    ({ tenantId } = await owner().tenant.create({ legalName: "Asala Import Undo Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    ({ tenantId: otherTenantId } = await other().tenant.create({ legalName: "Other Import Undo Co.", slug: SLUG2, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'UNDO', 'Import undo', 'villas', 'SAR', 'active')", [P, tenantId]);
    const villas = await directImport("pmc.locations", "villas.xlsx", await workbook([["البلوك", "الفيلا", "النموذج"], ...Array.from({ length: VILLAS }, (_, index) => [`B${index < 3 ? 1 : 2}`, index + 1, "A"])]));
    const villasDone = await villas.confirm(); expect(villasDone.failureReason ?? villasDone.status).toBe("completed");
    const weights = await directImport("pmc.weights", "weights.xlsx", await workbook([["القسم", "البند الفرعي", "رمز النشاط", "النشاط", "الوزن", "النموذج"], ["القسم 1", "القسم 1", "S1-A01", "نشاط 1-1", 40, "A"], ["القسم 1", "القسم 1", "S1-A02", "نشاط 1-2", 30, "A"], ["القسم 2", "القسم 2", "S2-A01", "نشاط 2-1", 30, "A"]]));
    const weightsDone = await weights.confirm(); expect(weightsDone.failureReason ?? weightsDone.status).toBe("completed");
    // the first test file: every cell of the six villas «in progress» (18 cells created); the second: villas 1 and 2 «under review» (6 cells moved)
    const one = await directImport("pmc.status", "asala-test-status-1.xlsx", await statusFile([1, 2, 3, 4, 5, 6], "IN_PROGRESS"));
    expect((await one.confirm()).status).toBe("completed"); first = one.id;
    const two = await directImport("pmc.status", "asala-test-status-2.xlsx", await statusFile([1, 2], "UNDER_REVIEW"));
    expect((await two.confirm()).status).toBe("completed"); second = two.id;
  }, 240_000);
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } await s3?.close(); });

  it("NEGATIVE: the first file cannot be taken back — villas 1 and 2 changed after it (the second file); the preview names them, the undo is refused, nothing is written", async () => {
    const at = { tenantId, projectId: P, importId: first };
    expect(await owner().dataImports.rollbackPreview(at)).toEqual({ canRollback: false, reason: "PROJECT_OS_IMPORT_ROLLBACK_CELLS_CHANGED", blockedBy: null, villas: ["1", "2"] });
    expect(await code(owner().dataImports.rollback(at))).toBe("PROJECT_OS_IMPORT_ROLLBACK_CELLS_CHANGED");
    expect(await importState(first)).toBe("completed");
    expect(await statuses(3)).toEqual(["S1-A01:IN_PROGRESS", "S1-A02:IN_PROGRESS", "S2-A01:IN_PROGRESS"]);
    expect(await notes("undo import%")).toBe(0);
  }, 60_000);

  it("ISOLATION: another company's owner can neither preview nor undo this project's import — not with its own company, not with this one", async () => {
    expect(await code(other().dataImports.rollbackPreview({ tenantId, projectId: P, importId: second }))).not.toBe("no error");
    expect(await code(other().dataImports.rollback({ tenantId, projectId: P, importId: second }))).not.toBe("no error");
    expect(await code(other().dataImports.rollbackPreview({ tenantId: otherTenantId, projectId: P, importId: second }))).not.toBe("no error");
    expect(await code(other().dataImports.rollback({ tenantId: otherTenantId, projectId: P, importId: second }))).not.toBe("no error");
    expect(await importState(second)).toBe("completed");
    expect(await statuses(1)).toEqual(["S1-A01:UNDER_REVIEW", "S1-A02:UNDER_REVIEW", "S2-A01:UNDER_REVIEW"]);
  }, 60_000);

  it("POSITIVE: the second file — the preview says 6 cells go back and writes nothing; the undo puts villas 1 and 2 back «in progress» by new history rows, keeps every row, and is not done twice", async () => {
    const at = { tenantId, projectId: P, importId: second };
    const before = { cells: await cells(), history: await history() };
    expect(await owner().dataImports.rollbackPreview(at)).toEqual({ canRollback: true, deleted: {}, restored: { cells: 6 } });
    expect({ cells: await cells(), history: await history() }).toEqual(before); // the preview kept nothing
    expect(await importState(second)).toBe("completed");
    expect(await owner().dataImports.rollback(at)).toMatchObject({ rolledBack: true, restored: { cells: 6 } });
    expect(await statuses(1)).toEqual(["S1-A01:IN_PROGRESS", "S1-A02:IN_PROGRESS", "S2-A01:IN_PROGRESS"]);
    expect(await statuses(2)).toEqual(["S1-A01:IN_PROGRESS", "S1-A02:IN_PROGRESS", "S2-A01:IN_PROGRESS"]);
    expect(await cells()).toBe(before.cells); // never a delete
    expect(await history()).toBe(before.history + 6); // the import's own rows stay; one new row per cell put back
    expect(await notes(`undo import ${second}`)).toBe(6);
    expect(await notes(`import ${second}`)).toBe(6); // each history row of the file names it
    expect(await importState(second)).toBe("cancelled");
    const [audit] = (await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM audit_logs WHERE tenantId = ? AND action = 'data_import_rolled_back' AND entityId = ?", [tenantId, second]))[0];
    expect(audit.n).toBe(1);
    expect(await code(owner().dataImports.rollback(at))).toBe("PROJECT_OS_IMPORT_ROLLBACK_NOT_COMPLETED"); // once
    // the first file is still stopped by villas 1 and 2: the second file and its undo both wrote on them after it
    expect((await owner().dataImports.rollbackPreview({ tenantId, projectId: P, importId: first })).canRollback).toBe(false);
  }, 60_000);

  it("POSITIVE: a new version of the file with an extra column («ملاحظات») — the preview reads it, says the column is ignored, writes nothing until confirmed; once imported, deleting it puts villa 3 back", async () => {
    const extra = await workbook([["رقم الوحدة", "رمز النشاط", "الحالة", "التاريخ", "ملاحظات"], ...ACTIVITIES.map(activity => [3, activity, "UNDER_REVIEW", "2026-12-02", "نسخة تجريبية"])]);
    const third = await directImport("pmc.status", "asala-test-status-3-extra-column.xlsx", extra);
    expect(third.analysed.status).toBe("validated");
    expect(JSON.stringify(third.analysed)).toContain("ملاحظات"); // the report names the column it will not read
    expect(await statuses(3)).toEqual(["S1-A01:IN_PROGRESS", "S1-A02:IN_PROGRESS", "S2-A01:IN_PROGRESS"]); // analysed, not written
    expect((await third.confirm()).status).toBe("completed");
    expect(await statuses(3)).toEqual(["S1-A01:UNDER_REVIEW", "S1-A02:UNDER_REVIEW", "S2-A01:UNDER_REVIEW"]);
    const at = { tenantId, projectId: P, importId: third.id };
    expect(await owner().dataImports.rollbackPreview(at)).toEqual({ canRollback: true, deleted: {}, restored: { cells: 3 } });
    expect(await owner().dataImports.rollback(at)).toMatchObject({ rolledBack: true, restored: { cells: 3 } });
    expect(await statuses(3)).toEqual(["S1-A01:IN_PROGRESS", "S1-A02:IN_PROGRESS", "S2-A01:IN_PROGRESS"]);
    expect(await statuses(4)).toEqual(["S1-A01:IN_PROGRESS", "S1-A02:IN_PROGRESS", "S2-A01:IN_PROGRESS"]); // villas the file did not name are untouched
  }, 120_000);
});
