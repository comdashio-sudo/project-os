import { COOKIE_NAME } from "@shared/const";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import fixtureDb from "./testing/pgCompat";
import pg from "pg";
import superjson from "superjson";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import type { AppRouter } from "./routers";

// Q-85 (owner's order 09-12): the invitation journey, END TO END THROUGH HTTP, on a real database, as the restricted application role, with REAL SMTP to a sink:
//   invite → the mail arrives with the link → the person asks for a code, chooses a password (/api/auth/password/set) and is signed in with a session cookie
//   → accepts the link that was MAILED → sees THIS project only (and the other project of the same company is refused) → signs out and signs in again with the password
//   → a stranger (never invited) is answered exactly like an invited address and is sent nothing → when the mail cannot go out the manager still gets the link to copy, and it works.
// server/invitationJourney.database.test.ts proves the same business rules through the router; this file proves them through the sign-in routes and the cookie.
// Supabase Auth (GoTrue) is replaced by the in-memory stand-in that follows what a real GoTrue answered (server/testing/fakeCodeProvider.ts); the real one needs Docker.
// Registration is invite-only here (the vitest default is open), which is the production setting: only an address with an account or a pending invitation is sent a code.
// Synthetic data only (*.example.test).
const secrets = vi.hoisted(() => { process.env.JWT_SECRET = `${globalThis.crypto.randomUUID()}${globalThis.crypto.randomUUID()}`; process.env.REGISTRATION = "invite-only"; return true; });
void secrets;

