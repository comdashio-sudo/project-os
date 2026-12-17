// I3 04-12 17:38 (4) (the owner, Asala acceptance): «delete a test file and explain its effect on its data» — for a PMC status import, from «My imported files».
// A status import wrote cell statuses; undoing it is NEVER a delete:
//  - each cell the import moved goes back to the status it had before the import (a cell the import created goes back to «not started», which is what the
//    progress read counts for a missing row), by a new write with its own history row (noted `undo import <importId>`) and audit row; the import's own history
//    rows stay as they are (append-only);
//  - it finds those cells by the history rows the import wrote, which name it («import <importId>», since this change). An older import's rows do not name it:
//    it is refused (PROJECT_OS_IMPORT_ROLLBACK_NOT_NAMED), never guessed from the date;
//  - refused whole, naming the villas, when a cell changed after the import (a save, a report's approval, another import, a QC receipt after it), or when a
//    submitted/approved subcontractor work confirmation claims one of its cells — the same rules as «undo a save» (server/pmcUndo.ts);
//  - what the import changed besides the status (verification status, assigned engineer) is not put back: only the status, which is what it recorded.
// The preview runs this same code inside a transaction that is rolled back (server/importAttempts.ts previewImportRollback), so it says exactly what the
// undo would do, or why it cannot.
import { TRPCError } from "@trpc/server";
import { and, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { pmcQcReceiptEvents, pmcQcReceipts, pmcUnitActivityHistory, pmcUnitActivityProgress, pmcUnits, subcontractWorkConfirmationLines, subcontractWorkConfirmations } from "../drizzle/schema";
import { applyCellStatuses, lockProjectCells } from "./pmcService";
import { pmcImportNote } from "./pmcImportService";
import { villaKey } from "./wo22Shared";
import type { PmcUnitActivityStatus } from "./domain/pmc";

type Scope = { userId: number; tenantId: string; projectId: string; importId: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Tx = any;
const refuse = (message: string, villas?: string[]) => new TRPCError({ code: "CONFLICT", message, ...(villas ? { cause: Object.assign(new Error(message), { villas }) } : {}) });
const chunks = <T,>(items: T[], size = 500) => Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, index * size + size));

async function villaNames(tx: Tx, input: Scope, unitIds: string[]) {
  const names: string[] = [];
  for (const ids of chunks(Array.from(new Set(unitIds)))) {
    const units = await tx.select({ unitNumber: pmcUnits.unitNumber, villaLabel: pmcUnits.villaLabel }).from(pmcUnits)
      .where(and(eq(pmcUnits.tenantId, input.tenantId), eq(pmcUnits.projectId, input.projectId), inArray(pmcUnits.id, ids)));
    for (const unit of units as Array<{ unitNumber: string; villaLabel: string | null }>) names.push(villaKey(unit.villaLabel ?? unit.unitNumber));
  }
  return names.sort((a, b) => (Number(a) - Number(b)) || a.localeCompare(b));
}

