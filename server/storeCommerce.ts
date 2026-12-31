// Owner's orders 2026-12-21 (D126-STORE): the store's prices, offers and campaigns, run by the platform owner himself.
//   «اعتمد الأسعار» — the launch prices, seeded by drizzle/0081_store_prices_offers.sql, are what the store shows and what a checkout charges;
//   «تعديل الاسعار ب اعتباري صاحب المتجر» / «او عمل عروض» / «وبعدد اشخاص محددين» — he edits a price, and creates an offer (percent or fixed, on one or more
//     items, between two moments, optionally behind a code, capped at a number of people), from /store-admin;
//   invitations to past buyers about the other products — only to buyers who ticked the (unticked by default) consent box, never about what they own,
//     each with a one-click unsubscribe, and only when he presses Send.
// The rules, all on the server:
//   · only a platform administrator (users.role = 'admin') reads the admin view or changes anything; the role is read from the database on every call;
//   · every amount is an integer of halalas BEFORE the 15% VAT, and the VAT is computed here; a checkout charges what quote() computes in the same transaction,
//     never a number from the browser; a price change applies to the next checkout and never rewrites a past purchase (the purchase keeps its own amount);
//   · «the first N people» is exact under concurrent checkouts: the offer row is taken FOR UPDATE, the redemptions counted, and one person (trial identity)
//     can use one offer once (a unique index);
//   · every change is written to store_admin_log with the row before and after (append-only: a trigger refuses UPDATE and DELETE).
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { getDb } from "./_core/database";
import type { Mailer } from "./_core/auth/mailer";
import { TOOL_CODES, testPaymentAllowed, type ToolCode } from "./productTrials";
import { moyasarFormSettings, moyasarStoreConfig, servicesByTransfer, type MoyasarDecision, type MoyasarStoreConfig } from "./storeMoyasar";
import { issueStoreCreditNote, issueStoreInvoice, storeInvoiceSeller } from "./storeInvoices";
import { logError } from "./_core/logger";
import { freeSampleOpen } from "../shared/freeSample";
import { OFF_SALE_SKUS, PREVIEW_ONLY_TOOLS, SALE_NAMES } from "../shared/storeCatalog";
import { saleBlocked, saleRefusal } from "./storeSaleGate";
import { VAT_RATE_PERCENT, discountOf, vatOf } from "../shared/storeVat";

export const STORE_UNITS = ["month", "once", "file", "study", "service"] as const;
export type StoreUnit = (typeof STORE_UNITS)[number];

const refuse = (code: "BAD_REQUEST" | "FORBIDDEN" | "CONFLICT" | "NOT_FOUND", message: string) => new TRPCError({ code, message });
type Clock = () => Date;
const serverClock: Clock = () => new Date(Date.now());

async function database() {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  return db;
}
type Db = Awaited<ReturnType<typeof database>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Runner = Pick<Db, "execute">;
const rowsOf = <T>(result: unknown): T[] => ((result as { rows?: T[] }).rows ?? (result as T[]));
/** A text[] literal of codes that were already checked against store_prices or TOOL_CODES; anything else is refused, never quoted into SQL. */
const codeArray = (codes: string[]) => {
  if (codes.some(code => !/^[A-Z0-9_]{2,40}$/.test(code))) throw refuse("BAD_REQUEST", "PROJECT_OS_STORE_CODE_INVALID");
  return sql.raw(`ARRAY[${codes.map(code => `'${code}'`).join(",")}]::text[]`);
};

async function assertAdmin(runner: Runner, userId: number) {
  const [row] = rowsOf<{ role: string }>(await runner.execute(sql`SELECT role::text AS role FROM users WHERE id = ${userId}`));
  if (row?.role !== "admin") throw refuse("FORBIDDEN", "PROJECT_OS_STORE_ADMIN_REQUIRED");
}

async function log(runner: Runner, actor: number, entity: "price" | "offer" | "campaign", entityId: string, action: string, before: unknown, after: unknown) {
  await runner.execute(sql`INSERT INTO store_admin_log (id, actor_user_id, entity, entity_id, action, before, after)
    VALUES (${randomUUID()}, ${actor}, ${entity}, ${entityId}, ${action}, ${before === null ? null : JSON.stringify(before)}::jsonb, ${after === null ? null : JSON.stringify(after)}::jsonb)`);
}

export { VAT_RATE_PERCENT, discountOf, vatOf };

type PriceRow = { sku: string; name_ar: string; name_en: string; unit: StoreUnit; amount_halalas: number | null; tools: string[]; sort_order: number };
type OfferRow = { id: string; title_ar: string; title_en: string; kind: "percent" | "fixed"; value: number; skus: string[]; starts_at: Date; ends_at: Date; code: string | null;
  max_people: number | null; show_seats_left: boolean; active: boolean; used: number };

async function prices(runner: Runner) {
  return rowsOf<PriceRow>(await runner.execute(sql`SELECT sku, name_ar, name_en, unit, amount_halalas, tools, sort_order FROM store_prices ORDER BY sort_order, sku`));
}
async function offers(runner: Runner, forUpdateId?: string) {
  // one offer by id (counted in its own statement, after the caller took the row's lock: under READ COMMITTED a later statement sees the redemptions the
  // lock waited for, a subquery in the locking statement would not)
  const lock = forUpdateId ? sql` WHERE o.id = ${forUpdateId}` : sql` ORDER BY o.created_at DESC`;
  return rowsOf<OfferRow>(await runner.execute(sql`SELECT o.id, o.title_ar, o.title_en, o.kind, o.value, o.skus, o.starts_at, o.ends_at, o.code, o.max_people,
    o.show_seats_left, o.active, (SELECT count(*)::int FROM store_offer_redemptions r WHERE r.offer_id = o.id) AS used FROM store_offers o${lock}`))
    .map(row => ({ ...row, starts_at: new Date(row.starts_at), ends_at: new Date(row.ends_at), used: Number(row.used) }));
}
/** The launch prices still open (drizzle/0094): seats are counted from the service orders really paid at the launch price, never from orders not yet paid. */
async function launchSeats(runner: Runner) {
  const rows = rowsOf<{ sku: string; launch_total_halalas: number; launch_seats: number; launch_only: boolean; paid: number }>(await runner.execute(sql`SELECT p.sku, p.launch_total_halalas, p.launch_seats, p.launch_only,
    (SELECT count(*)::int FROM store_service_orders o WHERE o.sku = p.sku AND o.launch AND o.status = 'paid') AS paid FROM store_prices p WHERE p.launch_total_halalas IS NOT NULL`));
  const open = new Map<string, { totalHalalas: number; seats: number; seatsLeft: number }>();
  const only = new Set<string>();
  for (const row of rows) {
    if (row.launch_only) only.add(row.sku);
    const left = Number(row.launch_seats) - Number(row.paid);
    if (left > 0) open.set(row.sku, { totalHalalas: Number(row.launch_total_halalas), seats: Number(row.launch_seats), seatsLeft: left });
  }
  return { open, only };
}
const live = (offer: OfferRow, now: Date) => offer.active && offer.starts_at.getTime() <= now.getTime() && now.getTime() < offer.ends_at.getTime()
  && (offer.max_people === null || offer.used < offer.max_people);
