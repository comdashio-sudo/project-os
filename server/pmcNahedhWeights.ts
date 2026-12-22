// Owner's order 2026-12-21, corrected 2026-12-22: «استيراد ملف ناهض» on the weights report — the consultant's export turned into that month's «تقرير أوزان بنود المشروع»
// (server/domain/nahedhWeights.ts decides every cell, and says why the file and not the platform's catalogue decides the units, the items and the weights).
//   table    the project's weights table (its monthly sheet: item names, divisions, order, WIR, weights), uploaded once and used for every month's file until another replaces
//            it. Kept as one row of import_source_profiles (kind «nahedhWeights», one per project). It changes no item, weight or progress of the platform.
//            project.pmc.manage; one audit row (pmc.nahedh_weights_table_saved). Without it the report's names are the platform's when every column has its item, else the file's.
//   preview  what the report holds, the file's ratio of every unit against the report's, and the cross with the platform's progress. Writes NOTHING. project.pmc.read.
//   export   the same, as the workbook to download: the report sheets and four comparison sheets. project.pmc.read; audited (data_export_generated).
//   confirm  stores that workbook as the month's consultant report (pmc_weights_reports, source «nahedh») with the original file. REFUSED unless every unit's ratio equals the
//            file's (PROJECT_OS_NAHEDH_RATIO_DIFFERS). A month already stored is returned (same file) or refused (another file), and replaced only when the person asks for it
//            (replace: true): the row then points to the new file, the earlier objects stay in Storage, and the audit row names them. project.pmc.manage.
//   billing  what the approvals of a STORED Nahedh report are worth against the contract (server/domain/nahedhBilling.ts), and the period since the stored Nahedh report before it.
//            Both are rebuilt from the consultant's original files kept in Storage. project.pmc.read AND the financial permission; the Excel is audited. Never stored in the
//            monthly archive, which people without the financial permission download.
// Confirming does NOT write the consultant's approvals into the platform's progress — the platform's progress stays what the site recorded.
import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, isNotNull, lt } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { auditLogs, importSourceProfiles, pmcConsultantColumns, pmcWeightsReports, projects } from "../drizzle/schema";
import { isUniqueViolation } from "./_core/database";
import { takeDirectUpload } from "./directUploadKeys";
import { addNahedhSheets, buildNahedhReport, previewNahedh, ratiosAgree, tableFromMatrix, type NahedhTable } from "./domain/nahedhWeights";
import { billingFileName, buildBilling, buildBillingWorkbook } from "./domain/nahedhBilling";
import { detectMatrix } from "./domain/smartImport/matrix";
import { detectConsultantExport, type ConsultantModel } from "./domain/smartImport/consultantExport";
import { readGrid } from "./domain/smartImport/sheetReader";
import { buildWeightsReportWorkbook, isDay, riyadhDate, weightsReportFileName, type WeightsReportLanguage } from "./domain/weightsReport";
import { auditRow, loadWeightsReportInput } from "./pmcWeightsReport";
import { authorize, mine, type Scope } from "./pmcService";
import { storagePut, storageRead } from "./storage";
import { FINANCIAL_PERMISSION, pmcGate } from "./wo22Shared";

type Db = Awaited<ReturnType<typeof authorize>>;
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const refuse = (code: "BAD_REQUEST" | "CONFLICT" | "NOT_FOUND", message: string) => new TRPCError({ code, message });
export type NahedhInput = Scope & { uploadKey: string; fileName: string; asOf?: string; locale: WeightsReportLanguage };

async function readFile(input: NahedhInput) {
  const upload = await takeDirectUpload({ tenantId: input.tenantId, projectId: input.projectId, purpose: "consultantExport", uploadKey: input.uploadKey });
  const grid = await readGrid(upload.bytes, "xlsx");
  if (!grid.ok) throw refuse("BAD_REQUEST", "PROJECT_OS_IMPORT_FILE_INVALID");
  let model: ConsultantModel | null = null;
  for (const sheet of grid.sheets) { const detected = detectConsultantExport(sheet); if (detected.ok) { model = detected.model; break; } }
  if (!model) throw refuse("BAD_REQUEST", "PROJECT_OS_CONSULTANT_EXPORT_NOT_RECOGNISED");
  return { bytes: upload.bytes, discard: upload.discard, model, sha256: createHash("sha256").update(upload.bytes).digest("hex") };
}

