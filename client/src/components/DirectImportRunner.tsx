import { useOptionalLanguage } from "@/contexts/optionalLanguage";
import { resolveLanguage } from "@/lib/language";
import { ImportDiffPreview } from "@/components/ImportDiffPreview";
import { SaveTemplateForm, SuggestedTemplateCard } from "@/components/ImportTemplates";
import { Button } from "@/components/ui/button";
import { FileButton, FileDropzone } from "@/components/ds";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { MAX_IMPORT_UPLOAD_BYTES, MAX_IMPORT_UPLOAD_MB, putToStorage, UploadFailure } from "@/lib/uploadLimit";
import { getProjectError } from "@shared/projectErrors";
import type { inferRouterOutputs } from "@trpc/server";
import { FileUp } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import type { AppRouter } from "../../../server/routers";

export type DirectImportView = inferRouterOutputs<AppRouter>["dataImports"]["progress"];
export type DirectImportModule = "pmc.weights" | "pmc.locations" | "pmc.catalog" | "pmc.status" | "pmc.requests" | "pmc.baseline" | "pmc.baselineDates" | "pmc.productivityTargets" | "masterPlanMapping" | "masterPlanSpatial" | "costs" | "purchaseOrders" | "employees" | "timeEntries" | "equipment";

type Props = {
  tenantId: string; projectId: string; moduleCode: DirectImportModule;
  /** The master-plan version a master-plan file belongs to. */
  /** `historical` (210-5): a PMC status file of work finished before the platform */
  context?: { masterPlanVersionId?: string; historical?: boolean };
  isArabic: boolean;
  /** The label of the file chooser. */
  fileLabel: string; analyzeLabel: string;
  /** Q-66 batch 1: the confirm button can name what it writes («Confirm importing 42 rows»). */
  confirmLabel: string | ((view: DirectImportView) => string);
  /** Writes as soon as the analysis finds nothing wrong (the master-plan forms always applied in one click); otherwise the person reads the report and confirms. */
  autoConfirm?: boolean;
  /** Shows the differences preview (new / modified old → new / conflict) before the confirm button, and confirms with the hash of exactly what was shown. For the operational imports. */
  withDiff?: boolean;
  /** The label of a field in the preview, and the sentence for a validation code; a code without a sentence is shown as it is. */
  fieldLabel?: (field: string) => string | undefined;
  errorLabel?: (code: string) => string | undefined;
  /** False when `renderReport` already lists the errors (the PMC report does, with more detail). */
  showErrors?: boolean;
  /** What the importer would do, shown between the verdict and the confirm button. */
  renderReport?: (view: DirectImportView) => React.ReactNode;
  /** Q-56 (5): what a completed import saved, under the «done» line (the PMC importer keeps its report). */
  renderResult?: (view: DirectImportView) => React.ReactNode;
  onCompleted?: (view: DirectImportView) => void;
  /** D-84 (b): the design system's drop area instead of the browser's own file input (which spills past a narrow card); a screen opts in, the others keep their input. */
  dropzone?: boolean;
  /** Q-50 batch 2b: offers the company template the server suggests for this file, and saving a mapping that analysed cleanly as one. For kinds whose columns a person maps (PMC, the ledgers). */
  templates?: boolean;
};