const seatsLeft = (offer: OfferRow) => (offer.max_people === null ? null : Math.max(0, offer.max_people - offer.used));

const priceOut = (row: PriceRow) => ({ sku: row.sku, name: { ar: row.name_ar, en: row.name_en }, unit: row.unit, amountHalalas: row.amount_halalas, tools: row.tools });
/** What a buyer may see of a price row: none for a row off sale, and a row's tools without the ones only previewed (OFF_SALE_SKUS, PREVIEW_ONLY_TOOLS). */
const onSale = (row: PriceRow) => !OFF_SALE_SKUS.includes(row.sku);
const buyerPrice = (row: PriceRow) => ({ ...priceOut(row), name: SALE_NAMES[row.sku] ?? priceOut(row).name, tools: (row.tools as string[]).filter(tool => !PREVIEW_ONLY_TOOLS.includes(tool)) });

/**
 * What the public store shows: every price with its VAT, and for each price the best offer anyone can use right now without a code (an offer behind a code is
 * never shown). The original price is returned with the offer so the store can strike it through; the seats left are returned only when the owner chose to show them.
 */
export async function storefront(clock: Clock = serverClock) {
  const db = await database();
  const now = clock();
  const [rows, all, launches] = await Promise.all([prices(db), offers(db), launchSeats(db)]);
  const open = all.filter(offer => offer.code === null && live(offer, now));
  return {
    vatPercent: VAT_RATE_PERCENT,
    freeSample: freeSampleOpen(now, process.env as { STORE_FREE_SAMPLE?: string }), // «أول 5 فواتير مجاناً»: the page stops offering it when this is false
    items: rows.filter(onSale).map(row => {
      const best = row.amount_halalas === null ? null : open.filter(offer => offer.skus.includes(row.sku))
        .map(offer => ({ offer, discount: discountOf(offer.kind, offer.value, row.amount_halalas as number) })).sort((a, b) => b.discount - a.discount)[0] ?? null;
      const net = row.amount_halalas === null ? null : row.amount_halalas - (best?.discount ?? 0);
      return { ...buyerPrice(row), vatHalalas: row.amount_halalas === null ? null : vatOf(row.amount_halalas),
        offer: best ? { id: best.offer.id, title: { ar: best.offer.title_ar, en: best.offer.title_en }, kind: best.offer.kind, value: best.offer.value, endsAt: best.offer.ends_at.toISOString(),
          netHalalas: net, netVatHalalas: vatOf(net as number), seatsLeft: best.offer.show_seats_left ? seatsLeft(best.offer) : null } : null,
        // a launch price (drizzle/0094): its total with the VAT, for real paid orders only; gone by itself once those seats are paid for
        launch: launches.open.get(row.sku) ?? null,
        // sold only at its launch price (drizzle/0095): closed once launch is null
        launchOnly: launches.only.has(row.sku) };
    }),
  };
}

/** The owner's view: prices, every offer with how many people used it and how many seats are left, consented buyers, and the last changes. */
export async function storeAdminOverview(actorUserId: number, clock: Clock = serverClock) {
  const db = await database();
  // The screen asks this first: a person who is not the platform owner gets a plain answer to show («for the store owner only»), not a 403,
  // so the page never logs an error for an ordinary visit. Every change below still refuses on the server (assertAdmin).
  const [me] = rowsOf<{ role: string }>(await db.execute(sql`SELECT role::text AS role FROM users WHERE id = ${actorUserId}`));
  if (me?.role !== "admin") return { allowed: false as const };
  const now = clock();
  const [rows, all, recent, consent] = await Promise.all([prices(db), offers(db),
    db.execute(sql`SELECT l.entity, l.entity_id, l.action, l.before, l.after, l.created_at, u.name AS actor FROM store_admin_log l JOIN users u ON u.id = l.actor_user_id ORDER BY l.created_at DESC LIMIT 50`),
    db.execute(sql`SELECT count(*) FILTER (WHERE opted_in AND withdrawn_at IS NULL)::int AS opted_in, count(*) FILTER (WHERE withdrawn_at IS NOT NULL)::int AS withdrawn FROM store_marketing_consents`)]);
  const [c] = rowsOf<{ opted_in: number; withdrawn: number }>(consent);
  return {
    allowed: true as const,
    vatPercent: VAT_RATE_PERCENT,
    prices: rows.map(priceOut),
    offers: all.map(offer => ({ id: offer.id, title: { ar: offer.title_ar, en: offer.title_en }, kind: offer.kind, value: offer.value, skus: offer.skus, startsAt: offer.starts_at.toISOString(),
      endsAt: offer.ends_at.toISOString(), code: offer.code, maxPeople: offer.max_people, used: offer.used, seatsLeft: seatsLeft(offer), showSeatsLeft: offer.show_seats_left, active: offer.active, live: live(offer, now) })),
    log: rowsOf<{ entity: string; entity_id: string; action: string; before: unknown; after: unknown; created_at: Date; actor: string | null }>(recent)
      .map(row => ({ entity: row.entity, entityId: row.entity_id, action: row.action, before: row.before, after: row.after, at: new Date(row.created_at).toISOString(), actor: row.actor ?? "" })),
    consent: { optedIn: Number(c?.opted_in ?? 0), withdrawn: Number(c?.withdrawn ?? 0) },
  };
}

/** Sets one price (halalas before VAT; null = not for sale online, a quote). Applies to the next checkout; a past purchase keeps what it was charged. */
export async function setStorePrice(actorUserId: number, input: { sku: string; amountHalalas: number | null }) {
  const db = await database();
  return db.transaction(async tx => {
    await assertAdmin(tx, actorUserId);
    if (input.amountHalalas !== null && (!Number.isInteger(input.amountHalalas) || input.amountHalalas <= 0 || input.amountHalalas > 100_000_000)) throw refuse("BAD_REQUEST", "PROJECT_OS_STORE_PRICE_INVALID");
    const [before] = rowsOf<{ amount_halalas: number | null }>(await tx.execute(sql`SELECT amount_halalas FROM store_prices WHERE sku = ${input.sku} FOR UPDATE`));
    if (!before) throw refuse("NOT_FOUND", "PROJECT_OS_STORE_PRICE_NOT_FOUND");
    if (before.amount_halalas === input.amountHalalas) return { sku: input.sku, amountHalalas: input.amountHalalas, changed: false };
    await tx.execute(sql`UPDATE store_prices SET amount_halalas = ${input.amountHalalas}, updated_by_user_id = ${actorUserId} WHERE sku = ${input.sku}`);
    await log(tx, actorUserId, "price", input.sku, "update", { amountHalalas: before.amount_halalas }, { amountHalalas: input.amountHalalas });
    return { sku: input.sku, amountHalalas: input.amountHalalas, changed: true };
  });
}

export type OfferInput = { titleAr: string; titleEn: string; kind: "percent" | "fixed"; value: number; skus: string[]; startsAt: string; endsAt: string; code: string | null;
  maxPeople: number | null; showSeatsLeft: boolean; active: boolean };

