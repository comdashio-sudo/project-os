// Q-81 (1)(2)(5): «My imported files» — every file imported into the project, in one table on the import page: its name, kind, date, who uploaded it,
// how many rows and where it stands. For each, by what the person may do and where the file stands:
//   - «Delete attempt»: an attempt that wrote nothing (refused, or never confirmed) is deleted with its stored file (dataImports.discard);
//   - «Delete import»: a confirmed import is undone — exactly the rows it created — after a window that says, in numbers, what will be deleted, or why it
//     cannot be (rows it only updated, a later schedule import, rows something now depends on, named). The numbers come from the undo itself, run in a
//     transaction that is rolled back (dataImports.rollbackPreview): nothing is deleted until the person confirms;
//   - «Open / replace»: the page that imports that kind, where a new file of the same kind is shown as new / changed / removed before anything is written.
// Every check (who may, which company, which state) is the server's; this screen only offers what the server will accept.
import React, { useState } from "react";
import { Link } from "wouter";
import { Badge, Button, Modal, TableScroll, formatDateTime, formatNumber, type BadgeTone } from "@/components/ds";
import { ImportVersionEditor } from "@/components/ImportVersionEditor";
import { SourceNotice } from "@/components/SectionResilience";
import { LoadingState } from "@/components/ScreenStates";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { pickLanguage, type Language } from "@/lib/language";
import { useCan } from "@/lib/permissions";
import { trpc } from "@/lib/trpc";
import { attemptState, canDiscardAttempt, canRollbackModule, type AttemptState } from "@shared/importAttempts";
import { canReplaceKind, importKindOf } from "@shared/importKinds";
import { getProjectError } from "@shared/projectErrors";
import { useTableSort } from "@/components/ds/DataTable";

