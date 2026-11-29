import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// I3 (adviser 29-11): the planning engineer template carries project.read, as the field roles (205-3) and the project manager (Q-33) do: the owner invites
// a planning engineer and he must open the project he plans. 205-1 made project.read money-free, so the template gains no money power; the amounts he
// sees on the project come from project.evm.manage, which he already held and which 205-1 counts as a money reader. A company that existed with the old template gets it by itself at the next administration
// read, with an audit row (no migration); no other template changes. On a real database, through the real router, as the restricted application role.
// Synthetic data only.
const SLUG = "q75-planner-read";
const SLUG_B = "q75-planner-read-b";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const KEYS = ["owner", "planner", "plannerElsewhere", "keeper", "ownerB"] as const;
type Key = (typeof KEYS)[number];
const ids = {} as Record<Key, number>;
const callerFor = (key: Key) => appRouter.createCaller({ user: { id: ids[key], openId: `q75p-${key}`, name: `Q75 ${key}`, email: `q75p-${key}@q75p.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const P = "75d00000-0000-4000-8000-000000000001";
const P2 = "75d00000-0000-4000-8000-000000000002";
const PB = "75e00000-0000-4000-8000-000000000001";
let connection: fixtureDb.Connection; let tenantId = ""; let tenantB = "";

async function clear() {
  for (const slug of [SLUG, SLUG_B]) {
    const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug = ?", [slug]);
    for (const { id } of companies) {
      await connection.query("DELETE FROM audit_logs WHERE tenantId = ?", [id]);
      await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
      await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
      for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
      await connection.query("DELETE FROM companies WHERE id = ?", [id]);
    }
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'q75p-%'");
}
const templateRole = async (tenant: string, roleCode: string) => (await connection.query<{ id: string }[]>("SELECT id FROM roles WHERE tenantId = ? AND code = ?", [tenant, roleCode]))[0][0]!.id;
const holds = async (tenant: string, roleCode: string, permission: string) => (await connection.query<{ n: number }[]>("SELECT count(*)::int AS n FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId INNER JOIN permissions p ON p.id = rp.permissionId WHERE r.tenantId = ? AND r.code = ? AND p.code = ?", [tenant, roleCode, permission]))[0][0]!.n === 1;
const permissionsOf = async (tenant: string, roleCode: string) => (await connection.query<{ code: string }[]>("SELECT p.code FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId INNER JOIN permissions p ON p.id = rp.permissionId WHERE r.tenantId = ? AND r.code = ? ORDER BY p.code", [tenant, roleCode]))[0].map(row => row.code);

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("I3 29-11: the planning engineer opens his project, with no new money power", () => {
  const others = ["SITE_ENGINEER", "HSE_MANAGER", "WAREHOUSE_CUSTODIAN", "FINANCE_MANAGER", "PROJECT_MANAGER"];
  const before: Record<string, string[]> = {};
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${KEYS.map(() => "(?, ?, ?, 'user')").join(",")}`, KEYS.flatMap(key => [`q75p-${key}`, `Q75 ${key}`, `q75p-${key}@q75p.example.test`]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'q75p-%'");
    for (const key of KEYS) ids[key] = rows.find(row => row.openId === `q75p-${key}`)!.id;
    ({ tenantId } = await callerFor("owner").tenant.create({ legalName: "Q75 Planner Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    ({ tenantId: tenantB } = await callerFor("ownerB").tenant.create({ legalName: "Q75 Planner Other Co.", slug: SLUG_B, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status, currentBudget) VALUES (?, ?, 'Q75P-1', 'Planner one', 'villas', 'SAR', 'active', 900), (?, ?, 'Q75P-2', 'Planner two', 'villas', 'SAR', 'active', 500), (?, ?, 'Q75P-B', 'Other company', 'villas', 'SAR', 'active', 700)", [P, tenantId, P2, tenantId, PB, tenantB]);
    // the company as it was BEFORE this change: its planning engineer template without project.read
    await connection.query("DELETE FROM role_permissions WHERE roleId IN (SELECT id FROM roles WHERE tenantId = ? AND code = 'PLANNING_ENGINEER') AND permissionId = (SELECT id FROM permissions WHERE code = 'project.read')", [tenantId]);
    for (const role of others) before[role] = await permissionsOf(tenantId, role);
    const owner = callerFor("owner");
    await owner.tenant.assignMember({ tenantId, targetUserId: ids.planner, roleId: await templateRole(tenantId, "PLANNING_ENGINEER"), scopeType: "project", scopeId: P });
    await owner.tenant.assignMember({ tenantId, targetUserId: ids.plannerElsewhere, roleId: await templateRole(tenantId, "PLANNING_ENGINEER"), scopeType: "project", scopeId: P2 });
    await owner.tenant.assignMember({ tenantId, targetUserId: ids.keeper, roleId: await templateRole(tenantId, "WAREHOUSE_CUSTODIAN"), scopeType: "project", scopeId: P });
    await connection.query("UPDATE memberships SET status = 'active' WHERE tenantId = ?", [tenantId]);
  });
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } });

  it("before the sync, the old template does not open the project", async () => {
    expect(await holds(tenantId, "PLANNING_ENGINEER", "project.read")).toBe(false);
    expect(await code(callerFor("planner").projects.getControls({ tenantId, projectId: P }))).toBe("PROJECT_OS_PERMISSION_DENIED");
  });

  it("POSITIVE: the administration read brings project.read to the planning engineer template only, with one audit row", async () => {
    await callerFor("owner").tenant.administration({ tenantId });
    expect(await holds(tenantId, "PLANNING_ENGINEER", "project.read")).toBe(true);
    const [audit] = await connection.query<{ metadata: string }[]>("SELECT metadata FROM audit_logs WHERE tenantId = ? AND action = 'role_template.permission_added'", [tenantId]);
    expect(audit.map(row => JSON.parse(row.metadata) as { role: string; permission: string }).map(row => `${row.role}:${row.permission}`)).toEqual(["PLANNING_ENGINEER:project.read"]);
    // no other role gained or lost anything
    for (const role of others) expect(await permissionsOf(tenantId, role), role).toEqual(before[role]);
  });

  it("the planning engineer then opens his project and the register; he gains no money power: his amounts are shown only through the earned-value power he already held (205-1), and profit stays closed", async () => {
    const controls = await callerFor("planner").projects.getControls({ tenantId, projectId: P });
    expect(controls.project.code).toBe("Q75P-1");
    expect((await callerFor("planner").projects.list({ tenantId })).map(project => project.code)).toEqual(["Q75P-1"]);
    // the template's money powers are what they were: none added (only project.read is new), so the amounts he sees come from project.evm.manage, which
    // 205-1 counts as a money reader («you cannot keep earned value you cannot read»); hiding them would remove that power or change 205-1 for everyone
    const money = ["project.cashflow.read", "project.budget.manage", "project.cost.enter", "project.profit.read", "project.commitment.manage", "project.invoice.match", "project.payroll.sensitive.read"];
    for (const permission of money) expect(await holds(tenantId, "PLANNING_ENGINEER", permission), permission).toBe(false);
    expect(controls.moneyVisible).toBe(await holds(tenantId, "PLANNING_ENGINEER", "project.evm.manage"));
    expect(await code(callerFor("planner").profitability.project({ tenantId, projectId: P }))).toBe("PROJECT_OS_PERMISSION_DENIED");
  });

  it("NEGATIVE: the keeper still does not open the project, and a planning engineer of another project does not open this one", async () => {
    expect(await holds(tenantId, "WAREHOUSE_CUSTODIAN", "project.read")).toBe(false);
    expect(await code(callerFor("keeper").projects.getControls({ tenantId, projectId: P }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    expect(await code(callerFor("plannerElsewhere").projects.getControls({ tenantId, projectId: P }))).toBe("PROJECT_OS_PERMISSION_DENIED");
  });

  it("ISOLATION: the planning engineer of one company reaches nothing of another", async () => {
    expect(await code(callerFor("planner").projects.getControls({ tenantId: tenantB, projectId: PB }))).toBe("PROJECT_OS_TENANT_ACCESS_DENIED");
    expect(await code(callerFor("planner").projects.list({ tenantId: tenantB }))).not.toBe("no error");
    expect(await holds(tenantB, "PLANNING_ENGINEER", "project.read")).toBe(true); // a new company is born with the new template
  });
});
