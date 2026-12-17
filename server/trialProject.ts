// Q-82 batch 4 (the owner, 02-12): «حذف كل بيانات التجربة» — in a project marked as a trial only, the project manager puts the site's trial entries back to
// the start after typing the project's name: every villa activity cell goes back to «not started» and every received QC receipt to «not received». Both are
// new saves beside the history (the cell history and the receipt events), never an erasure; the audit keeps one row for the wipe and one per changed cell.
// What is never touched silently (rule 5): a project with a subcontract work confirmation submitted or approved is refused whole (those confirmations price
// the cells), and the daily reports, site records, invoices and audit rows are kept as they are — the preview counts what is kept beside what goes back.
// Marking a project as a trial (or clearing the mark) needs project.manage and the typed name too, and is refused while such a confirmation exists.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, count, eq, inArray, ne } from "drizzle-orm";
import { auditLogs, fieldReports, pmcQcReceiptEvents, pmcQcReceipts, pmcUnitActivityProgress, projects, siteDailyReports, subcontractWorkConfirmations } from "../drizzle/schema";
import { applyCellStatuses, authorize, mine, type Scope } from "./pmcService";

const refuse = (code: "BAD_REQUEST" | "FORBIDDEN" | "CONFLICT", message: string, cause?: unknown) => new TRPCError({ code, message, cause });
const siteToday = () => new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
export const TRIAL_WIPE_NOTE = "trial data wiped";

type Db = Awaited<ReturnType<typeof authorize>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Reader = Pick<Tx, "select">;

async function managesProject(input: Scope) {
  try { await authorize(input, "project.manage"); return true; } catch { return false; }
}

/** What a wipe would change and what it keeps, counted in this project. */
async function countTrialData(db: Reader, input: Scope) {
  const one = async (query: Promise<Array<{ value: number }>>) => Number((await query)[0]?.value ?? 0);
  return {
    cells: await one(db.select({ value: count() }).from(pmcUnitActivityProgress).where(and(mine(pmcUnitActivityProgress, input), ne(pmcUnitActivityProgress.status, "NOT_STARTED")))),
    qcReceived: await one(db.select({ value: count() }).from(pmcQcReceipts).where(and(mine(pmcQcReceipts, input), eq(pmcQcReceipts.received, true)))),
    dailyReportsKept: await one(db.select({ value: count() }).from(siteDailyReports).where(mine(siteDailyReports, input))),
    siteRecordsKept: await one(db.select({ value: count() }).from(fieldReports).where(mine(fieldReports, input))),
    confirmationsBlocking: await one(db.select({ value: count() }).from(subcontractWorkConfirmations).where(and(mine(subcontractWorkConfirmations, input), inArray(subcontractWorkConfirmations.status, ["submitted", "approved"])))),
  };
}

async function readProject(db: Reader, input: Scope) {
  const [project] = await db.select({ name: projects.name, isTrial: projects.isTrial }).from(projects).where(and(eq(projects.tenantId, input.tenantId), eq(projects.id, input.projectId))).limit(1);
  if (!project) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_PROJECT_NOT_FOUND" });
  return { name: project.name, isTrial: Boolean(project.isTrial) };
}

const sameName = (typed: string, name: string) => typed.trim().normalize("NFC") === name.trim().normalize("NFC");

/** The project's trial mark, what a wipe would do, and whether the caller may mark it or wipe it. */
export async function trialProjectStatus(input: Scope) {
  const db = await authorize(input, "project.pmc.read");
  const manager = await managesProject(input);
  const project = await readProject(db, input);
  return { name: project.name, isTrial: project.isTrial, manager, counts: await countTrialData(db, input) };
}

/** Mark the project as a trial, or clear the mark. The project's name is typed to confirm. */
export async function setTrialProject(input: Scope & { isTrial: boolean; confirmName: string }) {
  const db = await authorize(input, "project.manage");
  return db.transaction(async tx => {
    const [locked] = await tx.select({ name: projects.name, isTrial: projects.isTrial }).from(projects).where(and(eq(projects.tenantId, input.tenantId), eq(projects.id, input.projectId))).for("update").limit(1);
    if (!locked) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_PROJECT_NOT_FOUND" });
    if (!sameName(input.confirmName, locked.name)) throw refuse("BAD_REQUEST", "PROJECT_OS_TRIAL_NAME_MISMATCH");
    if (Boolean(locked.isTrial) === input.isTrial) throw refuse("BAD_REQUEST", "PROJECT_OS_TRIAL_SAME");
    if (input.isTrial) {
      const counts = await countTrialData(tx, input);
      if (counts.confirmationsBlocking) throw refuse("CONFLICT", "PROJECT_OS_TRIAL_HAS_APPROVALS", { confirmations: counts.confirmationsBlocking });
    }
    const [updated] = await tx.update(projects).set({ isTrial: input.isTrial, updatedAt: new Date() }).where(and(eq(projects.tenantId, input.tenantId), eq(projects.id, input.projectId))).returning({ id: projects.id });
    if (!updated) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_PROJECT_NOT_FOUND" }); // read and locked above; a zero count is never taken for a save
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: input.isTrial ? "project.trial_marked" : "project.trial_cleared", entityType: "project", entityId: input.projectId,
      metadata: JSON.stringify({ from: Boolean(locked.isTrial), to: input.isTrial }) });
    return { isTrial: input.isTrial };
  });
}

