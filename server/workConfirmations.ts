// Q-43 (P2-06), batch 2: proof of a subcontractor's work without prices (docs/proposals/subcontractor-progress.md §3–§5).
//   record   project.subcontract.progress.record — prepare a confirmation (lines: unit × activity × percent, or BOQ item × quantity), send it, cancel own
//   approve  project.commitment.manage — approve or reject (with a reason) a sent confirmation; never one this person prepared (separation of duties)
//   read     either of the above, or project.read — the replies carry NO rate, amount or contract value (none exists in these tables)
// Double claims are refused inside one transaction that locks the project row, so two sends cannot both pass: a unit × activity is never confirmed past
// 100% for one subcontract (DUPLICATE, naming the earlier confirmation) nor past 100% across subcontracts (OVER_COMPLETE); a BOQ item is never confirmed past
// its BOQ quantity across subcontracts (OVER_BOQ). Draft, sent and approved confirmations count; cancelled and rejected ones do not.
// Batch 3: a CORRECTION is a new line naming the approved line it corrects (corrects_line_id) — the same subcontract and the same unit × activity or BOQ item —
// with a negative or positive figure; the original line is never edited, and the subcontract's total for that cell may not go below zero. A HISTORICAL line
// records work approved before the platform: it is approved like any line and counts against double claims, so the same work is not claimed again (and it is
// never pulled into a certificate: the pulling batch reads the flag). A negative figure without corrects_line_id is still refused. Pulling comes later.
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { auditLogs, boqItems, pmcActivityDefinitions, pmcBlocks, pmcQcReceipts, pmcUnitActivityProgress, pmcUnits, subcontractActivityBoqLinks, subcontractCertificates, subcontractContracts, subcontractWorkConfirmationLines, subcontractWorkConfirmations } from "../drizzle/schema";
import { assertTenantAccess, holdsPermission } from "./domain/authorization";
import { eligibilityRows, type EligibilityLine } from "./domain/billingEligibility";
import { assertProjectWithinTenant, getDb, getTenantAccessSnapshot } from "./db";

const RECORD = "project.subcontract.progress.record";
const APPROVE = "project.commitment.manage";
const READ = [RECORD, APPROVE, "project.read"] as const;
const COUNTED = ["draft", "submitted", "approved"] as const;

type Scope = { userId: number; tenantId: string; projectId: string };
type LineExtras = { note?: string | null; correctsLineId?: string | null; historical?: boolean };
export type ConfirmationLine = ({ kind: "unit"; pmcUnitId: string; pmcActivityDefinitionId: string; percent: number } | { kind: "quantity"; boqItemId: string; quantity: number }) & LineExtras;
const fail = (code: "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "BAD_REQUEST", message: string) => new TRPCError({ code, message });

async function authorized(input: Scope, permission: string | readonly string[]) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const snapshot = await getTenantAccessSnapshot({ userId: input.userId, tenantId: input.tenantId });
  if (!snapshot) throw fail("FORBIDDEN", "PROJECT_OS_TENANT_ACCESS_DENIED");
  assertTenantAccess(snapshot, { tenantId: input.tenantId, product: "PROJECT", permission, scope: { type: "project", id: input.projectId } });
  await assertProjectWithinTenant({ tenantId: input.tenantId, projectId: input.projectId });
  return db;
}
type Db = Awaited<ReturnType<typeof authorized>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
const own = <T extends { tenantId: unknown; projectId: unknown }>(table: T, input: Scope) => and(eq(table.tenantId as never, input.tenantId), eq(table.projectId as never, input.projectId));

/**
 * Each correction names an APPROVED line of this project and of the same subcontract, for the same unit × activity or BOQ item; anything else (a draft or a
 * rejected line, another subcontract's line, another cell, a line of another company) is refused whole as CORRECTION_INVALID.
 */
async function assertCorrections(db: Db | Tx, input: Scope & { subcontractId: string; lines: ConfirmationLine[] }) {
  const corrections = input.lines.filter(line => line.correctsLineId);
  if (!corrections.length) return;
  const ids = Array.from(new Set(corrections.map(line => line.correctsLineId!)));
  const targets = await db.select({ id: subcontractWorkConfirmationLines.id, kind: subcontractWorkConfirmationLines.kind, unitId: subcontractWorkConfirmationLines.pmcUnitId, activityId: subcontractWorkConfirmationLines.pmcActivityDefinitionId, boqItemId: subcontractWorkConfirmationLines.boqItemId, subcontractId: subcontractWorkConfirmations.subcontractId, status: subcontractWorkConfirmations.status })
    .from(subcontractWorkConfirmationLines)
    .innerJoin(subcontractWorkConfirmations, and(eq(subcontractWorkConfirmations.id, subcontractWorkConfirmationLines.confirmationId), eq(subcontractWorkConfirmations.tenantId, subcontractWorkConfirmationLines.tenantId)))
    .where(and(own(subcontractWorkConfirmationLines, input), inArray(subcontractWorkConfirmationLines.id, ids)));
  const byId = new Map(targets.map(target => [target.id, target]));
  for (const line of corrections) {
    const target = byId.get(line.correctsLineId!);
    const sameCell = target && target.kind === line.kind && (line.kind === "unit" ? target.unitId === line.pmcUnitId && target.activityId === line.pmcActivityDefinitionId : target.boqItemId === line.boqItemId);
    if (!target || target.status !== "approved" || target.subcontractId !== input.subcontractId || !sameCell) throw fail("BAD_REQUEST", "PROJECT_OS_WORK_CONFIRMATION_CORRECTION_INVALID");
  }
}

