// Card payment for one done-for-you service (owner, 2026-12-25 00:18 Riyadh: «اعتمد الدفع الإلكتروني الفوري عبر Moyasar، وليس التحويل البنكي»).
//   1. The buyer asks for a service (the services page, a message). The owner agrees the scope and the delivery date with them in writing.
//   2. The store's owner fixes the order on the server: the buyer's account, the service, its speed, the scope, the delivery date. The amount is the store's
//      price for that speed (urgent: the approved rule below), or his quote for a service sold on quote. Nobody can change it afterwards.
//   3. The buyer opens /pay/order/<id> in their own account and pays exactly that amount through the same intent and webhook as a tool
//      (server/storeCommerce.ts recordMoyasarEvent), which turns the order 'paid' with its tax invoice, in one transaction. A full refund turns it 'refunded'.
// Off unless STORE_SERVICE_PAYMENTS=1, and card payment itself needs Moyasar's keys here (moyasarStoreConfig).
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { getDb } from "./_core/database";
import { createRateLimiter } from "./_core/auth/rateLimiter";
import { MOYASAR_INTENT_MINUTES, vatOf } from "./storeCommerce";
import { moyasarStoreConfig, servicesByTransfer } from "./storeMoyasar";
import { issueServiceTransferInvoice, sendStoreReceipt, storeInvoiceSeller } from "./storeInvoices";
import { mailerFromEnv } from "./emailNotifications";
import { storeBaseUrl } from "./storeMoyasar";
import { TOOL_CODES, type ToolCode } from "./productTrials";
import { saleRefusal } from "./storeSaleGate";

const refuse = (code: "BAD_REQUEST" | "FORBIDDEN" | "CONFLICT" | "NOT_FOUND" | "TOO_MANY_REQUESTS", message: string) => new TRPCError({ code, message });
type Clock = () => Date;
const serverClock: Clock = () => new Date(Date.now());
const rowsOf = <T>(result: unknown): T[] => ((result as { rows?: T[] }).rows ?? (result as T[]));
async function database() {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  return db;
}
type Runner = Pick<Awaited<ReturnType<typeof database>>, "execute">;
/** The owner's act on an order, in the store's append-only admin log (who, when, what): the order's own row keeps its amounts, scope and date. */
const log = (runner: Runner, actor: number, orderId: string, action: "create" | "update" | "deactivate", after: unknown, entity: "service_order" | "transfer_account" = "service_order") =>
  runner.execute(sql`INSERT INTO store_admin_log (id, actor_user_id, entity, entity_id, action, before, after)
    VALUES (${randomUUID()}, ${actor}, ${entity}, ${orderId}, ${action}, NULL, ${JSON.stringify(after)}::jsonb)`);

export const serviceOrdersEnabled = (env: NodeJS.ProcessEnv = process.env) => env.STORE_SERVICE_PAYMENTS === "1";
export { servicesByTransfer };
const assertEnabled = (env: NodeJS.ProcessEnv) => { if (!serviceOrdersEnabled(env)) throw refuse("FORBIDDEN", "PROJECT_OS_SERVICE_PAYMENTS_OFF"); };

export type ServiceSpeed = "normal" | "urgent";
// The urgent price (owner, 2026-12-24 «اعتمدها»): the store's own table and rule, shared/storeServices.ts, so an order is priced exactly as its page.
export { urgentHalalas } from "@shared/storeServices";
import { FLAT_PRICES, FLAT_SERVICES, STORE_SERVICES, UNDER_CHECK, flatBefore, urgentHalalas } from "@shared/storeServices";

/** The largest quote the owner can type for one order: 100,000 SAR before VAT (a typing error of a digit too many is refused, not charged). */
export const SERVICE_QUOTE_MAX_HALALAS = 10_000_000;

async function assertAdmin(runner: Runner, userId: number) {
  const [row] = rowsOf<{ role: string }>(await runner.execute(sql`SELECT role::text AS role FROM users WHERE id = ${userId}`));
  if (row?.role !== "admin") throw refuse("FORBIDDEN", "PROJECT_OS_STORE_ADMIN_REQUIRED");
}