/** Put back every cell a status import moved, in the caller's transaction. Answers how many cells go back. Throws (CONFLICT) when it cannot. */
export async function undoPmcStatusImport(tx: Tx, input: Scope & { importedAt: Date; changedRows: number }) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`undo-import:${input.importId}`}))`);
  await lockProjectCells(tx, input.projectId); // before the cell rows are locked below: the same order as every other cell write
  const notes = [pmcImportNote(false, input.importId), pmcImportNote(true, input.importId)];
  const rows: Array<{ id: string; progressId: string; fromStatus: string | null; toStatus: string; changedAt: Date; changedByUserId: number | null }> = await tx
    .select({ id: pmcUnitActivityHistory.id, progressId: pmcUnitActivityHistory.unitActivityProgressId, fromStatus: pmcUnitActivityHistory.fromStatus, toStatus: pmcUnitActivityHistory.toStatus, changedAt: pmcUnitActivityHistory.changedAt, changedByUserId: pmcUnitActivityHistory.changedByUserId })
    .from(pmcUnitActivityHistory).where(and(eq(pmcUnitActivityHistory.tenantId, input.tenantId), eq(pmcUnitActivityHistory.projectId, input.projectId), inArray(pmcUnitActivityHistory.note, notes)));
  // the import changed cells but none of its history rows names it: written before imports were named — nothing to go by
  if (!rows.length && input.changedRows > 0) throw refuse("PROJECT_OS_IMPORT_ROLLBACK_NOT_NAMED");
  if (!rows.length) return { cells: 0 };
  const cells = new Map<string, typeof pmcUnitActivityProgress.$inferSelect>();
  for (const ids of chunks(rows.map(row => row.progressId))) {
    const found: Array<typeof pmcUnitActivityProgress.$inferSelect> = await tx.select().from(pmcUnitActivityProgress)
      .where(and(eq(pmcUnitActivityProgress.tenantId, input.tenantId), eq(pmcUnitActivityProgress.projectId, input.projectId), inArray(pmcUnitActivityProgress.id, ids))).for("update");
    for (const cell of found) cells.set(cell.id, cell);
  }
  // a later write — a save, a report's approval, another import, an undo — moves the cell's status or its last-changed stamp (who, when), or leaves another
  // history row dated after it. «After», strictly: a file carries its own dates, and two files of the same day write the same stamp — the stamp check catches that
  const changedUnits = new Set<string>();
  const lineOf = new Map(rows.map(row => [row.progressId, row]));
  for (const row of rows) {
    const cell = cells.get(row.progressId);
    if (!cell) throw refuse("PROJECT_OS_IMPORT_ROLLBACK_INCOMPLETE_RECORD"); // a cell is gone: the record no longer describes the data
    if (cell.status !== row.toStatus || cell.lastChangedByUserId !== row.changedByUserId || cell.lastChangedAt?.getTime() !== row.changedAt.getTime()) changedUnits.add(cell.unitId);
  }
  for (const ids of chunks(rows.map(row => row.progressId))) {
    const others: Array<{ progressId: string; changedAt: Date }> = await tx.select({ progressId: pmcUnitActivityHistory.unitActivityProgressId, changedAt: pmcUnitActivityHistory.changedAt }).from(pmcUnitActivityHistory)
      .where(and(eq(pmcUnitActivityHistory.tenantId, input.tenantId), eq(pmcUnitActivityHistory.projectId, input.projectId), inArray(pmcUnitActivityHistory.unitActivityProgressId, ids),
        or(isNull(pmcUnitActivityHistory.note), sql`${pmcUnitActivityHistory.note} NOT IN (${sql.join(notes.map(note => sql`${note}`), sql`, `)})`)));
    for (const other of others) {
      const line = lineOf.get(other.progressId)!;
      if (other.changedAt.getTime() > line.changedAt.getTime()) changedUnits.add(cells.get(other.progressId)!.unitId);
    }
  }
  // a QC receipt recorded on one of its cells after the import was uploaded
  const unitIds = Array.from(new Set(Array.from(cells.values()).map(cell => cell.unitId)));
  const cellKeys = new Set(Array.from(cells.values()).map(cell => `${cell.unitId}:${cell.activityDefinitionId}`));
  for (const ids of chunks(unitIds)) {
    const receipts: Array<{ unitId: string; activityDefinitionId: string }> = await tx.select({ unitId: pmcQcReceipts.unitId, activityDefinitionId: pmcQcReceipts.activityDefinitionId }).from(pmcQcReceiptEvents)
      .innerJoin(pmcQcReceipts, eq(pmcQcReceipts.id, pmcQcReceiptEvents.receiptId))
      .where(and(eq(pmcQcReceipts.tenantId, input.tenantId), eq(pmcQcReceipts.projectId, input.projectId), inArray(pmcQcReceipts.unitId, ids), gt(pmcQcReceiptEvents.changedAt, input.importedAt)));
    for (const receipt of receipts) if (cellKeys.has(`${receipt.unitId}:${receipt.activityDefinitionId}`)) changedUnits.add(receipt.unitId);
  }
  if (changedUnits.size) throw refuse("PROJECT_OS_IMPORT_ROLLBACK_CELLS_CHANGED", await villaNames(tx, input, Array.from(changedUnits)));
  // a cell a subcontractor's submitted or approved work confirmation claims is not taken back: a payment would stand on nothing
  const claimedUnits = new Set<string>();
  for (const ids of chunks(unitIds)) {
    const claimed: Array<{ unitId: string | null; activityId: string | null }> = await tx.select({ unitId: subcontractWorkConfirmationLines.pmcUnitId, activityId: subcontractWorkConfirmationLines.pmcActivityDefinitionId })
      .from(subcontractWorkConfirmationLines)
      .innerJoin(subcontractWorkConfirmations, and(eq(subcontractWorkConfirmations.id, subcontractWorkConfirmationLines.confirmationId), eq(subcontractWorkConfirmations.tenantId, subcontractWorkConfirmationLines.tenantId), eq(subcontractWorkConfirmations.projectId, subcontractWorkConfirmationLines.projectId)))
      .where(and(eq(subcontractWorkConfirmationLines.tenantId, input.tenantId), eq(subcontractWorkConfirmationLines.projectId, input.projectId), eq(subcontractWorkConfirmationLines.kind, "unit"),
        inArray(subcontractWorkConfirmations.status, ["submitted", "approved"]), inArray(subcontractWorkConfirmationLines.pmcUnitId, ids)));
    for (const line of claimed) if (line.unitId && cellKeys.has(`${line.unitId}:${line.activityId}`)) claimedUnits.add(line.unitId);
  }
  if (claimedUnits.size) throw refuse("PROJECT_OS_IMPORT_ROLLBACK_CELLS_CONFIRMED", await villaNames(tx, input, Array.from(claimedUnits)));
  // the writes: one batch per status the cells go back to (a few statements per 500 cells), each cell with its history and audit row, and the EVM bridge
  const byStatus = new Map<PmcUnitActivityStatus, Array<{ unitId: string; activityDefinitionId: string }>>();
  for (const row of rows) {
    const cell = cells.get(row.progressId)!;
    const to = (row.fromStatus ?? "NOT_STARTED") as PmcUnitActivityStatus;
    byStatus.set(to, [...(byStatus.get(to) ?? []), { unitId: cell.unitId, activityDefinitionId: cell.activityDefinitionId }]);
  }
  const now = new Date();
  for (const [status, targets] of Array.from(byStatus.entries())) await applyCellStatuses(tx, { userId: input.userId, tenantId: input.tenantId, projectId: input.projectId, status, note: `undo import ${input.importId}` }, targets, now);
  return { cells: rows.length };
}
