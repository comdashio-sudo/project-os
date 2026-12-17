import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// Q-80 (2) on a real database, through the real router, as the restricted application role: a manager narrows or widens ONE member's permissions on ONE project.
// A permission taken away is refused by the SERVER (not only hidden); reset gives it back; a manager cannot give what they do not hold, cannot give company,
// invitation or staff codes, cannot touch another project, another company or themselves; each change is one audit row. Fails on the old code: the procedures
// and the table did not exist. Synthetic data only (*.example.test).
const SLUG = "q80b-overrides";
const A = "c8100000-0000-4000-8000-00000000000a";
const B = "c8100000-0000-4000-8000-00000000000b";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@q80b.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const KEYS = ["owner", "manager", "lead", "planner", "outsider"] as const;
type Key = (typeof KEYS)[number];
const ids = {} as Record<Key, number>;
const callers = {} as Record<Key, ReturnType<typeof callerFor>>;
const memberOf = {} as Record<Key, string>;
let connection: fixtureDb.Connection; let tenantId = ""; let otherTenantId = "";
const roleIds: Record<string, string> = {};
const DAY = "2026-11-30";

async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug LIKE ?", [`${SLUG}%`]);
  for (const { id } of companies) {
    await connection.query("DELETE FROM site_daily_report_lines WHERE reportId IN (SELECT id FROM site_daily_reports WHERE tenantId = ?)", [id]).catch(() => undefined);
    for (const table of ["membership_permission_overrides", "site_daily_reports", "email_outbox", "audit_logs", "membership_invitations"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'q80b-%'");
}
const save = (key: Key, projectId: string, grants: string[], revokes: string[], member: Key = "planner") => callers[key].projects.team.permissions.save({ tenantId, projectId, membershipId: memberOf[member], grants, revokes });
const report = (projectId = A) => callers.planner.siteReports.save({ tenantId, projectId, reportDate: DAY, summary: "Planner's day (example)", lines: [] });
async function audits(action: string) {
  const [rows] = await connection.query<{ n: number }[]>("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ? AND action = ? AND entityId = ?", [tenantId, action, memberOf.planner]);
  return Number(rows[0].n);
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("a member's permissions on one project (Q-80 (2))", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${KEYS.map(() => "(?, ?, ?, 'user')").join(",")}`, KEYS.flatMap(key => [`q80b-${key}`, `Q80b ${key}`, `q80b-${key}@q80b.example.test`]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'q80b-%'");
    for (const key of KEYS) { ids[key] = rows.find(row => row.openId === `q80b-${key}`)!.id; callers[key] = callerFor(ids[key], `q80b-${key}`); }
    ({ tenantId } = await callers.owner.tenant.create({ legalName: "Overrides Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    ({ tenantId: otherTenantId } = await callers.outsider.tenant.create({ legalName: "Other Overrides Co.", slug: `${SLUG}-other`, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'Q80B-A', 'Project A', 'villas', 'SAR', 'active'), (?, ?, 'Q80B-B', 'Project B', 'villas', 'SAR', 'active')", [A, tenantId, B, tenantId]);
    await callers.owner.tenant.administration({ tenantId });
    const [roleRows] = await connection.query<{ id: string; code: string }[]>("SELECT id, code FROM roles WHERE tenantId = ?", [tenantId]);
    for (const row of roleRows as Array<{ id: string; code: string }>) roleIds[row.code] = row.id;
    // a lead who may invite on project A but holds nothing else there: the ceiling of what they may give is project.read and project.team.invite
    const lead = await callers.owner.tenant.createRole({ tenantId, code: "Q80B_LEAD", name: "Team lead (example)", productCode: "PROJECT", permissionCodes: ["project.read", "project.team.invite"] });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.manager, roleId: roleIds.PROJECT_MANAGER, scopeType: "project", scopeId: A });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.lead, roleId: lead.id, scopeType: "project", scopeId: A });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.planner, roleId: roleIds.PROJECT_PLANNING_ENGINEER, scopeType: "project", scopeId: A });
    await connection.query("UPDATE memberships SET status = 'active' WHERE tenantId = ?", [tenantId]);
    const [members] = await connection.query<{ id: string; userId: number }[]>("SELECT id, userId FROM memberships WHERE tenantId = ?", [tenantId]);
    for (const key of KEYS) { const row = (members as Array<{ id: string; userId: number }>).find(member => member.userId === ids[key]); if (row) memberOf[key] = row.id; }
  }, 60_000);
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } });

  it("the manager takes the daily report away from the planner on project A: the SERVER refuses it, the summary drops it, one audit row", async () => {
    expect(await code(report())).toBe("no error");
    const after = await save("manager", A, [], ["project.field.manage"]);
    expect(after.revoked).toEqual(["project.field.manage"]);
    expect(after.effective).not.toContain("project.field.manage");
    expect(await code(report())).toBe("PROJECT_OS_PERMISSION_DENIED");
    const summary = await callers.planner.accessSummary.mine({ tenantId });
    expect(summary.denied).toEqual([{ code: "project.field.manage", projectId: A }]);
    expect(await audits("tenant.member_permissions_changed")).toBe(1);
  });

  it("«back to the role» gives it back (audited), and a grant the manager holds opens a permission the role lacks", async () => {
    await callers.manager.projects.team.permissions.reset({ tenantId, projectId: A, membershipId: memberOf.planner });
    expect(await audits("tenant.member_permissions_reset")).toBe(1);
    expect(await code(report())).toBe("no error");
    const widened = await save("manager", A, ["project.rfi.manage"], []);
    expect(widened.granted).toEqual(["project.rfi.manage"]);
    expect(widened.effective).toContain("project.rfi.manage");
    expect((await callers.planner.accessSummary.mine({ tenantId })).permissions).toContain("project.rfi.manage");
  });

  it("Q-80 (3): the read gives the screen what this manager may add (never more than they hold) and the member's change history on this project", async () => {
    const byManager = await callers.manager.projects.team.permissions.get({ tenantId, projectId: A, membershipId: memberOf.planner });
    expect(byManager.grantable).toContain("project.rfi.manage");
    expect(byManager.grantable).not.toContain("project.team.invite");
    expect(byManager.grantable).not.toContain("project.read");
    // the lead holds only project.read and project.team.invite on A: nothing they may add
    expect((await callers.lead.projects.team.permissions.get({ tenantId, projectId: A, membershipId: memberOf.planner })).grantable).toEqual([]);
    expect(byManager.history.map(entry => entry.kind)).toEqual(["changed", "reset", "changed"]);
    expect(byManager.history[0]!.granted).toEqual(["project.rfi.manage"]);
    expect(byManager.history[2]!.revoked).toEqual(["project.field.manage"]);
  });

  it("NEGATIVE: never wider than the manager — a lead cannot give what they lack; nobody gives company, invitation or staff codes; nothing is written", async () => {
    const [before] = await connection.query<{ n: number }[]>("SELECT COUNT(*) AS n FROM membership_permission_overrides WHERE tenantId = ?", [tenantId]);
    expect(await code(save("lead", A, ["project.field.manage"], []))).toBe("PROJECT_OS_PERMISSION_OVERRIDE_EXCEEDS_GRANTOR");
    expect(await code(save("manager", A, ["project.team.invite"], []))).toBe("PROJECT_OS_PERMISSION_OVERRIDE_NOT_ALLOWED");
    expect(await code(save("manager", A, ["tenant.manage"], []))).toBe("PROJECT_OS_PERMISSION_OVERRIDE_NOT_ALLOWED");
    expect(await code(save("manager", A, ["project.hr.sensitive.read"], []))).toBe("PROJECT_OS_PERMISSION_OVERRIDE_NOT_ALLOWED");
    const [after] = await connection.query<{ n: number }[]>("SELECT COUNT(*) AS n FROM membership_permission_overrides WHERE tenantId = ?", [tenantId]);
    expect(Number(after[0].n)).toBe(Number(before[0].n));
  });

  it("NEGATIVE: not on oneself, not on another project, not from another company, not by the planner on a peer", async () => {
    expect(await code(save("manager", A, [], ["project.read"], "manager"))).toBe("PROJECT_OS_SELF_PRIVILEGE_CHANGE_FORBIDDEN");
    expect(await code(save("manager", B, [], ["project.read"]))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect(await code(callers.outsider.projects.team.permissions.save({ tenantId, projectId: A, membershipId: memberOf.planner, grants: [], revokes: ["project.read"] }))).not.toBe("no error");
    expect(await code(callers.outsider.projects.team.permissions.get({ tenantId: otherTenantId, projectId: A, membershipId: memberOf.planner }))).not.toBe("no error");
    expect(await code(save("planner", A, [], ["project.read"], "lead"))).toBe("PROJECT_OS_PERMISSION_DENIED");
  });
});