/** Every unit, activity, BOQ item and the subcontract named must be this project's; a line's figure must be in range. */
async function assertReferences(db: Db | Tx, input: Scope & { subcontractId: string; lines: ConfirmationLine[] }) {
  if (!input.lines.length) throw fail("BAD_REQUEST", "PROJECT_OS_WORK_CONFIRMATION_LINES_REQUIRED");
  const [contract] = await db.select({ id: subcontractContracts.id }).from(subcontractContracts).where(and(eq(subcontractContracts.id, input.subcontractId), own(subcontractContracts, input))).limit(1);
  if (!contract) throw fail("NOT_FOUND", "PROJECT_OS_SUBCONTRACT_NOT_FOUND");
  const units = input.lines.flatMap(line => (line.kind === "unit" ? [line] : [])); const quantities = input.lines.flatMap(line => (line.kind === "quantity" ? [line] : []));
  // a plain line claims work (above zero); a correction may take work back (below zero) but is never zero, and never beyond 100% either way
  const plainUnit = (line: { percent: number; correctsLineId?: string | null }) => (line.correctsLineId ? line.percent !== 0 && line.percent >= -100 && line.percent <= 100 : line.percent > 0 && line.percent <= 100);
  const plainQuantity = (line: { quantity: number; correctsLineId?: string | null }) => Number.isFinite(line.quantity) && (line.correctsLineId ? line.quantity !== 0 : line.quantity > 0);
  if (units.some(line => !plainUnit(line)) || quantities.some(line => !plainQuantity(line))) throw fail("BAD_REQUEST", "PROJECT_OS_WORK_CONFIRMATION_LINE_INVALID");
  await assertCorrections(db, input);
  const unitIds = Array.from(new Set(units.map(line => line.pmcUnitId))); const activityIds = Array.from(new Set(units.map(line => line.pmcActivityDefinitionId))); const boqIds = Array.from(new Set(quantities.map(line => line.boqItemId)));
  if (unitIds.length && (await db.select({ id: pmcUnits.id }).from(pmcUnits).where(and(own(pmcUnits, input), inArray(pmcUnits.id, unitIds)))).length !== unitIds.length) throw fail("NOT_FOUND", "PROJECT_OS_PMC_UNIT_NOT_FOUND");
  if (activityIds.length && (await db.select({ id: pmcActivityDefinitions.id }).from(pmcActivityDefinitions).where(and(own(pmcActivityDefinitions, input), inArray(pmcActivityDefinitions.id, activityIds)))).length !== activityIds.length) throw fail("NOT_FOUND", "PROJECT_OS_PMC_ACTIVITY_NOT_FOUND");
  if (boqIds.length && (await db.select({ id: boqItems.id }).from(boqItems).where(and(own(boqItems, input), inArray(boqItems.id, boqIds)))).length !== boqIds.length) throw fail("NOT_FOUND", "PROJECT_OS_WORK_CONFIRMATION_BOQ_NOT_FOUND");
}

