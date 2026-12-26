import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { users } from "../drizzle/schema";
import { getDb } from "./db";
import { getToolAccess } from "./productTrials";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Owner, 2026-12-23 («لا يُجدَّد تلقائياً»): a monthly purchase opens its tools for one month (a bundle's month for each of its tools); a refund opens
// nothing; a single Invest study and a purchase with no price row stay open as before. Synthetic people (*.example.test); every row is removed.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the paid month of a store purchase", () => {
  const stamp = randomUUID().slice(0, 8);
  const ids: number[] = [];
  const person = async (name: string) => {
    const db = await getDb();
    await db!.insert(users).values({ openId: `sub-${name}-${stamp}`, name, email: `sub-${name}-${stamp}@example.test`, loginMethod: "test", role: "user" });
    const [row] = await db!.select({ id: users.id }).from(users).where(like(users.openId, `sub-${name}-${stamp}`));
    ids.push(row!.id); return row!.id;
  };
  const buy = async (userId: number, product: string, sku: string | null, paidAt: string, status = "paid") => {
    const db = await getDb();
    await db!.execute(sql`INSERT INTO product_tool_purchases (id, user_id, product_code, provider, provider_ref, status, sku, paid_at)
      VALUES (${randomUUID()}, ${userId}, ${product}, 'mock', ${`MOCK-${randomUUID()}`}, ${status}, ${sku}, ${new Date(paidAt)})`);
  };
  const access = (userId: number, product: "ZERO_DATA_ENTRY" | "AUTOPILOT" | "INVEST", iso: string) => getToolAccess(userId, product, () => new Date(new Date(iso).getTime()));

  beforeAll(async () => { if (!(await getDb())) throw new Error("Database not available"); });
  afterAll(async () => {
    const db = await getDb(); if (!db || !ids.length) return;
    const list = sql.join(ids.map(id => sql`${id}`), sql`, `);
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id IN (${list})`);
    await db.delete(users).where(like(users.email, `%-${stamp}@example.test`));
  });

  it("a bundle's month opens each of its tools to its last moment and closes them at the first moment after, saying the period ended", async () => {
    const buyer = await person("bundle");
    await buy(buyer, "ZERO_DATA_ENTRY", "DOCS_EMPLOYEE", "2026-12-23T10:00:00.000Z");
    await buy(buyer, "AUTOPILOT", "DOCS_EMPLOYEE", "2026-12-23T10:00:00.000Z");
    for (const tool of ["ZERO_DATA_ENTRY", "AUTOPILOT"] as const) {
      expect(await access(buyer, tool, "2027-01-23T09:59:59.999Z")).toMatchObject({ state: "paid", paidUntil: "2027-01-23T10:00:00.000Z", subscriptionEnded: false });
      const after = await access(buyer, tool, "2027-01-23T10:00:00.000Z");
      expect(after.state).not.toBe("paid");
      expect(after).toMatchObject({ paidUntil: "2027-01-23T10:00:00.000Z", subscriptionEnded: true });
      expect(after.allowed.export).toBe(false);
    }
  });

  it("an early renewal runs on from the current end; a late one from its own payment; a refunded month opens nothing", async () => {
    const early = await person("early");
    await buy(early, "ZERO_DATA_ENTRY", "DOCS_EMPLOYEE", "2026-12-23T10:00:00.000Z");
    await buy(early, "ZERO_DATA_ENTRY", "DOCS_EMPLOYEE", "2027-01-10T08:00:00.000Z");
    expect((await access(early, "ZERO_DATA_ENTRY", "2027-02-23T09:59:00.000Z")).paidUntil).toBe("2027-02-23T10:00:00.000Z");
    const late = await person("late");
    await buy(late, "ZERO_DATA_ENTRY", "DOCS_EMPLOYEE", "2026-12-23T10:00:00.000Z");
    await buy(late, "ZERO_DATA_ENTRY", "DOCS_EMPLOYEE", "2027-02-01T08:00:00.000Z");
    expect(await access(late, "ZERO_DATA_ENTRY", "2027-02-15T00:00:00.000Z")).toMatchObject({ state: "paid", paidUntil: "2027-03-01T08:00:00.000Z" });
    const refunded = await person("refunded");
    await buy(refunded, "ZERO_DATA_ENTRY", "DOCS_EMPLOYEE", "2026-12-23T10:00:00.000Z", "refunded");
    expect(await access(refunded, "ZERO_DATA_ENTRY", "2026-12-24T00:00:00.000Z")).toMatchObject({ paidUntil: null, subscriptionEnded: false });
    expect((await access(refunded, "ZERO_DATA_ENTRY", "2026-12-24T00:00:00.000Z")).state).not.toBe("paid");
  });

  it("a single Invest study and a purchase with no price row stay open with no end", async () => {
    const study = await person("study");
    await buy(study, "INVEST", "INVEST_STUDY", "2026-01-01T10:00:00.000Z");
    expect(await access(study, "INVEST", "2027-06-01T00:00:00.000Z")).toMatchObject({ state: "paid", paidUntil: null, subscriptionEnded: false });
    const old = await person("old");
    await buy(old, "INVEST", null, "2026-01-01T10:00:00.000Z");
    expect(await access(old, "INVEST", "2027-06-01T00:00:00.000Z")).toMatchObject({ state: "paid", paidUntil: null });
  });
});