/** The file, the platform's input as of its day, the match, and what the preview shows — everything read, nothing written. */
async function prepare(db: Db, input: NahedhInput) {
  const file = await readFile(input);
  const asOf = input.asOf ?? file.model.exportDate;
  if (!asOf) throw refuse("BAD_REQUEST", "PROJECT_OS_NAHEDH_DATE_REQUIRED");
  if (!isDay(asOf)) throw refuse("BAD_REQUEST", "PROJECT_OS_WEIGHTS_REPORT_DATE_INVALID");
  if (asOf > riyadhDate(new Date())) throw refuse("BAD_REQUEST", "PROJECT_OS_NAHEDH_DATE_IN_FUTURE");
  const platform = await loadWeightsReportInput(db, input, asOf, input.locale);
  // the owner's own links from an earlier consultant import (a column matched by hand once) are kept
  const links = await db.select({ key: pmcConsultantColumns.sourceKey, code: pmcConsultantColumns.activityCode }).from(pmcConsultantColumns)
    .where(and(mine(pmcConsultantColumns, input), eq(pmcConsultantColumns.linkMethod, "owner"), isNotNull(pmcConsultantColumns.activityCode)));
  const table = (await savedTable(db, input))?.table ?? null;
  const report = buildNahedhReport(file.model, platform, table, new Map(links.map(link => [link.key, link.code as string])));
  const preview = previewNahedh(file.model, platform, report);
  return { file, asOf, month: asOf.slice(0, 7), platform, report, preview, table };
}

const TABLE_KIND = "nahedhWeights";
const tableName = (projectId: string) => `nahedh-weights:${projectId}`;
async function savedTable(db: Db, input: Scope) {
  const [row] = await db.select({ json: importSourceProfiles.columnMapJson, updatedAt: importSourceProfiles.updatedAt }).from(importSourceProfiles)
    .where(and(eq(importSourceProfiles.tenantId, input.tenantId), eq(importSourceProfiles.name, tableName(input.projectId)), eq(importSourceProfiles.kind, TABLE_KIND))).limit(1);
  return row ? { table: JSON.parse(row.json) as NahedhTable, updatedAt: row.updatedAt } : null;
}
const tableSummary = (saved: { table: NahedhTable; updatedAt: Date }) => ({ fileName: saved.table.fileName, items: saved.table.items.length, savedAt: saved.updatedAt });

/** The project's saved weights table, or null. project.pmc.read. */
export async function nahedhWeightsTable(input: Scope) {
  const db = await authorize(input, "project.pmc.read");
  const saved = await savedTable(db, input);
  return saved ? tableSummary(saved) : null;
}

/** Saves the project's weights table from its monthly sheet (replacing the one before). project.pmc.manage; audited in the same transaction. */
export async function saveNahedhWeightsTable(input: Scope & { uploadKey: string; fileName: string }) {
  const db = await authorize(input, "project.pmc.manage");
  const upload = await takeDirectUpload({ tenantId: input.tenantId, projectId: input.projectId, purpose: "consultantExport", uploadKey: input.uploadKey });
  const grid = await readGrid(upload.bytes, "xlsx");
  if (!grid.ok) throw refuse("BAD_REQUEST", "PROJECT_OS_IMPORT_FILE_INVALID");
  const found = grid.sheets.map(sheet => detectMatrix(sheet)).find(detected => detected.ok);
  if (!found?.ok) throw refuse("BAD_REQUEST", "PROJECT_OS_NAHEDH_TABLE_NOT_RECOGNISED");
  const read = tableFromMatrix(found.model, fileNameOf(input.fileName));
  if (!read.ok) throw refuse("BAD_REQUEST", read.reason === "NOT_100" ? "PROJECT_OS_NAHEDH_TABLE_NOT_100" : "PROJECT_OS_NAHEDH_TABLE_WIR");
  const sha256 = createHash("sha256").update(upload.bytes).digest("hex"); const now = new Date(); const json = JSON.stringify(read.table);
  await db.transaction(async tx => {
    const [row] = await tx.insert(importSourceProfiles).values({ id: randomUUID(), tenantId: input.tenantId, name: tableName(input.projectId), kind: TABLE_KIND, headerSignature: sha256, columnMapJson: json, timesUsed: 0, createdByUserId: input.userId })
      .onConflictDoUpdate({ target: [importSourceProfiles.tenantId, importSourceProfiles.name], set: { kind: TABLE_KIND, headerSignature: sha256, columnMapJson: json, updatedAt: now } }).returning({ id: importSourceProfiles.id });
    if (!row) throw refuse("CONFLICT", "PROJECT_OS_IMPORT_VALIDATION_FAILED");
    await tx.insert(auditLogs).values(auditRow(input, input.userId, "pmc.nahedh_weights_table_saved", { fileName: read.table.fileName, sha256, items: read.table.items.length, units: read.table.units.length }));
  });
  await upload.discard();
  return tableSummary({ table: read.table, updatedAt: now });
}

