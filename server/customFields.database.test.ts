import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import ExcelJS from "exceljs";
import { appRouter } from "./routers";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";
import { seedOutsiderTenant } from "./testing/p6Isolation";

// Q-81 (4) on a real database: a custom column of the activities — added and deleted by who may import the schedule, read by the next schedule import beside the
// template's columns (each value checked by its type), shown in the grid and in the activities export, isolated between companies, every change audited.
// Synthetic fixtures only.
const T = "7c810000-0000-4000-8000-0000000000a1";
const T2 = "7c810000-0000-4000-8000-0000000000b1";
const P = "7c810000-0000-4000-8000-0000000000a2";
const P2 = "7c810000-0000-4000-8000-0000000000b2";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
let connection: fixtureDb.Connection;
let s3: FakeS3;
const users = { importer: 0, reader: 0, outsider: 0 };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@jobs.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"] });
const scope = { tenantId: T, projectId: P };


async function clear() {
  for (const tenant of [T, T2]) {
    await connection.query("DELETE FROM audit_logs WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE r FROM data_import_row_results r INNER JOIN data_imports i ON i.id = r.importId WHERE i.tenantId = ?", [tenant]);
    await connection.query("DELETE e FROM data_import_errors e INNER JOIN data_imports i ON i.id = e.importId WHERE i.tenantId = ?", [tenant]);
    await connection.query("DELETE FROM data_imports WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE v FROM custom_field_values v WHERE v.tenantId = ?", [tenant]);
    await connection.query("DELETE FROM custom_fields WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM activities WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM wbs_items WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN roles r ON r.id = mr.roleId WHERE r.tenantId = ?", [tenant]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [tenant]);
    await connection.query("DELETE FROM roles WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM memberships WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM tenant_entitlements WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM subscriptions WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM projects WHERE tenantId = ?", [tenant]);
    await connection.query("DELETE FROM companies WHERE id = ?", [tenant]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'cfx-%'");
}

type Caller = ReturnType<typeof callerFor>;
/** What the browser does: ask for the URL, PUT the bytes to it (a real HTTP PUT), register the upload, and wait for the analysis job. */
async function uploadSchedule(caller: Caller, bytes: Buffer, name: string) {
  const target = await caller.dataImports.createUpload({ ...scope, moduleCode: "schedule", fileName: name, sourceFormat: "xlsx" });
  const put = await fetch(target.uploadUrl, { method: "PUT", headers: target.headers, body: bytes });
  if (!put.ok) throw new Error(`PUT failed ${put.status}`);
  const registered = await caller.dataImports.registerUpload({ ...scope, moduleCode: "schedule", fileName: name, sourceFormat: "xlsx", uploadKey: target.uploadKey, duplicateMode: "upsert" });
  const deadline = Date.now() + 60_000;
  for (;;) {
    const view = await caller.dataImports.progress({ ...scope, importId: registered.id });
    if (view.status !== "analyzing") return { id: registered.id, status: view.status };
    if (Date.now() > deadline) throw new Error("analysis did not finish");
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-81 (4): custom columns of the activities on a real database", () => {
  beforeAll(async () => {
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('cfx-importer','Importer','cfx-importer@cycle.example.test','user'),('cfx-reader','Reader','cfx-reader@cycle.example.test','user')");
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'cfx-%'");
    const idOf = (openId: string) => rows.find(row => row.openId === openId)!.id;
    users.importer = idOf("cfx-importer"); users.reader = idOf("cfx-reader");
    // 7.4 (D-25): the other company, really another company with its own project, and a user there who holds every WBS permission THERE
    users.outsider = await seedOutsiderTenant(connection, { tenantId: T2, projectId: P2, prefix: "cfx" });
    await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, 'cfx-tenant', 'cfx-tenant')", [T]);
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'CF-A', 'Custom columns project', 'villas', 'SAR', 'active')", [P, T]);
    await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES ('cfx-sub', ?, 'ALL-IN-ONE', 'active', NOW())", [T]);
    await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES ('cfx-ent', ?, 'cfx-sub', 'PROJECT', true, NOW())", [T]);
    for (const code of ["project.read", "project.wbs.manage"]) await connection.query("INSERT IGNORE INTO permissions (id, code, name, productCode) VALUES (UUID(), ?, ?, 'PROJECT')", [code, code]);
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('cfx-r-importer', ?, 'CFX_IMPORTER','Importer','PROJECT'), ('cfx-r-reader', ?, 'CFX_READER','Reader','PROJECT')", [T, T]);
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'cfx-r-importer', id FROM permissions WHERE code IN ('project.read','project.wbs.manage')");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'cfx-r-reader', id FROM permissions WHERE code = 'project.read'");
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('cfx-m-importer', ?, ?, 'active'), ('cfx-m-reader', ?, ?, 'active')", [T, users.importer, T, users.reader]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('cfx-mr-importer','cfx-m-importer','cfx-r-importer','company'),('cfx-mr-reader','cfx-m-reader','cfx-r-reader','company')");
  }, 60_000);
  afterAll(async () => { await clear(); await connection.end(); await s3.close(); });

