// Q-82 (the owner, 02-12): «delete and edit what I entered in the trials, like an Excel sheet». One row per change a person made to a villa activity (the
// history row), whatever wrote it (the progress update, a single cell, a daily report's approval, an import, an undo), with filters by date, villa, person,
// activity and source. Two writes, both reverse saves — nothing is ever deleted (the history and the audit log are append-only):
//  - «delete» (reverseEntries): each chosen entry's cell goes back to the status it had before that entry, by a new save noted «reverse <entry>»;
//  - «edit» (editEntry): the entry's cell takes another status, by a new save noted «edit <entry>».
// Who: whoever holds project.manage on the project, any entry of the project; anyone else, their own entries of the last 24 hours, with project.pmc.update.
// Refused whole, with nothing written and the villas named: an entry that is not the cell's latest change (undo the later ones first, or choose them too —
// the chosen entries are reversed newest first), an entry already reversed, a cell a subcontractor's submitted or approved work confirmation claims, a cell
// a QC receipt changed after the entry. A preview (dryRun) counts the entries, cells and villas and names what would refuse, before anything is written.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, gt, gte, inArray, lt, ne } from "drizzle-orm";
import { auditLogs, pmcActivityDefinitions, pmcBlocks, pmcQcReceiptEvents, pmcQcReceipts, pmcUnitActivityHistory, pmcUnitActivityProgress, pmcUnits, subcontractWorkConfirmationLines, subcontractWorkConfirmations, users } from "../drizzle/schema";
import type { PmcUnitActivityStatus } from "./domain/pmc";
import { sourceOf, type LogSource } from "./domain/progressLog";
import { applyCellStatus, authorize, lockProjectCells, mine, PMC_STATUSES, type Scope } from "./pmcService";
import { villaKey } from "./wo22Shared";