const SLUG = "inv-http";
const B = "c9000000-0000-4000-8000-0000000000b1";
const MAIL = "http.planner@inv-http.example.test";
const STRANGER = "http.stranger@inv-http.example.test";
const NO_MAIL = "http.nomail@inv-http.example.test";
const PASSWORD = "Chosen-pass-1234";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const readable = (text: string) => { const joined = text.replace(/=\r?\n/g, ""); const bytes: number[] = []; for (let i = 0; i < joined.length; i++) { const hex = joined[i] === "=" ? /^[0-9A-Fa-f]{2}/.exec(joined.slice(i + 1, i + 3))?.[0] : undefined; if (hex) { bytes.push(parseInt(hex, 16)); i += 2; } else bytes.push(...Buffer.from(joined[i]!, "utf8")); } return Buffer.from(bytes).toString("utf8"); };
const tokenIn = (text: string) => decodeURIComponent(/invite\/accept\?token=([A-Za-z0-9_%-]+)/.exec(readable(text))![1]);
const ENV_KEYS = ["EMAIL_NOTIFICATIONS_ENABLED", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_FROM", "APP_BASE_URL", "EMAIL_DAILY_LIMIT", "EMAIL_BURST_PER_MINUTE"] as const;
const saved = Object.fromEntries(ENV_KEYS.map(key => [key, process.env[key]]));

let connection: fixtureDb.Connection; let pool: pg.Pool; let sink: Awaited<ReturnType<typeof import("./testing/smtpSink").startSmtpSink>>; let server: Server;
let base = ""; let tenantId = ""; let A = ""; let roleId = ""; let token = ""; let ownerId = 0;
let owner: ReturnType<typeof import("./routers").appRouter.createCaller>;
let fake: ReturnType<typeof import("./testing/fakeCodeProvider").createFakeCodeProvider>;
let cookie = "";

async function clear() {
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug LIKE ?", [`${SLUG}%`]);
  for (const { id } of companies) {
    await connection.query("DELETE FROM site_daily_report_lines WHERE reportId IN (SELECT id FROM site_daily_reports WHERE tenantId = ?)", [id]).catch(() => undefined);
    for (const table of ["membership_permission_overrides", "site_daily_reports", "email_outbox", "audit_logs", "membership_invitations"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    for (const table of ["pmc_progress_log", "pmc_cell_events", "pmc_cells", "pmc_units", "pmc_blocks", "pmc_zones", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "site_report_lines", "activities"]) await pool.query(`DELETE FROM ${table} WHERE tenant_id = $1`, [id]).catch(() => undefined);
    for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'ih-%' OR email LIKE '%@inv-http.example.test'");
}

const post = (path: string, body: unknown, ip = "198.51.100.21") => fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body) });
const cookieOf = (response: Response) => { const header = response.headers.get("set-cookie") ?? ""; const match = new RegExp(`${COOKIE_NAME}=([^;]+)`).exec(header); return match ? `${COOKIE_NAME}=${match[1]}` : ""; };
const clientWith = (cookieHeader: string) => createTRPCClient<AppRouter>({ links: [httpBatchLink({ url: `${base}/api/trpc`, transformer: superjson, headers: { cookie: cookieHeader, "x-forwarded-for": "198.51.100.22" } })] });

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-85: the invitation journey through the sign-in routes and the session cookie, with real SMTP", () => {
  beforeAll(async () => {
    const [{ startSmtpSink }, { createFakeCodeProvider, createMemoryAttemptLimiter }, { createApp }, { registerAuthRoutes }, { createEmailCodeService }, db, { sdk }, { appRouter }, { seedAsalaProject }] = await Promise.all([
      import("./testing/smtpSink"), import("./testing/fakeCodeProvider"), import("./_core/app"), import("./_core/auth/routes"), import("./_core/auth/emailCode"), import("./db"), import("./_core/sdk"), import("./routers"), import("../scripts/demo/asalaStructure"),
    ]);
    sink = await startSmtpSink(0);
    Object.assign(process.env, { EMAIL_NOTIFICATIONS_ENABLED: "true", SMTP_HOST: "127.0.0.1", SMTP_PORT: String(sink.port), SMTP_USER: "mailer", SMTP_PASSWORD: "test-only", EMAIL_FROM: "Dashio <no-reply@inv-http.example.test>", APP_BASE_URL: "https://app.example.test", EMAIL_DAILY_LIMIT: "100", EMAIL_BURST_PER_MINUTE: "100" });
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
    await clear();
    await connection.query("INSERT INTO users (openId, name, email, role) VALUES ('ih-owner', 'ih-owner', 'ih-owner@inv-http.example.test', 'admin')");
    const [rows] = await connection.query<{ id: number }[]>("SELECT id FROM users WHERE openId = 'ih-owner'");
    ownerId = rows[0]!.id;
    owner = appRouter.createCaller({ user: { id: ownerId, openId: "ih-owner", name: "ih-owner", email: "ih-owner@inv-http.example.test", loginMethod: "test", role: "admin", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
    ({ tenantId } = await owner.tenant.create({ legalName: "Http Journey Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    const client = await pool.connect();
    try { ({ projectId: A } = await seedAsalaProject(client, { tenantId, ownerId, code: "ASL-H", name: "Asalah-shaped project (example)", withActuals: false })); } finally { client.release(); }
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'TRF-H', 'Second project (example)', 'villas', 'SAR', 'active')", [B, tenantId]);
    await owner.tenant.administration({ tenantId });
    const [roleRows] = await connection.query<{ id: string; code: string }[]>("SELECT id, code FROM roles WHERE tenantId = ?", [tenantId]);
    roleId = (roleRows as Array<{ id: string; code: string }>).find(row => row.code === "PROJECT_PLANNING_ENGINEER")!.id;

    fake = createFakeCodeProvider({ minIntervalMs: 0, randomCode: () => "424242" });
    const emailCodes = createEmailCodeService({ provider: fake.provider, attempts: createMemoryAttemptLimiter() });
    const { app, finish } = createApp({
      production: false,
      registerAuth: target => registerAuthRoutes(target, {
        emailCodes, google: null, secret: process.env.JWT_SECRET!,
        isEligible: (email, options) => db.isEligibleToSignIn(email, options),
        upsertUser: user => db.upsertUser(user),
        passwordChangeRequired: email => db.passwordChangeRequired(email),
        markPasswordChosen: email => db.markPasswordChosen(email),
        retireTemporaryPassword: email => db.retireTemporaryPassword(email, null),
        createSessionToken: (openId, options) => sdk.issueSession(openId, { name: options.name, expiresInMs: options.expiresInMs }),
      }),
    });
    finish(app);
    server = await new Promise<Server>(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }, 180_000);
  afterAll(async () => {
    for (const key of ENV_KEYS) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key]; }
    if (server) await new Promise(resolve => server.close(resolve));
    if (sink) await sink.close();
    if (connection) { await clear(); await connection.end(); }
    if (pool) await pool.end();
  });

  it("1. the manager invites the address on ONE project; the mail names the company and the project and carries a working link", async () => {
    const result = await owner.tenant.createInvitation({ tenantId, email: MAIL, roleId, scopeType: "project", scopeId: A });
    expect(result).toMatchObject({ emailed: true, emailOutcome: "sent" });
    const mail = await sink.waitFor(item => item.to.includes(MAIL), 8000);
    expect(readable(mail.text)).toContain("Http Journey Co.");
    expect(readable(mail.text)).toContain("Asalah-shaped project (example)");
    token = tokenIn(mail.text);
    expect(token).toBe(result.inviteToken);
  });

  it("2. over HTTP: the invited address is sent a code, chooses a password with it, and is signed in (a session cookie, no password in the answer)", async () => {
    const request = await post("/api/auth/email/request", { email: MAIL });
    expect(request.status).toBe(200);
    expect(fake.sent.filter(item => item.to === MAIL)).toHaveLength(1);
    const set = await post("/api/auth/password/set", { email: MAIL, code: "424242", password: PASSWORD });
    expect(set.status).toBe(200);
    expect(JSON.stringify(await set.json())).not.toContain(PASSWORD);
    cookie = cookieOf(set);
    expect(cookie).toContain(`${COOKIE_NAME}=`);
    expect(set.headers.get("set-cookie")).toMatch(/HttpOnly/i);
  });

  it("3. with that cookie he accepts the link he was MAILED and sees THIS project only; the other project of the company is refused", async () => {
    const planner = clientWith(cookie);
    await planner.tenant.acceptInvitation.mutate({ inviteToken: token });
    const visible = await planner.projects.list.query({ tenantId });
    expect(visible.map(project => project.id)).toEqual([A]);
    expect(visible.map(project => project.id)).not.toContain(B);
    expect(await code(planner.siteReports.list.query({ tenantId, projectId: B }))).not.toBe("no error");
    expect(await code(planner.siteReports.list.query({ tenantId, projectId: A }))).toBe("no error");
    // no cookie, no access: the same calls without the session are refused
    expect(await code(clientWith("").projects.list.query({ tenantId }))).not.toBe("no error");
  });

  it("4. he signs in again later with the password alone (the route a returning person uses), and a wrong password is refused without a cookie", async () => {
    const wrong = await post("/api/auth/password/sign-in", { email: MAIL, password: "not-his-password" });
    expect(wrong.status).toBeGreaterThanOrEqual(400);
    expect(cookieOf(wrong)).toBe("");
    const again = await post("/api/auth/password/sign-in", { email: MAIL, password: PASSWORD });
    expect(again.status).toBe(200);
    const second = cookieOf(again);
    expect(second).toContain(`${COOKIE_NAME}=`);
    expect((await clientWith(second).projects.list.query({ tenantId })).map(project => project.id)).toEqual([A]);
  });

  it("5. NEGATIVE: a stranger nobody invited is answered exactly like an invited address, is sent no code, and cannot choose a password", async () => {
    const before = fake.sent.length;
    const stranger = await post("/api/auth/email/request", { email: STRANGER });
    const invited = await post("/api/auth/email/request", { email: MAIL });
    expect(stranger.status).toBe(invited.status);
    expect(Object.keys(await stranger.json()).sort()).toEqual(Object.keys(await invited.json()).sort());
    expect(fake.sent.length).toBe(before + 1); // only the invited address got a code
    const set = await post("/api/auth/password/set", { email: STRANGER, code: "424242", password: PASSWORD });
    expect(set.status).toBeGreaterThanOrEqual(400);
    expect(cookieOf(set)).toBe("");
  });

  it("6. when the mail cannot go out the manager is told so and still gets the link to copy, and that link works end to end", async () => {
    const outcome = await (async () => {
      process.env.SMTP_HOST = ""; // mail not configured, as on the production site today
      try { return await owner.tenant.createInvitation({ tenantId, email: NO_MAIL, roleId, scopeType: "project", scopeId: A }); } finally { process.env.SMTP_HOST = "127.0.0.1"; }
    })();
    expect(outcome.emailed).toBe(false);
    expect(outcome.emailOutcome).not.toBe("sent");
    expect(outcome.inviteToken).toBeTruthy(); // the screen offers this link for copying (#737)
    // the person gets the copied link some other way, asks for a code, chooses a password, and accepts
    expect((await post("/api/auth/email/request", { email: NO_MAIL })).status).toBe(200);
    const set = await post("/api/auth/password/set", { email: NO_MAIL, code: "424242", password: PASSWORD });
    expect(set.status).toBe(200);
    const person = clientWith(cookieOf(set));
    await person.tenant.acceptInvitation.mutate({ inviteToken: outcome.inviteToken });
    expect((await person.projects.list.query({ tenantId })).map(project => project.id)).toEqual([A]);
  });
});