/** The caps, read under the project lock: what the counted confirmations of this project already claim, plus these lines. */
async function assertCaps(tx: Tx, input: Scope & { subcontractId: string; lines: ConfirmationLine[]; excludeConfirmationId?: string }) {
  await tx.execute(sql`SELECT id FROM projects WHERE id = ${input.projectId} AND tenant_id = ${input.tenantId} FOR UPDATE`);
  const counted = and(own(subcontractWorkConfirmations, input), inArray(subcontractWorkConfirmations.status, [...COUNTED]), input.excludeConfirmationId ? ne(subcontractWorkConfirmations.id, input.excludeConfirmationId) : undefined);
  const existing = await tx.select({
    subcontractId: subcontractWorkConfirmations.subcontractId, status: subcontractWorkConfirmations.status, kind: subcontractWorkConfirmationLines.kind,
    unitId: subcontractWorkConfirmationLines.pmcUnitId, activityId: subcontractWorkConfirmationLines.pmcActivityDefinitionId, percent: subcontractWorkConfirmationLines.percent,
    boqItemId: subcontractWorkConfirmationLines.boqItemId, quantity: subcontractWorkConfirmationLines.quantity,
  }).from(subcontractWorkConfirmationLines)
    .innerJoin(subcontractWorkConfirmations, and(eq(subcontractWorkConfirmations.id, subcontractWorkConfirmationLines.confirmationId), eq(subcontractWorkConfirmations.tenantId, subcontractWorkConfirmationLines.tenantId)))
    .where(counted);
  // Two sums per cell and BOQ item (review of #449). The CAPS (DUPLICATE, OVER_COMPLETE, OVER_BOQ) count a negative correction only once it is APPROVED:
  // a correction still in draft or sent may be cancelled or rejected, and if it had freed room a new claim would pass and leave the cell over 100% after
  // it went. The FLOOR (BELOW_ZERO) counts every correction, pending ones too, so the same work is not taken back twice. A positive line counts in both.
  const mine = new Map<string, number>(); const mineFloor = new Map<string, number>(); const all = new Map<string, number>(); const boq = new Map<string, number>(); const mineBoqFloor = new Map<string, number>();
  const bump = (map: Map<string, number>, key: string, value: number) => map.set(key, (map.get(key) ?? 0) + value);
  const add = (subcontractId: string, approved: boolean, line: { kind: string; unitId?: string | null; activityId?: string | null; percent?: number; boqItemId?: string | null; quantity?: number }) => {
    const ours = subcontractId === input.subcontractId;
    if (line.kind === "unit") {
      const cell = `${line.unitId}|${line.activityId}`; const value = line.percent ?? 0; const toCap = value >= 0 || approved;
      if (toCap) bump(all, cell, value);
      if (ours) { bump(mineFloor, cell, value); if (toCap) bump(mine, cell, value); }
    } else if (line.boqItemId) {
      const value = line.quantity ?? 0; const toCap = value >= 0 || approved;
      if (toCap) bump(boq, line.boqItemId, value);
      if (ours) bump(mineBoqFloor, line.boqItemId, value);
    }
  };
  for (const row of existing) add(row.subcontractId, row.status === "approved", { kind: row.kind, unitId: row.unitId, activityId: row.activityId, percent: Number(row.percent ?? 0), boqItemId: row.boqItemId, quantity: Number(row.quantity ?? 0) });
  // the lines being written or moved are not approved yet: their negative figures free no room under the caps
  for (const line of input.lines) add(input.subcontractId, false, line.kind === "unit" ? { kind: "unit", unitId: line.pmcUnitId, activityId: line.pmcActivityDefinitionId, percent: line.percent } : { kind: "quantity", boqItemId: line.boqItemId, quantity: line.quantity });
  const over = (value: number, cap: number) => value > cap + 1e-9;
  for (const total of Array.from(mine.values())) if (over(total, 100)) throw fail("CONFLICT", "PROJECT_OS_WORK_CONFIRMATION_DUPLICATE");
  // a correction takes back at most what this subcontract has: its total for a cell or a BOQ item, with every pending correction, never goes below zero
  if (Array.from(mineFloor.values()).some(total => total < -1e-9) || Array.from(mineBoqFloor.values()).some(total => total < -1e-9)) throw fail("CONFLICT", "PROJECT_OS_WORK_CONFIRMATION_CORRECTION_BELOW_ZERO");
  for (const [, total] of Array.from(all)) if (over(total, 100)) throw fail("CONFLICT", "PROJECT_OS_WORK_CONFIRMATION_OVER_COMPLETE");
  if (boq.size) {
    const caps = await tx.select({ id: boqItems.id, quantity: boqItems.quantity }).from(boqItems).where(and(own(boqItems, input), inArray(boqItems.id, Array.from(boq.keys()))));
    for (const cap of caps) if (over(boq.get(cap.id) ?? 0, Number(cap.quantity))) throw fail("CONFLICT", "PROJECT_OS_WORK_CONFIRMATION_OVER_BOQ");
  }
}

const lineRows = (input: Scope, confirmationId: string, lines: ConfirmationLine[]) => lines.map(line => ({
  id: crypto.randomUUID(), tenantId: input.tenantId, projectId: input.projectId, confirmationId, kind: line.kind, note: line.note?.trim() || null, correctsLineId: line.correctsLineId ?? null, historical: line.historical === true,
  ...(line.kind === "unit" ? { pmcUnitId: line.pmcUnitId, pmcActivityDefinitionId: line.pmcActivityDefinitionId, percent: line.percent.toFixed(3) } : { boqItemId: line.boqItemId, quantity: line.quantity.toFixed(3) }),
}));
const audit = (tx: Tx, input: Scope, action: string, id: string, metadata: Record<string, unknown>) =>
  tx.insert(auditLogs).values({ id: crypto.randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action, entityType: "work_confirmation", entityId: id, metadata: JSON.stringify({ projectId: input.projectId, ...metadata }) });