async function storedFor(db: Db, input: Scope, month: string) {
  const [row] = await db.select({ id: pmcWeightsReports.id, sha256: pmcWeightsReports.sourceFileSha256, fileName: pmcWeightsReports.sourceFileName, reportKey: pmcWeightsReports.fileKey, reportSha256: pmcWeightsReports.sha256, sourceKey: pmcWeightsReports.sourceFileKey, progressPercent: pmcWeightsReports.progressPercent }).from(pmcWeightsReports)
    .where(and(mine(pmcWeightsReports, input), eq(pmcWeightsReports.month, month), eq(pmcWeightsReports.source, "nahedh"))).limit(1);
  return row ?? null;
}

const fileNameOf = (name: string) => name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").trim().slice(0, 255) || "nahedh.xlsx";

/** What the file matched and what the report would be. project.pmc.read; writes nothing. */
export async function previewNahedhWeightsReport(input: NahedhInput) {
  const db = await authorize(input, "project.pmc.read");
  const { file, asOf, month, preview, table } = await prepare(db, input);
  const stored = await storedFor(db, input, month);
  const canConfirm = ratiosAgree(preview);
  return { fileSha256: file.sha256, fileName: fileNameOf(input.fileName), asOf, month, preview, canConfirm, table: table ? { fileName: table.fileName, items: table.items.length } : null, stored: stored ? { id: stored.id, sameFile: stored.sha256 === file.sha256, fileName: stored.fileName, progressPercent: Number(stored.progressPercent) } : null };
}

async function workbookOf(prepared: Awaited<ReturnType<typeof prepare>>, language: WeightsReportLanguage) {
  const { file, platform, report } = prepared;
  const { bytes, summary } = await buildWeightsReportWorkbook(report.consultant, { extend: book => addNahedhSheets(book, file.model, platform, report, language) });
  return { bytes, summary, fileName: weightsReportFileName(platform.projectName, prepared.asOf, language, "nahedh") };
}

/** «تقرير الأوزان من ناهض (Excel)»: the workbook to download right after the preview. project.pmc.read; audited. */
export async function exportNahedhWeightsReport(input: NahedhInput) {
  const db = await authorize(input, "project.pmc.read");
  const prepared = await prepare(db, input);
  const { bytes, summary, fileName } = await workbookOf(prepared, input.locale);
  await db.insert(auditLogs).values(auditRow(input, input.userId, "data_export_generated", { export: "pmc_weights_report_nahedh", asOf: prepared.asOf, sourceFileName: fileNameOf(input.fileName), sourceFileSha256: prepared.file.sha256, units: summary.units, items: summary.items }));
  return { fileName, base64: Buffer.from(bytes).toString("base64"), units: summary.units, items: summary.items, progressPercent: Math.round(summary.progress * 1e6) / 1e4 };
}

/**
 * The month's consultant report. The same file again returns the stored report (created false); another file is refused (PROJECT_OS_NAHEDH_MONTH_STORED);
 * replace: true rebuilds the month's report from this file instead. The file previewed must be the file stored (approvedSha256). project.pmc.manage.
 */