const text = {
  ar: {
    noFile: "اختر ملفًا قبل التحليل.", typeError: "الصيغة المقبولة XLSX أو CSV.", sizeError: `حجم الملف أكبر من الحد المسموح به وهو ${MAX_IMPORT_UPLOAD_MB} ميغابايت.`,
    uploadFailed: "تعذّر رفع الملف إلى التخزين. تحقق من الاتصال وأعد المحاولة.",
    uploading: "جارٍ رفع الملف", analyzing: "جارٍ تحليل الملف", importing: "جارٍ كتابة السجلات", progressLabel: "تقدم المعالجة",
    stage: { queued: "في الانتظار", downloading: "قراءة الملف من التخزين", parsing: "قراءة الصفوف", validating: "التحقق من الصفوف", writing: "حفظ النتيجة" } as Record<string, string>,
    failedTitle: "فشلت المعالجة", importedOn: "استُورد في", errors: "أخطاء التحقق", row: "الصف", moreErrors: "تُعرض أول الأخطاء فقط؛ العدد الكامل أعلاه.",
    rows: "الصفوف", created: "السجلات المنشأة", updated: "السجلات المحدّثة", skipped: "السجلات المتجاوزة", nothingToConfirm: "الملف سليم لكنه لا يغيّر شيئًا: المشروع يحمل هذه البيانات بالفعل.", done: "اكتمل الحفظ",
  },
  en: {
    noFile: "Choose a file before analysing.", typeError: "Accepted formats are XLSX or CSV.", sizeError: `The file is larger than the ${MAX_IMPORT_UPLOAD_MB} MB limit.`,
    uploadFailed: "The file could not be uploaded to storage. Check your connection and try again.",
    uploading: "Uploading the file", analyzing: "Analysing the file", importing: "Writing the records", progressLabel: "Processing progress",
    stage: { queued: "Waiting to start", downloading: "Reading the file from storage", parsing: "Reading the rows", validating: "Validating the rows", writing: "Saving the result" } as Record<string, string>,
    failedTitle: "Processing failed", importedOn: "Imported on", errors: "Validation errors", row: "Row", moreErrors: "Only the first errors are listed; the full count is above.",
    rows: "Rows", created: "Records created", updated: "Records updated", skipped: "Records skipped", nothingToConfirm: "The file is valid but changes nothing: the project already holds this data.", done: "Saved",
  }, ur: {
    noFile: "تجزیہ سے پہلے ایک فائل منتخب کریں۔", typeError: "قابلِ قبول فارمیٹ XLSX یا CSV ہیں۔", sizeError: `فائل ${MAX_IMPORT_UPLOAD_MB} MB کی حد سے بڑی ہے۔`,
    uploadFailed: "فائل اسٹوریج پر اپ لوڈ نہیں ہو سکی۔ اپنا کنکشن دیکھیں اور دوبارہ کوشش کریں۔",
    uploading: "فائل اپ لوڈ ہو رہی ہے", analyzing: "فائل کا تجزیہ ہو رہا ہے", importing: "ریکارڈ لکھے جا رہے ہیں", progressLabel: "کارروائی کی پیش رفت",
    stage: { queued: "شروع ہونے کا انتظار", downloading: "اسٹوریج سے فائل پڑھی جا رہی ہے", parsing: "قطاریں پڑھی جا رہی ہیں", validating: "قطاروں کی توثیق ہو رہی ہے", writing: "نتیجہ محفوظ ہو رہا ہے" } as Record<string, string>,
    failedTitle: "کارروائی ناکام ہو گئی", importedOn: "درآمد کی تاریخ", errors: "توثیق کی غلطیاں", row: "قطار", moreErrors: "صرف پہلی غلطیاں دکھائی گئی ہیں؛ مکمل تعداد اوپر ہے۔",
    rows: "قطاریں", created: "بنائے گئے ریکارڈ", updated: "اپ ڈیٹ ہونے والے ریکارڈ", skipped: "چھوڑے گئے ریکارڈ", nothingToConfirm: "فائل درست ہے مگر اس سے کچھ تبدیل نہیں ہوتا: پروجیکٹ میں یہ ڈیٹا پہلے سے موجود ہے۔", done: "محفوظ ہو گیا",
  },
};

/**
 * The file travels browser → Storage by a signed URL (no request body carries it, so the host's 4.5 MB ceiling does not apply, up to 50 MB), then a background job
 * analyses it and, after confirmation, writes it; this component shows that progress. It is the PMC and master-plan screens' counterpart of the general importer's screen.
 */
/** Q-62: «already imported» says when and under which file name (the server's ALREADY_IMPORTED entry: «2026-11-26 08:10 UTC · villas.xlsx»). */
export function alreadyImportedWhen(error: unknown, label: string): string {
  const issues = (error as { data?: { issues?: Array<{ code?: string; detail?: string }> } } | null)?.data?.issues;
  const detail = Array.isArray(issues) ? issues.find(item => item.code === "ALREADY_IMPORTED")?.detail : undefined;
  return detail ? ` ${label}: ${detail}` : "";
}