export async function createWorkConfirmation(input: Scope & { subcontractId: string; confirmationNumber: string; periodStart: string; periodEnd: string; note?: string | null; lines: ConfirmationLine[] }) {
  const db = await authorized(input, RECORD);
  if (input.periodEnd < input.periodStart) throw fail("BAD_REQUEST", "PROJECT_OS_WORK_CONFIRMATION_PERIOD_INVALID");
  await assertReferences(db, input);
  const [same] = await db.select({ id: subcontractWorkConfirmations.id }).from(subcontractWorkConfirmations).where(and(own(subcontractWorkConfirmations, input), eq(subcontractWorkConfirmations.confirmationNumber, input.confirmationNumber))).limit(1);
  if (same) throw fail("CONFLICT", "PROJECT_OS_WORK_CONFIRMATION_NUMBER_EXISTS");
  const id = crypto.randomUUID();
  await db.transaction(async tx => {
    await assertCaps(tx, input);
    await tx.insert(subcontractWorkConfirmations).values({ id, tenantId: input.tenantId, projectId: input.projectId, subcontractId: input.subcontractId, confirmationNumber: input.confirmationNumber, periodStart: input.periodStart, periodEnd: input.periodEnd, note: input.note?.trim() || null, preparedByUserId: input.userId });
    await tx.insert(subcontractWorkConfirmationLines).values(lineRows(input, id, input.lines));
    await audit(tx, input, "work_confirmation.created", id, { subcontractId: input.subcontractId, number: input.confirmationNumber, lines: input.lines.length });
  });
  return { id, status: "draft" as const };
}

/** The confirmation and its lines, locked, of this project only. */
async function loadConfirmation(tx: Tx, input: Scope & { confirmationId: string }) {
  await tx.execute(sql`SELECT id FROM subcontract_work_confirmations WHERE id = ${input.confirmationId} AND tenant_id = ${input.tenantId} FOR UPDATE`);
  const [row] = await tx.select().from(subcontractWorkConfirmations).where(and(eq(subcontractWorkConfirmations.id, input.confirmationId), own(subcontractWorkConfirmations, input))).limit(1);
  if (!row) throw fail("NOT_FOUND", "PROJECT_OS_WORK_CONFIRMATION_NOT_FOUND");
  const lines = await tx.select().from(subcontractWorkConfirmationLines).where(and(eq(subcontractWorkConfirmationLines.confirmationId, row.id), own(subcontractWorkConfirmationLines, input)));
  const asInput = lines.map((line): ConfirmationLine => ({ ...(line.kind === "unit" ? { kind: "unit" as const, pmcUnitId: line.pmcUnitId!, pmcActivityDefinitionId: line.pmcActivityDefinitionId!, percent: Number(line.percent) } : { kind: "quantity" as const, boqItemId: line.boqItemId!, quantity: Number(line.quantity) }), correctsLineId: line.correctsLineId, historical: line.historical }));
  return { row, lines: asInput };
}

/** draft → submitted (the preparer); submitted → approved | rejected (a commitments manager who did not prepare it); draft | submitted → cancelled (the preparer or a commitments manager). */
export async function transitionWorkConfirmation(input: Scope & { confirmationId: string; nextStatus: "submitted" | "approved" | "rejected" | "cancelled"; reason?: string | null }) {
  const db = await authorized(input, input.nextStatus === "approved" || input.nextStatus === "rejected" ? APPROVE : [RECORD, APPROVE]);
  if (input.nextStatus === "rejected" && !input.reason?.trim()) throw fail("BAD_REQUEST", "PROJECT_OS_WORK_CONFIRMATION_REASON_REQUIRED");
  const snapshot = (await getTenantAccessSnapshot({ userId: input.userId, tenantId: input.tenantId }))!;
  const approver = holdsPermission(snapshot, APPROVE, { type: "project", id: input.projectId }); // Q-80 (2): honours a denial on this project
  return db.transaction(async tx => {
    const { row, lines } = await loadConfirmation(tx, input);
    const allowed = { submitted: ["draft"], approved: ["submitted"], rejected: ["submitted"], cancelled: ["draft", "submitted"] }[input.nextStatus];
    if (!allowed.includes(row.status)) throw fail("CONFLICT", "PROJECT_OS_WORK_CONFIRMATION_TRANSITION_INVALID");
    const preparer = row.preparedByUserId === input.userId;
    if (input.nextStatus === "submitted" && !preparer) throw fail("FORBIDDEN", "PROJECT_OS_PERMISSION_DENIED");
    if (input.nextStatus === "cancelled" && !preparer && !approver) throw fail("FORBIDDEN", "PROJECT_OS_PERMISSION_DENIED");
    if ((input.nextStatus === "approved" || input.nextStatus === "rejected") && preparer) throw fail("FORBIDDEN", "PROJECT_OS_WORK_CONFIRMATION_SELF_APPROVAL");
    if (input.nextStatus === "submitted" || input.nextStatus === "approved") await assertCaps(tx, { ...input, subcontractId: row.subcontractId, lines, excludeConfirmationId: row.id });
    const reviewed = input.nextStatus === "approved" || input.nextStatus === "rejected";
    await tx.update(subcontractWorkConfirmations).set({
      status: input.nextStatus, ...(input.nextStatus === "submitted" ? { submittedAt: new Date() } : {}),
      ...(reviewed ? { reviewedByUserId: input.userId, reviewedAt: new Date(), rejectionReason: input.nextStatus === "rejected" ? input.reason!.trim() : null } : {}),
    }).where(and(eq(subcontractWorkConfirmations.id, row.id), own(subcontractWorkConfirmations, input)));
    await audit(tx, input, `work_confirmation.${input.nextStatus}`, row.id, { from: row.status, reason: input.reason?.trim() || null });
    return { id: row.id, status: input.nextStatus };
  });
}