/** Riyadh's calendar day of a moment (UTC+3 all year), as YYYY-MM-DD. */
const riyadhDay = (moment: Date) => new Date(moment.getTime() + 3 * 3600_000).toISOString().slice(0, 10);

export type ServiceOrderInput = { buyerEmail: string; sku: string; speed: ServiceSpeed; scope: string; deliverBy: string; quoteHalalas?: number | null };

/** The part before the VAT of a launch total that holds it (drizzle/0094), to the halala: 29 → 25.22 + 3.78. */
const launchBefore = (totalHalalas: number) => Math.round((totalHalalas * 100) / 115);

/** The owner fixes one agreed service order. Returns the buyer's payment link (inside their own account). Nothing is charged here. */
export async function createServiceOrder(adminId: number, input: ServiceOrderInput, env: NodeJS.ProcessEnv = process.env, clock: Clock = serverClock) {
  assertEnabled(env);
  const db = await database();
  await assertAdmin(db, adminId);
  const scope = input.scope.trim();
  if (scope.length < 10 || scope.length > 2000) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_SCOPE_REQUIRED");
  if (input.speed !== "normal" && input.speed !== "urgent") throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_SPEED_INVALID");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.deliverBy) || Number.isNaN(Date.parse(`${input.deliverBy}T00:00:00Z`)) || input.deliverBy < riyadhDay(clock())) {
    throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_DELIVERY_DATE_INVALID");
  }
  const [price] = rowsOf<PriceRow & { tools: string[] }>(await db.execute(
    sql`SELECT sku, unit, amount_halalas, launch_total_halalas, launch_seats, launch_only, tools FROM store_prices WHERE sku = ${input.sku}`));
  if (!price) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_NOT_FOUND");
  // a store tool sold by transfer with its tax invoice (coordinator, 2026-12-31, Menu Profit first): the owner fixes the order on the tool's own price row; the
  // recorded transfer opens the tool (recordServiceTransfer). Only a tool open for sale: one held from sale or closed to buyers' own files is refused here
  // and again when the transfer is recorded. One speed, the row's price, no quote.
  if (price.unit !== "service") {
    const tools = orderTools(price);
    if (!tools.length) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_NOT_FOUND");
    const blocked = saleRefusal(tools, env, { manual: true });
    if (blocked) throw refuse("FORBIDDEN", blocked);
    if (input.speed === "urgent") throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_NO_URGENT");
    if (price.amount_halalas === null) throw refuse("BAD_REQUEST", "PROJECT_OS_STORE_QUOTE_ONLY");
  }
  // a one-price service (shared/storeServices.ts FLAT_PRICES: the approved figure is the total the buyer pays) has one speed and no urgent price
  const flat = FLAT_PRICES.find(service => service.id === price.sku) ?? null;
  if (flat && input.speed === "urgent") throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_NO_URGENT");
  let net: number;
  if (price.amount_halalas !== null) {
    // a priced service is paid at the store's price for its speed; the owner changes a price in the store's admin, not order by order
    if (input.quoteHalalas !== undefined && input.quoteHalalas !== null) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_PRICE_FIXED");
    net = input.speed === "urgent" ? urgentHalalas(price.amount_halalas) : price.amount_halalas;
  } else {
    const quote = input.quoteHalalas;
    if (typeof quote !== "number" || !Number.isInteger(quote) || quote < 100 || quote > SERVICE_QUOTE_MAX_HALALAS) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_QUOTE_REQUIRED");
    net = quote;
  }
  const [buyer] = rowsOf<{ id: number }>(await db.execute(sql`SELECT id FROM users WHERE lower(email) = ${input.buyerEmail.trim().toLowerCase()} LIMIT 1`));
  // the buyer signs in (or signs up) first, so the payment and its invoice are in their own account
  if (!buyer) throw refuse("NOT_FOUND", "PROJECT_OS_SERVICE_BUYER_NOT_FOUND");
  return placeServiceOrder(db, adminId, buyer.id, price, flat, { speed: input.speed, scope, deliverBy: input.deliverBy }, net, false);
}