/** Wipe the trial data: cells back to «not started», received QC receipts back to «not received». dryRun counts and writes nothing (no name needed). */
export async function wipeTrialData(input: Scope & { confirmName?: string; dryRun?: boolean }) {
  const db = await authorize(input, "project.manage");
  return db.transaction(async tx => {
    const [locked] = await tx.select({ name: projects.name, isTrial: projects.isTrial }).from(projects).where(and(eq(projects.tenantId, input.tenantId), eq(projects.id, input.projectId))).for("update").limit(1);
    if (!locked) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_PROJECT_NOT_FOUND" });
    if (!locked.isTrial) throw refuse("FORBIDDEN", "PROJECT_OS_PROJECT_NOT_TRIAL");
    const counts = await countTrialData(tx, input);
    if (counts.confirmationsBlocking) throw refuse("CONFLICT", "PROJECT_OS_TRIAL_HAS_APPROVALS", { confirmations: counts.confirmationsBlocking });
    if (input.dryRun) return { ...counts, written: false as const };
    if (!sameName(input.confirmName ?? "", locked.name)) throw refuse("BAD_REQUEST", "PROJECT_OS_TRIAL_NAME_MISMATCH");
    const now = new Date();
    // the cells: the same write as a bulk progress save to «not started» — a history row with this note and an audit row per changed cell, the EVM bridge once
    const cells = await tx.select({ unitId: pmcUnitActivityProgress.unitId, activityDefinitionId: pmcUnitActivityProgress.activityDefinitionId }).from(pmcUnitActivityProgress)
      .where(and(mine(pmcUnitActivityProgress, input), ne(pmcUnitActivityProgress.status, "NOT_STARTED")));
    const progress = cells.length ? await applyCellStatuses(tx, { ...input, status: "NOT_STARTED", note: TRIAL_WIPE_NOTE }, cells, now) : { changed: 0 };
    // the QC receipts: each received one takes «not received» today, with a new event beside the old ones. No batch id: the progress log offers «undo» on a batch,
    // and the wipe is not undone that way (its audit row lists the counts; the events carry this instant and this user)
    const receipts = await tx.select({ id: pmcQcReceipts.id }).from(pmcQcReceipts).where(and(mine(pmcQcReceipts, input), eq(pmcQcReceipts.received, true))).orderBy(pmcQcReceipts.id).for("update");
    const today = siteToday();
    let qc = 0;
    for (let index = 0; index < receipts.length; index += 500) {
      const ids = receipts.slice(index, index + 500).map(receipt => receipt.id);
      const updated = await tx.update(pmcQcReceipts).set({ received: false, receivedOn: today, updatedByUserId: input.userId, updatedAt: now }).where(and(mine(pmcQcReceipts, input), inArray(pmcQcReceipts.id, ids), eq(pmcQcReceipts.received, true))).returning({ id: pmcQcReceipts.id });
      if (updated.length !== ids.length) throw refuse("CONFLICT", "PROJECT_OS_TRIAL_CHANGED"); // read and locked above: a short count means the rows moved, so nothing is saved
      await tx.insert(pmcQcReceiptEvents).values(updated.map(row => ({ id: randomUUID(), tenantId: input.tenantId, projectId: input.projectId, receiptId: row.id, fromReceived: true, toReceived: false, receivedOn: today, changedByUserId: input.userId, changedAt: now, batchId: null })));
      qc += updated.length;
    }
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "pmc.trial_data_wiped", entityType: "project", entityId: input.projectId,
      metadata: JSON.stringify({ cells: progress.changed, qcReceipts: qc, dailyReportsKept: counts.dailyReportsKept, siteRecordsKept: counts.siteRecordsKept }) });
    return { ...counts, cells: progress.changed, qcReceived: qc, written: true as const };
  });
}
