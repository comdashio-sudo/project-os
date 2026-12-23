import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { READY_SOLUTION_CODES } from "./productTrials";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Owner's approval 2026-12-23 (drizzle/0086): the eight ready solutions are sold once each, before the 15% VAT, on the ONE trial and purchase layer.
// They run in the visitor's browser, so the server only answers whether a signed-in person bought one («paid»), which unlocks the full version.
// Through the real router, on a real database, under the application's restricted role. Synthetic people (*.example.test); every row it wrote is removed.
const PRICES: Record<(typeof READY_SOLUTION_CODES)[number], number> = {
  PROFIT_LENS: 3900, MENU_PROFIT: 5900, SHOP_STOCK: 7900, INSTANT_DASHBOARD: 7900, REPORT_FACTORY: 5900, QUOTE_BUILDER: 4900, SMART_COMPARE: 6900, CASHFLOW_SIMULATOR: 7900, DECK_BUILDER: 7900,
};

describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the seven ready solutions in the store (drizzle/0086)", () => {
  const stamp = randomUUID().slice(0, 8);
  let buyer = 0;
  const caller = () => appRouter.createCaller({ user: { id: buyer, openId: `ready-${stamp}`, name: "buyer", email: `ready-${stamp}@example.test`, loginMethod: "test", role: "user" } } as unknown as TrpcContext);

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    await db.insert(users).values({ openId: `ready-${stamp}`, name: "buyer", email: `ready-${stamp}@example.test`, loginMethod: "test", role: "user" });
    const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `ready-${stamp}`));
    buyer = row!.id;
  });
  afterAll(async () => {
    const db = await getDb(); if (!db) return;
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id = ${buyer}`);
    await db.delete(users).where(like(users.email, `ready-${stamp}@example.test`));
  });

  it("each is a one-time price the owner approved, opening only its own tool", async () => {
    const db = await getDb();
    for (const code of READY_SOLUTION_CODES) {
      const price = await db!.execute(sql`SELECT amount_halalas, unit, tools FROM store_prices WHERE sku = ${code}`);
      expect((price as unknown as { rows: unknown[] }).rows, code).toEqual([{ amount_halalas: PRICES[code], unit: "once", tools: [code] }]);
    }
    const front = JSON.stringify(await caller().storeCommerce.storefront());
    for (const code of READY_SOLUTION_CODES) expect(front, code).toContain(code);
  });

  it("NEGATIVE: nothing is unlocked before a recorded purchase, and buying one unlocks only that one", async () => {
    for (const code of READY_SOLUTION_CODES) expect((await caller().productTrials.access({ product: code })).state, code).not.toBe("paid");
    await caller().productTrials.testPurchase({ product: "MENU_PROFIT" });
    expect((await caller().productTrials.access({ product: "MENU_PROFIT" })).state).toBe("paid");
    for (const code of READY_SOLUTION_CODES.filter(item => item !== "MENU_PROFIT")) expect((await caller().productTrials.access({ product: code })).state, code).not.toBe("paid");
  });
});
