import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CLOSED_REFUSAL, whileOwnFileClosed } from "./testing/whileOwnFileClosed";
import { users } from "../drizzle/schema";
import { sampleInvestInput } from "../shared/investFeasibility";
import { plannedActuals } from "../shared/investMonitor";
import type { Mailer, OutgoingMail } from "./_core/auth/mailer";
import type { TrpcContext } from "./_core/context";
import { withSystemContext } from "./_core/database";
import { getDb } from "./db";
import type { MailGateConfig } from "./emailGate";
import { runInvestWeeklySummaries } from "./investStudies";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// DASHIO Invest, the weekly summary of a kept study (migration 0083), through the real router and the real job on a real database under the application's
// restricted role. Off until its owner switches it on; switching on needs the payment, switching off never does; nobody else can touch the choice. The job
// sends one mail per person (never twice in seven days, even when it runs twice), nothing while the platform's mail is off, nothing to a person who has not
// paid, waits when the day's budget is spent, and gives the study back to tomorrow when a send fails. Synthetic people (*.example.test); a fake sender.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Dashio Invest: the weekly summary of a kept study", () => {
  const stamp = randomUUID().slice(0, 8);
  const names = ["owner", "other", "admin"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const caller = (name: Name) => appRouter.createCaller({ user: { id: ids[name], openId: `iws-${name}-${stamp}`, name, email: `iws-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" } } as unknown as TrpcContext);
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const own = { ...sampleInvestInput(), landPrice: 18_000_000 };
  const sold = { ...plannedActuals(own), asOfMonth: 8, soldArea: 5_000, soldValue: 5_000 * 4_900 };
  const open: MailGateConfig = { dailyLimit: 100_000, loginReserve: 0, perMinute: 1_000, pauseMs: 15 * 60_000, blockReservedDomains: false };
  const inbox: OutgoingMail[] = [];
  const good: Mailer = { send: async mail => { inbox.push(mail); } };
  const broken: Mailer = { send: async () => { throw new Error("SMTP down"); } };
  const run = (mailer: Mailer | null, now: Date, gate: MailGateConfig = open) => withSystemContext("test: the daily job's weekly Invest summaries", () => runInvestWeeklySummaries({ mailer, now, gate }));
  const mine = () => inbox.filter(mail => mail.to.endsWith(`-${stamp}@example.test`));
  let studyId = "";
  const directStudy = async (userId: number, on: boolean) => {
    const db = await getDb(); const id = randomUUID();
    await db!.execute(sql`INSERT INTO invest_studies (id, user_id, name, input, cashflow, weekly_summary) VALUES (${id}, ${userId}, ${"Plot " + stamp}, ${JSON.stringify(own)}::jsonb, ${JSON.stringify({})}::jsonb, ${on})`);
    return id;
  };

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `iws-${name}-${stamp}`, name, email: `iws-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `iws-${name}-${stamp}`));
      ids[name] = row!.id;
    }
  });
  afterAll(async () => {
    const db = await getDb(); if (!db) return;
    const list = sql.join(Object.values(ids).map(id => sql`${id}`), sql`, `);
    await db.execute(sql`DELETE FROM invest_studies WHERE user_id IN (${list})`);
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id IN (${list})`);
    await db.execute(sql`DELETE FROM product_trials WHERE started_by_user_id IN (${list})`);
    const identities = await db.execute(sql`SELECT DISTINCT identity_id FROM product_trial_accounts WHERE user_id IN (${list})`);
    await db.execute(sql`DELETE FROM product_trial_accounts WHERE user_id IN (${list})`);
    for (const row of (identities as unknown as { rows: { identity_id: string }[] }).rows) await db.execute(sql`DELETE FROM product_trial_identities WHERE id = ${row.identity_id}`);
    await db.delete(users).where(like(users.email, `%-${stamp}@example.test`));
  });

  it("is off for a new study; switching on needs the payment, nobody else can switch it, and switching off is always open", whileOwnFileClosed("INVEST", async () => {
    await caller("owner").productTrials.registerIdentity({ phone: "0550000501" });
    for (const item of await caller("admin").productTrials.pendingIdentities()) await caller("admin").productTrials.reviewIdentity({ identityId: item.identityId, approve: true });
    await caller("owner").productTrials.testPurchase({ product: "INVEST" });
    const saved = await caller("owner").investSimulator.saveStudy({ name: "North plot", data: own });
    studyId = saved.kind === "saved" ? saved.id : "";
    expect((await caller("owner").investSimulator.listStudies())[0]).toEqual(expect.objectContaining({ id: studyId, weeklySummary: false }));
    expect(await code(caller("other").investSimulator.setWeeklySummary({ studyId, on: true }))).toBe("PROJECT_OS_INVEST_STUDY_NOT_FOUND");
    const unpaid = await directStudy(ids.other, false);
    expect(await code(caller("other").investSimulator.setWeeklySummary({ studyId: unpaid, on: true }))).toBe("PROJECT_OS_TRIAL_IDENTITY_REQUIRED"); // no verified identity, so no purchase
    await caller("other").productTrials.registerIdentity({ phone: "0550000502" });
    for (const item of await caller("admin").productTrials.pendingIdentities()) await caller("admin").productTrials.reviewIdentity({ identityId: item.identityId, approve: true });
    expect(await caller("other").investSimulator.setWeeklySummary({ studyId: unpaid, on: true })).toEqual({ kind: "locked", access: expect.objectContaining({ state: expect.any(String) }) });
    expect(await caller("other").investSimulator.setWeeklySummary({ studyId: unpaid, on: false })).toEqual({ kind: "saved", weeklySummary: false, mailOn: false });
    expect(await caller("owner").investSimulator.setWeeklySummary({ studyId, on: true })).toEqual({ kind: "saved", weeklySummary: true, mailOn: false });
    expect((await caller("owner").investSimulator.listStudies())[0]).toEqual(expect.objectContaining({ id: studyId, weeklySummary: true }));
    await caller("owner").investSimulator.addStudyCheck({ studyId, actuals: sold });
  }));

  it("sends nothing while the platform's mail is off, and nothing to a person who has not paid", whileOwnFileClosed("INVEST", async () => {
    expect(await run(null, new Date())).toEqual({ enabled: false });
    await directStudy(ids.other, true); // switched on in the database, but the person never paid
    const now = new Date();
    const outcome = await run(good, now);
    expect(outcome).toEqual(expect.objectContaining({ enabled: true, sent: expect.any(Number) }));
    expect(mine().map(mail => mail.to)).toEqual([`iws-owner-${stamp}@example.test`]);
    const mail = mine()[0]!;
    expect(mail.subject).toBe("ملخص Dashio Invest الأسبوعي (1) | Dashio Invest weekly summary (1)");
    expect(mail.text).toContain("• North plot (حتى الشهر 8): ");
    expect(mail.text).toContain("أقل من الخطة");
    expect(mail.text).toContain("• North plot (to month 8): ");
  }, async () => {
    // closed: no study can be kept, and the weekly run still sends nothing to a person who has not paid
    await expect(caller("owner").investSimulator.saveStudy({ name: "North plot", data: own })).rejects.toMatchObject(CLOSED_REFUSAL);
    expect(await run(null, new Date())).toEqual({ enabled: false });
    await directStudy(ids.other, true);
    expect(await run(good, new Date())).toEqual(expect.objectContaining({ enabled: true }));
    expect(mine().map(mail => mail.to)).not.toContain(`iws-other-${stamp}@example.test`);
  }));

  it("never sends twice in seven days, waits when the day's budget is spent, and gives a failed send back to tomorrow", whileOwnFileClosed("INVEST", async () => {
    const day = 24 * 60 * 60 * 1000;
    const start = Date.now();
    await run(good, new Date(start + 60_000));
    await run(good, new Date(start + 6 * day));
    expect(mine()).toHaveLength(1);
    const spent = await run(good, new Date(start + 8 * day), { ...open, dailyLimit: 1, loginReserve: 1 });
    expect(spent).toEqual(expect.objectContaining({ sent: 0, deferred: expect.any(Number) }));
    expect(mine()).toHaveLength(1);
    const failed = await run(broken, new Date(start + 8 * day));
    expect(failed).toEqual(expect.objectContaining({ failed: expect.any(Number) }));
    expect(mine()).toHaveLength(1);
    await run(good, new Date(start + 8 * day + 60_000));
    expect(mine()).toHaveLength(2);
  }, async () => {
    // closed: following a kept study is refused, and the weekly run sends nothing new on a study it cannot follow
    await expect(caller("owner").investSimulator.addStudyCheck({ studyId: await directStudy(ids.owner, true), actuals: sold })).rejects.toMatchObject(CLOSED_REFUSAL);
  }));

  it("sends nothing once its owner switches it off", whileOwnFileClosed("INVEST", async () => {
    await caller("owner").investSimulator.setWeeklySummary({ studyId, on: false });
    await run(good, new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
    expect(mine()).toHaveLength(2);
  }, async () => {
    // closed: the owner can still switch off the weekly summary of a study kept before the tool closed
    const kept = await directStudy(ids.owner, true);
    expect(await caller("owner").investSimulator.setWeeklySummary({ studyId: kept, on: false })).toEqual(expect.objectContaining({ kind: "saved", weeklySummary: false }));
  }));
});