const text = {
  ar: { edit: "تعديل", title: "ملفاتي المستوردة", hint: "كل ملف استُورد في هذا المشروع. الحذف يعيد المشروع كما كان قبل الاستيراد، ويُعرض أثره بالأرقام قبل التنفيذ.", empty: "لم يُستورد أي ملف في هذا المشروع بعد.", name: "الملف", kind: "النوع", uploaded: "رُفع (متى ومن)", rows: "الصفوف", state: "الحالة", actions: "الإجراءات", open: "فتح الصفحة", replace: "استبدال بملف جديد", discard: "حذف المحاولة", discardAsk: "حذف هذه المحاولة؟ لم يُكتب منها شيء، ويُحذف ملفها المحفوظ.", rollback: "حذف الاستيراد", rollbackTitle: "حذف هذا الاستيراد", checking: "يُحسب ما سيُحذف…", willDelete: "سيُحذف ما أنشأه هذا الاستيراد وحده، ويعود المشروع كما كان قبله:", willRestore: "ستعود هذه الأنشطة إلى قيمها قبل التحديث:", willRestoreCells: "لا يُحذف صف؛ تُكتب الحالة السابقة من جديد بسجلها، ويبقى سجل الاستيراد كما هو:", cannot: "لا يمكن حذف هذا الاستيراد:", dependsOn: "يعتمد عليه:", villas: "الفلل:", confirm: "احذف الاستيراد", done: "حُذف الاستيراد وسُجّل في سجل التدقيق.", discarded: "حُذفت المحاولة.", unknownUser: "—", state_: { rejected: "مرفوض", awaiting: "بانتظار التأكيد", processing: "قيد المعالجة", imported: "مستورد", undone: "محذوف (تراجع)" } },
  en: { edit: "Edit", title: "My imported files", hint: "Every file imported into this project. Deleting an import puts the project back as it was before it, and shows what it will delete, in numbers, first.", empty: "No file has been imported into this project yet.", name: "File", kind: "Kind", uploaded: "Uploaded (when, by whom)", rows: "Rows", state: "Status", actions: "Actions", open: "Open its page", replace: "Replace with a new file", discard: "Delete attempt", discardAsk: "Delete this attempt? Nothing was written from it, and its stored file is removed.", rollback: "Delete import", rollbackTitle: "Delete this import", checking: "Working out what will be deleted…", willDelete: "Only what this import created is deleted, and the project goes back to how it was before it:", willRestore: "These activities go back to their values before the update:", willRestoreCells: "No row is deleted; the previous status is written again with its own record, and the import's record stays as it is:", cannot: "This import cannot be deleted:", dependsOn: "Depends on it:", villas: "Villas:", confirm: "Delete the import", done: "The import was deleted and recorded in the audit log.", discarded: "The attempt was deleted.", unknownUser: "—", state_: { rejected: "Refused", awaiting: "Awaiting confirmation", processing: "Processing", imported: "Imported", undone: "Deleted (undone)" } },
  ur: { edit: "ترمیم", title: "میری درآمد شدہ فائلیں", hint: "اس منصوبے میں درآمد کی گئی ہر فائل۔ درآمد حذف کرنا منصوبے کو درآمد سے پہلے کی حالت میں لوٹاتا ہے، اور پہلے اعداد میں دکھاتا ہے کہ کیا حذف ہوگا۔", empty: "اس منصوبے میں ابھی کوئی فائل درآمد نہیں ہوئی۔", name: "فائل", kind: "قسم", uploaded: "اپ لوڈ (کب، کس نے)", rows: "قطاریں", state: "حالت", actions: "اقدامات", open: "صفحہ کھولیں", replace: "نئی فائل سے بدلیں", discard: "کوشش حذف کریں", discardAsk: "یہ کوشش حذف کریں؟ اس سے کچھ نہیں لکھا گیا، اور اس کی محفوظ فائل ہٹا دی جائے گی۔", rollback: "درآمد حذف کریں", rollbackTitle: "یہ درآمد حذف کریں", checking: "حساب ہو رہا ہے کہ کیا حذف ہوگا…", willDelete: "صرف وہی حذف ہوگا جو اس درآمد نے بنایا، اور منصوبہ اس سے پہلے کی حالت میں لوٹے گا:", willRestore: "یہ سرگرمیاں اپ ڈیٹ سے پہلے کی قدروں پر لوٹیں گی:", willRestoreCells: "کوئی سطر حذف نہیں ہوتی؛ پچھلی حالت اپنے ریکارڈ کے ساتھ دوبارہ لکھی جاتی ہے، اور درآمد کا ریکارڈ ویسا ہی رہتا ہے:", cannot: "یہ درآمد حذف نہیں ہو سکتی:", dependsOn: "اس پر منحصر:", villas: "ولاز:", confirm: "درآمد حذف کریں", done: "درآمد حذف ہو گئی اور آڈٹ لاگ میں درج ہوئی۔", discarded: "کوشش حذف ہو گئی۔", unknownUser: "—", state_: { rejected: "مسترد", awaiting: "تصدیق کا منتظر", processing: "زیرِ عمل", imported: "درآمد شدہ", undone: "حذف شدہ (واپسی)" } },
};
/** What the undo would delete, by kind of row (said «kind: count», so no number agreement is needed in any language). */
const ROW_KINDS: Record<string, { ar: string; en: string; ur: string }> = {
  activities: { ar: "الأنشطة", en: "Activities", ur: "سرگرمیاں" }, wbsItems: { ar: "بنود WBS", en: "WBS items", ur: "WBS آئٹمز" }, wbs: { ar: "بنود WBS", en: "WBS items", ur: "WBS آئٹمز" },
  budgetLines: { ar: "بنود الميزانية", en: "Budget lines", ur: "بجٹ سطریں" }, contracts: { ar: "العقود", en: "Contracts", ur: "معاہدے" }, materials: { ar: "المواد", en: "Materials", ur: "مواد" },
  relationships: { ar: "العلاقات بين الأنشطة", en: "Activity relationships", ur: "سرگرمیوں کے تعلقات" }, assignments: { ar: "تخصيصات الموارد", en: "Resource assignments", ur: "وسائل کی تفویض" },
  resources: { ar: "الموارد", en: "Resources", ur: "وسائل" }, calendars: { ar: "التقاويم", en: "Calendars", ur: "کیلنڈر" }, codeTypes: { ar: "أنواع الرموز", en: "Code types", ur: "کوڈ کی اقسام" },
  codeValues: { ar: "قيم الرموز", en: "Code values", ur: "کوڈ کی قدریں" }, codeAssignments: { ar: "رموز الأنشطة", en: "Activity codes", ur: "سرگرمی کوڈ" },
  // I3 04-12 17:38 (4): a PMC status file — each villa-activity cell it moved goes back to its status before the file
  cells: { ar: "خلايا (فيلا × نشاط) تعود إلى حالتها قبل الملف", en: "Cells (villa × activity) back to their status before the file", ur: "خانے (ولا × سرگرمی) فائل سے پہلے کی حالت پر" },
};
/** The villas a blocked undo names, at most this many on screen (the count says how many more). */
const VILLAS_SHOWN = 40;
/** The rows that can depend on what an import created, named for the person (the table's own name when this list does not know it). */
const DEPENDENTS: Record<string, { ar: string; en: string; ur: string }> = {
  progress_entries: { ar: "تقدّم مسجَّل على الأنشطة", en: "progress recorded on its activities", ur: "سرگرمیوں پر درج پیش رفت" },
  site_daily_report_lines: { ar: "سطور تقارير يومية", en: "daily report lines", ur: "روزانہ رپورٹ کی سطریں" },
  cost_entries: { ar: "قيود تكلفة", en: "cost entries", ur: "لاگت کے اندراجات" }, commitments: { ar: "التزامات", en: "commitments", ur: "وعدے" },
  subcontract_certificates: { ar: "شهادات مقاولي الباطن", en: "subcontract certificates", ur: "ذیلی ٹھیکیدار سرٹیفکیٹ" }, purchase_orders: { ar: "أوامر شراء", en: "purchase orders", ur: "خریداری آرڈرز" },
  activities: { ar: "أنشطة", en: "activities", ur: "سرگرمیاں" }, budget_lines: { ar: "بنود ميزانية", en: "budget lines", ur: "بجٹ سطریں" },
};
const TONE: Record<AttemptState, BadgeTone> = { rejected: "danger", awaiting: "warning", processing: "neutral", imported: "success", undone: "neutral" };

