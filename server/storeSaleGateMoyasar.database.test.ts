import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import type { Request, Response } from "express";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { moyasarWebhookHandler } from "./moyasarWebhook";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";
const gate = vi.hoisted(() => ({ closed: ["ZERO_DATA_ENTRY"] as string[] }));
vi.mock("@shared/storeCatalog", async importOriginal => ({ ...(await importOriginal<typeof import("@shared/storeCatalog")>()), ownFileOpen: (id: string) => !gate.closed.includes(id), saleOpen: (id: string) => !gate.closed.includes(id) }));

// The card path of the closed-tool gate (the test checkout and the owner's transfer record: storeSaleGate.database.test.ts). Here the list is the test's own
// (ZERO_DATA_ENTRY closed, AUTOPILOT open), so an open tool can be shown to sell. Through the real router and webhook on a real database; made-up payments.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the DASHIO store's closed-tool gate on the Moyasar card path", () => {
  const stamp = randomUUID().slice(0, 8);
  const SKU = `G${stamp.replace(/[^0-9a-f]/g, "").toUpperCase()}`;
  const OPEN = `${SKU}O`;
  const SECRET = `whsec-${stamp}-${"x".repeat(24)}`;
  const names = ["buyer", "admin"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const ctx = (name: Name) => ({ user: { id: ids[name], openId: `gate-${name}-${stamp}`, name, email: `gate-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" } }) as unknown as TrpcContext;
  const caller = (name: Name) => appRouter.createCaller(ctx(name));
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const saved: Record<string, string | undefined> = {};
  const hook = async (body: unknown) => {
    let status = 0; let json: Record<string, unknown> = {};
    const res = { status(n: number) { status = n; return this; }, json(v: Record<string, unknown>) { json = v; return this; } } as unknown as Response;
    await moyasarWebhookHandler({ body } as Request, res);
    return { status, ...json };
  };
  const notice = (intentId: string, paymentId: string, over: Record<string, unknown> = {}, data: Record<string, unknown> = {}) => ({ type: "payment_paid", secret_token: SECRET, live: false,
    data: { id: paymentId, status: "paid", amount: 11385, currency: "SAR", metadata: { platform: "dashio", intent_id: intentId }, ...data }, ...over });
  const purchases = async (userId: number) => {
    const db = await getDb();
    return ((await db!.execute(sql`SELECT product_code, provider, provider_ref, status, amount_halalas, vat_halalas FROM product_tool_purchases WHERE user_id = ${userId} ORDER BY provider_ref`)) as unknown as { rows: Record<string, unknown>[] }).rows;
  };
  const intentRow = async (id: string) => {
    const db = await getDb();
    return ((await db!.execute(sql`SELECT status, review_reason, moyasar_payment_id, total_halalas FROM store_payment_intents WHERE id = ${id}`)) as unknown as { rows: Record<string, unknown>[] }).rows[0];
  };

  beforeAll(async () => {
    for (const key of ["MOYASAR_TEST_PUBLISHABLE_KEY", "MOYASAR_WEBHOOK_SECRET", "VERCEL_ENV", "VERCEL_GIT_COMMIT_REF", "STORE_TEST_SELL_CLOSED_TOOLS", "STORE_SELLER_NAME", "STORE_SELLER_VAT", "STORE_SELLER_ADDRESS"]) saved[key] = process.env[key];
    // a synthetic seller for the tax invoice (no card sale starts without one); not any real company's details
    process.env.STORE_SELLER_NAME = "بائع اختبار"; process.env.STORE_SELLER_VAT = "300000000000003"; process.env.STORE_SELLER_ADDRESS = "الرياض، عنوان اختبار";
    process.env.MOYASAR_TEST_PUBLISHABLE_KEY = "pk_test_dashiotest";
    process.env.MOYASAR_WEBHOOK_SECRET = SECRET;
    delete process.env.VERCEL_ENV;
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `gate-${name}-${stamp}`, name, email: `gate-${name}-${stamp}@example.test`, loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `gate-${name}-${stamp}`));
      ids[name] = row!.id;
    }
    await db.execute(sql`INSERT INTO store_prices (sku, name_ar, name_en, unit, amount_halalas, tools, sort_order) VALUES
      (${SKU}, 'أداة مغلقة', 'Closed tool', 'month', 9900, ARRAY['ZERO_DATA_ENTRY']::text[], 9200), (${OPEN}, 'أداة مفتوحة', 'Open tool', 'month', 9900, ARRAY['AUTOPILOT']::text[], 9201)`);
  });

  afterAll(async () => {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    const db = await getDb();
    if (!db) return;
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id IN (${ids.buyer}, ${ids.admin})`);
    // a sale with a tax invoice stays (invoices are append-only, and the invoice keeps its sale); the rest is removed
    await db.execute(sql`DELETE FROM store_payment_intents i WHERE user_id IN (${ids.buyer}, ${ids.admin}) AND NOT EXISTS (SELECT 1 FROM store_invoices v WHERE v.intent_id = i.id)`);
    await db.execute(sql`DELETE FROM store_prices WHERE sku IN (${SKU}, ${OPEN})`);
  });

  it("refuses to start a card payment or a test purchase for a closed tool, with a clear message, and sells an open one", async () => {
    expect(await code(caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false }))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    expect(await code(caller("buyer").storeCommerce.testCheckout({ sku: SKU, consent: false }))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    expect(await code(caller("buyer").storeCommerce.moyasarStart({ sku: OPEN, consent: false }))).toBe("no error");
    expect(await purchases(ids.buyer)).toHaveLength(0);
  });

  it("a tool closed after the order started opens nothing when the payment arrives: the payment is kept for the owner to refund", async () => {
    gate.closed = [];
    const { intentId } = await caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false });
    gate.closed = ["ZERO_DATA_ENTRY"];
    expect(await hook(notice(intentId, `pay_${stamp}_closed`))).toMatchObject({ status: 200, outcome: "needs_review" });
    expect(await intentRow(intentId)).toMatchObject({ status: "needs_review", review_reason: "tool_closed" });
    expect(await purchases(ids.buyer)).toHaveLength(0);
  });

  it("on the test copy alone (a staging Preview with its switch on), the payment test may buy a closed tool", async () => {
    process.env.VERCEL_ENV = "preview"; process.env.VERCEL_GIT_COMMIT_REF = "staging"; process.env.STORE_TEST_SELL_CLOSED_TOOLS = "1";
    try {
      expect(await code(caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false }))).toBe("no error");
      process.env.VERCEL_GIT_COMMIT_REF = "main";
      expect(await code(caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false }))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
      process.env.VERCEL_GIT_COMMIT_REF = "staging"; delete process.env.STORE_TEST_SELL_CLOSED_TOOLS;
      expect(await code(caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false }))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    } finally { delete process.env.VERCEL_ENV; delete process.env.VERCEL_GIT_COMMIT_REF; delete process.env.STORE_TEST_SELL_CLOSED_TOOLS; }
  });
});
