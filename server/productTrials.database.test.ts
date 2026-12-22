import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { TRIAL_MS, assertToolOperation, getToolAccess, identityHash, normalisePhone, previewThroughTrial, recordTestPurchase } from "./productTrials";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Owner's order D126 / M79 on a real database, under the application's restricted role, through the real router where a person calls it. Synthetic people only
// (*.example.test) and made-up phone numbers, of which only a hash is stored; the test removes every row it wrote.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the trial and purchase layer of the standalone tools", () => {
  const stamp = randomUUID().slice(0, 8);
  const names = ["sameA", "sameB", "netC", "netD", "admin", "payer", "refused"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  // two accounts of ONE person (same phone, two e-mails), two other people (different phones; the network they share is never read), an administrator, a payer
  const phones: Record<Exclude<Name, "admin">, string> = { sameA: "0550000101", sameB: "+966 55 000 0101", netC: "0550000102", netD: "0550000103", payer: "0550000104", refused: "0550000105" };
  const caller = (name: Name) => appRouter.createCaller({ user: { id: ids[name], openId: `trial-${name}-${stamp}`, name, email: `trial-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" } } as unknown as TrpcContext);
  const success = (preview: string) => async () => ({ success: true, preview });

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `trial-${name}-${stamp}`, name, email: `trial-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `trial-${name}-${stamp}`));
      ids[name] = row!.id;
    }
  });
  afterAll(async () => {
    const db = await getDb(); if (!db) return;
    const list = sql.join(Object.values(ids).map(id => sql`${id}`), sql`, `);
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id IN (${list})`);
    await db.execute(sql`DELETE FROM product_trials WHERE started_by_user_id IN (${list})`);
    const identities = await db.execute(sql`SELECT DISTINCT identity_id FROM product_trial_accounts WHERE user_id IN (${list})`);
    await db.execute(sql`DELETE FROM product_trial_accounts WHERE user_id IN (${list})`);
    for (const row of (identities as unknown as { rows: { identity_id: string }[] }).rows) await db.execute(sql`DELETE FROM product_trial_identities WHERE id = ${row.identity_id}`);
    await db.delete(users).where(like(users.email, `%-${stamp}@example.test`));
  });

  const approveAll = async () => {
    for (const item of await caller("admin").productTrials.pendingIdentities()) await caller("admin").productTrials.reviewIdentity({ identityId: item.identityId, approve: true });
  };

  it("brings one phone written three ways to one form, and never keeps the number", () => {
    expect(normalisePhone("0550000101")).toBe("966550000101");
    expect(normalisePhone("+966 55 000 0101")).toBe("966550000101");
    expect(normalisePhone("00966550000101")).toBe("966550000101");
    expect(normalisePhone("12ab")).toBeNull();
    expect(identityHash("966550000101")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("gives nothing before an identity, and preview only at once after a phone, with no review step (owner's order 2026-12-22)", async () => {
    expect((await caller("sameA").productTrials.access({ product: "ZERO_DATA_ENTRY" })).state).toBe("identity_required");
    expect((await caller("sameA").productTrials.registerIdentity({ phone: phones.sameA })).identity).toBe("approved");
    const ready = await caller("sameA").productTrials.access({ product: "ZERO_DATA_ENTRY" });
    expect(ready.state).toBe("trial_available");
    expect(ready.allowed).toEqual({ preview: true, export: false, download: false, share: false, raw: false, bulk_api: false, storage_link: false });
    // approved at once means no person looked at it: an administrator still finds it to reject afterwards, and nobody else may list it
    const db = await getDb();
    const [row] = (await db!.execute(sql`SELECT i.status, i.reviewed_at FROM product_trial_identities i JOIN product_trial_accounts a ON a.identity_id = i.id WHERE a.user_id = ${ids.sameA}`) as unknown as { rows: { status: string; reviewed_at: Date | null }[] }).rows;
    expect(row).toMatchObject({ status: "approved", reviewed_at: null });
    expect((await caller("admin").productTrials.pendingIdentities()).some(item => item.status === "approved")).toBe(true);
    await expect(caller("netC").productTrials.pendingIdentities()).rejects.toThrow("PROJECT_OS_LICENSING_ADMIN_REQUIRED");
  });

  it("an identity an administrator rejected afterwards gets nothing, and giving the number again does not bring it back", async () => {
    await caller("refused").productTrials.registerIdentity({ phone: phones.refused });
    const db = await getDb();
    const [row] = (await db!.execute(sql`SELECT identity_id FROM product_trial_accounts WHERE user_id = ${ids.refused}`) as unknown as { rows: { identity_id: string }[] }).rows;
    await caller("admin").productTrials.reviewIdentity({ identityId: row!.identity_id, approve: false });
    const refused = await caller("refused").productTrials.access({ product: "INVEST" });
    expect(refused.state).toBe("identity_rejected");
    expect(Object.values(refused.allowed).every(value => value === false)).toBe(true);
    await expect(previewThroughTrial(ids.refused, "INVEST", success("x"))).rejects.toThrow();
    expect((await caller("refused").productTrials.registerIdentity({ phone: phones.refused })).identity).toBe("rejected");
    expect((await caller("admin").productTrials.pendingIdentities()).some(item => item.identityId === row!.identity_id)).toBe(false);
  });

  it("two e-mails of one person are ONE identity: the second account gets no trial of its own (rejection with two accounts)", async () => {
    await caller("sameB").productTrials.registerIdentity({ phone: phones.sameB });
    const db = await getDb();
    const linked = await db!.execute(sql`SELECT count(DISTINCT identity_id)::int AS n FROM product_trial_accounts WHERE user_id IN (${ids.sameA}, ${ids.sameB})`);
    expect((linked as unknown as { rows: { n: number }[] }).rows[0]!.n).toBe(1);
    await approveAll();
    const t0 = new Date();
    const first = await previewThroughTrial(ids.sameA, "ZERO_DATA_ENTRY", success("12 + 8 = 20, not 22"), () => t0);
    expect(first.access.state).toBe("trial_active");
    expect(first.access.trialEndsAt).toBe(new Date(t0.getTime() + TRIAL_MS).toISOString());
    const second = await caller("sameB").productTrials.access({ product: "ZERO_DATA_ENTRY" });
    expect(second.state).toBe("trial_used_by_other_account");
    await expect(previewThroughTrial(ids.sameB, "ZERO_DATA_ENTRY", success("x"))).rejects.toThrow("PROJECT_OS_TRIAL_ALREADY_USED");
    // and the account cannot escape by giving another number
    await expect(caller("sameB").productTrials.registerIdentity({ phone: "0550000199" })).rejects.toThrow("PROJECT_OS_TRIAL_IDENTITY_ALREADY_SET");
  });

  it("two people on one network are two identities, each with their own trial (the network is never read)", async () => {
    await caller("netC").productTrials.registerIdentity({ phone: phones.netC });
    await caller("netD").productTrials.registerIdentity({ phone: phones.netD });
    await approveAll();
    expect((await previewThroughTrial(ids.netC, "INVEST", success("break-even"))).access.state).toBe("trial_active");
    expect((await previewThroughTrial(ids.netD, "INVEST", success("break-even"))).access.state).toBe("trial_active");
  });

  it("starts at the first SUCCESSFUL result only, is preview only, and locks export, download, share, raw, bulk and storage links", async () => {
    await caller("payer").productTrials.registerIdentity({ phone: phones.payer });
    await approveAll();
    const failed = await previewThroughTrial(ids.payer, "AUTOPILOT", async () => ({ success: false, preview: "could not read the file" }));
    expect(failed.access.state).toBe("trial_available");
    for (const operation of ["export", "download", "share", "raw", "bulk_api", "storage_link"] as const) {
      await expect(assertToolOperation(ids.payer, "AUTOPILOT", operation)).rejects.toThrow("PROJECT_OS_TRIAL_PREVIEW_ONLY");
    }
    const started = await previewThroughTrial(ids.payer, "AUTOPILOT", success("7 rows read"));
    expect(started.access.state).toBe("trial_active");
    await expect(assertToolOperation(ids.payer, "AUTOPILOT", "export")).rejects.toThrow("PROJECT_OS_TRIAL_PREVIEW_ONLY");
  });

  it("ends after 30 minutes of server time with nothing charged, and a new sign-in or device restarts nothing", async () => {
    const db = await getDb();
    const [trial] = (await db!.execute(sql`SELECT first_result_at, expires_at FROM product_trials WHERE started_by_user_id = ${ids.sameA} AND product_code = 'ZERO_DATA_ENTRY'`) as unknown as { rows: { first_result_at: Date; expires_at: Date }[] }).rows;
    const after = () => new Date(new Date(trial!.expires_at).getTime() + 1000);
    const expired = await getToolAccess(ids.sameA, "ZERO_DATA_ENTRY", after);
    expect(expired.state).toBe("trial_expired");
    expect(Object.values(expired.allowed).every(value => value === false)).toBe(true);
    await expect(assertToolOperation(ids.sameA, "ZERO_DATA_ENTRY", "preview", after)).rejects.toThrow("PROJECT_OS_TRIAL_EXPIRED");
    await expect(previewThroughTrial(ids.sameA, "ZERO_DATA_ENTRY", success("again"), after)).rejects.toThrow("PROJECT_OS_TRIAL_EXPIRED");
    // nothing was bought or charged on the way
    const purchases = await db!.execute(sql`SELECT count(*)::int AS n FROM product_tool_purchases WHERE user_id = ${ids.sameA}`);
    expect((purchases as unknown as { rows: { n: number }[] }).rows[0]!.n).toBe(0);
    // the database itself keeps the start fixed and the length 30 minutes
    await expect(db!.execute(sql`UPDATE product_trials SET first_result_at = now(), expires_at = now() + interval '30 minutes' WHERE started_by_user_id = ${ids.sameA}`)).rejects.toThrow();
    await expect(db!.execute(sql`INSERT INTO product_trials (id, identity_id, product_code, started_by_user_id, first_result_at, expires_at) SELECT ${randomUUID()}, identity_id, 'AUTOPILOT', ${ids.sameA}, now(), now() + interval '2 hours' FROM product_trial_accounts WHERE user_id = ${ids.sameA}`)).rejects.toThrow();
  });

  it("opens every operation after a purchase the server recorded (test provider, test environment only), and refuses the test provider in production", async () => {
    await expect(recordTestPurchase(ids.payer, "AUTOPILOT", { NODE_ENV: "production" } as NodeJS.ProcessEnv)).rejects.toThrow("PROJECT_OS_TEST_PAYMENT_DISABLED");
    await expect(recordTestPurchase(ids.payer, "AUTOPILOT", { VERCEL_ENV: "production" } as NodeJS.ProcessEnv)).rejects.toThrow("PROJECT_OS_TEST_PAYMENT_DISABLED");
    const bought = await caller("payer").productTrials.testPurchase({ product: "AUTOPILOT" });
    expect(bought.purchaseRef).toMatch(/^MOCK-/);
    expect(bought.access.state).toBe("paid");
    for (const operation of ["export", "download", "share", "raw", "bulk_api", "storage_link"] as const) await expect(assertToolOperation(ids.payer, "AUTOPILOT", operation)).resolves.toMatchObject({ state: "paid" });
    // the purchase is for that tool only
    expect((await getToolAccess(ids.payer, "INVEST")).state).toBe("trial_available");
  });
});
