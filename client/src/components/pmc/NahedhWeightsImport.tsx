// Owner's order 2026-12-21: «استيراد ملف ناهض» on the weights report — the consultant's export turned into the month's weights report with the platform's weights.
// Choose the file → it is uploaded straight to Storage → the server's preview (nothing written): units and columns matched, the «Ok» cells, the file's own
// ratio per unit against the one computed with the platform's weights, the platform's progress beside the consultant's, and what did not match. Then
// «تقرير الأوزان من ناهض (Excel)» downloads the report (with its comparison sheets), and «حفظ كتقرير الشهر» (PMC management) stores it in the monthly archive beside
// the platform's own report. The platform's progress is never changed. Every figure is the server's (server/pmcNahedhWeights.ts).
import React, { useState } from "react";
import { FileSpreadsheet, Save } from "lucide-react";
import { Button, Field, FileButton, TextInput, formatNumber } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { WriteGate } from "@/lib/permissions";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { useDirectUpload } from "@/lib/useDirectUpload";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const NAHEDH_TEXT = {
  ar: {
    open: "استيراد ملف ناهض", title: "استيراد ملف ناهض إلى تقرير الأوزان", hint: "ارفع ملف Excel المصدَّر من منصة ناهض. تُطابَق الوحدات بالمنطقة والبلوك ورقم الوحدة، والبنود برقم طلب الاستلام (WIR)، وتُحسب النسب بأوزان المنصة. «Ok» = معتمد (100%)، وأي قيمة أخرى = 0. لا يتغير إنجاز المنصة.",
    choose: "اختيار ملف ناهض", uploading: "جارٍ رفع الملف…", reading: "جارٍ قراءة الملف…", close: "إغلاق", asOf: "تاريخ التقرير",
    fileDate: (date: string) => `تاريخ الملف: ${date}`, noFileDate: "لا تاريخ في الملف: اختر تاريخ التقرير.", older: "صيغة تصدير أقدم (صف الأسماء العربية قبل WIR)",
    units: (matched: number, total: number) => `الوحدات المطابقة: ${matched} من ${total} في الملف`, byNumber: (count: number) => `منها ${count} بالرقم وحده (المنطقة أو البلوك مكتوبة بشكل آخر)`,
    columns: (matched: number, total: number) => `البنود المطابقة: ${matched} من ${total} عمودًا في الملف`, methods: (code: number, number: number, owner: number) => `برمز WIR كاملًا ${code}، برقمه الأخير ${number}، بربط المالك ${owner}`,
    cells: (ok: number, dash: number, other: number) => `الخلايا: Ok = ${ok}، «-» أو فارغ = ${dash}، قيم أخرى (تُحسب 0) = ${other}`,
    ratio: (equal: number, compared: number) => `نسبة الوحدة في الملف تساوي المحسوبة بأوزان المنصة في ${equal} من ${compared} وحدة`, maxDifference: (value: string) => `أكبر فرق ${value}%`,
    weights: (different: number, compared: number) => `أوزان البنود في ملف ناهض تختلف عن أوزان المنصة في ${different} من ${compared} بندًا`,
    progress: (consultant: string, platform: string) => `إنجاز المشروع: حسب الاستشاري ${consultant}%، وحسب المنصة ${platform}%`,
    cross: (approvedNotDone: number, doneNotApproved: number) => `معتمد من الاستشاري وغير منتهٍ في المنصة: ${approvedNotDone} — منتهٍ في المنصة وغير معتمد: ${doneNotApproved}`,
    notInProject: "وحدات في الملف ليست في المشروع", notInFile: "وحدات المشروع غير الموجودة في الملف (تُحسب 0)", unmatchedColumns: "أعمدة في الملف بلا بند في المنصة", itemsNotInFile: "بنود المنصة غير الموجودة في الملف (تُحسب 0)", ratioDifferences: "وحدات تختلف نسبتها",
    duplicate: "عمود ثانٍ لبند مطابق", noItem: "لا بند بهذا الـWIR",
    excel: "تقرير الأوزان من ناهض (Excel)", store: "حفظ كتقرير الشهر (ناهض)", stored: "حُفظ تقرير ناهض لهذا الشهر في التقارير المحفوظة.", already: "هذا الملف محفوظ من قبل تقريرًا لهذا الشهر.", otherStored: (name: string) => `لهذا الشهر تقرير ناهض محفوظ من ملف آخر (${name}).`,
    nothing: "لم يطابق شيء: لا يُحفظ التقرير.", exported: (units: number, items: number, progress: string) => `صُدِّر التقرير: ${units} وحدة × ${items} بند، إنجاز الاستشاري الموزون ${progress}%.`, month: (month: string) => `الشهر: ${month}`,
  },
  en: {
    open: "Import a Nahedh file", title: "Import a Nahedh file into the weights report", hint: "Upload the Excel exported from the Nahedh platform. Units are matched by zone, block and unit number, items by their inspection request (WIR), and the figures use the platform's weights. «Ok» = approved (100%); any other value = 0. The platform's progress does not change.",
    choose: "Choose the Nahedh file", uploading: "Uploading the file…", reading: "Reading the file…", close: "Close", asOf: "Report date",
    fileDate: (date: string) => `File date: ${date}`, noFileDate: "No date in the file: choose the report date.", older: "An older export layout (a row of Arabic names before the WIR)",
    units: (matched: number, total: number) => `Units matched: ${matched} of ${total} in the file`, byNumber: (count: number) => `${count} of them by number only (zone or block written differently)`,
    columns: (matched: number, total: number) => `Items matched: ${matched} of ${total} columns in the file`, methods: (code: number, number: number, owner: number) => `by full WIR ${code}, by its last number ${number}, by the owner's link ${owner}`,
    cells: (ok: number, dash: number, other: number) => `Cells: Ok = ${ok}, «-» or empty = ${dash}, other values (counted 0) = ${other}`,
    ratio: (equal: number, compared: number) => `The file's unit ratio equals the one computed with the platform's weights for ${equal} of ${compared} units`, maxDifference: (value: string) => `largest difference ${value}%`,
    weights: (different: number, compared: number) => `The Nahedh file's item weights differ from the platform's for ${different} of ${compared} items`,
    progress: (consultant: string, platform: string) => `Project progress: by the consultant ${consultant}%, by the platform ${platform}%`,
    cross: (approvedNotDone: number, doneNotApproved: number) => `Approved by the consultant, not done on the platform: ${approvedNotDone} — done on the platform, not approved: ${doneNotApproved}`,
    notInProject: "Units of the file not in the project", notInFile: "Project units not in the file (counted 0)", unmatchedColumns: "Columns of the file with no platform item", itemsNotInFile: "Platform items not in the file (counted 0)", ratioDifferences: "Units whose ratio differs",
    duplicate: "A second column for a matched item", noItem: "No item has this WIR",
    excel: "Weights report from Nahedh (Excel)", store: "Store as the month's report (Nahedh)", stored: "The Nahedh report of this month is stored in the stored reports.", already: "This file is already stored as this month's report.", otherStored: (name: string) => `This month already has a Nahedh report from another file (${name}).`,
    nothing: "Nothing matched: the report is not stored.", exported: (units: number, items: number, progress: string) => `Report exported: ${units} units × ${items} items, consultant's weighted progress ${progress}%.`, month: (month: string) => `Month: ${month}`,
  },
  ur: {
    open: "ناہض فائل درآمد کریں", title: "ناہض فائل کو اوزان کی رپورٹ میں درآمد کریں", hint: "ناہض پلیٹ فارم سے برآمد شدہ Excel اپ لوڈ کریں۔ یونٹس زون، بلاک اور یونٹ نمبر سے، اور اشیاء معائنے کی درخواست (WIR) سے ملائی جاتی ہیں، اور شرحیں پلیٹ فارم کے اوزان سے حساب ہوتی ہیں۔ «Ok» = منظور (100%)، کوئی اور قدر = 0۔ پلیٹ فارم کی پیش رفت نہیں بدلتی۔",
    choose: "ناہض فائل منتخب کریں", uploading: "فائل اپ لوڈ ہو رہی ہے…", reading: "فائل پڑھی جا رہی ہے…", close: "بند کریں", asOf: "رپورٹ کی تاریخ",
    fileDate: (date: string) => `فائل کی تاریخ: ${date}`, noFileDate: "فائل میں کوئی تاریخ نہیں: رپورٹ کی تاریخ منتخب کریں۔", older: "پرانی برآمدی شکل (WIR سے پہلے عربی ناموں کی قطار)",
    units: (matched: number, total: number) => `ملائی گئی یونٹس: فائل کی ${total} میں سے ${matched}`, byNumber: (count: number) => `ان میں سے ${count} صرف نمبر سے (زون یا بلاک مختلف لکھا ہوا)`,
    columns: (matched: number, total: number) => `ملائی گئی اشیاء: فائل کے ${total} کالموں میں سے ${matched}`, methods: (code: number, number: number, owner: number) => `پورے WIR سے ${code}، آخری نمبر سے ${number}، مالک کے ربط سے ${owner}`,
    cells: (ok: number, dash: number, other: number) => `خانے: Ok = ${ok}، «-» یا خالی = ${dash}، دوسری قدریں (0 شمار) = ${other}`,
    ratio: (equal: number, compared: number) => `فائل میں یونٹ کی شرح پلیٹ فارم کے اوزان سے حساب شدہ شرح کے برابر ہے: ${compared} میں سے ${equal} یونٹس`, maxDifference: (value: string) => `سب سے بڑا فرق ${value}%`,
    weights: (different: number, compared: number) => `ناہض فائل میں اشیاء کے اوزان پلیٹ فارم سے مختلف ہیں: ${compared} میں سے ${different} اشیاء`,
    progress: (consultant: string, platform: string) => `منصوبے کی پیش رفت: مشیر کے مطابق ${consultant}%، پلیٹ فارم کے مطابق ${platform}%`,
    cross: (approvedNotDone: number, doneNotApproved: number) => `مشیر نے منظور کیا، پلیٹ فارم پر مکمل نہیں: ${approvedNotDone} — پلیٹ فارم پر مکمل، منظور نہیں: ${doneNotApproved}`,
    notInProject: "فائل کی یونٹس جو منصوبے میں نہیں", notInFile: "منصوبے کی یونٹس جو فائل میں نہیں (0 شمار)", unmatchedColumns: "فائل کے کالم جن کی پلیٹ فارم میں کوئی شے نہیں", itemsNotInFile: "پلیٹ فارم کی اشیاء جو فائل میں نہیں (0 شمار)", ratioDifferences: "یونٹس جن کی شرح مختلف ہے",
    duplicate: "ملائی گئی شے کا دوسرا کالم", noItem: "اس WIR کی کوئی شے نہیں",
    excel: "ناہض سے اوزان کی رپورٹ (Excel)", store: "مہینے کی رپورٹ کے طور پر محفوظ کریں (ناہض)", stored: "اس مہینے کی ناہض رپورٹ محفوظ رپورٹوں میں محفوظ ہو گئی۔", already: "یہ فائل اس مہینے کی رپورٹ کے طور پر پہلے سے محفوظ ہے۔", otherStored: (name: string) => `اس مہینے کی ناہض رپورٹ ایک اور فائل (${name}) سے پہلے سے محفوظ ہے۔`,
    nothing: "کچھ نہیں ملا: رپورٹ محفوظ نہیں ہوگی۔", exported: (units: number, items: number, progress: string) => `رپورٹ برآمد ہو گئی: ${units} یونٹس × ${items} اشیاء، مشیر کی وزنی پیش رفت ${progress}%۔`, month: (month: string) => `مہینہ: ${month}`,
  },
};

