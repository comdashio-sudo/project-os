// Owner's order 12-12: the cost-and-revenue file of a project (the cost sheet; the WBS is the project's own, loaded through its own import), read, checked, previewed, saved and approved.
//
//  preview  reads the file and writes NOTHING: every line with its file, sheet, row, original item, matched WBS item (and why), amount, kind and match status; what a re-upload
//           would do to each (new / modified / duplicate) and which saved lines the file no longer has; and the check of the figures the cost officer approved
//           (precast + non-precast = total, the items add up to the non-precast figure to the halala, the precast and total figures exist as cells of the file). VAT is shown apart.
//  save     re-reads the file, refuses it when a check fails or when the same file is already saved, and writes the import and its lines in one transaction with the audit row.
//           A line with exactly one WBS item answering to it is «matched»; any other is «imported» and is an EXCEPTION: it stays out of the approved figures until someone approves it
//           with a chosen WBS item (or none, with a note).
//  approve  marks lines «approved» (matched lines in bulk; exceptions one by one with a decision), with who and when; revenue is approved separately.
//  undo     only the newest import: it becomes «undone» (history stays) and the one it replaced becomes the current one again. Nothing is deleted.
// Nothing here writes a cost entry, a budget line or a WBS item. Read: project.budget.manage or project.cashflow.read; write: project.budget.manage.
import { createHash, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { auditLogs, costRevenueImports, costRevenueLines, wbsItems } from "../drizzle/schema";
import { assertProjectWithinTenant, getDb, getTenantAccessSnapshot } from "./db";
import { assertTenantAccess } from "./domain/authorization";
import { readSpreadsheetSafely } from "./domain/excelWorkbook";
import { diffAgainstSaved, parseCostSheet, reviewLines, verifyTotals, type CostItem, type CostLineKind, type CostLineState, type ParsedCostSheet, type ReviewReason, type ReviewStatus, type RowChange, type TotalsCheck } from "../shared/costRevenueImport";
import { reconcile, type MatchKind } from "../shared/costRevenueReconcile";

type Scope = { userId: number; tenantId: string; projectId: string };
type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
const fail = (code: "BAD_REQUEST" | "NOT_FOUND" | "CONFLICT", message: string): never => { throw new TRPCError({ code, message }); };
const MAX_FILE_BYTES = 3 * 1024 * 1024; // a request carries at most this (Vercel's limit is 4.5 MB)
const READ = ["project.budget.manage", "project.cashflow.read"] as const;

async function authorize(scope: Scope, permission: "read" | "write") {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const snapshot = await getTenantAccessSnapshot({ userId: scope.userId, tenantId: scope.tenantId });
  if (!snapshot) fail("NOT_FOUND", "PROJECT_OS_TENANT_ACCESS_DENIED");
  assertTenantAccess(snapshot!, { tenantId: scope.tenantId, product: "PROJECT", permission: permission === "read" ? READ : "project.budget.manage", scope: { type: "project", id: scope.projectId } });
  await assertProjectWithinTenant({ tenantId: scope.tenantId, projectId: scope.projectId });
  return db;
}

export type CostRevenueInput = { fileName: string; contentBase64: string; approvedPrecastHalalas: number; approvedNonPrecastHalalas: number; approvedTotalHalalas: number; vatRateBp?: number; toleranceHalalas?: number };
export type PreviewLine = {
  rowKey: string; kind: CostLineKind; sheet: string; row: number; section: string; originalItem: string; unit: string | null; quantity: number | null; amountHalalas: number; revenueHalalas: number;
  matchStatus: MatchKind | "contested" | "none"; matchBy: "code" | "name" | null; wbsItemId: string | null; wbsCode: string | null; wbsName: string | null; candidates: Array<{ id: string; code: string; name: string }>;
  state: CostLineState; change: RowChange; repeatedInFile: boolean;
  /** Q-97: one status per line and why; the WBS item the match proposes (kept visible even when it is held back); the lines it would double-count with */
  reviewStatus: ReviewStatus; reviewReason: ReviewReason; proposedWbs: { id: string; code: string; name: string } | null; overlapsWith: string[];
};
/** Q-97: two items that stay OPEN until the owner closes them; the cost figures never close them. */
export const COST_REVENUE_OPEN_ITEMS = [
  { code: "PRECAST_WBS_MAPPING" as const, open: true, owner: "BLOCKED_BY_OWNER" as const },
  { code: "REVENUE_CONFIRMATION" as const, open: true, owner: "BLOCKED_BY_OWNER" as const },
];

function cellValue(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return null;
  if (typeof value !== "object") return value;
  const object = value as { result?: unknown; richText?: Array<{ text?: unknown }>; text?: unknown; formula?: unknown; sharedFormula?: unknown; error?: unknown };
  if ("error" in object) return null;
  if ("formula" in object || "sharedFormula" in object) return cellValue(object.result);
  if (Array.isArray(object.richText)) return object.richText.map(part => String(part.text ?? "")).join("");
  if ("text" in object) return cellValue(object.text);
  return null;
}

async function readCostFile(input: CostRevenueInput) {
  const bytes = Buffer.from(input.contentBase64, "base64");
  if (!bytes.length) fail("BAD_REQUEST", "PROJECT_OS_COST_REVENUE_FILE_EMPTY");
  if (bytes.length > MAX_FILE_BYTES) fail("BAD_REQUEST", "PROJECT_OS_COST_REVENUE_FILE_TOO_LARGE");
  const read = await readSpreadsheetSafely(bytes, "xlsx");
  if (!read.ok) fail("BAD_REQUEST", (read as { code: string }).code === "IMPORT_FILE_TOO_LARGE" ? "PROJECT_OS_IMPORT_FILE_TOO_LARGE" : "PROJECT_OS_COST_REVENUE_WORKBOOK_INVALID");
  const workbook = (read as Extract<typeof read, { ok: true }>).workbook;
  for (const sheet of workbook.worksheets) {
    const rows: unknown[][] = [];
    sheet.eachRow({ includeEmpty: true }, (row, number) => { const cells: unknown[] = []; row.eachCell({ includeEmpty: true }, (cell, column) => { cells[column - 1] = cellValue(cell.value); }); rows[number - 1] = cells; });
    const parsed = parseCostSheet(rows);
    if (parsed.ok) return { sheetName: sheet.name, parsed, fileHash: createHash("sha256").update(bytes).digest("hex") };
  }
  return fail("BAD_REQUEST", "PROJECT_OS_COST_REVENUE_SHEET_NOT_RECOGNISED");
}

type CurrentLine = typeof costRevenueLines.$inferSelect;
async function currentImport(db: Db, scope: Scope) {
  const [row] = await db.select().from(costRevenueImports).where(and(eq(costRevenueImports.tenantId, scope.tenantId), eq(costRevenueImports.projectId, scope.projectId), eq(costRevenueImports.status, "active"))).orderBy(desc(costRevenueImports.createdAt)).limit(1);
  return row ?? null;
}
const linesOf = (db: Db, scope: Scope, importId: string) => db.select().from(costRevenueLines).where(and(eq(costRevenueLines.tenantId, scope.tenantId), eq(costRevenueLines.projectId, scope.projectId), eq(costRevenueLines.importId, importId)));

async function plan(db: Db, scope: Scope, input: CostRevenueInput) {
  const file = await readCostFile(input);
  const parsed = file.parsed as Extract<ParsedCostSheet, { ok: true }>;
  const check: TotalsCheck = verifyTotals(parsed, { precastHalalas: input.approvedPrecastHalalas, nonPrecastHalalas: input.approvedNonPrecastHalalas, totalHalalas: input.approvedTotalHalalas }, { toleranceHalalas: input.toleranceHalalas, vatRateBp: input.vatRateBp });
  const wbs = await db.select({ id: wbsItems.id, code: wbsItems.code, name: wbsItems.name, parentId: wbsItems.parentId }).from(wbsItems).where(and(eq(wbsItems.tenantId, scope.tenantId), eq(wbsItems.projectId, scope.projectId)));
  const byRow = new Map(wbs.map(item => [`${item.code}\u0000${item.name}`, item] as const));
  // the section of each line breaks a tie between WBS items of the same name, by their parent (costRevenueReconcile.sectionNamesParent)
  const wbsById = new Map(wbs.map(item => [item.id, item]));
  const matched = reconcile(wbs.map(item => { const parent = item.parentId ? wbsById.get(item.parentId) : undefined; return { code: item.code, name: item.name, amount: 0, parent: parent ? { code: parent.code, name: parent.name } : null }; }), parsed.items.map(item => ({ name: item.name, cost: item.amountRaw, section: item.section })));
  const current = await currentImport(db, scope);
  const saved = current ? await linesOf(db, scope, current.id) : [];
  const { changes, missing } = diffAgainstSaved(parsed.items, saved.map(line => ({ rowKey: line.rowKey, amountHalalas: line.amountHalalas, revenueHalalas: line.revenueHalalas, state: line.state as CostLineState })));
  const lines: PreviewLine[] = parsed.items.map((item: CostItem, index) => {
    const line = matched.lines[index]!;
    const single = line.kind === "unique" ? byRow.get(`${line.candidates[0]!.code}\u0000${line.candidates[0]!.name}`) ?? null : null;
    const one = single && !line.contested ? single : null;
    return {
      reviewStatus: "ready" as ReviewStatus, reviewReason: "EXACT_NAME" as ReviewReason, proposedWbs: single ? { id: single.id, code: single.code, name: single.name } : null, overlapsWith: [] as string[],
      rowKey: item.rowKey, kind: "non_precast", sheet: file.sheetName, row: item.row, section: item.section, originalItem: item.name, unit: item.unit, quantity: item.quantity, amountHalalas: item.amountHalalas, revenueHalalas: item.revenueHalalas,
      matchStatus: line.contested ? "contested" : line.kind, matchBy: line.by, wbsItemId: one?.id ?? null, wbsCode: one?.code ?? null, wbsName: one?.name ?? null,
      candidates: line.candidates.map(candidate => ({ id: byRow.get(`${candidate.code}\u0000${candidate.name}`)?.id ?? "", code: candidate.code, name: candidate.name })),
      state: one ? "matched" : "imported", change: changes.get(item.rowKey) ?? "new", repeatedInFile: item.occurrence > 1 || parsed.items.some(other => other !== item && other.rowKey.split("#")[0] === item.rowKey.split("#")[0]),
    };
  });
  // the precast figure is ONE total (its items are not in the file): a line of its own, never matched to a WBS item, approved only by a person
  if (check.precastCell) {
    const key = "precast-total#1"; const was = saved.find(line => line.rowKey === key);
    lines.push({ rowKey: key, kind: "precast", sheet: file.sheetName, row: check.precastCell.row, section: "Precast", originalItem: "Precast (single total)", unit: null, quantity: null, amountHalalas: input.approvedPrecastHalalas, revenueHalalas: 0, matchStatus: "none", matchBy: null, wbsItemId: null, wbsCode: null, wbsName: null, candidates: [], state: "imported", reviewStatus: "pending", reviewReason: "PRECAST_MAPPING_OPEN", proposedWbs: null, overlapsWith: [], change: !was ? "new" : was.amountHalalas === input.approvedPrecastHalalas ? "duplicate" : "modified", repeatedInFile: false });
  }
  // Q-97: one status and reason per line; a line whose WBS item is the parent or a child of another line's is held back (no WBS item applied) so no money counts twice
  const tieBroken = new Set(parsed.items.filter((_, index) => matched.lines[index]!.tieBrokenBy === "section").map(item => item.rowKey));
  const reviewed = reviewLines(lines.map(line => ({ rowKey: line.rowKey, kind: line.kind, originalItem: line.originalItem, amountHalalas: line.amountHalalas, matchStatus: line.matchStatus, repeatedInFile: line.repeatedInFile, proposedWbs: line.proposedWbs, tieBrokenBy: tieBroken.has(line.rowKey) ? "section" as const : null })), wbs);
  for (const line of lines) {
    const review = reviewed.get(line.rowKey)!;
    line.reviewStatus = review.status; line.reviewReason = review.reason; line.overlapsWith = review.overlapsWith;
    if (review.reason === "PARENT_CHILD") { line.state = "imported"; line.wbsItemId = null; line.wbsCode = null; line.wbsName = null; }
  }
  const sameFileSaved = (await db.select({ id: costRevenueImports.id }).from(costRevenueImports).where(and(eq(costRevenueImports.projectId, scope.projectId), eq(costRevenueImports.fileHash, file.fileHash), eq(costRevenueImports.status, "active")))).length > 0;
  const summary = {
    items: parsed.items.length, wbsItems: wbs.length,
    new: lines.filter(line => line.change === "new").length, modified: lines.filter(line => line.change === "modified").length, duplicate: lines.filter(line => line.change === "duplicate").length,
    matched: lines.filter(line => line.state === "matched").length, exceptions: lines.filter(line => line.state === "imported").length,
    missing: missing.filter(line => line.rowKey !== "precast-total#1" || !check.precastCell).map(line => ({ rowKey: line.rowKey, amountHalalas: line.amountHalalas })),
    cumulativeRevenueHalalas: parsed.items.reduce((total, item) => total + item.revenueHalalas, 0), sheetRevenueTotalHalalas: parsed.sheetRevenueTotalHalalas,
    review: { ready: 0, needs_confirmation: 0, needs_allocation: 0, zero_amount: 0, pending: 0, ...Object.fromEntries((["ready", "needs_confirmation", "needs_allocation", "zero_amount", "pending"] as const).map(status => [status, lines.filter(line => line.reviewStatus === status).length])) } as Record<ReviewStatus, number>,
    parentChild: lines.filter(line => line.reviewReason === "PARENT_CHILD").length,
  };
  const previewHash = createHash("sha256").update(JSON.stringify({ h: file.fileHash, a: [input.approvedPrecastHalalas, input.approvedNonPrecastHalalas, input.approvedTotalHalalas], v: check.vatRateBp, t: input.toleranceHalalas ?? 0, l: lines.map(line => [line.rowKey, line.amountHalalas, line.revenueHalalas, line.wbsItemId, line.change]) })).digest("hex");
  return { file, parsed, check, lines, summary, sameFileSaved, previewHash, current, saved };
}

/** Everything the screen shows before anything is saved. Writes nothing. */
export async function previewCostRevenue(scope: Scope, input: CostRevenueInput) {
  const db = await authorize(scope, "write");
  const { file, check, lines, summary, sameFileSaved, previewHash, parsed } = await plan(db, scope, input);
  return { fileName: input.fileName, sheetName: file.sheetName, fileHash: file.fileHash, previewHash, lines, summary, check, sameFileSaved, controlCells: parsed.controlCells, statedExpectation: parsed.statedExpectation, sheetTotalHalalas: parsed.sheetTotalHalalas,
    openItems: COST_REVENUE_OPEN_ITEMS, canSave: check.ok && !sameFileSaved && check.vatRateBp !== null };
}

export async function saveCostRevenue(scope: Scope, input: CostRevenueInput & { previewHash: string }) {
  const db = await authorize(scope, "write");
  if (typeof input.vatRateBp !== "number") fail("BAD_REQUEST", "PROJECT_OS_COST_REVENUE_VAT_RATE_REQUIRED"); // Q-97: the rate is entered, never assumed
  const planned = await plan(db, scope, input);
  if (planned.previewHash !== input.previewHash) fail("CONFLICT", "PROJECT_OS_COST_REVENUE_PREVIEW_STALE"); // the file, the figures or the project's WBS changed since it was shown
  if (planned.sameFileSaved) fail("CONFLICT", "PROJECT_OS_COST_REVENUE_DUPLICATE_FILE");
  if (!planned.check.ok) fail("CONFLICT", "PROJECT_OS_COST_REVENUE_TOTALS_MISMATCH");
  const importId = randomUUID(); const now = new Date();
  const carried = new Map(planned.saved.map(line => [line.rowKey, line] as const));
  await db.transaction(async tx => {
    if (planned.current) {
      // read inside the transaction: if another save replaced or undid it since the preview, this one writes nothing
      const [still] = await tx.select({ status: costRevenueImports.status }).from(costRevenueImports).where(and(eq(costRevenueImports.id, planned.current.id), eq(costRevenueImports.tenantId, scope.tenantId))).limit(1);
      if (still?.status !== "active") fail("CONFLICT", "PROJECT_OS_COST_REVENUE_PREVIEW_STALE");
    }
    if (planned.current) await tx.update(costRevenueImports).set({ status: "replaced", updatedAt: now }).where(and(eq(costRevenueImports.id, planned.current.id), eq(costRevenueImports.tenantId, scope.tenantId)));
    await tx.insert(costRevenueImports).values({
      id: importId, tenantId: scope.tenantId, projectId: scope.projectId, fileName: input.fileName.slice(0, 255), fileHash: planned.file.fileHash, sheetName: planned.file.sheetName.slice(0, 120), status: "active",
      approvedPrecastHalalas: input.approvedPrecastHalalas, approvedNonPrecastHalalas: input.approvedNonPrecastHalalas, approvedTotalHalalas: input.approvedTotalHalalas, vatRateBp: planned.check.vatRateBp!, toleranceHalalas: input.toleranceHalalas ?? 0,
      roundingResidualHalalas: planned.check.roundingResidualHalalas, checkJson: JSON.stringify(planned.check), summaryJson: JSON.stringify(planned.summary), createdByUserId: scope.userId,
    });
    if (planned.lines.length) await tx.insert(costRevenueLines).values(planned.lines.map(line => {
      const before = line.change === "duplicate" ? carried.get(line.rowKey) : undefined; // an unchanged line keeps its approval; a modified or new one starts again
      const keep = before?.state === "approved";
      return {
        id: randomUUID(), tenantId: scope.tenantId, projectId: scope.projectId, importId, rowKey: line.rowKey, kind: line.kind, sourceSheet: line.sheet, sourceRow: line.row, section: line.section.slice(0, 255) || null, originalItem: line.originalItem.slice(0, 255),
        unit: line.unit?.slice(0, 32) ?? null, quantity: line.quantity === null ? null : String(line.quantity), amountHalalas: line.amountHalalas, revenueHalalas: line.revenueHalalas, matchStatus: line.matchStatus, matchBy: line.matchBy,
        wbsItemId: keep ? before!.wbsItemId : line.wbsItemId, changeKind: line.change, state: keep ? "approved" : line.state,
        approvedByUserId: keep ? before!.approvedByUserId : null, approvedAt: keep ? before!.approvedAt : null, approvalNote: keep ? before!.approvalNote : null, revenueApproved: keep ? before!.revenueApproved : false,
      };
    }));
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: scope.tenantId, actorUserId: scope.userId, action: "cost_revenue.imported", entityType: "cost_revenue_import", entityId: importId,
      metadata: JSON.stringify({ projectId: scope.projectId, fileName: input.fileName, fileHash: planned.file.fileHash, sheet: planned.file.sheetName, lines: planned.lines.length, summary: planned.summary, replaced: planned.current?.id ?? null }) });
  }).catch(error => { if ((error as { code?: string; cause?: { code?: string } })?.code === "23505" || (error as { cause?: { code?: string } })?.cause?.code === "23505") fail("CONFLICT", "PROJECT_OS_COST_REVENUE_DUPLICATE_FILE"); throw error; });
  return { importId, lines: planned.lines.length, summary: planned.summary };
}