type PriceRow = { sku: string; unit: string; amount_halalas: number | null; launch_total_halalas: number | null; launch_seats: number | null; launch_only: boolean };

/** The store tools a price row opens (none for a done-for-you service). */
const orderTools = (row: { unit: string; tools: string[] | null }): ToolCode[] =>
  row.unit === "service" ? [] : (row.tools ?? []).filter((tool): tool is ToolCode => (TOOL_CODES as readonly string[]).includes(tool));

/** Writes one order at its price, with the launch price when a seat is free (shared by the owner's order and the buyer's own order). */
async function placeServiceOrder(db: Awaited<ReturnType<typeof database>>, actorId: number, buyerId: number, price: PriceRow, flat: (typeof FLAT_PRICES)[number] | null,
  input: { speed: ServiceSpeed; scope: string; deliverBy: string }, startNet: number, self: boolean) {
  let net = startNet;
  const id = randomUUID();
  // its total is the approved figure: the VAT is that total less the part before it (79 → 68.70 + 10.30), so the page, the order and the invoice show the
  // same 79; rounded from the net alone (vatOf) it would be 79.01. A price the owner changes in the admin is not the approved one, and takes vatOf.
  let vat = flat && net === flatBefore(flat) ? flat.totalHalalas - net : vatOf(net);
  let launch = false;
  await db.transaction(async tx => {
    // a launch price (drizzle/0094): the owner's launch total, VAT included, for the first `launch_seats` PAID orders at normal speed. The row is locked so two
    // orders fixed at once count the same seats; the seats are counted from paid orders only, so a refunded order frees its place and a cancelled one never took it.
    if (price.launch_total_halalas !== null && price.launch_seats !== null && input.speed === "normal" && price.amount_halalas !== null) {
      await tx.execute(sql`SELECT sku FROM store_prices WHERE sku = ${price.sku} FOR UPDATE`);
      const [taken] = rowsOf<{ n: number }>(await tx.execute(sql`SELECT count(*)::int AS n FROM store_service_orders WHERE sku = ${price.sku} AND launch AND status = 'paid'`));
      if (Number(taken?.n ?? 0) < price.launch_seats) {
        launch = true;
        net = launchBefore(price.launch_total_halalas);
        vat = price.launch_total_halalas - net;
      }
    }
    // a service sold only at its launch price (drizzle/0095 launch_only): once its seats are paid for it is closed, and it is never urgent
    if (price.launch_only && !launch) throw refuse("BAD_REQUEST", input.speed === "urgent" ? "PROJECT_OS_SERVICE_NO_URGENT" : "PROJECT_OS_SERVICE_LAUNCH_ENDED");
    if (self) {
      // the buyer's own orders (not the owner's): at most SELF_OPEN_MAX unpaid at once, counted under a lock on the buyer, so a script cannot fill the owner's list
      await tx.execute(sql`SELECT id FROM users WHERE id = ${buyerId} FOR UPDATE`);
      const [open] = rowsOf<{ n: number }>(await tx.execute(sql`SELECT count(*)::int AS n FROM store_service_orders WHERE user_id = ${buyerId} AND created_by_user_id = ${buyerId} AND status = 'awaiting_payment'`));
      if (Number(open?.n ?? 0) >= SELF_OPEN_MAX) throw refuse("TOO_MANY_REQUESTS", "PROJECT_OS_SERVICE_TOO_MANY_OPEN");
    }
    await tx.execute(sql`INSERT INTO store_service_orders (id, user_id, sku, speed, scope, deliver_by, net_halalas, vat_halalas, total_halalas, created_by_user_id, launch)
      VALUES (${id}, ${buyerId}, ${price.sku}, ${input.speed}, ${input.scope}, ${input.deliverBy}::date, ${net}, ${vat}, ${net + vat}, ${actorId}, ${launch})`);
    await log(tx, actorId, id, "create", { sku: price.sku, speed: input.speed, deliverBy: input.deliverBy, netHalalas: net, quoted: price.amount_halalas === null, launch, self });
  });
  return { orderId: id, netHalalas: net, vatHalalas: vat, totalHalalas: net + vat, launch, payPath: `/pay/order/${id}` };
}

