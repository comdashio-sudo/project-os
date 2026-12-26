import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { OWN_FILE_CLOSED_PERIODS, ownFileOpen } from "../shared/storeCatalog";
import { TRIAL_MS, TRIAL_RESULT_LIMIT, WEEK_TRIAL_MS, assertToolOperation, getToolAccess, identityHash, normalisePhone, previewThroughTrial, recordTestPurchase, trialEnd } from "./productTrials";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Owner's order D126 / M79 on a real database, under the application's restricted role, through the real router where a person calls it. Synthetic people only
// (*.example.test) and made-up phone numbers, of which only a hash is stored; the test removes every row it wrote.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the trial and purchase layer of the standalone tools", () => {
  const stamp = randomUUID().slice(0, 8);
  const names = ["sameA", "sameB", "netC", "netD", "admin", "payer"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  // two accounts of ONE person (same phone, two e-mails), two other people (different phones; the network they share is never read), an administrator, a payer
  const phones: Record<Exclude<Name, "admin">, string> = { sameA: "0550000101", sameB: "+966 55 000 0101", netC: "0550000102", netD: "0550000103", payer: "0550000104" };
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

  it("gives nothing before an identity, and nothing while it waits for review on a reviewed tool (Autopilot)", async () => {
    expect((await caller("sameA").productTrials.access({ product: "AUTOPILOT" })).state).toBe("identity_required");
    await caller("sameA").productTrials.registerIdentity({ phone: phones.sameA });
    const pending = await caller("sameA").productTrials.access({ product: "AUTOPILOT" });
    expect(pending.state).toBe("identity_pending");
    expect(pending.reviewRequired).toBe(true);
    expect(Object.values(pending.allowed).every(value => value === false)).toBe(true);
    await expect(caller("netC").productTrials.pendingIdentities()).rejects.toThrow("PROJECT_OS_LICENSING_ADMIN_REQUIRED");
  });

  it("opens Zero Data Entry's and Dashio Invest's trial at the phone number, with no review (owner's decision 2026-12-22), and only preview", async () => {
    const open = await caller("sameA").productTrials.access({ product: "ZERO_DATA_ENTRY" });
    expect(open).toMatchObject({ state: "trial_available", identity: "pending_review", reviewRequired: false });
    expect(open.allowed).toMatchObject({ preview: true, export: false, download: false, share: false });
    // Dashio Invest opens the same way (owner's order 2026-12-22, «تلقائية بلا تحقق»)
    expect(await caller("sameA").productTrials.access({ product: "INVEST" })).toMatchObject({ state: "trial_available", identity: "pending_review", reviewRequired: false, allowed: { preview: true, export: false } });
    // and the Collections Agent (owner's yes 2026-12-23, «موافق»): a number written is enough, a reviewed tool (Autopilot) still waits
    expect(await caller("sameA").productTrials.access({ product: "COLLECTIONS" })).toMatchObject({ state: "trial_available", identity: "pending_review", reviewRequired: false, allowed: { preview: true, export: false } });
    expect(await caller("sameA").productTrials.access({ product: "AUTOPILOT" })).toMatchObject({ state: "identity_pending", reviewRequired: true });
    // the identity itself is not rewritten: it still waits in the administrator's list
    expect((await caller("admin").productTrials.pendingIdentities()).length).toBeGreaterThan(0);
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
    expect(first.access.trialEndsAt).toBe(new Date(t0.getTime() + WEEK_TRIAL_MS).toISOString()); // Zero Data Entry: a week (owner, 2026-12-22)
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

  it("ends when its window ends (a week for Zero Data Entry) with nothing charged, and a new sign-in or device restarts nothing", async () => {
    const db = await getDb();
    const [trial] = (await db!.execute(sql`SELECT first_result_at, expires_at FROM product_trials WHERE started_by_user_id = ${ids.sameA} AND product_code = 'ZERO_DATA_ENTRY'`) as unknown as { rows: { first_result_at: Date; expires_at: Date }[] }).rows;
    const after = () => new Date(new Date(trial!.expires_at).getTime() + 1000);
    if ((OWN_FILE_CLOSED_PERIODS.ZERO_DATA_ENTRY ?? []).some(period => !period.to)) {
      // while the tool is closed to buyers' own files the week stands still: a second past its stored end it has not ended
      const paused = await getToolAccess(ids.sameA, "ZERO_DATA_ENTRY", after);
      expect(paused.state).not.toBe("trial_expired");
      // and with no closing it ends exactly at its stored end, which is what getToolAccess reads through trialEnd
      expect(trialEnd("ZERO_DATA_ENTRY", new Date(trial!.first_result_at), new Date(trial!.expires_at), after().getTime(), {}).getTime()).toBe(new Date(trial!.expires_at).getTime());
    } else {
      await expect(assertToolOperation(ids.sameA, "ZERO_DATA_ENTRY", "preview", after)).rejects.toThrow("PROJECT_OS_TRIAL_EXPIRED");
      await expect(previewThroughTrial(ids.sameA, "ZERO_DATA_ENTRY", success("again"), after)).rejects.toThrow("PROJECT_OS_TRIAL_EXPIRED");
    }
    // the same trial with its tool open (no closing at all): the normal week ends on time, a second past its stored end, whether or not the tool is closed
    // today, so this check never goes quiet while Zero Data Entry is closed (coordinator, 2026-12-24)
    {
      const ended = await getToolAccess(ids.sameA, "ZERO_DATA_ENTRY", after, {});
      expect(ended.state).toBe("trial_expired");
      expect(ended.trialEndsAt).toBe(new Date(trial!.expires_at).toISOString());
      expect(Object.values(ended.allowed).every(value => value === false)).toBe(true);
      const justBefore = await getToolAccess(ids.sameA, "ZERO_DATA_ENTRY", () => new Date(new Date(trial!.expires_at).getTime() - 1000), {});
      expect(justBefore.state).not.toBe("trial_expired");
    }
    // nothing was bought or charged on the way
    const purchases = await db!.execute(sql`SELECT count(*)::int AS n FROM product_tool_purchases WHERE user_id = ${ids.sameA}`);
    expect((purchases as unknown as { rows: { n: number }[] }).rows[0]!.n).toBe(0);
    // the database itself keeps the start fixed and the length 30 minutes
    await expect(db!.execute(sql`UPDATE product_trials SET first_result_at = now(), expires_at = now() + interval '30 minutes' WHERE started_by_user_id = ${ids.sameA}`)).rejects.toThrow();
    await expect(db!.execute(sql`INSERT INTO product_trials (id, identity_id, product_code, started_by_user_id, first_result_at, expires_at) SELECT ${randomUUID()}, identity_id, 'AUTOPILOT', ${ids.sameA}, now(), now() + interval '2 hours' FROM product_trial_accounts WHERE user_id = ${ids.sameA}`)).rejects.toThrow();
  });

  it("Zero Data Entry lasts a week and reads at most 25 files; the other tools keep 30 minutes; the database holds both rules (owner, 2026-12-22)", async () => {
    const db = await getDb();
    // payer's AUTOPILOT trial (started above) is still 30 minutes: only Zero Data Entry got the week
    const [auto] = (await db!.execute(sql`SELECT first_result_at, expires_at FROM product_trials WHERE started_by_user_id = ${ids.payer} AND product_code = 'AUTOPILOT'`) as unknown as { rows: { first_result_at: Date; expires_at: Date }[] }).rows;
    expect(new Date(auto!.expires_at).getTime() - new Date(auto!.first_result_at).getTime()).toBe(TRIAL_MS);
    // a fresh Zero Data Entry trial for payer: the first result counts one, each further result one more, and the 26th is refused
    const t0 = new Date();
    const first = await previewThroughTrial(ids.payer, "ZERO_DATA_ENTRY", success("file 1"), () => t0);
    expect(first.access).toMatchObject({ state: "trial_active", trialLengthMs: WEEK_TRIAL_MS, resultsLeft: TRIAL_RESULT_LIMIT - 1 });
    for (let n = 2; n <= TRIAL_RESULT_LIMIT; n++) await previewThroughTrial(ids.payer, "ZERO_DATA_ENTRY", success(`file ${n}`), () => t0);
    const spent = await getToolAccess(ids.payer, "ZERO_DATA_ENTRY", () => t0);
    expect(spent).toMatchObject({ state: "trial_limit_reached", resultsLeft: 0 });
    expect(Object.values(spent.allowed).every(value => value === false)).toBe(true);
    await expect(previewThroughTrial(ids.payer, "ZERO_DATA_ENTRY", success("file 26"), () => t0)).rejects.toThrow("PROJECT_OS_TRIAL_RESULT_LIMIT");
    // a failed read counts nothing (the ceiling counts results, not attempts)
    const [row] = (await db!.execute(sql`SELECT results_used, expires_at FROM product_trials WHERE started_by_user_id = ${ids.payer} AND product_code = 'ZERO_DATA_ENTRY'`) as unknown as { rows: { results_used: number; expires_at: Date }[] }).rows;
    expect(row!.results_used).toBe(TRIAL_RESULT_LIMIT);
    expect(new Date(row!.expires_at).toISOString()).toBe(new Date(t0.getTime() + WEEK_TRIAL_MS).toISOString());
    // the database refuses a counter past 25, and a week for any tool but Zero Data Entry
    await expect(db!.execute(sql`UPDATE product_trials SET results_used = 26 WHERE started_by_user_id = ${ids.payer} AND product_code = 'ZERO_DATA_ENTRY'`)).rejects.toThrow();
    await expect(db!.execute(sql`INSERT INTO product_trials (id, identity_id, product_code, started_by_user_id, first_result_at, expires_at) SELECT ${randomUUID()}, identity_id, 'INVEST', ${ids.payer}, now(), now() + interval '7 days' FROM product_trial_accounts WHERE user_id = ${ids.payer}`)).rejects.toThrow();
  });

  it("an early 30-minute Collections trial has its week from the first result, once: it moves for nothing and nobody starts it again (coordinator, 2026-12-25)", async () => {
    const db = await getDb();
    const start = new Date(Date.now() - 2 * 86_400_000), week = start.getTime() + WEEK_TRIAL_MS;
    const seed = (user: number, end: number, used = 1) => db!.execute(sql`INSERT INTO product_trials (id, identity_id, product_code, started_by_user_id, first_result_at, expires_at, results_used) SELECT ${randomUUID()}, identity_id, 'COLLECTIONS', ${user}, ${start.toISOString()}::timestamptz, ${new Date(end).toISOString()}::timestamptz, ${used} FROM product_trial_accounts WHERE user_id = ${user}`);
    const stored = async (user: number) => ((await db!.execute(sql`SELECT first_result_at, expires_at, results_used FROM product_trials WHERE started_by_user_id = ${user} AND product_code = 'COLLECTIONS'`)) as unknown as { rows: { first_result_at: Date; expires_at: Date; results_used: number }[] }).rows;
    // netC tried it when it lasted 30 minutes; today it runs, and ends seven days after that first result
    await seed(ids.netC, start.getTime() + TRIAL_MS);
    const running = await getToolAccess(ids.netC, "COLLECTIONS", undefined, {});
    expect(running).toMatchObject({ state: "trial_active", trialEndsAt: new Date(week).toISOString(), resultsLeft: TRIAL_RESULT_LIMIT - 1 });
    expect(running.allowed).toMatchObject({ preview: true, export: false });
    // using it moves neither the start nor the end, and the row keeps the 30 minutes it was written with
    await previewThroughTrial(ids.netC, "COLLECTIONS", success("file 2"));
    expect((await getToolAccess(ids.netC, "COLLECTIONS", undefined, {})).trialEndsAt).toBe(new Date(week).toISOString());
    const [row, ...others] = await stored(ids.netC);
    expect(others).toHaveLength(0);
    expect(new Date(row!.first_result_at).getTime()).toBe(start.getTime());
    expect(new Date(row!.expires_at).getTime()).toBe(start.getTime() + TRIAL_MS);
    // NEGATIVE: over a second after the week, and a month later nothing starts it again
    expect((await getToolAccess(ids.netC, "COLLECTIONS", () => new Date(week - 1000), {})).state).toBe("trial_active");
    expect((await getToolAccess(ids.netC, "COLLECTIONS", () => new Date(week + 1000), {})).state).toBe("trial_expired");
    const monthLater = () => new Date(week + 30 * 86_400_000);
    await expect(previewThroughTrial(ids.netC, "COLLECTIONS", success("again"), monthLater)).rejects.toThrow("PROJECT_OS_TRIAL_EXPIRED");
    expect(await stored(ids.netC)).toHaveLength(1);
    // NEGATIVE: netD had the full week, and gets nothing on top of it
    await seed(ids.netD, week);
    expect((await getToolAccess(ids.netD, "COLLECTIONS", undefined, {})).trialEndsAt).toBe(new Date(week).toISOString());
    expect((await getToolAccess(ids.netD, "COLLECTIONS", () => new Date(week + 1000), {})).state).toBe("trial_expired");
    // NEGATIVE: an early trial that used its 25 readings is told that, not that its week is over, and the week opens no more of them
    await seed(ids.payer, start.getTime() + TRIAL_MS, TRIAL_RESULT_LIMIT);
    expect(await getToolAccess(ids.payer, "COLLECTIONS", undefined, {})).toMatchObject({ state: "trial_limit_reached", resultsLeft: 0 });
    await expect(previewThroughTrial(ids.payer, "COLLECTIONS", success("file 26"))).rejects.toThrow("PROJECT_OS_TRIAL_RESULT_LIMIT");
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
  it("while a tool is closed to buyers' own files nobody can start its try-out: the server refuses the file and writes no trial (coordinator, 2026-12-24)", async () => {
    const db = await getDb();
    // netD has an approved identity and has never tried Zero Data Entry
    const before = await getToolAccess(ids.netD, "ZERO_DATA_ENTRY");
    expect(before.state).toBe("trial_available");
    const tried = caller("netD").zeroDataEntry.preview({ fileName: "daily-report.docx", fileBase64: Buffer.from("PK synthetic").toString("base64") });
    if (ownFileOpen("ZERO_DATA_ENTRY")) { await tried.catch(() => undefined); return; }
    await expect(tried).rejects.toThrow("PROJECT_OS_OWN_FILE_CLOSED");
    const rows = await db!.execute(sql`SELECT count(*)::int AS n FROM product_trials WHERE started_by_user_id = ${ids.netD} AND product_code = 'ZERO_DATA_ENTRY'`);
    expect((rows as unknown as { rows: { n: number }[] }).rows[0]!.n).toBe(0);
    expect((await getToolAccess(ids.netD, "ZERO_DATA_ENTRY")).state).toBe("trial_available");
  });
});
