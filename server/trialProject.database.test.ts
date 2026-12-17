import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { buildSpreadsheet } from "./domain/excelWorkbook";
import { appRouter } from "./routers";

// Q-82 batch 4 (owner 02-12): «حذف كل بيانات التجربة» on a real database, through the real router, as the restricted application role. Positive: the manager marks
// the project as a trial (name typed), the preview counts and writes nothing, the wipe puts every cell back to «not started» and every received QC receipt to
// «not received» by new saves (history rows, receipt events, audit rows), the old history stays. Negative, nothing written: a project not marked, a wrong name,
// a submitted work confirmation (rule 5: an approval is not wiped silently). Permissions: a planner and a reader can neither mark nor wipe. Isolation: the
// company's other (real) project and another company are untouched. Synthetic data only.
const T = "82400000-0000-4000-8000-0000000084a1";
const T_OTHER = "82400000-0000-4000-8000-0000000084b1";
const P = "82400000-0000-4000-8000-0000000084a2";
const P2 = "82400000-0000-4000-8000-0000000084a3";
const P_OTHER = "82400000-0000-4000-8000-0000000084b2";
const SUB = "82400000-0000-4000-8000-0000000084c1";
const WC = "82400000-0000-4000-8000-0000000084c2";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };

let connection: fixtureDb.Connection;
const users = { manager: 0, reader: 0, clerk: 0 };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@pmc.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"] });
const scope = { tenantId: T, projectId: P };
const scope2 = { tenantId: T, projectId: P2 };

async function sheet(headers: string[], data: unknown[][]) {
  return (await buildSpreadsheet({ sheetName: "data", headers, rows: data, format: "xlsx" })).toString("base64");
}

