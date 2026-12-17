import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { appRouter } from "./routers";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";

// Q-81 (4), batch 5, on a real database: a company's own columns of its UNITS — added and deleted only by whoever may import PMC files (project.pmc.manage),
// read by the next PMC locations import beside the template's columns (each value checked by its type), written on confirm, carried by the units export, and
// read back when that export is edited and imported again (a file that only changes those columns is a change, not «nothing to confirm»). Synthetic data only.
const T = "7c820000-0000-4000-8000-0000000000a1";
const P = "7c820000-0000-4000-8000-0000000000a2";
const T2 = "7c820000-0000-4000-8000-0000000000b1";
const P2 = "7c820000-0000-4000-8000-0000000000b2";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
let connection: fixtureDb.Connection;
let s3: FakeS3;
const users = { pmc: 0, importer: 0, outsider: 0 };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@cuf.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() } } as unknown as TrpcContext);
type Caller = ReturnType<typeof callerFor>;
const scope = { tenantId: T, projectId: P };

async function clear() {
  for (const tenant of [T, T2]) {
    await connection.query("DELETE FROM audit_logs WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE r FROM data_import_row_results r INNER JOIN data_imports i ON i.id = r.importId WHERE i.tenantId = ?", [tenant]);
    await connection.query("DELETE e FROM data_import_errors e INNER JOIN data_imports i ON i.id = e.importId WHERE i.tenantId = ?", [tenant]);
    for (const table of ["data_imports", "custom_field_values", "custom_fields", "import_source_profiles", "pmc_unit_activity_history", "pmc_unit_activity_progress", "pmc_units", "pmc_blocks", "pmc_zones"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [tenant]);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN roles r ON r.id = mr.roleId WHERE r.tenantId = ?", [tenant]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [tenant]);
    for (const table of ["roles", "memberships", "tenant_entitlements", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [tenant]);
    await connection.query("DELETE FROM companies WHERE id = ?", [tenant]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'cuf-%'");
}
async function importLocations(caller: Caller, name: string, bytes: Buffer, format: "csv" | "xlsx") {
  const target = await caller.dataImports.createUpload({ ...scope, moduleCode: "pmc.locations", fileName: name, sourceFormat: format });
  const put = await fetch(target.uploadUrl, { method: "PUT", headers: target.headers, body: bytes });
  if (!put.ok) throw new Error(`PUT failed ${put.status}`);
  const registered = await caller.dataImports.registerUpload({ ...scope, moduleCode: "pmc.locations", fileName: name, sourceFormat: format, uploadKey: target.uploadKey });
  const deadline = Date.now() + 120_000;
  for (;;) {
    const view = await caller.dataImports.progress({ ...scope, importId: registered.id });
    if (view.status !== "analyzing") return { id: registered.id, view };
    if (Date.now() > deadline) throw new Error("analysis did not finish");
    await new Promise(resolve => setTimeout(resolve, 150));
  }
}
const stored = async () => (await connection.query<{ unitNumber: number; label: string; value: string }[]>("SELECT u.unitNumber, f.label, v.value FROM custom_field_values v INNER JOIN custom_fields f ON f.id = v.fieldId INNER JOIN pmc_units u ON u.id = v.entityId WHERE v.tenantId = ? ORDER BY u.unitNumber, f.label", [T]))[0].map(row => [Number(row.unitNumber), row.label, row.value]);

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-81 (4) batch 5: custom columns of the units on a real database", () => {
  beforeAll(async () => {
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('cuf-pmc','Pmc','cuf-pmc@cuf.example.test','user'),('cuf-importer','Importer','cuf-importer@cuf.example.test','user'),('cuf-outsider','Outsider','cuf-outsider@cuf.example.test','user')");
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'cuf-%'");
    const idOf = (openId: string) => rows.find(row => row.openId === openId)!.id;
    users.pmc = idOf("cuf-pmc"); users.importer = idOf("cuf-importer"); users.outsider = idOf("cuf-outsider");
    for (const [tenant, slug] of [[T, "cuf-tenant"], [T2, "cuf-other"]] as const) await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, ?, ?)", [tenant, slug, slug]);
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'CU-A', 'Units project', 'villas', 'SAR', 'active'), (?, ?, 'CU-B', 'Other project', 'villas', 'SAR', 'active')", [P, T, P2, T2]);
    for (const [tenant, tag] of [[T, "a"], [T2, "b"]] as const) {
      await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES (?, ?, 'ALL-IN-ONE', 'active', NOW())", [`cuf-sub-${tag}`, tenant]);
      await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES (?, ?, ?, 'PROJECT', true, NOW())", [`cuf-ent-${tag}`, tenant, `cuf-sub-${tag}`]);
    }
    for (const code of ["project.read", "project.pmc.manage", "project.wbs.manage"]) await connection.query("INSERT INTO permissions (id, code, name, productCode) VALUES (UUID(), ?, ?, 'PROJECT') ON CONFLICT DO NOTHING", [code, code]);
    // pmc: the PMC importer of company A. importer: may import the schedule (wbs.manage) but not PMC files. outsider: the PMC importer of ANOTHER company.
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('cuf-r-pmc', ?, 'CUF_PMC','Pmc','PROJECT'), ('cuf-r-importer', ?, 'CUF_IMPORTER','Importer','PROJECT'), ('cuf-r-outsider', ?, 'CUF_OUT','Outsider','PROJECT')", [T, T, T2]);
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'cuf-r-pmc', id FROM permissions WHERE code IN ('project.read','project.pmc.manage')");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'cuf-r-importer', id FROM permissions WHERE code IN ('project.read','project.wbs.manage')");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'cuf-r-outsider', id FROM permissions WHERE code IN ('project.read','project.pmc.manage')");
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('cuf-m-pmc', ?, ?, 'active'), ('cuf-m-importer', ?, ?, 'active'), ('cuf-m-outsider', ?, ?, 'active')", [T, users.pmc, T, users.importer, T2, users.outsider]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('cuf-mr-pmc','cuf-m-pmc','cuf-r-pmc','company'),('cuf-mr-importer','cuf-m-importer','cuf-r-importer','company'),('cuf-mr-outsider','cuf-m-outsider','cuf-r-outsider','company')");
  }, 60_000);
  afterAll(async () => { await clear(); await connection.end(); await s3.close(); });

  it("NEGATIVE: who may not add a unit column (a schedule-only importer, another company) and the template's own names are refused", async () => {
    const importer = callerFor(users.importer, "cuf-importer");
    await expect(importer.customFields.create({ ...scope, entity: "unit", label: "Plot area", dataType: "number" })).rejects.toThrow("PROJECT_OS_PERMISSION_DENIED");
    await expect(callerFor(users.outsider, "cuf-outsider").customFields.create({ ...scope, entity: "unit", label: "Plot area", dataType: "number" })).rejects.toThrow();
    const pmc = callerFor(users.pmc, "cuf-pmc");
    for (const reserved of ["Villa", "رقم الفيلا", "phase", "Block Code"]) await expect(pmc.customFields.create({ ...scope, entity: "unit", label: reserved, dataType: "text" })).rejects.toThrow("PROJECT_OS_CUSTOM_FIELD_RESERVED");
    expect(await pmc.customFields.list({ ...scope, entity: "unit" })).toEqual([]);
  });

  it("the locations import reads the unit columns (typed), the export carries them, and the edited export comes back as a change; deleting one deletes its values", async () => {
    const pmc = callerFor(users.pmc, "cuf-pmc");
    const area = await pmc.customFields.create({ ...scope, entity: "unit", label: "Plot area", dataType: "number" });
    const handover = await pmc.customFields.create({ ...scope, entity: "unit", label: "Handover date", dataType: "date" });
    expect(await pmc.customFields.list({ ...scope, entity: "activity" })).toEqual([]); // a unit column is not an activity column

    // NEGATIVE: a value that does not fit its type is an error on its cell, and nothing is importable (before batch 5 the column itself was refused)
    const bad = await importLocations(pmc, "units-bad.csv", Buffer.from("Zone Code,Zone Name,Block Code,Block Name,Unit Number,Model Code,Plot area,Handover date\nZ1,Zone 1,B1,Block 1,81001,A,big,2027-01-15\n", "utf8"), "csv");
    expect(bad.view.analysis?.errors).toEqual([expect.objectContaining({ rowNumber: 2, code: "IMPORT_INVALID_NUMBER", field: "Plot area" })]);
    // the review grid shows the unit columns as columns, after the template's, and the problem on its own cell
    const badGrid = await pmc.dataImports.grid({ ...scope, importId: bad.id });
    expect(badGrid.blocked).toBe(false); // a value's problem is a row's problem, not a column problem: the columns stay as read
    expect(badGrid.fields.slice(-2).map(field => [field.key, field.header])).toEqual([[`custom:${area.id}`, "Plot area"], [`custom:${handover.id}`, "Handover date"]]);
    expect(badGrid.rows[0]!.cells[`custom:${area.id}`]).toMatchObject({ value: "big", errors: [expect.objectContaining({ code: "IMPORT_INVALID_NUMBER" })] });

    const good = await importLocations(pmc, "units-good.csv", Buffer.from("Zone Code,Zone Name,Block Code,Block Name,Unit Number,Model Code,Plot area,Handover date\nZ1,Zone 1,B1,Block 1,81001,A,450,2027-01-15\nZ1,,B1,,81002,A,,2027-02-01\n", "utf8"), "csv");
    expect(good.view.analysis?.errors).toEqual([]);
    const goodGrid = await pmc.dataImports.grid({ ...scope, importId: good.id });
    expect(goodGrid.rows.map(row => [row.cells.unitNumber?.value, row.cells[`custom:${area.id}`]?.value, row.cells[`custom:${handover.id}`]?.value])).toEqual([["81001", "450", "2027-01-15"], ["81002", "", "2027-02-01"]]);
    await pmc.dataImports.confirm({ ...scope, importId: good.id });
    expect(await stored()).toEqual([[81001, "Handover date", "2027-01-15"], [81001, "Plot area", "450"], [81002, "Handover date", "2027-02-01"]]);

    // the units export: the template's columns, then the unit columns with their values
    const exported = await pmc.pmc.exportUnits({ ...scope, locale: "en" });
    const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(Buffer.from(exported.base64, "base64") as unknown as ArrayBuffer);
    const sheet = workbook.worksheets[0]!;
    const header = (sheet.getRow(1).values as unknown[]).slice(1).map(String);
    expect(header.slice(-2)).toEqual(["Plot area", "Handover date"]);
    const areaColumn = header.indexOf("Plot area") + 1;
    expect(sheet.getRow(2).getCell(areaColumn).value).toBe(450);
    // NEGATIVE: a schedule-only importer cannot export the units (the PMC importer's permission)
    await expect(callerFor(users.importer, "cuf-importer").pmc.exportUnits({ ...scope, locale: "en" })).rejects.toThrow();

    // the export, edited in one unit column only, goes back through the locations import: one change, written on confirm
    sheet.getRow(2).getCell(areaColumn).value = 475;
    const edited = await importLocations(pmc, "units-edited.xlsx", Buffer.from(await workbook.xlsx.writeBuffer()), "xlsx");
    expect(edited.view.analysis?.errors).toEqual([]);
    expect(edited.view.external).toMatchObject({ canConfirm: true });
    await pmc.dataImports.confirm({ ...scope, importId: edited.id });
    expect((await stored()).find(row => row[0] === 81001 && row[1] === "Plot area")).toEqual([81001, "Plot area", "475"]);

    // NEGATIVE: the schedule-only importer cannot delete a unit column; another company does not find it; the PMC importer deletes it with its values
    await expect(callerFor(users.importer, "cuf-importer").customFields.delete({ ...scope, fieldId: area.id })).rejects.toThrow("PROJECT_OS_PERMISSION_DENIED");
    await expect(callerFor(users.outsider, "cuf-outsider").customFields.delete({ tenantId: T2, projectId: P2, fieldId: area.id })).rejects.toThrow("PROJECT_OS_CUSTOM_FIELD_NOT_FOUND");
    await expect(pmc.customFields.delete({ ...scope, fieldId: area.id })).resolves.toEqual({ id: area.id, valuesDeleted: 1 });
    expect(await stored()).toEqual([[81001, "Handover date", "2027-01-15"], [81002, "Handover date", "2027-02-01"]]);
    const [audit] = await connection.query<{ action: string }[]>("SELECT action FROM audit_logs WHERE tenantId = ? AND action LIKE 'custom_field_%' ORDER BY createdAt", [T]);
    expect(audit.map(row => row.action)).toEqual(["custom_field_created", "custom_field_created", "custom_field_deleted"]);
    expect(handover.id).toBeTruthy();
  });
});
