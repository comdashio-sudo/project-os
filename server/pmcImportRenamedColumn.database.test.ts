import ExcelJS from "exceljs";
import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { appRouter } from "./routers";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";

// 15:45 (3): a replacement file whose column was RENAMED. The project's status was imported from a file with «رمز النشاط»; the next file calls the same
// column «Item Ref». The reader does not guess: the file is refused by name (the missing column and the headers it does have) and nothing is written. The
// person then chooses the column for the field (the screen's «choose columns» → dataImports.reanalyze); the same file is read with that choice, and the
// confirm writes ONLY the cell that changed — the other cells and their history stay as they were. Through the screen's path (signed PUT → background
// analysis → confirm job), on a real database, as the restricted role. Synthetic data only.
const SLUG = "asala-import-renamed";
const P = "a5a1b000-0000-4000-8000-000000000001";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
let connection: fixtureDb.Connection; let s3: FakeS3; let tenantId = ""; let ownerId = 0;
const owner = () => appRouter.createCaller({ user: { id: ownerId, openId: "renamed-owner", name: "Renamed Owner", email: "renamed-owner@renamed.example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);

async function dropTrigger() {
  await connection.query("DROP TRIGGER IF EXISTS renamed_test_refuse ON pmc_activity_definitions");
  await connection.query("DROP FUNCTION IF EXISTS renamed_test_refuse()");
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
  await connection.query("DELETE FROM users WHERE openId = 'renamed-owner'");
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
// the status file: every villa × activity IN_PROGRESS, except the cells given as COMPLETED; the activity column is headed `activityHeader`
const statusFile = (activityHeader: string, completed: Array<[number, string]> = []) => workbook([["رقم الوحدة", activityHeader, "الحالة", "التاريخ"], ...Array.from({ length: VILLAS }, (_, index) => ACTIVITIES.map(code => [index + 1, code, completed.some(([villa, activity]) => villa === index + 1 && activity === code) ? "COMPLETED" : "IN_PROGRESS", "2026-12-01"])).flat()]);
const cells = async () => Number((await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_unit_activity_progress WHERE tenantId = ? AND projectId = ?", [tenantId, P]))[0][0].n);
const distinctCells = async () => Number((await connection.query<{ n: number }[]>("SELECT count(DISTINCT (unitId, activityDefinitionId))::int AS n FROM pmc_unit_activity_progress WHERE tenantId = ? AND projectId = ?", [tenantId, P]))[0][0].n);
const history = async () => Number((await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_unit_activity_history WHERE tenantId = ? AND projectId = ?", [tenantId, P]))[0][0].n);

const cellStatus = async (unitNumber: number, code: string) => (await connection.query<{ status: string }[]>("SELECT p.status FROM pmc_unit_activity_progress p INNER JOIN pmc_units u ON u.id = p.unitId INNER JOIN pmc_activity_definitions d ON d.id = p.activityDefinitionId WHERE p.tenantId = ? AND p.projectId = ? AND u.unitNumber = ? AND d.code = ?", [tenantId, P, unitNumber, code]))[0][0]?.status;
const snapshot = async () => (await connection.query<{ k: string }[]>("SELECT u.unitNumber || ':' || d.code || ':' || p.status AS k FROM pmc_unit_activity_progress p INNER JOIN pmc_units u ON u.id = p.unitId INNER JOIN pmc_activity_definitions d ON d.id = p.activityDefinitionId WHERE p.tenantId = ? AND p.projectId = ? ORDER BY 1", [tenantId, P]))[0].map(row => row.k);

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("PMC replacement files: a renamed column, and a replacement that fails in the middle (15:45 (3))", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('renamed-owner', 'Renamed Owner', 'renamed-owner@renamed.example.test', 'user')");
    ownerId = (await connection.query<{ id: number }[]>("SELECT id FROM users WHERE openId = 'renamed-owner'"))[0][0].id;
    ({ tenantId } = await owner().tenant.create({ legalName: "Asala Renamed Column Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'RENAMED', 'Renamed column', 'villas', 'SAR', 'active')", [P, tenantId]);
    const villas = await directImport("pmc.locations", "villas.xlsx", await workbook([["البلوك", "الفيلا", "النموذج"], ...Array.from({ length: VILLAS }, (_, index) => [`B${index < 3 ? 1 : 2}`, index + 1, "A"])]));
    const villasDone = await villas.confirm(); expect(villasDone.failureReason ?? villasDone.status).toBe("completed");
    const weights = await directImport("pmc.weights", "weights.xlsx", await workbook([["القسم", "البند الفرعي", "رمز النشاط", "النشاط", "الوزن", "النموذج"], ["القسم 1", "القسم 1", "S1-A01", "نشاط 1-1", 40, "A"], ["القسم 1", "القسم 1", "S1-A02", "نشاط 1-2", 30, "A"], ["القسم 2", "القسم 2", "S2-A01", "نشاط 2-1", 30, "A"]]));
    const weightsDone = await weights.confirm(); expect(weightsDone.failureReason ?? weightsDone.status).toBe("completed");
    const first = await directImport("pmc.status", "status-v1.xlsx", await statusFile("رمز النشاط"));
    expect((await first.confirm()).status).toBe("completed");
    expect(await cells()).toBe(VILLAS * ACTIVITIES.length);
  }, 180_000);
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } await s3?.close(); });

  let renamedImport = "";
  it("NEGATIVE: the file whose activity column is now «Item Ref» is refused by name — the missing field and the headers the file has — and its confirm writes nothing", async () => {
    const before = await snapshot(); const historyBefore = await history();
    const run = await directImport("pmc.status", "status-v2.xlsx", await statusFile("Item Ref", [[2, "S1-A01"]]));
    renamedImport = run.id;
    expect(run.analysed.status).not.toBe("validated");
    const [errors] = await connection.query<{ code: string; field: string | null; message: string | null }[]>("SELECT e.* FROM data_import_errors e WHERE e.importId = ?", [run.id]);
    const missing = errors.find(error => error.code === "IMPORT_REQUIRED_COLUMN_MISSING");
    expect(missing).toBeDefined();
    expect(JSON.stringify(missing)).toContain("activityCode");
    expect(JSON.stringify(missing)).toContain("Item Ref"); // the headers the file does have are named, so the person sees what to choose
    await run.confirm();
    expect(await snapshot()).toEqual(before);
    expect(await history()).toBe(historyBefore);
  });

  it("POSITIVE: the person chooses «Item Ref» for the activity code; the same file is read, and the confirm changes ONLY villa 2 · S1-A01 (one history line), every other cell as it was", async () => {
    const before = await snapshot(); const historyBefore = await history();
    expect(await cellStatus(2, "S1-A01")).not.toBe("COMPLETE");
    await owner().dataImports.reanalyze({ tenantId, projectId: P, importId: renamedImport, mappingOverride: { activityCode: "Item Ref" } });
    const analysed = await settle(renamedImport);
    expect(analysed.status).toBe("validated");
    await owner().dataImports.confirm({ tenantId, projectId: P, importId: renamedImport }).catch(() => undefined);
    const done = await settle(renamedImport);
    expect(done.failureReason ?? done.status).toBe("completed");
    expect(await cellStatus(2, "S1-A01")).toBe("COMPLETE");
    const after = await snapshot();
    expect(after.filter(key => !before.includes(key))).toEqual(["2:S1-A01:COMPLETE"]);
    expect(after).toHaveLength(before.length);
    expect(await cells()).toBe(VILLAS * ACTIVITIES.length);
    expect(await distinctCells()).toBe(VILLAS * ACTIVITIES.length);
    expect(await history()).toBe(historyBefore + 1);
  });

  it("NEGATIVE: a choice that names a header the file does not have is refused, not half applied", async () => {
    const run = await directImport("pmc.status", "status-v3.xlsx", await statusFile("Another Ref", [[3, "S1-A01"]]));
    await owner().dataImports.reanalyze({ tenantId, projectId: P, importId: run.id, mappingOverride: { activityCode: "Item Ref" } }).catch(() => undefined);
    const view = await settle(run.id);
    expect(view.status).not.toBe("validated");
    expect(await cellStatus(3, "S1-A01")).not.toBe("COMPLETE");
  });
  it("NEGATIVE (a replacement that fails in the middle, weights): the new weights fail on the second activity — every weight is as it was, and once the cause is gone the same file is written in full", async () => {
    const weightsOf = async () => (await connection.query<{ k: string }[]>("SELECT code || ':' || weight_percent::text AS k FROM pmc_activity_definitions WHERE tenant_id = ? AND project_id = ? ORDER BY code", [tenantId, P]))[0].map(row => row.k);
    const before = await weightsOf();
    expect(before).toEqual(["S1-A01:40.0000", "S1-A02:30.0000", "S2-A01:30.0000"]);
    const file = await workbook([["القسم", "البند الفرعي", "رمز النشاط", "النشاط", "الوزن", "النموذج"], ["القسم 1", "القسم 1", "S1-A01", "نشاط 1-1", 50, "A"], ["القسم 1", "القسم 1", "S1-A02", "نشاط 1-2", 20, "A"], ["القسم 2", "القسم 2", "S2-A01", "نشاط 2-1", 30, "A"]]);
    await connection.query(`CREATE FUNCTION renamed_test_refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.tenant_id = '${tenantId}' AND NEW.code = 'S1-A02' THEN RAISE EXCEPTION 'renamed test: refused'; END IF; RETURN NEW; END $$`);
    await connection.query("CREATE TRIGGER renamed_test_refuse BEFORE INSERT OR UPDATE ON pmc_activity_definitions FOR EACH ROW EXECUTE FUNCTION renamed_test_refuse()");
    try {
      const run = await directImport("pmc.weights", "weights-v2.xlsx", file);
      expect(run.analysed.status).toBe("validated");
      const failed = await run.confirm();
      expect(failed.status).toBe("failed");
      expect(failed.failureReason).toBeTruthy();
    } finally { await dropTrigger(); }
    expect(await weightsOf()).toEqual(before); // S1-A01 was not left at 50 while S1-A02 stayed at 30
    const retry = await directImport("pmc.weights", "weights-v2.xlsx", file);
    expect((await retry.confirm()).failureReason ?? "completed").toBe("completed");
    expect(await weightsOf()).toEqual(["S1-A01:50.0000", "S1-A02:20.0000", "S2-A01:30.0000"]);
  });
});
