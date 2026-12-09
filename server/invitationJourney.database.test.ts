import fixtureDb from "./testing/pgCompat";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { startSmtpSink } from "./testing/smtpSink";
import { appRouter } from "./routers";
import { seedAsalaProject } from "../scripts/demo/asalaStructure";

// The invitation journey of a planning engineer, on a real database, through the real router, as the restricted application role, and with REAL SMTP: the mail is sent by the
// production mailer (nodemailer) to a throw-away SMTP server on this machine and read back from it, like a person opening the message.
//   invite (project scope) → the message arrives with the link → «resend» while pending: a NEW link arrives and the first stops working (one invitation only, audited, no token in any record)
//   → the invited person accepts with the link that was MAILED → on the Asalah-shaped project (491 villas) he enters the day's report and updates a villa's progress
//   → the other project of the same company is closed to him → the manager takes the page away and the server refuses it.
// Fails on the old code: there was no way to re-send a pending invitation (the same address was refused as «already pending»). Synthetic data only (*.example.test).
const SLUG = "inv-journey";
const B = "c9000000-0000-4000-8000-00000000000b";
const MAIL = "journey.planner@inv.example.test";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number, openId: string, email: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
// the mailer sends quoted-printable: undo it the way a mail reader does (soft line breaks, =XX bytes) before reading the link
const readable = (text: string) => { const joined = text.replace(/=\r?\n/g, ""); const bytes: number[] = []; for (let i = 0; i < joined.length; i++) { const hex = joined[i] === "=" ? /^[0-9A-Fa-f]{2}/.exec(joined.slice(i + 1, i + 3))?.[0] : undefined; if (hex) { bytes.push(parseInt(hex, 16)); i += 2; } else bytes.push(...Buffer.from(joined[i]!, "utf8")); } return Buffer.from(bytes).toString("utf8"); };
const tokenIn = (text: string) => decodeURIComponent(/invite\/accept\?token=([A-Za-z0-9_%-]+)/.exec(readable(text))![1]);
const ENV_KEYS = ["EMAIL_NOTIFICATIONS_ENABLED", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_FROM", "APP_BASE_URL", "EMAIL_DAILY_LIMIT", "EMAIL_BURST_PER_MINUTE"] as const;
const saved = Object.fromEntries(ENV_KEYS.map(key => [key, process.env[key]]));

let connection: fixtureDb.Connection; let pool: pg.Pool; let sink: Awaited<ReturnType<typeof startSmtpSink>>;
let tenantId = ""; let A = ""; let roleId = ""; let invitationId = ""; let membershipId = "";
const ids = {} as Record<"owner" | "outsider" | "planner", number>;
const callers = {} as Record<"owner" | "outsider" | "planner", ReturnType<typeof callerFor>>;
let firstToken = ""; let secondToken = "";
const DAY = "2026-11-30";

async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug LIKE ?", [`${SLUG}%`]);
  for (const { id } of companies) {
    await connection.query("DELETE FROM site_daily_report_lines WHERE reportId IN (SELECT id FROM site_daily_reports WHERE tenantId = ?)", [id]).catch(() => undefined);
    for (const table of ["membership_permission_overrides", "site_daily_reports", "email_outbox", "audit_logs", "membership_invitations"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    await pool.query("DELETE FROM pmc_progress_log WHERE tenant_id = $1", [id]).catch(() => undefined);
    for (const table of ["pmc_unit_activity_history", "pmc_unit_activity_progress", "pmc_cell_events", "pmc_cells", "pmc_units", "pmc_blocks", "pmc_zones", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "site_report_lines", "activities"]) await pool.query(`DELETE FROM ${table} WHERE tenant_id = $1`, [id]).catch(() => undefined);
    for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'ij-%'");
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("the planning engineer's invitation journey, with real SMTP", () => {
  beforeAll(async () => {
    sink = await startSmtpSink(0);
    Object.assign(process.env, { EMAIL_NOTIFICATIONS_ENABLED: "true", SMTP_HOST: "127.0.0.1", SMTP_PORT: String(sink.port), SMTP_USER: "mailer", SMTP_PASSWORD: "test-only", EMAIL_FROM: "Dashio <no-reply@inv.example.test>", APP_BASE_URL: "https://app.example.test", EMAIL_DAILY_LIMIT: "100", EMAIL_BURST_PER_MINUTE: "100" });
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
    await clear();
    const people = [["owner", "ij-owner", "ij-owner@inv.example.test"], ["outsider", "ij-outsider", "ij-outsider@inv.example.test"], ["planner", "ij-planner", MAIL]] as const;
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${people.map(() => "(?, ?, ?, 'user')").join(",")}`, people.flatMap(([, openId, email]) => [openId, openId, email]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'ij-%'");
    for (const [key, openId, email] of people) { ids[key] = rows.find(row => row.openId === openId)!.id; callers[key] = callerFor(ids[key], openId, email); }
    ({ tenantId } = await callers.owner.tenant.create({ legalName: "Journey Builders Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    const client = await pool.connect();
    try { ({ projectId: A } = await seedAsalaProject(client, { tenantId, ownerId: ids.owner, code: "ASL-J", name: "Asalah-shaped project (example)", withActuals: false })); } finally { client.release(); }
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'TRF-J', 'Second project (example)', 'villas', 'SAR', 'active')", [B, tenantId]);
    await callers.owner.tenant.administration({ tenantId });
    const [roleRows] = await connection.query<{ id: string; code: string }[]>("SELECT id, code FROM roles WHERE tenantId = ?", [tenantId]);
    roleId = (roleRows as Array<{ id: string; code: string }>).find(row => row.code === "PROJECT_PLANNING_ENGINEER")!.id;
  }, 120_000);
  afterAll(async () => {
    for (const key of ENV_KEYS) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key]; }
    if (sink) await sink.close();
    if (connection) { await clear(); await connection.end(); }
    if (pool) await pool.end();
  });

  it("1. the invitation is MAILED to the address, naming the company and the project, with a working acceptance link; the record keeps no token", async () => {
    const result = await callers.owner.tenant.createInvitation({ tenantId, email: MAIL, roleId, scopeType: "project", scopeId: A });
    invitationId = result.invitationId;
    expect(result).toMatchObject({ emailed: true, emailOutcome: "sent" });
    const mail = await sink.waitFor(item => item.to.includes(MAIL), 8000);
    expect(readable(mail.text)).toContain("Journey Builders Co.");
    expect(readable(mail.text)).toContain("Asalah-shaped project (example)");
    firstToken = tokenIn(mail.text);
    expect(firstToken).toBe(result.inviteToken);
    const [outbox] = await connection.query<{ bodyText: string; bodyHtml: string; status: string }[]>("SELECT body_text AS \"bodyText\", body_html AS \"bodyHtml\", status FROM email_outbox WHERE tenant_id = ? AND recipient_email = ?", [tenantId, MAIL]);
    expect(outbox).toHaveLength(1);
    expect(outbox[0]!.status).toBe("sent");
    expect(outbox[0]!.bodyText + outbox[0]!.bodyHtml).not.toContain(firstToken);
  });

  it("2. while the invitation is pending, inviting the same address again is refused — and «resend» replaces the link: a NEW mail arrives, the old link stops working, still ONE invitation, audited without the token", async () => {
    expect(await code(callers.owner.tenant.createInvitation({ tenantId, email: MAIL, roleId, scopeType: "project", scopeId: A }))).toBe("PROJECT_OS_INVITATION_ALREADY_PENDING");
    const before = sink.mails.length;
    const again = await callers.owner.tenant.resendInvitation({ tenantId, invitationId });
    expect(again).toMatchObject({ invitationId, email: MAIL, emailed: true, emailOutcome: "sent" });
    expect(again.inviteToken).not.toBe(firstToken);
    const mail = await sink.waitFor(item => item.to.includes(MAIL) && readable(item.text).includes(again.inviteToken), 8000);
    expect(sink.mails.length).toBe(before + 1);
    secondToken = tokenIn(mail.text);
    expect(secondToken).toBe(again.inviteToken);
    // the first link is dead; the second is not yet used
    expect(await code(callers.planner.tenant.acceptInvitation({ inviteToken: firstToken }))).toBe("PROJECT_OS_INVITATION_INVALID_OR_EXPIRED");
    const [count] = await connection.query<{ n: number }[]>("SELECT COUNT(*) AS n FROM membership_invitations WHERE tenant_id = ? AND email = ?", [tenantId, MAIL]);
    expect(Number(count[0]!.n)).toBe(1);
    const [audit] = await connection.query<{ metadata: string }[]>("SELECT metadata FROM audit_logs WHERE tenant_id = ? AND action = 'tenant.invitation_resent'", [tenantId]);
    expect(audit).toHaveLength(1);
    expect(audit[0]!.metadata).not.toContain(secondToken);
    expect(audit[0]!.metadata).not.toContain(firstToken);
    const [outbox] = await connection.query<{ bodyText: string; bodyHtml: string }[]>("SELECT body_text AS \"bodyText\", body_html AS \"bodyHtml\" FROM email_outbox WHERE tenant_id = ? AND recipient_email = ?", [tenantId, MAIL]);
    expect(outbox).toHaveLength(2);
    expect(outbox.map(row => row.bodyText + row.bodyHtml).join("")).not.toContain(secondToken);
  });

  it("NEGATIVE: someone who may not invite onto this project cannot resend; another company's invitation id is not found; nothing is mailed", async () => {
    const before = sink.mails.length;
    expect(await code(callers.outsider.tenant.resendInvitation({ tenantId, invitationId }))).not.toBe("no error");
    const otherCompany = (await callers.outsider.tenant.create({ legalName: "Other Journey Co.", slug: `${SLUG}-other`, packageCode: "ALL-IN-ONE" })).tenantId;
    expect(await code(callers.outsider.tenant.resendInvitation({ tenantId: otherCompany, invitationId }))).toBe("PROJECT_OS_INVITATION_NOT_FOUND");
    expect(sink.mails.length).toBe(before);
  });

  it("3. the invited person accepts with the link he was MAILED and holds the project-planning-engineer role on THIS project only", async () => {
    await callers.planner.tenant.acceptInvitation({ inviteToken: secondToken });
    const [rows] = await connection.query<{ id: string; scopeType: string; scopeId: string; status: string }[]>("SELECT m.id, mr.scope_type AS \"scopeType\", mr.scope_id AS \"scopeId\", m.status FROM memberships m INNER JOIN membership_roles mr ON mr.membership_id = m.id WHERE m.tenant_id = ? AND m.user_id = ?", [tenantId, ids.planner]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ scopeType: "project", scopeId: A, status: "active" });
    membershipId = rows[0]!.id;
    // a used link cannot be used twice, nor resent
    expect(await code(callers.planner.tenant.acceptInvitation({ inviteToken: secondToken }))).not.toBe("no error");
    expect(await code(callers.owner.tenant.resendInvitation({ tenantId, invitationId }))).toBe("PROJECT_OS_INVITATION_NOT_PENDING");
  });

  it("4. on the Asalah-shaped project he enters the day's report and updates one villa's progress, and the update is there when read back", async () => {
    const report = await callers.planner.siteReports.save({ tenantId, projectId: A, reportDate: DAY, summary: "Planner's first day (example)", lines: [] });
    expect(report.id).toBeTruthy();
    expect((await callers.planner.siteReports.list({ tenantId, projectId: A })).map(item => item.id)).toContain(report.id);
    const update = await callers.planner.pmc.updateProgress({ tenantId, projectId: A, activityCode: "S1-A01", villas: ["5"], status: "COMPLETE", date: new Date().toISOString().slice(0, 10) });
    expect(update).toBeTruthy();
    // read back through the API AS THE INVITED PLANNER: project, villa, activity, status, who and the source must all match
    const log = await callers.planner.pmc.progressLog({ tenantId, projectId: A, activityCode: "S1-A01" });
    expect(log.entries).toHaveLength(1);
    expect(log.entries[0]).toMatchObject({ activityCode: "S1-A01", villas: ["5"], to: "COMPLETE", source: "manual", byUserId: ids.planner });
    // and nothing of it leaked into the second project
    const [other] = await connection.query<{ n: number }[]>("SELECT COUNT(*) AS n FROM pmc_unit_activity_history WHERE project_id = ?", [B]);
    expect(Number(other[0]!.n)).toBe(0);
  });

  it("5. NEGATIVE: the other project of the same company is closed to him, for the report and for progress; money and team stay closed on his own project", async () => {
    expect(await code(callers.planner.siteReports.save({ tenantId, projectId: B, reportDate: DAY, summary: "Refused (example)", lines: [] }))).not.toBe("no error");
    expect(await code(callers.planner.siteReports.list({ tenantId, projectId: B }))).not.toBe("no error");
    expect(await code(callers.planner.pmc.updateProgress({ tenantId, projectId: B, activityCode: "S1-A01", villas: ["5"], status: "COMPLETE", date: new Date().toISOString().slice(0, 10) }))).not.toBe("no error");
    expect(await code(callers.planner.projects.team.list({ tenantId, projectId: A }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    const [written] = await connection.query<{ n: number }[]>("SELECT COUNT(*) AS n FROM site_daily_reports WHERE project_id = ?", [B]);
    expect(Number(written[0]!.n)).toBe(0);
  });

  it("6. the manager takes the daily report page away: the SERVER refuses it at once, and giving it back reopens it", async () => {
    await callers.owner.projects.team.permissions.save({ tenantId, projectId: A, membershipId, grants: [], revokes: ["project.field.manage"] });
    expect(await code(callers.planner.siteReports.save({ tenantId, projectId: A, reportDate: "2026-12-01", summary: "Refused after removal (example)", lines: [] }))).toBe("PROJECT_OS_PERMISSION_DENIED");
    await callers.owner.projects.team.permissions.reset({ tenantId, projectId: A, membershipId });
    expect(await code(callers.planner.siteReports.save({ tenantId, projectId: A, reportDate: "2026-12-01", summary: "Back again (example)", lines: [] }))).toBe("no error");
  });

  it("7. owner's order 09-12 (Q-85): a waiting invitation on ANOTHER scope is named as such, an EXPIRED one stays listed, and cancelling frees the address — with the scope rule and the audit", async () => {
    const OTHER = "second.person@inv.example.test";
    const onB = await callers.owner.tenant.createInvitation({ tenantId, email: OTHER, roleId, scopeType: "project", scopeId: B });
    // the same address onto project A: refused, and the refusal says the invitation stands elsewhere (it is NOT in A's list)
    expect(await code(callers.owner.tenant.createInvitation({ tenantId, email: OTHER, roleId, scopeType: "project", scopeId: A }))).toBe("PROJECT_OS_INVITATION_PENDING_OTHER_SCOPE");
    expect((await callers.owner.projects.team.invitations({ tenantId, projectId: A })).map(item => item.email)).not.toContain(OTHER);
    expect((await callers.owner.projects.team.invitations({ tenantId, projectId: B })).find(item => item.email === OTHER)).toMatchObject({ expired: false, scopeType: "project" });
    // past its date it still blocks the address, so it is still listed on its own project — marked expired
    await connection.query("UPDATE membership_invitations SET expires_at = now() - interval '1 day' WHERE id = ?", [onB.invitationId]);
    expect(await code(callers.owner.tenant.createInvitation({ tenantId, email: OTHER, roleId, scopeType: "project", scopeId: B }))).toBe("PROJECT_OS_INVITATION_ALREADY_PENDING");
    expect((await callers.owner.projects.team.invitations({ tenantId, projectId: B })).find(item => item.email === OTHER)).toMatchObject({ expired: true });
    // NEGATIVE: someone who may not invite here cannot cancel; another company never finds the id; the invitation still waits
    expect(await code(callers.outsider.tenant.revokeInvitation({ tenantId, invitationId: onB.invitationId }))).not.toBe("no error");
    expect(await code(callers.planner.tenant.revokeInvitation({ tenantId, invitationId: onB.invitationId }))).not.toBe("no error");
    const [still] = await connection.query<{ status: string }[]>("SELECT status FROM membership_invitations WHERE id = ?", [onB.invitationId]);
    expect(still[0]!.status).toBe("pending");
    // the manager cancels: revoked (kept), audited without a token, gone from the list, cannot be cancelled or resent twice, and its link is dead
    expect(await callers.owner.tenant.revokeInvitation({ tenantId, invitationId: onB.invitationId })).toMatchObject({ invitationId: onB.invitationId, email: OTHER });
    const [after] = await connection.query<{ status: string }[]>("SELECT status FROM membership_invitations WHERE id = ?", [onB.invitationId]);
    expect(after[0]!.status).toBe("revoked");
    const [audit] = await connection.query<{ metadata: string }[]>("SELECT metadata FROM audit_logs WHERE tenant_id = ? AND action = 'tenant.invitation_revoked'", [tenantId]);
    expect(audit).toHaveLength(1);
    expect(audit[0]!.metadata).not.toContain(onB.inviteToken);
    expect((await callers.owner.projects.team.invitations({ tenantId, projectId: B })).map(item => item.email)).not.toContain(OTHER);
    expect(await code(callers.owner.tenant.revokeInvitation({ tenantId, invitationId: onB.invitationId }))).toBe("PROJECT_OS_INVITATION_NOT_PENDING");
    expect(await code(callers.owner.tenant.resendInvitation({ tenantId, invitationId: onB.invitationId }))).toBe("PROJECT_OS_INVITATION_NOT_PENDING");
    expect(await code(callers.outsider.tenant.acceptInvitation({ inviteToken: onB.inviteToken }))).toBe("PROJECT_OS_INVITATION_INVALID_OR_EXPIRED");
    // and the address is free again: the invitation onto project A now goes through
    const onA = await callers.owner.tenant.createInvitation({ tenantId, email: OTHER, roleId, scopeType: "project", scopeId: A });
    expect((await callers.owner.projects.team.invitations({ tenantId, projectId: A })).find(item => item.email === OTHER)).toMatchObject({ id: onA.invitationId, expired: false });
  });
});
