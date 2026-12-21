// Owner's order 2026-12-20: «تقرير أوزان بنود المشروع» — the project's weighted progress matrix (units × items) as of a day, in the owner's Excel layout
// (server/domain/weightsReport.ts builds the sheet), exported on demand and stored every month at month end by the daily cron.
//
// What a cell holds: the credit (the project's status factors, server/domain/pmc.ts — the same credit the platform's official progress counts) of the
// item's status at the END of the report day in Riyadh, read from the status history (pmc_unit_activity_history): the last change before that moment;
// with none, the status the first later change started from; a cell with no history counts its current status only if it was set before that moment.
// With the default factors only COMPLETE counts (UNDER_REVIEW — done, awaiting review — counts 0), as on every PMC screen; a project that set its own
// factors gets them here too. A unit without any progress is 0 in every item of its model.
//
// Which level is the division: the unit-completion matrix import writes each division as a STAGE with the code D01…D08 (D01-G03 where a division runs
// under several phases; the stage is named after the division either way) and the phase above it as the group; the weights-table import writes the CSI section as the GROUP and the sub-item as the stage. So when every stage code is «Dnn» the stage is the
// division (and row 3 shows the group); otherwise the group is the division (and row 3 shows the stage).
//
// Gates: the PMC read permission (project.pmc.read) with the PMC licence feature, the tenant and the project (pmcService.authorize) for the export, the
// list and the download; storing a month's file on demand is project.pmc.manage. Every export and download writes data_export_generated; a stored
// month writes pmc.weights_report_stored. The cron runs with no user (created_by_user_id NULL) under the scheduled route's system context.
import { createHash, randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { auditLogs, companies, pmcActivityDefinitions, pmcActivityGroups, pmcActivityStages, pmcBlocks, pmcStatusFactors, pmcUnitActivityProgress, pmcUnits, pmcWeightsReports, pmcZones, projects } from "../drizzle/schema";
import { getDb, isUniqueViolation } from "./_core/database";
import { logError } from "./_core/logger";
import { effectiveStatusFactors, type PmcUnitActivityStatus } from "./domain/pmc";
import { buildWeightsReportWorkbook, endOfRiyadhDay, isDay, isMonth, lastDayOfMonth, monthDue, riyadhDate, statusOnDay, weightsReportFileName, type WeightsReportInput, type WeightsReportItem, type WeightsReportLanguage, type WeightsReportUnit } from "./domain/weightsReport";
import { authorize, mine, type Scope } from "./pmcService";
import { storageGetSignedUrl, storagePut } from "./storage";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type ProjectScope = { tenantId: string; projectId: string };
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const refuse = (code: "BAD_REQUEST" | "NOT_FOUND", message: string) => new TRPCError({ code, message });
const DIVISION_STAGE = /^D\d{2}(?:-G\d{2})?$/;
const both = (name: string, nameEn: string | null) => (nameEn && !name.includes(nameEn) ? `${name} ${nameEn}` : name);

/** Everything the workbook needs, read for one project as of one day. */
export async function loadWeightsReportInput(db: Db, scope: ProjectScope, asOf: string, language: WeightsReportLanguage): Promise<WeightsReportInput> {
  const [[project], units, definitions, cells, factorRows] = await Promise.all([
    db.select({ name: projects.name, code: projects.code }).from(projects).where(and(eq(projects.tenantId, scope.tenantId), eq(projects.id, scope.projectId))).limit(1),
    db.select({ id: pmcUnits.id, number: pmcUnits.unitNumber, externalCode: pmcUnits.externalCode, villaLabel: pmcUnits.villaLabel, phase: pmcUnits.phase, model: pmcUnits.modelCode, unitWeight: pmcUnits.unitWeight, zone: pmcZones.code, block: pmcBlocks.name })
      .from(pmcUnits)
      .innerJoin(pmcBlocks, and(eq(pmcBlocks.id, pmcUnits.blockId), mine(pmcBlocks, scope)))
      .innerJoin(pmcZones, and(eq(pmcZones.id, pmcBlocks.zoneId), mine(pmcZones, scope)))
      .where(mine(pmcUnits, scope)).orderBy(asc(pmcUnits.unitNumber)),
    db.select({ id: pmcActivityDefinitions.id, model: pmcActivityDefinitions.modelCode, code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name, wir: pmcActivityDefinitions.wirCode, weightPercent: pmcActivityDefinitions.weightPercent, sortOrder: pmcActivityDefinitions.sortOrder, groupCode: pmcActivityGroups.code, groupName: pmcActivityGroups.name, groupNameEn: pmcActivityGroups.nameEn, stageCode: pmcActivityStages.code, stageName: pmcActivityStages.name, stageNameEn: pmcActivityStages.nameEn })
      .from(pmcActivityDefinitions)
      .innerJoin(pmcActivityGroups, and(eq(pmcActivityGroups.id, pmcActivityDefinitions.groupId), mine(pmcActivityGroups, scope)))
      .innerJoin(pmcActivityStages, and(eq(pmcActivityStages.id, pmcActivityDefinitions.stageId), mine(pmcActivityStages, scope)))
      .where(mine(pmcActivityDefinitions, scope)),
    db.select({ id: pmcUnitActivityProgress.id, unitId: pmcUnitActivityProgress.unitId, definitionId: pmcUnitActivityProgress.activityDefinitionId, status: pmcUnitActivityProgress.status, lastChangedAt: pmcUnitActivityProgress.lastChangedAt }).from(pmcUnitActivityProgress).where(mine(pmcUnitActivityProgress, scope)),
    db.select({ status: pmcStatusFactors.status, factor: pmcStatusFactors.factor }).from(pmcStatusFactors).where(mine(pmcStatusFactors, scope)),
  ]);
  if (!project) throw refuse("NOT_FOUND", "PROJECT_OS_PROJECT_NOT_FOUND");
  const factors = effectiveStatusFactors(factorRows as Array<{ status: PmcUnitActivityStatus; factor: string }>);
  const cut = endOfRiyadhDay(asOf);
  // each cell's last change before the cut, and the first change after it (its «from»): two passes over the history, by its (cell, time) index
  const before = await db.execute(sql`SELECT DISTINCT ON (h.unit_activity_progress_id) h.unit_activity_progress_id AS "cellId", h.to_status AS "status"
    FROM pmc_unit_activity_history h WHERE h.tenant_id = ${scope.tenantId} AND h.project_id = ${scope.projectId} AND h.changed_at < ${cut.toISOString()}
    ORDER BY h.unit_activity_progress_id, h.changed_at DESC, h.id DESC`);
  const after = await db.execute(sql`SELECT DISTINCT ON (h.unit_activity_progress_id) h.unit_activity_progress_id AS "cellId", h.from_status AS "status"
    FROM pmc_unit_activity_history h WHERE h.tenant_id = ${scope.tenantId} AND h.project_id = ${scope.projectId} AND h.changed_at >= ${cut.toISOString()}
    ORDER BY h.unit_activity_progress_id, h.changed_at ASC, h.id ASC`);
  const rowsOf = (result: unknown) => ((result as { rows?: Array<{ cellId: string; status: PmcUnitActivityStatus | null }> }).rows ?? []);
  const beforeOf = new Map(rowsOf(before).map(row => [row.cellId, row.status]));
  const afterOf = new Map(rowsOf(after).map(row => [row.cellId, row.status]));

  // the items: one column per item code, in the order the weights table was imported (then by code); the weights row from the model most units have
  const divisionIsStage = definitions.length > 0 && definitions.every(definition => DIVISION_STAGE.test(definition.stageCode));
  const unitsPerModel = new Map<string, number>();
  for (const unit of units) unitsPerModel.set(unit.model, (unitsPerModel.get(unit.model) ?? 0) + 1);
  const byCode = new Map<string, typeof definitions>();
  for (const definition of definitions) byCode.set(definition.code, [...(byCode.get(definition.code) ?? []), definition]);
  const orderOf = (list: typeof definitions) => Math.min(...list.map(definition => definition.sortOrder ?? Number.POSITIVE_INFINITY));
  const codes = Array.from(byCode.keys()).sort((a, b) => orderOf(byCode.get(a)!) - orderOf(byCode.get(b)!) || a.localeCompare(b, "en", { numeric: true }));
  const reference = (code: string) => byCode.get(code)!.slice().sort((a, b) => (unitsPerModel.get(b.model) ?? 0) - (unitsPerModel.get(a.model) ?? 0) || a.model.localeCompare(b.model))[0];
  const items: WeightsReportItem[] = codes.map(code => {
    const definition = reference(code);
    // a heading imported as «Arabic English» was kept as its two names (Q-49): the sheet shows them together again, as the owner writes them
    const group = both(definition.groupName, definition.groupNameEn); const stage = both(definition.stageName, definition.stageNameEn);
    return { code, name: definition.name, groupName: divisionIsStage ? group : stage, divisionName: divisionIsStage ? stage : group, wir: definition.wir, weight: Number(definition.weightPercent) / 100 };
  });
  const divisions: string[] = [];
  for (const item of items) if (!divisions.includes(item.divisionName)) divisions.push(item.divisionName);

  const definitionOf = new Map(definitions.map(definition => [`${definition.model}\u0000${definition.code}`, definition]));
  const cellOf = new Map(cells.map(cell => [`${cell.unitId}\u0000${cell.definitionId}`, cell]));
  const reportUnits: WeightsReportUnit[] = units.map(unit => {
    const values: Array<number | null> = []; const weights: Array<number | null> = [];
    for (const code of codes) {
      const definition = definitionOf.get(`${unit.model}\u0000${code}`);
      if (!definition) { values.push(null); weights.push(null); continue; }
      const cell = cellOf.get(`${unit.id}\u0000${definition.id}`);
      const status = cell ? statusOnDay({ status: cell.status as PmcUnitActivityStatus, lastChangedAt: cell.lastChangedAt, before: beforeOf.get(cell.id) ?? null, firstAfterFrom: afterOf.has(cell.id) ? afterOf.get(cell.id) ?? null : undefined }, cut) : "NOT_STARTED";
      values.push(factors[status] ?? 0);
      weights.push(Number(definition.weightPercent) / 100);
    }
    return { number: unit.number, externalCode: unit.externalCode, villaLabel: unit.villaLabel, phase: unit.phase, zone: unit.zone, block: unit.block, model: unit.model, unitWeight: Number(unit.unitWeight), values, weights };
  });
  return { projectName: project.name, projectCode: project.code, asOf, language, items, divisions, units: reportUnits, factors };
}

async function build(db: Db, scope: ProjectScope, asOf: string, language: WeightsReportLanguage) {
  const input = await loadWeightsReportInput(db, scope, asOf, language);
  const { bytes, summary } = await buildWeightsReportWorkbook(input);
  return { bytes, summary, fileName: weightsReportFileName(input.projectName, asOf, language) };
}

export const auditRow = (scope: ProjectScope, actorUserId: number | null, action: string, metadata: Record<string, unknown>) => ({ id: randomUUID(), tenantId: scope.tenantId, actorUserId, action, entityType: "project", entityId: scope.projectId, metadata: JSON.stringify(metadata) });

/** The report as of a day (the last day of a month by default, chosen on the screen), as a file to download. project.pmc.read; audited. */
export async function exportPmcWeightsReport(input: Scope & { asOf: string; locale: WeightsReportLanguage }) {
  if (!isDay(input.asOf)) throw refuse("BAD_REQUEST", "PROJECT_OS_WEIGHTS_REPORT_DATE_INVALID");
  const db = await authorize(input, "project.pmc.read");
  const { bytes, summary, fileName } = await build(db, input, input.asOf, input.locale);
  await db.insert(auditLogs).values(auditRow(input, input.userId, "data_export_generated", { export: "pmc_weights_report", asOf: input.asOf, units: summary.units, items: summary.items }));
  return { fileName, base64: Buffer.from(bytes).toString("base64"), units: summary.units, items: summary.items, progressPercent: Math.round(summary.progress * 1e6) / 1e4 };
}

/** The stored monthly files of the project, newest first. project.pmc.read. */
export async function listPmcWeightsReports(input: Scope) {
  const db = await authorize(input, "project.pmc.read");
  const rows = await db.select({ id: pmcWeightsReports.id, month: pmcWeightsReports.month, asOf: pmcWeightsReports.asOf, source: pmcWeightsReports.source, sourceFileName: pmcWeightsReports.sourceFileName, fileName: pmcWeightsReports.fileName, size: pmcWeightsReports.size, sha256: pmcWeightsReports.sha256, units: pmcWeightsReports.units, items: pmcWeightsReports.items, progressPercent: pmcWeightsReports.progressPercent, byUser: pmcWeightsReports.createdByUserId, createdAt: pmcWeightsReports.createdAt })
    .from(pmcWeightsReports).where(mine(pmcWeightsReports, input)).orderBy(desc(pmcWeightsReports.month), asc(pmcWeightsReports.source)).limit(240);
  // owner's note 2026-12-21: the monthly report page says «no weights table for this project» rather than showing an export that would come out empty
  const [definition] = await db.select({ id: pmcActivityDefinitions.id }).from(pmcActivityDefinitions).where(mine(pmcActivityDefinitions, input)).limit(1);
  return { reports: rows.map(row => ({ ...row, progressPercent: Number(row.progressPercent), automatic: row.byUser === null })), monthDue: monthDue(new Date()), hasWeights: Boolean(definition) };
}

/** A signed link to one stored month's file. project.pmc.read; audited like an export. */
export async function downloadPmcWeightsReport(input: Scope & { reportId: string }) {
  const db = await authorize(input, "project.pmc.read");
  const [row] = await db.select({ id: pmcWeightsReports.id, month: pmcWeightsReports.month, fileKey: pmcWeightsReports.fileKey, fileName: pmcWeightsReports.fileName }).from(pmcWeightsReports).where(and(mine(pmcWeightsReports, input), eq(pmcWeightsReports.id, input.reportId))).limit(1);
  if (!row) throw refuse("NOT_FOUND", "PROJECT_OS_WEIGHTS_REPORT_NOT_FOUND");
  const url = await storageGetSignedUrl(row.fileKey);
  await db.insert(auditLogs).values(auditRow(input, input.userId, "data_export_generated", { export: "pmc_weights_report_stored", month: row.month, reportId: row.id }));
  return { url, fileName: row.fileName };
}

/**
 * One month's file built and stored, once: a month already stored is returned as it is (idempotent per project and month; the unique index decides a
 * race between the cron and a person). The file is in Arabic (the owner's layout).
 */
export async function storeWeightsReportMonth(db: Db, scope: ProjectScope, month: string, actorUserId: number | null): Promise<{ created: boolean; id: string; month: string }> {
  if (!isMonth(month)) throw refuse("BAD_REQUEST", "PROJECT_OS_WEIGHTS_REPORT_MONTH_INVALID");
  // the platform's own report of the month (a consultant's report of the same month, source «nahedh», is another row: server/pmcNahedhWeights.ts)
  const existing = async () => (await db.select({ id: pmcWeightsReports.id }).from(pmcWeightsReports).where(and(mine(pmcWeightsReports, scope), eq(pmcWeightsReports.month, month), eq(pmcWeightsReports.source, "platform"))).limit(1))[0];
  const found = await existing();
  if (found) return { created: false, id: found.id, month };
  const asOf = lastDayOfMonth(month);
  const { bytes, summary, fileName } = await build(db, scope, asOf, "ar");
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const stored = await storagePut(`pmc/${scope.tenantId}/${scope.projectId}/weights-report/${month}/weights-report-${asOf}.xlsx`, bytes, XLSX);
  const id = randomUUID();
  try {
    await db.transaction(async tx => {
      await tx.insert(pmcWeightsReports).values({ id, tenantId: scope.tenantId, projectId: scope.projectId, month, asOf, fileKey: stored.key, fileName, sha256, size: bytes.byteLength, units: summary.units, items: summary.items, progressPercent: (Math.round(summary.progress * 1e6) / 1e4).toFixed(4), createdByUserId: actorUserId });
      await tx.insert(auditLogs).values(auditRow(scope, actorUserId, "pmc.weights_report_stored", { month, asOf, sha256, size: bytes.byteLength, units: summary.units, items: summary.items, automatic: actorUserId === null }));
    });
  } catch (error) {
    if (isUniqueViolation(error) || isUniqueViolation((error as { cause?: unknown })?.cause)) { const winner = await existing(); if (winner) return { created: false, id: winner.id, month }; }
    throw error;
  }
  return { created: true, id, month };
}

/** A person stores a month's file now (a month before the platform's cron existed, or the cron missed it). project.pmc.manage. Not a future or the current month. */
export async function storePmcWeightsReportMonth(input: Scope & { month: string }) {
  if (!isMonth(input.month)) throw refuse("BAD_REQUEST", "PROJECT_OS_WEIGHTS_REPORT_MONTH_INVALID");
  if (lastDayOfMonth(input.month) >= riyadhDate(new Date())) throw refuse("BAD_REQUEST", "PROJECT_OS_WEIGHTS_REPORT_MONTH_NOT_ENDED");
  const db = await authorize(input, "project.pmc.manage");
  return storeWeightsReportMonth(db, input, input.month, input.userId);
}

/**
 * The month-end step of the daily cron: for every active project of an active company that has a weights table and units, the month that has just
 * ended in Riyadh (monthDue) is built and stored once. A project that fails is counted and the others go on.
 */
export async function runMonthlyWeightsReports(now = new Date(), dependencies: { db?: Db } = {}) {
  const db = dependencies.db ?? await getDb();
  if (!db) throw new Error("Database connection is not available");
  const month = monthDue(now);
  const withWeights = await db.selectDistinct({ projectId: pmcActivityDefinitions.projectId }).from(pmcActivityDefinitions);
  const ids = withWeights.map(row => row.projectId);
  const targets = ids.length ? await db.select({ id: projects.id, tenantId: projects.tenantId }).from(projects).innerJoin(companies, eq(companies.id, projects.tenantId)).where(and(eq(projects.status, "active"), eq(companies.status, "active"), inArray(projects.id, ids))) : [];
  let stored = 0; let skipped = 0; let failed = 0; let empty = 0;
  for (const target of targets) {
    const scope = { tenantId: target.tenantId, projectId: target.id };
    try {
      const [unit] = await db.select({ id: pmcUnits.id }).from(pmcUnits).where(mine(pmcUnits, scope)).limit(1);
      if (!unit) { empty += 1; continue; }
      const result = await storeWeightsReportMonth(db, scope, month, null);
      if (result.created) stored += 1; else skipped += 1;
    } catch (error) {
      failed += 1;
      logError("scheduled.weights_report_failed", error, { projectId: target.id, month });
    }
  }
  if (failed) throw new Error(`monthly weights report: ${failed} of ${targets.length} projects failed`);
  return { month, projects: targets.length, stored, skipped, empty, failed };
}
