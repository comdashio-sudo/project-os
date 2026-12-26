import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { recordFirstPaidUse } from "./productTrials";
import { appRouter } from "./routers";
import { buildReportDocx } from "./testing/dailyReportDocumentFixture";
import { isTestDatabaseUrl } from "./testing/testDatabase";
// every tool counts as open here; the closed-tool gate has its own tests (server/storeSaleGate*.database.test.ts)
vi.mock("@shared/storeCatalog", async importOriginal => ({ ...(await importOriginal<typeof import("@shared/storeCatalog")>()), ownFileOpen: () => true, saleOpen: () => true }));

// Owner, 2026-12-23: a refund within 7 days only if nothing was used, none after the first use. The first use of a paid tool is stamped once on its purchase
// (product_tool_purchases.first_used_at, drizzle/0089), by the server, after a paid result on the buyer's own work; reading the access never stamps it.
// Synthetic people (*.example.test); the test removes every row it wrote.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the first use of a paid tool", () => {
  const stamp = randomUUID().slice(0, 8);
  const names = ["zde", "kit", "none"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const caller = (name: Name) => appRouter.createCaller({ user: { id: ids[name], openId: `fu-${name}-${stamp}`, name, email: `fu-${name}-${stamp}@example.test`, loginMethod: "test", role: "user" } } as unknown as TrpcContext);
  const realNow = Date.now;
  // the purchase is written at the database's own clock (paid_at default now()), so the test's clock starts just after it
  const clock = { now: realNow() + 60_000 };
  let word = "";
  const firstUse = async (name: Name, product: string) => {
    const db = await getDb();
    const result = await db!.execute(sql`SELECT first_used_at, status FROM product_tool_purchases WHERE user_id = ${ids[name]} AND product_code = ${product} ORDER BY paid_at`);
    // a raw query hands the time back as text: read it as a date, so the test compares instants
    return (result as unknown as { rows: { first_used_at: string | Date | null; status: string }[] }).rows.map(row => ({ ...row, first_used_at: row.first_used_at === null ? null : new Date(row.first_used_at) }));
  };

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `fu-${name}-${stamp}`, name, email: `fu-${name}-${stamp}@example.test`, loginMethod: "test", role: "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `fu-${name}-${stamp}`));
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
    await db.delete(users).where(like(users.email, `%-${stamp}@example.test`));
  });

  it("Zero Data Entry: a bought tool is unused until its first paid result on the buyer's own file, then keeps that first time", async () => {
    await caller("zde").productTrials.testPurchase({ product: "ZERO_DATA_ENTRY" });
    expect(await firstUse("zde", "ZERO_DATA_ENTRY")).toEqual([{ first_used_at: null, status: "paid" }]);
    // reading the access, and a file that could not be read, are not a use
    await caller("zde").zeroDataEntry.access();
    await caller("zde").productTrials.access({ product: "ZERO_DATA_ENTRY" });
    await caller("zde").zeroDataEntry.preview({ fileName: "empty.docx", fileBase64: Buffer.from("not a document").toString("base64") }).catch(() => undefined);
    expect((await firstUse("zde", "ZERO_DATA_ENTRY"))[0]!.first_used_at).toBeNull();
    clock.now += 60_000;
    const used = clock.now;
    expect((await caller("zde").zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word })).access.state).toBe("paid");
    expect((await firstUse("zde", "ZERO_DATA_ENTRY"))[0]!.first_used_at?.getTime()).toBe(used);
    clock.now += 60_000;
    await caller("zde").zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word });
    expect((await firstUse("zde", "ZERO_DATA_ENTRY"))[0]!.first_used_at?.getTime()).toBe(used);
  });

  it("a ready solution in the browser: the full version's first action stamps a paid purchase once, and nothing else", async () => {
    // no purchase: the same answer, nothing written
    expect(await caller("none").productTrials.usedFullVersion({ product: "PROFIT_LENS" })).toEqual({ ok: true });
    expect(await firstUse("none", "PROFIT_LENS")).toEqual([]);
    await caller("kit").productTrials.testPurchase({ product: "PROFIT_LENS" });
    clock.now += 60_000;
    const used = clock.now;
    expect(await caller("kit").productTrials.usedFullVersion({ product: "PROFIT_LENS" })).toEqual({ ok: true });
    clock.now += 60_000;
    await caller("kit").productTrials.usedFullVersion({ product: "PROFIT_LENS" });
    expect((await firstUse("kit", "PROFIT_LENS"))[0]!.first_used_at?.getTime()).toBe(used);
    // another tool the person did not buy stays without a stamp, and a tool outside the eight is refused by the input
    expect(await firstUse("kit", "MENU_PROFIT")).toEqual([]);
    await expect(caller("kit").productTrials.usedFullVersion({ product: "ZERO_DATA_ENTRY" as never })).rejects.toThrow();
  });

  it("stamps only a paid purchase: a refunded or cancelled one keeps no first use, and a payment after the use waits for its own first use", async () => {
    const db = await getDb();
    await db!.execute(sql`INSERT INTO product_tool_purchases (id, user_id, product_code, provider, provider_ref, status, paid_at) VALUES
      (${randomUUID()}, ${ids.none}, 'INVEST', 'mock', ${`MOCK-${randomUUID()}`}, 'refunded', ${new Date(clock.now - 60_000)}),
      (${randomUUID()}, ${ids.none}, 'INVEST', 'mock', ${`MOCK-${randomUUID()}`}, 'paid', ${new Date(clock.now + 3_600_000)})`);
    expect(await recordFirstPaidUse(ids.none, "INVEST", () => new Date(clock.now))).toBe(0);
    expect((await firstUse("none", "INVEST")).map(row => row.first_used_at)).toEqual([null, null]);
  });
});