export const ENTRIES_MAX_ROWS = 2_000;
export const ENTRIES_MAX_CHOSEN = 500;
export const OWN_ENTRY_WINDOW_HOURS = 24;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const riyadhStart = (day: string) => new Date(`${day}T00:00:00+03:00`);
const refuse = (code: "BAD_REQUEST" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT", message: string, cause?: unknown) => new TRPCError({ code, message, cause });

type Db = Awaited<ReturnType<typeof authorize>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** project.manage, without throwing: the project manager may correct any entry of the project. */
async function managesProject(input: Scope) {
  try { await authorize(input, "project.manage"); return true; } catch { return false; }
}

export type EntriesFilter = { from?: string; to?: string; byUserId?: number; villa?: string; activityCode?: string; source?: LogSource };

/** The entries, newest first, with what the caller may do on each. */
export async function listPmcEntries(input: Scope & EntriesFilter) {
  for (const day of [input.from, input.to]) if (day !== undefined && !DAY.test(day)) throw refuse("BAD_REQUEST", "PROJECT_OS_ENTRIES_DATE_INVALID");
  const db = await authorize(input, "project.pmc.read");
  const scope = { tenantId: input.tenantId, projectId: input.projectId };
  const manager = await managesProject(input);
  const canUpdate = manager || await authorize(input, "project.pmc.update").then(() => true, () => false);
  const rows = await db.select({ id: pmcUnitActivityHistory.id, progressId: pmcUnitActivityHistory.unitActivityProgressId, at: pmcUnitActivityHistory.changedAt, note: pmcUnitActivityHistory.note, from: pmcUnitActivityHistory.fromStatus, to: pmcUnitActivityHistory.toStatus, byUserId: pmcUnitActivityHistory.changedByUserId, byName: users.name, unitNumber: pmcUnits.unitNumber, villaLabel: pmcUnits.villaLabel, blockId: pmcUnits.blockId, activityCode: pmcActivityDefinitions.code, activityName: pmcActivityDefinitions.name })
    .from(pmcUnitActivityHistory)
    .innerJoin(pmcUnitActivityProgress, and(eq(pmcUnitActivityProgress.id, pmcUnitActivityHistory.unitActivityProgressId), mine(pmcUnitActivityProgress, scope)))
    .innerJoin(pmcUnits, and(eq(pmcUnits.id, pmcUnitActivityProgress.unitId), mine(pmcUnits, scope)))
    .innerJoin(pmcActivityDefinitions, and(eq(pmcActivityDefinitions.id, pmcUnitActivityProgress.activityDefinitionId), mine(pmcActivityDefinitions, scope)))
    .leftJoin(users, eq(users.id, pmcUnitActivityHistory.changedByUserId))
    .where(and(
      mine(pmcUnitActivityHistory, scope),
      input.from ? gte(pmcUnitActivityHistory.changedAt, riyadhStart(input.from)) : undefined,
      input.to ? lt(pmcUnitActivityHistory.changedAt, new Date(riyadhStart(input.to).getTime() + 86_400_000)) : undefined,
      input.byUserId ? eq(pmcUnitActivityHistory.changedByUserId, input.byUserId) : undefined,
      input.activityCode ? eq(pmcActivityDefinitions.code, input.activityCode) : undefined,
    ))
    .orderBy(desc(pmcUnitActivityHistory.changedAt), desc(pmcUnitActivityHistory.id)).limit(ENTRIES_MAX_ROWS * 4);
  const blocks = await db.select({ id: pmcBlocks.id, code: pmcBlocks.code }).from(pmcBlocks).where(mine(pmcBlocks, scope));
  const blockCode = new Map(blocks.map(block => [block.id, block.code]));
  // the latest change of each listed cell, and the entries a reverse or an edit already answered — read from every change of those cells, whatever
  // the filters hid (a later change outside the date range still makes an entry not the latest). Two changes of a cell at the same instant: neither is
  // «the latest» (their order is unknown), as checkChosen refuses them.
  const cellIds = Array.from(new Set(rows.map(row => row.progressId)));
  const latestAt = new Map<string, number>();
  const latestOfCell = new Map<string, string | null>();
  const answered = new Set<string>();
  for (let start = 0; start < cellIds.length; start += 5_000) {
    const cellRows = await db.select({ id: pmcUnitActivityHistory.id, progressId: pmcUnitActivityHistory.unitActivityProgressId, at: pmcUnitActivityHistory.changedAt, note: pmcUnitActivityHistory.note })
      .from(pmcUnitActivityHistory).where(and(mine(pmcUnitActivityHistory, scope), inArray(pmcUnitActivityHistory.unitActivityProgressId, cellIds.slice(start, start + 5_000))));
    for (const row of cellRows) {
      const at = row.at.getTime();
      const best = latestAt.get(row.progressId);
      if (best === undefined || at > best) { latestAt.set(row.progressId, at); latestOfCell.set(row.progressId, row.id); }
      else if (at === best) latestOfCell.set(row.progressId, null);
      const match = /^(?:reverse|edit) ([0-9a-f-]{36})$/.exec(row.note ?? "");
      if (match) answered.add(match[1]);
    }
  }
  const now = Date.now();
  const wantedVilla = input.villa?.trim() ? villaKey(input.villa.trim()) : null;
  const entries = rows
    .map(row => {
      const villa = villaKey(row.villaLabel ?? row.unitNumber);
      const source = sourceOf({ note: row.note });
      const own = row.byUserId === input.userId && now - row.at.getTime() <= OWN_ENTRY_WINDOW_HOURS * 3_600_000;
      const latest = latestOfCell.get(row.progressId) === row.id;
      const allowed = manager || (canUpdate && own);
      return { id: row.id, at: row.at.toISOString(), source, note: row.note, from: row.from, to: row.to, byUserId: row.byUserId, byName: row.byName, villa, blockCode: blockCode.get(row.blockId) ?? "", activityCode: row.activityCode, activityName: row.activityName,
        reversed: answered.has(row.id), latest, canChange: allowed && latest && !answered.has(row.id) };
    })
    .filter(entry => (!wantedVilla || entry.villa === wantedVilla) && (!input.source || entry.source === input.source));
  // the villa and source filters run on the rows read: when the read hit its limit, more matching entries may lie beyond it
  return { entries: entries.slice(0, ENTRIES_MAX_ROWS), truncated: entries.length > ENTRIES_MAX_ROWS || rows.length === ENTRIES_MAX_ROWS * 4, manager, statuses: PMC_STATUSES };
}

type Chosen = { id: string; progressId: string; at: Date; from: PmcUnitActivityStatus | null; to: PmcUnitActivityStatus; byUserId: number; unitId: string; activityDefinitionId: string };

/** The chosen entries, checked; throws with the villas named when one may not be changed. */
async function checkChosen(tx: Tx, input: Scope, ids: string[], manager: boolean): Promise<Chosen[]> {
  const scope = { tenantId: input.tenantId, projectId: input.projectId };
  const chosen = await tx.select({ id: pmcUnitActivityHistory.id, progressId: pmcUnitActivityHistory.unitActivityProgressId, at: pmcUnitActivityHistory.changedAt, from: pmcUnitActivityHistory.fromStatus, to: pmcUnitActivityHistory.toStatus, byUserId: pmcUnitActivityHistory.changedByUserId, unitId: pmcUnitActivityProgress.unitId, activityDefinitionId: pmcUnitActivityProgress.activityDefinitionId })
    .from(pmcUnitActivityHistory)
    .innerJoin(pmcUnitActivityProgress, and(eq(pmcUnitActivityProgress.id, pmcUnitActivityHistory.unitActivityProgressId), mine(pmcUnitActivityProgress, scope)))
    .where(and(mine(pmcUnitActivityHistory, scope), inArray(pmcUnitActivityHistory.id, ids)));
  if (chosen.length !== ids.length) throw refuse("NOT_FOUND", "PROJECT_OS_ENTRY_NOT_FOUND"); // another company's or project's entry is not found here
  const now = Date.now();
  if (!manager && chosen.some(row => row.byUserId !== input.userId || now - row.at.getTime() > OWN_ENTRY_WINDOW_HOURS * 3_600_000)) throw refuse("FORBIDDEN", "PROJECT_OS_ENTRY_NOT_YOURS");
  const villasOf = async (unitIds: string[]) => {
    const units = await tx.select({ unitNumber: pmcUnits.unitNumber, villaLabel: pmcUnits.villaLabel }).from(pmcUnits).where(and(mine(pmcUnits, scope), inArray(pmcUnits.id, Array.from(new Set(unitIds)))));
    return units.map(unit => villaKey(unit.villaLabel ?? unit.unitNumber)).sort();
  };
  // already answered by a reverse or an edit
  const answered = await tx.select({ note: pmcUnitActivityHistory.note }).from(pmcUnitActivityHistory)
    .where(and(mine(pmcUnitActivityHistory, scope), inArray(pmcUnitActivityHistory.note, ids.flatMap(id => [`reverse ${id}`, `edit ${id}`]))));
  const answeredIds = new Set(answered.map(row => row.note!.split(" ")[1]));
  const done = chosen.filter(row => answeredIds.has(row.id));
  if (done.length) throw refuse("CONFLICT", "PROJECT_OS_ENTRY_ALREADY_REVERSED", { villas: await villasOf(done.map(row => row.unitId)) });
  // the latest change of its cell, once the chosen later entries of the same cell are counted out
  const chosenIds = new Set(ids);
  const blocked: string[] = [];
  for (const row of chosen) {
    // a change at the same instant counts as later: the order of the two is unknown, so neither is safely the latest
    const later = await tx.select({ id: pmcUnitActivityHistory.id }).from(pmcUnitActivityHistory)
      .where(and(mine(pmcUnitActivityHistory, scope), eq(pmcUnitActivityHistory.unitActivityProgressId, row.progressId), gte(pmcUnitActivityHistory.changedAt, row.at), ne(pmcUnitActivityHistory.id, row.id)));
    if (later.some(item => !chosenIds.has(item.id))) blocked.push(row.unitId);
  }
  if (blocked.length) throw refuse("CONFLICT", "PROJECT_OS_ENTRY_NOT_LATEST", { villas: await villasOf(blocked) });
  // a QC receipt changed after the entry
  const qcAfter: string[] = [];
  for (const row of chosen) {
    const [event] = await tx.select({ id: pmcQcReceiptEvents.id }).from(pmcQcReceiptEvents).innerJoin(pmcQcReceipts, eq(pmcQcReceipts.id, pmcQcReceiptEvents.receiptId))
      .where(and(eq(pmcQcReceipts.tenantId, input.tenantId), eq(pmcQcReceipts.projectId, input.projectId), eq(pmcQcReceipts.unitId, row.unitId), eq(pmcQcReceipts.activityDefinitionId, row.activityDefinitionId), gt(pmcQcReceiptEvents.changedAt, row.at))).limit(1);
    if (event) qcAfter.push(row.unitId);
  }
  if (qcAfter.length) throw refuse("CONFLICT", "PROJECT_OS_UNDO_CELLS_CHANGED", { villas: await villasOf(qcAfter) });
  // a subcontractor's submitted or approved work confirmation claims the cell (Q-43): a payment stands on that progress
  const claimed = await tx.select({ unitId: subcontractWorkConfirmationLines.pmcUnitId, activityId: subcontractWorkConfirmationLines.pmcActivityDefinitionId })
    .from(subcontractWorkConfirmationLines)
    .innerJoin(subcontractWorkConfirmations, and(eq(subcontractWorkConfirmations.id, subcontractWorkConfirmationLines.confirmationId), eq(subcontractWorkConfirmations.tenantId, subcontractWorkConfirmationLines.tenantId), eq(subcontractWorkConfirmations.projectId, subcontractWorkConfirmationLines.projectId)))
    .where(and(eq(subcontractWorkConfirmationLines.tenantId, input.tenantId), eq(subcontractWorkConfirmationLines.projectId, input.projectId), eq(subcontractWorkConfirmationLines.kind, "unit"),
      inArray(subcontractWorkConfirmations.status, ["submitted", "approved"]), inArray(subcontractWorkConfirmationLines.pmcUnitId, Array.from(new Set(chosen.map(row => row.unitId))))));
  const claimedCells = new Set(claimed.map(line => `${line.unitId}:${line.activityId}`));
  const claimedUnits = chosen.filter(row => claimedCells.has(`${row.unitId}:${row.activityDefinitionId}`)).map(row => row.unitId);
  if (claimedUnits.length) throw refuse("CONFLICT", "PROJECT_OS_UNDO_CELLS_CONFIRMED", { villas: await villasOf(claimedUnits) });
  return chosen as Chosen[];
}

/** «Delete» the chosen entries: each cell goes back to the status before its entry, newest entry first. dryRun counts and checks, and writes nothing. */
export async function reversePmcEntries(input: Scope & { ids: string[]; dryRun?: boolean }) {
  const ids = Array.from(new Set(input.ids));
  if (!ids.length || ids.length > ENTRIES_MAX_CHOSEN) throw refuse("BAD_REQUEST", "PROJECT_OS_ENTRIES_CHOSEN_INVALID");
  const db = await authorize(input, "project.pmc.read");
  const manager = await managesProject(input);
  if (!manager) await authorize(input, "project.pmc.update");
  return db.transaction(async tx => {
    await lockProjectCells(tx, input.projectId);
    const chosen = await checkChosen(tx, input, ids, manager);
    const unitIds = Array.from(new Set(chosen.map(row => row.unitId)));
    const cells = new Set(chosen.map(row => row.progressId)).size;
    if (input.dryRun) return { entries: chosen.length, cells, villas: unitIds.length, written: false as const };
    const now = Date.now();
    const ordered = [...chosen].sort((a, b) => b.at.getTime() - a.at.getTime() || b.id.localeCompare(a.id));
    for (let index = 0; index < ordered.length; index++) {
      const row = ordered[index];
      // an entry that created the cell had no status before: «not started» is what the progress read counts for a missing row. Each reverse a millisecond
      // after the one before, so that the reverses of one cell keep their order (the reverse of the oldest entry is the cell's latest change)
      await applyCellStatus(tx, { ...input, unitId: row.unitId, activityDefinitionId: row.activityDefinitionId, status: row.from ?? "NOT_STARTED", note: `reverse ${row.id}` }, new Date(now + index));
    }
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "pmc.entries_reversed", entityType: "project", entityId: input.projectId,
      metadata: JSON.stringify({ entries: ordered.map(row => ({ id: row.id, from: row.to, to: row.from ?? "NOT_STARTED", byUserId: row.byUserId, at: row.at.toISOString() })), cells, villas: unitIds.length, asManager: manager }) });
    return { entries: chosen.length, cells, villas: unitIds.length, written: true as const };
  });
}