/** The project's confirmations with their lines, named by unit, activity and BOQ item. No rate, amount or contract value is read or returned. */
export async function listWorkConfirmations(input: Scope & { subcontractId?: string }) {
  const db = await authorized(input, READ);
  const headers = await db.select({
    id: subcontractWorkConfirmations.id, number: subcontractWorkConfirmations.confirmationNumber, subcontractId: subcontractWorkConfirmations.subcontractId, subcontractCode: subcontractContracts.code,
    subcontractorName: subcontractContracts.subcontractorName, periodStart: subcontractWorkConfirmations.periodStart, periodEnd: subcontractWorkConfirmations.periodEnd, status: subcontractWorkConfirmations.status,
    rejectionReason: subcontractWorkConfirmations.rejectionReason, note: subcontractWorkConfirmations.note, preparedByUserId: subcontractWorkConfirmations.preparedByUserId, reviewedByUserId: subcontractWorkConfirmations.reviewedByUserId,
    // Q-43 batch 5: the certificate it was pulled into (an id, no money) — the screen offers only what is not pulled yet
    certificateId: subcontractWorkConfirmations.certificateId,
  }).from(subcontractWorkConfirmations)
    .innerJoin(subcontractContracts, and(eq(subcontractContracts.id, subcontractWorkConfirmations.subcontractId), eq(subcontractContracts.tenantId, subcontractWorkConfirmations.tenantId)))
    .where(and(own(subcontractWorkConfirmations, input), input.subcontractId ? eq(subcontractWorkConfirmations.subcontractId, input.subcontractId) : undefined))
    .orderBy(desc(subcontractWorkConfirmations.createdAt));
  if (!headers.length) return [];
  const lines = await db.select({
    id: subcontractWorkConfirmationLines.id, confirmationId: subcontractWorkConfirmationLines.confirmationId, kind: subcontractWorkConfirmationLines.kind, percent: subcontractWorkConfirmationLines.percent,
    quantity: subcontractWorkConfirmationLines.quantity, note: subcontractWorkConfirmationLines.note, correctsLineId: subcontractWorkConfirmationLines.correctsLineId, historical: subcontractWorkConfirmationLines.historical, unitNumber: pmcUnits.unitNumber, activityCode: pmcActivityDefinitions.code, activityName: pmcActivityDefinitions.name,
    boqCode: boqItems.code, unitOfMeasure: boqItems.unitOfMeasure,
    unitId: subcontractWorkConfirmationLines.pmcUnitId, activityId: subcontractWorkConfirmationLines.pmcActivityDefinitionId, boqItemId: subcontractWorkConfirmationLines.boqItemId,
  }).from(subcontractWorkConfirmationLines)
    .leftJoin(pmcUnits, and(eq(pmcUnits.id, subcontractWorkConfirmationLines.pmcUnitId), eq(pmcUnits.tenantId, subcontractWorkConfirmationLines.tenantId)))
    .leftJoin(pmcActivityDefinitions, and(eq(pmcActivityDefinitions.id, subcontractWorkConfirmationLines.pmcActivityDefinitionId), eq(pmcActivityDefinitions.tenantId, subcontractWorkConfirmationLines.tenantId)))
    .leftJoin(boqItems, and(eq(boqItems.id, subcontractWorkConfirmationLines.boqItemId), eq(boqItems.tenantId, subcontractWorkConfirmationLines.tenantId)))
    .where(and(own(subcontractWorkConfirmationLines, input), inArray(subcontractWorkConfirmationLines.confirmationId, headers.map(header => header.id))))
    .orderBy(asc(pmcUnits.unitNumber), asc(boqItems.code));
  // Batch 4b (proposal §5.4, decision 5: a warning, never a block): for the approver, each line carries what this subcontract already has APPROVED for the
  // same cell or BOQ item outside this confirmation, and — for a unit line that takes it to 100% — whether the site cell is COMPLETE and QC has received it
  const approved = await db.select({
    subcontractId: subcontractWorkConfirmations.subcontractId, confirmationId: subcontractWorkConfirmationLines.confirmationId, kind: subcontractWorkConfirmationLines.kind,
    unitId: subcontractWorkConfirmationLines.pmcUnitId, activityId: subcontractWorkConfirmationLines.pmcActivityDefinitionId, boqItemId: subcontractWorkConfirmationLines.boqItemId,
    percent: subcontractWorkConfirmationLines.percent, quantity: subcontractWorkConfirmationLines.quantity,
  }).from(subcontractWorkConfirmationLines)
    .innerJoin(subcontractWorkConfirmations, and(eq(subcontractWorkConfirmations.id, subcontractWorkConfirmationLines.confirmationId), eq(subcontractWorkConfirmations.tenantId, subcontractWorkConfirmationLines.tenantId)))
    .where(and(own(subcontractWorkConfirmationLines, input), eq(subcontractWorkConfirmations.status, "approved")));
  const cellOf = (line: { kind: string; unitId: string | null; activityId: string | null; boqItemId: string | null }) => (line.kind === "unit" ? `u|${line.unitId}|${line.activityId}` : `q|${line.boqItemId}`);
  const unitIds = Array.from(new Set(lines.map(line => line.unitId).filter((id): id is string => Boolean(id))));
  const [site, qc] = unitIds.length ? await Promise.all([
    db.select({ unitId: pmcUnitActivityProgress.unitId, activityId: pmcUnitActivityProgress.activityDefinitionId, status: pmcUnitActivityProgress.status }).from(pmcUnitActivityProgress).where(and(own(pmcUnitActivityProgress, input), inArray(pmcUnitActivityProgress.unitId, unitIds))),
    db.select({ unitId: pmcQcReceipts.unitId, activityId: pmcQcReceipts.activityDefinitionId, received: pmcQcReceipts.received }).from(pmcQcReceipts).where(and(own(pmcQcReceipts, input), inArray(pmcQcReceipts.unitId, unitIds))),
  ]) : [[], []];
  const siteOf = new Map(site.map(row => [`${row.unitId}|${row.activityId}`, row.status]));
  const qcOf = new Map(qc.map(row => [`${row.unitId}|${row.activityId}`, row.received]));
  return headers.map(header => ({
    ...header,
    lines: lines.filter(line => line.confirmationId === header.id).map(({ confirmationId, percent, quantity, unitId, activityId, boqItemId, ...line }) => {
      const cell = cellOf({ kind: line.kind, unitId, activityId, boqItemId });
      const previousApproved = Math.round(approved.filter(row => row.subcontractId === header.subcontractId && row.confirmationId !== confirmationId && cellOf(row) === cell).reduce((sum, row) => sum + Number((line.kind === "unit" ? row.percent : row.quantity) ?? 0), 0) * 1000) / 1000;
      const value = Number((line.kind === "unit" ? percent : quantity) ?? 0);
      const siteStatus = line.kind === "unit" ? siteOf.get(`${unitId}|${activityId}`) ?? null : null;
      const qcReceived = line.kind === "unit" ? qcOf.get(`${unitId}|${activityId}`) ?? null : null;
      const warnings: Array<"SITE_NOT_COMPLETE" | "QC_NOT_RECEIVED"> = [];
      if (line.kind === "unit" && header.status !== "approved" && previousApproved + value >= 100 - 1e-9) {
        if (siteStatus !== "COMPLETE") warnings.push("SITE_NOT_COMPLETE");
        if (qcReceived !== true) warnings.push("QC_NOT_RECEIVED");
      }
      return { ...line, percent: percent === null ? null : Number(percent), quantity: quantity === null ? null : Number(quantity), previousApproved, siteStatus, qcReceived, warnings };
    }),
  }));
}

