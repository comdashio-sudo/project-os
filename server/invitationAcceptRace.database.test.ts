import fixtureDb from "./testing/pgCompat";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// #644: accepting an invitation claims it only while it is still pending under the token that was presented. Before, the acceptance read the invitation,
// then wrote «accepted» over the row whatever had happened in between, so a cancellation (or a resend) that committed in that gap was overwritten and the
// cancelled invitation became a membership. The gap is opened deterministically here: a second connection holds the invitation row, the acceptance is
// started and waits on that row, the cancellation commits, and the acceptance is released. Restricted application role; synthetic data (*.example.test).
const SLUG = "inv-accept-race";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number, openId: string, email: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");

let connection: fixtureDb.Connection; let pool: pg.Pool;
let tenantId = ""; let roleId = "";
const people = [["owner", "iar-owner", "iar-owner@race.example.test"], ["first", "iar-first", "iar-first@race.example.test"], ["second", "iar-second", "iar-second@race.example.test"]] as const;
const callers = {} as Record<(typeof people)[number][0], ReturnType<typeof callerFor>>;
const ids = {} as Record<(typeof people)[number][0], number>;

async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug LIKE ?", [`${SLUG}%`]);
  for (const { id } of companies) {
    for (const table of ["email_outbox", "audit_logs", "membership_invitations"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'iar-%'");
}

// wait until some backend is blocked on a row lock while updating the invitations table (the acceptance's claim)
async function waitForBlockedClaim() {
  for (let i = 0; i < 100; i++) {
    const { rows } = await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND query ILIKE '%update%membership_invitations%'");
    if (rows[0].n > 0) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("the acceptance never reached the invitation row");
}

const membershipsOf = async (userId: number) => (await pool.query("SELECT id FROM memberships WHERE tenant_id = $1 AND user_id = $2", [tenantId, userId])).rowCount;
const statusOf = async (invitationId: string) => (await pool.query<{ status: string }>("SELECT status FROM membership_invitations WHERE id = $1", [invitationId])).rows[0].status;

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("an invitation cancelled while it is being accepted is not turned into a membership (#644)", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${people.map(() => "(?, ?, ?, 'user')").join(",")}`, people.flatMap(([, openId, email]) => [openId, openId, email]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'iar-%'");
    for (const [key, openId, email] of people) { ids[key] = rows.find(row => row.openId === openId)!.id; callers[key] = callerFor(ids[key], openId, email); }
    ({ tenantId } = await callers.owner.tenant.create({ legalName: "Race Builders Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    await callers.owner.tenant.administration({ tenantId });
    const [roleRows] = await connection.query<{ id: string; code: string }[]>("SELECT id, code FROM roles WHERE tenantId = ?", [tenantId]);
    roleId = (roleRows as Array<{ id: string; code: string }>).find(row => row.code === "PLANNING_ENGINEER")!.id;
  }, 120_000);
  afterAll(async () => {
    if (connection) { await clear(); await connection.end(); }
    if (pool) await pool.end();
  });

  it("NEGATIVE: the cancellation commits while the acceptance waits on the row — the acceptance is refused, no membership, the row stays cancelled", async () => {
    const invitation = await callers.owner.tenant.createInvitation({ tenantId, email: people[1][2], roleId, scopeType: "company" });
    const holder = await pool.connect();
    try {
      await holder.query("BEGIN");
      await holder.query("SELECT id FROM membership_invitations WHERE id = $1 FOR UPDATE", [invitation.invitationId]);
      const accepting = code(callers.first.tenant.acceptInvitation({ inviteToken: invitation.inviteToken }));
      await waitForBlockedClaim();
      await holder.query("UPDATE membership_invitations SET status = 'revoked', updated_at = now() WHERE id = $1", [invitation.invitationId]);
      await holder.query("COMMIT");
      expect(await accepting).toBe("PROJECT_OS_INVITATION_INVALID_OR_EXPIRED");
    } finally { holder.release(); }
    expect(await membershipsOf(ids.first)).toBe(0);
    expect(await statusOf(invitation.invitationId)).toBe("revoked");
    const accepted = await pool.query("SELECT 1 FROM audit_logs WHERE tenant_id = $1 AND action = 'tenant.invitation_accepted' AND entity_id = $2", [tenantId, invitation.invitationId]);
    expect(accepted.rowCount).toBe(0);
  }, 30_000);

  it("NEGATIVE: a resend that commits in the same gap replaces the token, so the old link is refused and the new one still works", async () => {
    const invitation = await callers.owner.tenant.createInvitation({ tenantId, email: people[2][2], roleId, scopeType: "company" });
    const holder = await pool.connect();
    try {
      await holder.query("BEGIN");
      await holder.query("SELECT id FROM membership_invitations WHERE id = $1 FOR UPDATE", [invitation.invitationId]);
      const accepting = code(callers.second.tenant.acceptInvitation({ inviteToken: invitation.inviteToken }));
      await waitForBlockedClaim();
      await holder.query("UPDATE membership_invitations SET token_hash = repeat('0', 64), updated_at = now() WHERE id = $1", [invitation.invitationId]);
      await holder.query("COMMIT");
      expect(await accepting).toBe("PROJECT_OS_INVITATION_INVALID_OR_EXPIRED");
    } finally { holder.release(); }
    expect(await membershipsOf(ids.second)).toBe(0);
    expect(await statusOf(invitation.invitationId)).toBe("pending");
    const resent = await callers.owner.tenant.resendInvitation({ tenantId, invitationId: invitation.invitationId });
    await callers.second.tenant.acceptInvitation({ inviteToken: resent.inviteToken });
    expect(await membershipsOf(ids.second)).toBe(1);
    expect(await statusOf(invitation.invitationId)).toBe("accepted");
  }, 30_000);

  it("POSITIVE: with nothing in between, the acceptance claims the invitation and makes one membership, audited once", async () => {
    await pool.query("DELETE FROM membership_invitations WHERE tenant_id = $1 AND email = $2", [tenantId, people[1][2]]);
    const invitation = await callers.owner.tenant.createInvitation({ tenantId, email: people[1][2], roleId, scopeType: "company" });
    const result = await callers.first.tenant.acceptInvitation({ inviteToken: invitation.inviteToken });
    expect(result).toMatchObject({ tenantId });
    expect(await membershipsOf(ids.first)).toBe(1);
    expect(await statusOf(invitation.invitationId)).toBe("accepted");
    expect(await code(callers.first.tenant.acceptInvitation({ inviteToken: invitation.inviteToken }))).toBe("PROJECT_OS_INVITATION_INVALID_OR_EXPIRED");
    const accepted = await pool.query("SELECT 1 FROM audit_logs WHERE tenant_id = $1 AND action = 'tenant.invitation_accepted' AND entity_id = $2", [tenantId, invitation.invitationId]);
    expect(accepted.rowCount).toBe(1);
  }, 30_000);
});
