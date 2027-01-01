// Owner's order D126 / M79 (2026-12-21): ONE trial and purchase layer for DASHIO's standalone tools (Zero Data Entry, Autopilot, Invest). Every tool asks this
// file, and nothing else, whether a signed-in person may see a result, export it, download it, share it, read it raw or pull it in bulk.
//
// The rules, all decided on the server:
//   · a trial belongs to a PERSON, not an account: one identity per verified phone number (its SHA-256, never the number), approved by a platform
//     administrator's manual review because no free phone check exists here today. An IP address is never read. Two e-mail addresses with one phone are one
//     identity; two people on one network with two phones are two identities.
//   · one trial per identity per tool, ever (a unique index). A second account of the same identity is refused, it does not get its own trial.
//   · the trial starts at the first SUCCESSFUL result on the customer's own input (the tool calls startTrialOnFirstResult with that result in hand) and lasts
//     exactly 30 minutes of the server's clock, or one week for Zero Data Entry (owner, 2026-12-22, drizzle/0085), a CHECK in the database; its start never
//     moves (a trigger), so a new e-mail, device or sign-in restarts nothing. A trial reads at most TRIAL_RESULT_LIMIT successful results (a CHECK too).
//   · during the trial: preview only. Export, download, share, raw data, bulk API and storage links stay locked until a purchase the server recorded.
//   · when it ends, access ends, and nothing is charged: no card is stored for a trial and nothing here charges anyone.
//   · a purchase is written only by a payment the server confirmed. Today that is the test provider (mock), which the server refuses in production, so in
//     production a tool stays locked after its trial until a real payment provider is approved by the owner.
//   · free access opened by the owner's own code (2026-12-24, server/storeAccessCodes.ts) opens the whole tool like a purchase, until its end date: the state
//     is «paid» (every tool already knows it) with freeUntil set, and no purchase row exists for it.
// Every function takes the user id of the signed-in caller from routers.ts (ctx.user.id); no input carries a user id. The tables are created only by
// drizzle/0080_store_trials.sql (global tables: per person, not per company).
import { createHash, randomUUID } from "node:crypto";
import { and, eq, isNull, lte, sql } from "drizzle-orm";
import { foreignKey, index, integer, pgTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";
import { TRPCError } from "@trpc/server";
import { users } from "../drizzle/schema";
import { getDb, isUniqueViolation } from "./_core/database";
import { logError } from "./_core/logger";
import { OWN_FILE_CLOSED_PERIODS, PAGE_PRODUCT_CODES, WEEK_TRIAL_TOOLS } from "../shared/storeCatalog";
import { effectiveEnd, type ClosedPeriod } from "../shared/ownFilePause";
import { freeAccessOf, ownerPreviewOpen } from "./storeAccessCodes";

// The eight ready solutions (drizzle/0086, owner 2026-12-23) run in the visitor's browser (client/public/tools/<slug>/): their trial is the tool on made-up
// data, so they never start a server trial; only a recorded purchase («paid») unlocks their full version.
export const READY_SOLUTION_CODES = ["PROFIT_LENS", "MENU_PROFIT", "SHOP_STOCK", "INSTANT_DASHBOARD", "REPORT_FACTORY", "QUOTE_BUILDER", "SMART_COMPARE", "CASHFLOW_SIMULATOR"] as const;
export const TOOL_CODES = ["ZERO_DATA_ENTRY", "AUTOPILOT", "INVEST", "COLLECTIONS", ...READY_SOLUTION_CODES, ...PAGE_PRODUCT_CODES] as const;
export type ToolCode = (typeof TOOL_CODES)[number];
export const TOOL_OPERATIONS = ["preview", "export", "download", "share", "raw", "bulk_api", "storage_link"] as const;
export type ToolOperation = (typeof TOOL_OPERATIONS)[number];
/** The length of a trial, from the first successful result, in milliseconds of the server's clock. The database holds the same rule as a CHECK. */
export const TRIAL_MS = 30 * 60 * 1000;
/** Zero Data Entry's trial lasts a week (owner's decision 2026-12-22, «حوّلها لأسبوع»); every other tool keeps 30 minutes (drizzle/0085's CHECK). */
export const WEEK_TRIAL_MS = 7 * 24 * 60 * 60 * 1000;
export const trialLengthMs = (product: ToolCode) => (WEEK_TRIAL_TOOLS.includes(product) ? WEEK_TRIAL_MS : TRIAL_MS);
/** The most successful results one trial reads, its first included, so a week of preview cannot stand in for the paid tool (drizzle/0085's CHECK). */
export const TRIAL_RESULT_LIMIT = 25;

export const productTrialIdentities = pgTable(
  "product_trial_identities",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    identityHash: varchar("identity_hash", { length: 64 }).notNull(),
    status: varchar("status", { length: 20 }).default("pending_review").notNull(),
    verifiedBy: varchar("verified_by", { length: 20 }).default("manual_review").notNull(),
    reviewedByUserId: integer("reviewed_by_user_id"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  table => [uniqueIndex("product_trial_identities_hash_unique").on(table.identityHash), foreignKey({ columns: [table.reviewedByUserId], foreignColumns: [users.id], name: "product_trial_identities_reviewer_fk" })],
);

export const productTrialAccounts = pgTable(
  "product_trial_accounts",
  {
    userId: integer("user_id").primaryKey(),
    identityId: varchar("identity_id", { length: 36 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  table => [index("product_trial_accounts_identity_idx").on(table.identityId), foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "product_trial_accounts_user_fk" }).onDelete("cascade")],
);

export const productTrials = pgTable(
  "product_trials",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    identityId: varchar("identity_id", { length: 36 }).notNull(),
    productCode: varchar("product_code", { length: 40 }).notNull(),
    startedByUserId: integer("started_by_user_id").notNull(),
    firstResultAt: timestamp("first_result_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** Successful results read in this trial, the first included; at most TRIAL_RESULT_LIMIT (drizzle/0085). */
    resultsUsed: integer("results_used").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  table => [uniqueIndex("product_trials_identity_product_unique").on(table.identityId, table.productCode)],
);

export const productToolPurchases = pgTable(
  "product_tool_purchases",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: integer("user_id").notNull(),
    productCode: varchar("product_code", { length: 40 }).notNull(),
    provider: varchar("provider", { length: 20 }).notNull(),
    providerRef: varchar("provider_ref", { length: 120 }).notNull(),
    status: varchar("status", { length: 20 }).default("paid").notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }).defaultNow().notNull(),
    // the first time the buyer used what they paid for (drizzle/0089): the store's refund rule (7 days only if unused) is decided by it, never guessed
    firstUsedAt: timestamp("first_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  table => [uniqueIndex("product_tool_purchases_provider_ref_unique").on(table.provider, table.providerRef), index("product_tool_purchases_user_product_idx").on(table.userId, table.productCode)],
);

const refuse = (code: "BAD_REQUEST" | "FORBIDDEN" | "CONFLICT", message: string) => new TRPCError({ code, message });
type Clock = () => Date;
const serverClock: Clock = () => new Date(Date.now()); // through Date.now, so one clock (the server's, or a test's) decides every reading

async function database() {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  return db;
}

/**
 * A phone number in one written form: digits only, international, with the Saudi local forms (05…, 5…, 9665…) brought to 9665…. Returns null when it is not a
 * plausible mobile number (8 to 15 digits). The number itself is never stored, only identityHash() of this form.
 */
export function normalisePhone(raw: string): string | null {
  let digits = raw.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  if (!/^\d+$/.test(digits)) return null;
  if (/^05\d{8}$/.test(digits)) digits = `966${digits.slice(1)}`;
  else if (/^5\d{8}$/.test(digits)) digits = `966${digits}`;
  if (digits.length < 8 || digits.length > 15) return null;
  if (digits.startsWith("966") && !/^9665\d{8}$/.test(digits)) return null;
  return digits;
}

export const identityHash = (normalisedPhone: string) => createHash("sha256").update(`phone:${normalisedPhone}`).digest("hex");

export type IdentityState = "none" | "pending_review" | "approved" | "rejected";

/**
 * Owner's decision 2026-12-22 («نعم، افتح تجربة ZDE»): these tools open their trial to any visitor as soon as they give a phone number, without waiting
 * for a platform administrator's review. Everything else stays: one identity per phone number (so one trial per person per tool), 30 minutes of server
 * time from the first successful result, preview only, export locked until a recorded purchase, no automatic charge. A number an administrator REJECTED
 * stays refused. The identity's own status is not rewritten (it stays pending_review until someone reviews it), so taking a tool out of this list closes
 * its open trial again with no data change.
 */
// Dashio Invest joined on the owner's order of the same day («تلقائية بلا تحقق», given after he was told that no text-message check of the number exists:
// a person who types a second number gets a second trial; preview only and 30 minutes are what limit that).
// The Collections Agent joined on the owner's yes of 2026-12-23 (16:31 Riyadh, «موافق» to opening it as soon as a mobile number is written): the same
// 30 minutes, one trial per number, preview only, export after a recorded purchase; a try-out never sends anything to anyone's customers.
export const OPEN_TRIAL_TOOLS: readonly ToolCode[] = ["ZERO_DATA_ENTRY", "INVEST", "COLLECTIONS"];
/** Whether a tool's trial waits for an administrator to approve the person's phone number first. */
export const trialNeedsReview = (product: ToolCode) => !OPEN_TRIAL_TOOLS.includes(product);
export type ToolAccess = {
  product: ToolCode;
  identity: IdentityState;
  state: "paid" | "trial_active" | "trial_expired" | "trial_limit_reached" | "trial_used_by_other_account" | "trial_available" | "identity_required" | "identity_pending" | "identity_rejected";
  /** When the trial ends, by the server's clock (ISO), when one has started. */
  trialEndsAt: string | null;
  /** Milliseconds left in the trial, 0 when none is running. */
  remainingMs: number;
  /** How long this tool's trial lasts, in milliseconds (30 minutes, or a week for Zero Data Entry). */
  trialLengthMs: number;
  /** Successful results the trial may still read (TRIAL_RESULT_LIMIT before it starts), 0 when none. */
  resultsLeft: number;
  allowed: Record<ToolOperation, boolean>;
  /** When a paid month ends (ISO): null when nothing paid is running, or when what was bought has no end. */
  paidUntil: string | null;
  /** A paid month ran out and nothing renewed it: the screens say «the period ended, renew»; the person's earlier saved work stays theirs. */
  subscriptionEnded: boolean;
  /** When the tool is open by the owner's free code (no payment): the moment it ends (ISO). Null for a purchase, a trial or no access. */
  freeUntil: string | null;
  /** The person's free access by a code has ended and nothing else opens the tool: the screens say so, and that nothing was charged. */
  freeEnded: boolean;
  /** The tool is still closed to buyers' own files and open only for the store owner's own account by his code: every screen says it has not passed its accuracy check. */
  experimental: boolean;
  /** False for a tool in OPEN_TRIAL_TOOLS: giving a phone number is enough to start, with no review. */
  reviewRequired: boolean;
};

const NONE_ALLOWED: Record<ToolOperation, boolean> = { preview: false, export: false, download: false, share: false, raw: false, bulk_api: false, storage_link: false };
const PREVIEW_ONLY: Record<ToolOperation, boolean> = { ...NONE_ALLOWED, preview: true };
const ALL_ALLOWED: Record<ToolOperation, boolean> = { preview: true, export: true, download: true, share: true, raw: true, bulk_api: true, storage_link: true };

async function identityOf(userId: number) {
  const db = await database();
  const [row] = await db.select({ id: productTrialIdentities.id, status: productTrialIdentities.status })
    .from(productTrialAccounts).innerJoin(productTrialIdentities, eq(productTrialIdentities.id, productTrialAccounts.identityId))
    .where(eq(productTrialAccounts.userId, userId)).limit(1);
  return row ?? null;
}

/** Whoever tried Collections while its try-out lasted 30 minutes (before drizzle/0087, 2026-12-24) has the week its page promises, counted from their first
 *  result: the owner approved one free week for this tool, so nobody is told a week is over after half an hour (coordinator, 2026-12-25). This replaces
 *  the line in drizzle/0087's own notes that such a person gets no week (an applied migration's file is never edited: drizzle/MANIFEST.json). It is worked
 *  out here from the stored first result, which no use moves and nobody can write twice, so it is one week, once; no row changes, and 0087's rule for the
 *  stored length stands. */
const WEEK_FROM_FIRST_RESULT: readonly ToolCode[] = ["COLLECTIONS"];

/** A try-out's end as the person lives it: the stored end, plus the time its tool was closed to buyers' own files inside the window. A monthly purchase's
 *  end (paidAccessUntil) does not add those closed days yet: a closed tool is not sold (server/storeSaleGate.ts), so no paid month runs while it is closed. */
export function trialEnd(product: ToolCode, start: Date, storedEnd: Date, now: number, periods: Readonly<Record<string, readonly ClosedPeriod[]>> = OWN_FILE_CLOSED_PERIODS): Date {
  const promised = WEEK_FROM_FIRST_RESULT.includes(product) ? new Date(Math.max(storedEnd.getTime(), start.getTime() + trialLengthMs(product))) : storedEnd;
  return effectiveEnd(start, promised, periods[product] ?? [], now);
}

/** Riyadh keeps UTC+3 all year (no daylight saving), so its calendar is the UTC calendar three hours ahead. */
const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;
/**
 * One month after a moment, on Riyadh's calendar: the same day and time next month, or that month's last day when it has no such day (31 Jan -> 28 or
 * 29 Feb, 31 Mar -> 30 Apr). A purchase made at 01:00 on the 1st in Riyadh (22:00 UTC the day before) ends at 01:00 on the 1st of the next month in Riyadh.
 */
export function addRiyadhMonth(from: Date): Date {
  const local = new Date(from.getTime() + RIYADH_OFFSET_MS);
  const year = local.getUTCFullYear(), month = local.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 2, 0)).getUTCDate();
  const next = Date.UTC(year, month + 1, Math.min(local.getUTCDate(), lastDay), local.getUTCHours(), local.getUTCMinutes(), local.getUTCSeconds(), local.getUTCMilliseconds());
  return new Date(next - RIYADH_OFFSET_MS);
}

export type PaidPurchase = { paidAt: Date; monthly: boolean };
/**
 * How long a person's paid purchases of one tool open it (owner's rule, 2026-12-23, «لا يُجدَّد تلقائياً»): a monthly purchase opens it for one month from
 * its payment; a payment made while a month runs adds its month to the current end, so an early renewal loses no day; a payment after the end starts a
 * new month from that payment. Anything bought once (a one-time tool, a single study, a purchase with no price row) keeps the tool open, as before.
 * Returns null when nothing paid opens it; until is null when it is open with no end.
 */
export function paidAccessUntil(purchases: PaidPurchase[]): { until: Date | null } | null {
  if (!purchases.length) return null;
  if (purchases.some(purchase => !purchase.monthly)) return { until: null };
  let end: Date | null = null;
  for (const purchase of [...purchases].sort((a, b) => a.paidAt.getTime() - b.paidAt.getTime())) {
    const start: Date = end && end.getTime() > purchase.paidAt.getTime() ? end : purchase.paidAt;
    end = addRiyadhMonth(start);
  }
  return { until: end };
}

/** The paid purchases of one tool (refunded and cancelled ones open nothing), each with whether its price is a monthly one (a bundle's month for each of its tools). */
async function paidPurchasesOf(userId: number, product: ToolCode): Promise<PaidPurchase[]> {
  const db = await database();
  const rows = await db.execute(sql`SELECT p.paid_at, pr.unit FROM product_tool_purchases p LEFT JOIN store_prices pr ON pr.sku = p.sku
    WHERE p.user_id = ${userId} AND p.product_code = ${product} AND p.status = 'paid'`);
  return (rows as unknown as { rows: { paid_at: string | Date; unit: string | null }[] }).rows.map(row => ({ paidAt: new Date(row.paid_at), monthly: row.unit === "month" }));
}

/** Whether a payment opens the tool now, until when, and whether a paid month has run out (so the screens say «the period ended, renew»). */
async function paidAccess(userId: number, product: ToolCode, now: number) {
  const period = paidAccessUntil(await paidPurchasesOf(userId, product));
  if (!period) return { open: false, until: null, ended: false };
  if (period.until === null) return { open: true, until: null, ended: false };
  const open = now < period.until.getTime();
  return { open, until: period.until.toISOString(), ended: !open };
}

/**
 * Ties the signed-in account to the person behind a phone number. The same number from another account joins the same identity (so it gets no trial of its
 * own); an account already tied to one identity cannot move to another. A new identity waits for a platform administrator's review.
 */
export async function registerTrialIdentity(userId: number, phone: string): Promise<{ identity: IdentityState }> {
  const normalised = normalisePhone(phone);
  if (!normalised) throw refuse("BAD_REQUEST", "PROJECT_OS_TRIAL_PHONE_INVALID");
  const hash = identityHash(normalised);
  const db = await database();
  const existing = await identityOf(userId);
  const [byHash] = await db.select({ id: productTrialIdentities.id, status: productTrialIdentities.status }).from(productTrialIdentities).where(eq(productTrialIdentities.identityHash, hash)).limit(1);
  if (existing) {
    if (byHash?.id !== existing.id) throw refuse("CONFLICT", "PROJECT_OS_TRIAL_IDENTITY_ALREADY_SET");
    return { identity: existing.status as IdentityState };
  }
  let identity = byHash;
  if (!identity) {
    const id = randomUUID();
    try {
      await db.insert(productTrialIdentities).values({ id, identityHash: hash });
      identity = { id, status: "pending_review" };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      [identity] = await db.select({ id: productTrialIdentities.id, status: productTrialIdentities.status }).from(productTrialIdentities).where(eq(productTrialIdentities.identityHash, hash)).limit(1);
    }
  }
  if (!identity) throw new Error("trial identity could not be read back");
  await db.insert(productTrialAccounts).values({ userId, identityId: identity.id }).onConflictDoNothing();
  return { identity: identity.status as IdentityState };
}

/** A platform administrator's review of one identity (the manual check that stands in for a phone check). */
export async function reviewTrialIdentity(actorUserId: number, input: { identityId: string; approve: boolean }): Promise<{ identity: IdentityState }> {
  const db = await database();
  const [actor] = await db.select({ role: users.role }).from(users).where(eq(users.id, actorUserId)).limit(1);
  if (actor?.role !== "admin") throw refuse("FORBIDDEN", "PROJECT_OS_LICENSING_ADMIN_REQUIRED");
  const status = input.approve ? "approved" : "rejected";
  const updated = await db.update(productTrialIdentities).set({ status, reviewedByUserId: actorUserId, reviewedAt: sql`now()` })
    .where(eq(productTrialIdentities.id, input.identityId)).returning({ id: productTrialIdentities.id });
  if (updated.length !== 1) throw refuse("BAD_REQUEST", "PROJECT_OS_TRIAL_IDENTITY_NOT_FOUND");
  return { identity: status };
}

/**
 * Identities waiting for review, newest first (platform administrators only). The phone number never leaves the server (only its hash is kept); the
 * accounts' e-mail addresses do, because the reviewer is the platform owner and needs to know who is asking (D126 journey, 2026-12-22: before this, no
 * screen listed them, so every visitor waited at «under review» for ever).
 */
export async function listPendingTrialIdentities(actorUserId: number): Promise<{ identityId: string; createdAt: string; accounts: number; emails: string[] }[]> {
  const db = await database();
  const [actor] = await db.select({ role: users.role }).from(users).where(eq(users.id, actorUserId)).limit(1);
  if (actor?.role !== "admin") throw refuse("FORBIDDEN", "PROJECT_OS_LICENSING_ADMIN_REQUIRED");
  const rows = await db.select({ id: productTrialIdentities.id, createdAt: productTrialIdentities.createdAt, accounts: sql<number>`(SELECT count(*)::int FROM product_trial_accounts a WHERE a.identity_id = ${productTrialIdentities.id})`,
    emails: sql<string[] | null>`(SELECT array_agg(u.email ORDER BY a.created_at) FROM product_trial_accounts a JOIN users u ON u.id = a.user_id WHERE a.identity_id = product_trial_identities.id AND u.email IS NOT NULL)` })
    .from(productTrialIdentities).where(eq(productTrialIdentities.status, "pending_review")).orderBy(sql`${productTrialIdentities.createdAt} DESC`).limit(200);
  return rows.map(row => ({ identityId: row.id, createdAt: row.createdAt.toISOString(), accounts: Number(row.accounts), emails: row.emails ?? [] }));
}

/**
 * The last trials, newest first (platform administrators only): who tried which tool, when the 30 minutes started and ended, and whether that account has
 * bought the tool since. It is the owner's list of people to follow up; it carries no file, result or phone number (none is kept).
 */
export async function listRecentTrials(actorUserId: number): Promise<{ product: ToolCode; email: string | null; startedAt: string; endsAt: string; paid: boolean }[]> {
  const db = await database();
  const [actor] = await db.select({ role: users.role }).from(users).where(eq(users.id, actorUserId)).limit(1);
  if (actor?.role !== "admin") throw refuse("FORBIDDEN", "PROJECT_OS_LICENSING_ADMIN_REQUIRED");
  const rows = await db.select({ product: productTrials.productCode, email: users.email, startedAt: productTrials.firstResultAt, endsAt: productTrials.expiresAt,
    paid: sql<boolean>`EXISTS (SELECT 1 FROM product_tool_purchases p WHERE p.user_id = product_trials.started_by_user_id AND p.product_code = product_trials.product_code AND p.status = 'paid')` })
    .from(productTrials).innerJoin(users, eq(users.id, productTrials.startedByUserId)).orderBy(sql`${productTrials.firstResultAt} DESC`).limit(100);
  const now = serverClock().getTime();
  return rows.map(row => ({ product: row.product as ToolCode, email: row.email ?? null, startedAt: row.startedAt.toISOString(), endsAt: trialEnd(row.product as ToolCode, row.startedAt, row.endsAt, now).toISOString(), paid: Boolean(row.paid) }));
}

/** What the signed-in person may do with one tool right now, by the server's clock. */
// `periods` is when each tool was closed (the catalogue's OWN_FILE_CLOSED_PERIODS); a test passes {} to read the same trial as if its tool had never closed
export async function getToolAccess(userId: number, product: ToolCode, clock: Clock = serverClock, periods: Readonly<Record<string, readonly ClosedPeriod[]>> = OWN_FILE_CLOSED_PERIODS): Promise<ToolAccess> {
  const now = clock().getTime();
  const paid = await paidAccess(userId, product, now);
  const base = { product, trialEndsAt: null, remainingMs: 0, trialLengthMs: trialLengthMs(product), resultsLeft: 0, paidUntil: paid.until, subscriptionEnded: paid.ended, freeUntil: null as string | null, freeEnded: false, experimental: false, reviewRequired: trialNeedsReview(product) };
  if (paid.open) {
    const identity = await identityOf(userId);
    return { ...base, identity: (identity?.status as IdentityState) ?? "none", state: "paid", allowed: ALL_ALLOWED };
  }
  const identity = await identityOf(userId);
  const free = await freeAccessOf(userId, product, now, periods);
  if (free.open) return { ...base, freeUntil: free.until!.toISOString(), experimental: await ownerPreviewOpen(userId, product, clock), identity: (identity?.status as IdentityState) ?? "none", state: "paid", allowed: ALL_ALLOWED };
  base.freeEnded = free.ended;
  if (!identity) return { ...base, identity: "none", state: "identity_required", allowed: NONE_ALLOWED };
  if (identity.status === "pending_review" && trialNeedsReview(product)) return { ...base, identity: "pending_review", state: "identity_pending", allowed: NONE_ALLOWED };
  if (identity.status === "rejected") return { ...base, identity: "rejected", state: "identity_rejected", allowed: NONE_ALLOWED };
  const label = identity.status as IdentityState;
  const db = await database();
  const [stored] = await db.select({ startedBy: productTrials.startedByUserId, firstResultAt: productTrials.firstResultAt, expiresAt: productTrials.expiresAt, resultsUsed: productTrials.resultsUsed }).from(productTrials)
    .where(and(eq(productTrials.identityId, identity.id), eq(productTrials.productCode, product))).limit(1);
  // the days of a try-out stand still while its tool is closed to buyers' own files (shared/ownFilePause.ts); the stored end never changes
  const trial = stored ? { ...stored, expiresAt: trialEnd(product, stored.firstResultAt, stored.expiresAt, now, periods) } : undefined;
  if (!trial) return { ...base, identity: label, state: "trial_available", resultsLeft: TRIAL_RESULT_LIMIT, allowed: PREVIEW_ONLY };
  if (trial.startedBy !== userId) return { ...base, identity: label, state: "trial_used_by_other_account", trialEndsAt: trial.expiresAt.toISOString(), allowed: NONE_ALLOWED };
  const remainingMs = Math.max(0, trial.expiresAt.getTime() - now);
  if (remainingMs === 0) return { ...base, identity: label, state: "trial_expired", trialEndsAt: trial.expiresAt.toISOString(), allowed: NONE_ALLOWED };
  const resultsLeft = Math.max(0, TRIAL_RESULT_LIMIT - trial.resultsUsed);
  if (resultsLeft === 0) return { ...base, identity: label, state: "trial_limit_reached", trialEndsAt: trial.expiresAt.toISOString(), remainingMs, allowed: NONE_ALLOWED };
  return { ...base, identity: label, state: "trial_active", trialEndsAt: trial.expiresAt.toISOString(), remainingMs, resultsLeft, allowed: PREVIEW_ONLY };
}

const REFUSAL: Partial<Record<ToolAccess["state"], string>> = {
  trial_expired: "PROJECT_OS_TRIAL_EXPIRED",
  trial_limit_reached: "PROJECT_OS_TRIAL_RESULT_LIMIT",
  trial_used_by_other_account: "PROJECT_OS_TRIAL_ALREADY_USED",
  identity_required: "PROJECT_OS_TRIAL_IDENTITY_REQUIRED",
  identity_pending: "PROJECT_OS_TRIAL_IDENTITY_PENDING",
  identity_rejected: "PROJECT_OS_TRIAL_IDENTITY_REJECTED",
};

/**
 * The one gate every tool calls before it hands anything back. Throws a coded FORBIDDEN when the operation is not allowed now:
 * PROJECT_OS_TRIAL_PREVIEW_ONLY (export/download/share/raw/bulk/storage during a trial), PROJECT_OS_TRIAL_EXPIRED, PROJECT_OS_TRIAL_ALREADY_USED, or an
 * identity refusal. Returns the access it decided on.
 */
export async function assertToolOperation(userId: number, product: ToolCode, operation: ToolOperation, clock: Clock = serverClock): Promise<ToolAccess> {
  const access = await getToolAccess(userId, product, clock);
  if (access.allowed[operation]) return access;
  if (access.state === "trial_available" || access.state === "trial_active") throw refuse("FORBIDDEN", "PROJECT_OS_TRIAL_PREVIEW_ONLY");
  throw refuse("FORBIDDEN", REFUSAL[access.state] ?? "PROJECT_OS_PRODUCT_NOT_PURCHASED");
}

/**
 * Hands a tool's preview back through the trial: checks preview access, runs the tool on the customer's own input, and — when the tool reports a successful
 * result and no trial has started for this person and tool — starts the trial (30 minutes, a week for Zero Data Entry) at that moment, by the server's clock. A failed result (success: false)
 * starts nothing. The tool returns only what the preview shows; it must not put raw rows, files or links in it.
 */
export async function previewThroughTrial<T>(userId: number, product: ToolCode, produce: () => Promise<{ success: boolean; preview: T }>, clock: Clock = serverClock): Promise<{ preview: T; access: ToolAccess }> {
  const before = await assertToolOperation(userId, product, "preview", clock);
  const result = await produce();
  if (!result.success || before.state === "paid") return { preview: result.preview, access: before };
  if (before.state === "trial_active") {
    // Each further successful result counts toward the ceiling; the conditional UPDATE keeps two requests at once from passing it.
    const db = await database();
    const identity = await identityOf(userId);
    const counted = identity ? await db.update(productTrials).set({ resultsUsed: sql`${productTrials.resultsUsed} + 1` })
      .where(and(eq(productTrials.identityId, identity.id), eq(productTrials.productCode, product), eq(productTrials.startedByUserId, userId), sql`${productTrials.resultsUsed} < ${TRIAL_RESULT_LIMIT}`))
      .returning({ id: productTrials.id }) : [];
    if (counted.length === 0) throw refuse("FORBIDDEN", "PROJECT_OS_TRIAL_RESULT_LIMIT");
    return { preview: result.preview, access: await getToolAccess(userId, product, clock) };
  }
  if (before.state !== "trial_available") return { preview: result.preview, access: before };
  const identity = await identityOf(userId);
  if (!identity) throw refuse("FORBIDDEN", "PROJECT_OS_TRIAL_IDENTITY_REQUIRED");
  const start = clock();
  const db = await database();
  try {
    await db.insert(productTrials).values({ id: randomUUID(), identityId: identity.id, productCode: product, startedByUserId: userId, firstResultAt: start, expiresAt: new Date(start.getTime() + trialLengthMs(product)), resultsUsed: 1 });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error; // another account of this person started it a moment earlier: getToolAccess below decides
  }
  const after = await getToolAccess(userId, product, clock);
  if (!after.allowed.preview) throw refuse("FORBIDDEN", REFUSAL[after.state] ?? "PROJECT_OS_TRIAL_ALREADY_USED");
  return { preview: result.preview, access: after };
}

/** True where a test payment may stand in for a real one: never in production (Vercel's production environment or NODE_ENV=production). */
export function testPaymentAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.VERCEL_ENV !== "production" && env.NODE_ENV !== "production";
}