export async function confirmNahedhWeightsReport(input: NahedhInput & { approvedSha256: string; replace?: boolean }) {
  const db = await authorize(input, "project.pmc.manage");
  const prepared = await prepare(db, { ...input, locale: "ar" });
  const { file, asOf, month, preview } = prepared;
  if (file.sha256 !== input.approvedSha256) throw refuse("BAD_REQUEST", "PROJECT_OS_PMC_IMPORT_FILE_CHANGED");
  if (!ratiosAgree(preview)) throw refuse("BAD_REQUEST", "PROJECT_OS_NAHEDH_RATIO_DIFFERS");
  const existing = await storedFor(db, input, month);
  if (existing && !input.replace) { if (existing.sha256 === file.sha256) return { created: false, replaced: false, id: existing.id, month, source: "nahedh" as const }; throw refuse("CONFLICT", "PROJECT_OS_NAHEDH_MONTH_STORED"); }
  const { bytes, summary, fileName } = await workbookOf(prepared, "ar");
  const reportSha256 = createHash("sha256").update(bytes).digest("hex");
  const base = `pmc/${input.tenantId}/${input.projectId}/weights-report/${month}`;
  const original = await storagePut(`${base}/nahedh-source-${file.sha256.slice(0, 16)}.xlsx`, file.bytes, XLSX);
  // the report's own hash in its key: a rebuilt report never overwrites the object the earlier one pointed to
  const stored = await storagePut(`${base}/nahedh-weights-report-${asOf}-${reportSha256.slice(0, 16)}.xlsx`, bytes, XLSX);
  const id = existing?.id ?? randomUUID(); const sourceFileName = fileNameOf(input.fileName);
  const fields = { asOf, fileKey: stored.key, fileName, sha256: reportSha256, size: bytes.byteLength, units: summary.units, items: summary.items, progressPercent: (Math.round(summary.progress * 1e6) / 1e4).toFixed(4), createdByUserId: input.userId, sourceFileName, sourceFileSha256: file.sha256, sourceFileKey: original.key };
  try {
    await db.transaction(async tx => {
      if (existing) {
        // only the report the person saw: one replaced meanwhile by someone else is not overwritten
        // the row keeps when the month was first stored and by whom (created_at is a column the application may not change); the audit row says who replaced it and what
        const { createdByUserId: _first, ...replacing } = fields;
        const updated = await tx.update(pmcWeightsReports).set(replacing).where(and(mine(pmcWeightsReports, input), eq(pmcWeightsReports.id, existing.id), eq(pmcWeightsReports.sha256, existing.reportSha256))).returning({ id: pmcWeightsReports.id });
        if (updated.length !== 1) throw refuse("CONFLICT", "PROJECT_OS_NAHEDH_MONTH_STORED");
      } else await tx.insert(pmcWeightsReports).values({ id, tenantId: input.tenantId, projectId: input.projectId, month, source: "nahedh", ...fields });
      await tx.insert(auditLogs).values(auditRow(input, input.userId, "pmc.weights_report_stored", {
        source: "nahedh", month, asOf, sourceFileName, sourceFileSha256: file.sha256, sha256: reportSha256, size: bytes.byteLength, units: summary.units, items: summary.items, progressPercent: fields.progressPercent,
        weightsTable: prepared.table?.fileName ?? null, unitsOnPlatform: preview.units.onPlatform, itemsOnPlatform: preview.items.onPlatform, okCells: preview.cells.ok, otherCells: preview.cells.other,
        approvedNotDone: preview.comparison.approvedNotDone, doneNotApproved: preview.comparison.doneNotApproved, automatic: false,
        ...(existing ? { replaced: { fileKey: existing.reportKey, sha256: existing.reportSha256, sourceFileKey: existing.sourceKey, sourceFileName: existing.fileName, progressPercent: existing.progressPercent } } : {}),
      }));
    });
  } catch (error) {
    if (isUniqueViolation(error) || isUniqueViolation((error as { cause?: unknown })?.cause)) { const winner = await storedFor(db, input, month); if (winner && winner.sha256 === file.sha256) return { created: false, replaced: false, id: winner.id, month, source: "nahedh" as const }; throw refuse("CONFLICT", "PROJECT_OS_NAHEDH_MONTH_STORED"); }
    throw error;
  }
  await file.discard();
  return { created: true, replaced: Boolean(existing), id, month, source: "nahedh" as const };
}

type BillingInput = Scope & { reportId: string; contractValue?: number; billedBefore?: number; locale: WeightsReportLanguage };

/** A stored Nahedh report rebuilt from the consultant's file it was made from, with the project's weights table of today. */
async function rebuilt(db: Db, input: Scope, row: { fileKey: string | null; asOf: string }, locale: WeightsReportLanguage, table: NahedhTable | null) {
  if (!row.fileKey) throw refuse("BAD_REQUEST", "PROJECT_OS_NAHEDH_BILLING_SOURCE");
  const grid = await readGrid(await storageRead(row.fileKey), "xlsx");
  const found = grid.ok ? grid.sheets.map(sheet => detectConsultantExport(sheet)).find(detected => detected.ok) : undefined;
  if (!found?.ok) throw refuse("BAD_REQUEST", "PROJECT_OS_NAHEDH_BILLING_SOURCE");
  const platform = await loadWeightsReportInput(db, input, row.asOf, locale);
  const report = buildNahedhReport(found.model, platform, table);
  // an amount is never worked out from a report whose ratios are not the consultant's
  if (!ratiosAgree(previewNahedh(found.model, platform, report))) throw refuse("BAD_REQUEST", "PROJECT_OS_NAHEDH_RATIO_DIFFERS");
  return report.consultant;
}

