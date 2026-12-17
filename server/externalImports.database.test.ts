import { deflateSync } from "node:zlib";
import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { appRouter } from "./routers";
import { MAX_DIRECT_UPLOAD_BYTES } from "./storage";
import ExcelJS from "exceljs";
import { ORPHAN_UPLOAD_MAX_AGE_MS, sweepImportJobs } from "./importJobs";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";

// G-139 on a real database: the PMC files and the master-plan files no longer travel inside a request. They go browser → Storage by a signed URL (a REAL HTTP PUT),
// are analysed by a background job whose progress the screen polls, and are written by a second job after the person confirms. Synthetic data only.
const T = "79200000-0000-4000-8000-0000000000a1";
const P = "79200000-0000-4000-8000-0000000000a2";
const T2 = "79200000-0000-4000-8000-0000000000b1";
const P2 = "79200000-0000-4000-8000-0000000000b2";
const MP = "79200000-0000-4000-8000-0000000000c1";
const MPV = "79200000-0000-4000-8000-0000000000c2";
const MPV_OTHER = "79200000-0000-4000-8000-0000000000c3";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
let connection: fixtureDb.Connection;
let s3: FakeS3;
const users = { pmc: 0, importer: 0, planner: 0 };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@ext.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"] });
type Caller = ReturnType<typeof callerFor>;
const scope = { tenantId: T, projectId: P };

async function clear() {
  for (const tenant of [T, T2]) {
    await connection.query("DELETE FROM audit_logs WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE r FROM data_import_row_results r INNER JOIN data_imports i ON i.id = r.importId WHERE i.tenantId = ?", [tenant]);
    await connection.query("DELETE e FROM data_import_errors e INNER JOIN data_imports i ON i.id = e.importId WHERE i.tenantId = ?", [tenant]);
    await connection.query("DELETE FROM data_imports WHERE tenantId = ?", [tenant]);
    for (const table of ["import_source_profiles", "document_versions", "project_documents", "pmc_site_plans", "pmc_unit_activity_history", "pmc_unit_activity_progress", "pmc_units", "pmc_blocks", "pmc_zones", "master_plan_spatial_entities", "master_plan_versions", "master_plans"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [tenant]);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN roles r ON r.id = mr.roleId WHERE r.tenantId = ?", [tenant]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [tenant]);
    await connection.query("DELETE FROM roles WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM memberships WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM tenant_entitlements WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM subscriptions WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM schedule_snapshot_activities WHERE tenantId = ?", [tenant]); // Q-23
    await connection.query("DELETE FROM schedule_snapshots WHERE tenantId = ?", [tenant]); // Q-23
    await connection.query("DELETE FROM projects WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM companies WHERE id = ?", [tenant]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'ext-%'");
}

/** What the browser does: ask for the URL, PUT the bytes to it (real HTTP), register the upload. */
async function upload(caller: Caller, moduleCode: "pmc.locations" | "pmc.status" | "masterPlanMapping" | "masterPlanSpatial", file: { name: string; bytes: Buffer; format: "xlsx" | "csv" }, context?: { masterPlanVersionId: string }) {
  const target = await caller.dataImports.createUpload({ ...scope, moduleCode, fileName: file.name, sourceFormat: file.format, context });
  const put = await fetch(target.uploadUrl, { method: "PUT", headers: target.headers, body: file.bytes });
  if (!put.ok) throw new Error(`PUT failed ${put.status}`);
  return { target, registered: await caller.dataImports.registerUpload({ ...scope, moduleCode, fileName: file.name, sourceFormat: file.format, uploadKey: target.uploadKey, context }) };
}
/** What the screen does: poll until the job leaves its in-flight status, remembering every distinct state it saw. */
async function pollUntilDone(caller: Caller, importId: string, timeoutMs = 300_000) {
  const seen: Array<{ status: string; stage: string | null; percent: number }> = [];
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const view = await caller.dataImports.progress({ ...scope, importId });
    const last = seen[seen.length - 1];
    if (!last || last.status !== view.status || last.stage !== view.progressStage || last.percent !== view.progressPercent) seen.push({ status: view.status, stage: view.progressStage, percent: view.progressPercent });
    if (view.status !== "analyzing" && view.status !== "importing") return { view, seen };
    if (Date.now() > deadline) throw new Error(`job still ${view.status} after ${timeoutMs} ms: ${JSON.stringify(seen)}`);
    await new Promise(resolve => setTimeout(resolve, 150));
  }
}
function png(width: number, height: number) {
  const table = Array.from({ length: 256 }, (_unused, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buffer: Buffer) => { let c = 0xffffffff; for (const byte of buffer) c = table[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => { const body = Buffer.concat([Buffer.from(type, "ascii"), data]); const out = Buffer.alloc(8 + data.length + 4); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), 8 + data.length); return out; };
  const header = Buffer.alloc(13); header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.alloc((width + 1) * height, 200))), chunk("IEND", Buffer.alloc(0))]);
}
/** The browser's half of an attachment / site-plan upload: ask for the URL, PUT the bytes (a real HTTP PUT). */
async function putDirect(caller: Caller, input: { tenantId: string; projectId: string; purpose: "document" | "sitePlan"; fileName: string; contentType: string }, bytes: Buffer) {
  const target = await caller.directUploads.create(input);
  const put = await fetch(target.uploadUrl, { method: "PUT", headers: target.headers, body: bytes });
  if (!put.ok) throw new Error(`PUT failed ${put.status}`);
  return target;
}
const count = async (table: string) => Number((await connection.query<{ n: number }[]>(`SELECT COUNT(*) AS n FROM ${table} WHERE tenantId = ?`, [T]))[0][0].n);