/** How many unpaid orders one buyer may hold at once, and how many they may start in an hour. */
export const SELF_OPEN_MAX = 3;
const selfLimits = () => createRateLimiter({ windowMs: 60 * 60_000, max: 12 });
let selfLimiter = selfLimits();
export function resetSelfOrderLimitsForTests() { selfLimiter = selfLimits(); }

/**
 * The buyer's own order for a service with a fixed store price (coordinator, 2026-12-30: a small fixed-price order needs fewer steps). Signed in, they pick
 * the service and speed and write what they need; the price is the store's (with its launch price while seats remain), the delivery day is the service's
 * own number of days from today, and nothing is charged here: the order page then takes the card (Moyasar) or shows the transfer account, as for an order
 * the owner fixed. A service priced by quote is still fixed by the owner.
 */
export async function createOwnServiceOrder(userId: number, input: { sku: string; speed: ServiceSpeed; scope?: string }, env: NodeJS.ProcessEnv = process.env, clock: Clock = serverClock) {
  assertEnabled(env);
  if (!selfLimiter.hit(String(userId))) throw refuse("TOO_MANY_REQUESTS", "PROJECT_OS_SERVICE_TOO_MANY_OPEN");
  if (input.speed !== "normal" && input.speed !== "urgent") throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_SPEED_INVALID");
  const db = await database();
  const [price] = rowsOf<PriceRow & { tools: string[] | null; name_en: string }>(await db.execute(
    sql`SELECT sku, unit, amount_halalas, launch_total_halalas, launch_seats, launch_only, tools, name_en FROM store_prices WHERE sku = ${input.sku}`));
  if (!price) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_NOT_FOUND");
  // a store tool open for sale (coordinator, 2026-12-31: Menu Profit's buyer orders it himself, so the owner only records the transfer): its own price, one
  // speed, today, and the order's scope says which tool; held or closed tools are refused here and again when the transfer is recorded
  if (price.unit !== "service") {
    const tools = orderTools(price);
    if (!tools.length || price.amount_halalas === null) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_NOT_FOUND");
    const blocked = saleRefusal(tools, env, { manual: true });
    if (blocked) throw refuse("FORBIDDEN", blocked);
    if (input.speed === "urgent") throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_NO_URGENT");
    return placeServiceOrder(db, userId, userId, price, null, { speed: "normal", scope: `${price.name_en}: the full tool in the buyer's own account, bought once.`, deliverBy: riyadhDay(clock()) }, price.amount_halalas, true);
  }
  const scope = (input.scope ?? "").trim();
  if (scope.length < 10 || scope.length > 2000) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_SCOPE_REQUIRED");
  // the service's own number of days, from the store's two lists (an open, not held one-price service, or a listed service not under its quality check)
  const days = STORE_SERVICES.find(item => item.id === input.sku)?.days ?? FLAT_SERVICES.find(item => item.id === input.sku)?.days;
  if (days === undefined || UNDER_CHECK.includes(input.sku) || price.unit !== "service") throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_NOT_FOUND");
  if (price.amount_halalas === null) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_ASK_FOR_QUOTE");
  const flat = FLAT_PRICES.find(item => item.id === price.sku) ?? null;
  if (flat && input.speed === "urgent") throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_NO_URGENT");
  const net = input.speed === "urgent" ? urgentHalalas(price.amount_halalas) : price.amount_halalas;
  const deliverBy = riyadhDay(new Date(clock().getTime() + Math.max(1, days) * 86_400_000));
  return placeServiceOrder(db, userId, userId, price, flat, { speed: input.speed, scope, deliverBy }, net, true);
}

/** The owner stops an order nobody has paid yet. A paid order is refunded from Moyasar's dashboard, which the webhook records. */
export async function cancelServiceOrder(adminId: number, orderId: string, env: NodeJS.ProcessEnv = process.env, clock: Clock = serverClock) {
  assertEnabled(env);
  const db = await database();
  await assertAdmin(db, adminId);
  await db.transaction(async tx => {
    const result = rowsOf<{ id: string }>(await tx.execute(sql`UPDATE store_service_orders SET status = 'cancelled', cancelled_at = ${clock().toISOString()}::timestamptz, updated_at = now()
      WHERE id = ${orderId} AND status = 'awaiting_payment' RETURNING id`));
    if (!result.length) throw refuse("CONFLICT", "PROJECT_OS_SERVICE_ORDER_NOT_CANCELLABLE");
    await log(tx, adminId, orderId, "deactivate", { status: "cancelled" });
  });
  return { cancelled: true };
}

