// What each row of the import log means to the person reading it. An import row is an ATTEMPT: most never write anything (the file was refused, or nobody confirmed it).
//   rejected    the analysis found errors (or the job failed): nothing was written
//   awaiting    the analysis passed; waiting for the person to confirm
//   processing  being analysed or imported right now
//   imported    confirmed and written
//   undone      was imported, then rolled back by a project manager
export type AttemptState = "rejected" | "awaiting" | "processing" | "imported" | "undone";

export function attemptState(row: { status: string; errorCount: number }): AttemptState {
  switch (row.status) {
    case "completed": return "imported";
    case "cancelled": return "undone";
    case "analyzing": case "importing": case "confirmed": return "processing";
    case "failed": return "rejected";
    case "uploaded": return row.errorCount > 0 ? "rejected" : "awaiting";
    default: return "awaiting"; // validated
  }
}
/** A rejected or unconfirmed attempt wrote nothing and can be deleted; an imported one can only be rolled back. */
export const canDiscardAttempt = (state: AttemptState) => state === "rejected" || state === "awaiting";
export const canRollbackAttempt = (state: AttemptState) => state === "imported";
/** Modules whose created rows can be taken back (and so replaced). Opening stock is a ledger of stock movements: it is never erased by an undo. One list for the server and the screen. */
// p6update (G-208, Q-23): undone by putting the previous values back from the snapshot taken before it; p6 (a full XER import) still is not
// pmc.status (I3 04-12 17:38, item 4): undone by putting each cell's previous status back (server/pmcImportUndo.ts), never a delete
export const ROLLBACK_MODULES = ["wbs", "budget", "contracts", "materials", "schedule", "p6update", "p6", "pmc.status"] as const;
export const canRollbackModule = (moduleCode: string) => (ROLLBACK_MODULES as readonly string[]).includes(moduleCode);
/** A PMC status-import history note: «import» or «import (historical)», each followed by the import's id since I3 04-12 17:38 (4). Read by the progress log and the villa card alike. */
export const isPmcImportNote = (note: string) => /^import(?: \(historical\))?(?: [0-9a-f-]{36})?$/i.test(note);
