// Owner's order 2026-12-21: «استيراد ملف ناهض» on the weights report — the consultant's export turned into that month's «تقرير أوزان بنود المشروع»
// (server/domain/nahedhWeights.ts decides every cell; server/domain/weightsReport.ts builds the same workbook as the platform's own report).
//   preview  reads the uploaded file and the platform's report input as of the file's date (or the one chosen) and says what matched — units, columns, «Ok»
//            cells, the file's own unit ratio against the one computed with the platform's weights, and the cross with the platform's progress. Writes NOTHING:
//            no row, no audit, no object. project.pmc.read.
//   export   the same, as the workbook to download «تقرير الأوزان من ناهض (Excel)»: the report sheets and four comparison sheets. project.pmc.read; audited
//            (data_export_generated), like every export.
//   confirm  stores that workbook as the month's consultant report in the existing archive (pmc_weights_reports, source «nahedh»), beside the platform's own
//            report of the same month, with the consultant's original file kept in Storage. project.pmc.manage; one audit row (pmc.weights_report_stored) with
//            the file's name, its SHA-256 and the counts. The same file again returns the stored report; another file for a month already stored is refused.
// Decision (stated): confirming does NOT write the consultant's approvals into the platform's progress — the platform's progress stays what the site recorded;
// only the report and its comparison are stored. (The consultant's per-cell state for the delivery screens stays the consultant import's: server/consultantImport.ts.)
import { createHash, randomUUID } from "node:crypto";
import { and, eq, isNotNull } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { auditLogs, pmcConsultantColumns, pmcWeightsReports } from "../drizzle/schema";
import { isUniqueViolation } from "./_core/database";
import { takeDirectUpload } from "./directUploadKeys";
import { addNahedhSheets, consultantInput, matchNahedh, previewNahedh } from "./domain/nahedhWeights";
import { detectConsultantExport, type ConsultantModel } from "./domain/smartImport/consultantExport";
import { readGrid } from "./domain/smartImport/sheetReader";
import { buildWeightsReportWorkbook, isDay, riyadhDate, weightsReportFileName, type WeightsReportLanguage } from "./domain/weightsReport";
import { auditRow, loadWeightsReportInput } from "./pmcWeightsReport";
import { authorize, mine, type Scope } from "./pmcService";
import { storagePut } from "./storage";

type Db = Awaited<ReturnType<typeof authorize>>;
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const refuse = (code: "BAD_REQUEST" | "CONFLICT", message: string) => new TRPCError({ code, message });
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
  if (!platform.items.length || !platform.units.length) throw refuse("BAD_REQUEST", "PROJECT_OS_NAHEDH_NO_WEIGHTS");
  // the owner's own links from an earlier consultant import (a column the WIR could not link, matched by hand once) are kept
  const links = await db.select({ key: pmcConsultantColumns.sourceKey, code: pmcConsultantColumns.activityCode }).from(pmcConsultantColumns)
    .where(and(mine(pmcConsultantColumns, input), eq(pmcConsultantColumns.linkMethod, "owner"), isNotNull(pmcConsultantColumns.activityCode)));
  const match = matchNahedh(file.model, platform, new Map(links.map(link => [link.key, link.code as string])));
  const consultant = consultantInput(file.model, platform, match);
  const preview = previewNahedh(file.model, platform, match, consultant);
  return { file, asOf, month: asOf.slice(0, 7), platform, match, consultant, preview };
}

async function storedFor(db: Db, input: Scope, month: string) {
  const [row] = await db.select({ id: pmcWeightsReports.id, sha256: pmcWeightsReports.sourceFileSha256, fileName: pmcWeightsReports.sourceFileName }).from(pmcWeightsReports)
    .where(and(mine(pmcWeightsReports, input), eq(pmcWeightsReports.month, month), eq(pmcWeightsReports.source, "nahedh"))).limit(1);
  return row ?? null;
}

const fileNameOf = (name: string) => name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").trim().slice(0, 255) || "nahedh.xlsx";