async function validOffer(runner: Runner, input: OfferInput) {
  const titleAr = input.titleAr.trim(), titleEn = input.titleEn.trim();
  if (!titleAr || !titleEn || titleAr.length > 160 || titleEn.length > 160) throw refuse("BAD_REQUEST", "PROJECT_OS_OFFER_TITLE_REQUIRED");
  if (!Number.isInteger(input.value) || input.value <= 0 || (input.kind === "percent" && input.value > 100)) throw refuse("BAD_REQUEST", "PROJECT_OS_OFFER_VALUE_INVALID");
  const skus = Array.from(new Set(input.skus));
  if (skus.length === 0) throw refuse("BAD_REQUEST", "PROJECT_OS_OFFER_ITEMS_REQUIRED");
  const known = new Set((await prices(runner)).map(row => row.sku));
  if (skus.some(sku => !known.has(sku))) throw refuse("BAD_REQUEST", "PROJECT_OS_OFFER_ITEM_UNKNOWN");
  const startsAt = new Date(input.startsAt), endsAt = new Date(input.endsAt);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt.getTime() <= startsAt.getTime()) throw refuse("BAD_REQUEST", "PROJECT_OS_OFFER_DATES_INVALID");
  const code = input.code?.trim() ? input.code.trim().toUpperCase() : null;
  if (code !== null && !/^[A-Z0-9-]{3,40}$/.test(code)) throw refuse("BAD_REQUEST", "PROJECT_OS_OFFER_CODE_INVALID");
  if (input.maxPeople !== null && (!Number.isInteger(input.maxPeople) || input.maxPeople <= 0 || input.maxPeople > 1_000_000)) throw refuse("BAD_REQUEST", "PROJECT_OS_OFFER_PEOPLE_INVALID");
  return { titleAr, titleEn, kind: input.kind, value: input.value, skus, startsAt, endsAt, code, maxPeople: input.maxPeople, showSeatsLeft: input.showSeatsLeft, active: input.active };
}
const offerLogShape = (o: Awaited<ReturnType<typeof validOffer>>) => ({ ...o, startsAt: o.startsAt.toISOString(), endsAt: o.endsAt.toISOString() });

export async function createStoreOffer(actorUserId: number, input: OfferInput) {
  const db = await database();
  return db.transaction(async tx => {
    await assertAdmin(tx, actorUserId);
    const o = await validOffer(tx, input);
    const id = randomUUID();
    try {
      await tx.execute(sql`INSERT INTO store_offers (id, title_ar, title_en, kind, value, skus, starts_at, ends_at, code, max_people, show_seats_left, active, created_by_user_id)
        VALUES (${id}, ${o.titleAr}, ${o.titleEn}, ${o.kind}, ${o.value}, ${codeArray(o.skus)}, ${o.startsAt.toISOString()}::timestamptz, ${o.endsAt.toISOString()}::timestamptz,
        ${o.code}, ${o.maxPeople}, ${o.showSeatsLeft}, ${o.active}, ${actorUserId})`);
    } catch (error) {
      if (String((error as { code?: string }).code ?? (error as { cause?: { code?: string } }).cause?.code) === "23505") throw refuse("CONFLICT", "PROJECT_OS_OFFER_CODE_TAKEN");
      throw error;
    }
    await log(tx, actorUserId, "offer", id, "create", null, offerLogShape(o));
    return { id };
  });
}

/** Changes an offer. The number of people may not go below those who already used it; who used it is never rewritten. */
export async function updateStoreOffer(actorUserId: number, id: string, input: OfferInput) {
  const db = await database();
  return db.transaction(async tx => {
    await assertAdmin(tx, actorUserId);
    await tx.execute(sql`SELECT id FROM store_offers WHERE id = ${id} FOR UPDATE`);
    const [before] = await offers(tx, id);
    if (!before) throw refuse("NOT_FOUND", "PROJECT_OS_OFFER_NOT_FOUND");
    const o = await validOffer(tx, input);
    if (o.maxPeople !== null && o.maxPeople < before.used) throw refuse("BAD_REQUEST", "PROJECT_OS_OFFER_PEOPLE_BELOW_USED");
    try {
      await tx.execute(sql`UPDATE store_offers SET title_ar = ${o.titleAr}, title_en = ${o.titleEn}, kind = ${o.kind}, value = ${o.value},
        skus = ${codeArray(o.skus)}, starts_at = ${o.startsAt.toISOString()}::timestamptz, ends_at = ${o.endsAt.toISOString()}::timestamptz,
        code = ${o.code}, max_people = ${o.maxPeople}, show_seats_left = ${o.showSeatsLeft}, active = ${o.active} WHERE id = ${id}`);
    } catch (error) {
      if (String((error as { code?: string }).code ?? (error as { cause?: { code?: string } }).cause?.code) === "23505") throw refuse("CONFLICT", "PROJECT_OS_OFFER_CODE_TAKEN");
      throw error;
    }
    const action = before.active !== o.active ? (o.active ? "activate" : "deactivate") : "update";
    await log(tx, actorUserId, "offer", id, action, { title: before.title_ar, kind: before.kind, value: before.value, skus: before.skus, startsAt: before.starts_at.toISOString(),
      endsAt: before.ends_at.toISOString(), code: before.code, maxPeople: before.max_people, showSeatsLeft: before.show_seats_left, active: before.active }, offerLogShape(o));
    return { id };
  });
}

async function identityIdOf(runner: Runner, userId: number) {
  const [row] = rowsOf<{ id: string }>(await runner.execute(sql`SELECT i.id FROM product_trial_accounts a JOIN product_trial_identities i ON i.id = a.identity_id
    WHERE a.user_id = ${userId} AND i.status = 'approved'`));
  return row?.id ?? null;
}

/**
 * The price one person pays for one item now: the list price, the best offer they may use (an open one, or the one their code names), the VAT and the total.
 * An offer needs an approved trial identity (one use per person); a full, ended, switched-off or already used offer is not applied. Reads only.
 */
async function quoteIn(runner: Runner, userId: number, sku: string, code: string | null, now: Date, lockOfferId?: string) {
  const [row] = rowsOf<PriceRow>(await runner.execute(sql`SELECT sku, name_ar, name_en, unit, amount_halalas, tools, sort_order FROM store_prices WHERE sku = ${sku}`));
  if (!row || !onSale(row)) throw refuse("NOT_FOUND", "PROJECT_OS_STORE_PRICE_NOT_FOUND");
  if (row.amount_halalas === null) throw refuse("BAD_REQUEST", "PROJECT_OS_STORE_QUOTE_ONLY");
  const wanted = code?.trim() ? code.trim().toUpperCase() : null;
  const identityId = await identityIdOf(runner, userId);
  const candidates = (lockOfferId ? await offers(runner, lockOfferId) : await offers(runner)).filter(offer => offer.skus.includes(sku) && (offer.code === null || offer.code === wanted) && live(offer, now));
  let chosen: OfferRow | null = null;
  let discount = 0;
  if (identityId) {
    for (const offer of candidates) {
      const [used] = rowsOf<{ n: number }>(await runner.execute(sql`SELECT count(*)::int AS n FROM store_offer_redemptions WHERE offer_id = ${offer.id} AND identity_id = ${identityId}`));
      if (Number(used?.n ?? 0) > 0) continue;
      const d = discountOf(offer.kind, offer.value, row.amount_halalas);
      if (d > discount) { chosen = offer; discount = d; }
    }
  }
  const net = row.amount_halalas - discount;
  return { row, identityId, offer: chosen, codeRejected: wanted !== null && chosen?.code !== wanted,
    quote: { sku, unit: row.unit, listHalalas: row.amount_halalas, discountHalalas: discount, netHalalas: net, vatHalalas: vatOf(net), totalHalalas: net + vatOf(net),
      offer: chosen ? { id: chosen.id, title: { ar: chosen.title_ar, en: chosen.title_en } } : null, needsIdentityForOffers: identityId === null } };
}