async function prepareBilling(input: BillingInput) {
  await authorize(input, "project.pmc.read");
  const db = await pmcGate(input, FINANCIAL_PERMISSION);
  const fields = { id: pmcWeightsReports.id, month: pmcWeightsReports.month, asOf: pmcWeightsReports.asOf, fileKey: pmcWeightsReports.sourceFileKey };
  const [row] = await db.select(fields).from(pmcWeightsReports).where(and(mine(pmcWeightsReports, input), eq(pmcWeightsReports.id, input.reportId), eq(pmcWeightsReports.source, "nahedh"))).limit(1);
  if (!row) throw refuse("NOT_FOUND", "PROJECT_OS_WEIGHTS_REPORT_NOT_FOUND");
  const [earlier] = await db.select(fields).from(pmcWeightsReports).where(and(mine(pmcWeightsReports, input), eq(pmcWeightsReports.source, "nahedh"), lt(pmcWeightsReports.month, row.month))).orderBy(desc(pmcWeightsReports.month)).limit(1);
  const [project] = await db.select({ name: projects.name, contractValue: projects.contractValue, currency: projects.currency }).from(projects).where(and(eq(projects.tenantId, input.tenantId), eq(projects.id, input.projectId))).limit(1);
  const contractValue = input.contractValue ?? Number(project.contractValue);
  const table = (await savedTable(db, input))?.table ?? null;
  const now = await rebuilt(db, input, row, input.locale, table); const before = earlier ? await rebuilt(db, input, earlier, input.locale, table) : null;
  return { db, row, earlier: earlier ?? null, project, contractValue, billing: buildBilling(now, before) };
}

/** The claim's figures for the screen; writes nothing. */
export async function nahedhBilling(input: BillingInput) {
  const { row, earlier, project, contractValue, billing } = await prepareBilling(input);
  const money = (fraction: number) => Math.round(fraction * contractValue * 100) / 100; const toDate = money(billing.toDate); const computed = billing.before === null ? null : money(billing.before); const billedBefore = input.billedBefore ?? computed ?? 0;
  return {
    month: row.month, asOf: row.asOf, previousAsOf: earlier?.asOf ?? null, currency: project.currency, contractValue, contractValueSaved: Number(project.contractValue), progress: billing.toDate, toDate, computedBefore: computed, billedBefore, current: Math.round((toDate - billedBefore) * 100) / 100,
    added: billing.moves.filter(move => move.kind === "added").length, withdrawn: billing.moves.filter(move => move.kind === "withdrawn").length, missing: billing.missing,
    divisions: billing.divisions.map(division => ({ name: division.name, weight: division.weight, value: money(division.weight), toDate: money(division.toDate), before: division.before === null ? null : money(division.before) })),
  };
}

/** The claim's workbook. Audited like every export, with the amounts it was built on. */
export async function exportNahedhBilling(input: BillingInput) {
  const { db, row, earlier, project, contractValue, billing } = await prepareBilling(input);
  if (!(contractValue > 0)) throw refuse("BAD_REQUEST", "PROJECT_OS_NAHEDH_BILLING_CONTRACT");
  const bytes = await buildBillingWorkbook(billing, { projectName: project.name, contractValue, currency: project.currency, asOf: row.asOf, previousAsOf: earlier?.asOf ?? null, billedBefore: input.billedBefore ?? null, language: input.locale });
  await db.insert(auditLogs).values(auditRow(input, input.userId, "data_export_generated", { export: "pmc_nahedh_billing", reportId: row.id, month: row.month, previousMonth: earlier?.month ?? null, contractValue, contractValueTyped: input.contractValue !== undefined, billedBefore: input.billedBefore ?? null }));
  return { fileName: billingFileName(project.name, row.asOf, input.locale), base64: Buffer.from(bytes).toString("base64") };
}