/**
 * Batch 4 (the preparation screen): what a person who prepares or approves a confirmation picks from — the project's subcontracts (code, subcontractor, title,
 * status), its PMC activities and units, and its BOQ items (code, description, unit of measure, quantity). NO rate, amount or contract value: the screen is
 * for the site engineer, who holds no money permission, and the subcontract list the commercial screens use carries the contract value.
 */
export async function workConfirmationOptions(input: Scope) {
  const db = await authorized(input, [RECORD, APPROVE]);
  const [subcontracts, activities, units, items] = await Promise.all([
    db.select({ id: subcontractContracts.id, code: subcontractContracts.code, title: subcontractContracts.title, subcontractorName: subcontractContracts.subcontractorName, status: subcontractContracts.status })
      .from(subcontractContracts).where(own(subcontractContracts, input)).orderBy(asc(subcontractContracts.code)),
    db.select({ id: pmcActivityDefinitions.id, modelCode: pmcActivityDefinitions.modelCode, code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name, nameEn: pmcActivityDefinitions.nameEn })
      .from(pmcActivityDefinitions).where(own(pmcActivityDefinitions, input)).orderBy(asc(pmcActivityDefinitions.modelCode), asc(pmcActivityDefinitions.code)),
    db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, modelCode: pmcUnits.modelCode, blockCode: pmcBlocks.code })
      .from(pmcUnits).leftJoin(pmcBlocks, and(eq(pmcBlocks.id, pmcUnits.blockId), eq(pmcBlocks.tenantId, pmcUnits.tenantId))).where(own(pmcUnits, input)).orderBy(asc(pmcBlocks.code), asc(pmcUnits.unitNumber)),
    db.select({ id: boqItems.id, code: boqItems.code, description: boqItems.description, unitOfMeasure: boqItems.unitOfMeasure, quantity: boqItems.quantity })
      .from(boqItems).where(own(boqItems, input)).orderBy(asc(boqItems.code)),
  ]);
  return { subcontracts, activities, units, boqItems: items.map(item => ({ ...item, quantity: Number(item.quantity) })) };
}

// ---- Q-43 batch 6: pricing a unit line (G45, option (b)) — per subcontract, an activity → the BOQ item it is paid under and its quantity in one villa

export type ActivityBoqLink = { pmcActivityDefinitionId: string; boqItemId: string; quantityPerUnit: number };

