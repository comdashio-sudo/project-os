// Owner, 2026-12-24 («اريد اتاحة التجريب المجاني او الاشتراك المجاني لمدة ... حسب ما اراه انا ... ب كود»): free access to one store tool, for as long as the
// owner decides, opened by a code he issues himself on /store-admin/codes and the customer enters on /redeem (drizzle/0088_store_access_codes.sql).
//
// The rules, all decided on the server:
//   · only a platform administrator (users.role = 'admin', read from the database on every call) makes, lists, copies, stops or starts a code, or ends a
//     person's free access early; every such change is written to the append-only store_admin_log;
//   · a code is random (12 characters of a 31-letter alphabet, about 59 bits) and is never stored readable: its SHA-256 finds it, and the same code sealed
//     with the server's key lets the owner copy it again; a person's tries are limited per ten minutes on top of that;
//   · one person uses one code once (by account, and by phone identity when there is one), the number of people is exact under simultaneous use (the code's
//     row is locked, then counted), and a second free period of a tool cannot start while one is running, so periods are never added up;
//   · a stopped, ended or full code opens nothing. Stopping a code does not take back access already given; the owner ends that person by person;
//   · a tool closed to buyers' own files (OWN_FILE_CLOSED) is not opened by a code either: the answer says the tool is not open yet, and the code stays unused;
//   · access ends by the server's clock. Nothing renews it, no card or price is involved, and no purchase row is written (sales stay money only).
// server/productTrials.ts getToolAccess is still the one place every tool asks; it reads freeAccessOf() below.
import { createHash, randomInt, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { getDb, isUniqueViolation } from "./_core/database";
import { createRateLimiter } from "./_core/auth/rateLimiter";
import { openSecret, sealSecret } from "./integrations/secretBox";
import { DASHIO_TOOLS, OWN_FILE_CLOSED_PERIODS, ownFileOpen, PAGE_PRODUCTS, STORE_REMOVED } from "@shared/storeCatalog";
import { effectiveEnd, type ClosedPeriod } from "@shared/ownFilePause";

export const ACCESS_LENGTH_UNITS = ["day", "month"] as const;
export type AccessLengthUnit = (typeof ACCESS_LENGTH_UNITS)[number];
/** The longest free access: 24 months, or 366 days (drizzle/0088's CHECK holds the same rule). */
export const ACCESS_LENGTH_MAX: Record<AccessLengthUnit, number> = { day: 366, month: 24 };
export const ACCESS_PEOPLE_MAX = 1000;
/** The last day a code may be used is at most a year away. */
const USABLE_MAX_MS = 366 * 24 * 60 * 60 * 1000;

const refuse = (code: "BAD_REQUEST" | "FORBIDDEN" | "CONFLICT" | "NOT_FOUND" | "TOO_MANY_REQUESTS", message: string) => new TRPCError({ code, message });
type Clock = () => Date;
const serverClock: Clock = () => new Date(Date.now());
type Periods = Readonly<Record<string, readonly ClosedPeriod[]>>;

async function database() {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  return db;
}
type Db = Awaited<ReturnType<typeof database>>;
type Runner = Pick<Db, "execute">;
const rowsOf = <T>(result: unknown): T[] => ((result as { rows?: T[] }).rows ?? (result as T[]));

async function isAdmin(runner: Runner, userId: number) {
  const [row] = rowsOf<{ role: string }>(await runner.execute(sql`SELECT role::text AS role FROM users WHERE id = ${userId}`));
  return row?.role === "admin";
}
async function assertAdmin(runner: Runner, userId: number) {
  if (!(await isAdmin(runner, userId))) throw refuse("FORBIDDEN", "PROJECT_OS_STORE_ADMIN_REQUIRED");
}
/** Who did what to which code. The code itself is never written here. */
async function log(runner: Runner, actor: number, codeId: string, action: "create" | "activate" | "deactivate" | "update", before: unknown, after: unknown) {
  await runner.execute(sql`INSERT INTO store_admin_log (id, actor_user_id, entity, entity_id, action, before, after)
    VALUES (${randomUUID()}, ${actor}, 'access_code', ${codeId}, ${action}, ${before === null ? null : JSON.stringify(before)}::jsonb, ${after === null ? null : JSON.stringify(after)}::jsonb)`);
}

// ---- the code itself
/** No I, L, O, 0 or 1: nothing a person can misread from a message. */
export const ACCESS_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 12;
export const newAccessCode = () => Array.from({ length: CODE_LENGTH }, () => ACCESS_CODE_ALPHABET[randomInt(ACCESS_CODE_ALPHABET.length)]).join("");
/** ABCD-EFGH-JKMN, as the owner copies it. */
export const writtenAccessCode = (code: string) => code.replace(/(.{4})(?=.)/g, "$1-");
/** What a person typed, brought to the stored form: any case, spaces and dashes ignored. Null when it cannot be a code. */
export function normaliseAccessCode(raw: string): string | null {
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code.length === CODE_LENGTH && Array.from(code).every(char => ACCESS_CODE_ALPHABET.includes(char)) ? code : null;
}
export const accessCodeHash = (code: string) => createHash("sha256").update(`store-access-code:${code}`).digest("hex");

// ---- the length
const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000; // Riyadh keeps UTC+3 all year
/** When a period that starts now ends: whole days, or months on Riyadh's calendar (31 January + 1 month = the last day of February, same time of day). */
export function accessEnd(start: Date, count: number, unit: AccessLengthUnit): Date {
  if (unit === "day") return new Date(start.getTime() + count * 24 * 60 * 60 * 1000);
  const local = new Date(start.getTime() + RIYADH_OFFSET_MS);
  const year = local.getUTCFullYear(), month = local.getUTCMonth() + count;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(local.getUTCDate(), lastDay), local.getUTCHours(), local.getUTCMinutes(), local.getUTCSeconds(), local.getUTCMilliseconds()) - RIYADH_OFFSET_MS);
}