/**
 * Records a tool bought with the TEST provider, so the paid permissions can be proven on a test environment. Refused in production. It is not a payment
 * integration and collects nothing; no amount is written because no price is approved.
 */
export async function recordTestPurchase(userId: number, product: ToolCode, env: NodeJS.ProcessEnv = process.env): Promise<{ purchaseRef: string; access: ToolAccess }> {
  if (!testPaymentAllowed(env)) throw refuse("FORBIDDEN", "PROJECT_OS_TEST_PAYMENT_DISABLED");
  const db = await database();
  const purchaseRef = `MOCK-${randomUUID()}`;
  await db.insert(productToolPurchases).values({ id: randomUUID(), userId, productCode: product, provider: "mock", providerRef: purchaseRef, status: "paid" });
  return { purchaseRef, access: await getToolAccess(userId, product) };
}

/**
 * The first use of a paid tool (owner, 2026-12-23: a refund within 7 days only if nothing was used, none after the first use). Called after a paid
 * operation on the buyer's own work succeeds; it stamps every paid purchase of that tool that has no first use yet, once (first_used_at stays as first
 * written). It never refuses or slows the buyer's work: a failure is logged and the work goes on. A purchase with no stamp counts as unused, in the
 * buyer's favour. Returns how many purchases it stamped (0 when there is no paid purchase, or all were stamped before).
 */
export async function recordFirstPaidUse(userId: number, product: ToolCode, clock: Clock = serverClock): Promise<number> {
  try {
    const now = clock();
    const db = await database();
    const stamped = await db.update(productToolPurchases).set({ firstUsedAt: now, updatedAt: now })
      .where(and(eq(productToolPurchases.userId, userId), eq(productToolPurchases.productCode, product), eq(productToolPurchases.status, "paid"), isNull(productToolPurchases.firstUsedAt), lte(productToolPurchases.paidAt, now)))
      .returning({ id: productToolPurchases.id });
    return stamped.length;
  } catch (error) {
    logError("store.first_use.not_recorded", error, { product });
    return 0;
  }
}