/** The links of one subcontract (the commitment manager's view: BOQ items and quantities, no rate — the rate stays on the BOQ item). */
export async function listActivityBoqLinks(input: Scope & { subcontractId: string }) {
  const db = await authorized(input, APPROVE);
  const rows = await db.select().from(subcontractActivityBoqLinks).where(and(own(subcontractActivityBoqLinks, input), eq(subcontractActivityBoqLinks.subcontractId, input.subcontractId)));
  return rows.map(row => ({ id: row.id, pmcActivityDefinitionId: row.pmcActivityDefinitionId, boqItemId: row.boqItemId, quantityPerUnit: Number(row.quantityPerUnit) }));
}

/**
 * Sets the links of a subcontract — the whole set each time (a link left out is removed), in one transaction with one audit row carrying before and after.
 * The subcontract, every activity and every BOQ item must be of this project; an activity appears once; a quantity is positive.
 */
export async function setActivityBoqLinks(input: Scope & { subcontractId: string; links: ActivityBoqLink[] }) {
  const db = await authorized(input, APPROVE);
  const activityIds = input.links.map(link => link.pmcActivityDefinitionId);
  if (new Set(activityIds).size !== activityIds.length || input.links.some(link => !(Number.isFinite(link.quantityPerUnit) && Number(link.quantityPerUnit.toFixed(3)) > 0))) throw fail("BAD_REQUEST", "PROJECT_OS_ACTIVITY_BOQ_LINKS_INVALID");
  const [subcontract] = await db.select({ id: subcontractContracts.id }).from(subcontractContracts).where(and(eq(subcontractContracts.id, input.subcontractId), own(subcontractContracts, input))).limit(1);
  if (!subcontract) throw fail("NOT_FOUND", "PROJECT_OS_SUBCONTRACT_NOT_FOUND");
  if (activityIds.length) {
    const activities = await db.select({ id: pmcActivityDefinitions.id }).from(pmcActivityDefinitions).where(and(own(pmcActivityDefinitions, input), inArray(pmcActivityDefinitions.id, activityIds)));
    const boqIds = Array.from(new Set(input.links.map(link => link.boqItemId)));
    const items = await db.select({ id: boqItems.id }).from(boqItems).where(and(own(boqItems, input), inArray(boqItems.id, boqIds)));
    if (activities.length !== activityIds.length || items.length !== boqIds.length) throw fail("NOT_FOUND", "PROJECT_OS_ACTIVITY_BOQ_LINKS_INVALID");
  }
  await db.transaction(async tx => {
    // the subcontract is locked first (the lock a certificate takes too): two saves of the same set run one after the other, the second replaces
    // the first instead of colliding on the unique (subcontract, activity) and leaking the raw statement; «before» is then exactly what is replaced
    await tx.execute(sql`SELECT id FROM subcontract_contracts WHERE id = ${input.subcontractId} AND tenant_id = ${input.tenantId} FOR UPDATE`);
    const before = await tx.select().from(subcontractActivityBoqLinks).where(and(own(subcontractActivityBoqLinks, input), eq(subcontractActivityBoqLinks.subcontractId, input.subcontractId)));
    await tx.delete(subcontractActivityBoqLinks).where(and(own(subcontractActivityBoqLinks, input), eq(subcontractActivityBoqLinks.subcontractId, input.subcontractId)));
    if (input.links.length) await tx.insert(subcontractActivityBoqLinks).values(input.links.map(link => ({
      id: crypto.randomUUID(), tenantId: input.tenantId, projectId: input.projectId, subcontractId: input.subcontractId, pmcActivityDefinitionId: link.pmcActivityDefinitionId,
      boqItemId: link.boqItemId, quantityPerUnit: link.quantityPerUnit.toFixed(3), createdByUserId: input.userId,
    })));
    await tx.insert(auditLogs).values({
      id: crypto.randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "project.subcontract_activity_boq_links_set", entityType: "subcontract_contract", entityId: input.subcontractId,
      metadata: JSON.stringify({ projectId: input.projectId, before: before.map(row => ({ pmcActivityDefinitionId: row.pmcActivityDefinitionId, boqItemId: row.boqItemId, quantityPerUnit: Number(row.quantityPerUnit) })), after: input.links }),
    });
  });
  return { subcontractId: input.subcontractId, links: input.links.length };
}

// ---- Q-92: billing eligibility per villa × activity and per BOQ item — approved, billed, remaining, and a warning before the same work is billed again

/**
 * For one subcontract of this project: every cell its confirmations name, with what is approved, what a certificate already holds (cancelled ones do not
 * count), what is still pending, and remaining = approved − billed (server/domain/billingEligibility.ts). Read by whoever reads confirmations; percentages
 * and quantities only — no rate, amount or contract value, and a certificate is named by its number and status alone.
 */
