import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { whileOwnFileClosed } from "./testing/whileOwnFileClosed";
import { users } from "../drizzle/schema";
import { sampleInvestInput } from "../shared/investFeasibility";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// D126-INVEST on the ONE shared trial and purchase layer (server/productTrials.ts, D126-STORE), through the real router, on a real database, under the
// application's restricted role: an approved identity is needed; the labelled sample never starts the trial; the first result on the customer's own
// figures starts one 30-minute window by the server's clock; a second account of the same person gets no second trial; another person on the same
// network gets their own; the end locks the figures with no charge; export opens only after a recorded purchase. Synthetic people (*.example.test) and
// made-up phone numbers; every row written is removed.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Dashio Invest on the shared trial layer (D126-INVEST)", () => {
  const stamp = randomUUID().slice(0, 8);
  const names = ["first", "second", "neighbour", "admin"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const caller = (name: Name) => appRouter.createCaller({ user: { id: ids[name], openId: `inv-${name}-${stamp}`, name, email: `inv-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" } } as unknown as TrpcContext);
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const clock = { now: Date.UTC(2026, 11, 22, 8, 0, 0) };
  const realNow = Date.now;
  const own = { ...sampleInvestInput(), landPrice: 18_000_000, salePricePerM2: 5_000 };

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `inv-${name}-${stamp}`, name, email: `inv-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `inv-${name}-${stamp}`));
      ids[name] = row!.id;
    }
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
  const approveAll = async () => { for (const item of await caller("admin").productTrials.pendingIdentities()) await caller("admin").productTrials.reviewIdentity({ identityId: item.identityId, approve: true }); };

  it("the sample computes for anyone; the customer's own figures need a phone identity first, and are ready at once after one", whileOwnFileClosed("INVEST", async () => {
    expect((await caller("first").investSimulator.simulate({ data: sampleInvestInput() })).kind).toBe("sample");
    expect(await code(caller("first").investSimulator.simulate({ data: own }))).toBe("PROJECT_OS_TRIAL_IDENTITY_REQUIRED");
    await caller("first").productTrials.registerIdentity({ phone: "0550000301" });
    // owner's order 2026-12-22 («تلقائية بلا تحقق»): ready at once after the phone, no review (the 30 minutes start only at the first result, below)
    expect((await caller("first").productTrials.access({ product: "INVEST" })).state).toBe("trial_available");
  }));

  it("the first result on the customer's own figures starts ONE 30-minute window, kept by later results; export stays locked", whileOwnFileClosed("INVEST", async () => {
    const start = clock.now;
    const first = await caller("first").investSimulator.simulate({ data: own });
    if (first.kind !== "result") throw new Error(`expected a result, got ${first.kind}`);
    expect(first.access).toEqual({ state: "trial", endsAt: new Date(start + 30 * 60_000).toISOString() });
    expect(first.preview.base.netProfit).toBeGreaterThan(0);
    clock.now += 12 * 60_000;
    const later = await caller("first").investSimulator.simulate({ data: { ...own, durationMonths: 26 } });
    expect(later.kind === "result" && later.access.endsAt).toBe(first.access.endsAt);
    expect((await caller("first").productTrials.access({ product: "INVEST" })).state).toBe("trial_active");
    expect(await code(caller("first").investSimulator.export({ data: own }))).toBe("PROJECT_OS_INVEST_EXPORT_LOCKED");
  }));

  it("a second account of the same person gets no second trial; another person on the same network gets their own", whileOwnFileClosed("INVEST", async () => {
    await caller("second").productTrials.registerIdentity({ phone: "+966 55 000 0301" });
    await approveAll();
    expect(await code(caller("second").investSimulator.simulate({ data: own }))).toBe("PROJECT_OS_TRIAL_ALREADY_USED");
    await caller("neighbour").productTrials.registerIdentity({ phone: "0550000302" });
    await approveAll();
    expect((await caller("neighbour").investSimulator.simulate({ data: own })).kind).toBe("result");
  }));

  it("ends on the server's clock with no charge, and opens export only after a recorded purchase", whileOwnFileClosed("INVEST", async () => {
    clock.now += 18 * 60_000 + 1;
    expect(await caller("first").investSimulator.simulate({ data: own })).toEqual({ kind: "locked", access: { state: "ended", endsAt: expect.any(String) } });
    const db = await getDb();
    const purchases = await db!.execute(sql`SELECT COUNT(*)::int AS n FROM product_tool_purchases WHERE user_id = ${ids.first}`);
    expect((purchases as unknown as { rows: { n: number }[] }).rows[0].n).toBe(0);
    expect(await code(caller("first").investSimulator.export({ data: own }))).toBe("PROJECT_OS_INVEST_EXPORT_LOCKED");
    await caller("first").productTrials.testPurchase({ product: "INVEST" });
    const file = await caller("first").investSimulator.export({ data: own });
    expect(Buffer.from(file.base64, "base64").toString("utf8").includes("الربح الصافي")).toBe(true);
    expect((await caller("first").investSimulator.simulate({ data: own })).kind).toBe("result");
  }));
});
