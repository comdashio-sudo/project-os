// Q-82 batch 3 (the owner, 02-12): the QC receipts in the entries table — one row per change of a villa×activity receipt (received / not received, the date),
// like Excel: «delete» the ticked rows after a preview that counts them, «edit» the received mark or its date on the cell. Both are new saves on the server,
// never an erasure: the receipt takes its earlier state (or the new one), a new event is written beside the old ones (pmc_qc_receipt_events is the history),
// with one audit row in the same transaction. Only a receipt's latest change may be deleted or edited, so a reverse cannot be reversed twice by mistake and
// a change made after it is never overwritten.
// Who: whoever holds project.manage on the project, any change; anyone else, their own changes of the last 24 hours, with project.qc.receive.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, gte, inArray, lt, ne } from "drizzle-orm";
import { auditLogs, pmcActivityDefinitions, pmcQcReceiptEvents, pmcQcReceipts, pmcUnits, users } from "../drizzle/schema";
import { authorize, mine, type Scope } from "./pmcService";
import { ENTRIES_MAX_CHOSEN, ENTRIES_MAX_ROWS, OWN_ENTRY_WINDOW_HOURS } from "./pmcEntries";
import { villaKey } from "./wo22Shared";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const riyadhStart = (day: string) => new Date(`${day}T00:00:00+03:00`);
const siteToday = () => new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
const refuse = (code: "BAD_REQUEST" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT", message: string, cause?: unknown) => new TRPCError({ code, message, cause });

type Db = Awaited<ReturnType<typeof authorize>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function managesProject(input: Scope) {
  try { await authorize(input, "project.manage"); return true; } catch { return false; }
}
async function holdsQc(input: Scope) {
  try { await authorize(input, "project.qc.receive"); return true; } catch { return false; }
}
const yours = (input: Scope, event: { byUserId: number | null; at: Date }, now: number) =>
  event.byUserId === input.userId && now - event.at.getTime() <= OWN_ENTRY_WINDOW_HOURS * 3_600_000;

/** The QC changes, newest first, with what the caller may do on each. */
export async function listQcEntries(input: Scope & { from?: string; to?: string; villa?: string; activityCode?: string }) {
  for (const day of [input.from, input.to]) if (day !== undefined && !DAY.test(day)) throw refuse("BAD_REQUEST", "PROJECT_OS_ENTRIES_DATE_INVALID");
  const db = await authorize(input, "project.pmc.read");
  const manager = await managesProject(input);
  const qc = manager || await holdsQc(input);
  const rows = await db.select({
    id: pmcQcReceiptEvents.id, receiptId: pmcQcReceiptEvents.receiptId, at: pmcQcReceiptEvents.changedAt, from: pmcQcReceiptEvents.fromReceived, to: pmcQcReceiptEvents.toReceived, on: pmcQcReceiptEvents.receivedOn,
    byUserId: pmcQcReceiptEvents.changedByUserId, byName: users.name, unitNumber: pmcUnits.unitNumber, villaLabel: pmcUnits.villaLabel, activityCode: pmcActivityDefinitions.code, activityName: pmcActivityDefinitions.name,
  })
    .from(pmcQcReceiptEvents)
    .innerJoin(pmcQcReceipts, and(eq(pmcQcReceipts.id, pmcQcReceiptEvents.receiptId), mine(pmcQcReceipts, input)))
    .innerJoin(pmcUnits, and(eq(pmcUnits.id, pmcQcReceipts.unitId), mine(pmcUnits, input)))
    .innerJoin(pmcActivityDefinitions, and(eq(pmcActivityDefinitions.id, pmcQcReceipts.activityDefinitionId), mine(pmcActivityDefinitions, input)))
    .leftJoin(users, eq(users.id, pmcQcReceiptEvents.changedByUserId))
    .where(and(mine(pmcQcReceiptEvents, input), input.from ? gte(pmcQcReceiptEvents.changedAt, riyadhStart(input.from)) : undefined, input.to ? lt(pmcQcReceiptEvents.changedAt, new Date(riyadhStart(input.to).getTime() + 86_400_000)) : undefined,
      input.activityCode ? eq(pmcActivityDefinitions.code, input.activityCode) : undefined))
    .orderBy(desc(pmcQcReceiptEvents.changedAt), desc(pmcQcReceiptEvents.id)).limit(ENTRIES_MAX_ROWS + 1);
  const listed = rows.slice(0, ENTRIES_MAX_ROWS).filter(row => !input.villa || villaKey(row.villaLabel ?? row.unitNumber) === villaKey(input.villa));
  // the latest change of each listed receipt, from all its events (not only those in the dates asked); a tie at the same instant has no latest
  const receiptIds = Array.from(new Set(listed.map(row => row.receiptId)));
  const best = new Map<string, { id: string | null; at: number }>();
  for (let start = 0; start < receiptIds.length; start += 5_000) {
    const events = await db.select({ id: pmcQcReceiptEvents.id, receiptId: pmcQcReceiptEvents.receiptId, at: pmcQcReceiptEvents.changedAt }).from(pmcQcReceiptEvents)
      .where(and(mine(pmcQcReceiptEvents, input), inArray(pmcQcReceiptEvents.receiptId, receiptIds.slice(start, start + 5_000))));
    for (const event of events) {
      const at = event.at.getTime(); const seen = best.get(event.receiptId);
      if (!seen || at > seen.at) best.set(event.receiptId, { id: event.id, at });
      else if (at === seen.at) seen.id = null;
    }
  }
  const now = Date.now();
  return {
    entries: listed.map(row => {
      const latest = best.get(row.receiptId)?.id === row.id;
      return { id: row.id, at: row.at.toISOString(), from: row.from, to: row.to, on: row.on, byUserId: row.byUserId, byName: row.byName, villa: villaKey(row.villaLabel ?? row.unitNumber), activityCode: row.activityCode, activityName: row.activityName,
        latest, canChange: latest && (manager || (qc && yours(input, row, now))) };
    }),
    truncated: rows.length > ENTRIES_MAX_ROWS,
    manager,
  };
}
type Chosen = { id: string; receiptId: string; at: Date; from: boolean | null; to: boolean; on: string; byUserId: number | null; unitId: string; received: boolean; receivedOn: string };

/** The chosen changes, checked: found in this project, the caller may change them, and each is its receipt's latest change. The receipts are locked. */
async function checkChosen(tx: Tx, input: Scope, ids: string[], manager: boolean): Promise<Chosen[]> {
  const chosen = await tx.select({ id: pmcQcReceiptEvents.id, receiptId: pmcQcReceiptEvents.receiptId, at: pmcQcReceiptEvents.changedAt, from: pmcQcReceiptEvents.fromReceived, to: pmcQcReceiptEvents.toReceived, on: pmcQcReceiptEvents.receivedOn, byUserId: pmcQcReceiptEvents.changedByUserId })
    .from(pmcQcReceiptEvents).where(and(mine(pmcQcReceiptEvents, input), inArray(pmcQcReceiptEvents.id, ids)));
  if (chosen.length !== ids.length) throw refuse("NOT_FOUND", "PROJECT_OS_ENTRY_NOT_FOUND"); // another company's or project's change is not found here
  const now = Date.now();
  if (!manager && chosen.some(row => !yours(input, row, now))) throw refuse("FORBIDDEN", "PROJECT_OS_ENTRY_NOT_YOURS");
  const receipts = await tx.select({ id: pmcQcReceipts.id, unitId: pmcQcReceipts.unitId, received: pmcQcReceipts.received, receivedOn: pmcQcReceipts.receivedOn }).from(pmcQcReceipts)
    .where(and(mine(pmcQcReceipts, input), inArray(pmcQcReceipts.id, Array.from(new Set(chosen.map(row => row.receiptId)))))).orderBy(pmcQcReceipts.id).for("update");
  const receiptOf = new Map(receipts.map(receipt => [receipt.id, receipt]));
  const villasOf = async (unitIds: string[]) => {
    const units = await tx.select({ unitNumber: pmcUnits.unitNumber, villaLabel: pmcUnits.villaLabel }).from(pmcUnits).where(and(mine(pmcUnits, input), inArray(pmcUnits.id, Array.from(new Set(unitIds)))));
    return units.map(unit => villaKey(unit.villaLabel ?? unit.unitNumber)).sort();
  };
  // one change per receipt, and it must be the receipt's latest (a change at the same instant counts as later: their order is unknown)
  const blocked: string[] = [];
  const seen = new Set<string>();
  for (const row of chosen) {
    const receipt = receiptOf.get(row.receiptId)!;
    const [later] = await tx.select({ id: pmcQcReceiptEvents.id }).from(pmcQcReceiptEvents)
      .where(and(mine(pmcQcReceiptEvents, input), eq(pmcQcReceiptEvents.receiptId, row.receiptId), gte(pmcQcReceiptEvents.changedAt, row.at), ne(pmcQcReceiptEvents.id, row.id))).limit(1);
    if (later || seen.has(row.receiptId)) blocked.push(receipt.unitId);
    seen.add(row.receiptId);
  }
  if (blocked.length) throw refuse("CONFLICT", "PROJECT_OS_ENTRY_NOT_LATEST", { villas: await villasOf(blocked) });
  return chosen.map(row => { const receipt = receiptOf.get(row.receiptId)!; return { ...row, unitId: receipt.unitId, received: receipt.received, receivedOn: receipt.receivedOn }; });
}

/** «Delete» the chosen QC changes: each receipt goes back to what it was before (a receipt the change created goes to «not received»). dryRun writes nothing. */
export async function reverseQcEntries(input: Scope & { ids: string[]; dryRun?: boolean }) {
  const ids = Array.from(new Set(input.ids));
  if (!ids.length || ids.length > ENTRIES_MAX_CHOSEN) throw refuse("BAD_REQUEST", "PROJECT_OS_ENTRIES_CHOSEN_INVALID");
  const db = await authorize(input, "project.pmc.read");
  const manager = await managesProject(input);
  if (!manager) await authorize(input, "project.qc.receive");
  return db.transaction(async tx => {
    const chosen = await checkChosen(tx, input, ids, manager);
    const villas = new Set(chosen.map(row => row.unitId)).size;
    if (input.dryRun) return { entries: chosen.length, villas, written: false as const };
    const now = new Date();
    const written = [];
    for (const row of chosen) {
      const [previous] = await tx.select({ on: pmcQcReceiptEvents.receivedOn }).from(pmcQcReceiptEvents)
        .where(and(mine(pmcQcReceiptEvents, input), eq(pmcQcReceiptEvents.receiptId, row.receiptId), lt(pmcQcReceiptEvents.changedAt, row.at))).orderBy(desc(pmcQcReceiptEvents.changedAt)).limit(1);
      const received = row.from ?? false;
      const receivedOn = previous?.on ?? row.on;
      await tx.update(pmcQcReceipts).set({ received, receivedOn, updatedByUserId: input.userId, updatedAt: now }).where(and(mine(pmcQcReceipts, input), eq(pmcQcReceipts.id, row.receiptId)));
      await tx.insert(pmcQcReceiptEvents).values({ id: randomUUID(), tenantId: input.tenantId, projectId: input.projectId, receiptId: row.receiptId, fromReceived: row.received, toReceived: received, receivedOn, changedByUserId: input.userId, changedAt: now, batchId: null });
      written.push({ id: row.id, from: row.to, to: received, on: receivedOn, byUserId: row.byUserId, at: row.at.toISOString() });
    }
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "pmc.qc_entries_reversed", entityType: "project", entityId: input.projectId,
      metadata: JSON.stringify({ entries: written, villas, asManager: manager }) });
    return { entries: chosen.length, villas, written: true as const };
  });
}

