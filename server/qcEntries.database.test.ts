import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { buildSpreadsheet } from "./domain/excelWorkbook";
import { appRouter } from "./routers";

// Q-82 batch 3 (owner 02-12): the QC receipts in the entries table — «delete» and «edit» as new receipt events — on a real database, through the real router, as
// the restricted application role. Positive: a delete puts the receipt back exactly (a receipt the change created goes to «not received»), an edit changes the mark
// or the date, each by a new event with its audit row; the old events stay. Negative, nothing written: not the receipt's latest change, two changes of one
// receipt, the same value, a future date. Permissions: the QC clerk on another's change or after 24 hours, a reader. Isolation: another project, another company.
// Synthetic data only.
const T = "82300000-0000-4000-8000-0000000083a1";
const T_OTHER = "82300000-0000-4000-8000-0000000083b1";
const P = "82300000-0000-4000-8000-0000000083a2";
const P2 = "82300000-0000-4000-8000-0000000083a3";
const P_OTHER = "82300000-0000-4000-8000-0000000083b2";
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
  for (const table of ["pmc_qc_receipt_events", "pmc_qc_receipts", "pmc_unit_activity_history", "pmc_unit_activity_progress", "pmc_baselines", "pmc_status_factors", "pmc_verification_statuses", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "pmc_units", "pmc_blocks", "pmc_zones"]) await connection.query(`DELETE FROM ${table} WHERE tenantId IN (?, ?)`, t);
  await connection.query("DELETE mr FROM membership_roles mr INNER JOIN roles r ON r.id = mr.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM roles WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM memberships WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM tenant_entitlements WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM subscriptions WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM projects WHERE id IN (?, ?, ?)", [P, P2, P_OTHER]);
  await connection.query("DELETE FROM companies WHERE id IN (?, ?)", t);
  await connection.query("DELETE FROM users WHERE openId IN ('q82q-manager','q82q-reader','q82q-clerk')");
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-82 batch 3: the QC receipts in the entries table — delete and edit as new events, on a real database", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('q82q-manager','QC Entries Manager','q82q-manager@pmc.example.test','user'),('q82q-reader','QC Entries Reader','q82q-reader@pmc.example.test','user'),('q82q-clerk','QC Entries Clerk','q82q-clerk@pmc.example.test','user')");
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'q82q-%'");
    for (const key of ["manager", "reader", "clerk"] as const) users[key] = rows.find(r => r.openId === `q82q-${key}`)!.id;
    await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, 'Q82 QC Tenant', 'q82q-a'), (?, 'Q82 QC Other', 'q82q-b')", [T, T_OTHER]);
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'Q82Q-A', 'QC entries project', 'villas', 'SAR', 'active'), (?, ?, 'Q82Q-A2', 'QC second project', 'villas', 'SAR', 'active'), (?, ?, 'Q82Q-B', 'Other project', 'villas', 'SAR', 'active')", [P, T, P2, T, P_OTHER, T_OTHER]);
    await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES ('q82q-sub-a', ?, 'ALL-IN-ONE', 'active', NOW()), ('q82q-sub-b', ?, 'ALL-IN-ONE', 'active', NOW())", [T, T_OTHER]);
    await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES ('q82q-ent-a', ?, 'q82q-sub-a', 'PROJECT', true, NOW()), ('q82q-ent-b', ?, 'q82q-sub-b', 'PROJECT', true, NOW())", [T, T_OTHER]);
    for (const [pid, code] of [["q82q-perm-read", "project.pmc.read"], ["q82q-perm-update", "project.pmc.update"], ["q82q-perm-manage", "project.pmc.manage"], ["q82q-perm-pm", "project.manage"], ["q82q-perm-qc", "project.qc.receive"]]) await connection.query("INSERT IGNORE INTO permissions (id, code, name, productCode) VALUES (?, ?, ?, 'PROJECT')", [pid, code, code]);
    const [permissions] = await connection.query<{ id: string; code: string }[]>("SELECT id, code FROM permissions WHERE code IN ('project.pmc.read','project.pmc.update','project.pmc.manage','project.manage','project.qc.receive')");
    const perm = (code: string) => permissions.find(p => p.code === code)!.id;
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('q82q-role-manager', ?, 'Q82Q_MANAGER','Manager','PROJECT'), ('q82q-role-reader', ?, 'Q82Q_READER','Reader','PROJECT'), ('q82q-role-clerk', ?, 'Q82Q_CLERK','QC clerk','PROJECT')", [T, T, T]);
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) VALUES ('q82q-role-manager', ?),('q82q-role-manager', ?),('q82q-role-manager', ?),('q82q-role-manager', ?),('q82q-role-manager', ?),('q82q-role-reader', ?),('q82q-role-clerk', ?),('q82q-role-clerk', ?)",
      [perm("project.pmc.read"), perm("project.pmc.update"), perm("project.pmc.manage"), perm("project.manage"), perm("project.qc.receive"), perm("project.pmc.read"), perm("project.pmc.read"), perm("project.qc.receive")]);
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('q82q-m-manager', ?, ?, 'active'),('q82q-m-reader', ?, ?, 'active'),('q82q-m-clerk', ?, ?, 'active')", [T, users.manager, T, users.reader, T, users.clerk]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('q82q-mr-manager','q82q-m-manager','q82q-role-manager','company'),('q82q-mr-reader','q82q-m-reader','q82q-role-reader','company'),('q82q-mr-clerk','q82q-m-clerk','q82q-role-clerk','company')");
    for (const where of [scope, scope2]) {
      const importFile = async (kind: "locations" | "catalog", base64: string) => { const report = await manager().pmc.analyzeImport({ ...where, kind, format: "xlsx", base64 }); expect(report.errorCount).toBe(0); await manager().pmc.confirmImport({ ...where, kind, format: "xlsx", base64, approvedHash: report.fileHash }); };
      await importFile("locations", await sheet(["Zone", "Block", "Unit", "Model"], [["Z1", "B1", 1, "A"], ["Z1", "B1", 2, "A"], ["Z1", "B1", 3, "A"]]));
      await importFile("catalog", await sheet(["Model", "Group", "Stage", "Activity", "Activity name", "Weight"], [["A", "03 Concrete", "S1", "FOOT", "Footings", 40], ["A", "09 Finishes", "S2", "PAINT", "Paint", 60]]));
    }
  }, 60_000);

  afterAll(async () => { await clear(); await connection.end(); });

  const manager = () => callerFor(users.manager, "q82q-manager");
  const clerk = () => callerFor(users.clerk, "q82q-clerk");
  const reader = () => callerFor(users.reader, "q82q-reader");
  const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() + 3 * 3_600_000 - 86_400_000).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 3 * 3_600_000 + 86_400_000).toISOString().slice(0, 10);
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const receipt = async (unitNumber: number, activity: string, projectId = P) => {
    const [rows] = await connection.query<{ received: boolean; receivedOn: string }[]>("SELECT r.received, r.receivedOn::text AS \"receivedOn\" FROM pmc_qc_receipts r JOIN pmc_units u ON u.id = r.unitId JOIN pmc_activity_definitions d ON d.id = r.activityDefinitionId WHERE r.tenantId = ? AND r.projectId = ? AND u.unitNumber = ? AND d.code = ?", [T, projectId, unitNumber, activity]);
    return rows[0] ? { received: Boolean(rows[0].received), on: rows[0].receivedOn } : null;
  };
  const events = async () => Number((await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM pmc_qc_receipt_events WHERE tenantId = ?", [T]))[0][0].n);
  const audits = async (action: string) => (await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM audit_logs WHERE tenantId = ? AND action = ?", [T, action]))[0][0].n;
  const writes = async () => (await events()) + (await audits("pmc.qc_entries_reversed")) + (await audits("pmc.qc_entry_edited"));
  const latestOf = async (villa: string, activityCode: string, where = scope) => (await manager().pmc.qcEntries({ ...where, villa, activityCode })).entries[0];

  it("POSITIVE: one row per QC change; «delete» puts the receipt back exactly (a receipt the change created goes to «not received»), «edit» changes the mark or the date — new events with their audit rows, the old ones stay", async () => {
    await manager().pmc.updateQcReceipts({ ...scope, activityCode: "FOOT", villas: ["1", "2"], received: true, date: yesterday });
    await manager().pmc.updateQcReceipts({ ...scope, activityCode: "FOOT", villas: ["1"], received: false, date: today });
    const list = await manager().pmc.qcEntries(scope);
    expect(list.manager).toBe(true);
    expect(list.entries).toHaveLength(3);
    const [newest] = list.entries;
    expect(newest).toMatchObject({ villa: "1", activityCode: "FOOT", from: true, to: false, on: today, byName: "QC Entries Manager", latest: true, canChange: true });
    expect(list.entries.filter(entry => entry.villa === "1").map(entry => entry.latest)).toEqual([true, false]);
    // the preview counts and writes nothing
    const before = await writes();
    expect(await manager().pmc.reverseQcEntries({ ...scope, ids: [newest.id], dryRun: true })).toEqual({ entries: 1, villas: 1, written: false });
    expect(await writes()).toBe(before);
    // delete the newest change of villa 1: back to received on yesterday, exactly
    expect(await manager().pmc.reverseQcEntries({ ...scope, ids: [newest.id] })).toEqual({ entries: 1, villas: 1, written: true });
    expect(await receipt(1, "FOOT")).toEqual({ received: true, on: yesterday });
    expect(await events()).toBe(4);
    expect(await audits("pmc.qc_entries_reversed")).toBe(1);
    // delete the change that created villa 2's receipt: «not received» (what a missing receipt counts as)
    const created = await latestOf("2", "FOOT");
    expect(created).toMatchObject({ from: null, to: true, latest: true });
    await manager().pmc.reverseQcEntries({ ...scope, ids: [created.id] });
    expect((await receipt(2, "FOOT"))!.received).toBe(false);
    expect((await manager().pmc.qcCounters(scope)).find(row => row.code === "FOOT")!.received).toBe(1);
    // edit: the date only, then the mark
    const latest = await latestOf("1", "FOOT");
    expect(await manager().pmc.editQcEntry({ ...scope, id: latest.id, received: true, date: today })).toMatchObject({ received: true, date: today });
    expect(await receipt(1, "FOOT")).toEqual({ received: true, on: today });
    expect(await audits("pmc.qc_entry_edited")).toBe(1);
    expect(await events()).toBe(6); // nothing erased: every change is still there
  });

  it("NEGATIVE: not the receipt's latest change, two changes of one receipt, the same value, a future date, an unknown change — each refused, nothing written", async () => {
    await manager().pmc.updateQcReceipts({ ...scope, activityCode: "PAINT", villas: ["3"], received: true, date: yesterday });
    await manager().pmc.updateQcReceipts({ ...scope, activityCode: "PAINT", villas: ["3"], received: true, date: today });
    const [newer, older] = (await manager().pmc.qcEntries({ ...scope, villa: "3", activityCode: "PAINT" })).entries;
    expect(older.latest).toBe(false);
    expect(older.canChange).toBe(false);
    const before = await writes();
    expect(await code(manager().pmc.reverseQcEntries({ ...scope, ids: [older.id] }))).toBe("PROJECT_OS_ENTRY_NOT_LATEST");
    expect(await code(manager().pmc.reverseQcEntries({ ...scope, ids: [newer.id, older.id] }))).toBe("PROJECT_OS_ENTRY_NOT_LATEST");
    expect(await code(manager().pmc.editQcEntry({ ...scope, id: older.id, received: false, date: today }))).toBe("PROJECT_OS_ENTRY_NOT_LATEST");
    expect(await code(manager().pmc.editQcEntry({ ...scope, id: newer.id, received: true, date: today }))).toBe("PROJECT_OS_ENTRY_SAME_STATUS");
    expect(await code(manager().pmc.editQcEntry({ ...scope, id: newer.id, received: true, date: tomorrow }))).toBe("PROJECT_OS_ENTRIES_DATE_INVALID");
    expect(await code(manager().pmc.reverseQcEntries({ ...scope, ids: ["82300000-0000-4000-8000-00000000ffff"] }))).toBe("PROJECT_OS_ENTRY_NOT_FOUND");
    expect(await writes()).toBe(before);
    expect(await receipt(3, "PAINT")).toEqual({ received: true, on: today });
  });

  it("PERMISSIONS: the QC clerk changes only their own changes of the last 24 hours; a reader changes nothing — refused by the server, nothing written", async () => {
    await clerk().pmc.updateQcReceipts({ ...scope, activityCode: "PAINT", villas: ["1"], received: true, date: today });
    await clerk().pmc.updateQcReceipts({ ...scope, activityCode: "PAINT", villas: ["2"], received: true, date: today });
    const mine = await latestOf("1", "PAINT");
    const old = await latestOf("2", "PAINT");
    await connection.query("UPDATE pmc_qc_receipt_events SET changedAt = NOW() - INTERVAL '48 hours' WHERE id = ?", [old.id]);
    const others = await latestOf("3", "PAINT"); // the manager's
    const list = await clerk().pmc.qcEntries(scope);
    expect(list.manager).toBe(false);
    const canOf = Object.fromEntries(list.entries.map(entry => [entry.id, entry.canChange]));
    expect([canOf[mine.id], canOf[old.id], canOf[others.id]]).toEqual([true, false, false]);
    const before = await writes();
    expect(await code(clerk().pmc.reverseQcEntries({ ...scope, ids: [others.id] }))).toBe("PROJECT_OS_ENTRY_NOT_YOURS");
    expect(await code(clerk().pmc.reverseQcEntries({ ...scope, ids: [old.id] }))).toBe("PROJECT_OS_ENTRY_NOT_YOURS");
    expect(await code(clerk().pmc.editQcEntry({ ...scope, id: others.id, received: false, date: today }))).toBe("PROJECT_OS_ENTRY_NOT_YOURS");
    expect(await code(reader().pmc.reverseQcEntries({ ...scope, ids: [mine.id] }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect(await code(reader().pmc.editQcEntry({ ...scope, id: mine.id, received: false, date: today }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect((await reader().pmc.qcEntries(scope)).entries.every(entry => !entry.canChange)).toBe(true);
    expect(await writes()).toBe(before);
    expect(await clerk().pmc.reverseQcEntries({ ...scope, ids: [mine.id] })).toMatchObject({ written: true });
    expect((await receipt(1, "PAINT"))!.received).toBe(false);
  });

  it("ISOLATION: a change of another project is not found from this one and is not listed; another company's project is refused", async () => {
    await manager().pmc.updateQcReceipts({ ...scope2, activityCode: "FOOT", villas: ["1"], received: true, date: today });
    const elsewhere = await latestOf("1", "FOOT", scope2);
    const before = await writes();
    expect((await manager().pmc.qcEntries(scope)).entries.some(entry => entry.id === elsewhere.id)).toBe(false);
    expect(await code(manager().pmc.reverseQcEntries({ ...scope, ids: [elsewhere.id] }))).toBe("PROJECT_OS_ENTRY_NOT_FOUND");
    expect(await code(manager().pmc.editQcEntry({ ...scope, id: elsewhere.id, received: false, date: today }))).toBe("PROJECT_OS_ENTRY_NOT_FOUND");
    expect(await code(manager().pmc.qcEntries({ tenantId: T_OTHER, projectId: P_OTHER }))).toBe("PROJECT_OS_TENANT_ACCESS_DENIED");
    expect(await code(manager().pmc.reverseQcEntries({ tenantId: T_OTHER, projectId: P_OTHER, ids: [elsewhere.id] }))).not.toBe("no error");
    expect(await writes()).toBe(before);
    expect(await receipt(1, "FOOT", P2)).toEqual({ received: true, on: today });
  });
});