type OrderRow = { id: string; user_id: number; sku: string; speed: ServiceSpeed; scope: string; deliver_by: string | Date; net_halalas: number; vat_halalas: number;
  total_halalas: number; status: string; paid_at: Date | null; created_at: Date; name_ar: string; name_en: string; email?: string | null };
const dayOf = (value: string | Date) => (typeof value === "string" ? value.slice(0, 10) : value.toISOString().slice(0, 10));
const shape = (row: OrderRow) => ({ id: row.id, sku: row.sku, name: { ar: row.name_ar, en: row.name_en }, speed: row.speed, scope: row.scope, deliverBy: dayOf(row.deliver_by),
  netHalalas: row.net_halalas, vatHalalas: row.vat_halalas, totalHalalas: row.total_halalas, status: row.status,
  paidAt: row.paid_at ? new Date(row.paid_at).toISOString() : null, createdAt: new Date(row.created_at).toISOString() });

/** One order of the signed-in buyer. Another person's order is not found. */
export async function serviceOrderForUser(userId: number, orderId: string, env: NodeJS.ProcessEnv = process.env) {
  assertEnabled(env);
  const db = await database();
  const [row] = rowsOf<OrderRow>(await db.execute(sql`SELECT o.*, p.name_ar, p.name_en FROM store_service_orders o JOIN store_prices p ON p.sku = o.sku
    WHERE o.id = ${orderId} AND o.user_id = ${userId}`));
  if (!row) throw refuse("NOT_FOUND", "PROJECT_OS_SERVICE_ORDER_NOT_FOUND");
  const waiting = row.status === "awaiting_payment";
  // the account appears only on the buyer's own unpaid order, and only while the transfer exists (servicesByTransfer)
  const account = waiting && servicesByTransfer(env) ? await transferAccountRow(db) : null;
  return { ...shape(row), payable: waiting && moyasarStoreConfig(env) !== null,
    transfer: account ? { holder: account.holder, bank: account.bank, iban: account.iban, reference: transferReference(row.id) } : null };
}

/** The owner's list of service orders, newest first (the buyer's e-mail, so he knows whose it is). */
export async function listServiceOrders(adminId: number, env: NodeJS.ProcessEnv = process.env) {
  assertEnabled(env);
  const db = await database();
  await assertAdmin(db, adminId);
  const rows = rowsOf<OrderRow>(await db.execute(sql`SELECT o.*, p.name_ar, p.name_en, u.email FROM store_service_orders o JOIN store_prices p ON p.sku = o.sku
    JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC LIMIT 100`));
  return rows.map(row => ({ ...shape(row), buyerEmail: row.email ?? null }));
}

/**
 * The buyer's «pay» press on their order: a new intent frozen at the ORDER's amount (no offer, no code), for Moyasar's form, exactly as a tool's. Pressing
 * again after an intent expired or failed makes a new one; the order is paid once (a unique index and the webhook's lock on the order).
 */