/** «Edit» a QC change: its receipt takes another mark or date, by a new event. Only the receipt's latest change may be edited. */
export async function editQcEntry(input: Scope & { id: string; received: boolean; date: string }) {
  if (!DAY.test(input.date) || Number.isNaN(Date.parse(`${input.date}T12:00:00Z`)) || input.date > siteToday()) throw refuse("BAD_REQUEST", "PROJECT_OS_ENTRIES_DATE_INVALID");
  const db = await authorize(input, "project.pmc.read");
  const manager = await managesProject(input);
  if (!manager) await authorize(input, "project.qc.receive");
  return db.transaction(async tx => {
    const [row] = await checkChosen(tx, input, [input.id], manager);
    if (row.received === input.received && row.receivedOn === input.date) throw refuse("BAD_REQUEST", "PROJECT_OS_ENTRY_SAME_STATUS");
    const now = new Date();
    const [updated] = await tx.update(pmcQcReceipts).set({ received: input.received, receivedOn: input.date, updatedByUserId: input.userId, updatedAt: now }).where(and(mine(pmcQcReceipts, input), eq(pmcQcReceipts.id, row.receiptId))).returning({ id: pmcQcReceipts.id });
    if (!updated) throw refuse("NOT_FOUND", "PROJECT_OS_ENTRY_NOT_FOUND"); // the receipt was read and locked above; a zero count is never taken for a save
    await tx.insert(pmcQcReceiptEvents).values({ id: randomUUID(), tenantId: input.tenantId, projectId: input.projectId, receiptId: row.receiptId, fromReceived: row.received, toReceived: input.received, receivedOn: input.date, changedByUserId: input.userId, changedAt: now, batchId: null });
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "pmc.qc_entry_edited", entityType: "project", entityId: input.projectId,
      metadata: JSON.stringify({ entryId: row.id, from: { received: row.received, on: row.receivedOn }, to: { received: input.received, on: input.date }, byUserId: row.byUserId, at: row.at.toISOString(), asManager: manager }) });
    return { id: row.id, received: input.received, date: input.date };
  });
}