// ---- what a person has now (read by getToolAccess)
export type FreeAccess = { open: boolean; until: Date | null; ended: boolean };
/** The closed periods that hold an access still: not the one it was started in, whose days run (it was given for the closed tool). */
const holding = (periods: readonly ClosedPeriod[], start: Date) => periods.filter(period => !(Date.parse(period.from) <= start.getTime() && (!period.to || Date.parse(period.to) > start.getTime())));
/** Free access of one person to one tool: open until when, or ended. Days stand still while the tool is closed to buyers' own files, as a try-out's do. */
export async function freeAccessOf(userId: number, product: string, now: number, periods: Periods = OWN_FILE_CLOSED_PERIODS, runner?: Runner): Promise<FreeAccess> {
  const db = runner ?? (await database());
  const rows = rowsOf<{ starts_at: string | Date; ends_at: string | Date; ended_early_at: string | Date | null }>(await db.execute(sql`SELECT starts_at, ends_at, ended_early_at FROM store_access_grants
    WHERE user_id = ${userId} AND product_code = ${product}`));
  if (!rows.length) return { open: false, until: null, ended: false };
  const ends = rows.map(row => row.ended_early_at ? new Date(row.ended_early_at).getTime() : effectiveEnd(new Date(row.starts_at), new Date(row.ends_at), holding(periods[product] ?? [], new Date(row.starts_at)), now).getTime());
  const last = Math.max(...ends);
  return { open: now < last, until: new Date(last), ended: now >= last };
}

/**
 * Owner, 2026-12-24 22:49 («اجعله يعمل عندما اسحب الكود انا»): his own code opens a tool that is still closed, on his own account only, so he can judge it on his
 * own files. The tool can still be wrong, so every screen and every export of it says «تجريبي، لم يجتز فحص الدقة» (server/experimentalExport.ts). Read on every call:
 * the platform administrator by the database, with an access from a code still running. For anyone else a closed tool stays closed.
 */
export async function ownerPreviewOpen(userId: number, product: string, clock: Clock = serverClock): Promise<boolean> {
  if (ownFileOpen(product)) return false;
  const db = await database();
  return (await isAdmin(db, userId)) && (await freeAccessOf(userId, product, clock().getTime(), OWN_FILE_CLOSED_PERIODS, db)).open;
}

