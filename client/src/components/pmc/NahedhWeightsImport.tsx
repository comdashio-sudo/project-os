// Owner's order 2026-12-21, corrected 2026-12-22: «استيراد ملف ناهض» on the weights report — the consultant's export turned into the month's weights report.
//   1. the project's weights table (its monthly sheet), uploaded once by a PMC manager: the report's items, their names and their order;
//   2. the Nahedh file, uploaded straight to Storage → the server's preview (nothing written): whether every villa's ratio equals Nahedh's, the items and their weights,
//      and the platform's progress beside it. Then the Excel, and storing it as the month's report — possible only when every ratio agrees; a month already stored is
//      replaced only by the person's own choice.
// The platform's progress is never changed. Every figure is the server's (server/pmcNahedhWeights.ts).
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
    open: "استيراد ملف ناهض",
    title: "استيراد ملف ناهض إلى تقرير الأوزان",
    hint: "ارفع ملف Excel المصدَّر من منصة ناهض. يخرج التقرير بكل بنود ناهض وفلله وأوزانه، فتساوي نسبة كل فيلا نسبتها في ناهض. «Ok» = معتمد (100%)، وأي قيمة أخرى = 0. لا يتغير إنجاز المنصة.",
    table: "جدول الأوزان",
    tableHint: "يُرفع مرة واحدة: ملف تقرير الأوزان الشهري (Excel). منه أسماء البنود وترتيبها وأقسامها.",
    noTable: "لم يُحفظ جدول أوزان بعد. بدونه قد تظهر أسماء البنود كما في ملف ناهض (بالإنجليزي).",
    savedTable: (name: string, items: number) => `الجدول المحفوظ: ${name} — ${items} بندًا`,
    chooseTable: "رفع جدول الأوزان",
    replaceTable: "استبدال جدول الأوزان",
    choose: "اختيار ملف ناهض",
    uploading: "جارٍ رفع الملف…",
    reading: "جارٍ قراءة الملف…",
    close: "إغلاق",
    asOf: "تاريخ التقرير",
    fileDate: (date: string) => `تاريخ الملف: ${date}`,
    noFileDate: "لا تاريخ في الملف: اختر تاريخ التقرير.",
    older: "صيغة تصدير أقدم (صف الأسماء العربية قبل WIR)",
    agree: (count: number) => `نسبة الإنجاز مطابقة لناهض في كل الفلل (${count})`,
    differ: (count: number, total: number, max: string) => `نسبة الإنجاز تختلف عن ناهض في ${count} من ${total} فيلا، وأكبر فرق ${max}%. لا يُحفظ التقرير قبل أن تتطابق.`,
    progress: (consultant: string, file: string | null) => `إنجاز المشروع في التقرير: ${consultant}%${file ? `، وفي ملف ناهض: ${file}%` : ""}`,
    platform: (value: string) => `إنجاز المنصة للمقارنة: ${value}%`,
    units: (count: number) => `الفلل في التقرير: ${count}`,
    items: (count: number, total: string) => `البنود في التقرير: ${count}، ومجموع أوزانها ${total}%`,
    cells: (ok: number, dash: number, other: number) => `الخلايا: Ok = ${ok}، «-» أو فارغ = ${dash}، قيم أخرى (تُحسب 0) = ${other}`,
    cross: (approvedNotDone: number, doneNotApproved: number) => `معتمد من الاستشاري وغير منتهٍ في المنصة: ${approvedNotDone} — منتهٍ في المنصة وغير معتمد: ${doneNotApproved}`,
    ratioDifferences: "فلل تختلف نسبتها",
    weightChanges: "بنود وزنها في ناهض يختلف عن جدول الأوزان (استُعمل وزن ناهض)",
    addedToTable: "بنود في ناهض ليست في جدول الأوزان (أُضيفت آخر التقرير)",
    tableOnly: "بنود في جدول الأوزان ليست في ناهض (تُحسب 0)",
    notOnPlatform: "بنود في التقرير بلا مقابل في المنصة (لا تُقارن)",
    platformOnly: "بنود في المنصة ليست في ناهض",
    unitsNotOnPlatform: "فلل في ناهض ليست في المنصة",
    platformUnits: "فلل في المنصة ليست في ناهض",
    excel: "تقرير الأوزان من ناهض (Excel)",
    store: "حفظ كتقرير الشهر (ناهض)",
    replace: "استبدال تقرير الشهر",
    stored: "حُفظ تقرير ناهض لهذا الشهر في التقارير المحفوظة.",
    replaced: "استُبدل تقرير ناهض لهذا الشهر.",
    already: "هذا الملف محفوظ من قبل تقريرًا لهذا الشهر.",
    storedNote: (name: string, progress: string) => `يوجد لهذا الشهر تقرير محفوظ من ملف ناهض (${name}) بإنجاز ${progress}%. الاستبدال يضع التقرير الظاهر أعلاه مكانه.`,
    exported: (units: number, items: number, progress: string) => `صُدِّر التقرير: ${units} فيلا × ${items} بندًا، إنجاز المشروع ${progress}%.`,
    month: (month: string) => `الشهر: ${month}`,
  },
  en: {
    open: "Import a Nahedh file",
    title: "Import a Nahedh file into the weights report",
    hint: "Upload the Excel exported from the Nahedh platform. The report has every item, villa and weight of Nahedh, so each villa's progress equals its ratio in Nahedh. «Ok» = approved (100%); any other value = 0. The platform's progress does not change.",
    table: "Weights table",
    tableHint: "Uploaded once: the monthly weights report (Excel). The item names, their order and their divisions come from it.",
    noTable: "No weights table is saved yet. Without it the item names may appear as the Nahedh file writes them.",
    savedTable: (name: string, items: number) => `Saved table: ${name} — ${items} items`,
    chooseTable: "Upload the weights table",
    replaceTable: "Replace the weights table",
    choose: "Choose the Nahedh file",
    uploading: "Uploading the file…",
    reading: "Reading the file…",
    close: "Close",
    asOf: "Report date",
    fileDate: (date: string) => `File date: ${date}`,
    noFileDate: "No date in the file: choose the report date.",
    older: "An older export layout (a row of Arabic names before the WIR)",
    agree: (count: number) => `The progress equals Nahedh's for every villa (${count})`,
    differ: (count: number, total: number, max: string) => `The progress differs from Nahedh's for ${count} of ${total} villas, by up to ${max}%. The report is not stored until they agree.`,
    progress: (consultant: string, file: string | null) => `Project progress in the report: ${consultant}%${file ? `, in the Nahedh file: ${file}%` : ""}`,
    platform: (value: string) => `Platform progress, to compare: ${value}%`,
    units: (count: number) => `Villas in the report: ${count}`,
    items: (count: number, total: string) => `Items in the report: ${count}, their weights add up to ${total}%`,
    cells: (ok: number, dash: number, other: number) => `Cells: Ok = ${ok}, «-» or empty = ${dash}, other values (counted 0) = ${other}`,
    cross: (approvedNotDone: number, doneNotApproved: number) => `Approved by the consultant, not done on the platform: ${approvedNotDone} — done on the platform, not approved: ${doneNotApproved}`,
    ratioDifferences: "Villas whose progress differs",
    weightChanges: "Items whose Nahedh weight differs from the weights table (Nahedh's is used)",
    addedToTable: "Nahedh items not in the weights table (added at the end)",
    tableOnly: "Weights table items not in Nahedh (counted 0)",
    notOnPlatform: "Report items with no platform item (not compared)",
    platformOnly: "Platform items not in Nahedh",
    unitsNotOnPlatform: "Nahedh villas not on the platform",
    platformUnits: "Platform villas not in Nahedh",
    excel: "Weights report from Nahedh (Excel)",
    store: "Store as the month's report (Nahedh)",
    replace: "Replace the month's report",
    stored: "The Nahedh report of this month is stored in the stored reports.",
    replaced: "The Nahedh report of this month was replaced.",
    already: "This file is already stored as this month's report.",
    storedNote: (name: string, progress: string) => `This month already has a report stored from a Nahedh file (${name}) at ${progress}%. Replacing puts the report shown above in its place.`,
    exported: (units: number, items: number, progress: string) => `Report exported: ${units} villas × ${items} items, project progress ${progress}%.`,
    month: (month: string) => `Month: ${month}`,
  },
  ur: {
    open: "ناہض فائل درآمد کریں",
    title: "ناہض فائل کو اوزان کی رپورٹ میں درآمد کریں",
    hint: "ناہض پلیٹ فارم سے برآمد شدہ Excel اپ لوڈ کریں۔ رپورٹ میں ناہض کی تمام اشیاء، ولاز اور اوزان ہوتے ہیں، اس لیے ہر ولا کی پیش رفت ناہض میں اس کی شرح کے برابر ہوتی ہے۔ «Ok» = منظور (100%)، کوئی اور قدر = 0۔ پلیٹ فارم کی پیش رفت نہیں بدلتی۔",
    table: "اوزان کی جدول",
    tableHint: "ایک بار اپ لوڈ ہوتی ہے: ماہانہ اوزان کی رپورٹ (Excel)۔ اشیاء کے نام، ترتیب اور شعبے اسی سے آتے ہیں۔",
    noTable: "ابھی اوزان کی کوئی جدول محفوظ نہیں۔ اس کے بغیر اشیاء کے نام ناہض فائل جیسے نظر آ سکتے ہیں۔",
    savedTable: (name: string, items: number) => `محفوظ جدول: ${name} — ${items} اشیاء`,
    chooseTable: "اوزان کی جدول اپ لوڈ کریں",
    replaceTable: "اوزان کی جدول تبدیل کریں",
    choose: "ناہض فائل منتخب کریں",
    uploading: "فائل اپ لوڈ ہو رہی ہے…",
    reading: "فائل پڑھی جا رہی ہے…",
    close: "بند کریں",
    asOf: "رپورٹ کی تاریخ",
    fileDate: (date: string) => `فائل کی تاریخ: ${date}`,
    noFileDate: "فائل میں کوئی تاریخ نہیں: رپورٹ کی تاریخ منتخب کریں۔",
    older: "پرانی برآمدی شکل (WIR سے پہلے عربی ناموں کی قطار)",
    agree: (count: number) => `تمام ولاز (${count}) کی پیش رفت ناہض کے برابر ہے`,
    differ: (count: number, total: number, max: string) => `${total} میں سے ${count} ولاز کی پیش رفت ناہض سے مختلف ہے، سب سے بڑا فرق ${max}%۔ برابر ہونے تک رپورٹ محفوظ نہیں ہوگی۔`,
    progress: (consultant: string, file: string | null) => `رپورٹ میں منصوبے کی پیش رفت: ${consultant}%${file ? `، ناہض فائل میں: ${file}%` : ""}`,
    platform: (value: string) => `موازنے کے لیے پلیٹ فارم کی پیش رفت: ${value}%`,
    units: (count: number) => `رپورٹ میں ولاز: ${count}`,
    items: (count: number, total: string) => `رپورٹ میں اشیاء: ${count}، اوزان کا مجموعہ ${total}%`,
    cells: (ok: number, dash: number, other: number) => `خانے: Ok = ${ok}، «-» یا خالی = ${dash}، دوسری قدریں (0 شمار) = ${other}`,
    cross: (approvedNotDone: number, doneNotApproved: number) => `مشیر نے منظور کیا، پلیٹ فارم پر مکمل نہیں: ${approvedNotDone} — پلیٹ فارم پر مکمل، منظور نہیں: ${doneNotApproved}`,
    ratioDifferences: "ولاز جن کی پیش رفت مختلف ہے",
    weightChanges: "اشیاء جن کا ناہض میں وزن جدول سے مختلف ہے (ناہض کا وزن استعمال ہوا)",
    addedToTable: "ناہض کی اشیاء جو اوزان کی جدول میں نہیں (آخر میں شامل)",
    tableOnly: "اوزان کی جدول کی اشیاء جو ناہض میں نہیں (0 شمار)",
    notOnPlatform: "رپورٹ کی اشیاء جن کا پلیٹ فارم میں کوئی مقابل نہیں (موازنہ نہیں ہوتا)",
    platformOnly: "پلیٹ فارم کی اشیاء جو ناہض میں نہیں",
    unitsNotOnPlatform: "ناہض کے ولاز جو پلیٹ فارم میں نہیں",
    platformUnits: "پلیٹ فارم کے ولاز جو ناہض میں نہیں",
    excel: "ناہض سے اوزان کی رپورٹ (Excel)",
    store: "مہینے کی رپورٹ کے طور پر محفوظ کریں (ناہض)",
    replace: "مہینے کی رپورٹ تبدیل کریں",
    stored: "اس مہینے کی ناہض رپورٹ محفوظ رپورٹوں میں محفوظ ہو گئی۔",
    replaced: "اس مہینے کی ناہض رپورٹ تبدیل ہو گئی۔",
    already: "یہ فائل اس مہینے کی رپورٹ کے طور پر پہلے سے محفوظ ہے۔",
    storedNote: (name: string, progress: string) => `اس مہینے کی ناہض فائل (${name}) سے ${progress}% پیش رفت والی رپورٹ پہلے سے محفوظ ہے۔ تبدیل کرنے سے اوپر دکھائی گئی رپورٹ اس کی جگہ آ جائے گی۔`,
    exported: (units: number, items: number, progress: string) => `رپورٹ برآمد ہو گئی: ${units} ولاز × ${items} اشیاء، منصوبے کی پیش رفت ${progress}%۔`,
    month: (month: string) => `مہینہ: ${month}`,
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
  const confirm = trpc.pmc.nahedhWeightsConfirm.useMutation({ onSuccess: result => { setNotice(result.replaced ? t.replaced : result.created ? t.stored : t.already); void utils.pmc.weightsReports.invalidate(scope); ask(); } });
  const body = (file = picked, day = asOf) => (file ? { ...scope, ...file, ...(day ? { asOf: day } : {}), locale: language } : null);
  const ask = (file = picked, day = asOf) => { const input = body(file, day); if (input) preview.mutate(input); };
  const table = trpc.pmc.nahedhWeightsTable.useQuery(scope);
  const saveTable = trpc.pmc.saveNahedhWeightsTable.useMutation({ onSuccess: () => { void utils.pmc.nahedhWeightsTable.invalidate(scope); ask(); } });
  const chooseTable = async (file: File | null) => {
    setNotice(null); setLocalError(null); saveTable.reset();
    if (!file) return;
    try { saveTable.mutate({ ...scope, uploadKey: await upload.upload(file, file.type || XLSX), fileName: file.name }); } catch (error) { setLocalError(error instanceof Error ? error.message : String(error)); }
  };
  const choose = async (file: File | null) => {
    setNotice(null); setLocalError(null); confirm.reset(); exportReport.reset(); preview.reset();
    if (!file) return;
    let uploadKey: string;
    try { uploadKey = await upload.upload(file, file.type || XLSX); } catch (error) { setLocalError(error instanceof Error ? error.message : String(error)); return; }
    const next = { uploadKey, fileName: file.name };
    setPicked(next); setAsOf(null); ask(next, null);
  };
  const data = preview.data; const p = data?.preview;
  const failure = saveTable.error ?? preview.error ?? exportReport.error ?? confirm.error;
  const list = (title: string, rows: string[], key: string) => (rows.length ? (
    <details className="rounded-lg border border-border p-2" data-nahedh-list={key}><summary className="min-h-11 cursor-pointer py-2 font-medium">{title} ({formatNumber(rows.length, 0)})</summary>
      <ul className="max-h-48 list-inside list-disc overflow-auto text-xs" dir="auto">{rows.slice(0, 200).map((row, index) => <li key={index}><bdi>{row}</bdi></li>)}</ul></details>
  ) : null);
  const blocked = Boolean(data && !data.canConfirm);
  const itemRow = (item: { wir: string | null; name: string }) => `${item.wir ? `${item.wir} · ` : ""}${item.name}`;
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-3" aria-label={t.title} data-nahedh-import="">
      <div className="flex items-start justify-between gap-2">
        <div><h4 className="font-semibold">{t.title}</h4><p className="text-sm text-muted-foreground">{t.hint}</p></div>
        <Button type="button" variant="ghost" className="min-h-11" onClick={onClose}>{t.close}</Button>
      </div>
      <div className="space-y-2 rounded-lg border border-border p-3 text-sm" data-nahedh-table="">
        <h5 className="font-medium">{t.table}</h5>
        <p className="text-muted-foreground">{t.tableHint}</p>
        {table.error ? <p role="alert" className="text-danger-soft-foreground">{getLocalizedProjectError(table.error, language)}</p>
          : !table.isLoading && <p>{table.data ? t.savedTable(table.data.fileName, table.data.items) : t.noTable}</p>}
        <WriteGate permission="project.pmc.manage" projectId={projectId}>
          <FileButton label={table.data ? t.replaceTable : t.chooseTable} accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onFile={file => { void chooseTable(file); }} disabled={upload.busy || saveTable.isPending} />
        </WriteGate>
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
          {p.ratio.compared > 0 && p.ratio.different === 0
            ? <p role="status" className="rounded-lg bg-success-soft p-2 font-medium text-success-soft-foreground" data-nahedh-ratio="agree">{t.agree(p.ratio.equal)}</p>
            : <p role="alert" className="rounded-lg bg-danger-soft p-2 font-medium text-danger-soft-foreground" data-nahedh-ratio="differ">{t.differ(p.units.inFile - p.ratio.equal, p.units.inFile, pct(p.ratio.maxDifference))}</p>}
          <ul className="list-inside list-disc space-y-1">
            <li data-nahedh-progress="">{t.progress(pct(p.consultantProgress), p.projectPercentInFile === null ? null : pct(p.projectPercentInFile))}</li>
            <li data-nahedh-units="">{t.units(p.units.inFile)}</li>
            <li data-nahedh-items="">{t.items(p.items.inReport, pct(p.weights.total))}</li>
            <li data-nahedh-cells="">{t.cells(p.cells.ok, p.cells.dash, p.cells.other)}</li>
            {p.platformProgress !== null && <li data-nahedh-platform="">{t.platform(pct(p.platformProgress))}</li>}
            <li data-nahedh-cross="">{t.cross(p.comparison.approvedNotDone, p.comparison.doneNotApproved)}</li>
          </ul>
          {list(t.ratioDifferences, p.ratio.examples.map(row => `${row.zone}-${row.block}-${row.unit}: ${pct(row.file)}% → ${pct(row.computed)}%`), "ratio")}
          {list(t.weightChanges, p.weights.changed.map(item => `${itemRow(item)}: ${pct(item.table)}% → ${pct(item.file)}%`), "weights")}
          {list(t.addedToTable, p.items.addedToTable.map(itemRow), "added")}
          {list(t.tableOnly, p.items.tableOnly.map(itemRow), "table-only")}
          {list(t.notOnPlatform, p.items.notOnPlatform.map(itemRow), "not-on-platform")}
          {list(t.platformOnly, p.items.platformItemsNotInFile.map(itemRow), "platform-only")}
          {list(t.unitsNotOnPlatform, p.units.notOnPlatform.map(unit => `${unit.zone}-${unit.block}-${unit.unit} (#${unit.row})`), "units-not-on-platform")}
          {list(t.platformUnits, p.units.platformUnitsNotInFile.map(unit => `${unit.zone}-${unit.block}-${unit.unit}`), "platform-units")}
          {data.stored && <p role="note" className="rounded-lg bg-muted p-2">{t.storedNote(data.stored.fileName ?? "", formatNumber(data.stored.progressPercent, 2))}</p>}
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="secondary" className="min-h-11" icon={<FileSpreadsheet className="h-4 w-4" />} loading={exportReport.isPending} data-nahedh-excel="" onClick={() => { const input = body(); if (input) exportReport.mutate(input); }}>{t.excel}</Button>
            <WriteGate permission="project.pmc.manage" projectId={projectId}>
              <Button type="button" className="min-h-11" icon={<Save className="h-4 w-4" />} loading={confirm.isPending} disabled={blocked} data-nahedh-store=""
                onClick={() => { if (picked) confirm.mutate({ ...scope, ...picked, ...(asOf ? { asOf } : {}), approvedSha256: data.fileSha256, ...(data.stored ? { replace: true } : {}) }); }}>{data.stored ? t.replace : t.store}</Button>
            </WriteGate>
          </div>
        </div>
      )}
      {notice && <p role="status" className="text-sm" data-nahedh-notice="">{notice}</p>}
    </section>
  );
}