/** A unit-locations CSV of at least `targetBytes`. The zone / block NAMES are read only the first time a code appears, so padding them on later rows makes the file big without changing what it means. */
function locationsCsv(rows: number, targetBytes: number) {
  const padding = "x".repeat(Math.max(0, Math.ceil((targetBytes / rows - 40) / 2))); // two padded names per row: ASCII, so the size in bytes is the size in characters
  const lines = ["Zone Code,Zone Name,Block Code,Block Name,Unit Number,Model Code"];
  for (let unit = 1; unit <= rows; unit += 1) {
    const block = `B${Math.ceil(unit / 500)}`;
    lines.push(`Z1,${unit === 1 ? "Zone 1" : padding},${block},${unit % 500 === 1 ? `Block ${block}` : padding},${unit},A`);
  }
  return Buffer.from(lines.join("\n"), "utf8");
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("PMC and master-plan imports through the direct-upload path (G-139)", () => {
  beforeAll(async () => {
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('ext-pmc','Pmc','ext-pmc@ext.example.test','user'),('ext-importer','Importer','ext-importer@ext.example.test','user'),('ext-planner','Planner','ext-planner@ext.example.test','user')");
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'ext-%'");
    const idOf = (openId: string) => rows.find(row => row.openId === openId)!.id;
    users.pmc = idOf("ext-pmc"); users.importer = idOf("ext-importer"); users.planner = idOf("ext-planner");
    for (const [tenant, slug] of [[T, "ext-tenant"], [T2, "ext-other"]] as const) await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, ?, ?)", [tenant, slug, slug]);
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'EX-A', 'Ext project', 'villas', 'SAR', 'active'), (?, ?, 'EX-B', 'Other tenant project', 'villas', 'SAR', 'active')", [P, T, P2, T2]);
    for (const [tenant, tag] of [[T, "a"], [T2, "b"]] as const) {
      await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES (?, ?, 'ALL-IN-ONE', 'active', NOW())", [`ext-sub-${tag}`, tenant]);
      await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES (?, ?, ?, 'PROJECT', true, NOW())", [`ext-ent-${tag}`, tenant, `ext-sub-${tag}`]);
    }
    for (const code of ["project.read", "project.pmc.manage", "project.wbs.manage", "project.write"]) await connection.query("INSERT INTO permissions (id, code, name, productCode) VALUES (UUID(), ?, ?, 'PROJECT') ON CONFLICT DO NOTHING", [code, code]);
    // pmc: PMC manager only. importer: general importer only (WBS). planner: master-plan writer only.
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('ext-r-pmc', ?, 'EXT_PMC','Pmc','PROJECT'), ('ext-r-importer', ?, 'EXT_IMPORTER','Importer','PROJECT'), ('ext-r-planner', ?, 'EXT_PLANNER','Planner','PROJECT')", [T, T, T]);
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'ext-r-pmc', id FROM permissions WHERE code IN ('project.read','project.pmc.manage')");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'ext-r-importer', id FROM permissions WHERE code IN ('project.read','project.wbs.manage')");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'ext-r-planner', id FROM permissions WHERE code IN ('project.read','project.write')");
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('ext-m-pmc', ?, ?, 'active'), ('ext-m-importer', ?, ?, 'active'), ('ext-m-planner', ?, ?, 'active')", [T, users.pmc, T, users.importer, T, users.planner]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('ext-mr-pmc','ext-m-pmc','ext-r-pmc','company'),('ext-mr-importer','ext-m-importer','ext-r-importer','company'),('ext-mr-planner','ext-m-planner','ext-r-planner','company')");
    await connection.query("INSERT INTO master_plans (id, tenantId, projectId, code, title, createdByUserId) VALUES (?, ?, ?, 'MP-1', 'Master plan', ?)", [MP, T, P, users.planner]);
    await connection.query("INSERT INTO master_plan_versions (id, tenantId, projectId, masterPlanId, versionNumber, versionKind, uploadedByUserId) VALUES (?, ?, ?, ?, 1, 'original', ?)", [MPV, T, P, MP, users.planner]);
    await connection.query("INSERT INTO master_plan_spatial_entities (id, tenantId, projectId, masterPlanVersionId, code, name, entityType, geometry) VALUES ('ext-e1', ?, ?, ?, 'V-1', 'Villa 1', 'unit', '{}'), ('ext-e2', ?, ?, ?, 'V-2', 'Villa 2', 'unit', '{}')", [T, P, MPV, T, P, MPV]);
  }, 60_000);
  afterAll(async () => { await clear(); await connection.end(); await s3.close(); });

  it("a 30 MB PMC file: signed-URL upload, background analysis with visible progress, then a background write — every unit lands", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    const file = locationsCsv(60_000, 33 * 1024 * 1024);
    expect(file.length).toBeGreaterThanOrEqual(30 * 1024 * 1024);
    s3.hold(1); // registration reads the file once to hash it; the job's own read waits, so the in-flight state can be seen
    const { target, registered } = await upload(pmc, "pmc.locations", { name: "units-30mb.csv", bytes: file, format: "csv" });
    expect(target.maxBytes).toBe(MAX_DIRECT_UPLOAD_BYTES);
    expect(registered).toMatchObject({ status: "analyzing" });
    const inFlight = await pmc.dataImports.progress({ ...scope, importId: registered.id });
    expect(inFlight).toMatchObject({ status: "analyzing", failureReason: null });
    expect(inFlight.progressPercent).toBeGreaterThan(0); expect(inFlight.progressPercent).toBeLessThan(100);
    s3.release();
    const analysed = await pollUntilDone(pmc, registered.id);
    expect(analysed.view).toMatchObject({ status: "validated", progressPercent: 100, failureReason: null, totalRows: 60_000, validRows: 60_000, invalidRows: 0 });
    expect(analysed.view.external).toMatchObject({ canConfirm: true, report: { pmc: { kind: "locations", errorCount: 0, counts: { create: 60_000, update: 0, unchanged: 0 } } } });
    expect(await count("pmc_units")).toBe(0); // the analysis wrote nothing

    const confirming = await pmc.dataImports.confirm({ ...scope, importId: registered.id });
    expect(confirming).toMatchObject({ id: registered.id, status: "importing" }); // above the synchronous threshold: a job, not an answer
    const imported = await pollUntilDone(pmc, registered.id);
    expect(imported.view).toMatchObject({ status: "completed", createdRows: 60_000, updatedRows: 0, skippedRows: 0, failureReason: null });
    expect(imported.seen.map(state => state.status)).toContain("importing");
    expect(await count("pmc_units")).toBe(60_000);
    expect(await count("pmc_blocks")).toBe(120);
    const [audit] = await connection.query<{ action: string }[]>("SELECT action FROM audit_logs WHERE tenantId = ? AND entityId = ? ORDER BY createdAt", [T, registered.id]);
    expect(audit.map(row => row.action)).toEqual(["data_import_uploaded", "data_import_completed"]);
  }, 600_000);

  it("a file that fails the importer's own rules is shown with its errors and cannot be confirmed; nothing is written", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    const bad = Buffer.from("Unit Number,Activity Code,Status\n1,NO-SUCH-ACTIVITY,COMPLETE\n9999,NO-SUCH-ACTIVITY,COMPLETE\n", "utf8");
    const { registered } = await upload(pmc, "pmc.status", { name: "status-bad.csv", bytes: bad, format: "csv" });
    const { view } = await pollUntilDone(pmc, registered.id);
    expect(view).toMatchObject({ status: "uploaded" });
    expect(view.analysis!.errorsTotal).toBeGreaterThan(0);
    await expect(pmc.dataImports.confirm({ ...scope, importId: registered.id })).rejects.toThrow("PROJECT_OS_IMPORT_NOT_CONFIRMABLE");
    expect(await count("pmc_unit_activity_progress")).toBe(0);
  }, 60_000);

  it("each module keeps its OWN gate: the general importer cannot upload or confirm a PMC file, and the PMC manager needs no import permission", async () => {
    const importer = callerFor(users.importer, "ext-importer");
    const pmc = callerFor(users.pmc, "ext-pmc");
    await expect(importer.dataImports.createUpload({ ...scope, moduleCode: "pmc.locations", fileName: "u.csv", sourceFormat: "csv" })).rejects.toThrow();
    // an upload made by the PMC manager is visible to, but not actionable by, a person who only holds the general import permission
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-small.csv", bytes: locationsCsv(3, 400), format: "csv" });
    await pollUntilDone(pmc, registered.id);
    await expect(importer.dataImports.confirm({ ...scope, importId: registered.id })).rejects.toThrow();
    await expect(importer.dataImports.reanalyze({ ...scope, importId: registered.id, mappingOverride: {} })).rejects.toThrow();
    expect(await count("pmc_units")).toBe(60_000); // still only the first test's units: the small file was never confirmed
    // …and the general module still works for the general importer (the old path is untouched)
    const wbs = await importer.dataImports.createUpload({ ...scope, moduleCode: "wbs", fileName: "w.csv", sourceFormat: "csv" });
    expect(wbs.maxBytes).toBe(MAX_DIRECT_UPLOAD_BYTES);
    // a PMC import cannot be uploaded in the XER format
    await expect(pmc.dataImports.createUpload({ ...scope, moduleCode: "pmc.locations", fileName: "u.xer", sourceFormat: "xer" })).rejects.toThrow();
  }, 60_000);

  it("a small file is written inside the confirm request, and re-confirming a file the project already holds changes nothing", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    const csv = Buffer.from("Zone Code,Zone Name,Block Code,Block Name,Unit Number,Model Code\nZ9,Zone 9,BX1,Block X1,70001,A\nZ9,,BX1,,70002,A\n", "utf8");
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-two.csv", bytes: csv, format: "csv" });
    const analysed = await pollUntilDone(pmc, registered.id);
    expect(analysed.view.analysis?.errors).toEqual([]);
    expect(analysed.view).toMatchObject({ status: "validated", totalRows: 2 });
    const done = await pmc.dataImports.confirm({ ...scope, importId: registered.id });
    expect(done).toMatchObject({ status: "completed", createdRows: 2 });
    expect(await count("pmc_units")).toBe(60_002);
    // the same rows in a different file: valid, but the project already holds them → nothing to confirm
    const again = await upload(pmc, "pmc.locations", { name: "units-two-again.csv", bytes: Buffer.from(`${csv.toString("utf8")}\n`, "utf8"), format: "csv" });
    const second = await pollUntilDone(pmc, again.registered.id);
    expect(second.view.external).toMatchObject({ canConfirm: false });
    await expect(pmc.dataImports.confirm({ ...scope, importId: again.registered.id })).rejects.toThrow("PROJECT_OS_IMPORT_NOTHING_TO_CONFIRM");
    expect(await count("pmc_units")).toBe(60_002);
  }, 120_000);

  it("Q-31 (P0-02): columns the importer does not recognise are mapped by a person, re-analysed, and written with that mapping; a bad mapping or another module's gate is refused", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    // headers nobody's alias list knows: the file is refused, and the report lists the file's columns and the fields still unmapped
    const csv = Buffer.from("Plot Block,House,Kind\nBQ1,71001,A\nBQ1,71002,A\n", "utf8");
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-own-headers.csv", bytes: csv, format: "csv" });
    const first = await pollUntilDone(pmc, registered.id);
    expect(first.view.status).toBe("uploaded");
    const columns = (first.view.external!.report as { pmc: { details: { columns: { headers: string[]; fields: Array<{ key: string; header: string | null }> } } } }).pmc.details.columns;
    expect(columns.headers).toEqual(["Plot Block", "House", "Kind"]);
    expect(columns.fields.filter(field => field.header === null).map(field => field.key)).toEqual(expect.arrayContaining(["blockCode", "unitNumber", "modelCode"]));
    // NEGATIVE: a header the file does not have — nothing is applied, and the file still cannot be confirmed
    await pmc.dataImports.reanalyze({ ...scope, importId: registered.id, mappingOverride: { blockCode: "Plot Block", unitNumber: "Villa", modelCode: "Kind" } });
    const refused = await pollUntilDone(pmc, registered.id);
    expect(refused.view.status).toBe("uploaded");
    expect(refused.view.analysis!.errors.map(error => error.code)).toEqual(["IMPORT_MAPPING_INVALID"]);
    await expect(pmc.dataImports.confirm({ ...scope, importId: registered.id })).rejects.toThrow("PROJECT_OS_IMPORT_NOT_CONFIRMABLE");
    // NEGATIVE: the general importer (no project.pmc.manage) cannot re-map a PMC file
    await expect(callerFor(users.importer, "ext-importer").dataImports.reanalyze({ ...scope, importId: registered.id, mappingOverride: { blockCode: "Plot Block" } })).rejects.toThrow();
    // POSITIVE: the person's mapping — validated, the report says the columns were chosen, and the write uses the same mapping
    await pmc.dataImports.reanalyze({ ...scope, importId: registered.id, mappingOverride: { blockCode: "Plot Block", unitNumber: "House", modelCode: "Kind" } });
    const mapped = await pollUntilDone(pmc, registered.id);
    expect(mapped.view).toMatchObject({ status: "validated", totalRows: 2 });
    expect((mapped.view.external!.report as { pmc: { details: { columns: { overridden: boolean } } } }).pmc.details.columns.overridden).toBe(true);
    expect(await pmc.dataImports.confirm({ ...scope, importId: registered.id })).toMatchObject({ status: "completed", createdRows: 2 });
    const [units] = await connection.query<{ unitNumber: number }[]>("SELECT unitNumber FROM pmc_units WHERE tenantId = ? AND unitNumber IN (71001, 71002) ORDER BY unitNumber", [T]);
    expect(units.map(unit => Number(unit.unitNumber))).toEqual([71001, 71002]);
  }, 120_000);

  it("Q-50 batch 4: a cell corrected (and a row left out) in the preview is analysed again, audited with both values, and written — the stored file untouched", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    // row 3 holds a unit number Excel left as text with a typo, row 4 a stray note line under the table
    const csv = Buffer.from("Block Code,Unit Number,Model Code\nBQ2,72001,A\nBQ2,72x02,A\nBQ2,see the site plan,A\n", "utf8");
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-typo.csv", bytes: csv, format: "csv" });
    const first = await pollUntilDone(pmc, registered.id);
    expect(first.view.status).toBe("uploaded");
    expect(first.view.analysis!.errors.map(error => error.rowNumber)).toEqual([3, 4]);
    const hash = (await connection.query<{ fileHash: string }[]>("SELECT fileHash FROM data_imports WHERE id = ?", [registered.id]))[0][0].fileHash;
    // NEGATIVE: a correction of a row the table does not have is refused with that row; nothing can be confirmed
    await pmc.dataImports.correct({ ...scope, importId: registered.id, edits: { cells: [{ row: 40, field: "unitNumber", value: "72040" }], ignoreRows: [] } });
    const outside = await pollUntilDone(pmc, registered.id);
    expect(outside.view.analysis!.errors.map(error => [error.rowNumber, error.code])).toEqual([[40, "IMPORT_EDIT_INVALID"]]);
    await expect(pmc.dataImports.confirm({ ...scope, importId: registered.id })).rejects.toThrow("PROJECT_OS_IMPORT_NOT_CONFIRMABLE");
    // NEGATIVE: the general importer (no project.pmc.manage) cannot correct a PMC file; the same cell twice is refused before anything runs
    await expect(callerFor(users.importer, "ext-importer").dataImports.correct({ ...scope, importId: registered.id, edits: { cells: [{ row: 3, field: "unitNumber", value: "72002" }], ignoreRows: [] } })).rejects.toThrow();
    await expect(pmc.dataImports.correct({ ...scope, importId: registered.id, edits: { cells: [{ row: 3, field: "unitNumber", value: "72002" }, { row: 3, field: "unitNumber", value: "72003" }], ignoreRows: [] } })).rejects.toThrow("PROJECT_OS_IMPORT_EDITS_INVALID");
    // POSITIVE: the typo corrected and the note line left out — validated, and the report says what was changed and from what
    await pmc.dataImports.correct({ ...scope, importId: registered.id, edits: { cells: [{ row: 3, field: "unitNumber", value: "72002" }], ignoreRows: [4] } });
    const corrected = await pollUntilDone(pmc, registered.id);
    expect(corrected.view).toMatchObject({ status: "validated", totalRows: 2 });
    const details = (corrected.view.external!.report as { pmc: { details: { edits: unknown[]; ignoredRows: number[] } } }).pmc.details;
    expect(details.edits).toEqual([{ row: 3, field: "unitNumber", header: "Unit Number", from: "72x02", to: "72002" }]);
    expect(details.ignoredRows).toEqual([4]);
    const [audit] = await connection.query<{ action: string; metadata: string }[]>("SELECT action, metadata FROM audit_logs WHERE tenantId = ? AND entityId = ? AND action = 'data_import_cells_corrected' ORDER BY createdAt", [T, registered.id]);
    expect(audit).toHaveLength(1);
    expect(JSON.parse(audit[0].metadata)).toMatchObject({ projectId: P, moduleCode: "pmc.locations", fileHash: hash, edits: [{ row: 3, field: "unitNumber", header: "Unit Number", from: "72x02", to: "72002" }], ignoredRows: [4] });
    // the write reads the same corrections: two units, and the confirm audit names them too; the stored object is the uploaded one
    expect(await pmc.dataImports.confirm({ ...scope, importId: registered.id })).toMatchObject({ status: "completed", createdRows: 2 });
    const [units] = await connection.query<{ unitNumber: number }[]>("SELECT unitNumber FROM pmc_units WHERE tenantId = ? AND unitNumber IN (72001, 72002, 72040) ORDER BY unitNumber", [T]);
    expect(units.map(unit => Number(unit.unitNumber))).toEqual([72001, 72002]);
    const [confirmed] = await connection.query<{ metadata: string }[]>("SELECT metadata FROM audit_logs WHERE tenantId = ? AND action = 'pmc.import_confirmed' ORDER BY createdAt DESC LIMIT 1", [T]);
    expect(JSON.parse(confirmed[0].metadata)).toMatchObject({ kind: "locations", edits: [{ row: 3, from: "72x02", to: "72002" }], ignoredRows: [4] });
    expect((await connection.query<{ fileHash: string }[]>("SELECT fileHash FROM data_imports WHERE id = ?", [registered.id]))[0][0].fileHash).toBe(hash);
  }, 120_000);

  it("Q-66 batch 1: the review grid shows every row as the importer read it — the corrected cell with the file's value, the error on its cell, the row left out — and writes nothing", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    const csv = Buffer.from("Block Code,Unit Number,Model Code\nBQ4,74001,A\nBQ4,74x02,A\nBQ4,74003,A\nBQ4,see the site plan,A\n", "utf8");
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-grid.csv", bytes: csv, format: "csv" });
    expect((await pollUntilDone(pmc, registered.id)).view.status).toBe("uploaded");
    const units = await count("pmc_units");
    const grid = (input: { tab?: "all" | "ready" | "corrected" | "errors" | "ignored"; search?: string; offset?: number } = {}) => pmc.dataImports.grid({ ...scope, importId: registered.id, ...input });
    const first = await grid();
    expect(first.fields.map(field => [field.key, field.header])).toEqual(expect.arrayContaining([["blockCode", "Block Code"], ["unitNumber", "Unit Number"], ["modelCode", "Model Code"]]));
    expect(first.counts).toEqual({ all: 4, ready: 2, corrected: 0, errors: 2, ignored: 0 });
    const bad = first.rows.find(row => row.row === 3)!;
    expect(bad).toMatchObject({ status: "error", cells: { unitNumber: { value: "74x02" } } });
    expect([...(bad.cells.unitNumber.errors ?? []), ...bad.rowErrors].length).toBeGreaterThan(0);
    // POSITIVE: the typo corrected and the note line left out — the grid follows the new analysis
    await pmc.dataImports.correct({ ...scope, importId: registered.id, edits: { cells: [{ row: 3, field: "unitNumber", value: "74002" }], ignoreRows: [5] } });
    expect((await pollUntilDone(pmc, registered.id)).view.status).toBe("validated");
    const after = await grid();
    expect(after.counts).toEqual({ all: 4, ready: 3, corrected: 1, errors: 0, ignored: 1 });
    expect(after.rows.find(row => row.row === 3)).toMatchObject({ status: "corrected", cells: { unitNumber: { value: "74002", from: "74x02", why: "edited" } } });
    expect((await grid({ tab: "ignored" })).rows.map(row => [row.row, row.class])).toEqual([[5, "leftOut"]]);
    expect((await grid({ search: "74003" })).rows.map(row => row.row)).toEqual([4]);
    expect((await grid({ offset: 10 })).rows).toEqual([]);
    expect(await count("pmc_units")).toBe(units); // the grid reads only
    // NEGATIVE: the general importer (no project.pmc.manage) and another company's member read nothing; a master-plan import has no grid
    await expect(callerFor(users.importer, "ext-importer").dataImports.grid({ ...scope, importId: registered.id })).rejects.toThrow();
    await expect(callerFor(users.pmc, "ext-pmc").dataImports.grid({ tenantId: T2, projectId: P2, importId: registered.id })).rejects.toThrow();
    const planner = callerFor(users.planner, "ext-planner");
    const plan = await upload(planner, "masterPlanMapping", { name: "mp-grid.csv", bytes: Buffer.from("Code,Status,Progress\nV-1,in_progress,40\n", "utf8"), format: "csv" }, { masterPlanVersionId: MPV });
    await pollUntilDone(planner, plan.registered.id);
    await expect(planner.dataImports.grid({ ...scope, importId: plan.registered.id })).rejects.toThrow("PROJECT_OS_IMPORT_GRID_UNAVAILABLE");
    // once written, the import is no longer waiting for a confirmation: Q-81 (3) reads its grid (to edit it as a new version), but nothing corrects it in place
    await pmc.dataImports.confirm({ ...scope, importId: registered.id });
    await expect(grid()).resolves.toMatchObject({ kind: "locations" });
    await expect(pmc.dataImports.correct({ ...scope, importId: registered.id, edits: { cells: [{ row: 3, field: "unitNumber", value: "72002" }], ignoreRows: [] } })).rejects.toThrow();
  }, 120_000);

  it("Q-66 batch 1: a file read with the company's remembered columns (Q-66 (6)) is shown in the grid read the same way", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    // the Q-31 test above confirmed «Plot Block, House, Kind» with a person's choice of columns: the next file of that shape is read with it
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-remembered.csv", bytes: Buffer.from("Plot Block,House,Kind\nBQ7,77001,A\nBQ7,77002,A\n", "utf8"), format: "csv" });
    const done = await pollUntilDone(pmc, registered.id);
    expect(done.view.status).toBe("validated");
    expect((done.view.external!.report as { pmc: { details: { rememberedMapping?: unknown } } }).pmc.details.rememberedMapping).toBeTruthy();
    const page = await pmc.dataImports.grid({ ...scope, importId: registered.id });
    expect(page.fields.find(field => field.key === "unitNumber")?.header).toBe("House");
    expect(page.counts).toMatchObject({ all: 2, ready: 2, errors: 0 });
    expect(page.rows.map(row => row.cells.unitNumber.value)).toEqual(["77001", "77002"]);
  }, 120_000);

  it("Q-66 (B's note 2 on #590): a file refused for its columns shows its rows in the grid beside the reasons — and still cannot be confirmed", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    const units = await count("pmc_units");
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-columns.csv", bytes: Buffer.from("Block Code,Unit Number,Kind of villa\nBQ8,78001,A\nBQ8,78002,B\n", "utf8"), format: "csv" });
    await pollUntilDone(pmc, registered.id);
    const page = await pmc.dataImports.grid({ ...scope, importId: registered.id });
    expect(page.blocked).toBe(true);
    expect(page.fileErrors.map(error => error.code)).toEqual(expect.arrayContaining(["IMPORT_REQUIRED_COLUMN_MISSING"]));
    expect(page.rows.map(row => row.cells.unitNumber?.value)).toEqual(["78001", "78002"]);
    expect(page.ignoredColumns).toContain("Kind of villa");
    expect(page.rows.map(row => row.unused?.["Kind of villa"])).toEqual(["A", "B"]);
    expect(page.fields.find(field => field.key === "modelCode")).toBeTruthy(); // the field with no column is in the header, to be chosen
    // NEGATIVE: seeing the rows reads nothing — confirming is refused and no villa is written; another company reads nothing
    await expect(pmc.dataImports.confirm({ ...scope, importId: registered.id })).rejects.toThrow("PROJECT_OS_IMPORT_NOT_CONFIRMABLE");
    expect(await count("pmc_units")).toBe(units);
    await expect(callerFor(users.pmc, "ext-pmc").dataImports.grid({ tenantId: T2, projectId: P2, importId: registered.id })).rejects.toThrow();
    // a file that is read is not «blocked»
    const fine = await upload(pmc, "pmc.locations", { name: "units-columns-ok.csv", bytes: Buffer.from("Block Code,Unit Number,Model Code\nBQ8,78003,A\n", "utf8"), format: "csv" });
    await pollUntilDone(pmc, fine.registered.id);
    const read = await pmc.dataImports.grid({ ...scope, importId: fine.registered.id });
    expect(read.blocked).toBe(false);
    expect(read.fileErrors).toEqual([]);
  }, 120_000);

  it("Q-66 (7): a file of several sheets — the grid lists every sheet, the one read and why; the rows are that sheet's only, as written", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    const book = new ExcelJS.Workbook();
    book.addWorksheet("Cover").addRow(["Synthetic villa list"]);
    const villas = book.addWorksheet("Villas"); villas.addRow(["Villa list (synthetic)"]); villas.addRow(["Block Code", "Unit Number", "Model Code"]); villas.addRow(["BQ8", 78001, "A"]); villas.addRow(["BQ8", 78002, "B"]);
    const lists = book.addWorksheet("Lists", { state: "hidden" }); lists.addRow(["Block Code", "Unit Number", "Model Code"]); lists.addRow(["BQ8", 78999, "Z"]);
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-sheets.xlsx", bytes: Buffer.from(await book.xlsx.writeBuffer()), format: "xlsx" });
    expect((await pollUntilDone(pmc, registered.id)).view.status).toBe("validated");
    const page = await pmc.dataImports.grid({ ...scope, importId: registered.id });
    expect(page.sheets).toEqual([{ name: "Cover", read: false, why: "missing", headerRow: 1, missing: expect.arrayContaining(["unitNumber"]) }, { name: "Villas", read: true, why: "complete", headerRow: 2 }, { name: "Lists", read: false, why: "hidden" }]);
    expect(page.rows.map(row => row.cells.unitNumber.value)).toEqual(["78001", "78002"]);
    // NEGATIVE: the list is the grid's — another company's import is refused, and a hidden sheet's rows are never written
    await expect(callerFor(users.pmc, "ext-pmc").dataImports.grid({ tenantId: T2, projectId: P2, importId: registered.id })).rejects.toThrow();
    expect(await pmc.dataImports.confirm({ ...scope, importId: registered.id })).toMatchObject({ status: "completed", createdRows: 2 });
    const [units] = await connection.query<{ unitNumber: number }[]>("SELECT unitNumber FROM pmc_units WHERE tenantId = ? AND unitNumber BETWEEN 78001 AND 78999 ORDER BY unitNumber", [T]);
    expect(units.map(unit => unit.unitNumber)).toEqual([78001, 78002]);
  }, 120_000);

  it("Q-66 (5b): «every cell like it» — one rule corrects a column's value in every row, is audited with its count, shown in the grid, and written", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    const csv = Buffer.from("Block Code,Unit Number,Model Code\nBQ9,79001,a\nBQ9,79002,a\nBQ9,79003,B\nBQ9,79004,a\n", "utf8");
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-rule.csv", bytes: csv, format: "csv" });
    await pollUntilDone(pmc, registered.id);
    // NEGATIVE: a rule for a value no cell has is refused by name and nothing can be confirmed; the same rule twice is refused before anything runs
    await pmc.dataImports.correct({ ...scope, importId: registered.id, edits: { cells: [], ignoreRows: [], replace: [{ field: "modelCode", from: "Z", to: "A" }] } });
    const refused = await pollUntilDone(pmc, registered.id);
    expect(refused.view.analysis!.errors.map(error => [error.rowNumber, error.code])).toEqual([[0, "IMPORT_EDIT_INVALID"]]);
    await expect(pmc.dataImports.correct({ ...scope, importId: registered.id, edits: { cells: [], ignoreRows: [], replace: [{ field: "modelCode", from: "a", to: "A" }, { field: "modelCode", from: " a", to: "C" }] } })).rejects.toThrow("PROJECT_OS_IMPORT_EDITS_INVALID");
    // POSITIVE: «a» → «A» in the whole column
    await pmc.dataImports.correct({ ...scope, importId: registered.id, edits: { cells: [], ignoreRows: [], replace: [{ field: "modelCode", from: "a", to: "A" }] } });
    const done = await pollUntilDone(pmc, registered.id);
    expect(done.view.status).toBe("validated");
    expect((done.view.external!.report as { pmc: { details: { replaced: unknown[] } } }).pmc.details.replaced).toEqual([{ field: "modelCode", header: "Model Code", from: "a", to: "A", cells: 3 }]);
    const [audit] = await connection.query<{ metadata: string }[]>("SELECT metadata FROM audit_logs WHERE tenantId = ? AND entityId = ? AND action = 'data_import_cells_corrected' ORDER BY createdAt DESC LIMIT 1", [T, registered.id]);
    expect(JSON.parse(audit[0].metadata)).toMatchObject({ replaced: [{ field: "modelCode", from: "a", to: "A", cells: 3 }] });
    const page = await pmc.dataImports.grid({ ...scope, importId: registered.id, tab: "corrected" });
    expect(page.rows.map(row => [row.row, row.cells.modelCode])).toEqual([2, 3, 5].map(row => [row, { value: "A", from: "a", why: "replaced" }]));
    expect(await pmc.dataImports.confirm({ ...scope, importId: registered.id })).toMatchObject({ status: "completed", createdRows: 4 });
    const [units] = await connection.query<{ unitNumber: number; modelCode: string }[]>("SELECT unitNumber, modelCode FROM pmc_units WHERE tenantId = ? AND unitNumber BETWEEN 79001 AND 79004 ORDER BY unitNumber", [T]);
    expect(units.map(unit => unit.modelCode)).toEqual(["A", "A", "B", "A"]);
    const [confirmed] = await connection.query<{ metadata: string }[]>("SELECT metadata FROM audit_logs WHERE tenantId = ? AND action = 'pmc.import_confirmed' ORDER BY createdAt DESC LIMIT 1", [T]);
    expect(JSON.parse(confirmed[0].metadata)).toMatchObject({ replaced: [{ from: "a", to: "A", cells: 3 }] });
  }, 120_000);

  it("Q-66 (8): the cleaned copy is the grid's rows in an xlsx behind a signed link, refused to whoever cannot read the grid, and swept after a day", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-cleaned.csv", bytes: Buffer.from("Block Code,Unit Number,Model Code\nBQ10,80001,A\nBQ10,80x02,A\n", "utf8"), format: "csv" });
    await pollUntilDone(pmc, registered.id);
    const copy = await pmc.dataImports.gridDownload({ ...scope, importId: registered.id, language: "en" });
    expect(copy).toMatchObject({ rows: 2, fileName: expect.stringMatching(/^pmc-locations-.*-cleaned\.xlsx$/) });
    const response = await fetch(copy.url);
    expect(response.ok).toBe(true);
    const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from(await response.arrayBuffer()));
    const sheet = book.worksheets[0];
    expect(sheet.rowCount).toBe(3);
    expect(sheet.getCell("A3").value).toBe(3);
    expect(sheet.getCell("E3").value).toBe("Error");
    expect(String(sheet.getCell("F3").value)).toContain("Villa number");
    const key = Array.from(s3.objects.keys()).find(item => item.includes(`/cleaned/${registered.id}/`))!;
    expect(key.startsWith(`imports/${T}/${P}/cleaned/`)).toBe(true);
    // NEGATIVE: the general importer and another company's member get no copy
    await expect(callerFor(users.importer, "ext-importer").dataImports.gridDownload({ ...scope, importId: registered.id, language: "en" })).rejects.toThrow();
    await expect(pmc.dataImports.gridDownload({ tenantId: T2, projectId: P2, importId: registered.id, language: "en" })).rejects.toThrow();
    // a day later the sweep removes the copy (and only what is that old)
    await sweepImportJobs(Date.now() + 60_000);
    expect(s3.objects.has(key)).toBe(true);
    await sweepImportJobs(Date.now() + ORPHAN_UPLOAD_MAX_AGE_MS + 60_000);
    expect(s3.objects.has(key)).toBe(false);
  }, 120_000);

  it("Q-66 batch 1: a long file is read a page at a time, with the counts of the whole file", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    const lines = ["Block Code,Unit Number,Model Code", ...Array.from({ length: 450 }, (_unused, index) => `BQ5,${75001 + index},A`)];
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-grid-long.csv", bytes: Buffer.from(lines.join("\n"), "utf8"), format: "csv" });
    expect((await pollUntilDone(pmc, registered.id)).view.status).toBe("validated");
    const reads = () => s3.requests.filter(request => request.method === "GET" && !request.presigned).length;
    const before = reads();
    const pages = [];
    for (const offset of [0, 200, 400]) pages.push(await pmc.dataImports.grid({ ...scope, importId: registered.id, offset }));
    // review of #590 (B): the pages, the tabs and the search read the file once, not once each
    expect(reads() - before).toBe(1);
    await pmc.dataImports.grid({ ...scope, importId: registered.id, tab: "errors", search: "75001" });
    expect(reads() - before).toBe(1);
    expect(pages.map(page => page.rows.length)).toEqual([200, 200, 50]);
    expect(pages[0].counts).toMatchObject({ all: 450, ready: 450 });
    expect(pages[2].rows.at(-1)).toMatchObject({ row: 451, cells: { unitNumber: { value: "75450" } } });
    // the stored report keeps the first 200 reasons; the grid marks every rejected row of the file
    const bad = ["Block Code,Unit Number,Model Code", ...Array.from({ length: 250 }, (_unused, index) => `BQ6,76x${index},A`)];
    const rejected = await upload(pmc, "pmc.locations", { name: "units-grid-bad.csv", bytes: Buffer.from(bad.join("\n"), "utf8"), format: "csv" });
    expect((await pollUntilDone(pmc, rejected.registered.id)).view.status).toBe("uploaded");
    const errors = await pmc.dataImports.grid({ ...scope, importId: rejected.registered.id, tab: "errors", offset: 200 });
    expect(errors.counts).toMatchObject({ all: 250, errors: 250, ready: 0 });
    expect(errors.rows.at(-1)).toMatchObject({ row: 251, status: "error" });
  }, 120_000);

  it("Q-50 batch 4: other columns drop the corrections; the master plan (and every non-PMC kind) is refused corrections", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    const csv = Buffer.from("Block Code,Unit Number,Model Code\nBQ3,73001,A\nBQ3,73x02,A\n", "utf8");
    const { registered } = await upload(pmc, "pmc.locations", { name: "units-typo-2.csv", bytes: csv, format: "csv" });
    await pollUntilDone(pmc, registered.id);
    await pmc.dataImports.correct({ ...scope, importId: registered.id, edits: { cells: [{ row: 3, field: "unitNumber", value: "73002" }], ignoreRows: [] } });
    expect((await pollUntilDone(pmc, registered.id)).view.status).toBe("validated");
    // Q-50 4c: the preview classes every row read; a row cannot be both left out and read as data
    const classed = await pmc.dataImports.progress({ ...scope, importId: registered.id });
    expect((classed.external!.report as { pmc: { details: { preview: Array<{ row: number; class: string }> } } }).pmc.details.preview.map(row => [row.row, row.class])).toEqual([[2, "data"], [3, "data"]]);
    await expect(pmc.dataImports.correct({ ...scope, importId: registered.id, edits: { cells: [], ignoreRows: [3], readRows: [3] } })).rejects.toThrow("PROJECT_OS_IMPORT_EDITS_INVALID");
    // a new column choice is a new reading: the correction is dropped and the typo is an error again
    await pmc.dataImports.reanalyze({ ...scope, importId: registered.id, mappingOverride: { blockCode: "Block Code", unitNumber: "Unit Number", modelCode: "Model Code" } });
    const remapped = await pollUntilDone(pmc, registered.id);
    expect(remapped.view.status).toBe("uploaded");
    expect(remapped.view.analysis!.errors.map(error => error.rowNumber)).toEqual([3]);
    // NEGATIVE: a master-plan import (and, by the same rule, a ledger or the equipment list) takes no corrections
    const planner = callerFor(users.planner, "ext-planner");
    const mapping = Buffer.from("Entity Code,Unit Number\nV-1,1\n", "utf8");
    const plan = await upload(planner, "masterPlanMapping", { name: "mp-map.csv", bytes: mapping, format: "csv" }, { masterPlanVersionId: MPV });
    await pollUntilDone(planner, plan.registered.id);
    await expect(planner.dataImports.correct({ ...scope, importId: plan.registered.id, edits: { cells: [{ row: 2, field: "unitNumber", value: "2" }], ignoreRows: [] } })).rejects.toThrow("PROJECT_OS_IMPORT_EDITS_NOT_ALLOWED");
  }, 120_000);

  it("the master-plan mapping rides the same path: the version it belongs to is kept with the import, and another company's version is refused", async () => {
    const planner = callerFor(users.planner, "ext-planner");
    const csv = Buffer.from("Code,Status,Progress\nV-1,in_progress,40\nV-2,completed,100\n", "utf8");
    await expect(planner.dataImports.createUpload({ ...scope, moduleCode: "masterPlanMapping", fileName: "m.csv", sourceFormat: "csv" })).rejects.toThrow("PROJECT_OS_IMPORT_CONTEXT_REQUIRED");
    await expect(planner.dataImports.createUpload({ ...scope, moduleCode: "masterPlanMapping", fileName: "m.csv", sourceFormat: "csv", context: { masterPlanVersionId: MPV_OTHER } })).rejects.toThrow("PROJECT_OS_MASTER_PLAN_VERSION_NOT_FOUND");
    const { registered } = await upload(planner, "masterPlanMapping", { name: "mapping.csv", bytes: csv, format: "csv" }, { masterPlanVersionId: MPV });
    const analysed = await pollUntilDone(planner, registered.id);
    expect(analysed.view).toMatchObject({ status: "validated", totalRows: 2, validRows: 2 });
    const done = await planner.dataImports.confirm({ ...scope, importId: registered.id });
    expect(done).toMatchObject({ status: "completed", updatedRows: 2 });
    const [entities] = await connection.query<{ code: string; status: string; progressPercent: string }[]>("SELECT code, status, progressPercent FROM master_plan_spatial_entities WHERE tenantId = ? ORDER BY code", [T]);
    expect(entities.map(entity => [entity.code, entity.status, Number(entity.progressPercent)])).toEqual([["V-1", "in_progress", 40], ["V-2", "completed", 100]]);
    // a person without the master-plan permission cannot use it (the PMC manager holds a different permission)
    await expect(callerFor(users.pmc, "ext-pmc").dataImports.createUpload({ ...scope, moduleCode: "masterPlanMapping", fileName: "m.csv", sourceFormat: "csv", context: { masterPlanVersionId: MPV } })).rejects.toThrow();
  }, 60_000);

  it("the master-plan entities file rides the same path and creates the entities in the version it was uploaded for", async () => {
    const planner = callerFor(users.planner, "ext-planner");
    const csv = Buffer.from("Code,Name,Type,X,Y,Width,Height\nV-10,Villa 10,unit,1,1,5,5\nV-11,Villa 11,unit,10,1,5,5\n", "utf8");
    const { registered } = await upload(planner, "masterPlanSpatial", { name: "entities.csv", bytes: csv, format: "csv" }, { masterPlanVersionId: MPV });
    const analysed = await pollUntilDone(planner, registered.id);
    expect(analysed.view.analysis?.errors).toEqual([]);
    expect(analysed.view).toMatchObject({ status: "validated", totalRows: 2, validRows: 2 });
    expect(await planner.dataImports.confirm({ ...scope, importId: registered.id })).toMatchObject({ status: "completed", createdRows: 2 });
    const [codes] = await connection.query<{ code: string }[]>("SELECT code FROM master_plan_spatial_entities WHERE tenantId = ? AND masterPlanVersionId = ? ORDER BY code", [T, MPV]);
    expect(codes.map(row => row.code)).toEqual(["V-1", "V-10", "V-11", "V-2"]);
  }, 60_000);

  it("a 20 MB document attachment goes straight to storage; the document keeps its content, and the pending object is removed", async () => {
    const planner = callerFor(users.planner, "ext-planner");
    const bytes = Buffer.alloc(20 * 1024 * 1024, 7);
    const target = await putDirect(planner, { ...scope, purpose: "document", fileName: "specification.pdf", contentType: "application/pdf" }, bytes);
    expect(target.maxBytes).toBe(MAX_DIRECT_UPLOAD_BYTES);
    const created = await planner.documents.createWithVersion({ ...scope, documentNumber: "SPEC-001", title: "Specification", category: "specification", originalName: "specification.pdf", mimeType: "application/pdf", uploadKey: target.uploadKey });
    expect(created).toMatchObject({ versionNumber: 1 });
    const [versions] = await connection.query<{ sizeBytes: string; storageKey: string; checksumSha256: string }[]>("SELECT sizeBytes, storageKey, checksumSha256 FROM document_versions WHERE tenantId = ? AND documentId = ?", [T, created.id]);
    expect(Number(versions[0].sizeBytes)).toBe(20 * 1024 * 1024);
    expect(versions[0].storageKey).toContain(`/documents/${created.id}/v1/`);
    expect(versions[0].storageKey).not.toContain("/pending/");
    // the same attachment cannot be used twice: the pending object is gone, so a second use finds nothing
    await expect(planner.documents.addVersion({ ...scope, documentId: created.id, originalName: "again.pdf", mimeType: "application/pdf", uploadKey: target.uploadKey })).rejects.toThrow("PROJECT_OS_IMPORT_UPLOAD_MISSING");
    // a new version can ride the same path
    const second = await putDirect(planner, { ...scope, purpose: "document", fileName: "specification-v2.pdf", contentType: "application/pdf" }, Buffer.alloc(11 * 1024 * 1024, 9));
    await expect(planner.documents.addVersion({ ...scope, documentId: created.id, originalName: "specification-v2.pdf", mimeType: "application/pdf", uploadKey: second.uploadKey })).resolves.toMatchObject({ versionNumber: 2 });
  }, 120_000);

  it("an upload key is good only for the company, project and purpose it was issued for, and only to someone allowed to attach", async () => {
    const planner = callerFor(users.planner, "ext-planner");
    const importer = callerFor(users.importer, "ext-importer"); // holds project.wbs.manage, not project.write
    await expect(importer.directUploads.create({ ...scope, purpose: "document", fileName: "a.pdf", contentType: "application/pdf" })).rejects.toThrow();
    const target = await putDirect(planner, { ...scope, purpose: "document", fileName: "a.pdf", contentType: "application/pdf" }, Buffer.alloc(2048, 1));
    // a key made for a document is not a site plan, and a made-up key under another project is refused before anything is read
    const pmc = callerFor(users.pmc, "ext-pmc");
    await expect(pmc.pmc.uploadSitePlan({ ...scope, fileName: "p.png", uploadKey: target.uploadKey })).rejects.toThrow("PROJECT_OS_IMPORT_UPLOAD_KEY_INVALID");
    await expect(planner.documents.createWithVersion({ ...scope, documentNumber: "X-1", title: "Stolen", category: "other", originalName: "a.pdf", mimeType: "application/pdf", uploadKey: `uploads/${T2}/${P2}/document/pending/x/a.pdf` })).rejects.toThrow("PROJECT_OS_IMPORT_UPLOAD_KEY_INVALID");
    await expect(planner.documents.createWithVersion({ ...scope, documentNumber: "X-2", title: "Traversal", category: "other", originalName: "a.pdf", mimeType: "application/pdf", uploadKey: `${target.uploadKey}/../../../x` })).rejects.toThrow("PROJECT_OS_IMPORT_UPLOAD_KEY_INVALID");
    await expect(planner.directUploads.create({ ...scope, purpose: "sitePlan", fileName: "p.png", contentType: "image/png" })).rejects.toThrow(); // the planner has no PMC permission
    await expect(pmc.directUploads.create({ ...scope, purpose: "sitePlan", fileName: "p.svg", contentType: "image/svg+xml" })).rejects.toThrow("PROJECT_OS_UPLOAD_TYPE_INVALID");
  }, 60_000);

  it("a site plan image rides the same path and keeps its size, format and dimension rules", async () => {
    const pmc = callerFor(users.pmc, "ext-pmc");
    const good = await putDirect(pmc, { ...scope, purpose: "sitePlan", fileName: "site plan.png", contentType: "image/png" }, png(400, 300));
    await expect(pmc.pmc.uploadSitePlan({ ...scope, fileName: "site plan.png", uploadKey: good.uploadKey })).resolves.toMatchObject({ widthPx: 400, heightPx: 300, mimeType: "image/png" });
    const tiny = await putDirect(pmc, { ...scope, purpose: "sitePlan", fileName: "tiny.png", contentType: "image/png" }, png(40, 40));
    await expect(pmc.pmc.uploadSitePlan({ ...scope, fileName: "tiny.png", uploadKey: tiny.uploadKey })).rejects.toThrow("PROJECT_OS_PMC_PLAN_DIMENSIONS_INVALID");
    const huge = await putDirect(pmc, { ...scope, purpose: "sitePlan", fileName: "huge.png", contentType: "image/png" }, Buffer.concat([png(400, 300), Buffer.alloc(9 * 1024 * 1024)]));
    await expect(pmc.pmc.uploadSitePlan({ ...scope, fileName: "huge.png", uploadKey: huge.uploadKey })).rejects.toThrow("PROJECT_OS_PMC_PLAN_FILE_INVALID");
  }, 60_000);
});