async function clear() {
  const t = [T, T_OTHER];
  await connection.query("DELETE FROM audit_logs WHERE tenantId IN (?, ?)", t);
  for (const table of ["subcontract_work_confirmation_lines", "subcontract_work_confirmations", "subcontract_contracts", "pmc_qc_receipt_events", "pmc_qc_receipts", "pmc_unit_activity_history", "pmc_unit_activity_progress", "pmc_baselines", "pmc_status_factors", "pmc_verification_statuses", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "pmc_units", "pmc_blocks", "pmc_zones"]) await connection.query(`DELETE FROM ${table} WHERE tenantId IN (?, ?)`, t);
  await connection.query("DELETE mr FROM membership_roles mr INNER JOIN roles r ON r.id = mr.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM roles WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM memberships WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM tenant_entitlements WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM subscriptions WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM projects WHERE id IN (?, ?, ?)", [P, P2, P_OTHER]);
  await connection.query("DELETE FROM companies WHERE id IN (?, ?)", t);
  await connection.query("DELETE FROM users WHERE openId IN ('q82t-manager','q82t-reader','q82t-clerk')");
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-82 batch 4: wipe the trial data — only in a trial project, by the manager, by reverse saves, on a real database", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('q82t-manager','Trial Manager','q82t-manager@pmc.example.test','user'),('q82t-reader','Trial Reader','q82t-reader@pmc.example.test','user'),('q82t-clerk','Trial Clerk','q82t-clerk@pmc.example.test','user')");
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'q82t-%'");
    for (const key of ["manager", "reader", "clerk"] as const) users[key] = rows.find(r => r.openId === `q82t-${key}`)!.id;
    await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, 'Q82 Trial Tenant', 'q82t-a'), (?, 'Q82 Trial Other', 'q82t-b')", [T, T_OTHER]);
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'Q82T-A', 'Trial project (synthetic)', 'villas', 'SAR', 'active'), (?, ?, 'Q82T-A2', 'Real project (synthetic)', 'villas', 'SAR', 'active'), (?, ?, 'Q82T-B', 'Other project', 'villas', 'SAR', 'active')", [P, T, P2, T, P_OTHER, T_OTHER]);
    await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES ('q82t-sub-a', ?, 'ALL-IN-ONE', 'active', NOW()), ('q82t-sub-b', ?, 'ALL-IN-ONE', 'active', NOW())", [T, T_OTHER]);
    await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES ('q82t-ent-a', ?, 'q82t-sub-a', 'PROJECT', true, NOW()), ('q82t-ent-b', ?, 'q82t-sub-b', 'PROJECT', true, NOW())", [T, T_OTHER]);
    for (const [pid, code] of [["q82t-perm-read", "project.pmc.read"], ["q82t-perm-update", "project.pmc.update"], ["q82t-perm-manage", "project.pmc.manage"], ["q82t-perm-pm", "project.manage"], ["q82t-perm-qc", "project.qc.receive"]]) await connection.query("INSERT IGNORE INTO permissions (id, code, name, productCode) VALUES (?, ?, ?, 'PROJECT')", [pid, code, code]);
    const [permissions] = await connection.query<{ id: string; code: string }[]>("SELECT id, code FROM permissions WHERE code IN ('project.pmc.read','project.pmc.update','project.pmc.manage','project.manage','project.qc.receive')");
    const perm = (code: string) => permissions.find(p => p.code === code)!.id;
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('q82t-role-manager', ?, 'Q82T_MANAGER','Manager','PROJECT'), ('q82t-role-reader', ?, 'Q82T_READER','Reader','PROJECT'), ('q82t-role-clerk', ?, 'Q82T_CLERK','Planner','PROJECT')", [T, T, T]);
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) VALUES ('q82t-role-manager', ?),('q82t-role-manager', ?),('q82t-role-manager', ?),('q82t-role-manager', ?),('q82t-role-manager', ?),('q82t-role-reader', ?),('q82t-role-clerk', ?),('q82t-role-clerk', ?)",
      [perm("project.pmc.read"), perm("project.pmc.update"), perm("project.pmc.manage"), perm("project.manage"), perm("project.qc.receive"), perm("project.pmc.read"), perm("project.pmc.read"), perm("project.pmc.update")]);
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('q82t-m-manager', ?, ?, 'active'),('q82t-m-reader', ?, ?, 'active'),('q82t-m-clerk', ?, ?, 'active')", [T, users.manager, T, users.reader, T, users.clerk]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('q82t-mr-manager','q82t-m-manager','q82t-role-manager','company'),('q82t-mr-reader','q82t-m-reader','q82t-role-reader','company'),('q82t-mr-clerk','q82t-m-clerk','q82t-role-clerk','company')");
    for (const where of [scope, scope2]) {
      const importFile = async (kind: "locations" | "catalog", base64: string) => { const report = await manager().pmc.analyzeImport({ ...where, kind, format: "xlsx", base64 }); expect(report.errorCount).toBe(0); await manager().pmc.confirmImport({ ...where, kind, format: "xlsx", base64, approvedHash: report.fileHash }); };
      await importFile("locations", await sheet(["Zone", "Block", "Unit", "Model"], [["Z1", "B1", 1, "A"], ["Z1", "B1", 2, "A"], ["Z1", "B1", 3, "A"]]));
      await importFile("catalog", await sheet(["Model", "Group", "Stage", "Activity", "Activity name", "Weight"], [["A", "03 Concrete", "S1", "FOOT", "Footings", 40], ["A", "09 Finishes", "S2", "PAINT", "Paint", 60]]));
    }
  }, 60_000);

  afterAll(async () => { await clear(); await connection.end(); });

  const manager = () => callerFor(users.manager, "q82t-manager");
  const planner = () => callerFor(users.clerk, "q82t-clerk");
  const reader = () => callerFor(users.reader, "q82t-reader");
  const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const n = async (sql: string, params: unknown[]) => Number((await connection.query<{ n: number }[]>(sql, params))[0][0].n);
  const started = (projectId: string) => n("SELECT count(*)::int AS n FROM pmc_unit_activity_progress WHERE tenantId = ? AND projectId = ? AND status <> 'NOT_STARTED'", [T, projectId]);
  const received = (projectId: string) => n("SELECT count(*)::int AS n FROM pmc_qc_receipts WHERE tenantId = ? AND projectId = ? AND received = true", [T, projectId]);
  const history = () => n("SELECT count(*)::int AS n FROM pmc_unit_activity_history WHERE tenantId = ?", [T]);
  const qcEvents = () => n("SELECT count(*)::int AS n FROM pmc_qc_receipt_events WHERE tenantId = ?", [T]);
  const audits = (action: string) => n("SELECT count(*)::int AS n FROM audit_logs WHERE tenantId = ? AND action = ?", [T, action]);
  const isTrial = async (projectId: string) => Boolean((await connection.query<{ isTrial: boolean }[]>("SELECT is_trial AS \"isTrial\" FROM projects WHERE id = ?", [projectId]))[0][0].isTrial);
  const writes = async () => (await history()) + (await qcEvents()) + (await audits("pmc.trial_data_wiped")) + (await audits("project.trial_marked")) + (await audits("project.trial_cleared"));
  const seed = async (where: typeof scope) => {
    await manager().pmc.updateProgress({ ...where, activityCode: "FOOT", villas: ["1", "2"], status: "COMPLETE", date: today });
    await manager().pmc.updateProgress({ ...where, activityCode: "PAINT", villas: ["1"], status: "IN_PROGRESS", date: today });
    await manager().pmc.updateQcReceipts({ ...where, activityCode: "FOOT", villas: ["1", "2"], received: true, date: today });
  };

  it("NEGATIVE first: a project that is not marked is never wiped; the mark needs the exact name; nothing written", async () => {
    await seed(scope); await seed(scope2);
    const before = await writes();
    expect((await manager().pmc.trialProject(scope))).toMatchObject({ isTrial: false, manager: true, counts: { cells: 3, qcReceived: 2, confirmationsBlocking: 0 } });
    expect(await code(manager().pmc.wipeTrialData({ ...scope, dryRun: true }))).toBe("PROJECT_OS_PROJECT_NOT_TRIAL");
    expect(await code(manager().pmc.wipeTrialData({ ...scope, confirmName: "Trial project (synthetic)" }))).toBe("PROJECT_OS_PROJECT_NOT_TRIAL");
    expect(await code(manager().pmc.setTrialProject({ ...scope, isTrial: true, confirmName: "Trial project" }))).toBe("PROJECT_OS_TRIAL_NAME_MISMATCH");
    expect(await code(manager().pmc.setTrialProject({ ...scope, isTrial: false, confirmName: "Trial project (synthetic)" }))).toBe("PROJECT_OS_TRIAL_SAME");
    expect(await writes()).toBe(before);
    expect(await isTrial(P)).toBe(false);
    expect([await started(P), await received(P)]).toEqual([3, 2]);
  });

  it("PERMISSIONS: a planner (progress rights, no project.manage) and a reader can neither mark nor wipe — refused by the server, nothing written", async () => {
    const before = await writes();
    for (const caller of [planner(), reader()]) {
      expect(await code(caller.pmc.setTrialProject({ ...scope, isTrial: true, confirmName: "Trial project (synthetic)" }))).toBe("PROJECT_OS_PERMISSION_DENIED");
      expect(await code(caller.pmc.wipeTrialData({ ...scope, dryRun: true }))).toBe("PROJECT_OS_PERMISSION_DENIED");
      expect((await caller.pmc.trialProject(scope)).manager).toBe(false);
    }
    await manager().pmc.setTrialProject({ ...scope, isTrial: true, confirmName: "Trial project (synthetic)" });
    expect(await code(planner().pmc.wipeTrialData({ ...scope, confirmName: "Trial project (synthetic)" }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect(await writes()).toBe(before + 1); // the manager's mark only
    expect(await started(P)).toBe(3);
  });

  it("POSITIVE: marked as a trial, the preview counts and writes nothing; the wipe puts the cells and receipts back by new saves; the history stays; the real project is untouched", async () => {
    expect(await isTrial(P)).toBe(true);
    expect(await audits("project.trial_marked")).toBe(1);
    const before = { writes: await writes(), history: await history(), events: await qcEvents() };
    expect(await manager().pmc.wipeTrialData({ ...scope, dryRun: true })).toEqual({ cells: 3, qcReceived: 2, dailyReportsKept: 0, siteRecordsKept: 0, confirmationsBlocking: 0, written: false });
    expect(await writes()).toBe(before.writes);
    expect(await code(manager().pmc.wipeTrialData({ ...scope, confirmName: "trial project (synthetic)" }))).toBe("PROJECT_OS_TRIAL_NAME_MISMATCH");
    expect(await writes()).toBe(before.writes);
    expect(await manager().pmc.wipeTrialData({ ...scope, confirmName: " Trial project (synthetic) " })).toMatchObject({ cells: 3, qcReceived: 2, written: true });
    expect([await started(P), await received(P)]).toEqual([0, 0]);
    expect(await history()).toBe(before.history + 3); // a new history row per cell, the old ones kept
    expect(await qcEvents()).toBe(before.events + 2);
    expect(await n("SELECT count(*)::int AS n FROM pmc_unit_activity_history WHERE tenantId = ? AND projectId = ? AND note = 'trial data wiped' AND toStatus = 'NOT_STARTED'", [T, P])).toBe(3);
    expect(await audits("pmc.trial_data_wiped")).toBe(1);
    expect(await n("SELECT count(*)::int AS n FROM audit_logs WHERE tenantId = ? AND action = 'pmc.unit_activity_changed' AND metadata::jsonb->>'to' = 'NOT_STARTED' AND metadata::jsonb->>'projectId' = ?", [T, P])).toBe(3);
    // the company's other project, not a trial, is untouched
    expect([await started(P2), await received(P2)]).toEqual([3, 2]);
    // a second wipe finds nothing to change and still writes its audit row
    expect(await manager().pmc.wipeTrialData({ ...scope, confirmName: "Trial project (synthetic)" })).toMatchObject({ cells: 0, qcReceived: 0, written: true });
  });

  it("RULE 5: a submitted work confirmation in the project refuses the wipe and the mark whole (nothing written); a rejected one does not hold", async () => {
    await seed(scope);
    await connection.query("INSERT INTO subcontract_contracts (id, tenantId, projectId, code, title, subcontractorName, contractValue, createdByUserId) VALUES (?, ?, ?, 'SC-Q82T', 'Block work (synthetic)', 'Subcontractor Co. (synthetic)', 1000, ?)", [SUB, T, P, users.manager]);
    await connection.query("INSERT INTO subcontract_work_confirmations (id, tenantId, projectId, subcontractId, confirmationNumber, periodStart, periodEnd, status, preparedByUserId) VALUES (?, ?, ?, ?, 'WC-Q82T-1', '2026-11-01', '2026-11-30', 'submitted', ?)", [WC, T, P, SUB, users.manager]);
    const before = await writes();
    expect(await code(manager().pmc.wipeTrialData({ ...scope, dryRun: true }))).toBe("PROJECT_OS_TRIAL_HAS_APPROVALS");
    expect(await code(manager().pmc.wipeTrialData({ ...scope, confirmName: "Trial project (synthetic)" }))).toBe("PROJECT_OS_TRIAL_HAS_APPROVALS");
    await manager().pmc.setTrialProject({ ...scope, isTrial: false, confirmName: "Trial project (synthetic)" }); // clearing is always allowed
    expect(await code(manager().pmc.setTrialProject({ ...scope, isTrial: true, confirmName: "Trial project (synthetic)" }))).toBe("PROJECT_OS_TRIAL_HAS_APPROVALS");
    expect(await writes()).toBe(before + 1); // the clear only
    expect(await started(P)).toBe(3);
    await connection.query("UPDATE subcontract_work_confirmations SET status = 'rejected' WHERE id = ?", [WC]);
    await manager().pmc.setTrialProject({ ...scope, isTrial: true, confirmName: "Trial project (synthetic)" });
    expect(await manager().pmc.wipeTrialData({ ...scope, confirmName: "Trial project (synthetic)" })).toMatchObject({ cells: 3, written: true });
  });

  it("ISOLATION: another company's project is refused (not found or denied), and its data and flag are untouched", async () => {
    const before = await writes();
    expect(await code(manager().pmc.trialProject({ tenantId: T_OTHER, projectId: P_OTHER }))).toBe("PROJECT_OS_TENANT_ACCESS_DENIED");
    expect(await code(manager().pmc.setTrialProject({ tenantId: T_OTHER, projectId: P_OTHER, isTrial: true, confirmName: "Other project" }))).not.toBe("no error");
    expect(await code(manager().pmc.wipeTrialData({ tenantId: T_OTHER, projectId: P_OTHER, dryRun: true }))).not.toBe("no error");
    expect(await code(manager().pmc.wipeTrialData({ tenantId: T, projectId: P_OTHER, dryRun: true }))).not.toBe("no error");
    expect(await isTrial(P_OTHER)).toBe(false);
    expect(await writes()).toBe(before);
  });
});
