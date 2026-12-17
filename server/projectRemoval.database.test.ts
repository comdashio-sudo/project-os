import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// Owner's order 05-12 22:57 (3): the platform owner removes a project from the company's list and restores it; nothing is deleted. Real database, the real router,
// the restricted application role. Synthetic data only (*.example.test).
const SLUG = "proj-removal";
const A = "c9100000-0000-4000-8000-00000000000a";
const B = "c9100000-0000-4000-8000-00000000000b";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
let connection: fixtureDb.Connection; let tenantId = ""; let otherTenantId = "";
const ids = {} as Record<"platform" | "owner" | "outsider", number>;
const caller = (key: keyof typeof ids) => appRouter.createCaller({ mfaVerified: true, user: { id: ids[key], openId: `pr-${key}`, name: key, email: `pr-${key}@removal.example.test`, loginMethod: "test", role: key === "platform" ? "admin" : "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const n = async (sql: string, params: unknown[]) => Number(((await connection.query<any[]>(sql, params))[0] as Array<{ n: number }>)[0].n);

async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug LIKE ?", [`${SLUG}%`]);
  for (const { id } of companies) {
    for (const table of ["pmc_units", "pmc_blocks", "pmc_zones", "audit_logs"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'pr-%'");
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("removing a project from the list and restoring it (platform owner only)", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('pr-platform', 'platform', 'pr-platform@removal.example.test', 'admin'), ('pr-owner', 'owner', 'pr-owner@removal.example.test', 'user'), ('pr-outsider', 'outsider', 'pr-outsider@removal.example.test', 'user')");
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'pr-%'");
    for (const key of ["platform", "owner", "outsider"] as const) ids[key] = rows.find(row => row.openId === `pr-${key}`)!.id;
    ({ tenantId } = await caller("owner").tenant.create({ legalName: "Removal Test Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    ({ tenantId: otherTenantId } = await caller("outsider").tenant.create({ legalName: "Other Removal Co.", slug: `${SLUG}-other`, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'OLD-1', 'Old demo project (example)', 'villas', 'SAR', 'active'), (?, ?, 'NEW-1', 'New project (example)', 'villas', 'SAR', 'active')", [A, tenantId, B, tenantId]);
    await connection.query("INSERT INTO pmc_zones (id, tenantId, projectId, code, name) VALUES ('c9100000-0000-4000-8000-0000000000z1', ?, ?, 'Z1', 'Zone (example)')", [tenantId, A]);
    await connection.query("INSERT INTO pmc_blocks (id, tenantId, projectId, zoneId, code, name) VALUES ('c9100000-0000-4000-8000-0000000000b1', ?, ?, 'c9100000-0000-4000-8000-0000000000z1', 'B1', 'Block (example)')", [tenantId, A]);
    for (let u = 1; u <= 3; u++) await connection.query("INSERT INTO pmc_units (id, tenantId, projectId, blockId, unitNumber, modelCode) VALUES (?, ?, ?, 'c9100000-0000-4000-8000-0000000000b1', ?, 'A')", [`c9100000-0000-4000-8000-00000000010${u}`, tenantId, A, u]);
  }, 60_000);
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } });

  const listed = async () => (await caller("owner").projects.list({ tenantId })).map(project => project.id).sort();

  it("NEGATIVE: the company's own owner (not the platform owner) can neither preview, remove, list nor restore — the server refuses, nothing changes", async () => {
    expect(await code(caller("owner").projects.removal.preview({ tenantId, projectId: A }))).toBe("PROJECT_OS_PLATFORM_OWNER_ONLY");
    expect(await code(caller("owner").projects.removal.remove({ tenantId, projectId: A, typedName: "Old demo project (example)" }))).toBe("PROJECT_OS_PLATFORM_OWNER_ONLY");
    expect(await code(caller("owner").projects.removal.removed({ tenantId }))).toBe("PROJECT_OS_PLATFORM_OWNER_ONLY");
    expect(await code(caller("owner").projects.removal.restore({ tenantId, projectId: A }))).toBe("PROJECT_OS_PLATFORM_OWNER_ONLY");
    expect(await listed()).toEqual([A, B].sort());
  });

  it("the preview names the project (name, code, id, company) and what it holds; nothing is deleted", async () => {
    const preview = await caller("platform").projects.removal.preview({ tenantId, projectId: A });
    expect(preview.project).toMatchObject({ id: A, code: "OLD-1", name: "Old demo project (example)", companyName: "Removal Test Co.", removedAt: null });
    expect(preview.holds).toMatchObject({ units: 3, cells: 0 });
    expect(preview.deletesNothing).toBe(true);
  });

  it("NEGATIVE: a wrong typed name, or the project id under another company, removes nothing", async () => {
    expect(await code(caller("platform").projects.removal.remove({ tenantId, projectId: A, typedName: "New project (example)" }))).toBe("PROJECT_OS_PROJECT_NAME_MISMATCH");
    expect(await code(caller("platform").projects.removal.remove({ tenantId: otherTenantId, projectId: A, typedName: "Old demo project (example)" }))).toBe("PROJECT_OS_PROJECT_NOT_FOUND");
    expect(await listed()).toEqual([A, B].sort());
  });

  it("remove: the project leaves the company's list (the other stays), its data stays, one audit row; removing again is refused", async () => {
    await caller("platform").projects.removal.remove({ tenantId, projectId: A, typedName: "Old demo project (example)", reason: "replaced by the new project (example)" });
    expect(await listed()).toEqual([B]);
    expect(await n("SELECT COUNT(*) AS n FROM pmc_units WHERE projectId = ?", [A])).toBe(3);
    expect(await n("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ? AND action = 'project.removed' AND entityId = ?", [tenantId, A])).toBe(1);
    expect((await caller("platform").projects.removal.removed({ tenantId })).map(project => project.id)).toEqual([A]);
    expect(await code(caller("platform").projects.removal.remove({ tenantId, projectId: A, typedName: "Old demo project (example)" }))).toBe("PROJECT_OS_PROJECT_ALREADY_REMOVED");
  });

  it("the removed project is CLOSED by its direct link too: its pages refuse even the company's owner; the other project still opens; the platform owner can still preview it", async () => {
    expect(await code(caller("owner").projects.team.list({ tenantId, projectId: A }))).toBe("PROJECT_OS_PROJECT_REMOVED");
    expect(await code(caller("owner").siteReports.list({ tenantId, projectId: A }))).toBe("PROJECT_OS_PROJECT_REMOVED");
    expect(await code(caller("owner").pmc.siteMap({ tenantId, projectId: A }))).toBe("PROJECT_OS_PROJECT_REMOVED");
    expect(await code(caller("owner").projects.team.list({ tenantId, projectId: B }))).toBe("no error");
    expect((await caller("platform").projects.removal.preview({ tenantId, projectId: A })).project.removedAt).not.toBeNull();
  });

  it("restore: the project is back in the list with everything it held, one audit row; restoring again is refused", async () => {
    await caller("platform").projects.removal.restore({ tenantId, projectId: A });
    expect(await listed()).toEqual([A, B].sort());
    expect(await code(caller("owner").projects.team.list({ tenantId, projectId: A }))).toBe("no error");
    expect(await n("SELECT COUNT(*) AS n FROM pmc_units WHERE projectId = ?", [A])).toBe(3);
    expect(await n("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ? AND action = 'project.restored' AND entityId = ?", [tenantId, A])).toBe(1);
    expect(await caller("platform").projects.removal.removed({ tenantId })).toEqual([]);
    expect(await code(caller("platform").projects.removal.restore({ tenantId, projectId: A }))).toBe("PROJECT_OS_PROJECT_NOT_REMOVED");
  });
});