// ---- the owner's side
export type AccessCodeInput = { product: string; lengthCount: number; lengthUnit: AccessLengthUnit; maxPeople: number; usableUntil: string; note: string };

/** Makes one code and returns it. Everything but the tool has a safe default on the screen: one month, one person, usable for 30 days. */
export async function createAccessCode(actorUserId: number, input: AccessCodeInput, clock: Clock = serverClock) {
  const db = await database();
  await assertAdmin(db, actorUserId);
  if (!(input.product in PAGE_PRODUCTS || DASHIO_TOOLS.some(tool => tool.id === input.product)) || STORE_REMOVED.includes(input.product)) throw refuse("BAD_REQUEST", "PROJECT_OS_ACCESS_CODE_PRODUCT");
  if (!Number.isInteger(input.lengthCount) || input.lengthCount < 1 || input.lengthCount > ACCESS_LENGTH_MAX[input.lengthUnit]) throw refuse("BAD_REQUEST", "PROJECT_OS_ACCESS_CODE_LENGTH");
  if (!Number.isInteger(input.maxPeople) || input.maxPeople < 1 || input.maxPeople > ACCESS_PEOPLE_MAX) throw refuse("BAD_REQUEST", "PROJECT_OS_ACCESS_CODE_PEOPLE");
  const now = clock().getTime(), until = new Date(input.usableUntil);
  if (!(until.getTime() > now) || until.getTime() > now + USABLE_MAX_MS) throw refuse("BAD_REQUEST", "PROJECT_OS_ACCESS_CODE_DATE");
  const code = newAccessCode(), id = randomUUID(), note = input.note.trim().slice(0, 80);
  await db.transaction(async tx => {
    await assertAdmin(tx, actorUserId);
    await tx.execute(sql`INSERT INTO store_access_codes (id, code_hash, code_sealed, product_code, length_count, length_unit, max_people, usable_until, note, created_by_user_id)
      VALUES (${id}, ${accessCodeHash(code)}, ${sealSecret(code)}, ${input.product}, ${input.lengthCount}, ${input.lengthUnit}, ${input.maxPeople}, ${until.toISOString()}::timestamptz, ${note}, ${actorUserId})`);
    await log(tx, actorUserId, id, "create", null, { product: input.product, lengthCount: input.lengthCount, lengthUnit: input.lengthUnit, maxPeople: input.maxPeople, usableUntil: until.toISOString() });
  });
  return { id, code: writtenAccessCode(code) };
}

type CodeRow = { id: string; product_code: string; length_count: number; length_unit: AccessLengthUnit; max_people: number; usable_until: string | Date; note: string; active: boolean; created_at: string | Date };
type GrantRow = { id: string; code_id: string; product_code: string; email: string | null; starts_at: string | Date; ends_at: string | Date; ended_early_at: string | Date | null };
export type AccessCodeState = "ready" | "tool_closed" | "stopped" | "expired" | "full";

