import { createHash } from "node:crypto";
import ExcelJS from "exceljs";
import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { appRouter } from "./routers";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";
import { buildMatrixWorkbook } from "./domain/smartImport/matrixFixture";
import { createScheduledWeightsReportsHandler } from "./scheduledWeightsReports";
import { runMonthlyWeightsReports } from "./pmcWeightsReport";

// Owner's order 2026-12-20, «تقرير أوزان بنود المشروع», on a real database through the real router as the restricted application role: a SYNTHETIC unit
// matrix (matrixFixture.ts; nothing real) imported for October and again for November through the platform's own import, then the report as of a day —
// the history cut (October's file as of 31 October, November's as of 30 November, nothing before the first), the weights, the formulas' results equal to
// the platform's own unit percentages, the audit row; the reader without PMC management cannot store a month; another company cannot read it; and the
// month-end cron through its handler (Riyadh's midnight decides the month, a second run stores nothing), the file kept in an S3 double at the S3 boundary.
const T = "79000000-0000-4000-8000-0000000007a1";
const P = "79000000-0000-4000-8000-0000000007a2";
const T_OTHER = "79000000-0000-4000-8000-0000000007b1";
const P_OTHER = "79000000-0000-4000-8000-0000000007b2";
const UNITS = 30;
const SECRET = "weights-cron-secret-for-tests-0123456789";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
let connection: fixtureDb.Connection;
let s3: FakeS3;
const users = { manager: 0, reader: 0, other: 0 };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@weights.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"] });
const scope = { tenantId: T, projectId: P };
const one = async <R,>(sql: string, params: unknown[] = []) => (await connection.query<any[]>(sql, params))[0] as R[];
const n = async (sql: string, params: unknown[] = []) => Number((await one<{ n: number }>(sql, params))[0].n);
const truth: { october?: number[]; november?: number[] } = {};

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
  await connection.query("DELETE FROM users WHERE openId LIKE 'wr-%'");
}