export async function startServiceOrderCheckout(userId: number, input: { orderId: string; consent: boolean }, env: NodeJS.ProcessEnv = process.env, clock: Clock = serverClock) {
  assertEnabled(env);
  const cfg = moyasarStoreConfig(env);
  if (!cfg) throw refuse("FORBIDDEN", "PROJECT_OS_MOYASAR_NOT_CONFIGURED");
  if (!storeInvoiceSeller(env)) throw refuse("FORBIDDEN", "PROJECT_OS_STORE_SELLER_NOT_SET");
  const db = await database();
  const now = clock();
  const [order] = rowsOf<OrderRow>(await db.execute(sql`SELECT o.*, p.name_ar, p.name_en FROM store_service_orders o JOIN store_prices p ON p.sku = o.sku
    WHERE o.id = ${input.orderId} AND o.user_id = ${userId}`));
  if (!order) throw refuse("NOT_FOUND", "PROJECT_OS_SERVICE_ORDER_NOT_FOUND");
  if (order.status !== "awaiting_payment") throw refuse("CONFLICT", "PROJECT_OS_SERVICE_ORDER_NOT_PAYABLE");
  const id = randomUUID();
  const expires = new Date(now.getTime() + MOYASAR_INTENT_MINUTES * 60_000);
  await db.execute(sql`INSERT INTO store_payment_intents (id, user_id, sku, offer_id, net_halalas, vat_halalas, total_halalas, live, consent, expires_at, service_order_id)
    VALUES (${id}, ${userId}, ${order.sku}, NULL, ${order.net_halalas}, ${order.vat_halalas}, ${order.total_halalas}, ${cfg.live}, ${input.consent},
      ${expires.toISOString()}::timestamptz, ${order.id})`);
  return { intentId: id, payUrl: `/pay/${id}`, expiresAt: expires.toISOString(), totalHalalas: order.total_halalas };
}

/** What the buyer writes in the transfer's note, so the owner matches it to the order: «DASHIO-» and the order's first 8 characters. */
export const transferReference = (orderId: string) => `DASHIO-${orderId.slice(0, 8).toUpperCase()}`;

type AccountRow = { holder: string; bank: string; iban: string; updated_at: Date };
async function transferAccountRow(runner: Runner) {
  const [row] = rowsOf<AccountRow>(await runner.execute(sql`SELECT holder, bank, iban, updated_at FROM store_transfer_account WHERE id = 1`));
  return row ?? null;
}

/** A Saudi IBAN: SA, 22 digits, and the international check digits (ISO 13616 mod 97), so a mistyped digit is refused before a buyer sends money to it. */
export function saudiIbanValid(text: string) {
  const iban = text.replace(/\s+/g, "").toUpperCase();
  if (!/^SA\d{22}$/.test(iban)) return false;
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, ch => String(ch.charCodeAt(0) - 55));
  let rest = 0;
  for (const digit of digits) rest = (rest * 10 + Number(digit)) % 97;
  return rest === 1;
}

/**
 * The store's owner saves the account services are paid to, himself (no session types it). The holder's name is kept exactly as he types it and shown so to
 * the buyer. The admin log records only that it changed, never the number. Refused once Moyasar is live (the transfer is gone).
 */
export async function setTransferAccount(adminId: number, input: { holder: string; bank: string; iban: string }, env: NodeJS.ProcessEnv = process.env) {
  assertEnabled(env);
  if (!servicesByTransfer(env)) throw refuse("FORBIDDEN", "PROJECT_OS_SERVICE_TRANSFER_OFF");
  const db = await database();
  await assertAdmin(db, adminId);
  const holder = input.holder.trim(), bank = input.bank.trim(), iban = input.iban.replace(/\s+/g, "").toUpperCase();
  if (holder.length < 2 || holder.length > 120 || bank.length < 2 || bank.length > 80) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_TRANSFER_NAME_REQUIRED");
  if (!saudiIbanValid(iban)) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_TRANSFER_IBAN_INVALID");
  await db.transaction(async tx => {
    await tx.execute(sql`INSERT INTO store_transfer_account (id, holder, bank, iban, updated_by_user_id) VALUES (1, ${holder}, ${bank}, ${iban}, ${adminId})
      ON CONFLICT (id) DO UPDATE SET holder = excluded.holder, bank = excluded.bank, iban = excluded.iban, updated_by_user_id = excluded.updated_by_user_id, updated_at = now()`);
    await log(tx, adminId, "1", "update", { changed: true }, "transfer_account");
  });
  return { saved: true, holder, bank, ibanLast4: iban.slice(-4) };
}

