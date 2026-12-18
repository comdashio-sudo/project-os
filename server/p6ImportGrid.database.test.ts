import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { appRouter } from "./routers";
import { startFakeS3, type FakeS3 } from "./testing/fakeS3";
import { buildP6Xer, P6_COUNTS } from "./domain/smartImport/p6Fixture";

// Q-66 (I68, the limit left by #632): a Primavera file uploaded from the P6 card has a review table BEFORE it is confirmed — its activities as the P6
// importer reads them, a page at a time, with a search — and nothing is written by reading it. Who may not import the schedule, and another company, read
// nothing. Synthetic file only.
const T = "7c830000-0000-4000-8000-0000000000a1";
const P = "7c830000-0000-4000-8000-0000000000a2";
const T2 = "7c830000-0000-4000-8000-0000000000b1";
const P2 = "7c830000-0000-4000-8000-0000000000b2";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
let connection: fixtureDb.Connection; let s3: FakeS3;
const users = { planner: 0, reader: 0, outsider: 0 };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@p6g.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() } } as unknown as TrpcContext);
const scope = { tenantId: T, projectId: P };
const count = async (table: string) => Number(((await connection.query<any[]>(`SELECT COUNT(*) AS n FROM ${table} WHERE tenantId = ?`, [T]))[0] as Array<{ n: number }>)[0].n);