/** Only the newest import can be undone. It stays as history; the one it replaced is the current one again. */
export async function undoCostRevenue(scope: Scope, importId: string) {
  const db = await authorize(scope, "write");
  const [target] = await db.select().from(costRevenueImports).where(and(eq(costRevenueImports.id, importId), eq(costRevenueImports.tenantId, scope.tenantId), eq(costRevenueImports.projectId, scope.projectId))).limit(1);
  if (!target) fail("NOT_FOUND", "PROJECT_OS_COST_REVENUE_IMPORT_NOT_FOUND");
  if (target!.status !== "active") fail("CONFLICT", "PROJECT_OS_COST_REVENUE_UNDO_NOT_CURRENT");
  const now = new Date();
  await db.transaction(async tx => {
    await tx.update(costRevenueImports).set({ status: "undone", undoneAt: now, undoneByUserId: scope.userId, updatedAt: now }).where(eq(costRevenueImports.id, importId));
    const [previous] = await tx.select().from(costRevenueImports).where(and(eq(costRevenueImports.tenantId, scope.tenantId), eq(costRevenueImports.projectId, scope.projectId), eq(costRevenueImports.status, "replaced"))).orderBy(desc(costRevenueImports.createdAt)).limit(1);
    if (previous) await tx.update(costRevenueImports).set({ status: "active", updatedAt: now }).where(eq(costRevenueImports.id, previous.id));
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: scope.tenantId, actorUserId: scope.userId, action: "cost_revenue.import_undone", entityType: "cost_revenue_import", entityId: importId, metadata: JSON.stringify({ projectId: scope.projectId, fileName: target!.fileName, restored: previous?.id ?? null }) });
  });
  return { undone: importId };
}

