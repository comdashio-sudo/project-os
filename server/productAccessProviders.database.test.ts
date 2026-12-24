import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CLOSED_REFUSAL, whileOwnFileClosed } from "./testing/whileOwnFileClosed";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { appRouter } from "./routers";
import { buildReportDocx } from "./testing/dailyReportDocumentFixture";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// D126-STORE: Zero Data Entry's own screen (#859) on the ONE shared trial and purchase layer (server/productTrials.ts), through the real router, on a real
// database, under the application's restricted role. Synthetic people (*.example.test) and made-up phone numbers; the test removes every row it wrote.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Zero Data Entry on the shared trial layer", () => {
  const stamp = randomUUID().slice(0, 8);
  const names = ["first", "second", "third", "admin"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const caller = (name: Name) => appRouter.createCaller({ user: { id: ids[name], openId: `zdel-${name}-${stamp}`, name, email: `zdel-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" } } as unknown as TrpcContext);
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const clock = { now: Date.UTC(2026, 11, 22, 7, 0, 0) };
  const realNow = Date.now;
  let word = "";

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `zdel-${name}-${stamp}`, name, email: `zdel-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `zdel-${name}-${stamp}`));
      ids[name] = row!.id;
    }
    word = (await buildReportDocx()).toString("base64");
    Date.now = () => clock.now;
  });
  afterAll(async () => {
    Date.now = realNow;
    const db = await getDb(); if (!db) return;
    const list = sql.join(Object.values(ids).map(id => sql`${id}`), sql`, `);
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id IN (${list})`);
    await db.execute(sql`DELETE FROM product_trials WHERE started_by_user_id IN (${list})`);
    const identities = await db.execute(sql`SELECT DISTINCT identity_id FROM product_trial_accounts WHERE user_id IN (${list})`);
    await db.execute(sql`DELETE FROM product_trial_accounts WHERE user_id IN (${list})`);
    for (const row of (identities as unknown as { rows: { identity_id: string }[] }).rows) await db.execute(sql`DELETE FROM product_trial_identities WHERE id = ${row.identity_id}`);
    await db.delete(users).where(like(users.email, `%-${stamp}@example.test`));
  });

  it("shows nothing without a phone number, then (no review: owner's decision 2026-12-22) starts ONE week-long window at the first good file (owner's decision 2026-12-22), keeps it, and counts each good file", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    expect(await code(caller("first").zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word }))).toBe("PROJECT_OS_TRIAL_IDENTITY_REQUIRED");
    // the screen hears why as an answer (no 403 on the page) and sends the person to the store's trial page; the preview above still refuses
    expect(await caller("first").zeroDataEntry.access()).toMatchObject({ state: "blocked", trialEndsAt: null, exportAllowed: false, reason: "PROJECT_OS_TRIAL_IDENTITY_REQUIRED" });
    await caller("first").productTrials.registerIdentity({ phone: "0550000201" });
    // the trial is open at once: no administrator approved anything
    expect(await caller("first").zeroDataEntry.access()).toEqual({ state: "none", trialEndsAt: null, exportAllowed: false });
    const start = clock.now;
    const first = await caller("first").zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word });
    expect(first.preview.errors).toEqual([]);
    expect(first.access).toEqual({ state: "trial_running", trialEndsAt: new Date(start + 7 * 24 * 60 * 60_000).toISOString(), exportAllowed: false, resultsLeft: 24 });
    clock.now += 10 * 60_000;
    expect((await caller("first").zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word })).access.trialEndsAt).toBe(first.access.trialEndsAt);
    expect(await caller("first").productTrials.access({ product: "ZERO_DATA_ENTRY" })).toMatchObject({ state: "trial_active", resultsLeft: 23, trialLengthMs: 7 * 24 * 60 * 60_000 });
    expect(await code(caller("first").zeroDataEntry.export({ fileName: "daily.docx", fileBase64: word }))).toBe("PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT");
  }));

  it("a number an administrator rejected stays refused, even though the trial is open", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    await caller("third").productTrials.registerIdentity({ phone: "0550000277" });
    const mine = (await caller("admin").productTrials.pendingIdentities()).filter(item => item.accounts === 1);
    const db = await getDb();
    const row = await db!.execute(sql`SELECT identity_id FROM product_trial_accounts WHERE user_id = ${ids.third}`);
    const identityId = (row as unknown as { rows: { identity_id: string }[] }).rows[0]!.identity_id;
    expect(mine.some(item => item.identityId === identityId)).toBe(true);
    await caller("admin").productTrials.reviewIdentity({ identityId, approve: false });
    expect(await code(caller("third").zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word }))).toBe("PROJECT_OS_TRIAL_IDENTITY_REJECTED");
  }));

  it("a second account of the same person gets no second trial", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    await caller("second").productTrials.registerIdentity({ phone: "+966 55 000 0201" });
    expect(await code(caller("second").zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word }))).toBe("PROJECT_OS_TRIAL_ALREADY_USED");
  }));

  it("ends on the server's clock with no charge, and opens export only after a recorded purchase", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    clock.now += 7 * 24 * 60 * 60_000 - 10 * 60_000 + 1; // a week and a millisecond after the first result
    expect(await caller("first").zeroDataEntry.access()).toEqual({ state: "trial_ended", trialEndsAt: expect.any(String), exportAllowed: false });
    expect(await code(caller("first").zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word }))).toBe("PROJECT_OS_ZDE_TRIAL_ENDED");
    const db = await getDb();
    const before = await db!.execute(sql`SELECT COUNT(*)::int AS n FROM product_tool_purchases WHERE user_id = ${ids.first}`);
    expect((before as unknown as { rows: { n: number }[] }).rows[0].n).toBe(0);
    await caller("first").productTrials.testPurchase({ product: "ZERO_DATA_ENTRY" });
    expect((await caller("first").zeroDataEntry.access()).exportAllowed).toBe(true);
    const file = await caller("first").zeroDataEntry.export({ fileName: "daily.docx", fileBase64: word });
    expect(file).toBeTruthy();
  }, async () => {
    // closed: no trial could start, and even a recorded purchase opens no reading or export of the buyer's file
    await expect(caller("first").zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word })).rejects.toMatchObject(CLOSED_REFUSAL);
    await caller("first").productTrials.testPurchase({ product: "ZERO_DATA_ENTRY" });
    await expect(caller("first").zeroDataEntry.export({ fileName: "daily.docx", fileBase64: word })).rejects.toMatchObject(CLOSED_REFUSAL);
  }));
});
