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
// every tool counts as open here; the closed-tool gate has its own tests (server/storeSaleGate*.database.test.ts)
vi.mock("@shared/storeCatalog", async importOriginal => ({ ...(await importOriginal<typeof import("@shared/storeCatalog")>()), ownFileOpen: () => true, saleOpen: () => true }));

// Owner's P0 order 2026-12-22 («المسار المجاني»): a card payment through Moyasar opens the item only from Moyasar's verified webhook, at the server's own
// frozen price, once. Through the real router and the real webhook handler on a real database under the application's restricted role. Synthetic people
// (*.example.test), the test's own price row, made-up payment ids; no network, nothing charged.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the DASHIO store's Moyasar payment", () => {
  const stamp = randomUUID().slice(0, 8);
  const SKU = `M${stamp.replace(/[^0-9a-f]/g, "").toUpperCase()}`;
  const SECRET = `whsec-${stamp}-${"x".repeat(24)}`;
  const names = ["buyer", "other"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const ctx = (name: Name) => ({ user: { id: ids[name], openId: `moy-${name}-${stamp}`, name, email: `moy-${name}-${stamp}@example.test`, loginMethod: "test", role: "user" } }) as unknown as TrpcContext;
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
    for (const key of ["MOYASAR_TEST_PUBLISHABLE_KEY", "MOYASAR_WEBHOOK_SECRET", "VERCEL_ENV", "STORE_SELLER_NAME", "STORE_SELLER_VAT", "STORE_SELLER_ADDRESS"]) saved[key] = process.env[key];
    // a synthetic seller for the tax invoice (no card sale starts without one); not any real company's details
    process.env.STORE_SELLER_NAME = "بائع اختبار"; process.env.STORE_SELLER_VAT = "300000000000003"; process.env.STORE_SELLER_ADDRESS = "الرياض، عنوان اختبار";
    process.env.MOYASAR_TEST_PUBLISHABLE_KEY = "pk_test_dashiotest";
    process.env.MOYASAR_WEBHOOK_SECRET = SECRET;
    delete process.env.VERCEL_ENV;
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `moy-${name}-${stamp}`, name, email: `moy-${name}-${stamp}@example.test`, loginMethod: "test", role: "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `moy-${name}-${stamp}`));
      ids[name] = row!.id;
    }
    await db.execute(sql`INSERT INTO store_prices (sku, name_ar, name_en, unit, amount_halalas, tools, sort_order) VALUES
      (${SKU}, 'موظف اختبار', 'Test employee', 'month', 9900, ARRAY['ZERO_DATA_ENTRY','AUTOPILOT']::text[], 9200)`);
  });

  afterAll(async () => {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    const db = await getDb();
    if (!db) return;
    await db.execute(sql`DELETE FROM product_tool_purchases WHERE user_id IN (${ids.buyer}, ${ids.other})`);
    // a sale with a tax invoice stays (invoices are append-only, and the invoice keeps its sale); the rest is removed
    await db.execute(sql`DELETE FROM store_payment_intents i WHERE user_id IN (${ids.buyer}, ${ids.other}) AND NOT EXISTS (SELECT 1 FROM store_invoices v WHERE v.intent_id = i.id)`);
    await db.execute(sql`DELETE FROM store_prices WHERE sku = ${SKU}`);
  });

  it("says the store takes Moyasar here, and a press freezes the server's own total on an intent that only its owner can read", async () => {
    expect((await caller("buyer").storeCommerce.paymentMode()).mode).toBe("moyasar");
    const started = await caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false });
    expect(started.quote.totalHalalas).toBe(11385);
    expect(started.payUrl).toBe(`/pay/${started.intentId}`);
    const mine = await caller("buyer").storeCommerce.moyasarIntent({ id: started.intentId });
    expect(mine).toMatchObject({ status: "pending", totalHalalas: 11385, live: false, tools: ["ZERO_DATA_ENTRY", "AUTOPILOT"] }); // the bought tools: the pay page opens the first once paid
    expect(mine.form).toMatchObject({ amount: 11385, currency: "SAR", publishable_api_key: "pk_test_dashiotest", metadata: { platform: "dashio", intent_id: started.intentId } });
    expect(JSON.stringify(mine)).not.toContain(SECRET);
    expect(await code(caller("other").storeCommerce.moyasarIntent({ id: started.intentId }))).toBe("PROJECT_OS_MOYASAR_INTENT_NOT_FOUND");
    expect(await purchases(ids.buyer)).toHaveLength(0);
  });

  it("keeps the six done-for-you services off card payment until the owner sets their refund rule (2026-12-23)", async () => {
    for (const sku of ["P6_MONTHLY_UPDATE", "P6_SMALL", "P6_MEDIUM", "POWER_BI", "FEASIBILITY_STUDY", "SMALL_AUTOMATION"])
      expect(await code(caller("buyer").storeCommerce.moyasarStart({ sku, consent: false }))).toBe("PROJECT_OS_STORE_NOT_SELF_SERVE");
  });

  it("refuses a notice without the secret or from live mode, and keeps a wrong amount for the owner without opening anything", async () => {
    const { intentId } = await caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false });
    expect(await hook(notice(intentId, `pay_${stamp}_bad1`, { secret_token: "nope" }))).toMatchObject({ status: 401, code: "bad_signature" });
    expect(await hook(notice(intentId, `pay_${stamp}_bad2`, { live: true }))).toMatchObject({ status: 401, code: "mode_mismatch" });
    expect(await hook(notice(intentId, `pay_${stamp}_bad3`, {}, { amount: 100 }))).toMatchObject({ status: 200, outcome: "needs_review" });
    expect(await intentRow(intentId)).toMatchObject({ status: "needs_review", review_reason: "amount_mismatch" });
    expect(await purchases(ids.buyer)).toHaveLength(0);
  });

  it("opens the item's tools once for a matching payment, records nothing more when the notice comes again, and a full refund ends the access", async () => {
    const { intentId } = await caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false });
    const pay = `pay_${stamp}_ok`;
    expect(await hook(notice(intentId, pay))).toMatchObject({ status: 200, outcome: "paid" });
    let rows = await purchases(ids.buyer);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ provider: "moyasar", provider_ref: pay, status: "paid", amount_halalas: 9900, vat_halalas: 1485 });
    expect(rows[1]).toMatchObject({ provider_ref: `${pay}-1`, amount_halalas: null });
    expect(await hook(notice(intentId, pay))).toMatchObject({ status: 200, outcome: "duplicate" });
    expect(await purchases(ids.buyer)).toHaveLength(2);
    // a second, different payment for the same intent is kept for the owner and opens nothing more
    expect(await hook(notice(intentId, `pay_${stamp}_twice`))).toMatchObject({ outcome: "needs_review" });
    expect(await purchases(ids.buyer)).toHaveLength(2);
    expect(await hook(notice(intentId, pay, { type: "payment_refunded" }, { status: "refunded", refunded: 5000 }))).toMatchObject({ outcome: "needs_review" });
    rows = await purchases(ids.buyer);
    expect(rows.every(row => row.status === "paid")).toBe(true);
    // the sale stays paid; the owner sees why it needs a look
    expect(await intentRow(intentId)).toMatchObject({ status: "paid", moyasar_payment_id: pay, review_reason: `partial_refund:${pay}` });
  });

  it("a full refund of a paid intent sets its purchases to refunded", async () => {
    const { intentId } = await caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false });
    const pay = `pay_${stamp}_refund`;
    expect(await hook(notice(intentId, pay))).toMatchObject({ outcome: "paid" });
    expect(await hook(notice(intentId, pay, { type: "payment_refunded" }, { status: "refunded", refunded: 11385 }))).toMatchObject({ outcome: "refunded" });
    const rows = (await purchases(ids.buyer)).filter(row => String(row.provider_ref).startsWith(pay));
    expect(rows).toHaveLength(2);
    expect(rows.every(row => row.status === "refunded")).toBe(true);
    expect(await intentRow(intentId)).toMatchObject({ status: "refunded" });
  });

  it("never applies a payment that lands after the 30 minutes at the old price, and ignores another platform's payment", async () => {
    const { intentId } = await caller("other").storeCommerce.moyasarStart({ sku: SKU, consent: false });
    const db = await getDb();
    await db!.execute(sql`UPDATE store_payment_intents SET expires_at = now() - interval '1 minute' WHERE id = ${intentId}`);
    expect((await caller("other").storeCommerce.moyasarIntent({ id: intentId })).status).toBe("expired");
    expect((await caller("other").storeCommerce.moyasarIntent({ id: intentId })).form).toBeNull();
    expect(await hook(notice(intentId, `pay_${stamp}_late`))).toMatchObject({ outcome: "needs_review" });
    expect(await intentRow(intentId)).toMatchObject({ review_reason: "paid_after_expiry" });
    expect(await hook(notice(intentId, `pay_${stamp}_amr`, {}, { metadata: { platform: "amrasco", intent_id: intentId } }))).toMatchObject({ status: 200, ignored: "other_platform" });
    expect(await purchases(ids.other)).toHaveLength(0);
  });
});