type Preview = { canRollback: true; deleted: Record<string, number>; restored: Record<string, number> } | { canRollback: false; reason: string; blockedBy: string | null; villas?: string[] };

export function ImportedFilesList({ tenantId, projectId, language }: { tenantId: string; projectId: string; language: Language }) {
  const t = pickLanguage(language, text);
  const utils = trpc.useUtils();
  const imports = trpc.dataImports.list.useQuery({ tenantId, projectId }, { enabled: Boolean(tenantId && projectId) });
  const canManage = useCan("project.manage", projectId);
  const [message, setMessage] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ id: string; fileName: string } | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [editing, setEditing] = useState<{ id: string; fileName: string; path: string } | null>(null);
  const refresh = () => { void utils.dataImports.list.invalidate(); };
  const discard = trpc.dataImports.discard.useMutation({ onSuccess: () => { setMessage(t.discarded); refresh(); } });
  const previewRollback = trpc.dataImports.rollbackPreview.useMutation({ onSuccess: result => setPreview(result as Preview) });
  const rollback = trpc.dataImports.rollback.useMutation({ onSuccess: () => { setAsking(null); setPreview(null); setMessage(t.done); refresh(); } });
  const openRollback = (row: { id: string; fileName: string }) => { setMessage(null); setPreview(null); rollback.reset(); setAsking(row); previewRollback.mutate({ tenantId, projectId, importId: row.id }); };
  const rows = imports.data ?? [];
  const files = useTableSort(rows, { name: row => row.fileName, kind: row => pickLanguage(language, importKindOf(row.moduleCode).label), uploaded: row => new Date(row.createdAt), rows: row => Number(row.totalRows ?? 0), state: row => attemptState({ status: row.status, errorCount: Number(row.errorCount ?? 0) }) });
  const failure = discard.error ?? rollback.error ?? previewRollback.error;
  const word = (map: Record<string, { ar: string; en: string; ur: string }>, key: string) => (map[key] ? pickLanguage(language, map[key]) : key);

  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius)] border border-border bg-card p-4" aria-label={t.title} data-imported-files>
      <div><h2 className="text-base font-semibold">{t.title}</h2><p className="mt-1 text-sm text-muted-foreground">{t.hint}</p></div>
      <SourceNotice query={imports} isArabic={language === "ar"} title={t.title} />
      {message ? <p role="status" className="text-sm">{message}</p> : null}
      {failure && !asking ? <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(failure, language)}</p> : null}
      {imports.isLoading ? <LoadingState isArabic={language === "ar"} label={t.title} shape="table" rows={4} /> : imports.data && !rows.length ? <p className="text-sm text-muted-foreground">{t.empty}</p> : rows.length ? (
        <TableScroll label={t.title}>
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="text-xs text-muted-foreground"><tr>{([["name", t.name], ["kind", t.kind], ["uploaded", t.uploaded], ["rows", t.rows], ["state", t.state]] as const).map(([key, head]) => <th key={key} scope="col" aria-sort={files.ariaSort(key)} className="p-1 text-start font-medium">{files.header(key, head)}</th>)}<th scope="col" className="p-2 text-start font-medium">{t.actions}</th></tr></thead>
            <tbody className="divide-y">
              {files.rows.map(row => {
                const attempt = attemptState({ status: row.status, errorCount: Number(row.errorCount ?? 0) });
                const kind = importKindOf(row.moduleCode);
                return (
                  <tr key={row.id} data-imported-file={row.id} data-attempt={attempt}>
                    <th scope="row" className="max-w-[11rem] truncate p-2 text-start font-medium" title={row.fileName}><bdi>{row.fileName}</bdi></th>
                    <td className="p-2">{pickLanguage(language, kind.label)}</td>
                    <td className="p-2"><span className="block tabular-nums"><bdi>{formatDateTime(row.createdAt, language)}</bdi></span><span className="block text-xs text-muted-foreground"><bdi>{row.createdByName ?? t.unknownUser}</bdi></span></td>
                    <td className="p-2 tabular-nums">{formatNumber(Number(row.totalRows ?? 0))}</td>
                    <td className="p-2"><Badge tone={TONE[attempt]}>{t.state_[attempt]}</Badge></td>
                    <td className="p-2 align-top">
                      <div className="flex min-w-[9.5rem] flex-col items-stretch gap-2">
                        <Link href={`/projects/${tenantId}/${projectId}/${kind.path}`} className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-[var(--radius)] border border-border px-3 text-sm hover:bg-muted md:min-h-9">{t.open}</Link>
                        {/* Q-81 (1): replace this import with a newer file of the same kind — the importer opens ready for it, and shows the differences before writing */}
                        {attempt === "imported" && canReplaceKind(row.moduleCode) ? <Link href={`/projects/${tenantId}/${projectId}/${kind.path}?replace=${row.id}`} data-replace-link className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-[var(--radius)] border border-border px-3 text-sm hover:bg-muted md:min-h-9">{t.replace}</Link> : null}
                        {/* Q-81 (3): a confirmed spreadsheet import edited in a sheet and saved as a new version (reviewed and confirmed on its page) */}
                        {attempt === "imported" && (row.sourceFormat === "xlsx" || row.sourceFormat === "csv") ? <Button size="md" variant="secondary" aria-expanded={editing?.id === row.id} onClick={() => { setMessage(null); setEditing(editing?.id === row.id ? null : { id: row.id, fileName: row.fileName, path: `/projects/${tenantId}/${projectId}/${kind.path}` }); }}>{t.edit}</Button> : null}
                        {canDiscardAttempt(attempt) ? <Button size="md" variant="secondary" disabled={discard.isPending} onClick={() => { setMessage(null); if (window.confirm(t.discardAsk)) discard.mutate({ tenantId, projectId, importId: row.id }); }}>{t.discard}</Button> : null}
                        {attempt === "imported" && canRollbackModule(row.moduleCode) && canManage ? <Button size="md" variant="danger" onClick={() => openRollback(row)}>{t.rollback}</Button> : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableScroll>
      ) : null}
      {editing ? <ImportVersionEditor key={editing.id} tenantId={tenantId} projectId={projectId} importId={editing.id} fileName={editing.fileName} pagePath={editing.path} language={language} onClose={() => setEditing(null)} /> : null}
      <Modal open={Boolean(asking)} onOpenChange={open => { if (!open) { setAsking(null); setPreview(null); } }} title={t.rollbackTitle} line={asking ? `\u2068${asking.fileName}\u2069` : undefined} danger loading={rollback.isPending}
        confirmLabel={preview?.canRollback ? t.confirm : undefined} onConfirm={preview?.canRollback && asking ? () => rollback.mutate({ tenantId, projectId, importId: asking.id }) : undefined}>
        <div className="flex flex-col gap-2 text-sm" data-rollback-preview>
          {previewRollback.isPending ? <LoadingState isArabic={language === "ar"} label={t.checking} shape="list" rows={2} /> : null}
          {previewRollback.error ? <p role="alert" className="text-danger-soft-foreground">{getLocalizedProjectError(previewRollback.error, language)}</p> : null}
          {preview?.canRollback ? (
            <>
              {Object.keys(preview.deleted).some(key => preview.deleted[key]) ? <><p>{t.willDelete}</p><ul className="list-disc ps-5" data-rollback-counts>{Object.entries(preview.deleted).filter(([, count]) => count > 0).map(([key, count]) => <li key={key} data-rollback-count={key}>{word(ROW_KINDS, key)}: <bdi>{formatNumber(count)}</bdi></li>)}</ul></> : null}
              {Object.keys(preview.restored).some(key => preview.restored[key]) ? <><p>{"cells" in preview.restored ? t.willRestoreCells : t.willRestore}</p><ul className="list-disc ps-5" data-rollback-restored>{Object.entries(preview.restored).map(([key, count]) => <li key={key} data-rollback-restore={key}>{word(ROW_KINDS, key)}: <bdi>{formatNumber(count)}</bdi></li>)}</ul></> : null}
            </>
          ) : null}
          {preview && !preview.canRollback ? (
            <div role="alert" className="rounded-[var(--radius)] border border-destructive/30 bg-danger-soft p-3 text-danger-soft-foreground" data-rollback-blocked>
              <p className="font-semibold">{t.cannot}</p>
              <p className="mt-1">{pickLanguage(language, getProjectError(preview.reason).messages)}</p>
              {preview.blockedBy ? <p className="mt-1" data-rollback-blocked-by={preview.blockedBy}>{t.dependsOn} {word(DEPENDENTS, preview.blockedBy)}</p> : null}
              {preview.villas?.length ? <p className="mt-1" data-rollback-villas={preview.villas.length}>{t.villas} <bdi>{preview.villas.slice(0, VILLAS_SHOWN).join(language === "en" ? ", " : "، ")}</bdi>{preview.villas.length > VILLAS_SHOWN ? <> (+<bdi>{formatNumber(preview.villas.length - VILLAS_SHOWN)}</bdi>)</> : null}</p> : null}
            </div>
          ) : null}
          {rollback.error ? <p role="alert" className="text-danger-soft-foreground">{getLocalizedProjectError(rollback.error, language)}</p> : null}
        </div>
      </Modal>
    </section>
  );
}
