import ExcelJS from "exceljs";
import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { appRouter } from "./routers";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";
import { buildMatrixWorkbook } from "./domain/smartImport/matrixFixture";
import { detectMatrix } from "./domain/smartImport/matrix";
import { readGrid } from "./domain/smartImport/sheetReader";
import { buildNahedhExport, type NahedhFixtureColumn } from "./domain/smartImport/nahedhFixture";

// Owner's order 2026-12-21, «استيراد ملف ناهض» → the month's weights report, on a real database through the real router as the restricted application role:
// a SYNTHETIC unit matrix (matrixFixture.ts) imported through the platform's own import, dotted WIR codes given to its items, then a SYNTHETIC Nahedh export
// (nahedhFixture.ts) uploaded through the direct upload. The preview writes nothing; the Excel is audited; storing the month is PMC management only, keeps
// the report beside the platform's with source «nahedh», the original file and one audit row; the same file again is the same report; another file for
// the month is refused; another company reads nothing; the platform's progress is unchanged.
const T = "79000000-0000-4000-8000-0000000008a1";
const P = "79000000-0000-4000-8000-0000000008a2";
const T_OTHER = "79000000-0000-4000-8000-0000000008b1";
const P_OTHER = "79000000-0000-4000-8000-0000000008b2";
const UNITS = 30;
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
let connection: fixtureDb.Connection;
let s3: FakeS3;
const users = { manager: 0, reader: 0, other: 0 };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@nahedh.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"] });
const scope = { tenantId: T, projectId: P };
const one = async <R,>(sql: string, params: unknown[] = []) => (await connection.query<any[]>(sql, params))[0] as R[];
const n = async (sql: string, params: unknown[] = []) => Number((await one<{ n: number }>(sql, params))[0].n);
const code = async (promise: Promise<unknown>) => { try { await promise; return "OK"; } catch (error) { return (error as { message?: string }).message ?? String(error); } };
let fileA: Uint8Array; let fileB: Uint8Array; let undated: Uint8Array; let wrong: Uint8Array; let tableFile: Uint8Array; let tableNoWir: Uint8Array;
let itemCount = 0;

async function clear() {
  const t = [T, T_OTHER];
  await connection.query("DELETE FROM audit_logs WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM pmc_weights_reports WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM data_import_sources WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM import_source_profiles WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE r FROM data_import_row_results r INNER JOIN data_imports i ON i.id = r.importId WHERE i.tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM data_imports WHERE tenantId IN (?, ?)", t);
  for (const table of ["pmc_unit_activity_history", "pmc_unit_activity_progress", "pmc_baselines", "pmc_status_factors", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "pmc_units", "pmc_blocks", "pmc_zones"]) await connection.query(`DELETE FROM ${table} WHERE tenantId IN (?, ?)`, t);
  await connection.query("DELETE mr FROM membership_roles mr INNER JOIN roles r ON r.id = mr.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM roles WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM memberships WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM tenant_entitlements WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM subscriptions WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM projects WHERE id IN (?, ?)", [P, P_OTHER]);
  await connection.query("DELETE FROM companies WHERE id IN (?, ?)", t);
  await connection.query("DELETE FROM users WHERE openId LIKE 'nw-%'");
}

