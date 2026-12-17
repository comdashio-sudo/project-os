import ExcelJS from "exceljs";
import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { appRouter } from "./routers";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";

// The asala import order (04-12, I3 17:38): a PMC status import that FAILS while it writes leaves no part of itself behind, and doing it again afterwards
// writes each cell once — no duplicate rows, no duplicate history. The failure is real: a trigger (created for this test only, by the owner) refuses the
// write of one villa's cell in the middle of the file, as a constraint or a dropped connection would. Through the screen's path (signed PUT → background
// analysis → confirm job), on a real database, as the restricted role. Synthetic data only.
const SLUG = "asala-import-atomic";
const P = "a5a1a000-0000-4000-8000-000000000001";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
let connection: fixtureDb.Connection; let s3: FakeS3; let tenantId = ""; let ownerId = 0; let STATUS_FILE: Uint8Array; // one file: the same bytes every time it is sent
const owner = () => appRouter.createCaller({ user: { id: ownerId, openId: "atomic-owner", name: "Atomic Owner", email: "atomic-owner@atomic.example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);

async function dropTrigger() {
  await connection.query("DROP TRIGGER IF EXISTS asala_atomic_test_refuse ON pmc_unit_activity_progress");
  await connection.query("DROP FUNCTION IF EXISTS asala_atomic_test_refuse()");
}
async function clear() {
  await dropTrigger();
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug = ?", [SLUG]);
  for (const { id } of companies) {
    await connection.query("DELETE r FROM data_import_row_results r INNER JOIN data_imports i ON i.id = r.importId WHERE i.tenantId = ?", [id]);
    await connection.query("DELETE e FROM data_import_errors e INNER JOIN data_imports i ON i.id = e.importId WHERE i.tenantId = ?", [id]);
    for (const table of ["data_imports", "audit_logs", "pmc_unit_activity_history", "pmc_unit_activity_progress", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "pmc_status_factors", "pmc_verification_statuses", "pmc_units", "pmc_blocks", "pmc_zones", "import_templates"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId = 'atomic-owner'");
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
const statusFile = () => workbook([["رقم الوحدة", "رمز النشاط", "الحالة", "التاريخ"], ...Array.from({ length: VILLAS }, (_, index) => ACTIVITIES.map(code => [index + 1, code, "IN_PROGRESS", "2026-12-01"])).flat()]);
const cells = async () => Number((await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_unit_activity_progress WHERE tenantId = ? AND projectId = ?", [tenantId, P]))[0][0].n);
const distinctCells = async () => Number((await connection.query<{ n: number }[]>("SELECT count(DISTINCT (unitId, activityDefinitionId))::int AS n FROM pmc_unit_activity_progress WHERE tenantId = ? AND projectId = ?", [tenantId, P]))[0][0].n);
const history = async () => Number((await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_unit_activity_history WHERE tenantId = ? AND projectId = ?", [tenantId, P]))[0][0].n);

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("PMC status import: a failure in the middle leaves nothing, and the retry writes each cell once", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('atomic-owner', 'Atomic Owner', 'atomic-owner@atomic.example.test', 'user')");
    ownerId = (await connection.query<{ id: number }[]>("SELECT id FROM users WHERE openId = 'atomic-owner'"))[0][0].id;
    ({ tenantId } = await owner().tenant.create({ legalName: "Asala Atomic Import Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'ATOMIC', 'Atomic import', 'villas', 'SAR', 'active')", [P, tenantId]);
    const villas = await directImport("pmc.locations", "villas.xlsx", await workbook([["البلوك", "الفيلا", "النموذج"], ...Array.from({ length: VILLAS }, (_, index) => [`B${index < 3 ? 1 : 2}`, index + 1, "A"])]));
    const villasDone = await villas.confirm(); expect(villasDone.failureReason ?? villasDone.status).toBe("completed");
    const weights = await directImport("pmc.weights", "weights.xlsx", await workbook([["القسم", "البند الفرعي", "رمز النشاط", "النشاط", "الوزن", "النموذج"], ["القسم 1", "القسم 1", "S1-A01", "نشاط 1-1", 40, "A"], ["القسم 1", "القسم 1", "S1-A02", "نشاط 1-2", 30, "A"], ["القسم 2", "القسم 2", "S2-A01", "نشاط 2-1", 30, "A"]]));
    const weightsDone = await weights.confirm(); expect(weightsDone.failureReason ?? weightsDone.status).toBe("completed");
    STATUS_FILE = await statusFile();
  }, 180_000);
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } await s3?.close(); });

  it("NEGATIVE: the write fails on villa 4 of 6 — the import says failed with a reason, and not one cell or history line of it is in the database", async () => {
    const [villa4] = (await connection.query<{ id: string }[]>("SELECT id FROM pmc_units WHERE tenantId = ? AND projectId = ? AND unitNumber = 4", [tenantId, P]))[0];
    await connection.query(`CREATE FUNCTION asala_atomic_test_refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.unit_id = '${villa4.id}' THEN RAISE EXCEPTION 'asala atomic test: refused'; END IF; RETURN NEW; END $$`);
    await connection.query("CREATE TRIGGER asala_atomic_test_refuse BEFORE INSERT OR UPDATE ON pmc_unit_activity_progress FOR EACH ROW EXECUTE FUNCTION asala_atomic_test_refuse()");
    const run = await directImport("pmc.status", "status.xlsx", STATUS_FILE);
    expect(run.analysed.status).toBe("validated");
    const after = await run.confirm();
    expect(after.status).toBe("failed");
    expect(after.failureReason).toBeTruthy();
    expect(await cells()).toBe(0);
    expect(await history()).toBe(0);
  }, 180_000);

  it("POSITIVE: once the cause is gone, the same file is sent again and written in full — 18 cells, each once, one history line each; a third send is refused as a repeat and writes nothing", async () => {
    await dropTrigger();
    const retry = await directImport("pmc.status", "status.xlsx", STATUS_FILE);
    expect(retry.analysed.status).toBe("validated");
    expect((await retry.confirm()).status).toBe("completed");
    expect(await cells()).toBe(VILLAS * ACTIVITIES.length);
    expect(await distinctCells()).toBe(VILLAS * ACTIVITIES.length);
    expect(await history()).toBe(VILLAS * ACTIVITIES.length);
    // the same completed file again: refused before anything is written (the screen says when it was imported)
    await expect(directImport("pmc.status", "status.xlsx", STATUS_FILE)).rejects.toThrow();
    expect(await cells()).toBe(VILLAS * ACTIVITIES.length);
    expect(await history()).toBe(VILLAS * ACTIVITIES.length);
  }, 180_000);
});
