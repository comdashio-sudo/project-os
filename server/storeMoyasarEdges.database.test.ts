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

// The cases the test purchase must cover beyond the happy path (coordinator note 2026-12-23, owner's order V6 §2): a refused card, a payment the buyer
// abandons, a notice that arrives late or out of order, and the access each one leaves. Owner's P0 order 2026-12-22 («المسار المجاني»): a card payment through Moyasar opens the item only from Moyasar's verified webhook, at the server's own
// frozen price, once. Through the real router and the real webhook handler on a real database under the application's restricted role. Synthetic people
// (*.example.test), the test's own price row, made-up payment ids; no network, nothing charged.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the DASHIO store's Moyasar payment: refusals, cancelled payments and notices out of order", () => {
  const stamp = randomUUID().slice(0, 8);
  const SKU = `E${stamp.replace(/[^0-9a-f]/g, "").toUpperCase()}`;
  const SECRET = `whsec-${stamp}-${"x".repeat(24)}`;
  const names = ["buyer", "other"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const ctx = (name: Name) => ({ user: { id: ids[name], openId: `moye-${name}-${stamp}`, name, email: `moye-${name}-${stamp}@example.test`, loginMethod: "test", role: "user" } }) as unknown as TrpcContext;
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
      await db.insert(users).values({ openId: `moye-${name}-${stamp}`, name, email: `moye-${name}-${stamp}@example.test`, loginMethod: "test", role: "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `moye-${name}-${stamp}`));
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

  const invoices = async (intentId: string) => {
    const db = await getDb();
    return ((await db!.execute(sql`SELECT kind FROM store_invoices WHERE intent_id = ${intentId} ORDER BY kind`)) as unknown as { rows: { kind: string }[] }).rows.map(row => row.kind);
  };
  const open = async (userId: number, ref: string) => (await purchases(userId)).filter(row => String(row.provider_ref).startsWith(ref) && row.status === "paid").length;

  it("a refused card opens nothing and issues no invoice; the same order paid again afterwards opens once, and a late refusal after that changes nothing", async () => {
    const { intentId } = await caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false });
    const bad = `pay_${stamp}_declined`;
    expect(await hook(notice(intentId, bad, { type: "payment_failed" }, { status: "failed" }))).toMatchObject({ status: 200, outcome: "failed" });
    expect(await intentRow(intentId)).toMatchObject({ status: "failed" });
    expect(await open(ids.buyer, bad)).toBe(0);
    expect(await invoices(intentId)).toEqual([]);
    const good = `pay_${stamp}_retry`;
    expect(await hook(notice(intentId, good))).toMatchObject({ outcome: "paid" });
    expect(await open(ids.buyer, good)).toBe(2);
    expect(await invoices(intentId)).toEqual(["invoice"]);
    // the refusal of the first try, delivered again after the payment: the sale stays as it is
    expect(await hook(notice(intentId, bad, { type: "payment_failed" }, { status: "failed" }))).toMatchObject({ outcome: "failed" });
    expect(await intentRow(intentId)).toMatchObject({ status: "paid", moyasar_payment_id: good });
    expect(await open(ids.buyer, good)).toBe(2);
  });

  it("a payment the buyer abandons opens nothing, and once its 30 minutes pass the page offers no form and nothing is charged by the store", async () => {
    const { intentId } = await caller("other").storeCommerce.moyasarStart({ sku: SKU, consent: false });
    expect((await caller("other").storeCommerce.moyasarIntent({ id: intentId })).status).toBe("pending");
    expect(await purchases(ids.other)).toHaveLength(0);
    const db = await getDb();
    await db!.execute(sql`UPDATE store_payment_intents SET expires_at = now() - interval '1 minute' WHERE id = ${intentId}`);
    const later = await caller("other").storeCommerce.moyasarIntent({ id: intentId });
    expect(later.status).toBe("expired");
    expect(later.form).toBeNull();
    expect(await purchases(ids.other)).toHaveLength(0);
    expect(await invoices(intentId)).toEqual([]);
  });

  it("a notice that arrives late, after the buyer's page has already been waiting, still opens the item once while the order is open", async () => {
    const { intentId } = await caller("other").storeCommerce.moyasarStart({ sku: SKU, consent: false });
    // the buyer is back on the pay page and it is still checking: nothing is open yet
    expect((await caller("other").storeCommerce.moyasarIntent({ id: intentId })).status).toBe("pending");
    const db = await getDb();
    // the notice comes 29 minutes after the order started
    await db!.execute(sql`UPDATE store_payment_intents SET expires_at = now() + interval '1 minute' WHERE id = ${intentId}`);
    const pay = `pay_${stamp}_late_ok`;
    expect(await hook(notice(intentId, pay))).toMatchObject({ outcome: "paid" });
    expect((await caller("other").storeCommerce.moyasarIntent({ id: intentId })).status).toBe("paid");
    expect(await open(ids.other, pay)).toBe(2);
  });

  it("a refund notice that arrives before its payment notice opens nothing and leaves the order for the owner", async () => {
    const { intentId } = await caller("other").storeCommerce.moyasarStart({ sku: SKU, consent: false });
    const pay = `pay_${stamp}_early_refund`;
    expect(await hook(notice(intentId, pay, { type: "payment_refunded" }, { status: "refunded", refunded: 11385 }))).toMatchObject({ outcome: "needs_review" });
    expect(await hook(notice(intentId, pay))).toMatchObject({ outcome: "needs_review" });
    expect(await open(ids.other, pay)).toBe(0);
    expect(await invoices(intentId)).toEqual([]);
    expect(await intentRow(intentId)).toMatchObject({ status: "needs_review" });
  });

  it("a void before settlement ends the access like a full refund, with a credit note that names the invoice", async () => {
    const { intentId } = await caller("buyer").storeCommerce.moyasarStart({ sku: SKU, consent: false });
    const pay = `pay_${stamp}_void`;
    expect(await hook(notice(intentId, pay))).toMatchObject({ outcome: "paid" });
    expect(await open(ids.buyer, pay)).toBe(2);
    expect(await hook(notice(intentId, pay, { type: "payment_voided" }, { status: "voided" }))).toMatchObject({ outcome: "refunded" });
    expect(await open(ids.buyer, pay)).toBe(0);
    expect(await invoices(intentId)).toEqual(["credit_note", "invoice"]);
    expect(await hook(notice(intentId, pay, { type: "payment_voided" }, { status: "voided" }))).toMatchObject({ outcome: "duplicate" });
    expect(await invoices(intentId)).toEqual(["credit_note", "invoice"]);
  });
});