export async function quoteStoreItem(userId: number, input: { sku: string; code?: string | null }, clock: Clock = serverClock) {
  const db = await database();
  const { quote, codeRejected } = await quoteIn(db, userId, input.sku, input.code ?? null, clock());
  return { ...quote, codeRejected };
}

/**
 * A TEST checkout (refused in production): charges what the server computes inside one transaction, redeems the offer for this person if one applies (the
 * offer row locked, the cap counted, one use per identity), records the purchase with its own amount, and opens the item's tools. `consent` is the buyer's own,
 * unticked-by-default choice to hear about other products.
 */
export async function testCheckout(userId: number, input: { sku: string; code?: string | null; consent: boolean }, env: NodeJS.ProcessEnv = process.env, clock: Clock = serverClock) {
  if (!testPaymentAllowed(env)) throw refuse("FORBIDDEN", "PROJECT_OS_TEST_PAYMENT_DISABLED");
  const db = await database();
  const now = clock();
  const result = await db.transaction(async (tx: Tx) => {
    const first = await quoteIn(tx, userId, input.sku, input.code ?? null, now);
    // lock the chosen offer, then count again under the lock: two buyers of the last seat cannot both pass
    if (first.offer) await tx.execute(sql`SELECT id FROM store_offers WHERE id = ${first.offer.id} FOR UPDATE`);
    const finalQuote = first.offer ? await quoteIn(tx, userId, input.sku, input.code ?? null, now, first.offer.id) : first;
    if (first.offer && !finalQuote.offer) throw refuse("CONFLICT", "PROJECT_OS_OFFER_FULL");
    if (!(finalQuote.row.tools as string[]).length) throw refuse("BAD_REQUEST", "PROJECT_OS_STORE_NOT_SELF_SERVE");
    const blocked = saleRefusal(finalQuote.row.tools as string[], env);
    if (blocked) throw refuse("FORBIDDEN", blocked);
    const ref = `MOCK-${randomUUID()}`;
    if (finalQuote.offer && finalQuote.identityId) {
      try {
        await tx.execute(sql`INSERT INTO store_offer_redemptions (id, offer_id, identity_id, user_id, purchase_ref) VALUES (${randomUUID()}, ${finalQuote.offer.id}, ${finalQuote.identityId}, ${userId}, ${ref})`);
      } catch (error) {
        if (String((error as { code?: string }).code ?? (error as { cause?: { code?: string } }).cause?.code) === "23505") throw refuse("CONFLICT", "PROJECT_OS_OFFER_ALREADY_USED");
        throw error;
      }
    }
    const tools = (finalQuote.row.tools as string[]).filter((tool): tool is ToolCode => (TOOL_CODES as readonly string[]).includes(tool));
    const q = finalQuote.quote;
    // one purchase row per opened tool; the sale's amount sits on the first row only, so a sum over purchases never counts a sale twice
    for (let index = 0; index < tools.length; index++) { const tool = tools[index];
      await tx.execute(sql`INSERT INTO product_tool_purchases (id, user_id, product_code, provider, provider_ref, status, sku, amount_halalas, vat_halalas, offer_id)
        VALUES (${randomUUID()}, ${userId}, ${tool}, 'mock', ${index === 0 ? ref : `${ref}-${index}`}, 'paid', ${q.sku}, ${index === 0 ? q.netHalalas : null}, ${index === 0 ? q.vatHalalas : null}, ${index === 0 ? q.offer?.id ?? null : null})`);
    }
    if (input.consent) await setConsentIn(tx, userId, true, now);
    return { purchaseRef: ref, charged: q, tools };
  });
  return result;
}

/**
 * Which payment the store takes in this environment: the TEST one off production, and in production «contact us»: the buyer leaves a number or writes to
 * the store, and no bank account is shown (owner's order V6, 2026-12-23: the store does not rely on bank transfer to sell; 2026-12-23 10:36: buyers contact
 * us until payment is linked). The owner can still record a transfer he has seen on /store-admin (recordBankTransfer).
 */
// Moyasar's card form when its keys are set for this environment (server/storeMoyasar.ts: test keys off production, live keys in production only with
// MOYASAR_LIVE_ENABLED=1); otherwise the TEST payment off production, and in production «contact us» (owner's order V6: no bank transfer in the buying path).
export const storePaymentMode = (env: NodeJS.ProcessEnv = process.env): "moyasar" | "test" | "contact" =>
  (moyasarStoreConfig(env) ? "moyasar" : testPaymentAllowed(env) ? "test" : "contact");

/** A bank transfer's reference as the owner reads it on his statement: letters, digits and dashes, 4 to 40. */
export const TRANSFER_REF = /^[A-Za-z0-9-]{4,40}$/;

/**
 * D126 journey (2026-12-22): the owner activates a tool after he has SEEN a bank transfer arrive — the approved way to collect until a payment provider is
 * switched on (decision D-37). Platform administrators only, checked in the database on every call. The buyer is found by the e-mail of their DASHIO account;
 * the amount is the store's own price for the item (list price, before VAT, with the VAT computed here), never a number from the screen. One transfer
 * reference opens one sale: the same reference again is refused (unique provider + reference), so a double press records nothing twice. It opens only the
 * tools of that item (store_prices.tools): Zero Data Entry bought does not open Invest. Nothing here moves money; it records a payment that already happened.
 */
