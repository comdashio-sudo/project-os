import ExcelJS from "exceljs";
import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { appRouter } from "./routers";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";

// Owner's order 06-12 10:02 (the new Asala project): a status file's dates. (1) a row with NO execution date shows «execution date not available», not the
// import's own time as if the work were done then (the time stays in changed_at and the audit trail); (2) an execution date after today is refused, never
// counted as actual progress; (3) the same file corrected re-dates the steps an import wrote IN PLACE — no new step, no status change, the count of cells
// and of steps unchanged — and a cell saved on site after the file is not touched. Through the screen's path, on a real database, as the restricted role.
const SLUG = "status-dates"; const SLUG2 = "status-dates-other";
const P = "a5a1a000-0000-4000-8000-0000000000d7";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
let connection: fixtureDb.Connection; let s3: FakeS3; let tenantId = ""; let ownerId = 0;
const owner = () => appRouter.createCaller({ user: { id: ownerId, openId: "dates-owner", name: "Undo Owner", email: "dates-owner@dates.example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);

const other = () => appRouter.createCaller({ user: { id: otherId, openId: "dates-other", name: "Undo Other", email: "dates-other@dates-other.example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
let otherId = 0; let otherTenantId = "";
async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug IN (?, ?)", [SLUG, SLUG2]);
  await connection.query("DELETE FROM pmc_plan_months WHERE project_id = ?", [P]);
  for (const { id } of companies) {
    await connection.query("DELETE r FROM data_import_row_results r INNER JOIN data_imports i ON i.id = r.importId WHERE i.tenantId = ?", [id]);
    await connection.query("DELETE e FROM data_import_errors e INNER JOIN data_imports i ON i.id = e.importId WHERE i.tenantId = ?", [id]);
    for (const table of ["data_imports", "audit_logs", "subcontract_work_confirmation_lines", "subcontract_work_confirmations", "pmc_unit_activity_history", "pmc_unit_activity_progress", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "pmc_status_factors", "pmc_verification_statuses", "pmc_units", "pmc_blocks", "pmc_zones", "import_templates"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId IN ('dates-owner', 'dates-other')");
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
async function directImport(moduleCode: "pmc.locations" | "pmc.weights" | "pmc.status", name: string, bytes: Uint8Array, context?: { correctDates?: boolean }) {
  const at = { tenantId, projectId: P };
  const target = await owner().dataImports.createUpload({ ...at, moduleCode, fileName: name, sourceFormat: "xlsx" });
  const put = await fetch(target.uploadUrl, { method: "PUT", headers: target.headers, body: Buffer.from(bytes) });
  if (!put.ok) throw new Error(`PUT failed ${put.status}`);
  const registered = await owner().dataImports.registerUpload({ ...at, moduleCode, fileName: name, sourceFormat: "xlsx", uploadKey: target.uploadKey, ...(context ? { context } : {}) });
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
const dated = (rows: Array<[number, string, string, string]>) => workbook([["رقم الوحدة", "رمز النشاط", "الحالة", "التاريخ"], ...rows]);
const statuses = async (villa: number) => (await connection.query<{ code: string; status: string }[]>("SELECT d.code, p.status FROM pmc_unit_activity_progress p JOIN pmc_units u ON u.id = p.unitId JOIN pmc_activity_definitions d ON d.id = p.activityDefinitionId WHERE p.tenantId = ? AND p.projectId = ? AND u.unitNumber = ? ORDER BY d.code", [tenantId, P, villa]))[0].map(row => `${row.code}:${row.status}`);
const importState = async (id: string) => (await connection.query<{ status: string }[]>("SELECT status FROM data_imports WHERE id = ?", [id]))[0][0].status;
const notes = async (like: string) => Number((await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_unit_activity_history WHERE tenantId = ? AND projectId = ? AND note LIKE ?", [tenantId, P, like]))[0][0].n);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const cells = async () => Number((await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_unit_activity_progress WHERE tenantId = ? AND projectId = ?", [tenantId, P]))[0][0].n);
const history = async () => Number((await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_unit_activity_history WHERE tenantId = ? AND projectId = ?", [tenantId, P]))[0][0].n);


const day = (value: unknown) => (value ? new Date(value as string).toISOString().slice(0, 10) : null);
const step = async (villa: number, activity: string) => (await connection.query<{ changedAt: string; dateUnknown: boolean; n: number }[]>("SELECT max(h.changedAt) AS \"changedAt\", bool_or(h.date_unknown) AS \"dateUnknown\", count(*)::int AS n FROM pmc_unit_activity_history h JOIN pmc_unit_activity_progress p ON p.id = h.unitActivityProgressId JOIN pmc_units u ON u.id = p.unitId JOIN pmc_activity_definitions d ON d.id = p.activityDefinitionId WHERE p.tenantId = ? AND p.projectId = ? AND u.unitNumber = ? AND d.code = ?", [tenantId, P, villa, activity]))[0][0];
const reportRow = async (villa: number, activity: string) => (await owner().pmc.completionReport({ tenantId, projectId: P, villa: String(villa), page: 1, pageSize: 50 })).rows.find(row => row.activityCode === activity)!;

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("PMC status file dates: «not available», future dates refused, a corrected file re-dates in place", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('dates-owner', 'Dates Owner', 'dates-owner@dates.example.test', 'user'), ('dates-other', 'Dates Other', 'dates-other@dates-other.example.test', 'user')");
    ownerId = (await connection.query<{ id: number }[]>("SELECT id FROM users WHERE openId = 'dates-owner'"))[0][0].id;
    otherId = (await connection.query<{ id: number }[]>("SELECT id FROM users WHERE openId = 'dates-other'"))[0][0].id;
    ({ tenantId } = await owner().tenant.create({ legalName: "Status Dates Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'DATES', 'Status dates', 'villas', 'SAR', 'active')", [P, tenantId]);
    const villas = await directImport("pmc.locations", "villas.xlsx", await workbook([["البلوك", "الفيلا", "النموذج"], ...Array.from({ length: VILLAS }, (_, index) => [`B${index < 3 ? 1 : 2}`, index + 1, "A"])]));
    expect((await villas.confirm()).status).toBe("completed");
    const weights = await directImport("pmc.weights", "weights.xlsx", await workbook([["القسم", "البند الفرعي", "رمز النشاط", "النشاط", "الوزن", "النموذج"], ["القسم 1", "القسم 1", "S1-A01", "نشاط 1-1", 40, "A"], ["القسم 1", "القسم 1", "S1-A02", "نشاط 1-2", 30, "A"], ["القسم 2", "القسم 2", "S2-A01", "نشاط 2-1", 30, "A"]]));
    expect((await weights.confirm()).status).toBe("completed");
    // the first file as the owner's batch went in: villa 1 dated WRONG (a typo of the year), villa 2 with no date at all, villa 3 dated right
    const first = await directImport("pmc.status", "status-1.xlsx", await dated([[1, "S1-A01", "COMPLETE", "2026-03-15"], [2, "S1-A01", "COMPLETE", ""], [3, "S1-A01", "COMPLETE", "2026-02-10"], [4, "S1-A01", "COMPLETE", "2026-02-11"]]));
    expect((await first.confirm()).status).toBe("completed");
  }, 240_000);
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } await s3?.close(); });

  it("a row with no execution date: the report says «not available» (no date invented), the step is marked, the import time is kept in changed_at", async () => {
    const row = await reportRow(2, "S1-A01");
    expect(row).toMatchObject({ status: "COMPLETE", completedOn: null, completedDateUnknown: true });
    expect(Boolean((await step(2, "S1-A01")).dateUnknown)).toBe(true);
    expect(day((await step(2, "S1-A01")).changedAt)).toBe(new Date().toISOString().slice(0, 10));
    expect(await reportRow(3, "S1-A01")).toMatchObject({ completedOn: "2026-02-10" });
    expect((await reportRow(3, "S1-A01")).completedDateUnknown).toBeUndefined();
  }, 60_000);

  it("NEGATIVE: an execution date after today is refused with its row, and nothing of the file is written", async () => {
    const before = [await cells(), await history()];
    const future = await directImport("pmc.status", "status-future.xlsx", await dated([[5, "S1-A01", "COMPLETE", "2029-10-17"], [6, "S1-A01", "COMPLETE", "2026-01-31"]]));
    expect(future.analysed.status).not.toBe("validated");
    expect(JSON.stringify(future.analysed)).toContain("PMC_DATE_IN_FUTURE");
    expect((await future.confirm()).status).not.toBe("completed");
    expect([await cells(), await history()]).toEqual(before);
  }, 60_000);

  it("the corrected file re-dates villa 1 in place and keeps villa 2 «not available»: same cells, same number of steps, statuses unchanged", async () => {
    // villa 4 was saved on site after the file: its step is not the import's any more, so a different date in the file leaves it alone
    await owner().pmc.updateProgress({ tenantId, projectId: P, activityCode: "S1-A01", villas: ["4"], status: "IN_PROGRESS", date: "2026-02-20" });
    await owner().pmc.updateProgress({ tenantId, projectId: P, activityCode: "S1-A01", villas: ["4"], status: "COMPLETE", date: "2026-02-21" });
    const before = { cells: await cells(), steps: await history(), v4: await step(4, "S1-A01") };
    // NEGATIVE first: WITHOUT the choice the same corrected file changes nothing (a monthly file repeats completions with its own date)
    const plain = await directImport("pmc.status", "status-1-corrected-plain.xlsx", await dated([[1, "S1-A01", "COMPLETE", "2026-01-31"], [2, "S1-A01", "COMPLETE", ""], [3, "S1-A01", "COMPLETE", "2026-02-10"], [4, "S1-A01", "COMPLETE", "2026-01-05"]]));
    expect(JSON.stringify(plain.analysed)).not.toContain("dateCorrected");
    const corrected = await directImport("pmc.status", "status-1-corrected.xlsx", await dated([[1, "S1-A01", "COMPLETE", "2026-01-31"], [2, "S1-A01", "COMPLETE", ""], [3, "S1-A01", "COMPLETE", "2026-02-10"], [4, "S1-A01", "COMPLETE", "2026-01-05"]]), { correctDates: true });
    const report = JSON.stringify(corrected.analysed);
    expect(report).toContain('"dateCorrected":1');
    expect(report).toContain('"from":"2026-03-15","to":"2026-01-31"');
    expect((await corrected.confirm()).status).toBe("completed");
    expect(await cells()).toBe(before.cells);
    expect(await history()).toBe(before.steps);
    expect(await reportRow(1, "S1-A01")).toMatchObject({ status: "COMPLETE", completedOn: "2026-01-31" });
    expect(await reportRow(2, "S1-A01")).toMatchObject({ completedOn: null, completedDateUnknown: true });
    expect(await step(4, "S1-A01")).toEqual(before.v4);
    // and the same file again changes nothing
    const again = await directImport("pmc.status", "status-1-corrected-again.xlsx", await dated([[1, "S1-A01", "COMPLETE", "2026-01-31"], [2, "S1-A01", "COMPLETE", ""], [3, "S1-A01", "COMPLETE", "2026-02-10"]]), { correctDates: true });
    expect(JSON.stringify(again.analysed)).not.toContain("dateCorrected");
  }, 120_000);

  it("owner's order 06-12 20:27: the board's weighted progress is the completion report's (same cells, same data date), planned from the project's P6 months", async () => {
    // NEGATIVE first: no P6 at all → the plan is unknown (null), never 0, while the actual is still the cells'
    const bare = await owner().pmc.progressBoard({ tenantId, projectId: P });
    expect(bare.hasBaseline).toBe(false);
    expect(bare.kpi.plannedToday).toBeNull();
    const report = await owner().pmc.completionReport({ tenantId, projectId: P, page: 1, pageSize: 50 });
    expect(report.summary?.progressPercent).not.toBeNull();
    expect(bare.kpi.actual).toBeCloseTo(Number(report.summary!.progressPercent), 2);
    expect(bare.kpi.actual).toBeGreaterThan(0);
    expect(new Date(bare.dataDate as unknown as string).toISOString()).toBe(report.summary!.dataAsOf);
    // the site workbook's «PLanned P6» months, as it stores them (fractions of 1): the month after the last point keeps the last cumulative
    const months: Array<[string, number, number]> = [["2025-12-01", 0.1, 0.1], ["2026-06-01", 0.3, 0.4], ["2099-06-01", 0.6, 1]];
    for (const [month, percent, cumulative] of months) await connection.query("INSERT INTO pmc_plan_months (id, tenant_id, project_id, month, planned_percent, cumulative_percent) VALUES (gen_random_uuid()::text, ?, ?, ?, ?, ?)", [tenantId, P, month, percent, cumulative]);
    const planned = await owner().pmc.progressBoard({ tenantId, projectId: P });
    expect(planned.hasBaseline).toBe(true);
    expect(planned.kpi.plannedToday).toBeCloseTo(40, 4);
    expect(planned.kpi.actual).toBe(bare.kpi.actual);
    expect(planned.kpi.variance).toBeCloseTo(bare.kpi.actual - 40, 3);
    expect(planned.curve.find(point => point.month === "2026-06-01")?.planned).toBeCloseTo(40, 4);
    // another company's caller reads neither figure
    expect(await code(other().pmc.progressBoard({ tenantId, projectId: P }))).not.toBe("no error");
  }, 120_000);
});