async function clear() {
  for (const tenant of [T, T2]) {
    await connection.query("DELETE FROM audit_logs WHERE tenantId = ?", [tenant]);
    for (const table of ["data_import_sources", "data_imports", "activities", "wbs_items"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [tenant]);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN roles r ON r.id = mr.roleId WHERE r.tenantId = ?", [tenant]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [tenant]);
    for (const table of ["roles", "memberships", "tenant_entitlements", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [tenant]);
    await connection.query("DELETE FROM companies WHERE id = ?", [tenant]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'p6g-%'");
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-66: the P6 card's review table before confirming, on a real database", () => {
  beforeAll(async () => {
    s3 = await startFakeS3();
    Object.assign(ENV, { storageS3Endpoint: s3.endpoint, storageS3Region: "local", storageS3AccessKeyId: "AKIALOCALTEST", storageS3SecretAccessKey: "local-test-only-secret", storageBucket: s3.bucket });
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!); await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('p6g-planner','Planner','p6g-planner@p6g.example.test','user'),('p6g-reader','Reader','p6g-reader@p6g.example.test','user'),('p6g-outsider','Outsider','p6g-outsider@p6g.example.test','user')");
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'p6g-%'");
    const idOf = (openId: string) => rows.find(row => row.openId === openId)!.id;
    users.planner = idOf("p6g-planner"); users.reader = idOf("p6g-reader"); users.outsider = idOf("p6g-outsider");
    for (const [tenant, slug] of [[T, "p6g-tenant"], [T2, "p6g-other"]] as const) await connection.query("INSERT INTO companies (id, legalName, slug) VALUES (?, ?, ?)", [tenant, slug, slug]);
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'P6G-A', 'P6 grid project', 'villas', 'SAR', 'active'), (?, ?, 'P6G-B', 'Other project', 'villas', 'SAR', 'active')", [P, T, P2, T2]);
    for (const [tenant, tag] of [[T, "a"], [T2, "b"]] as const) {
      await connection.query("INSERT INTO subscriptions (id, tenantId, packageCode, status, startsAt) VALUES (?, ?, 'ALL-IN-ONE', 'active', NOW())", [`p6g-sub-${tag}`, tenant]);
      await connection.query("INSERT INTO tenant_entitlements (id, tenantId, subscriptionId, productCode, active, startsAt) VALUES (?, ?, ?, 'PROJECT', true, NOW())", [`p6g-ent-${tag}`, tenant, `p6g-sub-${tag}`]);
    }
    for (const code of ["project.read", "project.schedule.manage"]) await connection.query("INSERT IGNORE INTO permissions (id, code, name, productCode) VALUES (UUID(), ?, ?, 'PROJECT')", [code, code]);
    await connection.query("INSERT INTO roles (id, tenantId, code, name, productCode) VALUES ('p6g-r-planner', ?, 'P6G_PLANNER','Planner','PROJECT'), ('p6g-r-reader', ?, 'P6G_READER','Reader','PROJECT'), ('p6g-r-outsider', ?, 'P6G_OUT','Outsider','PROJECT')", [T, T, T2]);
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'p6g-r-planner', id FROM permissions WHERE code IN ('project.read','project.schedule.manage')");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'p6g-r-reader', id FROM permissions WHERE code = 'project.read'");
    await connection.query("INSERT INTO role_permissions (roleId, permissionId) SELECT 'p6g-r-outsider', id FROM permissions WHERE code IN ('project.read','project.schedule.manage')");
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status) VALUES ('p6g-m-planner', ?, ?, 'active'), ('p6g-m-reader', ?, ?, 'active'), ('p6g-m-outsider', ?, ?, 'active')", [T, users.planner, T, users.reader, T2, users.outsider]);
    await connection.query("INSERT INTO membership_roles (id, membershipId, roleId, scopeType) VALUES ('p6g-mr-planner','p6g-m-planner','p6g-r-planner','company'),('p6g-mr-reader','p6g-m-reader','p6g-r-reader','company'),('p6g-mr-outsider','p6g-m-outsider','p6g-r-outsider','company')");
  }, 60_000);
  afterAll(async () => { await clear(); await connection.end(); await s3.close(); });

  it("the uploaded file's activities, as the P6 importer reads them, a page at a time with a search — and nothing is written by reading them", async () => {
    const planner = callerFor(users.planner, "p6g-planner");
    const file = buildP6Xer({});
    const target = await planner.smartImport.createUpload({ ...scope, fileName: "schedule.xer" });
    expect((await fetch(target.uploadUrl, { method: "PUT", headers: target.headers, body: Buffer.from(file.bytes) })).ok).toBe(true);
    const before = { imports: await count("data_imports"), activities: await count("activities") };

    const first = await planner.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey });
    expect(first).toMatchObject({ total: P6_COUNTS.activities, wbs: P6_COUNTS.wbs, shownTotal: P6_COUNTS.activities, offset: 0, pageSize: 200 });
    expect(first.rows).toHaveLength(200);
    expect(first.rows.map(row => row.code)).toEqual(file.truth.activityCodes.slice(0, 200));
    expect(first.rows[0]).toMatchObject({ row: 1, plannedStart: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), plannedFinish: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    const second = await planner.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey, offset: 200 });
    expect(second.rows[0]!.row).toBe(201);
    // a search by an activity's code finds it; a search that matches nothing finds nothing (and says so by its count)
    const one = file.truth.activityCodes[300]!;
    const searched = await planner.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey, search: one });
    expect(searched.rows.map(row => row.code)).toContain(one);
    expect((await planner.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey, search: "no such activity zz" })).shownTotal).toBe(0);
    expect({ imports: await count("data_imports"), activities: await count("activities") }).toEqual(before); // reading writes nothing

    // NEGATIVE: a reader (no schedule import), another company's planner with this key or naming his own company, and a key outside this project — refused
    await expect(callerFor(users.reader, "p6g-reader").smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey })).rejects.toThrow("PROJECT_OS_PERMISSION_DENIED");
    const outsider = callerFor(users.outsider, "p6g-outsider");
    await expect(outsider.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey })).rejects.toThrow();
    await expect(outsider.smartImport.p6Grid({ tenantId: T2, projectId: P2, uploadKey: target.uploadKey })).rejects.toThrow("PROJECT_OS_IMPORT_UPLOAD_KEY_INVALID");
    await expect(planner.smartImport.p6Grid({ ...scope, uploadKey: `${target.uploadKey}/../../x` })).rejects.toThrow("PROJECT_OS_IMPORT_UPLOAD_KEY_INVALID");
  });

  it("sorts on the server: the whole file (after the search) is ordered before a page is cut, ties keep the file's row order, an unknown key is refused", async () => {
    const planner = callerFor(users.planner, "p6g-planner");
    const file = buildP6Xer({});
    const target = await planner.smartImport.createUpload({ ...scope, fileName: "sorted.xer" });
    expect((await fetch(target.uploadUrl, { method: "PUT", headers: target.headers, body: Buffer.from(file.bytes) })).ok).toBe(true);
    const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
    const expected = [...file.truth.activityCodes].sort((a, b) => collator.compare(b, a)); // codes are unique in the fixture
    const first = await planner.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey, sort: { key: "code", direction: "desc" } });
    expect(first.rows.map(row => row.code)).toEqual(expected.slice(0, 200));
    const second = await planner.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey, offset: 200, sort: { key: "code", direction: "desc" } });
    expect(second.rows.map(row => row.code)).toEqual(expected.slice(200, 400)); // the next page of the SAME sorted list
    // ties (many activities share a status) keep the file's order: within one status the row numbers rise
    const byStatus = await planner.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey, sort: { key: "status", direction: "asc" } });
    const statuses = byStatus.rows.map(row => row.status);
    expect([...statuses].sort(collator.compare)).toEqual(statuses);
    for (let i = 1; i < byStatus.rows.length; i++) if (byStatus.rows[i]!.status === byStatus.rows[i - 1]!.status) expect(byStatus.rows[i]!.row).toBeGreaterThan(byStatus.rows[i - 1]!.row);
    expect((await planner.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey, sort: { key: "status", direction: "asc" } })).rows).toEqual(byStatus.rows); // stable across requests
    // NEGATIVE: a key outside the list, a direction outside asc/desc, or an extra field is refused before any read; the company check is unchanged
    await expect(planner.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey, sort: { key: "tenantId", direction: "asc" } as never })).rejects.toThrow();
    await expect(planner.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey, sort: { key: "code", direction: "sideways" } as never })).rejects.toThrow();
    await expect(planner.smartImport.p6Grid({ ...scope, uploadKey: target.uploadKey, sort: { key: "code", direction: "asc", sql: "1" } as never })).rejects.toThrow();
    await expect(callerFor(users.outsider, "p6g-outsider").smartImport.p6Grid({ tenantId: T2, projectId: P2, uploadKey: target.uploadKey, sort: { key: "code", direction: "asc" } })).rejects.toThrow("PROJECT_OS_IMPORT_UPLOAD_KEY_INVALID");
  });
});