export async function recordBankTransfer(actorUserId: number, input: { email: string; sku: string; transferRef: string }) {
  const db = await database();
  if (!TRANSFER_REF.test(input.transferRef.trim())) throw refuse("BAD_REQUEST", "PROJECT_OS_STORE_TRANSFER_REF_INVALID");
  return db.transaction(async (tx: Tx) => {
    await assertAdmin(tx, actorUserId);
    const buyers = rowsOf<{ id: number }>(await tx.execute(sql`SELECT id FROM users WHERE lower(email) = ${input.email.trim().toLowerCase()} ORDER BY id LIMIT 2`));
    if (buyers.length !== 1) throw refuse("NOT_FOUND", "PROJECT_OS_STORE_BUYER_NOT_FOUND");
    const buyer = buyers[0].id;
    const [row] = rowsOf<PriceRow>(await tx.execute(sql`SELECT sku, name_ar, name_en, unit, amount_halalas, tools, sort_order FROM store_prices WHERE sku = ${input.sku} FOR SHARE`));
    if (!row || !onSale(row)) throw refuse("NOT_FOUND", "PROJECT_OS_STORE_PRICE_NOT_FOUND");
    if (row.amount_halalas === null) throw refuse("BAD_REQUEST", "PROJECT_OS_STORE_QUOTE_ONLY");
    const tools = (row.tools as string[]).filter((tool): tool is ToolCode => (TOOL_CODES as readonly string[]).includes(tool));
    if (!tools.length) throw refuse("BAD_REQUEST", "PROJECT_OS_STORE_NOT_SELF_SERVE");
    // a closed tool, or one held from sale, is not delivered by any route, the owner's own record included
    const blocked = saleRefusal(tools, process.env, { manual: true });
    if (blocked) throw refuse("FORBIDDEN", blocked);
    const ref = `BANK-${input.transferRef.trim().toUpperCase()}`;
    const [seen] = rowsOf<{ n: number }>(await tx.execute(sql`SELECT count(*)::int AS n FROM product_tool_purchases WHERE provider = 'manual' AND (provider_ref = ${ref} OR provider_ref LIKE ${`${ref}-%`})`));
    if (Number(seen?.n ?? 0) > 0) throw refuse("CONFLICT", "PROJECT_OS_STORE_TRANSFER_ALREADY_RECORDED");
    const net = row.amount_halalas, vat = vatOf(row.amount_halalas);
    // one purchase row per opened tool, as testCheckout: the sale's amount sits on the first row only, so a sum over purchases never counts a sale twice
    for (let index = 0; index < tools.length; index++) {
      await tx.execute(sql`INSERT INTO product_tool_purchases (id, user_id, product_code, provider, provider_ref, status, sku, amount_halalas, vat_halalas, offer_id)
        VALUES (${randomUUID()}, ${buyer}, ${tools[index]}, 'manual', ${index === 0 ? ref : `${ref}-${index}`}, 'paid', ${row.sku}, ${index === 0 ? net : null}, ${index === 0 ? vat : null}, NULL)`);
    }
    return { purchaseRef: ref, buyerUserId: buyer, sku: row.sku, tools, netHalalas: net, vatHalalas: vat, totalHalalas: net + vat };
  });
}

/** The last sales recorded from a bank transfer, newest first (platform administrators only): the owner's record of what he activated and for whom. */
export async function listBankTransfers(actorUserId: number) {
  const db = await database();
  await assertAdmin(db, actorUserId);
  const rows = rowsOf<{ ref: string; email: string | null; sku: string | null; amount_halalas: number | null; vat_halalas: number | null; paid_at: Date }>(await db.execute(sql`
    SELECT p.provider_ref AS ref, u.email, p.sku, p.amount_halalas, p.vat_halalas, p.paid_at FROM product_tool_purchases p JOIN users u ON u.id = p.user_id
    WHERE p.provider = 'manual' AND p.amount_halalas IS NOT NULL ORDER BY p.paid_at DESC LIMIT 100`));
  return rows.map(row => ({ ref: row.ref, email: row.email, sku: row.sku, netHalalas: row.amount_halalas, vatHalalas: row.vat_halalas, paidAt: new Date(row.paid_at).toISOString() }));
}

async function setConsentIn(runner: Runner, userId: number, optIn: boolean, now: Date) {
  const token = randomBytes(32).toString("hex");
  if (optIn) {
    await runner.execute(sql`INSERT INTO store_marketing_consents (user_id, opted_in, consented_at, withdrawn_at, unsubscribe_token) VALUES (${userId}, true, ${now.toISOString()}::timestamptz, NULL, ${token})
      ON CONFLICT (user_id) DO UPDATE SET opted_in = true, consented_at = EXCLUDED.consented_at, withdrawn_at = NULL`);
  } else {
    await runner.execute(sql`INSERT INTO store_marketing_consents (user_id, opted_in, consented_at, withdrawn_at, unsubscribe_token) VALUES (${userId}, false, NULL, ${now.toISOString()}::timestamptz, ${token})
      ON CONFLICT (user_id) DO UPDATE SET opted_in = false, withdrawn_at = EXCLUDED.withdrawn_at`);
  }
}

/** The signed-in person's own choice to hear about other products (and its withdrawal). */
export async function setMarketingConsent(userId: number, optIn: boolean, clock: Clock = serverClock) {
  const db = await database();
  await setConsentIn(db, userId, optIn, clock());
  return { optIn };
}
export async function myMarketingConsent(userId: number) {
  const db = await database();
  const [row] = rowsOf<{ opted_in: boolean; withdrawn_at: Date | null }>(await db.execute(sql`SELECT opted_in, withdrawn_at FROM store_marketing_consents WHERE user_id = ${userId}`));
  return { optIn: Boolean(row?.opted_in && !row.withdrawn_at) };
}

/** One click from a message: the token alone withdraws the consent at once (no sign-in). An unknown token says nothing about who exists. */
export async function unsubscribeByToken(token: string, clock: Clock = serverClock) {
  if (!/^[0-9a-f]{64}$/.test(token)) return { done: true };
  const db = await database();
  await db.execute(sql`UPDATE store_marketing_consents SET opted_in = false, withdrawn_at = coalesce(withdrawn_at, ${clock().toISOString()}::timestamptz) WHERE unsubscribe_token = ${token}`);
  return { done: true };
}

export type CampaignInput = { audienceTools: ToolCode[]; promoteSkus: string[]; offerId: string | null; subjectAr: string; subjectEn: string; bodyAr: string; bodyEn: string };

/** Who a campaign would reach: buyers of any audience tool who opted in and have not withdrawn, each with the promoted items they do not already own. */
async function recipientsOf(runner: Runner, input: CampaignInput) {
  const priced = new Map((await prices(runner)).map(row => [row.sku, row]));
  const promote = Array.from(new Set(input.promoteSkus));
  if (promote.length === 0 || promote.some(sku => !priced.has(sku))) throw refuse("BAD_REQUEST", "PROJECT_OS_CAMPAIGN_ITEMS_INVALID");
  if (input.audienceTools.length === 0) throw refuse("BAD_REQUEST", "PROJECT_OS_CAMPAIGN_AUDIENCE_REQUIRED");
  if (input.audienceTools.some(tool => !(TOOL_CODES as readonly string[]).includes(tool))) throw refuse("BAD_REQUEST", "PROJECT_OS_CAMPAIGN_AUDIENCE_REQUIRED");
  const audience = codeArray(input.audienceTools);
  const buyers = rowsOf<{ user_id: number; email: string | null; token: string; owned: string[] }>(await runner.execute(sql`
    SELECT c.user_id, u.email, c.unsubscribe_token AS token,
           ARRAY(SELECT DISTINCT p.product_code::text FROM product_tool_purchases p WHERE p.user_id = c.user_id AND p.status = 'paid') AS owned
      FROM store_marketing_consents c JOIN users u ON u.id = c.user_id
     WHERE c.opted_in AND c.withdrawn_at IS NULL AND u.email IS NOT NULL
       AND EXISTS (SELECT 1 FROM product_tool_purchases p WHERE p.user_id = c.user_id AND p.status = 'paid' AND p.product_code = ANY (${audience}))
     ORDER BY c.user_id`));
  return buyers.map(buyer => {
    const owned = new Set(buyer.owned);
    // an item is "owned" when every tool it opens is already bought; an item that opens no tool (a service) is never owned
    const items = promote.filter(sku => { const tools = priced.get(sku)!.tools; return tools.length === 0 || tools.some(tool => !owned.has(tool)); }).map(sku => priced.get(sku)!);
    return { userId: buyer.user_id, email: buyer.email as string, token: buyer.token, items };
  }).filter(buyer => buyer.items.length > 0);
}