export async function billingEligibility(input: Scope & { subcontractId: string }) {
  const db = await authorized(input, READ);
  const [contract] = await db.select({ id: subcontractContracts.id }).from(subcontractContracts).where(and(eq(subcontractContracts.id, input.subcontractId), own(subcontractContracts, input))).limit(1);
  if (!contract) throw fail("NOT_FOUND", "PROJECT_OS_SUBCONTRACT_NOT_FOUND");
  const rows = await db.select({
    kind: subcontractWorkConfirmationLines.kind, unitId: subcontractWorkConfirmationLines.pmcUnitId, activityId: subcontractWorkConfirmationLines.pmcActivityDefinitionId, boqItemId: subcontractWorkConfirmationLines.boqItemId,
    percent: subcontractWorkConfirmationLines.percent, quantity: subcontractWorkConfirmationLines.quantity, historical: subcontractWorkConfirmationLines.historical,
    confirmationId: subcontractWorkConfirmations.id, confirmationNumber: subcontractWorkConfirmations.confirmationNumber, status: subcontractWorkConfirmations.status,
    certificateNumber: subcontractCertificates.certificateNumber, certificateStatus: subcontractCertificates.status,
  }).from(subcontractWorkConfirmationLines)
    .innerJoin(subcontractWorkConfirmations, and(eq(subcontractWorkConfirmations.id, subcontractWorkConfirmationLines.confirmationId), eq(subcontractWorkConfirmations.tenantId, subcontractWorkConfirmationLines.tenantId)))
    .leftJoin(subcontractCertificates, and(eq(subcontractCertificates.id, subcontractWorkConfirmations.certificateId), eq(subcontractCertificates.tenantId, subcontractWorkConfirmations.tenantId), eq(subcontractCertificates.projectId, subcontractWorkConfirmations.projectId)))
    .where(and(own(subcontractWorkConfirmationLines, input), eq(subcontractWorkConfirmations.subcontractId, input.subcontractId)));
  const lines: EligibilityLine[] = rows.map(row => ({
    kind: row.kind, cell: row.kind === "unit" ? `${row.unitId}|${row.activityId}` : row.boqItemId!, confirmationId: row.confirmationId, confirmationNumber: row.confirmationNumber, status: row.status,
    historical: row.historical, value: Number((row.kind === "unit" ? row.percent : row.quantity) ?? 0), certificateNumber: row.certificateNumber ?? null, certificateStatus: row.certificateStatus ?? null,
  }));
  const computed = eligibilityRows(lines);
  const unitIds = Array.from(new Set(rows.map(row => row.unitId).filter((id): id is string => Boolean(id))));
  const activityIds = Array.from(new Set(rows.map(row => row.activityId).filter((id): id is string => Boolean(id))));
  const boqIds = Array.from(new Set(rows.map(row => row.boqItemId).filter((id): id is string => Boolean(id))));
  const [units, activities, items] = await Promise.all([
    unitIds.length ? db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, blockCode: pmcBlocks.code }).from(pmcUnits).leftJoin(pmcBlocks, and(eq(pmcBlocks.id, pmcUnits.blockId), eq(pmcBlocks.tenantId, pmcUnits.tenantId))).where(and(own(pmcUnits, input), inArray(pmcUnits.id, unitIds))) : [],
    activityIds.length ? db.select({ id: pmcActivityDefinitions.id, code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name, nameEn: pmcActivityDefinitions.nameEn }).from(pmcActivityDefinitions).where(and(own(pmcActivityDefinitions, input), inArray(pmcActivityDefinitions.id, activityIds))) : [],
    boqIds.length ? db.select({ id: boqItems.id, code: boqItems.code, description: boqItems.description, unitOfMeasure: boqItems.unitOfMeasure }).from(boqItems).where(and(own(boqItems, input), inArray(boqItems.id, boqIds))) : [],
  ]);
  const unitOf = new Map(units.map(unit => [unit.id, unit])); const activityOf = new Map(activities.map(activity => [activity.id, activity])); const itemOf = new Map(items.map(item => [item.id, item]));
  const villas = computed.filter(row => row.kind === "unit").map(({ cell, kind: _kind, ...row }) => {
    const [unitId, activityId] = cell.split("|"); const unit = unitOf.get(unitId!); const activity = activityOf.get(activityId!);
    return { unitId: unitId!, activityId: activityId!, unitNumber: unit?.unitNumber ?? null, blockCode: unit?.blockCode ?? null, activityCode: activity?.code ?? null, activityName: activity?.name ?? null, activityNameEn: activity?.nameEn ?? null, ...row };
  }).sort((a, b) => String(a.unitNumber).localeCompare(String(b.unitNumber), undefined, { numeric: true }) || String(a.activityCode).localeCompare(String(b.activityCode)));
  const boqLines = computed.filter(row => row.kind === "quantity").map(({ cell, kind: _kind, ...row }) => {
    const item = itemOf.get(cell);
    return { boqItemId: cell, boqCode: item?.code ?? null, description: item?.description ?? null, unitOfMeasure: item?.unitOfMeasure ?? null, ...row };
  }).sort((a, b) => String(a.boqCode).localeCompare(String(b.boqCode)));
  return { subcontractId: input.subcontractId, villas, items: boqLines, repeats: villas.filter(row => row.repeat).length + boqLines.filter(row => row.repeat).length };
}