const HEAD = ["Record Type", "WBS Code", "WBS Name", "Activity Code", "Activity Name", "Planned Start", "Planned Finish", "Planned Value", "Status"];
async function scheduleFile(extra: string[], activities: Array<{ code: string; extra: unknown[] }>) {
  const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("Schedule");
  sheet.addRow([...HEAD, ...extra]);
  sheet.addRow(["WBS", "1.0", "Civil works (synthetic)", "", "", "", "", 1000, "Not Started", ...extra.map(() => "")]);
  for (const activity of activities) sheet.addRow(["Activity", "1.0", "", activity.code, `Activity ${activity.code}`, "2026-09-01", "2026-09-05", 100, "In Progress", ...activity.extra]);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
async function exportedActivities(caller: Caller) {
  const file = await caller.dataImports.export({ ...scope, moduleCode: "activities", format: "xlsx", locale: "en" });
  const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(Buffer.from(file.base64, "base64") as unknown as ArrayBuffer);
  const sheet = workbook.worksheets[0]!; const header = (sheet.getRow(1).values as unknown[]).slice(1).map(String);
  const rows: Array<Record<string, unknown>> = []; sheet.eachRow((row, number) => { if (number > 1) rows.push(Object.fromEntries((row.values as unknown[]).slice(1).map((value, index) => [header[index], value]))); });
  return { header, rows };
}
const auditActions = async (action: string) => (await connection.query<{ entityId: string; metadata: string }[]>("SELECT entityId, metadata FROM audit_logs WHERE tenantId = ? AND action = ? ORDER BY createdAt", [T, action]))[0];

  it("NEGATIVE: a reader, another company, a name the template already uses and the same name twice are refused — and nothing is added", async () => {
    const importer = callerFor(users.importer, "cfx-importer");
    const reader = callerFor(users.reader, "cfx-reader");
    const outsider = callerFor(users.outsider, "cfx-outsider");
    await expect(reader.customFields.create({ ...scope, entity: "activity", label: "Supplier", dataType: "text" })).rejects.toThrow("PROJECT_OS_PERMISSION_DENIED");
    await expect(outsider.customFields.create({ ...scope, entity: "activity", label: "Supplier", dataType: "text" })).rejects.toThrow();
    await expect(outsider.customFields.list({ ...scope, entity: "activity" })).rejects.toThrow();
    await expect(importer.customFields.create({ ...scope, entity: "activity", label: "activity code", dataType: "text" })).rejects.toThrow("PROJECT_OS_CUSTOM_FIELD_RESERVED");
    await expect(importer.customFields.create({ ...scope, entity: "activity", label: "اسم النشاط", dataType: "text" })).rejects.toThrow("PROJECT_OS_CUSTOM_FIELD_RESERVED");
    expect(await reader.customFields.list({ ...scope, entity: "activity" })).toEqual([]); // a reader reads them (none yet)
  });

  it("added columns are read by the next schedule import (each value checked by its type), shown in the grid, written on confirm and exported; deleting one deletes its values, audited", async () => {
    const importer = callerFor(users.importer, "cfx-importer");
    const supplier = await importer.customFields.create({ ...scope, entity: "activity", label: "Supplier", dataType: "text" });
    const crew = await importer.customFields.create({ ...scope, entity: "activity", label: "Crew size", dataType: "number" });
    const handover = await importer.customFields.create({ ...scope, entity: "activity", label: "Handover", dataType: "date" });
    await expect(importer.customFields.create({ ...scope, entity: "activity", label: " supplier ", dataType: "text" })).rejects.toThrow("PROJECT_OS_CUSTOM_FIELD_DUPLICATE");
    expect((await auditActions("custom_field_created")).map(row => row.entityId)).toEqual([supplier.id, crew.id, handover.id]);

    // NEGATIVE: a value that does not fit its column's type is an error on that cell, and the file is not importable
    const bad = await uploadSchedule(importer, await scheduleFile(["Supplier", "Crew size", "Handover"], [{ code: "CF-1", extra: ["Acme (synthetic)", "many", "2026-12-20"] }]), "schedule-bad.xlsx");
    expect(bad.status).toBe("uploaded");
    const badView = await importer.dataImports.progress({ ...scope, importId: bad.id });
    expect(badView.analysis?.errors).toEqual([{ rowNumber: 3, code: "IMPORT_INVALID_NUMBER", field: "Crew size" }]);

    // the columns are read, not refused (before Q-81 (4) each was IMPORT_UNSUPPORTED_COLUMN), and shown in the grid after the template's own
    const good = await uploadSchedule(importer, await scheduleFile(["Supplier", "Crew size", "Handover"], [{ code: "CF-1", extra: ["Acme (synthetic)", 12, "2026-12-20"] }, { code: "CF-2", extra: ["", 4, ""] }]), "schedule-good.xlsx");
    expect(good.status).toBe("validated");
    const grid = await importer.dataImports.grid({ ...scope, importId: good.id });
    expect(grid.fields.slice(-3).map(field => field.header)).toEqual(["Supplier", "Crew size", "Handover"]);
    const diff = await importer.dataImports.diff({ ...scope, importId: good.id });
    await importer.dataImports.confirm({ ...scope, importId: good.id, approvedDiffHash: diff.supported ? diff.diffHash : undefined });
    const [stored] = await connection.query<{ fieldId: string; code: string; value: string }[]>("SELECT v.fieldId, a.code, v.value FROM custom_field_values v INNER JOIN activities a ON a.id = v.entityId WHERE v.tenantId = ? ORDER BY a.code, v.fieldId", [T]);
    expect(stored.map(row => [row.code, row.fieldId, row.value]).sort()).toEqual([["CF-1", supplier.id, "Acme (synthetic)"], ["CF-1", crew.id, "12"], ["CF-1", handover.id, "2026-12-20"], ["CF-2", crew.id, "4"]].sort());

    // the activities export carries them, by name, after the module's own columns
    const exported = await exportedActivities(importer);
    expect(exported.header.slice(-3)).toEqual(["Supplier", "Crew size", "Handover"]);
    const first = exported.rows.find(row => Object.values(row).includes("CF-1"))!;
    expect([first.Supplier, first["Crew size"], first.Handover]).toEqual(["Acme (synthetic)", 12, "2026-12-20"]);
    expect(await importer.customFields.list({ ...scope, entity: "activity" })).toEqual([{ id: supplier.id, label: "Supplier", dataType: "text", values: 1 }, { id: crew.id, label: "Crew size", dataType: "number", values: 2 }, { id: handover.id, label: "Handover", dataType: "date", values: 1 }]);

    // NEGATIVE: another company cannot delete it (not found), nor a reader; then the importer deletes it with its values, and the audit row keeps the count
    await expect(callerFor(users.outsider, "cfx-outsider").customFields.delete({ tenantId: T2, projectId: P2, fieldId: crew.id })).rejects.toThrow("PROJECT_OS_CUSTOM_FIELD_NOT_FOUND");
    await expect(callerFor(users.reader, "cfx-reader").customFields.delete({ ...scope, fieldId: crew.id })).rejects.toThrow("PROJECT_OS_PERMISSION_DENIED");
    await expect(importer.customFields.delete({ ...scope, fieldId: crew.id })).resolves.toEqual({ id: crew.id, valuesDeleted: 2 });
    await expect(importer.customFields.delete({ ...scope, fieldId: crew.id })).rejects.toThrow("PROJECT_OS_CUSTOM_FIELD_NOT_FOUND");
    expect(JSON.parse((await auditActions("custom_field_deleted"))[0]!.metadata)).toMatchObject({ label: "Crew size", valuesDeleted: 2 });
    expect((await exportedActivities(importer)).header).not.toContain("Crew size");
  });
});