type Caller = ReturnType<typeof callerFor>;
async function importMatrix(caller: Caller, bytes: Uint8Array) {
  const target = await caller.smartImport.createUpload({ ...scope, fileName: "matrix.xlsx" });
  expect((await fetch(target.uploadUrl, { method: "PUT", headers: target.headers, body: Buffer.from(bytes) })).ok).toBe(true);
  const analysis = await caller.smartImport.analyze({ ...scope, uploadKey: target.uploadKey, fileName: "matrix.xlsx" });
  expect(analysis.matrixPlan?.errors).toEqual([]);
  await caller.smartImport.confirm({ ...scope, uploadKey: target.uploadKey, fileName: "matrix.xlsx", kind: "unitMatrix", forced: {} as never, approvedHash: analysis.matrixPlan!.fileHash, profileName: "nahedh test" });
}
async function uploaded(caller: Caller, bytes: Uint8Array, at = scope) {
  const target = await caller.directUploads.create({ ...at, purpose: "consultantExport", fileName: "nahedh.xlsx", contentType: XLSX });
  expect((await fetch(target.uploadUrl, { method: "PUT", headers: target.headers, body: Buffer.from(bytes) })).status).toBe(200);
  return target.uploadKey;
}
const counts = async () => ({ audit: await n("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ?", [T]), reports: await n("SELECT COUNT(*) AS n FROM pmc_weights_reports WHERE tenantId = ?", [T]), stored: Array.from(s3.objects.keys()).filter(key => key.includes("/weights-report/")).length, progress: await n("SELECT COUNT(*) AS n FROM pmc_unit_activity_progress WHERE tenantId = ?", [T]), history: await n("SELECT COUNT(*) AS n FROM pmc_unit_activity_history WHERE tenantId = ?", [T]) });

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("the Nahedh export into the monthly weights report on a real database", () => {
  beforeAll(async () => {
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('nw-manager','Manager','nw-manager@nahedh.example.test','user'),('nw-reader','Reader','nw-reader@nahedh.example.test','user'),('nw-other','Other','nw-other@nahedh.example.test','user')");
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'nw-%'");
    for (const key of ["manager", "reader", "other"] as const) users[key] = rows.find(r => r.openId === `nw-${key}`)!.id;
    await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, 'Nahedh Tenant', 'nahedh-tenant'), (?, 'Nahedh Other', 'nahedh-other')", [T, T_OTHER]);
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'NW-A', 'Synthetic villas', 'villas', 'SAR', 'active'), (?, ?, 'NW-B', 'Other project', 'villas', 'SAR', 'active')", [P, T, P_OTHER, T_OTHER]);
    await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES ('nw-sub-a', ?, 'ALL-IN-ONE', 'active', NOW()), ('nw-sub-b', ?, 'ALL-IN-ONE', 'active', NOW())", [T, T_OTHER]);
    await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES ('nw-ent-a', ?, 'nw-sub-a', 'PROJECT', true, NOW()), ('nw-ent-b', ?, 'nw-sub-b', 'PROJECT', true, NOW())", [T, T_OTHER]);
    for (const permission of ["project.read", "project.wbs.manage", "project.pmc.read", "project.pmc.update", "project.pmc.manage"]) await connection.query("INSERT IGNORE INTO permissions (id, code, name, productCode) VALUES (UUID(), ?, ?, 'PROJECT')", [permission, permission]);
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('nw-r-manager', ?, 'NW_MANAGER','Manager','PROJECT'), ('nw-r-reader', ?, 'NW_READER','Reader','PROJECT'), ('nw-r-other', ?, 'NW_OTHER','Other','PROJECT')", [T, T, T_OTHER]);
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'nw-r-manager', id FROM permissions WHERE code IN ('project.read','project.wbs.manage','project.pmc.read','project.pmc.update','project.pmc.manage')");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'nw-r-reader', id FROM permissions WHERE code IN ('project.read','project.pmc.read')");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'nw-r-other', id FROM permissions WHERE code IN ('project.read','project.pmc.read','project.pmc.manage')");
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('nw-m-manager', ?, ?, 'active'), ('nw-m-reader', ?, ?, 'active'), ('nw-m-other', ?, ?, 'active')", [T, users.manager, T, users.reader, T_OTHER, users.other]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('nw-mr-manager','nw-m-manager','nw-r-manager','company'),('nw-mr-reader','nw-m-reader','nw-r-reader','company'),('nw-mr-other','nw-m-other','nw-r-other','company')");
    const matrix = await buildMatrixWorkbook({ units: UNITS, reportDate: new Date(Date.UTC(2026, 10, 30)) });
    await importMatrix(callerFor(users.manager, "nw-manager"), matrix.bytes);
    // the synthetic items get dotted WIR numbers as the weights file writes them (a trailing space)
    const items = await one<{ code: string }>("SELECT DISTINCT code FROM pmc_activity_definitions WHERE tenant_id = ? ORDER BY code", [T]);
    itemCount = items.length;
    for (const [i, item] of items.entries()) await connection.query("UPDATE pmc_activity_definitions SET wir_code = ? WHERE tenant_id = ? AND code = ?", [`WIR.9.${1 + (i % 5)}.${700 + i} `, T, item.code]);
    const units = await one<{ zone: string; block: string; label: string }>("SELECT z.code AS zone, b.name AS block, COALESCE(u.villa_label, u.unit_number::text) AS label FROM pmc_units u JOIN pmc_blocks b ON b.id = u.block_id JOIN pmc_zones z ON z.id = b.zone_id WHERE u.tenant_id = ? ORDER BY u.unit_number", [T]);
    // the file: every item but the last (one platform item not in the file), one WIR the platform does not have; every unit but the last, and one unit not in the project
    const columns: NahedhFixtureColumn[] = [...items.slice(0, -1).map((item, i) => ({ wir: `WIR.9.${1 + (i % 5)}.${700 + i}`, name: `Synthetic ${item.code}`, division: `DIVISION 0${1 + Math.floor(i / 20)} : SYN`, subgroup: `G${Math.floor(i / 5)}`, weight: 0.0072 })),
      { wir: "WIR.9.9.9999", name: "Not on the platform", division: "DIVISION 99 : SYN", subgroup: "GX", weight: 0.01 }];
    const fileUnits = [...units.slice(0, -1).map(unit => ({ zone: unit.zone, block: unit.block, unit: unit.label })), { zone: units[0].zone, block: units[0].block, unit: "9999" }];
    const cells = (shift: number) => fileUnits.map((_unit, u) => columns.map((_column, c) => (u + c + shift) % 3 !== 0));
    fileA = await buildNahedhExport({ columns, units: fileUnits, cells: cells(0), sheetName: "2026-11-30 09-00-00am" });
    fileB = await buildNahedhExport({ columns, units: fileUnits, cells: cells(1), sheetName: "2026-11-29 09-00-00am" });
    // a ratio the file's cells do not give; the monthly sheet as the project's weights table (its WIR row filled with the file's numbers), and one item without its WIR
    const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from(fileA) as never); book.worksheets[0].getCell(8, 7).value = "99.99%"; wrong = new Uint8Array(await book.xlsx.writeBuffer());
    const sheet = new ExcelJS.Workbook(); await sheet.xlsx.load(Buffer.from(matrix.bytes) as never);
    const detected = detectMatrix(((await readGrid(matrix.bytes, "xlsx")) as { sheets: never[] }).sheets[0]); if (!detected.ok) throw new Error(detected.reason);
    for (let c = 1; c <= sheet.worksheets[0].columnCount; c++) sheet.worksheets[0].getCell(7, c).value = null; // the row under the header becomes the row of WIR numbers
    detected.model.activities.forEach((activity, i) => { sheet.worksheets[0].getCell(7, activity.column).value = i < columns.length - 1 ? columns[i].wir : "WIR.9.8.8888"; }); tableFile = new Uint8Array(await sheet.xlsx.writeBuffer());
    sheet.worksheets[0].getCell(7, detected.model.activities[3].column).value = null; tableNoWir = new Uint8Array(await sheet.xlsx.writeBuffer());
    undated = await buildNahedhExport({ columns, units: fileUnits, cells: cells(0), sheetName: "Export" });
  }, 300_000);
  afterAll(async () => { await clear(); await connection.end(); await s3.close(); });

  it("the preview (PMC reader): what matched, with nothing written — no row, no audit, no stored file, the platform's progress untouched", async () => {
    const reader = callerFor(users.reader, "nw-reader");
    const uploadKey = await uploaded(reader, fileA);
    const before = await counts();
    const result = await reader.pmc.nahedhWeightsPreview({ ...scope, uploadKey, fileName: "nahedh.xlsx", locale: "en" });
    expect(result).toMatchObject({ asOf: "2026-11-30", month: "2026-11", canConfirm: true, stored: null });
    expect(result.preview.units).toMatchObject({ inFile: UNITS, onPlatform: UNITS - 1 });
    expect(result.preview.units.notOnPlatform.map(unit => unit.unit)).toEqual(["9999"]);
    expect(result.preview.units.platformUnitsNotInFile).toHaveLength(1);
    expect(result.preview.ratio).toMatchObject({ compared: UNITS, equal: UNITS, different: 0 });
    expect(result.preview.items).toMatchObject({ inFile: itemCount, inReport: itemCount, onPlatform: itemCount - 1 });
    expect(result.preview.items.notOnPlatform.map(item => item.wir)).toEqual(["WIR.9.9.9999"]);
    expect(result.preview.items.platformItemsNotInFile).toHaveLength(1);
    expect(result.preview.cells.ok).toBeGreaterThan(0);
    expect(result.preview.consultantProgress).toBeGreaterThan(0);
    expect(await counts()).toEqual(before);
  }, 120_000);

  it("the Excel right after the preview: the report and its comparison sheets, audited as an export", async () => {
    const reader = callerFor(users.reader, "nw-reader");
    const uploadKey = await uploaded(reader, fileA);
    const file = await reader.pmc.nahedhWeightsExport({ ...scope, uploadKey, fileName: "nahedh.xlsx", locale: "ar" });
    expect(file.fileName).toBe("تقرير الأوزان من ناهض Synthetic villas 2026-11-30.xlsx");
    expect(file).toMatchObject({ units: UNITS, items: itemCount });
    const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from(file.base64, "base64") as never);
    expect(book.worksheets.map(sheet => sheet.name)).toEqual(["الإنجاز التفصيلي", "الملخص", "مقارنة الوحدات", "مقارنة البنود", "الفروقات", "غير المطابق"]);
    const audit = await one<{ metadata: string; actorUserId: number }>("SELECT metadata, actorUserId FROM audit_logs WHERE tenantId = ? AND action = 'data_export_generated'", [T]);
    expect(audit.map(row => JSON.parse(row.metadata).export)).toContain("pmc_weights_report_nahedh");
    expect(audit[0].actorUserId).toBe(users.reader);
  }, 120_000);

  it("NEGATIVE (permission and isolation): the reader cannot store; another company cannot read this project nor use this upload; dates refused", async () => {
    const reader = callerFor(users.reader, "nw-reader");
    const uploadKey = await uploaded(reader, fileA);
    const { fileSha256 } = await reader.pmc.nahedhWeightsPreview({ ...scope, uploadKey, fileName: "nahedh.xlsx", locale: "en" });
    await expect(reader.pmc.nahedhWeightsConfirm({ ...scope, uploadKey, fileName: "nahedh.xlsx", approvedSha256: fileSha256 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const other = callerFor(users.other, "nw-other");
    await expect(other.pmc.nahedhWeightsPreview({ ...scope, uploadKey, fileName: "nahedh.xlsx", locale: "en" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(other.directUploads.create({ ...scope, purpose: "consultantExport", fileName: "x.xlsx", contentType: XLSX })).rejects.toMatchObject({ code: "FORBIDDEN" });
    // their own project, this company's upload key: the key is not theirs
    expect(await code(other.pmc.nahedhWeightsPreview({ tenantId: T_OTHER, projectId: P_OTHER, uploadKey, fileName: "nahedh.xlsx", locale: "en" }))).toMatch(/PROJECT_OS_IMPORT_UPLOAD_KEY_INVALID/);
    expect(await code(reader.pmc.nahedhWeightsPreview({ ...scope, uploadKey, fileName: "nahedh.xlsx", asOf: "2999-01-31", locale: "en" }))).toMatch(/PROJECT_OS_NAHEDH_DATE_IN_FUTURE/);
    const noDate = await uploaded(reader, undated);
    expect(await code(reader.pmc.nahedhWeightsPreview({ ...scope, uploadKey: noDate, fileName: "nahedh.xlsx", locale: "en" }))).toMatch(/PROJECT_OS_NAHEDH_DATE_REQUIRED/);
    expect((await reader.pmc.nahedhWeightsPreview({ ...scope, uploadKey: noDate, fileName: "nahedh.xlsx", asOf: "2026-11-30", locale: "en" })).month).toBe("2026-11");
    expect(await n("SELECT COUNT(*) AS n FROM pmc_weights_reports WHERE tenantId IN (?, ?)", [T, T_OTHER])).toBe(0);
  }, 120_000);

  it("storing the month (PMC management): beside the platform's report with source «nahedh», the original kept, one audit row; the same file again is the same report; another file is refused; the platform's progress unchanged", async () => {
    const manager = callerFor(users.manager, "nw-manager");
    const progressBefore = (await manager.pmc.progress(scope)).projectProgressPercent;
    const platform = await manager.pmc.storeWeightsReportMonth({ ...scope, month: "2026-11" });
    expect(platform.created).toBe(true);
    const uploadKey = await uploaded(manager, fileA);
    const preview = await manager.pmc.nahedhWeightsPreview({ ...scope, uploadKey, fileName: "nahedh.xlsx", locale: "ar" });
    expect(await code(manager.pmc.nahedhWeightsConfirm({ ...scope, uploadKey, fileName: "nahedh.xlsx", approvedSha256: "0".repeat(64) }))).toMatch(/PROJECT_OS_PMC_IMPORT_FILE_CHANGED/);
    const before = await counts();
    const stored = await manager.pmc.nahedhWeightsConfirm({ ...scope, uploadKey, fileName: "nahedh.xlsx", approvedSha256: preview.fileSha256 });
    expect(stored).toMatchObject({ created: true, month: "2026-11", source: "nahedh" });
    const after = await counts();
    expect(after).toMatchObject({ reports: before.reports + 1, audit: before.audit + 1, stored: before.stored + 2, progress: before.progress, history: before.history });
    expect((await manager.pmc.progress(scope)).projectProgressPercent).toBe(progressBefore);
    const [row] = await one<{ source: string; sourceFileName: string; sourceFileSha256: string; sourceFileKey: string; units: number; createdByUserId: number }>("SELECT source, sourceFileName, sourceFileSha256, sourceFileKey, units, createdByUserId FROM pmc_weights_reports WHERE id = ?", [stored.id]);
    expect(row).toMatchObject({ source: "nahedh", sourceFileName: "nahedh.xlsx", sourceFileSha256: preview.fileSha256, units: UNITS, createdByUserId: users.manager });
    expect(Buffer.from(s3.objects.get(row.sourceFileKey)!.body).equals(Buffer.from(fileA))).toBe(true);
    const [audit] = await one<{ metadata: string }>("SELECT metadata FROM audit_logs WHERE tenantId = ? AND action = 'pmc.weights_report_stored' AND metadata LIKE '%nahedh%'", [T]);
    expect(JSON.parse(audit.metadata)).toMatchObject({ source: "nahedh", month: "2026-11", sourceFileName: "nahedh.xlsx", sourceFileSha256: preview.fileSha256, unitsOnPlatform: UNITS - 1, itemsOnPlatform: itemCount - 1, okCells: preview.preview.cells.ok });
    // the list: the month twice, one per source
    const list = await callerFor(users.reader, "nw-reader").pmc.weightsReports(scope);
    expect(list.reports.filter(report => report.month === "2026-11").map(report => report.source).sort()).toEqual(["nahedh", "platform"]);
    // idempotent on the same file (uploaded again); another file for the month refused
    const again = await uploaded(manager, fileA);
    expect(await manager.pmc.nahedhWeightsConfirm({ ...scope, uploadKey: again, fileName: "nahedh.xlsx", approvedSha256: preview.fileSha256 })).toEqual({ created: false, replaced: false, id: stored.id, month: "2026-11", source: "nahedh" });
    const otherFile = await uploaded(manager, fileB);
    const otherPreview = await manager.pmc.nahedhWeightsPreview({ ...scope, uploadKey: otherFile, fileName: "b.xlsx", locale: "ar" });
    expect(otherPreview.stored).toMatchObject({ id: stored.id, sameFile: false });
    expect(await code(manager.pmc.nahedhWeightsConfirm({ ...scope, uploadKey: otherFile, fileName: "b.xlsx", asOf: "2026-11-30", approvedSha256: otherPreview.fileSha256 }))).toMatch(/PROJECT_OS_NAHEDH_MONTH_STORED/);
    expect(await n("SELECT COUNT(*) AS n FROM pmc_weights_reports WHERE tenantId = ? AND source = 'nahedh'", [T])).toBe(1);
    // replaced only when asked for: the same row, the new file, the earlier object kept and named in the audit row; the platform's progress untouched
    const [first] = await one<{ fileKey: string }>("SELECT fileKey FROM pmc_weights_reports WHERE id = ?", [stored.id]);
    expect(await manager.pmc.nahedhWeightsConfirm({ ...scope, uploadKey: otherFile, fileName: "b.xlsx", asOf: "2026-11-30", approvedSha256: otherPreview.fileSha256, replace: true })).toEqual({ created: true, replaced: true, id: stored.id, month: "2026-11", source: "nahedh" });
    const [second] = await one<{ fileKey: string; sourceFileSha256: string }>("SELECT fileKey, sourceFileSha256 FROM pmc_weights_reports WHERE id = ?", [stored.id]);
    expect(second.sourceFileSha256).toBe(otherPreview.fileSha256); expect(second.fileKey).not.toBe(first.fileKey); expect(s3.objects.has(first.fileKey)).toBe(true);
    const replacedAudit = (await one<{ metadata: string }>("SELECT metadata FROM audit_logs WHERE tenantId = ? AND action = 'pmc.weights_report_stored'", [T])).map(entry => JSON.parse(entry.metadata)).filter(entry => entry.replaced);
    expect(replacedAudit).toHaveLength(1); expect(replacedAudit[0].replaced).toMatchObject({ fileKey: first.fileKey, sourceFileName: "nahedh.xlsx" });
    expect((await manager.pmc.progress(scope)).projectProgressPercent).toBe(progressBefore);
    // the platform's month is still the platform's: storing it again returns it
    expect((await manager.pmc.storeWeightsReportMonth({ ...scope, month: "2026-11" })).id).toBe(platform.id);
    // a reader downloads the consultant's stored file
    const link = await callerFor(users.reader, "nw-reader").pmc.downloadWeightsReport({ ...scope, reportId: stored.id });
    expect(link.fileName).toContain("ناهض");
  }, 180_000);

  it("the weights table: saved by PMC management with one audit row, then the report's names and order; refused without its WIR numbers; kept inside the project; the catalogue unchanged", async () => {
    const reader = callerFor(users.reader, "nw-reader"); const manager = callerFor(users.manager, "nw-manager");
    expect(await reader.pmc.nahedhWeightsTable(scope)).toBeNull();
    await expect(reader.pmc.saveNahedhWeightsTable({ ...scope, uploadKey: await uploaded(reader, tableFile), fileName: "monthly.xlsx" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await code(manager.pmc.saveNahedhWeightsTable({ ...scope, uploadKey: await uploaded(manager, tableNoWir), fileName: "monthly.xlsx" }))).toMatch(/PROJECT_OS_NAHEDH_TABLE_WIR/);
    expect(await code(manager.pmc.saveNahedhWeightsTable({ ...scope, uploadKey: await uploaded(manager, fileA), fileName: "nahedh.xlsx" }))).toMatch(/PROJECT_OS_NAHEDH_TABLE_NOT_RECOGNISED/);
    const catalogue = async () => JSON.stringify(await one("SELECT code, name, wir_code, weight_percent FROM pmc_activity_definitions WHERE tenant_id = ? ORDER BY id", [T]));
    const before = await catalogue();
    expect(await manager.pmc.saveNahedhWeightsTable({ ...scope, uploadKey: await uploaded(manager, tableFile), fileName: "monthly.xlsx" })).toMatchObject({ fileName: "monthly.xlsx", items: itemCount });
    expect(await catalogue()).toBe(before);
    expect(await n("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ? AND action = 'pmc.nahedh_weights_table_saved'", [T])).toBe(1);
    expect(await reader.pmc.nahedhWeightsTable(scope)).toMatchObject({ fileName: "monthly.xlsx", items: itemCount });
    await expect(callerFor(users.other, "nw-other").pmc.nahedhWeightsTable(scope)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const result = await reader.pmc.nahedhWeightsPreview({ ...scope, uploadKey: await uploaded(reader, fileA), fileName: "nahedh.xlsx", locale: "ar" });
    expect(result).toMatchObject({ canConfirm: true, table: { fileName: "monthly.xlsx" } });
    expect(result.preview.items).toMatchObject({ named: { table: itemCount - 1, platform: 0, file: 1 }, addedToTable: [{ wir: "WIR.9.9.9999", name: "Not on the platform" }] });
    expect(result.preview.items.tableOnly.map(item => item.wir)).toEqual(["WIR.9.8.8888"]);
  }, 180_000);

  it("NEGATIVE: a file whose villa ratio its own cells do not give is previewed and never stored", async () => {
    const manager = callerFor(users.manager, "nw-manager"); const uploadKey = await uploaded(manager, wrong);
    const result = await manager.pmc.nahedhWeightsPreview({ ...scope, uploadKey, fileName: "wrong.xlsx", asOf: "2026-10-31", locale: "ar" });
    expect(result.canConfirm).toBe(false); expect(result.preview.ratio.different).toBe(1);
    expect(await code(manager.pmc.nahedhWeightsConfirm({ ...scope, uploadKey, fileName: "wrong.xlsx", asOf: "2026-10-31", approvedSha256: result.fileSha256 }))).toMatch(/PROJECT_OS_NAHEDH_RATIO_DIFFERS/);
    expect(await n("SELECT COUNT(*) AS n FROM pmc_weights_reports WHERE tenantId = ? AND month = '2026-10'", [T])).toBe(0);
  }, 120_000);

  it("the billing of a stored Nahedh report: only with the financial permission; the period since the stored report before it; the Excel audited; another company refused", async () => {
    const manager = callerFor(users.manager, "nw-manager"); const reader = callerFor(users.reader, "nw-reader");
    const store = async (bytes: Uint8Array, asOf: string) => { const uploadKey = await uploaded(manager, bytes); const seen = await manager.pmc.nahedhWeightsPreview({ ...scope, uploadKey, fileName: "n.xlsx", asOf, locale: "ar" }); return manager.pmc.nahedhWeightsConfirm({ ...scope, uploadKey, fileName: "n.xlsx", asOf, approvedSha256: seen.fileSha256, replace: true }); };
    await store(fileB, "2026-09-30"); const now = await store(fileA, "2026-10-31"); const input = { ...scope, reportId: now.id, locale: "en" as const };
    await expect(manager.pmc.nahedhBilling(input)).rejects.toMatchObject({ code: "FORBIDDEN" }); await expect(reader.pmc.exportNahedhBilling(input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await connection.query("INSERT IGNORE INTO permissions (id, code, name, productCode) VALUES (UUID(), 'project.budget.manage', 'project.budget.manage', 'PROJECT')");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'nw-r-manager', id FROM permissions WHERE code = 'project.budget.manage'");
    expect((await manager.pmc.nahedhBilling(input)).contractValue).toBe(0); expect(await code(manager.pmc.exportNahedhBilling(input))).toMatch(/PROJECT_OS_NAHEDH_BILLING_CONTRACT/);
    await connection.query("UPDATE projects SET contractValue = 1000000 WHERE id = ?", [P]);
    const claim = await manager.pmc.nahedhBilling(input); const reports = (await manager.pmc.weightsReports(scope)).reports.filter(report => report.source === "nahedh"); const progress = (month: string) => reports.find(report => report.month === month)!.progressPercent;
    expect(claim).toMatchObject({ month: "2026-10", previousAsOf: "2026-09-30", contractValue: 1000000, missing: { units: 0, items: [] } });
    expect(claim.toDate).toBeCloseTo(progress("2026-10") * 10000, 0); expect(claim.billedBefore).toBeCloseTo(progress("2026-09") * 10000, 0); expect(claim.current).toBeCloseTo(claim.toDate - claim.billedBefore, 2);
    expect(claim.divisions.reduce((sum, division) => sum + division.toDate, 0)).toBeCloseTo(claim.toDate, 0); expect(claim.added).toBeGreaterThan(0); expect(claim.withdrawn).toBeGreaterThan(0);
    expect(await manager.pmc.nahedhBilling({ ...input, billedBefore: 1000 })).toMatchObject({ billedBefore: 1000, current: Math.round((claim.toDate - 1000) * 100) / 100 });
    const file = await manager.pmc.exportNahedhBilling(input); const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from(file.base64, "base64") as never); expect(book.worksheets).toHaveLength(4);
    const audit = (await one<{ metadata: string }>("SELECT metadata FROM audit_logs WHERE tenantId = ? AND action = 'data_export_generated'", [T])).map(row => JSON.parse(row.metadata)).filter(row => row.export === "pmc_nahedh_billing");
    expect(audit).toEqual([expect.objectContaining({ month: "2026-10", previousMonth: "2026-09", contractValue: 1000000 })]);
    await expect(callerFor(users.other, "nw-other").pmc.nahedhBilling(input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const platformReport = (await manager.pmc.weightsReports(scope)).reports.find(report => report.source === "platform")!; await expect(manager.pmc.nahedhBilling({ ...input, reportId: platformReport.id })).rejects.toMatchObject({ code: "NOT_FOUND" });
  }, 180_000);
});