/** The owner's list: his last 200 codes, each with its state and everyone who used it, and the tools he can choose. Never the codes themselves. */
export async function accessCodesOverview(actorUserId: number, clock: Clock = serverClock) {
  const db = await database();
  // like storeAdminOverview: a person who is not the owner gets a plain answer to show, not an error in the console; every change below refuses them
  if (!(await isAdmin(db, actorUserId))) return { allowed: false as const };
  const now = clock().getTime();
  const codes = rowsOf<CodeRow>(await db.execute(sql`SELECT id, product_code, length_count, length_unit, max_people, usable_until, note, active, created_at FROM store_access_codes ORDER BY created_at DESC, id LIMIT 200`));
  const grants = codes.length ? rowsOf<GrantRow>(await db.execute(sql`SELECT g.id, g.code_id, g.product_code, u.email, g.starts_at, g.ends_at, g.ended_early_at FROM store_access_grants g JOIN users u ON u.id = g.user_id
    WHERE g.code_id IN (${sql.join(codes.map(code => sql`${code.id}`), sql`, `)}) ORDER BY g.starts_at DESC`)) : [];
  const people = (codeId: string) => grants.filter(grant => grant.code_id === codeId).map(grant => {
    const end = grant.ended_early_at ? new Date(grant.ended_early_at) : effectiveEnd(new Date(grant.starts_at), new Date(grant.ends_at), holding(OWN_FILE_CLOSED_PERIODS[grant.product_code] ?? [], new Date(grant.starts_at)), now);
    return { grantId: grant.id, email: grant.email ?? "", startsAt: new Date(grant.starts_at).toISOString(), endsAt: end.toISOString(), open: now < end.getTime(), endedEarly: grant.ended_early_at !== null };
  });
  const stateOf = (code: CodeRow, used: number): AccessCodeState => !code.active ? "stopped" : used >= Number(code.max_people) ? "full" : new Date(code.usable_until).getTime() <= now ? "expired" : ownFileOpen(code.product_code) ? "ready" : "tool_closed";
  return {
    allowed: true as const,
    tools: [...DASHIO_TOOLS.filter(tool => !STORE_REMOVED.includes(tool.id)), ...Object.entries(PAGE_PRODUCTS).map(([id, page]) => ({ id, name: page.name }))].map(tool => ({ id: tool.id, name: tool.name, open: ownFileOpen(tool.id) })),
    codes: codes.map(code => { const used = people(code.id); return { id: code.id, product: code.product_code, lengthCount: Number(code.length_count), lengthUnit: code.length_unit, maxPeople: Number(code.max_people), usableUntil: new Date(code.usable_until).toISOString(),
      note: code.note, active: code.active, createdAt: new Date(code.created_at).toISOString(), state: stateOf(code, used.length), people: used }; }),
  };
}

/** The code again, for the owner to copy. */
export async function revealAccessCode(actorUserId: number, id: string) {
  const db = await database();
  await assertAdmin(db, actorUserId);
  const [row] = rowsOf<{ code_sealed: string }>(await db.execute(sql`SELECT code_sealed FROM store_access_codes WHERE id = ${id}`));
  if (!row) throw refuse("NOT_FOUND", "PROJECT_OS_ACCESS_CODE_NOT_FOUND");
  let code: string;
  // the server's key was changed since: the code still works for whoever has it, only this copy cannot be read
  try { code = openSecret(row.code_sealed); } catch { throw refuse("CONFLICT", "PROJECT_OS_ACCESS_CODE_UNREADABLE"); }
  return { id, code: writtenAccessCode(code) };
}

/** Stops a code (it opens nothing from this moment) or starts it again. People who already used it keep their period. */
export async function setAccessCodeActive(actorUserId: number, input: { id: string; active: boolean }) {
  const db = await database();
  return db.transaction(async tx => {
    await assertAdmin(tx, actorUserId);
    const [before] = rowsOf<{ active: boolean }>(await tx.execute(sql`SELECT active FROM store_access_codes WHERE id = ${input.id} FOR UPDATE`));
    if (!before) throw refuse("NOT_FOUND", "PROJECT_OS_ACCESS_CODE_NOT_FOUND");
    if (before.active !== input.active) {
      await tx.execute(sql`UPDATE store_access_codes SET active = ${input.active} WHERE id = ${input.id}`);
      await log(tx, actorUserId, input.id, input.active ? "activate" : "deactivate", { active: before.active }, { active: input.active });
    }
    return { id: input.id, active: input.active };
  });
}

/** Ends one person's free access now. Nothing they made is deleted. */
export async function endFreeAccess(actorUserId: number, grantId: string, clock: Clock = serverClock) {
  const db = await database();
  return db.transaction(async tx => {
    await assertAdmin(tx, actorUserId);
    const [row] = rowsOf<{ code_id: string; ended_early_at: string | Date | null }>(await tx.execute(sql`SELECT code_id, ended_early_at FROM store_access_grants WHERE id = ${grantId} FOR UPDATE`));
    if (!row) throw refuse("NOT_FOUND", "PROJECT_OS_ACCESS_CODE_NOT_FOUND");
    if (row.ended_early_at === null) {
      await tx.execute(sql`UPDATE store_access_grants SET ended_early_at = ${clock().toISOString()}::timestamptz WHERE id = ${grantId}`);
      await log(tx, actorUserId, row.code_id, "update", null, { endedGrant: grantId });
    }
    return { grantId, ended: true };
  });
}