export type ApprovalDecision = { lineId: string; /** the WBS item chosen for an exception; null = «no WBS item», with a note */ wbsItemId: string | null; note?: string; revenue?: boolean };
/** Approve the matched lines in bulk (`allMatched`) and/or exceptions one by one. An exception needs a decision and a note: nothing is approved by default. */
export async function approveCostRevenueLines(scope: Scope, input: { importId: string; allMatched?: boolean; includeRevenue?: boolean; decisions?: ApprovalDecision[] }) {
  const db = await authorize(scope, "write");
  const current = await currentImport(db, scope);
  if (!current || current.id !== input.importId) fail("CONFLICT", "PROJECT_OS_COST_REVENUE_IMPORT_NOT_CURRENT");
  const lines = await linesOf(db, scope, current!.id); const byId = new Map(lines.map(line => [line.id, line] as const));
  const wbs = new Set((await db.select({ id: wbsItems.id }).from(wbsItems).where(and(eq(wbsItems.tenantId, scope.tenantId), eq(wbsItems.projectId, scope.projectId)))).map(item => item.id));
  const now = new Date(); let approved = 0;
  await db.transaction(async tx => {
    if (input.allMatched) {
      const ids = lines.filter(line => line.state === "matched").map(line => line.id);
      if (ids.length) { await tx.update(costRevenueLines).set({ state: "approved", approvedByUserId: scope.userId, approvedAt: now, revenueApproved: !!input.includeRevenue, updatedAt: now }).where(and(inArray(costRevenueLines.id, ids), eq(costRevenueLines.tenantId, scope.tenantId))); approved += ids.length; }
    }
    for (const decision of input.decisions ?? []) {
      const line = byId.get(decision.lineId);
      if (!line) fail("NOT_FOUND", "PROJECT_OS_COST_REVENUE_LINE_NOT_FOUND");
      if (line!.state === "approved") continue;
      const note = (decision.note ?? "").trim();
      if (line!.state === "imported" && note.length < 3) fail("BAD_REQUEST", "PROJECT_OS_COST_REVENUE_EXCEPTION_NEEDS_NOTE");
      if (decision.wbsItemId && !wbs.has(decision.wbsItemId)) fail("BAD_REQUEST", "PROJECT_OS_COST_REVENUE_WBS_NOT_IN_PROJECT");
      await tx.update(costRevenueLines).set({ state: "approved", wbsItemId: decision.wbsItemId ?? (line!.state === "matched" ? line!.wbsItemId : null), approvedByUserId: scope.userId, approvedAt: now, approvalNote: note || null, revenueApproved: !!decision.revenue, updatedAt: now }).where(and(eq(costRevenueLines.id, line!.id), eq(costRevenueLines.tenantId, scope.tenantId)));
      approved += 1;
    }
    if (approved) await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: scope.tenantId, actorUserId: scope.userId, action: "cost_revenue.lines_approved", entityType: "cost_revenue_import", entityId: current!.id, metadata: JSON.stringify({ projectId: scope.projectId, approved, allMatched: !!input.allMatched, exceptions: (input.decisions ?? []).map(decision => ({ lineId: decision.lineId, wbsItemId: decision.wbsItemId, note: decision.note ?? null })) }) });
  });
  return { approved };
}