/** For the owner's admin: whether the account is saved (holder, bank and the last four digits only), and whether the transfer exists at all. */
export async function transferAccountForAdmin(adminId: number, env: NodeJS.ProcessEnv = process.env) {
  assertEnabled(env);
  const db = await database();
  await assertAdmin(db, adminId);
  if (!servicesByTransfer(env)) return { transfer: false as const, account: null, sellerName: null };
  const row = await transferAccountRow(db);
  // the seller the invoice names, so the screen can say plainly when the account belongs to someone else (a personal account)
  return { transfer: true as const, sellerName: storeInvoiceSeller(env)?.name ?? null, account: row ? { holder: row.holder, bank: row.bank, ibanLast4: row.iban.slice(-4), updatedAt: new Date(row.updated_at).toISOString() } : null };
}

/** The owner records that a buyer's transfer arrived in his account (his bank statement's reference). The order turns paid. Refused once Moyasar is live. */
export async function recordServiceTransfer(adminId: number, input: { orderId: string; bankRef: string }, env: NodeJS.ProcessEnv = process.env, clock: Clock = serverClock,
  deps: { sendReceipt?: () => Promise<unknown> } = {}) {
  assertEnabled(env);
  if (!servicesByTransfer(env)) throw refuse("FORBIDDEN", "PROJECT_OS_SERVICE_TRANSFER_OFF");
  const db = await database();
  await assertAdmin(db, adminId);
  const ref = input.bankRef.trim();
  if (ref.length < 3 || ref.length > 60) throw refuse("BAD_REQUEST", "PROJECT_OS_SERVICE_TRANSFER_REF_REQUIRED");
  // no sale without its tax invoice, so no transfer is recorded while the invoice cannot name its seller (the owner's settings)
  const seller = storeInvoiceSeller(env);
  if (!seller) throw refuse("FORBIDDEN", "PROJECT_OS_STORE_SELLER_NOT_SET");
  const now = clock();
  const invoice = await db.transaction(async tx => {
    const [order] = rowsOf<{ id: string; user_id: number; sku: string; net_halalas: number; vat_halalas: number; total_halalas: number }>(await tx.execute(sql`UPDATE store_service_orders
      SET status = 'paid', paid_by = 'transfer', transfer_ref = ${ref}, paid_at = ${now.toISOString()}::timestamptz, updated_at = now()
      WHERE id = ${input.orderId} AND status = 'awaiting_payment' RETURNING id, user_id, sku, net_halalas, vat_halalas, total_halalas`));
    if (!order) throw refuse("CONFLICT", "PROJECT_OS_SERVICE_ORDER_NOT_PAYABLE");
    // a tool order opens its tools now, once (unique provider + reference), with no amount on the purchase rows: the sale's amount is the order's and its
    // invoice's, so a sum over purchases never counts it twice. A tool held from sale or closed meanwhile records nothing (the whole transaction stops).
    const [row] = rowsOf<{ unit: string; tools: string[] | null }>(await tx.execute(sql`SELECT unit, tools FROM store_prices WHERE sku = ${order.sku}`));
    const tools = row ? orderTools(row) : [];
    if (tools.length) {
      const blocked = saleRefusal(tools, env, { manual: true });
      if (blocked) throw refuse("FORBIDDEN", blocked);
      for (let index = 0; index < tools.length; index++) {
        await tx.execute(sql`INSERT INTO product_tool_purchases (id, user_id, product_code, provider, provider_ref, status, sku, amount_halalas, vat_halalas, offer_id)
          VALUES (${randomUUID()}, ${order.user_id}, ${tools[index]}, 'manual', ${index === 0 ? `ORDER-${order.id}` : `ORDER-${order.id}-${index}`}, 'paid', ${order.sku}, NULL, NULL, NULL)`);
      }
    }
    await log(tx, adminId, input.orderId, "update", { status: "paid", paidBy: "transfer", tools });
    // the simplified tax invoice in the same transaction as the payment's record, as for a card sale
    return issueServiceTransferInvoice(tx, order, seller, now);
  });
  // the buyer's receipt mail with the invoice, after the record has committed (best-effort, never undoes it)
  await (deps.sendReceipt ?? (() => sendStoreReceipt({ orderId: input.orderId }, { mailer: mailerFromEnv(), baseUrl: storeBaseUrl() || null })))();
  return { recorded: true, invoiceNumber: invoice.number };
}