function validCampaign(input: CampaignInput) {
  const subjectAr = input.subjectAr.trim(), subjectEn = input.subjectEn.trim(), bodyAr = input.bodyAr.trim(), bodyEn = input.bodyEn.trim();
  if (!subjectAr || !subjectEn || !bodyAr || !bodyEn || subjectAr.length > 160 || subjectEn.length > 160 || bodyAr.length > 2000 || bodyEn.length > 2000) throw refuse("BAD_REQUEST", "PROJECT_OS_CAMPAIGN_TEXT_REQUIRED");
  return { ...input, subjectAr, subjectEn, bodyAr, bodyEn };
}

const sar = (halalas: number) => (halalas / 100).toLocaleString("en-US", { minimumFractionDigits: halalas % 100 ? 2 : 0, maximumFractionDigits: 2 });
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] as string);

/** One message in Arabic then English, the items the person does not own with their price before VAT, and the one-click unsubscribe link. */
export function campaignMessage(input: ReturnType<typeof validCampaign>, items: PriceRow[], unsubscribeUrl: string) {
  const lineAr = items.map(item => `• ${item.name_ar}: ${item.amount_halalas === null ? "عرض سعر" : `${sar(item.amount_halalas)} ريال قبل الضريبة`}`).join("\n");
  const lineEn = items.map(item => `• ${item.name_en}: ${item.amount_halalas === null ? "on quote" : `SAR ${sar(item.amount_halalas)} before VAT`}`).join("\n");
  const text = `${input.bodyAr}\n\n${lineAr}\n\nلإيقاف هذه الرسائل: ${unsubscribeUrl}\n\n— — —\n\n${input.bodyEn}\n\n${lineEn}\n\nTo stop these messages: ${unsubscribeUrl}\n`;
  const html = `<div dir="rtl" lang="ar"><p>${escapeHtml(input.bodyAr).replace(/\n/g, "<br>")}</p><ul>${items.map(item => `<li>${escapeHtml(item.name_ar)}: ${item.amount_halalas === null ? "عرض سعر" : `${sar(item.amount_halalas)} ريال قبل الضريبة`}</li>`).join("")}</ul>`
    + `<p><a href="${escapeHtml(unsubscribeUrl)}">إيقاف هذه الرسائل</a></p></div><hr><div dir="ltr" lang="en"><p>${escapeHtml(input.bodyEn).replace(/\n/g, "<br>")}</p><ul>${items.map(item => `<li>${escapeHtml(item.name_en)}: ${item.amount_halalas === null ? "on quote" : `SAR ${sar(item.amount_halalas)} before VAT`}</li>`).join("")}</ul>`
    + `<p><a href="${escapeHtml(unsubscribeUrl)}">Stop these messages</a></p></div>`;
  return { subject: `${input.subjectAr} | ${input.subjectEn}`, text, html };
}

/** The owner's preview before he sends: how many people it reaches, and the message one of them would get. Sends nothing. */
export async function previewStoreCampaign(actorUserId: number, input: CampaignInput, baseUrl: string) {
  const db = await database();
  await assertAdmin(db, actorUserId);
  const valid = validCampaign(input);
  const recipients = await recipientsOf(db, valid);
  const sample = recipients[0] ? campaignMessage(valid, recipients[0].items, `${baseUrl}/unsubscribe/${"0".repeat(64)}`) : null;
  return { recipients: recipients.length, sample: sample ? { subject: sample.subject, text: sample.text } : null };
}

/** Sends a campaign the owner pressed Send on: one message per consented buyer, logged per recipient and as a campaign. Never called by anything but that button. */
export async function sendStoreCampaign(actorUserId: number, input: CampaignInput, mailer: Mailer | null, baseUrl: string) {
  const db = await database();
  await assertAdmin(db, actorUserId); // first: a person who is not the owner learns nothing about how mail is set up
  if (!mailer) throw refuse("BAD_REQUEST", "PROJECT_OS_MAIL_NOT_CONFIGURED");
  const valid = validCampaign(input);
  const recipients = await recipientsOf(db, valid);
  if (recipients.length === 0) throw refuse("BAD_REQUEST", "PROJECT_OS_CAMPAIGN_NO_RECIPIENTS");
  const id = randomUUID();
  await db.execute(sql`INSERT INTO store_campaigns (id, actor_user_id, audience_tools, promote_skus, offer_id, subject_ar, subject_en, body_ar, body_en)
    VALUES (${id}, ${actorUserId}, ${codeArray(valid.audienceTools)}, ${codeArray(Array.from(new Set(valid.promoteSkus)))},
    ${valid.offerId}, ${valid.subjectAr}, ${valid.subjectEn}, ${valid.bodyAr}, ${valid.bodyEn})`);
  let sent = 0;
  for (const recipient of recipients) {
    const message = campaignMessage(valid, recipient.items, `${baseUrl}/unsubscribe/${recipient.token}`);
    let status: "sent" | "failed" = "sent";
    try { await mailer.send({ to: recipient.email, subject: message.subject, text: message.text, html: message.html }); sent++; } catch { status = "failed"; }
    await db.execute(sql`INSERT INTO store_campaign_recipients (id, campaign_id, user_id, status) VALUES (${randomUUID()}, ${id}, ${recipient.userId}, ${status}) ON CONFLICT DO NOTHING`);
  }
  await db.execute(sql`UPDATE store_campaigns SET recipient_count = ${sent}, sent_at = now() WHERE id = ${id}`);
  await log(db, actorUserId, "campaign", id, "send", null, { recipients: recipients.length, sent, audienceTools: valid.audienceTools, promoteSkus: valid.promoteSkus });
  return { campaignId: id, recipients: recipients.length, sent };
}

/** A token's fingerprint for logs (never the token itself). */
export const tokenFingerprint = (token: string) => createHash("sha256").update(token).digest("hex").slice(0, 8);

/** How long a «pay» press holds its quoted price. A payment that lands later is kept for the owner, never applied at an old price by itself. */
export const MOYASAR_INTENT_MINUTES = 30;

/**
 * Opens Moyasar's form for one item: the server's quote (offer and VAT included) is frozen on a new intent, and the form is started for exactly that total with
 * the intent's id in the payment's metadata. Nothing is charged here and nothing opens; the webhook does that. Refused when Moyasar is not set up here.
 */