export function DirectImportRunner({ tenantId, projectId, moduleCode, context, isArabic, fileLabel, analyzeLabel, confirmLabel, autoConfirm = false, withDiff = false, fieldLabel, errorLabel, showErrors = true, renderReport, renderResult, onCompleted, dropzone = false, templates = false }: Props) {
  const lang = useOptionalLanguage() ?? resolveLanguage(isArabic);
  const t = text[lang];
  const [file, setFile] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [importId, setImportId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const createUpload = trpc.dataImports.createUpload.useMutation();
  const registerUpload = trpc.dataImports.registerUpload.useMutation({ onSuccess: result => setImportId(result.id) });
  const progress = trpc.dataImports.progress.useQuery(
    { tenantId, projectId, importId: importId ?? "00000000-0000-0000-0000-000000000000" },
    { enabled: Boolean(importId), refetchInterval: query => (query.state.data?.status === "analyzing" || query.state.data?.status === "importing" ? 1500 : false) },
  );
  const confirm = trpc.dataImports.confirm.useMutation({ onSuccess: () => { void progress.refetch(); } });
  const view = progress.data;
  const previewable = withDiff && Boolean(view) && (view?.status === "uploaded" || view?.status === "validated");
  const diff = trpc.dataImports.diff.useQuery({ tenantId, projectId, importId: importId ?? "00000000-0000-0000-0000-000000000000" }, { enabled: previewable, retry: false });
  const diffReady = diff.data?.supported ? diff.data : undefined;
  const diffUtils = trpc.useUtils();
  const loadAllDiff = async () => { const all = await diffUtils.dataImports.diff.fetch({ tenantId, projectId, importId: importId!, full: true }); if (!all.supported) throw new Error("PROJECT_OS_IMPORT_DIFF_UNAVAILABLE"); return all; };
  const busy = uploadPercent !== null || createUpload.isPending || registerUpload.isPending;

  // a different module (the PMC kind, the master-plan version) is a different import: start clean
  const identity = `${moduleCode}|${context?.masterPlanVersionId ?? ""}|${context?.historical ? "historical" : ""}`;
  const lastIdentity = useRef(identity);
  useEffect(() => { if (lastIdentity.current !== identity) { lastIdentity.current = identity; setImportId(null); setLocalError(null); setUploadError(null); confirm.reset(); } }, [identity, confirm]);

  const autoConfirmed = useRef<string | null>(null);
  const completed = useRef<string | null>(null);
  useEffect(() => {
    if (!view) return;
    if (autoConfirm && view.status === "validated" && view.external?.canConfirm && autoConfirmed.current !== view.id && !confirm.isPending) { autoConfirmed.current = view.id; confirm.mutate({ tenantId, projectId, importId: view.id }); }
    if (view.status === "completed" && completed.current !== view.id) { completed.current = view.id; onCompleted?.(view); }
  }, [view, autoConfirm, confirm, tenantId, projectId, onCompleted]);

  const start = async () => {
    if (!file) { setLocalError(t.noFile); return; }
    const lower = file.name.toLowerCase();
    const format = lower.endsWith(".csv") ? "csv" : lower.endsWith(".xlsx") ? "xlsx" : null;
    if (!format) { setLocalError(t.typeError); return; }
    if (file.size > MAX_IMPORT_UPLOAD_BYTES) { setLocalError(t.sizeError); return; }
    setLocalError(null); setUploadError(null); setImportId(null); confirm.reset();
    try {
      const target = await createUpload.mutateAsync({ tenantId, projectId, moduleCode, fileName: file.name, sourceFormat: format, context });
      setUploadPercent(0);
      await putToStorage(target.uploadUrl, target.headers, file, setUploadPercent);
      setUploadPercent(null);
      await registerUpload.mutateAsync({ tenantId, projectId, moduleCode, fileName: file.name, sourceFormat: format, uploadKey: target.uploadKey, context });
    } catch (error) {
      setUploadPercent(null);
      setUploadError(error instanceof UploadFailure ? t.uploadFailed : `${getLocalizedProjectError(error, lang)}${alreadyImportedWhen(error, t.importedOn)}`);
    }
  };

  const inFlight = view?.status === "analyzing" || view?.status === "importing";
  const errors = view?.analysis?.errors ?? [];
  return (
    <div className="space-y-3" data-testid="direct-import">
      {dropzone ? <div className="space-y-3">
        <FileDropzone accept={[".xlsx", ".csv"]} maxBytes={MAX_IMPORT_UPLOAD_BYTES} disabled={busy || inFlight} onFiles={files => { setFile(files[0] ?? null); setLocalError(null); }}
          items={file ? [{ id: "file", name: file.name, size: file.size, status: uploadPercent !== null ? "uploading" : importId ? "done" : "queued", progress: uploadPercent ?? undefined }] : []} />
        <Button type="button" className="min-h-[44px]" disabled={!file || busy || inFlight} onClick={() => void start()}><FileUp className="me-1 h-4 w-4" />{analyzeLabel}</Button>
      </div> : <div className="flex flex-wrap items-end gap-3">
        <FileButton label={fileLabel} accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onFile={chosen => { setFile(chosen); setLocalError(null); }} />
        <Button type="button" className="min-h-[44px]" disabled={!file || busy || inFlight} onClick={() => void start()}><FileUp className="me-1 h-4 w-4" />{analyzeLabel}</Button>
      </div>}
      {localError && <p role="alert" className="text-sm text-danger-soft-foreground">{localError}</p>}
      {uploadError && <p role="alert" className="text-sm text-danger-soft-foreground">{uploadError}</p>}
      {uploadPercent !== null && <div role="status" aria-live="polite"><p className="text-sm">{t.uploading} ({uploadPercent}%)</p><progress className="mt-1 h-2 w-full" max={100} value={uploadPercent} aria-label={t.progressLabel} /></div>}
      {view && inFlight && <div role="status" aria-live="polite" data-testid="direct-import-progress">
        <p className="text-sm">{view.status === "analyzing" ? t.analyzing : t.importing}{view.progressStage ? ` — ${t.stage[view.progressStage] ?? view.progressStage}` : ""} ({view.progressPercent}%)</p>
        <progress className="mt-1 h-2 w-full" max={100} value={view.progressPercent} aria-label={t.progressLabel} />
      </div>}
      {view?.status === "failed" && <div role="alert" className="rounded-xl border border-destructive/30 bg-danger-soft p-3 text-sm text-danger-soft-foreground">
        <p className="font-semibold">{t.failedTitle}</p>
        <p className="mt-1">{view.failureReason ? getProjectError(view.failureReason).messages[lang] : t.failedTitle}</p>
      </div>}
      {view && (view.status === "uploaded" || view.status === "validated") && <div className="space-y-3">
        <p className="text-sm">{t.rows}: {view.totalRows}</p>
        {showErrors && errors.length > 0 && <div role="alert" className="rounded-xl border border-destructive/30 bg-danger-soft p-3 text-sm text-danger-soft-foreground"><p className="font-semibold">{t.errors}: {view.analysis?.errorsTotal}</p><ul className="mt-1 space-y-1">{errors.map((error, index) => <li key={`${error.code}-${error.rowNumber}-${index}`}>{error.rowNumber ? `${t.row} ${error.rowNumber} · ` : ""}{errorLabel?.(error.code) ?? error.code}{error.field ? ` (${fieldLabel?.(error.field) ?? error.field})` : ""}</li>)}</ul>{(view.analysis?.errorsTotal ?? 0) > (view.analysis?.errorsListed ?? 0) && <p className="mt-1">{t.moreErrors}</p>}</div>}
        {templates && view.suggestedTemplate && <SuggestedTemplateCard key={`${view.id}:${view.suggestedTemplate.id}`} tenantId={tenantId} projectId={projectId} importId={view.id} template={view.suggestedTemplate} currentMapping={view.analysis?.mapping} language={lang} />}
        {renderReport?.(view)}
        {withDiff && diffReady && <ImportDiffPreview diff={diffReady} isArabic={isArabic} fieldLabel={fieldLabel} loadAll={loadAllDiff} />}
        {withDiff && diff.error && <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(diff.error, lang)}</p>}
        {view.status === "validated" && view.external && !view.external.canConfirm && <p className="text-sm text-muted-foreground">{t.nothingToConfirm}</p>}
        {view.status === "validated" && view.external?.canConfirm && !autoConfirm && <Button type="button" className="min-h-[44px]" disabled={confirm.isPending || (withDiff && !diffReady)} onClick={() => confirm.mutate({ tenantId, projectId, importId: view.id, approvedDiffHash: withDiff ? diffReady?.diffHash : undefined })}>{typeof confirmLabel === "function" ? confirmLabel(view) : confirmLabel}</Button>}
        {templates && view.status === "validated" && <SaveTemplateForm key={view.id} tenantId={tenantId} projectId={projectId} importId={view.id} language={lang} />}
      </div>}
      {view?.status === "completed" && <p role="status" className="rounded-xl bg-success-soft p-3 text-sm font-semibold text-success-soft-foreground">{t.done}: {t.created} {view.createdRows} · {t.updated} {view.updatedRows} · {t.skipped} {view.skippedRows}</p>}
      {view?.status === "completed" && renderResult?.(view)}
      {confirm.error && <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(confirm.error, lang)}</p>}
      {progress.error && <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(progress.error, lang)}</p>}
    </div>
  );
}
