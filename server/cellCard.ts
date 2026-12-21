// One timeline for a unit (and, when asked, one of its activities): what happened to it on site, with the consultant, in quality and in the warehouse, in time order
// (work order 12, item 7). The daily reports that named it, the submittals sent for it, the inspection requests and their answers, the NCRs raised in it, the material
// issued into it, and every change of its status. Money is not shown here: a material line says what and how much, not what it cost.
import { activityItemLabel } from "../shared/activityCodes";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import {
  consultantSubmittals,
  materialIssues,
  materialMasters,
  ncrs,
  pmcActivityDefinitions,
  pmcBaselines,
  pmcBlocks,
  pmcInspectionRequestUnits,
  pmcInspectionRequests,
  pmcQcReceiptEvents,
  pmcQcReceipts,
  pmcStatusFactors,
  pmcUnitActivityHistory,
  pmcUnitActivityProgress,
  pmcUnits,
  pmcZones,
  siteDailyReportLines,
  siteDailyReports,
  users,
} from "../drizzle/schema";
import { calculateUnitProgress, effectiveStatusFactors, type PmcUnitActivityStatus } from "./domain/pmc";
import { plannedToday } from "./domain/plannedToday";
import { riyadhDay } from "./domain/stalledUnits"; // review of #578 (C, note 1): the completion day is the site's (Riyadh) day, as in the completion report
import { assertProjectWithinTenant, getDb, getTenantAccessSnapshot } from "./db";
import { assertTenantAccess } from "./domain/authorization";
import { cellsWithoutAcceptedInspection, loadTenantPolicy, openNcrNumbers } from "./qualityGate";

type Scope = { userId: number; tenantId: string; projectId: string };
export type TimelineEvent = { kind: "daily_report" | "submittal" | "inspection" | "ncr" | "material_issue" | "status_change" | "qc_receipt"; at: string; ref: string; title: string; detail: Record<string, string | number | null> };

/** A villa is named by its id, or by its number (the card's address) so the screen need not wait for the villa list first (owner's order 06-12, speed);
 * an item likewise by its id or by its code within the villa's model. */
