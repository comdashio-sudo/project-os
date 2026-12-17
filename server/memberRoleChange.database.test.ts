import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// Owner's order 15-12 on a real database, through the real router, as the restricted application role: a member's role on a project changes to another in one
// step (projects.team.changeRole), and several people hold the same role on the same project. Positive, negative and the audit row. Synthetic data only.
const SLUG = "member-role-change";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@rc.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const A = "a5000000-0000-4000-8000-000000000001";
const B = "a5000000-0000-4000-8000-000000000002";
const KEYS = ["owner", "pm1", "pm2", "elsewhere"] as const;
type Key = (typeof KEYS)[number];
const ids = {} as Record<Key, number>;
const callers = {} as Record<Key, ReturnType<typeof callerFor>>;
let connection: fixtureDb.Connection;
let tenantId = "";
const roleIds: Record<string, string> = {};

async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug = ?", [SLUG]);
  for (const { id } of companies) {
    for (const table of ["project_report_approvers", "audit_logs", "membership_invitations"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    await connection.query("DELETE FROM roles WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM memberships WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM tenant_entitlements WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM subscriptions WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM projects WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'rc-%'");
}
const team = (projectId: string) => callers.owner.projects.team.list({ tenantId, projectId });
const assignmentOf = async (key: Key, projectId = A) => (await team(projectId)).find(person => person.userId === ids[key])!.roles[0]!;

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("changing a member's role, and one role held by several people (owner's order 15-12)", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${KEYS.map(() => "(?, ?, ?, 'user')").join(",")}`, KEYS.flatMap(key => [`rc-${key}`, `RC ${key}`, `rc-${key}@rc.example.test`]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'rc-%'");
    for (const key of KEYS) { ids[key] = rows.find(row => row.openId === `rc-${key}`)!.id; callers[key] = callerFor(ids[key], `rc-${key}`); }
    ({ tenantId } = await callers.owner.tenant.create({ legalName: "Role Change Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'RC-A', 'Role change A', 'villas', 'SAR', 'active'), (?, ?, 'RC-B', 'Role change B', 'villas', 'SAR', 'active')", [A, tenantId, B, tenantId]);
    const [roles] = await connection.query<{ id: string; code: string }[]>("SELECT id, code FROM roles WHERE tenantId = ?", [tenantId]);
    for (const role of roles) roleIds[role.code] = role.id;
    // two people with the SAME role on the same project, and a third with it on another project
    for (const key of ["pm1", "pm2"] as const) await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids[key], roleId: roleIds.PROJECT_MANAGER!, scopeType: "project", scopeId: A });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.elsewhere, roleId: roleIds.PROJECT_MANAGER!, scopeType: "project", scopeId: B });
    await connection.query("UPDATE memberships SET status = 'active' WHERE tenantId = ?", [tenantId]);
  });
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } });

  it("several people hold the same role on the same project", async () => {
    const managers = (await team(A)).filter(person => person.roles.some(role => role.code === "PROJECT_MANAGER")).map(person => person.userId).sort();
    expect(managers).toEqual([ids.pm1, ids.pm2].sort());
  });

  it("the company manager changes one of them to project planning engineer, in place, with one audit row; the other keeps his role", async () => {
    const before = await assignmentOf("pm1");
    const result = await callers.owner.projects.team.changeRole({ tenantId, projectId: A, assignmentId: before.assignmentId, roleId: roleIds.PROJECT_PLANNING_ENGINEER! });
    expect(result).toMatchObject({ assignmentId: before.assignmentId, roleId: roleIds.PROJECT_PLANNING_ENGINEER, scopeType: "project" });
    const after = await team(A);
    expect(after.find(person => person.userId === ids.pm1)!.roles).toEqual([expect.objectContaining({ assignmentId: before.assignmentId, code: "PROJECT_PLANNING_ENGINEER", scope: "project" })]);
    expect(after.find(person => person.userId === ids.pm2)!.roles).toEqual([expect.objectContaining({ code: "PROJECT_MANAGER" })]);
    const [audit] = await connection.query<{ metadata: string }[]>("SELECT metadata FROM audit_logs WHERE tenantId = ? AND action = 'tenant.membership_role_changed' AND entityId = ?", [tenantId, before.assignmentId]);
    expect(audit).toHaveLength(1);
    expect(JSON.parse(String((audit as Array<{ metadata: string }>)[0]!.metadata))).toMatchObject({ fromRoleId: roleIds.PROJECT_MANAGER, toRoleId: roleIds.PROJECT_PLANNING_ENGINEER, toScopeType: "project", toScopeId: A });
  });

  it("refuses, and changes nothing: the same role again, a project manager (not the company manager), the owner's own row, an assignment on another project, an unknown role", async () => {
    const pm2 = await assignmentOf("pm2");
    expect(await code(callers.owner.projects.team.changeRole({ tenantId, projectId: A, assignmentId: pm2.assignmentId, roleId: roleIds.PROJECT_MANAGER! }))).toBe("PROJECT_OS_ROLE_ASSIGNMENT_EXISTS");
    expect(await code(callers.pm2.projects.team.changeRole({ tenantId, projectId: A, assignmentId: (await assignmentOf("pm1")).assignmentId, roleId: roleIds.SITE_ENGINEER! }))).not.toBe("no error");
    const owner = (await team(A)).find(person => person.userId === ids.owner)!.roles[0]!;
    expect(await code(callers.owner.projects.team.changeRole({ tenantId, projectId: A, assignmentId: owner.assignmentId, roleId: roleIds.SITE_ENGINEER! }))).toBe("PROJECT_OS_SELF_PRIVILEGE_CHANGE_FORBIDDEN");
    const elsewhere = await assignmentOf("elsewhere", B);
    expect(await code(callers.owner.projects.team.changeRole({ tenantId, projectId: A, assignmentId: elsewhere.assignmentId, roleId: roleIds.SITE_ENGINEER! }))).toBe("PROJECT_OS_ROLE_ASSIGNMENT_NOT_FOUND");
    expect(await code(callers.owner.projects.team.changeRole({ tenantId, projectId: A, assignmentId: pm2.assignmentId, roleId: "a5000000-0000-4000-8000-0000000000ff" }))).toBe("PROJECT_OS_ROLE_NOT_FOUND");
    expect((await assignmentOf("pm2")).code).toBe("PROJECT_MANAGER");
    expect((await assignmentOf("elsewhere", B)).code).toBe("PROJECT_MANAGER");
  });
});
