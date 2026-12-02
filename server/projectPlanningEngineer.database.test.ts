import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// Q-80 (1) on a real database, through the real router, as the restricted application role: the ready-made «project planning engineer» given on ONE project
// enters that project's daily report and reads its board, and is refused its money, its team, another project of the same company and another company.
// Fails on the old code: the template did not exist. Synthetic data only (*.example.test).
const SLUG = "q80-planner";
const A = "c8000000-0000-4000-8000-00000000000a";
const B = "c8000000-0000-4000-8000-00000000000b";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@q80.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const KEYS = ["owner", "planner", "outsider"] as const;
type Key = (typeof KEYS)[number];
const ids = {} as Record<Key, number>;
const callers = {} as Record<Key, ReturnType<typeof callerFor>>;
let connection: fixtureDb.Connection; let tenantId = ""; let otherTenantId = "";
const roleIds: Record<string, string> = {};
const DAY = "2026-11-30";

async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug LIKE ?", [`${SLUG}%`]);
  for (const { id } of companies) {
    await connection.query("DELETE FROM site_daily_report_lines WHERE reportId IN (SELECT id FROM site_daily_reports WHERE tenantId = ?)", [id]).catch(() => undefined);
    for (const table of ["site_daily_reports", "email_outbox", "audit_logs", "membership_invitations"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'q80-%'");
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("the project planning engineer template (Q-80 (1))", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${KEYS.map(() => "(?, ?, ?, 'user')").join(",")}`, KEYS.flatMap(key => [`q80-${key}`, `Q80 ${key}`, `q80-${key}@q80.example.test`]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'q80-%'");
    for (const key of KEYS) { ids[key] = rows.find(row => row.openId === `q80-${key}`)!.id; callers[key] = callerFor(ids[key], `q80-${key}`); }
    ({ tenantId } = await callers.owner.tenant.create({ legalName: "Planner Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    ({ tenantId: otherTenantId } = await callers.outsider.tenant.create({ legalName: "Other Planner Co.", slug: `${SLUG}-other`, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'Q80-A', 'Project A', 'villas', 'SAR', 'active'), (?, ?, 'Q80-B', 'Project B', 'villas', 'SAR', 'active')", [A, tenantId, B, tenantId]);
    await callers.owner.tenant.administration({ tenantId }); // installs the ready-made role templates
    const [roleRows] = await connection.query<{ id: string; code: string }[]>("SELECT id, code FROM roles WHERE tenantId = ?", [tenantId]);
    for (const row of roleRows as Array<{ id: string; code: string }>) roleIds[row.code] = row.id;
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.planner, roleId: roleIds.PROJECT_PLANNING_ENGINEER, scopeType: "project", scopeId: A });
    await connection.query("UPDATE memberships SET status = 'active' WHERE tenantId = ?", [tenantId]);
  }, 60_000);
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } });

  it("every company receives the template, holding no money, team or set-up permission, and nothing that writes money (review B on #648: no schedule.manage, whose import writes plannedValue)", async () => {
    expect(roleIds.PROJECT_PLANNING_ENGINEER).toBeTruthy();
    const [held] = await connection.query<{ code: string }[]>("SELECT p.code FROM role_permissions rp INNER JOIN permissions p ON p.id = rp.permissionId WHERE rp.roleId = ?", [roleIds.PROJECT_PLANNING_ENGINEER]);
    const codes = (held as Array<{ code: string }>).map(row => row.code);
    expect(codes).toEqual(expect.arrayContaining(["project.read", "project.field.manage", "project.pmc.update", "project.pmc.manage"]));
    for (const refused of ["project.schedule.manage", "project.evm.manage", "project.cashflow.read", "project.budget.manage", "project.cost.enter", "project.wbs.manage", "project.commitment.manage", "project.team.invite", "project.manage", "project.create", "tenant.manage"]) expect(codes, refused).not.toContain(refused);
  });

  it("on its project it enters a daily report (audited by the report itself) and reads the reports", async () => {
    const saved = await callers.planner.siteReports.save({ tenantId, projectId: A, reportDate: DAY, summary: "Planner's day (example)", lines: [] });
    expect(saved.id).toBeTruthy();
    expect((await callers.planner.siteReports.list({ tenantId, projectId: A })).map(report => report.id)).toContain(saved.id);
  });

  it("NEGATIVE: it reads none of its project's money and none of its team", async () => {
    expect(await code(callers.planner.profitability.cashFlow({ tenantId, projectId: A }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect(await code(callers.planner.projects.team.list({ tenantId, projectId: A }))).toBe("PROJECT_OS_PERMISSION_DENIED");
  });

  it("NEGATIVE: another project of the same company and another company are closed to it", async () => {
    expect(await code(callers.planner.siteReports.save({ tenantId, projectId: B, reportDate: DAY, summary: "Refused", lines: [] }))).not.toBe("no error");
    expect(await code(callers.planner.siteReports.list({ tenantId, projectId: B }))).not.toBe("no error");
    expect(await code(callers.planner.siteReports.list({ tenantId: otherTenantId, projectId: A }))).not.toBe("no error");
    const [written] = await connection.query<{ n: number }[]>("SELECT COUNT(*) AS n FROM site_daily_reports WHERE projectId = ?", [B]);
    expect(Number(written[0].n)).toBe(0);
  });
});