function saveBase64(fileName: string, base64: string) {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: XLSX }));
  const link = document.createElement("a"); link.href = url; link.download = fileName; link.click(); URL.revokeObjectURL(url);
}
const pct = (fraction: number) => formatNumber(fraction * 100, 2);

/** The button; the import itself (its upload and its queries) exists only once it is opened. */
export function NahedhWeightsImport({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, NAHEDH_TEXT);
  const [open, setOpen] = useState(false);
  if (!open) return <Button type="button" variant="secondary" className="min-h-11" icon={<FileSpreadsheet className="h-4 w-4" />} onClick={() => setOpen(true)} data-nahedh-open="">{t.open}</Button>;
  return <NahedhImportPanel tenantId={tenantId} projectId={projectId} onClose={() => setOpen(false)} />;
}

function NahedhImportPanel({ tenantId, projectId, onClose }: { tenantId: string; projectId: string; onClose: () => void }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, NAHEDH_TEXT);
  const scope = { tenantId, projectId };
  const [picked, setPicked] = useState<{ uploadKey: string; fileName: string } | null>(null);
  const [asOf, setAsOf] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const upload = useDirectUpload({ ...scope, purpose: "consultantExport" });
  const preview = trpc.pmc.nahedhWeightsPreview.useMutation();
  const exportReport = trpc.pmc.nahedhWeightsExport.useMutation({ onSuccess: file => { saveBase64(file.fileName, file.base64); setNotice(t.exported(file.units, file.items, formatNumber(file.progressPercent, 2))); } });
  const confirm = trpc.pmc.nahedhWeightsConfirm.useMutation({ onSuccess: result => { setNotice(result.created ? t.stored : t.already); void utils.pmc.weightsReports.invalidate(scope); } });
  const body = (file = picked, day = asOf) => (file ? { ...scope, ...file, ...(day ? { asOf: day } : {}), locale: language } : null);
  const ask = (file = picked, day = asOf) => { const input = body(file, day); if (input) preview.mutate(input); };
  const choose = async (file: File | null) => {
    setNotice(null); setLocalError(null); confirm.reset(); exportReport.reset(); preview.reset();
    if (!file) return;
    let uploadKey: string;
    try { uploadKey = await upload.upload(file, file.type || XLSX); } catch (error) { setLocalError(error instanceof Error ? error.message : String(error)); return; }
    const next = { uploadKey, fileName: file.name };
    setPicked(next); setAsOf(null); ask(next, null);
  };
  const data = preview.data; const p = data?.preview;
  const failure = preview.error ?? exportReport.error ?? confirm.error;
  const list = (title: string, rows: string[], key: string) => (rows.length ? (
    <details className="rounded-lg border border-border p-2" data-nahedh-list={key}><summary className="min-h-11 cursor-pointer py-2 font-medium">{title} ({formatNumber(rows.length, 0)})</summary>
      <ul className="max-h-48 list-inside list-disc overflow-auto text-xs" dir="auto">{rows.slice(0, 200).map((row, index) => <li key={index}><bdi>{row}</bdi></li>)}</ul></details>
  ) : null);
  const blocked = Boolean(data && (!data.canConfirm || (data.stored && !data.stored.sameFile)));
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-3" aria-label={t.title} data-nahedh-import="">
      <div className="flex items-start justify-between gap-2">
        <div><h4 className="font-semibold">{t.title}</h4><p className="text-sm text-muted-foreground">{t.hint}</p></div>
        <Button type="button" variant="ghost" className="min-h-11" onClick={onClose}>{t.close}</Button>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <FileButton label={t.choose} accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onFile={file => { void choose(file); }} disabled={upload.busy || preview.isPending} />
        {picked && <Field label={t.asOf}>{props => <TextInput {...props} type="date" dir="ltr" className="min-h-11" value={asOf ?? data?.asOf ?? ""} onChange={event => { if (DAY.test(event.target.value)) { setAsOf(event.target.value); ask(picked, event.target.value); } }} />}</Field>}
      </div>
      {upload.busy && <p role="status" className="text-sm">{t.uploading}</p>}
      {preview.isPending && <p role="status" className="text-sm">{t.reading}</p>}
      {localError && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger-soft-foreground">{localError}</p>}
      {failure && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger-soft-foreground">{getLocalizedProjectError(failure, language)}</p>}
      {data && p && (
        <div className="space-y-2 text-sm" data-nahedh-preview="">
          <p>{p.exportDate ? t.fileDate(p.exportDate) : t.noFileDate} · {t.month(data.month)}{p.layout === "older" ? ` · ${t.older}` : ""}</p>
          <ul className="list-inside list-disc space-y-1">
            <li data-nahedh-units="">{t.units(p.units.matched, p.units.inFile)}{p.units.byNumberOnly ? ` — ${t.byNumber(p.units.byNumberOnly)}` : ""}</li>
            <li data-nahedh-columns="">{t.columns(p.columns.matched, p.columns.inFile)} ({t.methods(p.columns.byCode, p.columns.byNumber, p.columns.byOwner)})</li>
            <li data-nahedh-cells="">{t.cells(p.cells.ok, p.cells.dash, p.cells.other)}</li>
            {p.ratio.compared > 0 && <li data-nahedh-ratio="">{t.ratio(p.ratio.equal, p.ratio.compared)}{p.ratio.different ? ` — ${t.maxDifference(pct(p.ratio.maxDifference))}` : ""}</li>}
            {p.weights.compared > 0 && p.weights.different > 0 && <li data-nahedh-weights="">{t.weights(p.weights.different, p.weights.compared)}</li>}
            <li data-nahedh-progress="">{t.progress(pct(p.consultantProgress), pct(p.platformProgress))}</li>
            <li data-nahedh-cross="">{t.cross(p.comparison.approvedNotDone, p.comparison.doneNotApproved)}</li>
          </ul>
          {list(t.notInProject, p.units.notInProject.map(unit => `${unit.zone}-${unit.block}-${unit.unit} (#${unit.row})`), "not-in-project")}
          {list(t.notInFile, p.units.projectUnitsNotInFile.map(unit => `${unit.zone}-${unit.block}-${unit.unit}`), "not-in-file")}
          {list(t.unmatchedColumns, p.columns.unmatched.map(column => `${column.column}: ${column.wir ?? "—"} · ${column.activity} — ${column.reason === "DUPLICATE" ? t.duplicate : t.noItem}`), "columns")}
          {list(t.itemsNotInFile, p.columns.itemsNotInFile.map(item => `${item.code}${item.wir ? ` (${item.wir})` : ""} · ${item.name}`), "items")}
          {list(t.ratioDifferences, p.ratio.examples.map(row => `${row.zone}-${row.block}-${row.unit}: ${pct(row.file)}% → ${pct(row.computed)}%`), "ratio")}
          {data.stored && <p role="note" className="rounded-lg bg-muted p-2">{data.stored.sameFile ? t.already : t.otherStored(data.stored.fileName ?? "")}</p>}
          {!data.canConfirm && <p role="note" className="rounded-lg bg-muted p-2">{t.nothing}</p>}
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="secondary" className="min-h-11" icon={<FileSpreadsheet className="h-4 w-4" />} loading={exportReport.isPending} data-nahedh-excel="" onClick={() => { const input = body(); if (input) exportReport.mutate(input); }}>{t.excel}</Button>
            <WriteGate permission="project.pmc.manage" projectId={projectId}>
              <Button type="button" className="min-h-11" icon={<Save className="h-4 w-4" />} loading={confirm.isPending} disabled={blocked} data-nahedh-store=""
                onClick={() => { if (picked) confirm.mutate({ ...scope, ...picked, ...(asOf ? { asOf } : {}), approvedSha256: data.fileSha256 }); }}>{t.store}</Button>
            </WriteGate>
          </div>
        </div>
      )}
      {notice && <p role="status" className="text-sm" data-nahedh-notice="">{notice}</p>}
    </section>
  );
}
