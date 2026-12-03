import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { openIdForEmail } from "./_core/auth/emailCode";
import { AdminUserError, useAdminUserProviderForTests, type AdminUserProvider } from "./_core/auth/supabaseAdmin";
import { markPasswordChosen, passwordChangeRequired, retireTemporaryPassword } from "./db";
import { appRouter } from "./routers";

// Q-79 on a real database, through the real router, as the restricted application role: a manager adds a member whose account works at once (a temporary password shown
// once), under exactly the invitation's authority; the password is kept nowhere; an account that already has a password of its own keeps it; a new temporary password is
// possible only until the person chose theirs. Synthetic data only (*.example.test). The identity provider is a stand-in (the real one has its own live test).
const SLUG = "q79-member-password";
const PROJECT = "c7900000-0000-4000-8000-000000000001";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@mp.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(), mustSetPassword: false, authUserId: null } } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const KEYS = ["owner", "outsider", "plain"] as const;
type Key = (typeof KEYS)[number];
const ids = {} as Record<Key, number>;
const callers = {} as Record<Key, ReturnType<typeof callerFor>>;
let connection: fixtureDb.Connection; let tenantId = ""; let otherTenantId = ""; let roleId = "";
const count = async (sql: string, params: unknown[]) => Number(((await connection.query<{ n: number }[]>(sql, params))[0] as Array<{ n: number }>)[0].n);

/** What the identity provider was asked, and who already has an account there. */
const idp = { accounts: new Map<string, { id: string; password: string; confirmed?: boolean }>(), created: [] as Array<{ email: string }>, passwordSets: [] as Array<{ id: string }>, down: false };
const provider: AdminUserProvider = {
  async createConfirmedUser(email, password) {
    if (idp.down) throw new AdminUserError("UNAVAILABLE");
    if (idp.accounts.has(email)) return "exists";
    const id = `00000000-0000-4000-8000-${String(idp.accounts.size + 1).padStart(12, "0")}`;
    idp.accounts.set(email, { id, password }); idp.created.push({ email });
    return { id };
  },
  async findUser(email) { const account = idp.accounts.get(email); return account ? { id: account.id, confirmed: account.confirmed ?? true } : null; },
  async setPassword(authUserId, password) {
    for (const account of idp.accounts.values()) if (account.id === authUserId) { account.password = password; idp.passwordSets.push({ id: authUserId }); return; }
    throw new AdminUserError("UNAVAILABLE");
  },
};