// ---- the customer's side
const limits = () => createRateLimiter({ windowMs: 10 * 60_000, max: 10 });
let limiter = limits();
export function resetAccessCodeLimitsForTests() { limiter = limits(); }

/**
 * Uses a code for the signed-in person. In one transaction: the person and tool are locked (so two codes at once cannot both start), then the code's row, then
 * the people who used it are counted, and only then is the access written. `alreadyOpen` is the caller's answer to «does a purchase already open this tool?».
 */
export async function redeemAccessCode(userId: number, raw: string, alreadyOpen: (product: string) => Promise<boolean>, clock: Clock = serverClock) {
  if (!limiter.hit(String(userId))) throw refuse("TOO_MANY_REQUESTS", "PROJECT_OS_ACCESS_CODE_TOO_MANY");
  const code = normaliseAccessCode(raw);
  if (!code) throw refuse("NOT_FOUND", "PROJECT_OS_ACCESS_CODE_WRONG");
  const db = await database();
  const [found] = rowsOf<{ id: string; product_code: string }>(await db.execute(sql`SELECT id, product_code FROM store_access_codes WHERE code_hash = ${accessCodeHash(code)}`));
  if (!found) throw refuse("NOT_FOUND", "PROJECT_OS_ACCESS_CODE_WRONG");
  const product = found.product_code;
  const bought = await alreadyOpen(product);
  try {
    return await db.transaction(async tx => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`store-access:${userId}:${product}`}, 0))`);
      const [row] = rowsOf<CodeRow>(await tx.execute(sql`SELECT id, product_code, length_count, length_unit, max_people, usable_until, note, active, created_at FROM store_access_codes WHERE id = ${found.id} FOR UPDATE`));
      const now = clock();
      const [identity] = rowsOf<{ identity_id: string }>(await tx.execute(sql`SELECT identity_id FROM product_trial_accounts WHERE user_id = ${userId}`));
      const identityId = identity?.identity_id ?? null;
      const used = rowsOf<{ user_id: number; identity_id: string | null }>(await tx.execute(sql`SELECT user_id, identity_id FROM store_access_grants WHERE code_id = ${found.id}`));
      if (used.some(one => Number(one.user_id) === userId || (identityId !== null && one.identity_id === identityId))) throw refuse("CONFLICT", "PROJECT_OS_ACCESS_CODE_USED_BY_YOU");
      if (!row.active) throw refuse("FORBIDDEN", "PROJECT_OS_ACCESS_CODE_STOPPED");
      if (new Date(row.usable_until).getTime() <= now.getTime()) throw refuse("FORBIDDEN", "PROJECT_OS_ACCESS_CODE_EXPIRED");
      if (used.length >= Number(row.max_people)) throw refuse("CONFLICT", "PROJECT_OS_ACCESS_CODE_FULL");
      // a good code for a tool still closed is not a mistake of the person: nothing is written, and the screen says so and offers to tell them when it opens
      // the owner himself is the one exception (ownerPreviewOpen above)
      const closed = !ownFileOpen(product);
      if (closed && !(await isAdmin(tx, userId))) return { opened: false as const, product, endsAt: null, experimental: false };
      if (bought || (await freeAccessOf(userId, product, now.getTime(), OWN_FILE_CLOSED_PERIODS, tx)).open) throw refuse("CONFLICT", "PROJECT_OS_ACCESS_ALREADY_OPEN");
      const endsAt = accessEnd(now, Number(row.length_count), row.length_unit);
      await tx.execute(sql`INSERT INTO store_access_grants (id, code_id, product_code, user_id, identity_id, starts_at, ends_at)
        VALUES (${randomUUID()}, ${found.id}, ${product}, ${userId}, ${identityId}, ${now.toISOString()}::timestamptz, ${endsAt.toISOString()}::timestamptz)`);
      return { opened: true as const, product, endsAt: endsAt.toISOString(), experimental: closed };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw refuse("CONFLICT", "PROJECT_OS_ACCESS_CODE_USED_BY_YOU");
    throw error;
  }
}
