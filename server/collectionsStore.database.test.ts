import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import { like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CLOSED_REFUSAL, whileOwnFileClosed } from "./testing/whileOwnFileClosed";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// D127-COLLECT + D126-STORE (drizzle/0084): the Collections Agent on the ONE shared trial and purchase layer (server/productTrials.ts), through the real
// router, on a real database, under the application's restricted role, and its approved store price (99 SAR a month before VAT). Synthetic people
// (*.example.test) and made-up phone numbers; the test removes every row it wrote.
async function receivables() {
  const book = new ExcelJS.Workbook();
  const ws = book.addWorksheet("الذمم");
  ws.addRow(["رقم الفاتورة", "العميل", "تاريخ الاستحقاق", "المبلغ", "المدفوع", "البريد", "الجوال"]);
  ws.addRow(["INV-1", "شركة المثال", "01/11/2026", 12000, 2000, "ap@client.example.test", "0500000001"]);
  return Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
}

describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Collections Agent on the shared trial layer and in the store", () => {
  const stamp = randomUUID().slice(0, 8);
  const names = ["first", "second", "admin"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const caller = (name: Name) => appRouter.createCaller({ user: { id: ids[name], openId: `cols-${name}-${stamp}`, name, email: `cols-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" } } as unknown as TrpcContext);
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  // after the tool opened again: a week that ran while it was closed gets that time back (server/ownFileClosed), which has its own tests
  const clock = { now: Date.UTC(2027, 0, 12, 8, 0, 0) };
  const realNow = Date.now;
  let sheet = { fileName: "ar.xlsx", fileBase64: "" };

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `cols-${name}-${stamp}`, name, email: `cols-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `cols-${name}-${stamp}`));
      ids[name] = row!.id;
    }
    sheet = { fileName: "ar.xlsx", fileBase64: await receivables() };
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

  it("the store sells it at the approved price, and its page opens the agent's own screen", async () => {
    const db = await getDb();
    const price = await db!.execute(sql`SELECT amount_halalas, unit, tools FROM store_prices WHERE sku = 'COLLECTIONS'`);
    expect((price as unknown as { rows: unknown[] }).rows).toEqual([{ amount_halalas: 9900, unit: "month", tools: ["COLLECTIONS"] }]);
    const front = await caller("first").storeCommerce.storefront();
    expect(JSON.stringify(front)).toContain("COLLECTIONS");
  });

  it("shows nothing without a phone number (as an answer, not an error), then, with no review, ONE one-week window from the first import (owner's «موافق» 2026-12-23, drizzle/0087)", whileOwnFileClosed("COLLECTIONS", async () => {
    expect(await code(caller("first").collections.preview({ sheet }))).toBe("PROJECT_OS_TRIAL_IDENTITY_REQUIRED");
    expect(await caller("first").collections.access()).toMatchObject({ state: "blocked", reason: "PROJECT_OS_TRIAL_IDENTITY_REQUIRED", exportAllowed: false });
    await caller("first").productTrials.registerIdentity({ phone: "0550000301" });
    // owner's yes 2026-12-23: the try-out opens as soon as the number is written, with no administrator's review (OPEN_TRIAL_TOOLS)
    expect(await caller("first").collections.access()).toEqual({ state: "none", trialEndsAt: null, exportAllowed: false });
    const start = clock.now;
    const first = await caller("first").collections.preview({ sheet });
    expect(first.import.imported).toBe(1);
    expect(first.access).toEqual({ state: "trial_running", trialEndsAt: new Date(start + 7 * 86_400_000).toISOString(), exportAllowed: false });
    clock.now += 10 * 60_000;
    expect((await caller("first").collections.preview({ sheet })).access.trialEndsAt).toBe(first.access.trialEndsAt);
    // the browser agent's own call (2026-12-25): a running week is answered as it is, never started again
    expect(await caller("first").collections.start({ lines: 3 })).toEqual(first.access);
    // its own trial: the other tools' trials are untouched
    expect((await caller("first").productTrials.access({ product: "ZERO_DATA_ENTRY" })).state).toBe("trial_available");
    expect(await code(caller("first").collections.export({ sheet }))).toBe("PROJECT_OS_COLLECTIONS_EXPORT_NEEDS_PAYMENT");
  }));

  it("a second account of the same person gets no second trial", whileOwnFileClosed("COLLECTIONS", async () => {
    await caller("second").productTrials.registerIdentity({ phone: "+966 55 000 0301" });
    expect(await code(caller("second").collections.preview({ sheet }))).toBe("PROJECT_OS_TRIAL_ALREADY_USED");
    expect(await code(caller("second").collections.start({ lines: 3 }))).toBe("PROJECT_OS_TRIAL_ALREADY_USED");
  }));

  it("ends on the server's clock with no charge, and opens export only after a recorded purchase", whileOwnFileClosed("COLLECTIONS", async () => {
    clock.now += 7 * 86_400_000 - 10 * 60_000 + 1; // the week from the first import, ten minutes of it spent above
    expect(await caller("first").collections.access()).toMatchObject({ state: "trial_ended", exportAllowed: false });
    expect(await code(caller("first").collections.preview({ sheet }))).toBe("PROJECT_OS_COLLECTIONS_TRIAL_ENDED");
    expect(await code(caller("first").collections.start({ lines: 3 }))).toBe("PROJECT_OS_COLLECTIONS_TRIAL_ENDED");
    const db = await getDb();
    const before = await db!.execute(sql`SELECT COUNT(*)::int AS n FROM product_tool_purchases WHERE user_id = ${ids.first}`);
    expect((before as unknown as { rows: { n: number }[] }).rows[0].n).toBe(0);
    await caller("first").productTrials.testPurchase({ product: "COLLECTIONS" });
    expect((await caller("first").collections.access()).exportAllowed).toBe(true);
    expect((await caller("first").collections.export({ sheet })).fileBase64).toBeTruthy();
  }, async () => {
    // closed: no trial could start, and even a recorded purchase opens no reading or export of the buyer's invoices
    await expect(caller("first").collections.preview({ sheet })).rejects.toMatchObject(CLOSED_REFUSAL);
    await caller("first").productTrials.testPurchase({ product: "COLLECTIONS" });
    await expect(caller("first").collections.export({ sheet })).rejects.toMatchObject(CLOSED_REFUSAL);
  }));
});