/** What the dashboard, the report and the export read: the current import's source and date, and the three tiers apart — imported, matched, approved — with VAT shown apart. */
export async function getCostRevenueSummary(scope: Scope) {
  const db = await authorize(scope, "read");
  const current = await currentImport(db, scope);
  if (!current) return { available: false as const, reason: "NO_IMPORT" as const };
  const lines = await linesOf(db, scope, current.id);
  const wbsRows = await db.select({ id: wbsItems.id, code: wbsItems.code, name: wbsItems.name }).from(wbsItems).where(and(eq(wbsItems.tenantId, scope.tenantId), eq(wbsItems.projectId, scope.projectId)));
  const wbsById = new Map(wbsRows.map(item => [item.id, item] as const));
  const sum = (pick: (line: CurrentLine) => boolean, field: "amountHalalas" | "revenueHalalas") => lines.filter(pick).reduce((total, line) => total + Number(line[field]), 0);
  const tier = (pick: (line: CurrentLine) => boolean) => ({ precast: sum(line => pick(line) && line.kind === "precast", "amountHalalas"), nonPrecast: sum(line => pick(line) && line.kind === "non_precast", "amountHalalas"), total: sum(pick, "amountHalalas"), count: lines.filter(pick).length });
  const imported = tier(() => true); const matched = tier(line => line.state !== "imported"); const approved = tier(line => line.state === "approved");
  const vat = (halalas: number) => Math.round((halalas * current.vatRateBp) / 10_000);
  const lastApprovedAt = lines.reduce<Date | null>((latest, line) => line.approvedAt && (!latest || line.approvedAt > latest) ? line.approvedAt : latest, null);
  return {
    available: true as const,
    source: { importId: current.id, fileName: current.fileName, sheet: current.sheetName, importedAt: current.createdAt, lastApprovedAt },
    figures: { precastHalalas: Number(current.approvedPrecastHalalas), nonPrecastHalalas: Number(current.approvedNonPrecastHalalas), totalHalalas: Number(current.approvedTotalHalalas), roundingResidualHalalas: Number(current.roundingResidualHalalas) },
    vatRateBp: current.vatRateBp, vatOnFigures: vat(Number(current.approvedTotalHalalas)),
    tiers: { imported, matched, approved }, vatOnApproved: vat(approved.total),
    revenue: { imported: sum(() => true, "revenueHalalas"), approved: sum(line => line.revenueApproved, "revenueHalalas") },
    openItems: COST_REVENUE_OPEN_ITEMS,
    exceptions: lines.filter(line => line.state === "imported").length, allApproved: lines.length > 0 && lines.every(line => line.state === "approved"),
    lines: lines.sort((a, b) => a.sourceRow - b.sourceRow).map(line => ({ id: line.id, rowKey: line.rowKey, kind: line.kind, sheet: line.sourceSheet, row: line.sourceRow, section: line.section, originalItem: line.originalItem, amountHalalas: Number(line.amountHalalas), revenueHalalas: Number(line.revenueHalalas), revenueApproved: line.revenueApproved,
      matchStatus: line.matchStatus, matchBy: line.matchBy, wbs: line.wbsItemId ? wbsById.get(line.wbsItemId) ?? null : null, change: line.changeKind, state: line.state as CostLineState, approvedAt: line.approvedAt, note: line.approvalNote })),
    wbsOptions: wbsRows.map(item => ({ id: item.id, code: item.code, name: item.name })),
  };
}
