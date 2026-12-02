import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// Q-82 batch 2 (owner 02-12): the daily reports in the entries table, on a real database, through the real router, as the restricted application role.
// Positive: a figure of a sent report is «edited» by a correction record «<field>: <before> → <after>» with its audit row; the sent figure stays, the table shows
// the corrected one; a second edit starts from the corrected value. Negative, each refused with nothing written: a draft, the same value, a value out of range,
// another person's report, an own report sent more than 24 hours ago, a reader, another company or project. Synthetic data only.
const T = "82200000-0000-4000-8000-0000000082a1";
const T_OTHER = "82200000-0000-4000-8000-0000000082b1";
const P = "82200000-0000-4000-8000-0000000082a2";
const P_OTHER = "82200000-0000-4000-8000-0000000082b2";
const R_SENT = "82200000-0000-4000-8000-000000000001";
const R_DRAFT = "82200000-0000-4000-8000-000000000002";
const R_CLERK = "82200000-0000-4000-8000-000000000003";
const R_CLERK_OLD = "82200000-0000-4000-8000-000000000004";
const R_OTHER_COMPANY_REPORT = "82200000-0000-4000-8000-000000000005";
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
  for (const table of ["site_daily_report_corrections", "site_daily_reports"]) await connection.query(`DELETE FROM ${table} WHERE tenantId IN (?, ?)`, t);
  await connection.query("DELETE mr FROM membership_roles mr INNER JOIN roles r ON r.id = mr.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM roles WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM memberships WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM tenant_entitlements WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM subscriptions WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM projects WHERE id IN (?, ?)", [P, P_OTHER]);
  await connection.query("DELETE FROM companies WHERE id IN (?, ?)", t);
  await connection.query("DELETE FROM users WHERE openId IN ('q82r-manager','q82r-reader','q82r-clerk')");
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-82 batch 2: daily reports in the entries table — corrections beside the sent figures, on a real database", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('q82r-manager','Reports Manager','q82r-manager@pmc.example.test','user'),('q82r-reader','Reports Reader','q82r-reader@pmc.example.test','user'),('q82r-clerk','Reports Clerk','q82r-clerk@pmc.example.test','user')");
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'q82r-%'");
    for (const key of ["manager", "reader", "clerk"] as const) users[key] = rows.find(r => r.openId === `q82r-${key}`)!.id;
    await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, 'Q82 Reports Tenant', 'q82r-a'), (?, 'Q82 Reports Other', 'q82r-b')", [T, T_OTHER]);
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'Q82R-A', 'Reports project', 'villas', 'SAR', 'active'), (?, ?, 'Q82R-B', 'Other project', 'villas', 'SAR', 'active')", [P, T, P_OTHER, T_OTHER]);
    await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES ('q82r-sub-a', ?, 'ALL-IN-ONE', 'active', NOW()), ('q82r-sub-b', ?, 'ALL-IN-ONE', 'active', NOW())", [T, T_OTHER]);
    await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES ('q82r-ent-a', ?, 'q82r-sub-a', 'PROJECT', true, NOW()), ('q82r-ent-b', ?, 'q82r-sub-b', 'PROJECT', true, NOW())", [T, T_OTHER]);
    for (const [pid, code] of [["q82r-perm-read", "project.read"], ["q82r-perm-field", "project.field.manage"], ["q82r-perm-pm", "project.manage"]]) await connection.query("INSERT IGNORE INTO permissions (id, code, name, productCode) VALUES (?, ?, ?, 'PROJECT')", [pid, code, code]);
    const [permissions] = await connection.query<{ id: string; code: string }[]>("SELECT id, code FROM permissions WHERE code IN ('project.read','project.field.manage','project.manage')");
    const perm = (code: string) => permissions.find(p => p.code === code)!.id;
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('q82r-role-manager', ?, 'Q82R_MANAGER','Manager','PROJECT'), ('q82r-role-reader', ?, 'Q82R_READER','Reader','PROJECT'), ('q82r-role-clerk', ?, 'Q82R_CLERK','Clerk','PROJECT')", [T, T, T]);
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) VALUES ('q82r-role-manager', ?),('q82r-role-manager', ?),('q82r-role-manager', ?),('q82r-role-reader', ?),('q82r-role-clerk', ?),('q82r-role-clerk', ?)",
      [perm("project.read"), perm("project.field.manage"), perm("project.manage"), perm("project.read"), perm("project.read"), perm("project.field.manage")]);
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('q82r-m-manager', ?, ?, 'active'),('q82r-m-reader', ?, ?, 'active'),('q82r-m-clerk', ?, ?, 'active')", [T, users.manager, T, users.reader, T, users.clerk]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('q82r-mr-manager','q82r-m-manager','q82r-role-manager','company'),('q82r-mr-reader','q82r-m-reader','q82r-role-reader','company'),('q82r-mr-clerk','q82r-m-clerk','q82r-role-clerk','company')");
    // made-up reports: the manager's sent one, the manager's draft, the clerk's sent today and two days ago, and one in another company's project
    const report = "INSERT INTO site_daily_reports (id, tenantId, projectId, reportDate, status, preparedByUserId, submittedAt, mainLabourCount, subLabourCount, workHours, remainingDays, dayProgressPercent, summary) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
    await connection.query(report, [R_SENT, T, P, "2026-11-30", "approved", users.manager, new Date(), 12, 4, 9, 120, 1.5, "Blockwork on block B1"]);
    await connection.query(report, [R_DRAFT, T, P, "2026-12-01", "draft", users.manager, null, 10, 2, 8, 119, 1, "Draft day"]);
    await connection.query(report, [R_CLERK, T, P, "2026-12-01", "submitted", users.clerk, new Date(), 8, 0, 8, 119, 1, "Clerk's day"]);
    await connection.query(report, [R_CLERK_OLD, T, P, "2026-11-28", "submitted", users.clerk, new Date(Date.now() - 48 * 3_600_000), 7, 0, 8, 122, 1, "Clerk's older day"]);
    await connection.query(report, [R_OTHER_COMPANY_REPORT, T_OTHER, P_OTHER, "2026-11-30", "submitted", users.manager, new Date(), 30, 0, 8, 90, 2, "Another company's day"]);
  }, 60_000);

  afterAll(async () => { await clear(); await connection.end(); });

  const manager = () => callerFor(users.manager, "q82r-manager");
  const clerk = () => callerFor(users.clerk, "q82r-clerk");
  const reader = () => callerFor(users.reader, "q82r-reader");
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const audits = async (action: string) => (await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM audit_logs WHERE tenantId = ? AND action = ?", [T, action]))[0][0].n;
  const writes = async () => (await count("site_daily_report_corrections")) + (await audits("site_report.field_corrected"));
  const sentFigure = async (id: string) => (await connection.query<{ n: number }[]>("SELECT mainLabourCount AS n FROM site_daily_reports WHERE id = ?", [id]))[0][0].n;

  it("POSITIVE: the table lists the reports with their figures; «edit» of a sent figure adds a correction «field: before → after» with its audit row, the sent figure stays, and the table shows the corrected value", async () => {
    const list = await manager().pmc.reportEntries(scope);
    expect(list.manager).toBe(true);
    expect(list.reports.map(report => report.id)).toEqual([R_CLERK, R_DRAFT, R_SENT, R_CLERK_OLD]); // newest day first (same day: the later one first); nothing of another company
    const sent = list.reports.find(report => report.id === R_SENT)!;
    expect(sent).toMatchObject({ status: "approved", preparedByName: "Reports Manager", canCorrect: true, corrections: 0, corrected: {} });
    expect(sent.figures).toMatchObject({ mainLabourCount: "12", workHours: "9", dayProgressPercent: "1.5", summary: "Blockwork on block B1" });
    expect(list.reports.find(report => report.id === R_DRAFT)!.canCorrect).toBe(false); // a draft is edited in the report screen
    expect(await manager().pmc.correctReportField({ ...scope, reportId: R_SENT, field: "mainLabourCount", value: "14" })).toMatchObject({ reportId: R_SENT, from: "12", to: "14" });
    expect(await sentFigure(R_SENT)).toBe(12); // what was sent is never overwritten
    const [[correction]] = await connection.query<{ note: string; section: string }[]>("SELECT note, section FROM site_daily_report_corrections WHERE reportId = ?", [R_SENT]);
    expect(correction).toEqual({ note: "mainLabourCount: 12 → 14", section: "labour" });
    expect(await audits("site_report.field_corrected")).toBe(1);
    // a second edit starts from the corrected value
    expect(await manager().pmc.correctReportField({ ...scope, reportId: R_SENT, field: "mainLabourCount", value: "15" })).toMatchObject({ from: "14", to: "15" });
    await manager().pmc.correctReportField({ ...scope, reportId: R_SENT, field: "summary", value: "Blockwork on B1 and B2" });
    const after = (await manager().pmc.reportEntries(scope)).reports.find(report => report.id === R_SENT)!;
    expect(after.corrected).toEqual({ mainLabourCount: "15", summary: "Blockwork on B1 and B2" });
    expect(after.figures.mainLabourCount).toBe("12");
    expect(after.corrections).toBe(3);
  });

  it("NEGATIVE: a draft, the same value, a value out of range, a field the table does not edit — each refused, nothing written", async () => {
    const before = await writes();
    expect(await code(manager().pmc.correctReportField({ ...scope, reportId: R_DRAFT, field: "mainLabourCount", value: "11" }))).toBe("PROJECT_OS_SITE_REPORT_CORRECTION_NOT_SENT");
    expect(await code(manager().pmc.correctReportField({ ...scope, reportId: R_SENT, field: "mainLabourCount", value: "15" }))).toBe("PROJECT_OS_REPORT_ENTRY_SAME_VALUE");
    for (const [field, value] of [["workHours", "25"], ["dayProgressPercent", "101"], ["mainLabourCount", "2.5"], ["remainingDays", "-3"], ["subLabourCount", "many"]] as const)
      expect(await code(manager().pmc.correctReportField({ ...scope, reportId: R_SENT, field, value }))).toBe("PROJECT_OS_REPORT_ENTRY_VALUE_INVALID");
    expect(await code(manager().pmc.correctReportField({ ...scope, reportId: R_SENT, field: "status" as never, value: "draft" }))).not.toBe("no error");
    expect(await writes()).toBe(before);
  });

  it("PERMISSIONS: the clerk corrects only their own report sent within 24 hours; a reader corrects nothing — refused by the server, nothing written", async () => {
    const list = await clerk().pmc.reportEntries(scope);
    expect(list.manager).toBe(false);
    expect(Object.fromEntries(list.reports.map(report => [report.id, report.canCorrect]))).toEqual({ [R_DRAFT]: false, [R_CLERK]: true, [R_SENT]: false, [R_CLERK_OLD]: false });
    const before = await writes();
    expect(await code(clerk().pmc.correctReportField({ ...scope, reportId: R_SENT, field: "remainingDays", value: "100" }))).toBe("PROJECT_OS_ENTRY_NOT_YOURS");
    expect(await code(clerk().pmc.correctReportField({ ...scope, reportId: R_CLERK_OLD, field: "remainingDays", value: "100" }))).toBe("PROJECT_OS_ENTRY_NOT_YOURS");
    expect(await code(reader().pmc.correctReportField({ ...scope, reportId: R_CLERK, field: "remainingDays", value: "100" }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect((await reader().pmc.reportEntries(scope)).reports.every(report => !report.canCorrect)).toBe(true);
    expect(await writes()).toBe(before);
    expect(await clerk().pmc.correctReportField({ ...scope, reportId: R_CLERK, field: "remainingDays", value: "118" })).toMatchObject({ from: "119", to: "118" });
    expect(await writes()).toBe(before + 2);
  });

  it("ISOLATION: another company's report is not found from this scope, and this company's reports are not seen or changed from the other one", async () => {
    const before = await writes();
    expect(await code(manager().pmc.correctReportField({ ...scope, reportId: R_OTHER_COMPANY_REPORT, field: "mainLabourCount", value: "31" }))).toBe("PROJECT_OS_SITE_REPORT_NOT_FOUND");
    expect(await code(manager().pmc.reportEntries({ tenantId: T_OTHER, projectId: P_OTHER }))).toBe("PROJECT_OS_TENANT_ACCESS_DENIED");
    expect(await code(manager().pmc.correctReportField({ tenantId: T, projectId: P_OTHER, reportId: R_OTHER_COMPANY_REPORT, field: "mainLabourCount", value: "31" }))).not.toBe("no error");
    expect(await writes()).toBe(before);
    const [[other]] = await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM site_daily_report_corrections WHERE tenantId = ?", [T_OTHER]);
    expect(other.n).toBe(0);
  });
});