/** What the file matched and what the report would be. project.pmc.read; writes nothing. */
export async function previewNahedhWeightsReport(input: NahedhInput) {
  const db = await authorize(input, "project.pmc.read");
  const { file, asOf, month, preview } = await prepare(db, input);
  const stored = await storedFor(db, input, month);
  const canConfirm = preview.units.matched > 0 && preview.columns.matched > 0;
  return { fileSha256: file.sha256, fileName: fileNameOf(input.fileName), asOf, month, preview, canConfirm, stored: stored ? { id: stored.id, sameFile: stored.sha256 === file.sha256, fileName: stored.fileName } : null };
}

async function workbookOf(prepared: Awaited<ReturnType<typeof prepare>>, language: WeightsReportLanguage) {
  const { file, platform, match, consultant } = prepared;
  const { bytes, summary } = await buildWeightsReportWorkbook(consultant, { extend: book => addNahedhSheets(book, file.model, platform, consultant, match, language) });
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
 * The month's consultant report, stored once. The same file again returns the stored report (created false); another file for a month already holding a
 * consultant report is refused (PROJECT_OS_NAHEDH_MONTH_STORED). The file previewed must be the file stored (approvedSha256). project.pmc.manage.
 */
export async function confirmNahedhWeightsReport(input: NahedhInput & { approvedSha256: string }) {
  const db = await authorize(input, "project.pmc.manage");
  const prepared = await prepare(db, { ...input, locale: "ar" });
  const { file, asOf, month, preview } = prepared;
  if (file.sha256 !== input.approvedSha256) throw refuse("BAD_REQUEST", "PROJECT_OS_PMC_IMPORT_FILE_CHANGED");
  if (!preview.units.matched || !preview.columns.matched) throw refuse("BAD_REQUEST", "PROJECT_OS_NAHEDH_NOTHING_MATCHED");
  const existing = await storedFor(db, input, month);
  if (existing) { if (existing.sha256 === file.sha256) return { created: false, id: existing.id, month, source: "nahedh" as const }; throw refuse("CONFLICT", "PROJECT_OS_NAHEDH_MONTH_STORED"); }
  const { bytes, summary, fileName } = await workbookOf(prepared, "ar");
  const reportSha256 = createHash("sha256").update(bytes).digest("hex");
  const base = `pmc/${input.tenantId}/${input.projectId}/weights-report/${month}`;
  const original = await storagePut(`${base}/nahedh-source-${file.sha256.slice(0, 16)}.xlsx`, file.bytes, XLSX);
  const stored = await storagePut(`${base}/nahedh-weights-report-${asOf}-${file.sha256.slice(0, 8)}.xlsx`, bytes, XLSX);
  const id = randomUUID(); const sourceFileName = fileNameOf(input.fileName);
  try {
    await db.transaction(async tx => {
      await tx.insert(pmcWeightsReports).values({ id, tenantId: input.tenantId, projectId: input.projectId, month, asOf, fileKey: stored.key, fileName, sha256: reportSha256, size: bytes.byteLength, units: summary.units, items: summary.items, progressPercent: (Math.round(summary.progress * 1e6) / 1e4).toFixed(4), createdByUserId: input.userId, source: "nahedh", sourceFileName, sourceFileSha256: file.sha256, sourceFileKey: original.key });
      await tx.insert(auditLogs).values(auditRow(input, input.userId, "pmc.weights_report_stored", {
        source: "nahedh", month, asOf, sourceFileName, sourceFileSha256: file.sha256, sha256: reportSha256, size: bytes.byteLength, units: summary.units, items: summary.items,
        matchedUnits: preview.units.matched, unitsInFile: preview.units.inFile, matchedColumns: preview.columns.matched, columnsInFile: preview.columns.inFile, okCells: preview.cells.ok, otherCells: preview.cells.other,
        approvedNotDone: preview.comparison.approvedNotDone, doneNotApproved: preview.comparison.doneNotApproved, automatic: false,
      }));
    });
  } catch (error) {
    if (isUniqueViolation(error) || isUniqueViolation((error as { cause?: unknown })?.cause)) { const winner = await storedFor(db, input, month); if (winner && winner.sha256 === file.sha256) return { created: false, id: winner.id, month, source: "nahedh" as const }; throw refuse("CONFLICT", "PROJECT_OS_NAHEDH_MONTH_STORED"); }
    throw error;
  }
  await file.discard();
  return { created: true, id, month, source: "nahedh" as const };
}
