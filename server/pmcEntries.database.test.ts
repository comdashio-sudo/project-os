import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { buildSpreadsheet } from "./domain/excelWorkbook";
import { appRouter } from "./routers";

// Q-82 (owner 02-12): the entries table — «delete» and «edit» as reverse saves — on a real database, through the real router, as the restricted application role: «undo the last save» for a progress batch and a QC
// receipt batch. Positive: the cells go back to what they were, by a reverse save (history rows noted «undo <batch>», a new QC event), with an audit row; the
// original rows stay. Negative, each refused with nothing written: another person, after 15 minutes, a cell changed after the save, a second undo, another
// company, a role without the save's permission. Synthetic data only.
const T = "82000000-0000-4000-8000-0000000082a1";
const T_OTHER = "82000000-0000-4000-8000-0000000082b1";
const P = "82000000-0000-4000-8000-0000000082a2";
const P_OTHER = "82000000-0000-4000-8000-0000000082b2";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };

const MANAGER_EMAIL = "q82e-manager@pmc.example.test";

let connection: fixtureDb.Connection;
const users = { manager: 0, reader: 0, clerk: 0 };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@pmc.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"] });
const scope = { tenantId: T, projectId: P };
const asBase64 = (bytes: Buffer) => bytes.toString("base64");

async function sheet(headers: string[], data: unknown[][]) {
  return asBase64(await buildSpreadsheet({ sheetName: "data", headers, rows: data, format: "xlsx" }));
}

async function count(table: string) {
  const [rows] = await connection.query<{ n: number }[]>(`SELECT COUNT(*) AS n FROM ${table} WHERE tenantId = ?`, [T]);
  return Number(rows[0].n);
}

async function clear() {
  const t = [T, T_OTHER];
  await connection.query("DELETE FROM audit_logs WHERE tenantId IN (?, ?)", t);
  for (const table of ["subcontract_work_confirmation_lines", "subcontract_work_confirmations", "subcontract_contracts"]) await connection.query(`DELETE FROM ${table} WHERE tenantId IN (?, ?)`, t);
  for (const table of ["pmc_qc_receipt_events", "pmc_qc_receipts", "pmc_unit_activity_history", "pmc_inspection_steps", "pmc_inspection_request_units", "pmc_inspection_requests", "pmc_unit_activity_progress", "pmc_baselines", "pmc_status_factors", "pmc_verification_statuses", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "pmc_units", "pmc_blocks", "pmc_zones"]) await connection.query(`DELETE FROM ${table} WHERE tenantId IN (?, ?)`, t);
  await connection.query("DELETE mr FROM membership_roles mr INNER JOIN roles r ON r.id = mr.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM roles WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM memberships WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM tenant_entitlements WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM subscriptions WHERE tenantId IN (?, ?)", t);
  await connection.query("DELETE FROM projects WHERE id IN (?, ?)", [P, P_OTHER]);
  await connection.query("DELETE FROM companies WHERE id IN (?, ?)", t);
  await connection.query("DELETE FROM users WHERE openId IN ('q82e-manager','q82e-reader','q82e-clerk')");
}


describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-82: the entries table — delete and edit as reverse saves, on a real database", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('q82e-manager','Entries Manager', ?, 'user'),('q82e-reader','Entries Reader','q82e-reader@pmc.example.test','user'),('q82e-clerk','Entries Clerk','q82e-clerk@pmc.example.test','user')", [MANAGER_EMAIL]);
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'q82e-%'");
    for (const key of ["manager", "reader", "clerk"] as const) users[key] = rows.find(r => r.openId === `q82e-${key}`)!.id;
    await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, 'Q82 Entries Tenant', 'q82e-a'), (?, 'Q82 Entries Other', 'q82e-b')", [T, T_OTHER]);
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'Q82-A', 'Entries project', 'villas', 'SAR', 'active'), (?, ?, 'Q82-B', 'Other project', 'villas', 'SAR', 'active')", [P, T, P_OTHER, T_OTHER]);
    await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES ('q82e-sub-a', ?, 'ALL-IN-ONE', 'active', NOW()), ('q82e-sub-b', ?, 'ALL-IN-ONE', 'active', NOW())", [T, T_OTHER]);
    await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES ('q82e-ent-a', ?, 'q82e-sub-a', 'PROJECT', true, NOW()), ('q82e-ent-b', ?, 'q82e-sub-b', 'PROJECT', true, NOW())", [T, T_OTHER]);
    for (const [pid, code] of [["q82e-perm-read", "project.pmc.read"], ["q82e-perm-update", "project.pmc.update"], ["q82e-perm-manage", "project.pmc.manage"], ["q82e-perm-pm", "project.manage"]]) await connection.query("INSERT IGNORE INTO permissions (id, code, name, productCode) VALUES (?, ?, ?, 'PROJECT')", [pid, code, code]);
    const [permissions] = await connection.query<{ id: string; code: string }[]>("SELECT id, code FROM permissions WHERE code IN ('project.pmc.read','project.pmc.update','project.pmc.manage','project.manage')");
    const perm = (code: string) => permissions.find(p => p.code === code)!.id;
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('q82e-role-manager', ?, 'Q82E_MANAGER','Manager','PROJECT'), ('q82e-role-reader', ?, 'Q82E_READER','Reader','PROJECT'), ('q82e-role-clerk', ?, 'Q82E_CLERK','Clerk','PROJECT')", [T, T, T]);
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) VALUES ('q82e-role-manager', ?),('q82e-role-manager', ?),('q82e-role-manager', ?),('q82e-role-manager', ?),('q82e-role-reader', ?),('q82e-role-clerk', ?),('q82e-role-clerk', ?)",
      [perm("project.pmc.read"), perm("project.pmc.update"), perm("project.pmc.manage"), perm("project.manage"), perm("project.pmc.read"), perm("project.pmc.read"), perm("project.pmc.update")]);
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('q82e-m-manager', ?, ?, 'active'),('q82e-m-reader', ?, ?, 'active'),('q82e-m-clerk', ?, ?, 'active')", [T, users.manager, T, users.reader, T, users.clerk]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('q82e-mr-manager','q82e-m-manager','q82e-role-manager','company'),('q82e-mr-reader','q82e-m-reader','q82e-role-reader','company'),('q82e-mr-clerk','q82e-m-clerk','q82e-role-clerk','company')");
    const importFile = async (kind: "locations" | "catalog", base64: string) => { const report = await manager().pmc.analyzeImport({ ...scope, kind, format: "xlsx", base64 }); expect(report.errorCount).toBe(0); await manager().pmc.confirmImport({ ...scope, kind, format: "xlsx", base64, approvedHash: report.fileHash }); };
    await importFile("locations", await sheet(["Zone", "Block", "Unit", "Model"], [["Z1", "B1", 1, "A"], ["Z1", "B1", 2, "A"], ["Z1", "B2", 3, "B"], ["Z1", "B2", 4, "B"]]));
    await importFile("catalog", await sheet(["Model", "Group", "Stage", "Activity", "Activity name", "Weight"], ["A", "B"].flatMap(model => [[model, "03 Concrete", "S1", "FOOT", "Footings", 40], [model, "09 Finishes", "S2", "PAINT", "Paint", 60]])));
  }, 60_000);

  afterAll(async () => { await clear(); await connection.end(); });

  const manager = () => callerFor(users.manager, "q82e-manager");
  const clerk = () => callerFor(users.clerk, "q82e-clerk");
  const reader = () => callerFor(users.reader, "q82e-reader");
  const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const statusOf = async (unitNumber: number, activity: string) => {
    const [rows] = await connection.query<{ status: string }[]>("SELECT p.status FROM pmc_unit_activity_progress p JOIN pmc_units u ON u.id = p.unitId JOIN pmc_activity_definitions d ON d.id = p.activityDefinitionId WHERE p.tenantId = ? AND u.unitNumber = ? AND d.code = ?", [T, unitNumber, activity]);
    return rows[0]?.status ?? null;
  };
  const audits = async (action: string) => (await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM audit_logs WHERE tenantId = ? AND action = ?", [T, action]))[0][0].n;
  const writes = async () => (await count("pmc_unit_activity_history")) + (await audits("pmc.entries_reversed")) + (await audits("pmc.entry_edited"));
  const entryOf = async (villa: string, activityCode: string) => (await manager().pmc.entries({ ...scope, villa, activityCode })).entries[0];
  const footPct = async (unitNumber: number) => (await manager().pmc.progress(scope)).units.find(unit => unit.unitNumber === unitNumber)!.progressPercent;

  it("POSITIVE: the table lists one row per change with person, villa, activity, before → after; «delete» of a row puts the cell back exactly, by a reverse save with its audit row, and the progress follows", async () => {
    await manager().pmc.updateProgress({ ...scope, activityCode: "FOOT", villas: ["1"], status: "IN_PROGRESS", date: today });
    await manager().pmc.updateProgress({ ...scope, activityCode: "FOOT", villas: ["1", "2"], status: "COMPLETE", date: today });
    const list = await manager().pmc.entries(scope);
    expect(list.manager).toBe(true);
    const latest1 = list.entries.find(entry => entry.villa === "1")!;
    expect(latest1).toMatchObject({ activityCode: "FOOT", from: "IN_PROGRESS", to: "COMPLETE", source: "manual", byName: "Entries Manager", latest: true, canChange: true, reversed: false });
    expect(list.entries.filter(entry => entry.villa === "1").map(entry => entry.latest)).toEqual([true, false]);
    const pctBefore = await footPct(1);
    const historyBefore = await count("pmc_unit_activity_history");
    const preview = await manager().pmc.reverseEntries({ ...scope, ids: [latest1.id], dryRun: true });
    expect(preview).toEqual({ entries: 1, cells: 1, villas: 1, written: false });
    expect(await count("pmc_unit_activity_history")).toBe(historyBefore); // the preview writes nothing
    expect(await manager().pmc.reverseEntries({ ...scope, ids: [latest1.id] })).toEqual({ entries: 1, cells: 1, villas: 1, written: true });
    expect([await statusOf(1, "FOOT"), await statusOf(2, "FOOT")]).toEqual(["IN_PROGRESS", "COMPLETE"]);
    expect(await footPct(1)).toBeLessThan(pctBefore);
    expect(await count("pmc_unit_activity_history")).toBe(historyBefore + 1); // the original stays, a reverse row is added
    expect(await audits("pmc.entries_reversed")).toBe(1);
    const after = await manager().pmc.entries({ ...scope, villa: "1" });
    expect(after.entries.find(entry => entry.id === latest1.id)).toMatchObject({ reversed: true, canChange: false });
  });

  it("POSITIVE: several rows at once, newest first — a cell created by its first entry goes back to «not started»; «edit» changes the status by a new save with its audit row", async () => {
    await manager().pmc.updateProgress({ ...scope, activityCode: "PAINT", villas: ["3"], status: "IN_PROGRESS", date: today });
    await manager().pmc.updateProgress({ ...scope, activityCode: "PAINT", villas: ["3"], status: "COMPLETE", date: today });
    const rows = (await manager().pmc.entries({ ...scope, villa: "3", activityCode: "PAINT" })).entries;
    expect(rows).toHaveLength(2);
    expect(await manager().pmc.reverseEntries({ ...scope, ids: rows.map(row => row.id) })).toMatchObject({ entries: 2, cells: 1, written: true });
    expect(await statusOf(3, "PAINT")).toBe("NOT_STARTED");
    await manager().pmc.updateProgress({ ...scope, activityCode: "PAINT", villas: ["4"], status: "IN_PROGRESS", date: today });
    const row = await entryOf("4", "PAINT");
    expect(await manager().pmc.editEntry({ ...scope, id: row.id, status: "COMPLETE" })).toEqual({ id: row.id, from: "IN_PROGRESS", to: "COMPLETE" });
    expect(await statusOf(4, "PAINT")).toBe("COMPLETE");
    expect(await audits("pmc.entry_edited")).toBe(1);
  });

  it("NEGATIVE: not the cell's latest change, already reversed, same status — each refused with the villas named and nothing written", async () => {
    await manager().pmc.updateProgress({ ...scope, activityCode: "FOOT", villas: ["4"], status: "IN_PROGRESS", date: today });
    await manager().pmc.updateProgress({ ...scope, activityCode: "FOOT", villas: ["4"], status: "COMPLETE", date: today });
    const [newest, older] = (await manager().pmc.entries({ ...scope, villa: "4", activityCode: "FOOT" })).entries;
    let before = await writes();
    const notLatest = await manager().pmc.reverseEntries({ ...scope, ids: [older.id] }).then(() => null, (error: { message: string; cause?: { villas?: string[] } }) => error);
    expect(notLatest?.message).toBe("PROJECT_OS_ENTRY_NOT_LATEST");
    expect(notLatest?.cause?.villas).toEqual(["4"]);
    expect(await code(manager().pmc.editEntry({ ...scope, id: newest.id, status: "COMPLETE" }))).toBe("PROJECT_OS_ENTRY_SAME_STATUS");
    expect(await writes()).toBe(before);
    await manager().pmc.reverseEntries({ ...scope, ids: [newest.id] });
    before = await writes();
    expect(await code(manager().pmc.reverseEntries({ ...scope, ids: [newest.id] }))).toBe("PROJECT_OS_ENTRY_ALREADY_REVERSED");
    expect(await code(manager().pmc.editEntry({ ...scope, id: newest.id, status: "UNDER_REVIEW" }))).toBe("PROJECT_OS_ENTRY_ALREADY_REVERSED");
    expect(await writes()).toBe(before);
  });

  it("NEGATIVE (review on #647): two entries of one cell reversed together keep their order — the reverse of the older entry is the cell's latest change; reversing the other reverse is refused, nothing written", async () => {
    await manager().pmc.updateProgress({ ...scope, activityCode: "PAINT", villas: ["2"], status: "IN_PROGRESS", date: today });
    await manager().pmc.updateProgress({ ...scope, activityCode: "PAINT", villas: ["2"], status: "COMPLETE", date: today });
    const [newer, older] = (await manager().pmc.entries({ ...scope, villa: "2", activityCode: "PAINT" })).entries;
    await manager().pmc.reverseEntries({ ...scope, ids: [newer.id, older.id] });
    expect(await statusOf(2, "PAINT")).toBe("NOT_STARTED");
    const rows = (await manager().pmc.entries({ ...scope, villa: "2", activityCode: "PAINT" })).entries;
    const reverseOfNewer = rows.find(row => row.note === `reverse ${newer.id}`)!;
    const reverseOfOlder = rows.find(row => row.note === `reverse ${older.id}`)!;
    expect(new Date(reverseOfOlder.at).getTime()).toBeGreaterThan(new Date(reverseOfNewer.at).getTime());
    expect(rows.filter(row => row.latest).map(row => row.id)).toEqual([reverseOfOlder.id]);
    expect(reverseOfNewer).toMatchObject({ latest: false, canChange: false });
    const before = await writes();
    expect(await code(manager().pmc.reverseEntries({ ...scope, ids: [reverseOfNewer.id] }))).toBe("PROJECT_OS_ENTRY_NOT_LATEST");
    expect(await code(manager().pmc.editEntry({ ...scope, id: reverseOfNewer.id, status: "COMPLETE" }))).toBe("PROJECT_OS_ENTRY_NOT_LATEST");
    expect(await writes()).toBe(before);
    expect(await statusOf(2, "PAINT")).toBe("NOT_STARTED");
    // the latest reverse may itself be reversed: the cell goes back to the status before it
    await manager().pmc.reverseEntries({ ...scope, ids: [reverseOfOlder.id] });
    expect(await statusOf(2, "PAINT")).toBe("IN_PROGRESS");
  });

  it("PERMISSIONS: a clerk changes only their own rows of the last 24 hours, never another person's; a reader changes nothing — refused by the server, nothing written", async () => {
    await clerk().pmc.updateProgress({ ...scope, activityCode: "FOOT", villas: ["3"], status: "IN_PROGRESS", date: today });
    const own = await entryOf("3", "FOOT");
    const clerkView = await clerk().pmc.entries({ ...scope, villa: "3", activityCode: "FOOT" });
    expect(clerkView.manager).toBe(false);
    expect(clerkView.entries[0].canChange).toBe(true);
    await manager().pmc.updateProgress({ ...scope, activityCode: "PAINT", villas: ["1"], status: "IN_PROGRESS", date: today });
    const managers = await entryOf("1", "PAINT");
    expect((await clerk().pmc.entries({ ...scope, villa: "1", activityCode: "PAINT" })).entries[0].canChange).toBe(false);
    const before = await writes();
    expect(await code(clerk().pmc.reverseEntries({ ...scope, ids: [managers.id] }))).toBe("PROJECT_OS_ENTRY_NOT_YOURS");
    expect(await code(clerk().pmc.editEntry({ ...scope, id: managers.id, status: "COMPLETE" }))).toBe("PROJECT_OS_ENTRY_NOT_YOURS");
    expect(await code(reader().pmc.reverseEntries({ ...scope, ids: [own.id] }))).toMatch(/PERMISSION_DENIED|FEATURE/);
    expect(await writes()).toBe(before);
    // older than 24 hours: no longer the clerk's to change; the manager still may
    await connection.query("UPDATE pmc_unit_activity_history SET changedAt = NOW() - interval '25 hours' WHERE id = ?", [own.id]);
    expect(await code(clerk().pmc.reverseEntries({ ...scope, ids: [own.id] }))).toBe("PROJECT_OS_ENTRY_NOT_YOURS");
    expect(await writes()).toBe(before);
    expect(await manager().pmc.reverseEntries({ ...scope, ids: [own.id] })).toMatchObject({ written: true });
    expect(await statusOf(3, "FOOT")).toBe("NOT_STARTED");
  });

  it("ISOLATION: another company's or project's scope does not see or change these rows", async () => {
    await manager().pmc.updateProgress({ ...scope, activityCode: "FOOT", villas: ["2"], status: "IN_PROGRESS", date: today });
    const row = await entryOf("2", "FOOT");
    const before = await writes();
    expect(await code(manager().pmc.entries({ tenantId: T_OTHER, projectId: P_OTHER }))).not.toBe("no error");
    expect(await code(manager().pmc.reverseEntries({ tenantId: T_OTHER, projectId: P_OTHER, ids: [row.id] }))).not.toBe("no error");
    expect(await code(manager().pmc.reverseEntries({ tenantId: T, projectId: P_OTHER, ids: [row.id] }))).not.toBe("no error");
    expect(await writes()).toBe(before);
    expect(await statusOf(2, "FOOT")).toBe("IN_PROGRESS");
  });
});