type Caller = ReturnType<typeof callerFor>;
async function importMatrix(caller: Caller, fileName: string, bytes: Uint8Array) {
  const target = await caller.smartImport.createUpload({ ...scope, fileName });
  const put = await fetch(target.uploadUrl, { method: "PUT", headers: target.headers, body: Buffer.from(bytes) });
  if (!put.ok) throw new Error(`PUT failed ${put.status}`);
  const analysis = await caller.smartImport.analyze({ ...scope, uploadKey: target.uploadKey, fileName });
  expect(analysis.matrixPlan?.errors).toEqual([]);
  await caller.smartImport.confirm({ ...scope, uploadKey: target.uploadKey, fileName, kind: "unitMatrix", forced: {} as never, approvedHash: analysis.matrixPlan!.fileHash, ...(analysis.profile ? { profileId: analysis.profile.id } : { profileName: "weights report test" }) });
}
const workbook = async (base64: string) => { const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from(base64, "base64") as never); return book; };
const resultOf = (value: ExcelJS.CellValue) => (value && typeof value === "object" && "formula" in value ? Number((value as { result?: unknown }).result ?? 0) : Number(value ?? 0));

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("the monthly weights report on a real database", () => {
  beforeAll(async () => {
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('wr-manager','Manager','wr-manager@weights.example.test','user'),('wr-reader','Reader','wr-reader@weights.example.test','user'),('wr-other','Other','wr-other@weights.example.test','user')");
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'wr-%'");
    for (const key of ["manager", "reader", "other"] as const) users[key] = rows.find(r => r.openId === `wr-${key}`)!.id;
    await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, 'Weights Tenant', 'weights-tenant'), (?, 'Weights Other', 'weights-other')", [T, T_OTHER]);
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'WR-A', 'Synthetic villas', 'villas', 'SAR', 'active'), (?, ?, 'WR-B', 'Other project', 'villas', 'SAR', 'active')", [P, T, P_OTHER, T_OTHER]);
    await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES ('wr-sub-a', ?, 'ALL-IN-ONE', 'active', NOW()), ('wr-sub-b', ?, 'ALL-IN-ONE', 'active', NOW())", [T, T_OTHER]);
    await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES ('wr-ent-a', ?, 'wr-sub-a', 'PROJECT', true, NOW()), ('wr-ent-b', ?, 'wr-sub-b', 'PROJECT', true, NOW())", [T, T_OTHER]);
    for (const code of ["project.read", "project.wbs.manage", "project.pmc.read", "project.pmc.update", "project.pmc.manage"]) await connection.query("INSERT IGNORE INTO permissions (id, code, name, productCode) VALUES (UUID(), ?, ?, 'PROJECT')", [code, code]);
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('wr-r-manager', ?, 'WR_MANAGER','Manager','PROJECT'), ('wr-r-reader', ?, 'WR_READER','Reader','PROJECT'), ('wr-r-other', ?, 'WR_OTHER','Other','PROJECT')", [T, T, T_OTHER]);
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'wr-r-manager', id FROM permissions WHERE code IN ('project.read','project.wbs.manage','project.pmc.read','project.pmc.update','project.pmc.manage')");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'wr-r-reader', id FROM permissions WHERE code IN ('project.read','project.pmc.read')");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'wr-r-other', id FROM permissions WHERE code IN ('project.read','project.pmc.read','project.pmc.manage')");
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('wr-m-manager', ?, ?, 'active'), ('wr-m-reader', ?, ?, 'active'), ('wr-m-other', ?, ?, 'active')", [T, users.manager, T, users.reader, T_OTHER, users.other]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('wr-mr-manager','wr-m-manager','wr-r-manager','company'),('wr-mr-reader','wr-m-reader','wr-r-reader','company'),('wr-mr-other','wr-m-other','wr-r-other','company')");
    // October: the first 60 activities at most; November: the whole shape (the fixture's own truth gives each unit's percentage)
    const manager = callerFor(users.manager, "wr-manager");
    const october = await buildMatrixWorkbook({ units: UNITS, completeBefore: 60, reportDate: new Date(Date.UTC(2026, 9, 31)) });
    const november = await buildMatrixWorkbook({ units: UNITS, reportDate: new Date(Date.UTC(2026, 10, 30)) });
    truth.october = october.truth.unitPercent; truth.november = november.truth.unitPercent;
    await importMatrix(manager, "october.xlsx", october.bytes);
    await importMatrix(manager, "november.xlsx", november.bytes);
  }, 300_000);
  afterAll(async () => { await clear(); await connection.end(); await s3.close(); });

  it("as of a day: each unit's villa total equals the platform's own percentage on that day; items in the imported order; the export is audited", async () => {
    const reader = callerFor(users.reader, "wr-reader");
    const november = await reader.pmc.exportWeightsReport({ ...scope, asOf: "2026-11-30", locale: "ar" });
    expect(november.fileName).toBe("تقرير أوزان بنود المشروع Synthetic villas 2026-11-30.xlsx");
    expect(november).toMatchObject({ units: UNITS, items: 136 });
    const sheet = (await workbook(november.base64)).worksheets[0];
    expect(sheet.getCell("A3").value).toBe("م");
    expect(sheet.getCell("K3").value).toBe(sheet.getCell("S4").value); // the first division over the first item's division
    // the weights row totals one villa
    const weights = Array.from({ length: 136 }, (_unused, i) => Number(sheet.getCell(2, 19 + i).value));
    expect(weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    // the items in the file's order: their division letters never go back (D01… then D02…), as the fixture lays them out
    const divisionsInOrder = Array.from({ length: 136 }, (_unused, i) => String(sheet.getCell(4, 19 + i).value));
    expect(divisionsInOrder.filter((name, i) => i > 0 && name !== divisionsInOrder[i - 1]).length).toBe(7);
    const totals = Array.from({ length: UNITS }, (_unused, u) => resultOf(sheet.getCell(7 + u, 10).value));
    totals.forEach((value, u) => expect(value, `unit ${u + 1}`).toBeCloseTo(truth.november![u], 4));
    // the platform's own progress of the same project agrees (pmc.progress, the official figure)
    const progress = await callerFor(users.manager, "wr-manager").pmc.progress(scope);
    expect(november.progressPercent).toBeCloseTo(progress.projectProgressPercent, 2);
    const audit = await one<{ action: string; metadata: string; actorUserId: number }>("SELECT action, metadata, actorUserId FROM audit_logs WHERE tenantId = ? AND action = 'data_export_generated'", [T]);
    expect(audit.map(row => JSON.parse(row.metadata))).toContainEqual({ export: "pmc_weights_report", asOf: "2026-11-30", units: UNITS, items: 136 });
    expect(audit[0].actorUserId).toBe(users.reader);
  }, 120_000);

  it("NEGATIVE (the cut): as of 31 October only October's statuses count; the day before the first import every unit is 0", async () => {
    const reader = callerFor(users.reader, "wr-reader");
    const sheetOf = async (asOf: string) => (await workbook((await reader.pmc.exportWeightsReport({ ...scope, asOf, locale: "en" })).base64)).worksheets[0];
    const october = await sheetOf("2026-10-31");
    Array.from({ length: UNITS }, (_unused, u) => resultOf(october.getCell(7 + u, 10).value)).forEach((value, u) => expect(value, `unit ${u + 1}`).toBeCloseTo(truth.october![u], 4));
    expect(truth.october!.some((value, u) => Math.abs(value - truth.november![u]) > 1e-6)).toBe(true); // the two months really differ
    const before = await sheetOf("2026-10-30");
    expect(Array.from({ length: UNITS }, (_unused, u) => resultOf(before.getCell(7 + u, 10).value)).every(value => value === 0)).toBe(true);
    expect(before.getCell("A3").value).toBe("No.");
    await expect(reader.pmc.exportWeightsReport({ ...scope, asOf: "2026-02-30", locale: "ar" })).rejects.toThrow(/PROJECT_OS_WEIGHTS_REPORT_DATE_INVALID/);
  }, 120_000);

  it("NEGATIVE (permission and isolation): the reader cannot store a month; another company's manager reads nothing of this project; a month not ended is refused", async () => {
    const reader = callerFor(users.reader, "wr-reader");
    await expect(reader.pmc.storeWeightsReportMonth({ ...scope, month: "2026-11" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const other = callerFor(users.other, "wr-other");
    await expect(other.pmc.exportWeightsReport({ ...scope, asOf: "2026-11-30", locale: "ar" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(other.pmc.weightsReports(scope)).rejects.toMatchObject({ code: "FORBIDDEN" });
    // their own company with this project's id: the project is not theirs
    await expect(other.pmc.exportWeightsReport({ tenantId: T_OTHER, projectId: P, asOf: "2026-11-30", locale: "ar" })).rejects.toThrow();
    const manager = callerFor(users.manager, "wr-manager");
    await expect(manager.pmc.storeWeightsReportMonth({ ...scope, month: "2999-01" })).rejects.toThrow(/PROJECT_OS_WEIGHTS_REPORT_MONTH_NOT_ENDED/);
    expect(await n("SELECT COUNT(*) AS n FROM pmc_weights_reports WHERE tenantId IN (?, ?)", [T, T_OTHER])).toBe(0);
  }, 120_000);

  it("the month-end cron: before Riyadh's midnight it stores October, after it November; a second run stores nothing; the file is in Storage with its hash; a person downloads it", async () => {
    const run = (at: string) => new Promise<{ status: number; body: { code: string; result?: { month: string; stored: number; skipped: number } } }>(resolve => {
      const res = { locals: {}, status(code: number) { return { json: (body: never) => resolve({ status: code, body }) }; } };
      void createScheduledWeightsReportsHandler({ cronSecret: () => SECRET, run: now => runMonthlyWeightsReports(now), now: () => new Date(at) })({ headers: { authorization: `Bearer ${SECRET}` } } as never, res as never);
    });
    // refused without the secret, nothing stored
    const refused = await new Promise<number>(resolve => { void createScheduledWeightsReportsHandler({ cronSecret: () => SECRET, run: now => runMonthlyWeightsReports(now) })({ headers: {} } as never, { locals: {}, status: (code: number) => ({ json: () => resolve(code) }) } as never); });
    expect(refused).toBe(403);
    const lateNovember = await run("2026-11-30T20:59:00.000Z"); // 23:59 on 30 November in Riyadh
    expect(lateNovember.status).toBe(200);
    expect(lateNovember.body.result?.month).toBe("2026-10");
    const december = await run("2026-11-30T21:00:00.000Z"); // 00:00 on 1 December in Riyadh
    expect(december.body.result?.month).toBe("2026-11");
    const again = await run("2026-12-01T04:00:00.000Z");
    expect(again.body.result?.month).toBe("2026-11");
    const stored = await one<{ id: string; month: string; asOfText: string; fileKey: string; sha256: string; size: number; units: number; createdByUserId: number | null }>("SELECT id, month, to_char(asOf, 'YYYY-MM-DD') AS asOfText, fileKey, sha256, size, units, createdByUserId FROM pmc_weights_reports WHERE tenantId = ? ORDER BY month", [T]);
    expect(stored.map(row => [row.month, row.asOfText])).toEqual([["2026-10", "2026-10-31"], ["2026-11", "2026-11-30"]]);
    expect(stored.every(row => row.createdByUserId === null && row.units === UNITS)).toBe(true);
    const object = s3.objects.get(stored[1].fileKey)!;
    expect(object).toBeDefined();
    expect(createHash("sha256").update(object.body).digest("hex")).toBe(stored[1].sha256);
    expect(object.body.length).toBe(stored[1].size);
    expect(Array.from(s3.objects.keys()).filter(key => key.includes("/weights-report/")).length).toBe(2); // the second run wrote no file
    expect(await n("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ? AND action = 'pmc.weights_report_stored'", [T])).toBe(2);
    // the stored November file is the same as an export as of 30 November (its villa totals)
    const book = new ExcelJS.Workbook(); await book.xlsx.load(object.body as never);
    Array.from({ length: UNITS }, (_unused, u) => resultOf(book.worksheets[0].getCell(7 + u, 10).value)).forEach((value, u) => expect(value).toBeCloseTo(truth.november![u], 4));

    // the list and a download, by a reader
    const reader = callerFor(users.reader, "wr-reader");
    const list = await reader.pmc.weightsReports(scope);
    expect(list.reports.map(report => report.month)).toEqual(["2026-11", "2026-10"]);
    expect(list.reports[0]).toMatchObject({ automatic: true, units: UNITS, items: 136 });
    // owner's note 2026-12-21: the monthly report page asks whether there is a weights table; a project without one says so
    expect(list.hasWeights).toBe(true);
    expect((await callerFor(users.other, "wr-other").pmc.weightsReports({ tenantId: T_OTHER, projectId: P_OTHER })).hasWeights).toBe(false);
    const link = await reader.pmc.downloadWeightsReport({ ...scope, reportId: stored[1].id });
    expect(Buffer.from(await (await fetch(link.url)).arrayBuffer()).equals(object.body)).toBe(true);
    expect((await one<{ metadata: string }>("SELECT metadata FROM audit_logs WHERE tenantId = ? AND action = 'data_export_generated'", [T])).map(row => JSON.parse(row.metadata).export)).toContain("pmc_weights_report_stored");
    // another company cannot download this project's file, even with its id
    await expect(callerFor(users.other, "wr-other").pmc.downloadWeightsReport({ tenantId: T_OTHER, projectId: P_OTHER, reportId: stored[1].id })).rejects.toThrow(/PROJECT_OS_WEIGHTS_REPORT_NOT_FOUND|FORBIDDEN/);
    // a person storing a month already stored gets it back, nothing new
    const manager = callerFor(users.manager, "wr-manager");
    expect(await manager.pmc.storeWeightsReportMonth({ ...scope, month: "2026-11" })).toEqual({ created: false, id: stored[1].id, month: "2026-11" });
    const september = await manager.pmc.storeWeightsReportMonth({ ...scope, month: "2026-09" });
    expect(september.created).toBe(true);
    expect((await one<{ createdByUserId: number }>("SELECT createdByUserId FROM pmc_weights_reports WHERE id = ?", [september.id]))[0].createdByUserId).toBe(users.manager);
  }, 180_000);
});