export async function getCellCardForTenant(input: Scope & ({ unitId: string; unitNumber?: undefined } | { unitId?: undefined; unitNumber: number }) & { activityDefinitionId?: string; activityCode?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const snapshot = await getTenantAccessSnapshot({ userId: input.userId, tenantId: input.tenantId });
  if (!snapshot) throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_TENANT_ACCESS_DENIED" });
  assertTenantAccess(snapshot, { tenantId: input.tenantId, product: "PROJECT", permission: ["project.read", "project.pmc.read", "project.manage"], scope: { type: "project", id: input.projectId } });
  await assertProjectWithinTenant({ tenantId: input.tenantId, projectId: input.projectId });
  const mine = <T extends { tenantId: unknown; projectId: unknown }>(table: T) => and(eq(table.tenantId as never, input.tenantId), eq(table.projectId as never, input.projectId));

  const [unit] = await db.select({ id: pmcUnits.id, number: pmcUnits.unitNumber, modelCode: pmcUnits.modelCode, block: pmcBlocks.code, zone: pmcZones.code, phase: pmcUnits.phase, package: pmcUnits.package, isMockup: pmcUnits.isMockup }).from(pmcUnits)
    .innerJoin(pmcBlocks, eq(pmcBlocks.id, pmcUnits.blockId)).innerJoin(pmcZones, eq(pmcZones.id, pmcBlocks.zoneId)).where(and(mine(pmcUnits), input.unitId ? eq(pmcUnits.id, input.unitId) : eq(pmcUnits.unitNumber, input.unitNumber!))).limit(1);
  if (!unit) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_PMC_UNIT_NOT_FOUND" });
  const unitId = unit.id;
  let activity: { id: string; code: string; name: string } | null = null;
  if (input.activityDefinitionId || input.activityCode) {
    const [row] = await db.select({ id: pmcActivityDefinitions.id, code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name, modelCode: pmcActivityDefinitions.modelCode }).from(pmcActivityDefinitions).where(and(mine(pmcActivityDefinitions), input.activityDefinitionId ? eq(pmcActivityDefinitions.id, input.activityDefinitionId) : and(eq(pmcActivityDefinitions.code, input.activityCode!), eq(pmcActivityDefinitions.modelCode, unit.modelCode)))).limit(1);
    // an item named by its code that the villa's model does not have is the whole villa's card, as the screen did before it asked by code
    if (!row && input.activityCode) activity = null;
    else if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_PMC_ACTIVITY_NOT_FOUND" });
    else if (row.modelCode !== unit.modelCode) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_PMC_ACTIVITY_NOT_IN_UNIT_MODEL" });
    else activity = { id: row.id, code: row.code, name: row.name };
  }
  const activityOnly = <C>(column: C) => (activity ? eq(column as never, activity.id) : undefined);

  const [reportLines, submittals, requests, ncrRows, issues, history, cells, qcEvents, definitions, factorRows] = await Promise.all([
    db.select({ reportId: siteDailyReports.id, reportDate: siteDailyReports.reportDate, reportStatus: siteDailyReports.status, lineType: siteDailyReportLines.lineType, label: siteDailyReportLines.label, quantity: siteDailyReportLines.quantity, hours: siteDailyReportLines.hours, description: siteDailyReportLines.description, reportedStatus: siteDailyReportLines.reportedStatus })
      .from(siteDailyReportLines).innerJoin(siteDailyReports, eq(siteDailyReports.id, siteDailyReportLines.reportId))
      .where(and(mine(siteDailyReportLines), eq(siteDailyReportLines.pmcUnitId, unitId), activityOnly(siteDailyReportLines.pmcActivityDefinitionId), inArray(siteDailyReports.status, ["submitted", "approved"]))),
    db.select().from(consultantSubmittals).where(and(mine(consultantSubmittals), activity ? eq(consultantSubmittals.pmcActivityDefinitionId, activity.id) : undefined, or(eq(consultantSubmittals.pmcUnitId, unitId), activity ? sql`${consultantSubmittals.pmcUnitId} IS NULL` : sql`false`))),
    db.select({ id: pmcInspectionRequests.id, code: pmcInspectionRequests.requestCode, activityDefinitionId: pmcInspectionRequests.activityDefinitionId, requestedAt: pmcInspectionRequests.requestedAt, responseCode: pmcInspectionRequests.responseCode, consultant: pmcInspectionRequests.consultantLabel })
      .from(pmcInspectionRequests).innerJoin(pmcInspectionRequestUnits, eq(pmcInspectionRequestUnits.inspectionRequestId, pmcInspectionRequests.id))
      .where(and(mine(pmcInspectionRequests), eq(pmcInspectionRequestUnits.unitId, unitId), activityOnly(pmcInspectionRequests.activityDefinitionId))),
    db.select({ id: ncrs.id, number: ncrs.ncrNumber, title: ncrs.title, status: ncrs.status, createdAt: ncrs.createdAt, activityDefinitionId: ncrs.pmcActivityDefinitionId }).from(ncrs).where(and(mine(ncrs), eq(ncrs.pmcUnitId, unitId), activityOnly(ncrs.pmcActivityDefinitionId))),
    db.select({ id: materialIssues.id, issuedAt: materialIssues.issuedAt, quantity: materialIssues.issuedQuantity, code: materialMasters.code, description: materialMasters.description, unit: materialMasters.unitOfMeasure, activityDefinitionId: materialIssues.pmcActivityDefinitionId })
      .from(materialIssues).innerJoin(materialMasters, eq(materialMasters.id, materialIssues.materialId)).where(and(mine(materialIssues), eq(materialIssues.pmcUnitId, unitId), activityOnly(materialIssues.pmcActivityDefinitionId))),
    db.select({ id: pmcUnitActivityHistory.id, from: pmcUnitActivityHistory.fromStatus, to: pmcUnitActivityHistory.toStatus, changedAt: pmcUnitActivityHistory.changedAt, note: pmcUnitActivityHistory.note, activityDefinitionId: pmcUnitActivityProgress.activityDefinitionId, by: users.name })
      .from(pmcUnitActivityHistory).innerJoin(pmcUnitActivityProgress, eq(pmcUnitActivityProgress.id, pmcUnitActivityHistory.unitActivityProgressId)).leftJoin(users, eq(users.id, pmcUnitActivityHistory.changedByUserId))
      .where(and(mine(pmcUnitActivityHistory), eq(pmcUnitActivityProgress.unitId, unitId), activityOnly(pmcUnitActivityProgress.activityDefinitionId))),
    db.select({ activityDefinitionId: pmcUnitActivityProgress.activityDefinitionId, status: pmcUnitActivityProgress.status }).from(pmcUnitActivityProgress).where(and(mine(pmcUnitActivityProgress), eq(pmcUnitActivityProgress.unitId, unitId), activityOnly(pmcUnitActivityProgress.activityDefinitionId))),
    // Q-70 (4): the QC engineer's receipts of this villa's activities (received / not received, the day chosen, who) — every change, not only the last
    db.select({ id: pmcQcReceiptEvents.id, from: pmcQcReceiptEvents.fromReceived, to: pmcQcReceiptEvents.toReceived, receivedOn: pmcQcReceiptEvents.receivedOn, changedAt: pmcQcReceiptEvents.changedAt, activityDefinitionId: pmcQcReceipts.activityDefinitionId, by: users.name })
      .from(pmcQcReceiptEvents).innerJoin(pmcQcReceipts, eq(pmcQcReceipts.id, pmcQcReceiptEvents.receiptId)).leftJoin(users, eq(users.id, pmcQcReceiptEvents.changedByUserId))
      .where(and(mine(pmcQcReceiptEvents), eq(pmcQcReceipts.tenantId, input.tenantId), eq(pmcQcReceipts.unitId, unitId), activityOnly(pmcQcReceipts.activityDefinitionId))),
    // Q-70 (4): the activities of the villa's model with their weights, and the project's status factors, for the table of the villa's items and its progress
    db.select({ id: pmcActivityDefinitions.id, code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name, weightPercent: pmcActivityDefinitions.weightPercent }).from(pmcActivityDefinitions).where(and(mine(pmcActivityDefinitions), eq(pmcActivityDefinitions.modelCode, unit.modelCode))),
    db.select({ status: pmcStatusFactors.status, factor: pmcStatusFactors.factor }).from(pmcStatusFactors).where(mine(pmcStatusFactors)),
  ]);

  const definitionById = new Map(definitions.map(definition => [definition.id, definition]));
  // Q-63 (3): the baseline points of this villa's model's activities, for each item's plan today
  const baselineRows = definitions.length && !activity ? await db.select({ definitionId: pmcBaselines.activityDefinitionId, at: pmcBaselines.periodAt, percent: pmcBaselines.plannedPercent }).from(pmcBaselines).where(and(mine(pmcBaselines), inArray(pmcBaselines.activityDefinitionId, definitions.map(definition => definition.id)))) : [];
  const factors = effectiveStatusFactors(factorRows);
  const now = new Date();
  const activityLabel = (id: string | null) => { const definition = id ? definitionById.get(id) : undefined; return definition ? activityItemLabel(definition.code, definition.name) : null; };
  const events: TimelineEvent[] = [
    ...reportLines.map(line => ({ kind: "daily_report" as const, at: `${line.reportDate}T00:00:00.000Z`, ref: line.reportId, title: line.lineType, detail: { reportStatus: line.reportStatus, label: line.label, quantity: line.quantity === null ? null : Number(line.quantity), hours: line.hours === null ? null : Number(line.hours), description: line.description, reportedStatus: line.reportedStatus } })),
    ...submittals.map(row => ({ kind: "submittal" as const, at: (row.sentAt ?? row.createdAt).toISOString(), ref: row.id, title: `${row.submittalNumber} r${row.revision}`, detail: { submittalType: row.submittalType, status: row.status, replyCode: row.replyCode, repliedAt: row.repliedAt?.toISOString() ?? null } })),
    ...requests.map(row => ({ kind: "inspection" as const, at: row.requestedAt.toISOString(), ref: row.id, title: row.code, detail: { responseCode: row.responseCode, consultant: row.consultant } })),
    ...ncrRows.map(row => ({ kind: "ncr" as const, at: row.createdAt.toISOString(), ref: row.id, title: row.number, detail: { status: row.status, summary: row.title } })),
    ...issues.map(row => ({ kind: "material_issue" as const, at: row.issuedAt.toISOString(), ref: row.id, title: row.code, detail: { description: row.description, quantity: Number(row.quantity), unit: row.unit } })),
    ...history.map(row => ({ kind: "status_change" as const, at: row.changedAt.toISOString(), ref: row.id, title: `${row.from ?? "—"} → ${row.to}`, detail: { note: row.note, activityDefinitionId: row.activityDefinitionId, activity: activityLabel(row.activityDefinitionId), by: row.by } })),
    ...qcEvents.map(row => ({ kind: "qc_receipt" as const, at: row.changedAt.toISOString(), ref: row.id, title: `${row.from === null ? "—" : row.from ? "RECEIVED" : "NOT_RECEIVED"} → ${row.to ? "RECEIVED" : "NOT_RECEIVED"}`, detail: { receivedOn: row.receivedOn, activityDefinitionId: row.activityDefinitionId, activity: activityLabel(row.activityDefinitionId), by: row.by } })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300);

  const policy = await loadTenantPolicy(db, input.tenantId);
  let qc: { policy: string; accepted: boolean; ncrMode: string; heldByNcr: boolean } | null = null;
  if (activity) {
    const accepted = (await cellsWithoutAcceptedInspection(db, [{ unitId: unit.id, activityDefinitionId: activity.id }])).length === 0;
    // work order 14: "held by an NCR" = the latest answer is an accepted code, yet the cell is not accepted because an NCR is open on it and the company's rule is block
    const latest = requests.filter(request => request.activityDefinitionId === activity!.id && request.responseCode).sort((a, b) => b.requestedAt.getTime() - a.requestedAt.getTime())[0];
    const heldByNcr = !accepted && policy.ncrAcceptanceMode === "block" && Boolean(latest && policy.qcAcceptedCodes.includes(latest.responseCode!)) && (await openNcrNumbers(db, input.tenantId, [unit.id], activity.id)).length > 0;
    qc = { policy: policy.qcCompletionMode, accepted, ncrMode: policy.ncrAcceptanceMode, heldByNcr };
  }
  // Q-70 (4): the villa's items — each activity of its model with its weight, status now, the day it was completed and its QC receipt — and the villa's
  // progress by the PMC rule (a model whose weights do not total 100 gives no number, never a wrong one). Only for the whole villa, not one activity.
  let items: Array<{ code: string; name: string; weightPercent: number; status: string; completedOn: string | null; qcReceived: boolean | null; plannedPercent: number | null; actualPercent: number }> | null = null;
  let progressPercent: number | null = null;
  if (!activity) {
    const statusOf = new Map(cells.map(cell => [cell.activityDefinitionId, cell.status as PmcUnitActivityStatus]));
    const completedOn = new Map<string, string>();
    for (const row of history) if (row.to === "COMPLETE") { const day = row.changedAt.toISOString(); if (!completedOn.has(row.activityDefinitionId) || day > completedOn.get(row.activityDefinitionId)!) completedOn.set(row.activityDefinitionId, day); }
    // 04-12 15:45 (5) د: the receipt as it stands now is the receipt row itself — the very row the completion report (and its Excel file) reads — so the card and
    // the report cannot disagree; no row = no QC receipt (a historical import writes none), which the screen says next to «complete»
    const receiptRows = await db.select({ activityDefinitionId: pmcQcReceipts.activityDefinitionId, received: pmcQcReceipts.received }).from(pmcQcReceipts).where(and(mine(pmcQcReceipts), eq(pmcQcReceipts.unitId, unitId)));
    const qcNow = new Map(receiptRows.map(row => [row.activityDefinitionId, { received: row.received }]));
    items = [...definitions].sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true })).map(definition => {
      const status = statusOf.get(definition.id) ?? "NOT_STARTED";
      return { code: definition.code, name: definition.name, weightPercent: Number(definition.weightPercent), status, completedOn: status === "COMPLETE" && completedOn.has(definition.id) ? riyadhDay(new Date(completedOn.get(definition.id)!)) : null, qcReceived: qcNow.get(definition.id)?.received ?? null,
        // Q-63 (3): the plan for this item today (its baseline; null without one — never 0) against what it has actually earned (the status's credit, in %)
        plannedPercent: plannedToday(baselineRows.filter(row => row.definitionId === definition.id).map(row => ({ at: row.at, percent: Number(row.percent) })), now), actualPercent: Math.round((factors[status as PmcUnitActivityStatus] ?? 0) * 10000) / 100 };
    });
    try { progressPercent = calculateUnitProgress({ statusFactors: effectiveStatusFactors(factorRows), activities: definitions.map(definition => ({ weightPercent: Number(definition.weightPercent), status: statusOf.get(definition.id) ?? "NOT_STARTED" })) }); }
    catch { progressPercent = null; }
  }
  return {
    unit, activity, status: activity ? (cells[0]?.status ?? "NOT_STARTED") : null, qc, items, progressPercent,
    openNcrs: ncrRows.filter(row => !["closed", "cancelled"].includes(row.status)).length,
    // Q-63 (3): the numbers of the NCRs still open on this villa (or on this activity of it), so the card names them, not only counts them
    openNcrNumbers: ncrRows.filter(row => !["closed", "cancelled"].includes(row.status)).map(row => row.number).sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
    events,
  };
}

