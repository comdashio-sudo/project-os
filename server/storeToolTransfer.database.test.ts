import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import type { Request, Response } from "express";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// A store tool sold by bank transfer with its tax invoice (coordinator, 2026-12-31: Menu Profit first, its sale opened only once quality passes it). The
// owner fixes an order on the tool's own price row, records the buyer's transfer, and the tool opens in the buyer's account for good; by card, the same
// order opens it from Moyasar's webhook and its refund closes it. While the tool is held from sale nothing is ordered or recorded. Here the gate is
// opened for MENU_PROFIT only (as removing it from SALE_HELD would), and every other tool keeps its real gate.
const gate = vi.hoisted(() => ({ menuOpen: false }));
vi.mock("./storeSaleGate", async original => {
  const actual = await original<typeof import("./storeSaleGate")>();
  const opened = (tools: readonly string[]) => gate.menuOpen && tools.length > 0 && tools.every(tool => tool === "MENU_PROFIT");
  return { ...actual,
    saleBlocked: (tools: readonly string[], ...rest: Parameters<typeof actual.saleBlocked> extends [unknown, ...infer R] ? R : never) => opened(tools) ? false : actual.saleBlocked(tools, ...rest),
    saleRefusal: (tools: readonly string[], ...rest: Parameters<typeof actual.saleRefusal> extends [unknown, ...infer R] ? R : never) => opened(tools) ? null : actual.saleRefusal(tools, ...rest) };
});
const { appRouter } = await import("./routers");
const { moyasarWebhookHandler } = await import("./moyasarWebhook");
const { getToolAccess } = await import("./productTrials");

describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("a store tool sold by transfer or card through an order the owner fixes", () => {
  const stamp = randomUUID().slice(0, 8);
  const SECRET = `whsec-${stamp}-${"t".repeat(24)}`;
  const names = ["buyer", "admin"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const email = (name: Name) => `tooltransfer-${name}-${stamp}@example.test`;
  const ctx = (name: Name) => ({ user: { id: ids[name], openId: `tt-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: name === "admin" ? "admin" : "user" } }) as unknown as TrpcContext;
  const caller = (name: Name) => appRouter.createCaller(ctx(name));
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const saved: Record<string, string | undefined> = {};
  const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
  const rows = async <T>(query: ReturnType<typeof sql>) => (((await (await getDb())!.execute(query)) as unknown as { rows: T[] }).rows);
  const order = (over: Partial<{ sku: string; speed: "normal" | "urgent" }> = {}) => caller("admin").storeCommerce.serviceOrderCreate({ buyerEmail: email("buyer"), sku: "MENU_PROFIT",
    speed: "normal", scope: "Menu Profit, one-off purchase by bank transfer.", deliverBy: today, ...over });
  const hook = async (body: unknown) => {
    let status = 0; let json: Record<string, unknown> = {};
    const res = { status(n: number) { status = n; return this; }, json(v: Record<string, unknown>) { json = v; return this; } } as unknown as Response;
    await moyasarWebhookHandler({ body } as Request, res);
    return { status, ...json };
  };
  const notice = (type: string, intentId: string, paymentId: string, amount: number, data: Record<string, unknown> = {}) => ({ type, secret_token: SECRET, live: false,
    data: { id: paymentId, status: type === "payment_paid" ? "paid" : "refunded", amount, currency: "SAR", metadata: { platform: "dashio", intent_id: intentId }, ...data } });

  beforeAll(async () => {
    for (const key of ["MOYASAR_LIVE_ENABLED", "MOYASAR_LIVE_PUBLISHABLE_KEY", "STORE_SERVICE_PAYMENTS", "MOYASAR_TEST_PUBLISHABLE_KEY", "MOYASAR_WEBHOOK_SECRET", "VERCEL_ENV", "STORE_SELLER_NAME", "STORE_SELLER_VAT", "STORE_SELLER_ADDRESS", "OWNER_EMAIL"]) saved[key] = process.env[key];
    process.env.STORE_SELLER_NAME = "بائع اختبار"; process.env.STORE_SELLER_VAT = "300000000000003"; process.env.STORE_SELLER_ADDRESS = "الرياض، عنوان اختبار";
    process.env.STORE_SERVICE_PAYMENTS = "1";
    delete process.env.VERCEL_ENV; delete process.env.OWNER_EMAIL; delete process.env.MOYASAR_LIVE_ENABLED; delete process.env.MOYASAR_TEST_PUBLISHABLE_KEY; delete process.env.MOYASAR_WEBHOOK_SECRET;
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `tt-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `tt-${name}-${stamp}`));
      ids[name] = row!.id;
    }
  });

  afterAll(async () => {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    gate.menuOpen = false;
  });

  it("while Menu Profit is held from sale (SALE_HELD), no order is fixed for it; a tool closed to buyers' own files is refused the same way", async () => {
    expect(await code(order())).toBe("PROJECT_OS_SALE_HELD");
    expect(await code(order({ sku: "ZERO_DATA_ENTRY" }))).not.toBe("no error");
  });

  it("once open: the order is the row's price with the VAT (67.85), one speed; the recorded transfer opens the tool for good with its invoice, and records nothing twice", async () => {
    gate.menuOpen = true;
    expect(await code(order({ speed: "urgent" }))).toBe("PROJECT_OS_SERVICE_NO_URGENT");
    expect((await getToolAccess(ids.buyer, "MENU_PROFIT")).state).not.toBe("paid");
    const fixed = await order();
    expect([fixed.netHalalas, fixed.vatHalalas, fixed.totalHalalas]).toEqual([5900, 885, 6785]);
    const recorded = await caller("admin").storeCommerce.serviceTransferRecord({ id: fixed.orderId, bankRef: `TT-${stamp}` });
    expect(recorded.recorded).toBe(true);
    const access = await getToolAccess(ids.buyer, "MENU_PROFIT");
    expect([access.state, access.paidUntil]).toEqual(["paid", null]);
    // one purchase row, with no amount (the sale's amount is the order's and its invoice's), and one invoice of 67.85
    const purchases = await rows<{ provider: string; provider_ref: string; amount_halalas: number | null; sku: string }>(sql`SELECT provider, provider_ref, amount_halalas, sku FROM product_tool_purchases WHERE user_id = ${ids.buyer}`);
    expect(purchases).toEqual([{ provider: "manual", provider_ref: `ORDER-${fixed.orderId}`, amount_halalas: null, sku: "MENU_PROFIT" }]);
    const invoices = await rows<{ total_halalas: number; kind: string }>(sql`SELECT total_halalas, kind FROM store_invoices WHERE service_order_id = ${fixed.orderId}`);
    expect(invoices).toEqual([{ total_halalas: 6785, kind: "invoice" }]);
    expect(await code(caller("admin").storeCommerce.serviceTransferRecord({ id: fixed.orderId, bankRef: `TT-${stamp}` }))).toBe("PROJECT_OS_SERVICE_ORDER_NOT_PAYABLE");
    expect((await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM product_tool_purchases WHERE user_id = ${ids.buyer}`))[0]!.n).toBe(1);
  });

  it("a transfer recorded after the tool went back to held records nothing: the order stays unpaid, no tool, no invoice", async () => {
    gate.menuOpen = true;
    const fixed = await order();
    gate.menuOpen = false;
    expect(await code(caller("admin").storeCommerce.serviceTransferRecord({ id: fixed.orderId, bankRef: `TT2-${stamp}` }))).toBe("PROJECT_OS_SALE_HELD");
    expect((await rows<{ status: string }>(sql`SELECT status FROM store_service_orders WHERE id = ${fixed.orderId}`))[0]!.status).toBe("awaiting_payment");
    expect((await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM store_invoices WHERE service_order_id = ${fixed.orderId}`))[0]!.n).toBe(0);
    await caller("admin").storeCommerce.serviceOrderCancel({ id: fixed.orderId });
  });

  it("the buyer orders Menu Profit himself (serviceOrderMine) while it is open, so the owner only records the transfer; held, urgent or a closed tool are refused", async () => {
    const db = (await getDb())!;
    await db.insert(users).values({ openId: `tt-self-${stamp}`, name: "self", email: `tooltransfer-self-${stamp}@example.test`, loginMethod: "test", role: "user" });
    const [self] = await db.select({ id: users.id }).from(users).where(like(users.openId, `tt-self-${stamp}`));
    const selfCaller = appRouter.createCaller({ user: { id: self!.id, openId: `tt-self-${stamp}`, name: "self", email: `tooltransfer-self-${stamp}@example.test`, loginMethod: "test", role: "user" } } as unknown as TrpcContext);
    gate.menuOpen = false;
    expect(await code(selfCaller.storeCommerce.serviceOrderMine({ sku: "MENU_PROFIT", speed: "normal" }))).toBe("PROJECT_OS_SALE_HELD");
    gate.menuOpen = true;
    expect(await code(selfCaller.storeCommerce.serviceOrderMine({ sku: "MENU_PROFIT", speed: "urgent" }))).toBe("PROJECT_OS_SERVICE_NO_URGENT");
    expect(await code(selfCaller.storeCommerce.serviceOrderMine({ sku: "ZERO_DATA_ENTRY", speed: "normal" }))).not.toBe("no error");
    const mine = await selfCaller.storeCommerce.serviceOrderMine({ sku: "MENU_PROFIT", speed: "normal" });
    expect([mine.totalHalalas, mine.payPath]).toEqual([6785, `/pay/order/${mine.orderId}`]);
    const [stored] = await rows<{ user_id: number; created_by_user_id: number; deliver_by: string; scope: string }>(sql`SELECT user_id, created_by_user_id, deliver_by::text, scope FROM store_service_orders WHERE id = ${mine.orderId}`);
    expect([stored!.user_id, stored!.created_by_user_id, stored!.deliver_by]).toEqual([self!.id, self!.id, today]);
    expect(stored!.scope).toMatch(/Menu Profit/);
    // the buyer sees the order (and, while Moyasar is not live, the transfer account once the owner has saved it); the owner records the transfer: the tool opens
    expect((await selfCaller.storeCommerce.serviceOrder({ id: mine.orderId })).totalHalalas).toBe(6785);
    await caller("admin").storeCommerce.serviceTransferRecord({ id: mine.orderId, bankRef: `TTS-${stamp}` });
    expect((await getToolAccess(self!.id, "MENU_PROFIT")).state).toBe("paid");
  });

  it("the owner's own free code opens exactly what a paying buyer gets: the same state and the same allowed actions, with no purchase row and no invoice", async () => {
    gate.menuOpen = true;
    const savedKey = process.env.INTEGRATION_SECRET_KEY;
    process.env.INTEGRATION_SECRET_KEY = randomUUID() + randomUUID();
    const made = await caller("admin").storeAccess.create({ product: "MENU_PROFIT", lengthCount: 1, lengthUnit: "month", maxPeople: 1, usableUntil: new Date(Date.now() + 30 * 86_400_000).toISOString(), note: "owner try" });
    await caller("admin").storeAccess.redeem({ code: made.code });
    const viaCode = await getToolAccess(ids.admin, "MENU_PROFIT");
    const viaPayment = await getToolAccess(ids.buyer, "MENU_PROFIT");
    expect([viaCode.state, viaCode.allowed]).toEqual([viaPayment.state, viaPayment.allowed]);
    expect(viaCode.experimental ?? false).toBe(false);
    expect((await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM product_tool_purchases WHERE user_id = ${ids.admin}`))[0]!.n).toBe(0);
    if (savedKey === undefined) delete process.env.INTEGRATION_SECRET_KEY; else process.env.INTEGRATION_SECRET_KEY = savedKey;
  });

  it("by card (Moyasar test mode): the same order opens the tool from the webhook under the payment's reference, and a full refund closes it again", async () => {
    gate.menuOpen = true;
    process.env.MOYASAR_TEST_PUBLISHABLE_KEY = "pk_test_dashiotooltransfer"; process.env.MOYASAR_WEBHOOK_SECRET = SECRET;
    const db = (await getDb())!;
    await db.insert(users).values({ openId: `tt-card-${stamp}`, name: "card", email: `tooltransfer-card-${stamp}@example.test`, loginMethod: "test", role: "user" });
    const [second] = await db.select({ id: users.id }).from(users).where(like(users.openId, `tt-card-${stamp}`));
    const fixed = await caller("admin").storeCommerce.serviceOrderCreate({ buyerEmail: `tooltransfer-card-${stamp}@example.test`, sku: "MENU_PROFIT", speed: "normal", scope: "Menu Profit, one-off purchase by card.", deliverBy: today });
    const cardCaller = appRouter.createCaller({ user: { id: second!.id, openId: `tt-card-${stamp}`, name: "card", email: `tooltransfer-card-${stamp}@example.test`, loginMethod: "test", role: "user" } } as unknown as TrpcContext);
    const pay = await cardCaller.storeCommerce.serviceOrderPay({ id: fixed.orderId, consent: true });
    expect(await hook(notice("payment_paid", pay.intentId, `pay_tt_${stamp}`, 6785))).toMatchObject({ outcome: "paid" });
    expect((await getToolAccess(second!.id, "MENU_PROFIT")).state).toBe("paid");
    expect(await hook(notice("payment_refunded", pay.intentId, `pay_tt_${stamp}`, 6785, { refunded: 6785 }))).toMatchObject({ outcome: "refunded" });
    expect((await getToolAccess(second!.id, "MENU_PROFIT")).state).not.toBe("paid");
    delete process.env.MOYASAR_TEST_PUBLISHABLE_KEY; delete process.env.MOYASAR_WEBHOOK_SECRET;
  });
});