/** «Edit» an entry: its cell takes another status, by a new save. Only the cell's latest change may be edited. */
export async function editPmcEntry(input: Scope & { id: string; status: PmcUnitActivityStatus }) {
  if (!(PMC_STATUSES as readonly string[]).includes(input.status)) throw refuse("BAD_REQUEST", "PROJECT_OS_ENTRY_STATUS_INVALID");
  const db = await authorize(input, "project.pmc.read");
  const manager = await managesProject(input);
  if (!manager) await authorize(input, "project.pmc.update");
  return db.transaction(async tx => {
    await lockProjectCells(tx, input.projectId);
    const [row] = await checkChosen(tx, input, [input.id], manager);
    if (row.to === input.status) throw refuse("BAD_REQUEST", "PROJECT_OS_ENTRY_SAME_STATUS");
    const now = new Date();
    await applyCellStatus(tx, { ...input, unitId: row.unitId, activityDefinitionId: row.activityDefinitionId, status: input.status, note: `edit ${row.id}` }, now);
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "pmc.entry_edited", entityType: "project", entityId: input.projectId,
      metadata: JSON.stringify({ entryId: row.id, from: row.to, to: input.status, byUserId: row.byUserId, at: row.at.toISOString(), asManager: manager }) });
    return { id: row.id, from: row.to, to: input.status };
  });
}