async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug LIKE ?", [`${SLUG}%`]);
  for (const { id } of companies) {
    for (const table of ["audit_logs", "membership_invitations"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    for (const table of ["roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'mp-%' OR email LIKE '%@mp.example.test'");
}
const userRow = async (email: string) => ((await connection.query<{ id: number; mustSetPassword: boolean; authUserId: string | null }[]>("SELECT id, must_set_password AS \"mustSetPassword\", auth_user_id AS \"authUserId\" FROM users WHERE email = ?", [email]))[0] as Array<{ id: number; mustSetPassword: boolean; authUserId: string | null }>)[0];

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("a member created with a temporary password (Q-79)", () => {
  beforeAll(async () => {
    useAdminUserProviderForTests(provider);
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${KEYS.map(() => "(?, ?, ?, 'user')").join(",")}`, KEYS.flatMap(key => [`mp-${key}`, `MP ${key}`, `mp-${key}@mp.example.test`]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'mp-%'");
    for (const key of KEYS) { ids[key] = rows.find(row => row.openId === `mp-${key}`)!.id; callers[key] = callerFor(ids[key], `mp-${key}`); }
    ({ tenantId } = await callers.owner.tenant.create({ legalName: "Example Builders Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    ({ tenantId: otherTenantId } = await callers.outsider.tenant.create({ legalName: "Other Example Co.", slug: `${SLUG}-other`, packageCode: "ALL-IN-ONE" }));
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'VIL-9', 'Example Villas', 'villas', 'SAR', 'active')", [PROJECT, tenantId]);
    ({ id: roleId } = await callers.owner.tenant.createRole({ tenantId, code: "MP_SITE", name: "Site engineer", productCode: "PROJECT", permissionCodes: ["project.read", "project.field.manage"] }));
  });
  beforeEach(() => { idp.accounts.clear(); idp.created.length = 0; idp.passwordSets.length = 0; idp.down = false; useAdminUserProviderForTests(provider); });
  afterAll(async () => { useAdminUserProviderForTests(undefined); if (connection) { await clear(); await connection.end(); } });

  it("POSITIVE: the manager gets a temporary password once; the member is active with the role and scope; the account is marked; the audit row and the database hold no password", async () => {
    const result = await callers.owner.tenant.createMemberWithPassword({ tenantId, email: "Site.One@mp.example.test", roleId, scopeType: "project", scopeId: PROJECT });
    expect(result).toMatchObject({ email: "site.one@mp.example.test", passwordIssued: true, accountExisted: false });
    expect(result.temporaryPassword).toMatch(/^[A-Za-z2-9]{4}(-[A-Za-z2-9]{4}){3}$/);
    expect(idp.accounts.get("site.one@mp.example.test")?.password).toBe(result.temporaryPassword);
    const user = await userRow("site.one@mp.example.test");
    expect({ ...user, mustSetPassword: Boolean(user.mustSetPassword) }).toMatchObject({ mustSetPassword: true, authUserId: idp.accounts.get("site.one@mp.example.test")!.id });
    expect(await count("SELECT COUNT(*) AS n FROM memberships m INNER JOIN membership_roles mr ON mr.membershipId = m.id WHERE m.tenantId = ? AND m.userId = ? AND m.status = 'active' AND mr.roleId = ? AND mr.scopeType = 'project' AND mr.scopeId = ?", [tenantId, user.id, roleId, PROJECT])).toBe(1);
    const [audits] = await connection.query<{ metadata: string }[]>("SELECT metadata FROM audit_logs WHERE tenantId = ? AND action = 'tenant.member_created_with_password'", [tenantId]);
    expect(audits).toHaveLength(1);
    expect(audits[0].metadata).not.toContain(result.temporaryPassword!);
    // nothing of the password reached any column of any table the member touches
    const [dump] = await connection.query<{ row: string }[]>("SELECT u::text AS row FROM users u WHERE u.email = ? UNION ALL SELECT m::text FROM memberships m WHERE m.userId = ?", ["site.one@mp.example.test", user.id]);
    expect(dump.map(item => item.row).join("\n")).not.toContain(result.temporaryPassword!);
    expect(await passwordChangeRequired("site.one@mp.example.test")).toBe(true);
    const team = await callers.owner.projects.team.list({ tenantId, projectId: PROJECT });
    expect(team.find(member => member.email === "site.one@mp.example.test")).toMatchObject({ mustSetPassword: true });
  });

  it("a pending invitation for the same address becomes the member (no second seat, no pending row left)", async () => {
    await callers.owner.tenant.createInvitation({ tenantId, email: "pending.one@mp.example.test", roleId, scopeType: "project", scopeId: PROJECT });
    const result = await callers.owner.tenant.createMemberWithPassword({ tenantId, email: "pending.one@mp.example.test", roleId, scopeType: "project", scopeId: PROJECT });
    expect(result.passwordIssued).toBe(true);
    expect(await count("SELECT COUNT(*) AS n FROM membership_invitations WHERE tenantId = ? AND email = ? AND status = 'pending'", [tenantId, "pending.one@mp.example.test"])).toBe(0);
    expect(await count("SELECT COUNT(*) AS n FROM membership_invitations WHERE tenantId = ? AND email = ? AND status = 'accepted'", [tenantId, "pending.one@mp.example.test"])).toBe(1);
  });

  it("NEGATIVE: without the server key the feature says so and creates nothing", async () => {
    useAdminUserProviderForTests(null);
    expect(await code(callers.owner.tenant.createMemberWithPassword({ tenantId, email: "nokey@mp.example.test", roleId, scopeType: "project", scopeId: PROJECT }))).toBe("PROJECT_OS_ADMIN_USER_CREATION_NOT_CONFIGURED");
    expect(await userRow("nokey@mp.example.test")).toBeUndefined();
    expect(idp.created).toHaveLength(0);
  });

  it("NEGATIVE: someone with no authority in the company (another company's manager, a plain user) is refused before the identity provider is asked", async () => {
    for (const key of ["outsider", "plain"] as const) {
      expect(await code(callers[key].tenant.createMemberWithPassword({ tenantId, email: `denied-${key}@mp.example.test`, roleId, scopeType: "project", scopeId: PROJECT }))).not.toBe("no error");
    }
    expect(idp.created).toHaveLength(0);
    expect(await count("SELECT COUNT(*) AS n FROM users WHERE email LIKE 'denied-%'", [])).toBe(0);
  });

  it("NEGATIVE: a role of another company, an address that is already a member, and the identity provider being down all refuse and leave nothing half-made", async () => {
    const other = await callers.outsider.tenant.createRole({ tenantId: otherTenantId, code: "MP_OTHER", name: "Other role", productCode: "PROJECT", permissionCodes: ["project.read"] });
    expect(await code(callers.owner.tenant.createMemberWithPassword({ tenantId, email: "crossrole@mp.example.test", roleId: other.id, scopeType: "company" }))).toBe("PROJECT_OS_ROLE_NOT_FOUND");
    await callers.owner.tenant.createMemberWithPassword({ tenantId, email: "twice@mp.example.test", roleId, scopeType: "company" });
    idp.created.length = 0;
    expect(await code(callers.owner.tenant.createMemberWithPassword({ tenantId, email: "twice@mp.example.test", roleId, scopeType: "company" }))).toBe("PROJECT_OS_MEMBER_ALREADY_EXISTS");
    expect(idp.created).toHaveLength(0);
    idp.down = true;
    expect(await code(callers.owner.tenant.createMemberWithPassword({ tenantId, email: "down@mp.example.test", roleId, scopeType: "company" }))).toBe("PROJECT_OS_ADMIN_USER_UNAVAILABLE");
    expect(await userRow("down@mp.example.test")).toBeUndefined();
    expect(await count("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ? AND entityType = 'membership' AND metadata LIKE '%down@mp.example.test%'", [tenantId])).toBe(0);
  });

  it("an existing account (known here, or whose mailbox was ever proven) is never given a password nor made a member without its say: the invitation path instead", async () => {
    // known to the app (signed in before) and to the identity provider, with a password its owner chose
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES (?, 'MP known', 'known@mp.example.test', 'user')", [openIdForEmail("known@mp.example.test")]);
    idp.accounts.set("known@mp.example.test", { id: "11111111-0000-4000-8000-000000000001", password: "their-own-password" });
    const known = await callers.owner.tenant.createMemberWithPassword({ tenantId, email: "known@mp.example.test", roleId, scopeType: "company" });
    expect(known).toMatchObject({ accountExisted: true, passwordIssued: false, temporaryPassword: null, membershipId: null });
    expect(known.invitation?.inviteToken).toMatch(/\S{20,}/);
    // known to the identity provider with a proven mailbox, never seen by the app
    idp.accounts.set("proven@mp.example.test", { id: "33333333-0000-4000-8000-000000000003", password: "their-own-password", confirmed: true });
    const proven = await callers.owner.tenant.createMemberWithPassword({ tenantId, email: "proven@mp.example.test", roleId, scopeType: "company" });
    expect(proven).toMatchObject({ accountExisted: true, passwordIssued: false, temporaryPassword: null });
    for (const email of ["known@mp.example.test", "proven@mp.example.test"]) {
      expect(idp.accounts.get(email)!.password).toBe("their-own-password");
      expect(await count("SELECT COUNT(*) AS n FROM memberships m INNER JOIN users u ON u.id = m.userId WHERE m.tenantId = ? AND u.email = ?", [tenantId, email])).toBe(0);
      expect(await count("SELECT COUNT(*) AS n FROM membership_invitations WHERE tenantId = ? AND email = ? AND status = 'pending'", [tenantId, email])).toBe(1);
    }
    expect(idp.passwordSets).toHaveLength(0);
    expect(Boolean((await userRow("known@mp.example.test")).mustSetPassword)).toBe(false);
  });

  it("an address nobody ever proved they own (a code requested and never used) is given the manager's password; a sign-in by mailed code later retires that password", async () => {
    idp.accounts.set("asked@mp.example.test", { id: "22222222-0000-4000-8000-000000000002", password: "unknown", confirmed: false });
    const given = await callers.owner.tenant.createMemberWithPassword({ tenantId, email: "asked@mp.example.test", roleId, scopeType: "company" });
    expect(given).toMatchObject({ accountExisted: false, passwordIssued: true });
    expect(idp.accounts.get("asked@mp.example.test")!.password).toBe(given.temporaryPassword);
    const asked = await userRow("asked@mp.example.test");
    expect({ ...asked, mustSetPassword: Boolean(asked.mustSetPassword) }).toMatchObject({ mustSetPassword: true, authUserId: "22222222-0000-4000-8000-000000000002" });
    // the manager knows the temporary password; the person proves the mailbox another way: the password the manager knows stops working
    await retireTemporaryPassword("asked@mp.example.test", null);
    expect(idp.accounts.get("asked@mp.example.test")!.password).toBe(given.temporaryPassword); // no provider: nothing changes, the mark stays
    expect(await passwordChangeRequired("asked@mp.example.test")).toBe(true);
    await retireTemporaryPassword("asked@mp.example.test", provider);
    expect(idp.accounts.get("asked@mp.example.test")!.password).not.toBe(given.temporaryPassword);
    expect(await passwordChangeRequired("asked@mp.example.test")).toBe(false);
    await retireTemporaryPassword("asked@mp.example.test", provider); // nothing left to retire
    expect(idp.passwordSets.filter(item => item.id === "22222222-0000-4000-8000-000000000002")).toHaveLength(2);
  });

  it("a new temporary password is possible until the person chose their own; then it is refused; another company cannot reach the membership", async () => {
    const made = await callers.owner.tenant.createMemberWithPassword({ tenantId, email: "reset.me@mp.example.test", roleId, scopeType: "company" });
    const [[row]] = await connection.query<{ id: string }[]>("SELECT m.id FROM memberships m INNER JOIN users u ON u.id = m.userId WHERE m.tenantId = ? AND u.email = ?", [tenantId, "reset.me@mp.example.test"]) as unknown as [Array<{ id: string }>];
    expect(await code(callers.outsider.tenant.resetMemberTemporaryPassword({ tenantId, membershipId: row.id }))).not.toBe("no error");
    expect(await code(callers.plain.tenant.resetMemberTemporaryPassword({ tenantId, membershipId: row.id }))).not.toBe("no error");
    const again = await callers.owner.tenant.resetMemberTemporaryPassword({ tenantId, membershipId: row.id });
    expect(again.temporaryPassword).not.toBe(made.temporaryPassword);
    expect(idp.accounts.get("reset.me@mp.example.test")!.password).toBe(again.temporaryPassword);
    // a person who also belongs to another company: this company's manager cannot set the account's password
    const [[mine]] = await connection.query<{ userId: number }[]>("SELECT userId FROM memberships WHERE id = ?", [row.id]) as unknown as [Array<{ userId: number }>];
    await connection.query("INSERT INTO memberships (id, tenantId, userId, status, joinedAt) VALUES (?, ?, ?, 'active', NOW())", [crypto.randomUUID(), otherTenantId, mine.userId]);
    expect(await code(callers.owner.tenant.resetMemberTemporaryPassword({ tenantId, membershipId: row.id }))).toBe("PROJECT_OS_PASSWORD_RESET_SHARED_ACCOUNT");
    await connection.query("DELETE FROM memberships WHERE tenantId = ? AND userId = ?", [otherTenantId, mine.userId]);
    await markPasswordChosen("reset.me@mp.example.test");
    expect(await passwordChangeRequired("reset.me@mp.example.test")).toBe(false);
    expect(await code(callers.owner.tenant.resetMemberTemporaryPassword({ tenantId, membershipId: row.id }))).toBe("PROJECT_OS_PASSWORD_ALREADY_CHOSEN");
    expect(await count("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ? AND action = 'tenant.member_temporary_password_reset'", [tenantId])).toBe(1);
  });
});