export async function startMoyasarCheckout(userId: number, input: { sku: string; code?: string | null; consent: boolean }, baseUrl: string,
  env: NodeJS.ProcessEnv = process.env, clock: Clock = serverClock) {
  const cfg = moyasarStoreConfig(env);
  if (!cfg) throw refuse("FORBIDDEN", "PROJECT_OS_MOYASAR_NOT_CONFIGURED");
  // no card sale starts while the tax invoice cannot name its seller (name, VAT number, address: the owner's settings)
  if (!storeInvoiceSeller(env)) throw refuse("FORBIDDEN", "PROJECT_OS_STORE_SELLER_NOT_SET");
  const db = await database();
  const now = clock();
  const { row, quote, codeRejected } = await quoteIn(db, userId, input.sku, input.code ?? null, now);
  if (!(row.tools as string[]).length) throw refuse("BAD_REQUEST", "PROJECT_OS_STORE_NOT_SELF_SERVE");
  const blocked = saleRefusal(row.tools as string[], env);
  if (blocked) throw refuse("FORBIDDEN", blocked);
  if (quote.totalHalalas < 100) throw refuse("BAD_REQUEST", "PROJECT_OS_MOYASAR_AMOUNT_TOO_SMALL");
  const id = randomUUID();
  const expires = new Date(now.getTime() + MOYASAR_INTENT_MINUTES * 60_000);
  await db.execute(sql`INSERT INTO store_payment_intents (id, user_id, sku, offer_id, net_halalas, vat_halalas, total_halalas, live, consent, expires_at)
    VALUES (${id}, ${userId}, ${quote.sku}, ${quote.offer?.id ?? null}, ${quote.netHalalas}, ${quote.vatHalalas}, ${quote.totalHalalas}, ${cfg.live}, ${input.consent},
      ${expires.toISOString()}::timestamptz)`);
  return { intentId: id, codeRejected, quote, payUrl: `/pay/${id}`, expiresAt: expires.toISOString(), baseUrl };
}

type IntentRow = { id: string; user_id: number; sku: string; offer_id: string | null; net_halalas: number; vat_halalas: number; total_halalas: number; currency: string;
  live: boolean; consent: boolean; status: string; moyasar_payment_id: string | null; review_reason: string | null; expires_at: Date; paid_at: Date | null;
  service_order_id: string | null };

/** One intent of the signed-in person, with the settings the pay page starts Moyasar.js with while it is still payable. Another person's intent is not found. */
export async function moyasarIntentForUser(userId: number, intentId: string, baseUrl: string, env: NodeJS.ProcessEnv = process.env, clock: Clock = serverClock) {
  const db = await database();
  const [intent] = rowsOf<IntentRow & { name_ar: string; name_en: string; tools: string[] }>(await db.execute(sql`SELECT i.*, p.name_ar, p.name_en, p.tools FROM store_payment_intents i
    JOIN store_prices p ON p.sku = i.sku WHERE i.id = ${intentId} AND i.user_id = ${userId}`));
  if (!intent) throw refuse("NOT_FOUND", "PROJECT_OS_MOYASAR_INTENT_NOT_FOUND");
  const cfg = moyasarStoreConfig(env);
  const expired = new Date(intent.expires_at).getTime() <= clock().getTime();
  const payable = intent.status === "pending" && !expired && cfg !== null && cfg.live === intent.live;
  return {
    id: intent.id, sku: intent.sku, name: { ar: intent.name_ar, en: intent.name_en }, tools: intent.tools ?? [], status: intent.status === "pending" && expired ? "expired" : intent.status,
    netHalalas: intent.net_halalas, vatHalalas: intent.vat_halalas, totalHalalas: intent.total_halalas, live: intent.live, expiresAt: new Date(intent.expires_at).toISOString(),
    form: payable && cfg ? moyasarFormSettings(cfg, { intentId: intent.id, totalHalalas: intent.total_halalas, description: `DASHIO ${intent.sku}`,
      callbackUrl: `${baseUrl.replace(/\/$/, "")}/pay/${intent.id}` }) : null,
  };
}

export type MoyasarRecordResult = { outcome: "paid" | "duplicate" | "refunded" | "failed" | "needs_review" | "ignored"; reason?: string };

/**
 * What one verified webhook does (the decision comes from storeMoyasar.decideMoyasarWebhook, after the secret and the live flag were checked). Inside one
 * transaction, with the intent row locked: a payment opens the item's tools only when the intent is pending, unexpired, of the same mode, and the payment's
 * amount and currency equal the intent's; the same payment again records nothing; anything else is kept as needs_review with its reason, and nothing opens.
 * A full refund (or a void) ends the access; a partial one is kept for the owner.
 */
