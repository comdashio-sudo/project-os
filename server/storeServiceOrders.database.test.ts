import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import type { Request, Response } from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { moyasarWebhookHandler } from "./moyasarWebhook";
import { appRouter } from "./routers";
import { sendServiceOrderPaidNotice, sendStoreReceipt } from "./storeInvoices";
import { resetSelfOrderLimitsForTests, saudiIbanValid } from "./storeServiceOrders";
import { isTestDatabaseUrl } from "./testing/testDatabase";
import { STORE_SERVICES } from "@shared/storeServices";

// A done-for-you service paid by card (owner, 2026-12-25 00:18: «اعتمد الدفع الإلكتروني الفوري عبر Moyasar، وليس التحويل البنكي»): the store owner fixes the
// agreed order on the server, the buyer pays exactly its amount in their own account, and the verified webhook turns it paid, with its tax invoice. Through
// the real router and webhook on a real database; made-up people (*.example.test), a made-up seller and made-up payment ids.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("a service order paid through Moyasar", () => {
  const stamp = randomUUID().slice(0, 8);
  const base = `S${stamp.replace(/[^0-9a-f]/g, "").toUpperCase()}`;
  const PRICED = `${base}P`;
  const QUOTED = `${base}Q`;
  const TOOL = `${base}T`;
  const LAUNCHED = `${base}L`;
  const ONLY = `${base}O`;
  const SECRET = `whsec-${stamp}-${"y".repeat(24)}`;
  const names = ["buyer", "other", "admin"] as const;
  type Name = (typeof names)[number];
  const ids = {} as Record<Name, number>;
  const email = (name: Name) => `svc-${name}-${stamp}@example.test`;
  const ctx = (name: Name) => ({ user: { id: ids[name], openId: `svc-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: name === "admin" ? "admin" : "user" } }) as unknown as TrpcContext;
  // the real router, called as `caller(name).storeCommerce.<procedure>(` so the tRPC coverage check sees each procedure tested
  const caller = (name: Name) => appRouter.createCaller(ctx(name));
  const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
  const saved: Record<string, string | undefined> = {};
  const later = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
  const hook = async (body: unknown) => {
    let status = 0; let json: Record<string, unknown> = {};
    const res = { status(n: number) { status = n; return this; }, json(v: Record<string, unknown>) { json = v; return this; } } as unknown as Response;
    await moyasarWebhookHandler({ body } as Request, res);
    return { status, ...json };
  };
  const notice = (type: string, intentId: string, paymentId: string, amount: number, data: Record<string, unknown> = {}, over: Record<string, unknown> = {}) => ({ type, secret_token: SECRET,
    live: false, data: { id: paymentId, status: type === "payment_paid" ? "paid" : type === "payment_failed" ? "failed" : "refunded", amount, currency: "SAR",
      metadata: { platform: "dashio", intent_id: intentId }, ...data }, ...over });
  const one_ = async <T>(query: ReturnType<typeof sql>) => one<T>(query);
  const one = async <T>(query: ReturnType<typeof sql>) => (((await (await getDb())!.execute(query)) as unknown as { rows: T[] }).rows)[0];
  const order = (id: string) => one<{ status: string; total_halalas: number; paid_at: Date | null }>(sql`SELECT status, total_halalas, paid_at FROM store_service_orders WHERE id = ${id}`);
  const intent = (id: string) => one<{ status: string; review_reason: string | null; total_halalas: number; service_order_id: string | null }>(sql`SELECT status, review_reason, total_halalas, service_order_id FROM store_payment_intents WHERE id = ${id}`);
  const invoices = async (intentId: string) => (((await (await getDb())!.execute(sql`SELECT kind, item_en, total_halalas FROM store_invoices WHERE intent_id = ${intentId} ORDER BY kind DESC`)) as unknown as { rows: Record<string, unknown>[] }).rows);
  const create = (name: Name, over: Partial<{ sku: string; speed: "normal" | "urgent"; scope: string; deliverBy: string; quoteHalalas: number | null; buyerEmail: string }> = {}) =>
    caller(name).storeCommerce.serviceOrderCreate({ buyerEmail: email("buyer"), sku: PRICED, speed: "normal", scope: "Five-page Power BI dashboard from one Excel source, two revision rounds.", deliverBy: later, ...over });

  beforeAll(async () => {
    for (const key of ["MOYASAR_LIVE_ENABLED", "MOYASAR_LIVE_PUBLISHABLE_KEY", "STORE_SERVICE_PAYMENTS", "MOYASAR_TEST_PUBLISHABLE_KEY", "MOYASAR_WEBHOOK_SECRET", "VERCEL_ENV", "STORE_SELLER_NAME", "STORE_SELLER_VAT", "STORE_SELLER_ADDRESS", "OWNER_EMAIL"]) saved[key] = process.env[key];
    process.env.STORE_SELLER_NAME = "بائع اختبار"; process.env.STORE_SELLER_VAT = "300000000000003"; process.env.STORE_SELLER_ADDRESS = "الرياض، عنوان اختبار";
    process.env.MOYASAR_TEST_PUBLISHABLE_KEY = "pk_test_dashiotest";
    process.env.MOYASAR_WEBHOOK_SECRET = SECRET;
    delete process.env.VERCEL_ENV; delete process.env.STORE_SERVICE_PAYMENTS; delete process.env.OWNER_EMAIL;
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of names) {
      await db.insert(users).values({ openId: `svc-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: name === "admin" ? "admin" : "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `svc-${name}-${stamp}`));
      ids[name] = row!.id;
    }
    await db.execute(sql`INSERT INTO store_prices (sku, name_ar, name_en, unit, amount_halalas, tools, sort_order) VALUES
      (${PRICED}, 'خدمة مسعّرة', 'Priced service', 'service', 41900, ARRAY[]::text[], 9300), (${QUOTED}, 'خدمة بعرض سعر', 'Quoted service', 'service', NULL, ARRAY[]::text[], 9301),
      (${TOOL}, 'أداة', 'A tool', 'month', 9900, ARRAY['AUTOPILOT']::text[], 9302)`);
    // a launch price like drizzle/0094's: 49 with the VAT for the first 2 paid orders, then the row's own 86.09 before the VAT
    await db.execute(sql`INSERT INTO store_prices (sku, name_ar, name_en, unit, amount_halalas, tools, sort_order, launch_total_halalas, launch_seats) VALUES
      (${LAUNCHED}, 'خدمة بسعر إطلاق', 'Launch-priced service', 'service', 8609, ARRAY[]::text[], 9303, 4900, 2)`);
    // sold only at its launch price, like drizzle/0095's luxury video: 9 with the VAT for the first paid order, then closed
    await db.execute(sql`INSERT INTO store_prices (sku, name_ar, name_en, unit, amount_halalas, tools, sort_order, launch_total_halalas, launch_seats, launch_only) VALUES
      (${ONLY}, 'خدمة بسعر إطلاق فقط', 'Launch-only service', 'service', 783, ARRAY[]::text[], 9304, 900, 1, true)`);
  });

  afterAll(async () => {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    const db = await getDb();
    if (!db) return;
    // a sale with a tax invoice stays (invoices are append-only and keep their sale and order); the rest is removed
    await db.execute(sql`DELETE FROM store_payment_intents i WHERE user_id IN (${ids.buyer}, ${ids.other}) AND NOT EXISTS (SELECT 1 FROM store_invoices v WHERE v.intent_id = i.id)`);
    await db.execute(sql`DELETE FROM store_transfer_account WHERE updated_by_user_id = ${ids.admin}`);
    await db.execute(sql`DELETE FROM store_service_orders o WHERE user_id IN (${ids.buyer}, ${ids.other}) AND NOT EXISTS (SELECT 1 FROM store_payment_intents i WHERE i.service_order_id = o.id) AND NOT EXISTS (SELECT 1 FROM store_invoices v WHERE v.service_order_id = o.id)`);
  });

  it("is off by default: nothing can be ordered or paid until STORE_SERVICE_PAYMENTS=1", async () => {
    expect(await code(create("admin"))).toBe("PROJECT_OS_SERVICE_PAYMENTS_OFF");
    expect(await code(caller("admin").storeCommerce.serviceOrders())).toBe("PROJECT_OS_SERVICE_PAYMENTS_OFF");
    process.env.STORE_SERVICE_PAYMENTS = "1";
  });

  it("only the store owner fixes an order; the amount is the store's price for the speed, or his quote for a service without a price", async () => {
    expect(await code(create("buyer"))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    const normal = await create("admin");
    expect([normal.netHalalas, normal.vatHalalas, normal.totalHalalas]).toEqual([41900, 6285, 48185]);
    expect(normal.payPath).toBe(`/pay/order/${normal.orderId}`);
    // urgent: the approved table (419 → 499)
    expect((await create("admin", { speed: "urgent" })).netHalalas).toBe(49900);
    expect(await code(create("admin", { quoteHalalas: 30000 }))).toBe("PROJECT_OS_SERVICE_PRICE_FIXED");
    expect(await code(create("admin", { sku: QUOTED }))).toBe("PROJECT_OS_SERVICE_QUOTE_REQUIRED");
    expect((await create("admin", { sku: QUOTED, quoteHalalas: 250000 })).totalHalalas).toBe(287500);
    // a tool's row is ordered only while its tool is open for sale (server/storeToolTransfer.database.test.ts); Autopilot is closed to buyers' own files
    expect(await code(create("admin", { sku: TOOL }))).toBe("PROJECT_OS_OWN_FILE_CLOSED");
    expect(await code(create("admin", { buyerEmail: `nobody-${stamp}@example.test` }))).toBe("PROJECT_OS_SERVICE_BUYER_NOT_FOUND");
    expect(await code(create("admin", { deliverBy: "2020-01-01" }))).toBe("PROJECT_OS_SERVICE_DELIVERY_DATE_INVALID");
    expect(await code(create("admin", { scope: "short" }))).not.toBe("no error");
    const logged = await one<{ n: number }>(sql`SELECT count(*)::int AS n FROM store_admin_log WHERE entity = 'service_order' AND entity_id = ${normal.orderId} AND action = 'create' AND actor_user_id = ${ids.admin}`);
    expect(Number(logged?.n)).toBe(1);
  });

  it("the buyer's own order (createOwnServiceOrder): a fixed-price service at the store's price and its own days, never a quote, a held or unchecked service, or more than three unpaid", async () => {
    const mine = (name: Name, over: Partial<{ sku: string; speed: "normal" | "urgent"; scope: string }> = {}) =>
      caller(name).storeCommerce.serviceOrderMine({ sku: "MENU_TWO_SIDES", speed: "normal", scope: "A two-sided menu for a small café, twenty items.", ...over });
    resetSelfOrderLimitsForTests();
    const row = await one<{ amount_halalas: number }>(sql`SELECT amount_halalas FROM store_prices WHERE sku = 'MENU_TWO_SIDES'`);
    const first = await mine("buyer");
    // the approved one-price total, exactly (99 with the VAT), and the order is the buyer's own, made by the buyer
    expect(first.netHalalas).toBe(row!.amount_halalas);
    expect(first.totalHalalas).toBe(9900);
    const stored = await one<{ user_id: number; created_by_user_id: number; deliver_by: string; status: string }>(sql`SELECT user_id, created_by_user_id, deliver_by::text, status FROM store_service_orders WHERE id = ${first.orderId}`);
    expect([stored!.user_id, stored!.created_by_user_id, stored!.status]).toEqual([ids.buyer, ids.buyer, "awaiting_payment"]);
    expect(stored!.deliver_by > new Date().toISOString().slice(0, 10)).toBe(true);
    // the buyer sees and pays it as an order the owner fixed
    expect((await caller("buyer").storeCommerce.serviceOrder({ id: first.orderId })).totalHalalas).toBe(9900);
    expect(await code(caller("other").storeCommerce.serviceOrder({ id: first.orderId }))).toBe("PROJECT_OS_SERVICE_ORDER_NOT_FOUND");
    // a one-price service has no urgent speed; a held service (POSTS_THREE), one under its quality check (P6_MONTHLY_UPDATE) and an unknown one are refused
    expect(await code(mine("buyer", { speed: "urgent" }))).toBe("PROJECT_OS_SERVICE_NO_URGENT");
    expect(await code(mine("buyer", { sku: "POSTS_THREE" }))).toBe("PROJECT_OS_SERVICE_NOT_FOUND");
    expect(await code(mine("buyer", { sku: "P6_MONTHLY_UPDATE" }))).toBe("PROJECT_OS_SERVICE_NOT_FOUND");
    expect(await code(mine("buyer", { sku: PRICED }))).toBe("PROJECT_OS_SERVICE_NOT_FOUND");
    // at most three unpaid at once: the fourth waits until one is paid or cancelled
    await mine("buyer"); await mine("buyer");
    expect(await code(mine("buyer"))).toBe("PROJECT_OS_SERVICE_TOO_MANY_OPEN");
    await caller("admin").storeCommerce.serviceOrderCancel({ id: first.orderId });
    expect((await mine("buyer")).totalHalalas).toBe(9900);
    const open = await one<{ n: number }>(sql`SELECT count(*)::int AS n FROM store_service_orders WHERE user_id = ${ids.buyer} AND sku = 'MENU_TWO_SIDES' AND status = 'awaiting_payment'`);
    expect(Number(open?.n)).toBe(3);
    // leave none open for the tests that follow
    const left = (((await (await getDb())!.execute(sql`SELECT id FROM store_service_orders WHERE user_id = ${ids.buyer} AND sku = 'MENU_TWO_SIDES' AND status = 'awaiting_payment'`)) as unknown as { rows: { id: string }[] }).rows);
    for (const item of left) await caller("admin").storeCommerce.serviceOrderCancel({ id: item.id });
  });

  it("drizzle/0091: every service the pages sell has its row, at the approved price, so a transfer order can be fixed for it (owner, 2026-12-27 «تحويل الان»)", async () => {
    // the services sold first: documents to Excel 199, the Excel dashboard 839, an Apps Script task 419, one video ad 99 with VAT
    expect((await create("admin", { sku: "DOCS_TO_EXCEL_100" })).totalHalalas).toBe(22885);
    expect((await create("admin", { sku: "EXCEL_DASHBOARD" })).netHalalas).toBe(83900);
    expect((await create("admin", { sku: "APPS_SCRIPT_TASK" })).netHalalas).toBe(41900);
    // one video ad has a launch price (drizzle/0094): 79 with the VAT while its seats last; the row stays 99
    const ad = await create("admin", { sku: "VIDEO_AD_ONE" }); expect(ad.totalHalalas).toBe(7900);
    // one video per shop at 79: the same buyer's next one is 99, and only a cancelled order gives the launch price back (coordinator, 2026-12-31)
    const next = await create("admin", { sku: "VIDEO_AD_ONE" }); expect([next.launch, next.totalHalalas]).toEqual([false, 9900]);
    expect(await code(caller("admin").storeCommerce.serviceOrderCancel({ id: ad.orderId }))).toBe("no error");
    expect((await create("admin", { sku: "VIDEO_AD_ONE" })).totalHalalas).toBe(7900);
    expect((await create("admin", { sku: "VIDEO_AD_THREE" })).totalHalalas).toBe(24900);
    // every approved service of shared/storeServices.ts has a 'service' row whose price is the page's price
    for (const service of STORE_SERVICES) {
      const row = await one<{ unit: string; amount: number | null }>(sql`SELECT unit, amount_halalas AS amount FROM store_prices WHERE sku = ${service.id}`);
      expect([service.id, row?.unit]).toEqual([service.id, "service"]);
      if (!service.priced) expect([service.id, row?.amount]).toEqual([service.id, service.halalas]);
    }
  });

  it("a one-price service (FLAT_PRICES) has no urgent speed, and its order totals exactly the approved figure: 79 is 68.70 + 10.30, not 79.01", async () => {
    expect(await code(create("admin", { sku: "VIDEO_AD_ONE", speed: "urgent" }))).toBe("PROJECT_OS_SERVICE_NO_URGENT");
    expect(await code(create("admin", { sku: "VIDEO_AD_THREE", speed: "urgent" }))).toBe("PROJECT_OS_SERVICE_NO_URGENT");
    // three pictures of one product, without its launch price (drizzle/0094) for a while: its row is flatBefore(79); the row is put back at the end
    const db = await getDb();
    await db!.execute(sql`UPDATE store_prices SET launch_total_halalas = NULL, launch_seats = NULL WHERE sku = 'PRODUCT_PICTURE_ONE'`);
    const one = await create("admin", { sku: "PRODUCT_PICTURE_ONE" });
    expect([one.netHalalas, one.vatHalalas, one.totalHalalas]).toEqual([6870, 1030, 7900]);
    // a price the owner changes in the admin is not the approved figure, and its VAT is rounded from the net as everywhere else
    await db!.execute(sql`UPDATE store_prices SET amount_halalas = 7000 WHERE sku = 'PRODUCT_PICTURE_ONE'`);
    const changed = await create("admin", { sku: "PRODUCT_PICTURE_ONE" });
    expect([changed.netHalalas, changed.vatHalalas, changed.totalHalalas]).toEqual([7000, 1050, 8050]);
    await db!.execute(sql`DELETE FROM store_service_orders WHERE sku = 'PRODUCT_PICTURE_ONE'`);
    await db!.execute(sql`UPDATE store_prices SET amount_halalas = 6870, launch_total_halalas = 3900, launch_seats = 50 WHERE sku = 'PRODUCT_PICTURE_ONE'`);
  });

  it("drizzle/0092: product pictures cost 79 and 249 with VAT at one speed, and the claim review 599 before VAT (owner, 2026-12-27 «اكمل وطور موافق»)", async () => {
    // three pictures of one product: 39 with the VAT while its launch seats last (drizzle/0094); the row stays 68.70, so 79 after them
    const one = await create("admin", { sku: "PRODUCT_PICTURE_ONE" });
    expect([one.netHalalas, one.vatHalalas, one.totalHalalas]).toEqual([3391, 509, 3900]);
    expect((await one_<{ amount_halalas: number }>(sql`SELECT amount_halalas FROM store_prices WHERE sku = 'PRODUCT_PICTURE_ONE'`))?.amount_halalas).toBe(6870);
    const four = await create("admin", { sku: "PRODUCT_PICTURES_FOUR" });
    expect([four.netHalalas, four.vatHalalas, four.totalHalalas]).toEqual([21652, 3248, 24900]);
    expect(await code(create("admin", { sku: "PRODUCT_PICTURE_ONE", speed: "urgent" }))).toBe("PROJECT_OS_SERVICE_NO_URGENT");
    const claim = await create("admin", { sku: "CLAIM_REVIEW" });
    expect([claim.netHalalas, claim.vatHalalas, claim.totalHalalas]).toEqual([59900, 8985, 68885]);
    expect((await create("admin", { sku: "CLAIM_REVIEW", speed: "urgent" })).netHalalas).toBe(70900);
    // the assistant for a customer's shop and the booking app: exact net figures, 1,286.85, 1,539.85 and 2,563.35 with the VAT
    for (const [sku, total] of [["SHOP_ASSISTANT", 128685], ["SHOP_ASSISTANT_URGENT", 153985], ["BOOKING_APP", 256335]] as const) expect([sku, (await create("admin", { sku })).totalHalalas]).toEqual([sku, total]);
    const db = await getDb();
    await db!.execute(sql`DELETE FROM store_service_orders WHERE sku IN ('PRODUCT_PICTURE_ONE', 'PRODUCT_PICTURES_FOUR', 'CLAIM_REVIEW', 'SHOP_ASSISTANT', 'SHOP_ASSISTANT_URGENT', 'BOOKING_APP')`);
  });

  it("drizzle/0094: the five launch offers he approved, the company profile, the CV and the monthly packages are on their rows (the other four are held apart), VAT included, and no service's own price changed; a launch half set is refused", async () => {
    const rows = (((await (await getDb())!.execute(sql`SELECT sku, amount_halalas, launch_total_halalas, launch_seats FROM store_prices WHERE launch_total_halalas IS NOT NULL
      AND sort_order < 9000 AND sku NOT IN ('VIDEO_MINUTE', 'DECK_SMALL', 'VIDEO_LUXURY', 'SHOP_REPLY_AGENT', 'AI_READABLE_SITE') ORDER BY sku`)) as unknown as { rows: { sku: string; amount_halalas: number; launch_total_halalas: number; launch_seats: number }[] }).rows);
    expect(rows.map(row => [row.sku, row.amount_halalas, row.launch_total_halalas, row.launch_seats])).toEqual([
      ["CLAIM_REVIEW_SMALL", 26000, 14900, 10], ["INVOICES_TO_EXCEL_30", 8609, 4900, 50], ["PRODUCT_PICTURE_ONE", 6870, 3900, 50], ["SALES_FILE_ANALYSIS", 41900, 19900, 10],
      ["VIDEO_AD_ONE", 8609, 7900, 10]]);
    expect(await one<{ n: number }>(sql`SELECT count(*)::int AS n FROM store_prices WHERE sku IN ('AD_TEMPLATE', 'READY_SALES_DASHBOARD', 'READY_REPORT_TEMPLATE')`)).toEqual({ n: 0 });
    // the price after the launch, with the VAT: 99, 481.85, 299 for the new rows (net + vatOf(net))
    for (const [sku, after] of [["INVOICES_TO_EXCEL_30", 9900], ["SALES_FILE_ANALYSIS", 48185], ["CLAIM_REVIEW_SMALL", 29900]] as const) {
      const net = rows.find(row => row.sku === sku)!.amount_halalas;
      expect([sku, net + Math.round(net * 0.15)]).toEqual([sku, after]);
    }
    // the company profile (owner, 2026-12-28): 344 with the VAT, exactly, at one speed, no launch price; the CV rows are not added
    const profile = await create("admin", { sku: "COMPANY_PROFILE" });
    expect([profile.netHalalas, profile.vatHalalas, profile.totalHalalas, profile.launch]).toEqual([29913, 4487, 34400, false]);
    expect(await code(create("admin", { sku: "COMPANY_PROFILE", speed: "urgent" }))).toBe("PROJECT_OS_SERVICE_NO_URGENT");
    // the CV in one language (owner, 2026-12-30: «خليها ٤٩ ... بهذا سعر فقط»): 49 with the VAT, one fixed price, no launch; the CV in two languages has no row
    const cv = await create("admin", { sku: "CV_ONE_LANGUAGE" });
    expect([cv.netHalalas, cv.vatHalalas, cv.totalHalalas, cv.launch]).toEqual([4261, 639, 4900, false]);
    expect(await one<{ n: number }>(sql`SELECT count(*)::int AS n FROM store_prices WHERE sku IN ('CV_TWO_LANGUAGES', 'LINKEDIN_PROFILE')`)).toEqual({ n: 0 });
    // the three monthly shop packages (owner, 2026-12-30 «نعم، أضف الباقات»): 319, 799 and 1,179 with the VAT, exactly, no launch price
    for (const [sku, total] of [["MONTHLY_VIDEOS_START", 31900], ["MONTHLY_VIDEOS_GROWTH", 79900], ["MONTHLY_VIDEOS_PRO", 117900]] as const) {
      const fixed = await create("admin", { sku });
      expect([sku, fixed.totalHalalas, fixed.launch]).toEqual([sku, total, false]);
    }
    await (await getDb())!.execute(sql`DELETE FROM store_service_orders WHERE sku LIKE 'MONTHLY_VIDEOS_%'`);
    await (await getDb())!.execute(sql`DELETE FROM store_service_orders WHERE sku = 'CV_ONE_LANGUAGE'`);
    await (await getDb())!.execute(sql`DELETE FROM store_service_orders WHERE sku = 'COMPANY_PROFILE'`);
    expect(await code((await getDb())!.execute(sql`UPDATE store_prices SET launch_seats = NULL WHERE sku = ${LAUNCHED}`))).not.toBe("no error");
    expect(await code((await getDb())!.execute(sql`UPDATE store_prices SET launch_total_halalas = 0 WHERE sku = ${LAUNCHED}`))).not.toBe("no error");
  });

  it("a launch price: the first paid orders pay it exactly (order = invoice), a cancelled one takes no seat, a refunded one frees it, then the row's price comes back by itself", async () => {
    const launchOf = async () => (await caller("buyer").storeCommerce.storefront()).items.find(item => item.sku === LAUNCHED)?.launch ?? null;
    expect(await launchOf()).toEqual({ totalHalalas: 4900, seats: 2, seatsLeft: 2 });
    // urgent never takes the launch price
    const urgent = await create("admin", { sku: LAUNCHED, speed: "urgent" });
    expect([urgent.launch, urgent.netHalalas]).toEqual([false, 16609]);
    const first = await create("admin", { sku: LAUNCHED });
    expect([first.launch, first.netHalalas, first.vatHalalas, first.totalHalalas]).toEqual([true, 4261, 639, 4900]);
    expect(await code(caller("admin").storeCommerce.serviceTransferRecord({ id: first.orderId, bankRef: "LAUNCH01" }))).toBe("no error");
    const invoice = (((await (await getDb())!.execute(sql`SELECT net_halalas, vat_halalas, total_halalas FROM store_invoices WHERE service_order_id = ${first.orderId}`)) as unknown as { rows: Record<string, number>[] }).rows);
    expect(invoice).toEqual([{ net_halalas: 4261, vat_halalas: 639, total_halalas: 4900 }]);
    expect(await launchOf()).toEqual({ totalHalalas: 4900, seats: 2, seatsLeft: 1 });
    // fixed but never paid, then cancelled: it never held a seat
    const dropped = await create("admin", { sku: LAUNCHED });
    expect(dropped.launch).toBe(true);
    expect(await code(caller("admin").storeCommerce.serviceOrderCancel({ id: dropped.orderId }))).toBe("no error");
    expect((await launchOf())?.seatsLeft).toBe(1);
    // the last seat, paid by card
    const second = await create("admin", { sku: LAUNCHED });
    expect([second.launch, second.totalHalalas]).toEqual([true, 4900]);
    const pay = await caller("buyer").storeCommerce.serviceOrderPay({ id: second.orderId, consent: false });
    expect(await hook(notice("payment_paid", pay.intentId, `pay_${stamp}_l`, 4900))).toMatchObject({ outcome: "paid" });
    // full: the launch is gone from the storefront and a new order takes the row's own price (86.09 + 12.91 = 99)
    expect(await launchOf()).toBeNull();
    const full = await create("admin", { sku: LAUNCHED });
    expect([full.launch, full.netHalalas, full.totalHalalas]).toEqual([false, 8609, 9900]);
    // a refund frees its seat; the next order takes the launch price again, and the orders already fixed keep their own amounts
    expect(await hook(notice("payment_refunded", pay.intentId, `pay_${stamp}_l`, 4900, { refunded: 4900 }))).toMatchObject({ outcome: "refunded" });
    expect((await launchOf())?.seatsLeft).toBe(1);
    expect((await create("admin", { sku: LAUNCHED })).totalHalalas).toBe(4900);
    expect([(await order(first.orderId))?.total_halalas, (await order(full.orderId))?.total_halalas, (await order(second.orderId))?.status]).toEqual([4900, 9900, "refunded"]);
    // the row's own price never moved
    expect((await one<{ amount_halalas: number }>(sql`SELECT amount_halalas FROM store_prices WHERE sku = ${LAUNCHED}`))?.amount_halalas).toBe(8609);
  });

  it("drizzle/0095: the six new services he approved, at their figures with the VAT, and nothing existing changed", async () => {
    for (const [sku, total, launch] of [["VIDEO_MINUTE", 9900, true], ["DECK_SMALL", 4900, true], ["MENU_TWO_SIDES", 9900, false], ["BROCHURE_THREE_FOLD", 14900, false],
      ["POSTS_THREE", 7900, false], ["VIDEO_LUXURY", 900, true]] as const) {
      const fixed = await create("admin", { sku });
      expect([sku, fixed.totalHalalas, fixed.launch]).toEqual([sku, total, launch]);
    }
    // the price after the launch: 199 and 79
    const rows = (((await (await getDb())!.execute(sql`SELECT sku, amount_halalas, launch_total_halalas, launch_seats, launch_only FROM store_prices
      WHERE sku IN ('VIDEO_MINUTE', 'DECK_SMALL', 'VIDEO_LUXURY') ORDER BY sku`)) as unknown as { rows: Record<string, unknown>[] }).rows);
    expect(rows).toEqual([{ sku: "DECK_SMALL", amount_halalas: 6870, launch_total_halalas: 4900, launch_seats: 10, launch_only: false },
      { sku: "VIDEO_LUXURY", amount_halalas: 783, launch_total_halalas: 900, launch_seats: 20, launch_only: true },
      { sku: "VIDEO_MINUTE", amount_halalas: 17304, launch_total_halalas: 9900, launch_seats: 10, launch_only: false }]);
    expect(await code((await getDb())!.execute(sql`UPDATE store_prices SET launch_total_halalas = NULL, launch_seats = NULL WHERE sku = 'VIDEO_LUXURY'`))).not.toBe("no error");
    await (await getDb())!.execute(sql`DELETE FROM store_service_orders WHERE sku IN ('VIDEO_MINUTE', 'DECK_SMALL', 'MENU_TWO_SIDES', 'BROCHURE_THREE_FOLD', 'POSTS_THREE', 'VIDEO_LUXURY')`);
  });

  it("drizzle/0096: the three AI services he approved, at their figures with the VAT, and nothing existing changed", async () => {
    for (const [sku, total, launch, after] of [["SHOP_REPLY_AGENT", 19900, true, 30348], ["DECK_FROM_FILES", 34400, false, 29913], ["AI_READABLE_SITE", 19900, true, 30348]] as const) {
      const fixed = await create("admin", { sku });
      expect([sku, fixed.totalHalalas, fixed.launch]).toEqual([sku, total, launch]);
      const row = await one<{ amount_halalas: number; launch_seats: number | null }>(sql`SELECT amount_halalas, launch_seats FROM store_prices WHERE sku = ${sku}`);
      // the price after the launch: 349 = 303.48 + 45.52; the deck 344 = 299.13 + 44.87
      expect([sku, row?.amount_halalas, row?.amount_halalas! + Math.round(row!.amount_halalas * 0.15), row?.launch_seats]).toEqual([sku, after, after === 30348 ? 34900 : 34400, launch ? 10 : null]);
    }
    await (await getDb())!.execute(sql`DELETE FROM store_service_orders WHERE sku IN ('SHOP_REPLY_AGENT', 'DECK_FROM_FILES', 'AI_READABLE_SITE')`);
  });

  it("a service sold only at its launch price is closed once its seats are paid for, never urgent, and opens again if a paid order is refunded", async () => {
    const itemOf = async () => (await caller("buyer").storeCommerce.storefront()).items.find(item => item.sku === ONLY);
    expect(await itemOf()).toMatchObject({ launch: { totalHalalas: 900, seats: 1, seatsLeft: 1 }, launchOnly: true });
    expect(await code(create("admin", { sku: ONLY, speed: "urgent" }))).toBe("PROJECT_OS_SERVICE_NO_URGENT");
    const first = await create("admin", { sku: ONLY });
    expect([first.launch, first.netHalalas, first.vatHalalas, first.totalHalalas]).toEqual([true, 783, 117, 900]);
    const pay = await caller("buyer").storeCommerce.serviceOrderPay({ id: first.orderId, consent: false });
    expect(await hook(notice("payment_paid", pay.intentId, `pay_${stamp}_o`, 900))).toMatchObject({ outcome: "paid" });
    expect(await itemOf()).toMatchObject({ launch: null, launchOnly: true });
    expect(await code(create("admin", { sku: ONLY }))).toBe("PROJECT_OS_SERVICE_LAUNCH_ENDED");
    expect(await hook(notice("payment_refunded", pay.intentId, `pay_${stamp}_o`, 900, { refunded: 900 }))).toMatchObject({ outcome: "refunded" });
    expect((await create("admin", { sku: ONLY })).totalHalalas).toBe(900);
    // an ordinary row says launchOnly: false
    expect((await caller("buyer").storeCommerce.storefront()).items.find(item => item.sku === LAUNCHED)?.launchOnly).toBe(false);
  });

  it("the buyer sees their own order only, and pays exactly its amount; the webhook turns it paid with its invoice, opens no tool, and a repeated notice records nothing", async () => {
    const fixed = await create("admin");
    expect(await code(caller("other").storeCommerce.serviceOrder({ id: fixed.orderId }))).toBe("PROJECT_OS_SERVICE_ORDER_NOT_FOUND");
    const seen = await caller("buyer").storeCommerce.serviceOrder({ id: fixed.orderId });
    expect([seen.status, seen.totalHalalas, seen.deliverBy, seen.payable]).toEqual(["awaiting_payment", 48185, later, true]);
    expect(await code(caller("other").storeCommerce.serviceOrderPay({ id: fixed.orderId, consent: false }))).toBe("PROJECT_OS_SERVICE_ORDER_NOT_FOUND");
    const pay = await caller("buyer").storeCommerce.serviceOrderPay({ id: fixed.orderId, consent: false });
    expect(pay.totalHalalas).toBe(48185);
    expect((await intent(pay.intentId))?.service_order_id).toBe(fixed.orderId);
    // the pay page shows the order's amount and the service's name, with Moyasar's form for that total
    const page = await caller("buyer").storeCommerce.moyasarIntent({ id: pay.intentId });
    expect([page.totalHalalas, page.name.en, page.form?.amount]).toEqual([48185, "Priced service", 48185]);
    expect((await hook({ ...notice("payment_paid", pay.intentId, `pay_${stamp}_1`, 48185), secret_token: "wrong" })).status).toBe(401);
    expect((await order(fixed.orderId))?.status).toBe("awaiting_payment");
    expect(await hook(notice("payment_paid", pay.intentId, `pay_${stamp}_1`, 48185))).toMatchObject({ status: 200, outcome: "paid" });
    expect((await order(fixed.orderId))?.status).toBe("paid");
    expect(await invoices(pay.intentId)).toEqual([{ kind: "invoice", item_en: "Priced service", total_halalas: 48185 }]);
    const tools = await one<{ n: number }>(sql`SELECT count(*)::int AS n FROM product_tool_purchases WHERE user_id = ${ids.buyer}`);
    expect(Number(tools?.n)).toBe(0);
    expect(await hook(notice("payment_paid", pay.intentId, `pay_${stamp}_1`, 48185))).toMatchObject({ status: 200, outcome: "duplicate" });
    expect(await invoices(pay.intentId)).toHaveLength(1);
    // paid once: no new payment can start, and the owner cannot cancel it (a refund is made in Moyasar's dashboard)
    expect(await code(caller("buyer").storeCommerce.serviceOrderPay({ id: fixed.orderId, consent: false }))).toBe("PROJECT_OS_SERVICE_ORDER_NOT_PAYABLE");
    expect(await code(caller("admin").storeCommerce.serviceOrderCancel({ id: fixed.orderId }))).toBe("PROJECT_OS_SERVICE_ORDER_NOT_CANCELLABLE");
  });

  it("a second payment for an order already paid, a wrong amount, a declined card and a cancelled order: nothing is marked paid twice, and each is kept for the owner", async () => {
    const fixed = await create("admin");
    const first = await caller("buyer").storeCommerce.serviceOrderPay({ id: fixed.orderId, consent: false });
    const second = await caller("buyer").storeCommerce.serviceOrderPay({ id: fixed.orderId, consent: false });
    // a declined card fails its intent only; the order still waits
    expect(await hook(notice("payment_failed", first.intentId, `pay_${stamp}_f`, 48185))).toMatchObject({ status: 200, outcome: "failed" });
    expect([(await intent(first.intentId))?.status, (await order(fixed.orderId))?.status]).toEqual(["failed", "awaiting_payment"]);
    // a payment of another amount opens nothing
    expect(await hook(notice("payment_paid", first.intentId, `pay_${stamp}_w`, 100))).toMatchObject({ outcome: "needs_review" });
    expect((await intent(first.intentId))?.review_reason).toBe("amount_mismatch");
    expect((await order(fixed.orderId))?.status).toBe("awaiting_payment");
    expect(await hook(notice("payment_paid", second.intentId, `pay_${stamp}_2`, 48185))).toMatchObject({ outcome: "paid" });
    // the older intent paid afterwards (a second tab): kept for the owner to refund, the order stays paid once
    const third = await create("admin");
    const a = await caller("buyer").storeCommerce.serviceOrderPay({ id: third.orderId, consent: false });
    const b = await caller("buyer").storeCommerce.serviceOrderPay({ id: third.orderId, consent: false });
    expect(await hook(notice("payment_paid", a.intentId, `pay_${stamp}_a`, 48185))).toMatchObject({ outcome: "paid" });
    expect(await hook(notice("payment_paid", b.intentId, `pay_${stamp}_b`, 48185))).toMatchObject({ outcome: "needs_review" });
    expect((await intent(b.intentId))?.review_reason).toBe("order_paid");
    expect((await intent(b.intentId))?.status).toBe("needs_review");
    expect(await invoices(b.intentId)).toHaveLength(0);
    // the owner stops an unpaid order; a payment that still arrives for it opens nothing
    const stopped = await create("admin");
    const late = await caller("buyer").storeCommerce.serviceOrderPay({ id: stopped.orderId, consent: false });
    expect(await code(caller("admin").storeCommerce.serviceOrderCancel({ id: stopped.orderId }))).toBe("no error");
    expect(await code(caller("buyer").storeCommerce.serviceOrderPay({ id: stopped.orderId, consent: false }))).toBe("PROJECT_OS_SERVICE_ORDER_NOT_PAYABLE");
    expect(await hook(notice("payment_paid", late.intentId, `pay_${stamp}_c`, 48185))).toMatchObject({ outcome: "needs_review" });
    expect((await intent(late.intentId))?.review_reason).toBe("order_cancelled");
    expect((await order(stopped.orderId))?.status).toBe("cancelled");
  });

  it("a full refund turns the order refunded with a credit note; the receipt says when work starts and the delivery date, and the owner is told the order is paid", async () => {
    process.env.OWNER_EMAIL = `owner-${stamp}@example.test`;
    const fixed = await create("admin", { speed: "urgent" });
    const pay = await caller("buyer").storeCommerce.serviceOrderPay({ id: fixed.orderId, consent: false });
    const sent: { to: string; subject: string; text: string }[] = [];
    const mailer = { send: async (mail: { to: string; subject: string; text: string }) => { sent.push(mail); } };
    expect(await hook(notice("payment_paid", pay.intentId, `pay_${stamp}_r`, 57385))).toMatchObject({ outcome: "paid" });
    expect(await sendStoreReceipt(pay.intentId, { mailer: mailer as never, baseUrl: "https://shop.example.test" })).toBe("sent");
    expect(await sendServiceOrderPaidNotice(pay.intentId, { mailer: mailer as never, ownerEmail: process.env.OWNER_EMAIL })).toBe("sent");
    expect(sent[0]!.to).toBe(email("buyer"));
    expect(sent[0]!.text).toContain(`وموعد التسليم المتفق عليه ${later}`);
    expect(sent[1]!.to).toBe(`owner-${stamp}@example.test`);
    expect(sent[1]!.text).toContain("مستعجل");
    expect(sent[1]!.text).toContain(email("buyer"));
    expect(await hook(notice("payment_refunded", pay.intentId, `pay_${stamp}_r`, 57385, { refunded: 57385 }))).toMatchObject({ outcome: "refunded" });
    expect((await order(fixed.orderId))?.status).toBe("refunded");
    expect((await invoices(pay.intentId)).map(row => row.kind)).toEqual(["invoice", "credit_note"]);
    // a tool's receipt has no service line, and the owner gets no service notice for it
    expect(await sendServiceOrderPaidNotice(randomUUID(), { mailer: mailer as never, ownerEmail: "x@example.test" })).toBe("not_a_service");
  });

  it("the owner's list shows every order with its buyer, newest first; nobody else sees it", async () => {
    expect(await code(caller("buyer").storeCommerce.serviceOrders())).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    const list = (await caller("admin").storeCommerce.serviceOrders()).filter(row => row.buyerEmail === email("buyer"));
    expect(list.length).toBeGreaterThanOrEqual(5);
    expect(new Set(list.map(row => row.status))).toEqual(new Set(["awaiting_payment", "paid", "cancelled", "refunded"]));
  });

  // a made-up IBAN with valid check digits (no real account)
  const IBAN = "SA9480000000000000000001";
  it("until Moyasar is live a service may be paid by transfer: the owner saves the account himself, the buyer sees it on their own unpaid order only, and the owner records the transfer", async () => {
    expect(saudiIbanValid(IBAN)).toBe(true);
    expect(saudiIbanValid("SA9580000000000000000001")).toBe(false);
    expect(await code(caller("buyer").storeCommerce.transferAccountSet({ holder: "x", bank: "y", iban: IBAN }))).not.toBe("no error");
    expect(await code(caller("admin").storeCommerce.transferAccountSet({ holder: "صاحب الحساب", bank: "مصرف تجريبي", iban: "SA9580000000000000000001" }))).toBe("PROJECT_OS_SERVICE_TRANSFER_IBAN_INVALID");
    const fixed = await create("admin");
    // no account saved yet: the order shows no transfer
    expect((await caller("buyer").storeCommerce.serviceOrder({ id: fixed.orderId })).transfer).toBeNull();
    const saved = await caller("admin").storeCommerce.transferAccountSet({ holder: "  Account Holder Name  ", bank: "مصرف تجريبي", iban: "SA94 8000 0000 0000 0000 0001" });
    expect([saved.holder, saved.ibanLast4]).toEqual(["Account Holder Name", "0001"]);
    expect((await caller("admin").storeCommerce.transferAccount()).account).toMatchObject({ holder: "Account Holder Name", ibanLast4: "0001" });
    const seen = await caller("buyer").storeCommerce.serviceOrder({ id: fixed.orderId });
    expect(seen.transfer).toEqual({ holder: "Account Holder Name", bank: "مصرف تجريبي", iban: IBAN, reference: `DASHIO-${fixed.orderId.slice(0, 8).toUpperCase()}` });
    expect(await code(caller("other").storeCommerce.serviceOrder({ id: fixed.orderId }))).toBe("PROJECT_OS_SERVICE_ORDER_NOT_FOUND");
    // the admin log says only that the account changed, never the number
    const logged = await one<{ after: unknown }>(sql`SELECT after FROM store_admin_log WHERE entity = 'transfer_account' AND actor_user_id = ${ids.admin} ORDER BY created_at DESC LIMIT 1`);
    expect(JSON.stringify(logged?.after)).not.toContain("0001");
    expect(await code(caller("buyer").storeCommerce.serviceTransferRecord({ id: fixed.orderId, bankRef: "BANKREF1" }))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    // no transfer is recorded while the invoice cannot name its seller
    const sellerName = process.env.STORE_SELLER_NAME;
    delete process.env.STORE_SELLER_NAME;
    expect(await code(caller("admin").storeCommerce.serviceTransferRecord({ id: fixed.orderId, bankRef: "BANKREF1" }))).toBe("PROJECT_OS_STORE_SELLER_NOT_SET");
    process.env.STORE_SELLER_NAME = sellerName;
    expect((await caller("admin").storeCommerce.transferAccount()).sellerName).toBe("بائع اختبار");
    expect(await code(caller("admin").storeCommerce.serviceTransferRecord({ id: fixed.orderId, bankRef: "BANKREF1" }))).toBe("no error");
    const paid = await one<{ status: string; paid_by: string; transfer_ref: string }>(sql`SELECT status, paid_by, transfer_ref FROM store_service_orders WHERE id = ${fixed.orderId}`);
    expect(paid).toEqual({ status: "paid", paid_by: "transfer", transfer_ref: "BANKREF1" });
    // its simplified tax invoice, issued with the record (no sale without one): the order's amount and service, the seller as set
    const invoice = (((await (await getDb())!.execute(sql`SELECT kind, item_en, total_halalas, seller_name, intent_id FROM store_invoices WHERE service_order_id = ${fixed.orderId}`)) as unknown as { rows: Record<string, unknown>[] }).rows);
    expect(invoice).toEqual([{ kind: "invoice", item_en: "Priced service", total_halalas: 48185, seller_name: "بائع اختبار", intent_id: null }]);
    expect((await caller("buyer").storeCommerce.myInvoices()).some(row => row.totalHalalas === 48185 && row.item.en === "Priced service")).toBe(true);
    // a paid order shows no account any more, and cannot be paid again by card or transfer
    expect((await caller("buyer").storeCommerce.serviceOrder({ id: fixed.orderId })).transfer).toBeNull();
    expect(await code(caller("buyer").storeCommerce.serviceOrderPay({ id: fixed.orderId, consent: false }))).toBe("PROJECT_OS_SERVICE_ORDER_NOT_PAYABLE");
    expect(await code(caller("admin").storeCommerce.serviceTransferRecord({ id: fixed.orderId, bankRef: "BANKREF2" }))).toBe("PROJECT_OS_SERVICE_ORDER_NOT_PAYABLE");
  });

  it("NEGATIVE: once Moyasar is live the transfer is gone from everywhere: no account on any order, none in the admin, nothing saved or recorded, and the policies say Moyasar only", async () => {
    const fixed = await create("admin");
    expect((await caller("buyer").storeCommerce.serviceOrder({ id: fixed.orderId })).transfer).not.toBeNull();
    process.env.MOYASAR_LIVE_ENABLED = "1"; process.env.MOYASAR_LIVE_PUBLISHABLE_KEY = "pk_live_dashiotest"; process.env.VERCEL_ENV = "production";
    try {
      const seen = await caller("buyer").storeCommerce.serviceOrder({ id: fixed.orderId });
      expect(seen.transfer).toBeNull();
      expect(JSON.stringify(seen)).not.toMatch(/SA\d{22}|Account Holder Name/);
      expect(await caller("admin").storeCommerce.transferAccount()).toEqual({ transfer: false, account: null, sellerName: null });
      expect(await code(caller("admin").storeCommerce.transferAccountSet({ holder: "Someone", bank: "Bank", iban: IBAN }))).toBe("PROJECT_OS_SERVICE_TRANSFER_OFF");
      expect(await code(caller("admin").storeCommerce.serviceTransferRecord({ id: fixed.orderId, bankRef: "BANKREF3" }))).toBe("PROJECT_OS_SERVICE_TRANSFER_OFF");
      expect((await caller("buyer").storeCommerce.seller()).servicesByTransfer).toBe(false);
    } finally {
      delete process.env.MOYASAR_LIVE_ENABLED; delete process.env.MOYASAR_LIVE_PUBLISHABLE_KEY; delete process.env.VERCEL_ENV;
    }
    expect((await caller("buyer").storeCommerce.seller()).servicesByTransfer).toBe(true);
  });
});
