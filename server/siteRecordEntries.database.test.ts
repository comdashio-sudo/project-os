import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// Q-82 (owner, I3 03-12 (3)): the site record (field_reports) in the entries table, on a real database, through the real router, as the restricted application role.
// Positive: a field of a record is «edited» by a correction beside it (field, before, after) with its audit row; the record keeps what was entered, the table shows
// the corrected value; a second edit starts from the corrected value. Negative, each refused with nothing written: the same value, a value out of range, a field the
// table does not edit, another person's record, an own record entered more than 24 hours ago, a reader, another company or project. Synthetic data only.
const T = "82500000-0000-4000-8000-0000000082a1";
const T_OTHER = "82500000-0000-4000-8000-0000000082b1";
const P = "82500000-0000-4000-8000-0000000082a2";
const P_OTHER = "82500000-0000-4000-8000-0000000082b2";
const R_MANAGER = "82500000-0000-4000-8000-000000000001";
const R_DRAFT = "82500000-0000-4000-8000-000000000002";
const R_CLERK = "82500000-0000-4000-8000-000000000003";
const R_CLERK_OLD = "82500000-0000-4000-8000-000000000004";
const R_OTHER_COMPANY = "82500000-0000-4000-8000-000000000005";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };

let connection: fixtureDb.Connection;
const users = { manager: 0, reader: 0, clerk: 0 };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@pmc.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"] } as TrpcContext);
const scope = { tenantId: T, projectId: P };

async function count(table: string) {
  const [rows] = await connection.query<{ n: number }[]>(`SELECT COUNT(*) AS n FROM ${table} WHERE tenantId = ?`, [T]);
  return Number(rows[0].n);
}