export async function recordMoyasarEvent(decision: Exclude<MoyasarDecision, { kind: "reject" } | { kind: "ignore" }>, cfg: MoyasarStoreConfig,
  clock: Clock = serverClock, env: NodeJS.ProcessEnv = process.env): Promise<MoyasarRecordResult> {
  const db = await database();
  const now = clock();
  return db.transaction(async (tx: Tx) => {
    const [intent] = rowsOf<IntentRow>(await tx.execute(sql`SELECT * FROM store_payment_intents WHERE id = ${decision.intentId} FOR UPDATE`));
    if (!intent) return { outcome: "ignored", reason: "unknown_intent" } as MoyasarRecordResult;
    // kept for the owner: a paid (or refunded) sale keeps its state and only carries the reason, so what was sold stays visible; anything else waits
    const review = async (reason: string) => {
      if (intent.status === "paid" || intent.status === "refunded") {
        await tx.execute(sql`UPDATE store_payment_intents SET review_reason = ${`${reason}:${decision.paymentId}`.slice(0, 60)} WHERE id = ${intent.id}`);
      } else {
        await tx.execute(sql`UPDATE store_payment_intents SET status = 'needs_review', review_reason = ${reason},
          moyasar_payment_id = coalesce(moyasar_payment_id, ${decision.paymentId}) WHERE id = ${intent.id}`);
      }
      return { outcome: "needs_review", reason } as MoyasarRecordResult;
    };
    if (decision.kind === "failed") {
      if (intent.status === "pending") await tx.execute(sql`UPDATE store_payment_intents SET status = 'failed' WHERE id = ${intent.id}`);
      return { outcome: "failed" } as MoyasarRecordResult;
    }
    if (decision.kind === "refunded") {
      if (intent.moyasar_payment_id !== decision.paymentId) return review("refund_other_payment");
      if (intent.status === "refunded") return { outcome: "duplicate" } as MoyasarRecordResult;
      if (decision.refunded < intent.total_halalas) return review("partial_refund");
      await tx.execute(sql`UPDATE product_tool_purchases SET status = 'refunded' WHERE provider = 'moyasar' AND (provider_ref = ${decision.paymentId} OR provider_ref LIKE ${`${decision.paymentId}-%`})`);
      await tx.execute(sql`UPDATE store_payment_intents SET status = 'refunded' WHERE id = ${intent.id}`);
      if (intent.service_order_id) await tx.execute(sql`UPDATE store_service_orders SET status = 'refunded', updated_at = now() WHERE id = ${intent.service_order_id} AND status = 'paid'`);
      // the refund's credit note, naming the invoice it cancels (ZATCA: a note references its invoice)
      await issueStoreCreditNote(tx, intent.id, now);
      return { outcome: "refunded" } as MoyasarRecordResult;
    }
    // a payment
    if (intent.moyasar_payment_id === decision.paymentId && intent.status === "paid") return { outcome: "duplicate" } as MoyasarRecordResult;
    if (intent.live !== cfg.live) return review("mode_mismatch");
    if (intent.status !== "pending" && intent.status !== "failed") return review(intent.status === "paid" ? "second_payment" : `intent_${intent.status}`);
    if (decision.currency !== intent.currency) return review("currency_mismatch");
    if (decision.amount !== intent.total_halalas) return review("amount_mismatch");
    if (new Date(intent.expires_at).getTime() <= now.getTime()) return review("paid_after_expiry");
    if (intent.service_order_id) {
      // a done-for-you service (server/storeServiceOrders.ts): the order the owner fixed is paid once, at its own amount; it opens no tool
      const [order] = rowsOf<{ status: string; total_halalas: number }>(await tx.execute(sql`SELECT status, total_halalas FROM store_service_orders WHERE id = ${intent.service_order_id} FOR UPDATE`));
      if (!order) return review("order_missing");
      if (order.status !== "awaiting_payment") return review(`order_${order.status}`);
      if (order.total_halalas !== intent.total_halalas) return review("order_amount_changed");
      await tx.execute(sql`UPDATE store_service_orders SET status = 'paid', paid_by = 'card', paid_at = ${now.toISOString()}::timestamptz, updated_at = now() WHERE id = ${intent.service_order_id}`);
      // an order the owner fixed for a store tool (server/storeServiceOrders.ts) opens its tools like a tool's own sale, under the payment's reference, so its
      // refund closes them (above); the amount stays on the order and its invoice, never on the purchase rows. A done-for-you service opens nothing.
      const [row] = rowsOf<{ unit: string; tools: string[] | null }>(await tx.execute(sql`SELECT unit, tools FROM store_prices WHERE sku = ${intent.sku}`));
      const orderTools = row && row.unit !== "service" ? (row.tools ?? []).filter((tool): tool is ToolCode => (TOOL_CODES as readonly string[]).includes(tool)) : [];
      if (orderTools.length && saleBlocked(orderTools, env, { manual: true })) return review("tool_closed");
      for (let index = 0; index < orderTools.length; index++) {
        await tx.execute(sql`INSERT INTO product_tool_purchases (id, user_id, product_code, provider, provider_ref, status, sku, amount_halalas, vat_halalas, offer_id)
          VALUES (${randomUUID()}, ${intent.user_id}, ${orderTools[index]}, 'moyasar', ${index === 0 ? decision.paymentId : `${decision.paymentId}-${index}`}, 'paid', ${intent.sku}, NULL, NULL, NULL)`);
      }
    } else {
      const [price] = rowsOf<{ tools: string[] }>(await tx.execute(sql`SELECT tools FROM store_prices WHERE sku = ${intent.sku}`));
      const tools = (price?.tools ?? []).filter((tool): tool is ToolCode => (TOOL_CODES as readonly string[]).includes(tool));
      if (!tools.length) return review("no_tools");
      // a tool closed after the order started opens nothing: the payment is kept for the owner, who refunds it
      if (saleBlocked(tools, env)) return review("tool_closed");
      for (let index = 0; index < tools.length; index++) {
        await tx.execute(sql`INSERT INTO product_tool_purchases (id, user_id, product_code, provider, provider_ref, status, sku, amount_halalas, vat_halalas, offer_id)
          VALUES (${randomUUID()}, ${intent.user_id}, ${tools[index]}, 'moyasar', ${index === 0 ? decision.paymentId : `${decision.paymentId}-${index}`}, 'paid', ${intent.sku},
            ${index === 0 ? intent.net_halalas : null}, ${index === 0 ? intent.vat_halalas : null}, ${index === 0 ? intent.offer_id : null})`);
      }
    }
    let reason: string | undefined;
    if (intent.offer_id) {
      const identityId = await identityIdOf(tx, intent.user_id);
      // the buyer paid the price quoted with the offer, so the sale stands; a seat that filled meanwhile is only noted
      if (identityId) {
        const [taken] = rowsOf<{ n: number }>(await tx.execute(sql`SELECT count(*)::int AS n FROM store_offer_redemptions WHERE offer_id = ${intent.offer_id} AND identity_id = ${identityId}`));
        if (Number(taken?.n ?? 0) === 0) {
          await tx.execute(sql`INSERT INTO store_offer_redemptions (id, offer_id, identity_id, user_id, purchase_ref) VALUES (${randomUUID()}, ${intent.offer_id}, ${identityId}, ${intent.user_id}, ${decision.paymentId})`);
        } else reason = "offer_already_used";
      } else reason = "offer_without_identity";
    }
    if (intent.consent) await setConsentIn(tx, intent.user_id, true, now);
    // the simplified tax invoice, in the same transaction as the sale, so a paid sale always has its invoice; a seller removed from the settings since the
    // payment started keeps the sale (the buyer paid) and leaves it for the owner, without an invoice that would name no seller
    const seller = storeInvoiceSeller(env);
    if (seller) await issueStoreInvoice(tx, intent, seller, now);
    else { reason = reason ?? "invoice_seller_missing"; logError("store.invoice.seller_missing", undefined, { intent: intent.id }); }
    await tx.execute(sql`UPDATE store_payment_intents SET status = 'paid', moyasar_payment_id = ${decision.paymentId}, paid_at = ${now.toISOString()}::timestamptz,
      review_reason = ${reason ?? null} WHERE id = ${intent.id}`);
    return { outcome: "paid", reason } as MoyasarRecordResult;
  });
}

/**
 * Who sells in the store and how to reach them, for the public policies page (/policies): the owner's own settings on the server, never in this code
 * (STORE_SELLER_NAME, STORE_SELLER_CR, STORE_SELLER_VAT, STORE_CONTACT_EMAIL, STORE_CONTACT_PHONE). Each is null until he sets it, and the page says so
 * rather than show a made-up value. Moyasar reviews the seller, the prices, the refund policy and the contact channel before it enables live payments.
 */
export const storeSellerDetails = (env: NodeJS.ProcessEnv = process.env) => {
  const pick = (name: string, pattern: RegExp, max: number) => { const value = (env[name] ?? "").trim().slice(0, max); return pattern.test(value) ? value : null; };
  return {
    name: pick("STORE_SELLER_NAME", /^[^\n]{2,}$/, 120),
    cr: pick("STORE_SELLER_CR", /^\d{10}$/, 10),
    vat: pick("STORE_SELLER_VAT", /^3\d{13}3$/, 15),
    email: pick("STORE_CONTACT_EMAIL", /^[^\s@]+@[^\s@]+\.[^\s@]+$/, 200),
    phone: pick("STORE_CONTACT_PHONE", /^\+?[0-9 ]{8,20}$/, 20),
    // the policies page's services line: a bank transfer only while Moyasar is not live (server/storeMoyasar.ts servicesByTransfer)
    servicesByTransfer: servicesByTransfer(env),
  };
};