async function clear() {
  const t = [T, T_OTHER];
  await connection.query("DELETE FROM audit_logs WHERE tenantId IN (?, ?)", t);
  for (const table of ["field_report_corrections", "field_reports"]) await connection.query(`DELETE FROM ${table} WHERE tenantId IN (?, ?)`, t);
  await connection.query("DELETE mr FROM membership_roles mr INNER JOIN roles r ON r.id = mr.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM roles WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM memberships WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM tenant_entitlements WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM subscriptions WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM projects WHERE id IN (?, ?)", [P, P_OTHER]);
  await connection.query("DELETE FROM companies WHERE id IN (?, ?)", t);
  await connection.query("DELETE FROM users WHERE openId IN ('q82f-manager','q82f-reader','q82f-clerk')");
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-82: the site record in the entries table — corrections beside what was entered, on a real database", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('q82f-manager','Records Manager','q82f-manager@pmc.example.test','user'),('q82f-reader','Records Reader','q82f-reader@pmc.example.test','user'),('q82f-clerk','Records Clerk','q82f-clerk@pmc.example.test','user')");
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'q82f-%'");
    for (const key of ["manager", "reader", "clerk"] as const) users[key] = rows.find(r => r.openId === `q82f-${key}`)!.id;
    await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, 'Q82 Site Records Tenant', 'q82f-a'), (?, 'Q82 Site Records Other', 'q82f-b')", [T, T_OTHER]);
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'Q82F-A', 'Site records project', 'villas', 'SAR', 'active'), (?, ?, 'Q82F-B', 'Other project', 'villas', 'SAR', 'active')", [P, T, P_OTHER, T_OTHER]);
    await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES ('q82f-sub-a', ?, 'ALL-IN-ONE', 'active', NOW()), ('q82f-sub-b', ?, 'ALL-IN-ONE', 'active', NOW())", [T, T_OTHER]);
    await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES ('q82f-ent-a', ?, 'q82f-sub-a', 'PROJECT', true, NOW()), ('q82f-ent-b', ?, 'q82f-sub-b', 'PROJECT', true, NOW())", [T, T_OTHER]);
    for (const [pid, code] of [["q82f-perm-read", "project.read"], ["q82f-perm-field", "project.field.manage"], ["q82f-perm-pm", "project.manage"]]) await connection.query("INSERT IGNORE INTO permissions (id, code, name, productCode) VALUES (?, ?, ?, 'PROJECT')", [pid, code, code]);
    const [permissions] = await connection.query<{ id: string; code: string }[]>("SELECT id, code FROM permissions WHERE code IN ('project.read','project.field.manage','project.manage')");
    const perm = (code: string) => permissions.find(p => p.code === code)!.id;
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('q82f-role-manager', ?, 'Q82F_MANAGER','Manager','PROJECT'), ('q82f-role-reader', ?, 'Q82F_READER','Reader','PROJECT'), ('q82f-role-clerk', ?, 'Q82F_CLERK','Clerk','PROJECT')", [T, T, T]);
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) VALUES ('q82f-role-manager', ?),('q82f-role-manager', ?),('q82f-role-manager', ?),('q82f-role-reader', ?),('q82f-role-clerk', ?),('q82f-role-clerk', ?)",
      [perm("project.read"), perm("project.field.manage"), perm("project.manage"), perm("project.read"), perm("project.read"), perm("project.field.manage")]);
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('q82f-m-manager', ?, ?, 'active'),('q82f-m-reader', ?, ?, 'active'),('q82f-m-clerk', ?, ?, 'active')", [T, users.manager, T, users.reader, T, users.clerk]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('q82f-mr-manager','q82f-m-manager','q82f-role-manager','company'),('q82f-mr-reader','q82f-m-reader','q82f-role-reader','company'),('q82f-mr-clerk','q82f-m-clerk','q82f-role-clerk','company')");
    // made-up site records: the manager's approved one, the manager's draft, the clerk's entered now and two days ago, and one in another company's project
    const record = "INSERT INTO field_reports (id, tenantId, projectId, reportNumber, reportType, reportedAt, shift, workforceCount, weather, summary, status, createdByUserId, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
    const at = (day: string, hour = "09") => new Date(`${day}T${hour}:00:00+03:00`);
    await connection.query(record, [R_MANAGER, T, P, "FR-1", "daily", at("2026-11-30"), "day", 12, "Clear", "Blockwork on block B1", "approved", users.manager, new Date()]);
    await connection.query(record, [R_DRAFT, T, P, "FR-2", "inspection", at("2026-12-01", "08"), "day", 3, null, "Draft site record", "draft", users.manager, new Date()]);
    await connection.query(record, [R_CLERK, T, P, "FR-3", "progress", at("2026-12-01", "10"), "night", 8, "Windy", "Clerk's site record", "submitted", users.clerk, new Date()]);
    await connection.query(record, [R_CLERK_OLD, T, P, "FR-4", "daily", at("2026-11-28"), "day", 7, null, "Clerk's older record", "submitted", users.clerk, new Date(Date.now() - 48 * 3_600_000)]);
    await connection.query(record, [R_OTHER_COMPANY, T_OTHER, P_OTHER, "FR-1", "daily", at("2026-11-30"), "day", 30, null, "Another company's record", "submitted", users.manager, new Date()]);
  }, 60_000);

  afterAll(async () => { await clear(); await connection.end(); });

  const manager = () => callerFor(users.manager, "q82f-manager");
  const clerk = () => callerFor(users.clerk, "q82f-clerk");
  const reader = () => callerFor(users.reader, "q82f-reader");
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const audits = async (action: string) => (await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM audit_logs WHERE tenantId = ? AND action = ?", [T, action]))[0][0].n;
  const writes = async () => (await count("field_report_corrections")) + (await audits("field_report.field_corrected"));
  const entered = async (id: string) => (await connection.query<{ workforceCount: number; summary: string; shift: string }[]>("SELECT workforceCount, summary, shift FROM field_reports WHERE id = ?", [id]))[0][0];

  it("POSITIVE: the table lists the records with their fields; «edit» adds a correction (field, before, after) with its audit row, the record keeps what was entered, and the table shows the corrected value", async () => {
    const list = await manager().pmc.siteRecordEntries(scope);
    expect(list.manager).toBe(true);
    expect(list.records.map(record => record.id)).toEqual([R_CLERK, R_DRAFT, R_MANAGER, R_CLERK_OLD]); // newest first; nothing of another company
    const first = list.records.find(record => record.id === R_MANAGER)!;
    expect(first).toMatchObject({ status: "approved", reportNumber: "FR-1", createdByName: "Records Manager", canCorrect: true, corrections: 0, corrected: {} });
    expect(first.figures).toEqual({ workforceCount: "12", shift: "day", weather: "Clear", summary: "Blockwork on block B1" });
    expect(list.records.find(record => record.id === R_DRAFT)!.figures.weather).toBe("—");
    // the date filter is a site day (Riyadh)
    expect((await manager().pmc.siteRecordEntries({ ...scope, from: "2026-12-01", to: "2026-12-01" })).records.map(record => record.id)).toEqual([R_CLERK, R_DRAFT]);
    expect((await manager().pmc.siteRecordEntries({ ...scope, status: "submitted" })).records.map(record => record.id)).toEqual([R_CLERK, R_CLERK_OLD]);
    expect(await manager().pmc.correctSiteRecordField({ ...scope, reportId: R_MANAGER, field: "workforceCount", value: "14" })).toMatchObject({ reportId: R_MANAGER, from: "12", to: "14" });
    expect(await entered(R_MANAGER)).toEqual({ workforceCount: 12, summary: "Blockwork on block B1", shift: "day" }); // never overwritten
    const [[correction]] = await connection.query<{ field: string; fromValue: string; toValue: string; createdByUserId: number }[]>("SELECT field, fromValue, toValue, createdByUserId FROM field_report_corrections WHERE reportId = ?", [R_MANAGER]);
    expect(correction).toEqual({ field: "workforceCount", fromValue: "12", toValue: "14", createdByUserId: users.manager });
    expect(await audits("field_report.field_corrected")).toBe(1);
    expect(await manager().pmc.correctSiteRecordField({ ...scope, reportId: R_MANAGER, field: "workforceCount", value: "15" })).toMatchObject({ from: "14", to: "15" }); // from the corrected value
    await manager().pmc.correctSiteRecordField({ ...scope, reportId: R_MANAGER, field: "shift", value: "night" });
    await manager().pmc.correctSiteRecordField({ ...scope, reportId: R_DRAFT, field: "weather", value: "Dusty" }); // a draft has no other edit screen: corrected here too
    const after = (await manager().pmc.siteRecordEntries(scope)).records;
    expect(after.find(record => record.id === R_MANAGER)).toMatchObject({ corrected: { workforceCount: "15", shift: "night" }, corrections: 3, figures: { workforceCount: "12", shift: "day" } });
    expect(after.find(record => record.id === R_DRAFT)!.corrected).toEqual({ weather: "Dusty" });
  });

  it("NEGATIVE: the same value, a value out of range, a field the table does not edit — each refused, nothing written", async () => {
    const before = await writes();
    expect(await code(manager().pmc.correctSiteRecordField({ ...scope, reportId: R_MANAGER, field: "workforceCount", value: "15" }))).toBe("PROJECT_OS_REPORT_ENTRY_SAME_VALUE");
    for (const [field, value] of [["workforceCount", "100001"], ["workforceCount", "2.5"], ["workforceCount", "-1"], ["shift", "evening"], ["summary", "abc"], ["weather", "x".repeat(161)]] as const)
      expect(await code(manager().pmc.correctSiteRecordField({ ...scope, reportId: R_MANAGER, field, value }))).toBe("PROJECT_OS_REPORT_ENTRY_VALUE_INVALID");
    expect(await code(manager().pmc.correctSiteRecordField({ ...scope, reportId: R_MANAGER, field: "status" as never, value: "draft" }))).not.toBe("no error");
    expect(await writes()).toBe(before);
    // the database refuses a field outside the closed list even if the server were bypassed
    expect(await code(connection.query("INSERT INTO field_report_corrections (id, tenantId, projectId, reportId, field, fromValue, toValue, createdByUserId) VALUES ('82500000-0000-4000-8000-0000000000f1', ?, ?, ?, 'status', 'draft', 'approved', ?)", [T, P, R_MANAGER, users.manager]))).not.toBe("no error");
  });

  it("PERMISSIONS: the clerk corrects only their own record entered within 24 hours; a reader corrects nothing — refused by the server, nothing written", async () => {
    const list = await clerk().pmc.siteRecordEntries(scope);
    expect(list.manager).toBe(false);
    expect(Object.fromEntries(list.records.map(record => [record.id, record.canCorrect]))).toEqual({ [R_CLERK]: true, [R_DRAFT]: false, [R_MANAGER]: false, [R_CLERK_OLD]: false });
    const before = await writes();
    expect(await code(clerk().pmc.correctSiteRecordField({ ...scope, reportId: R_MANAGER, field: "workforceCount", value: "20" }))).toBe("PROJECT_OS_ENTRY_NOT_YOURS");
    expect(await code(clerk().pmc.correctSiteRecordField({ ...scope, reportId: R_CLERK_OLD, field: "workforceCount", value: "20" }))).toBe("PROJECT_OS_ENTRY_NOT_YOURS");
    expect(await code(reader().pmc.correctSiteRecordField({ ...scope, reportId: R_CLERK, field: "workforceCount", value: "20" }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect((await reader().pmc.siteRecordEntries(scope)).records.every(record => !record.canCorrect)).toBe(true);
    expect(await writes()).toBe(before);
    expect(await clerk().pmc.correctSiteRecordField({ ...scope, reportId: R_CLERK, field: "summary", value: "Clerk's site record, corrected" })).toMatchObject({ from: "Clerk's site record", to: "Clerk's site record, corrected" });
    expect(await writes()).toBe(before + 2);
  });

  it("ISOLATION: another company's record is not found from this scope, a correction cannot point at it, and this company's records are not seen from the other one", async () => {
    const before = await writes();
    expect(await code(manager().pmc.correctSiteRecordField({ ...scope, reportId: R_OTHER_COMPANY, field: "workforceCount", value: "31" }))).toBe("PROJECT_OS_FIELD_REPORT_NOT_FOUND");
    expect(await code(manager().pmc.siteRecordEntries({ tenantId: T_OTHER, projectId: P_OTHER }))).toBe("PROJECT_OS_TENANT_ACCESS_DENIED");
    expect(await code(manager().pmc.correctSiteRecordField({ tenantId: T, projectId: P_OTHER, reportId: R_OTHER_COMPANY, field: "workforceCount", value: "31" }))).not.toBe("no error");
    expect(await writes()).toBe(before);
    // the composite key ties a correction to a record of the same company and project
    expect(await code(connection.query("INSERT INTO field_report_corrections (id, tenantId, projectId, reportId, field, fromValue, toValue, createdByUserId) VALUES ('82500000-0000-4000-8000-0000000000f2', ?, ?, ?, 'workforceCount', '30', '31', ?)", [T, P, R_OTHER_COMPANY, users.manager]))).not.toBe("no error");
    const [[other]] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM field_report_corrections WHERE tenantId = ?", [T_OTHER]);
    expect(other.n).toBe(0);
  });
});
