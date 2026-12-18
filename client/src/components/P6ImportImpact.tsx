// Owner's order 18-12: before «confirm», on a project that already holds a schedule, the P6 preview lists the rows the confirm would change — every update
// with each field's current → new value, every stored row the file no longer holds (kept: never deleted, never changed), and the conflicts (an update that
// replaces progress the platform holds) — with the whole list as an Excel file. Nothing is computed here: the rows are the server's (server/p6Import.ts).
import React, { useMemo, useState } from "react";
import { Badge, Button, Segmented, TableScroll, formatNumber } from "@/components/ds";
import { buildTableWorkbook, downloadWorkbook, exportFileName, type ExportColumn } from "@/lib/excelExport";
import type { Language } from "@/lib/language";
import { pickLanguage } from "@/lib/language";

export type ImpactRow = { entity: string; key: string; label: string; action: "update" | "absent"; changes: Array<{ field: string; from: string; to: string }>; conflict: "PROGRESS_OVERWRITTEN" | null; consequence: "UPDATED" | "KEPT" };
type Filter = "all" | "update" | "absent" | "conflict";
const SHOWN = 200;

const text = {
  ar: {
    title: "الصفوف المتأثرة بالبيانات الموجودة", none: "لا صف موجود يتغيّر: كل ما في الملف جديد أو مطابق لما هو محفوظ.", updates: "تُحدَّث", absent: "غير موجودة في الملف (تبقى كما هي)", conflicts: "تعارضات",
    all: "الكل", entity: "الكيان", key: "الرمز", label: "الاسم", action: "الإجراء", field: "الحقل", from: "الحالي", to: "الجديد", consequence: "الأثر",
    update: "تحديث", kept: "تبقى كما هي: لا تُحذف ولا تتغيّر", updated: "تُكتب قيمة الملف", conflict: "تعارض: الملف يستبدل تقدّمًا محفوظًا في المنصة (النسبة أو الحالة أو المتبقي أو التواريخ الفعلية)",
    download: "نزّل القائمة (Excel)", more: "تُعرض أول 200 صف؛ الملف يحوي القائمة كاملة.", truncated: "القائمة أطول من الحد؛ الملف يحوي أول", rows: "صف", sheet: "أثر الاستيراد",
    entities: { wbs: "هيكل العمل (WBS)", activities: "الأنشطة", relationships: "العلاقات", calendars: "التقاويم", resources: "الموارد", assignments: "إسناد الموارد", codeTypes: "أنواع الرموز", codeValues: "قيم الرموز", codeAssignments: "إسناد الرموز" } as Record<string, string>,
    fields: { name: "الاسم", parent: "الأب", plannedValue: "القيمة المخططة", wbs: "عنصر WBS", status: "الحالة", plannedStart: "البداية المخططة", plannedFinish: "النهاية المخططة", actualStart: "البداية الفعلية", actualFinish: "النهاية الفعلية", externalId: "المعرّف الخارجي", taskType: "النوع", calendar: "التقويم", durationHours: "المدة (ساعات)", remainingHours: "المتبقي (ساعات)", percentComplete: "نسبة الإنجاز", totalFloatHours: "الفائض الكلي", isDefault: "افتراضي", hoursPerDay: "ساعات اليوم", hoursPerWeek: "ساعات الأسبوع", definition: "تعريف التقويم", type: "النوع", plannedUnits: "الوحدات المخططة", unitCost: "سعر الوحدة", currency: "العملة", activity: "النشاط", resource: "المورد", actualUnits: "الوحدات الفعلية", remainingUnits: "الوحدات المتبقية", plannedCost: "التكلفة المخططة", actualCost: "التكلفة الفعلية", remainingCost: "التكلفة المتبقية", lagHours: "التأخير (ساعات)", scope: "النطاق", sequence: "الترتيب", shortName: "الاسم المختصر", value: "القيمة" } as Record<string, string>,
  },
  en: {
    title: "Rows affected on the data already held", none: "No stored row changes: everything in the file is new or matches what is stored.", updates: "Updated", absent: "Not in the file (kept as they are)", conflicts: "Conflicts",
    all: "All", entity: "Entity", key: "Code", label: "Name", action: "Action", field: "Field", from: "Current", to: "New", consequence: "Consequence",
    update: "Update", kept: "Kept as it is: never deleted, never changed", updated: "The file's value is written", conflict: "Conflict: the file replaces progress the platform holds (percent, status, remaining or actual dates)",
    download: "Download the list (Excel)", more: "The first 200 rows are shown; the file holds the whole list.", truncated: "The list is longer than the limit; the file holds the first", rows: "rows", sheet: "Import impact",
    entities: { wbs: "Work structure (WBS)", activities: "Activities", relationships: "Relationships", calendars: "Calendars", resources: "Resources", assignments: "Resource assignments", codeTypes: "Code types", codeValues: "Code values", codeAssignments: "Code assignments" } as Record<string, string>,
    fields: { name: "Name", parent: "Parent", plannedValue: "Planned value", wbs: "WBS item", status: "Status", plannedStart: "Planned start", plannedFinish: "Planned finish", actualStart: "Actual start", actualFinish: "Actual finish", externalId: "External id", taskType: "Type", calendar: "Calendar", durationHours: "Duration (h)", remainingHours: "Remaining (h)", percentComplete: "Percent complete", totalFloatHours: "Total float (h)", isDefault: "Default", hoursPerDay: "Hours per day", hoursPerWeek: "Hours per week", definition: "Calendar definition", type: "Type", plannedUnits: "Planned units", unitCost: "Unit cost", currency: "Currency", activity: "Activity", resource: "Resource", actualUnits: "Actual units", remainingUnits: "Remaining units", plannedCost: "Planned cost", actualCost: "Actual cost", remainingCost: "Remaining cost", lagHours: "Lag (h)", scope: "Scope", sequence: "Sequence", shortName: "Short name", value: "Value" } as Record<string, string>,
  },
  ur: {
    title: "موجود ڈیٹا پر اثر انداز قطاریں", none: "کوئی محفوظ قطار نہیں بدلتی: فائل میں سب کچھ نیا ہے یا محفوظ ڈیٹا کے مطابق ہے۔", updates: "اپ ڈیٹ", absent: "فائل میں نہیں (جوں کی توں رہیں گی)", conflicts: "تضادات",
    all: "سب", entity: "اکائی", key: "کوڈ", label: "نام", action: "عمل", field: "خانہ", from: "موجودہ", to: "نیا", consequence: "نتیجہ",
    update: "اپ ڈیٹ", kept: "جوں کی توں: نہ حذف ہوگی نہ بدلے گی", updated: "فائل کی قدر لکھی جائے گی", conflict: "تضاد: فائل پلیٹ فارم میں محفوظ پیش رفت بدل دیتی ہے (فیصد، حالت، باقی یا اصل تاریخیں)",
    download: "فہرست ڈاؤن لوڈ کریں (Excel)", more: "پہلی 200 قطاریں دکھائی گئی ہیں؛ فائل میں پوری فہرست ہے۔", truncated: "فہرست حد سے لمبی ہے؛ فائل میں پہلی", rows: "قطاریں", sheet: "درآمد کا اثر",
    entities: { wbs: "کام کا ڈھانچہ (WBS)", activities: "سرگرمیاں", relationships: "روابط", calendars: "کیلنڈر", resources: "وسائل", assignments: "وسائل کی تفویض", codeTypes: "کوڈ کی اقسام", codeValues: "کوڈ کی قدریں", codeAssignments: "کوڈ کی تفویض" } as Record<string, string>,
    fields: { name: "نام", parent: "والد", plannedValue: "منصوبہ بند قدر", wbs: "WBS آئٹم", status: "حالت", plannedStart: "منصوبہ بند آغاز", plannedFinish: "منصوبہ بند اختتام", actualStart: "اصل آغاز", actualFinish: "اصل اختتام", externalId: "بیرونی شناخت", taskType: "قسم", calendar: "کیلنڈر", durationHours: "مدت (گھنٹے)", remainingHours: "باقی (گھنٹے)", percentComplete: "تکمیل کا فیصد", totalFloatHours: "کل گنجائش", isDefault: "طے شدہ", hoursPerDay: "روزانہ گھنٹے", hoursPerWeek: "ہفتہ وار گھنٹے", definition: "کیلنڈر کی تعریف", type: "قسم", plannedUnits: "منصوبہ بند اکائیاں", unitCost: "فی اکائی لاگت", currency: "کرنسی", activity: "سرگرمی", resource: "وسیلہ", actualUnits: "اصل اکائیاں", remainingUnits: "باقی اکائیاں", plannedCost: "منصوبہ بند لاگت", actualCost: "اصل لاگت", remainingCost: "باقی لاگت", lagHours: "تاخیر (گھنٹے)", scope: "دائرہ", sequence: "ترتیب", shortName: "مختصر نام", value: "قدر" } as Record<string, string>,
  },
};

/** one line per changed field (an absent row: one line with no field), as on the screen and in the file */
export type ImpactLine = { row: ImpactRow; change: ImpactRow["changes"][number] | null };
export function impactLines(rows: readonly ImpactRow[]): ImpactLine[] {
  return rows.flatMap((row): ImpactLine[] => (row.changes.length ? row.changes.map(change => ({ row, change })) : [{ row, change: null }]));
}

export function P6ImportImpact({ impact, total, language }: { impact: ImpactRow[]; total: number; language: Language }) {
  const t = pickLanguage(language, text);
  const [filter, setFilter] = useState<Filter>("all");
  const counts = useMemo(() => ({ update: impact.filter(row => row.action === "update").length, absent: impact.filter(row => row.action === "absent").length, conflict: impact.filter(row => row.conflict).length }), [impact]);
  const shown = impact.filter(row => filter === "all" || (filter === "conflict" ? row.conflict : row.action === filter));
  const lines = impactLines(shown);
  const entityLabel = (entity: string) => t.entities[entity] ?? entity;
  const fieldLabel = (field: string) => t.fields[field] ?? field;
  const consequenceOf = (row: ImpactRow) => (row.action === "absent" ? t.kept : row.conflict ? t.conflict : t.updated);
  const download = async () => {
    const columns: ExportColumn<ImpactLine>[] = [
      { header: t.entity, value: line => entityLabel(line.row.entity) }, { header: t.key, value: line => line.row.key }, { header: t.label, value: line => line.row.label },
      { header: t.action, value: line => (line.row.action === "absent" ? t.absent : t.update) }, { header: t.field, value: line => (line.change ? fieldLabel(line.change.field) : "") },
      { header: t.from, value: line => line.change?.from ?? "" }, { header: t.to, value: line => line.change?.to ?? "" }, { header: t.consequence, value: line => consequenceOf(line.row) },
    ];
    const at = new Date();
    const bytes = await buildTableWorkbook({ sheetName: t.sheet, columns, rows: impactLines(impact), meta: { title: t.title, exportedAt: at, locale: language } });
    downloadWorkbook(exportFileName("p6-import-impact", at), bytes);
  };
  if (!total) return <p className="text-sm text-muted-foreground" data-p6-impact-none>{t.none}</p>;
  return <div className="flex flex-col gap-2" data-p6-impact>
    <h4 className="text-sm font-semibold">{t.title}</h4>
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span data-impact-count="update"><Badge tone="info">{t.updates}: <bdi dir="ltr">{formatNumber(counts.update)}</bdi></Badge></span>
      <span data-impact-count="absent"><Badge tone="neutral">{t.absent}: <bdi dir="ltr">{formatNumber(counts.absent)}</bdi></Badge></span>
      <span data-impact-count="conflict"><Badge tone={counts.conflict ? "warning" : "neutral"}>{t.conflicts}: <bdi dir="ltr">{formatNumber(counts.conflict)}</bdi></Badge></span>
      <Button variant="secondary" className="min-h-11" data-impact-download onClick={() => void download()}>{t.download}</Button>
    </div>
    {total > impact.length ? <p className="text-xs text-warning" data-impact-truncated>{t.truncated} <bdi dir="ltr">{formatNumber(impact.length)}</bdi> {t.rows} (<bdi dir="ltr">{formatNumber(total)}</bdi>).</p> : null}
    <Segmented label={t.title} value={filter} onValueChange={value => setFilter(value as Filter)} options={(["all", "update", "absent", "conflict"] as Filter[]).map(value => ({ value, label: value === "all" ? t.all : value === "update" ? t.updates : value === "absent" ? t.absent : t.conflicts }))} />
    <TableScroll label={t.title}><table className="w-full min-w-[48rem] text-sm" data-impact-rows>
      <thead><tr className="border-b text-xs text-muted-foreground"><th className="p-2 text-start">{t.entity}</th><th className="p-2 text-start">{t.key}</th><th className="p-2 text-start">{t.field}</th><th className="p-2 text-start">{t.from}</th><th className="p-2 text-start">{t.to}</th><th className="p-2 text-start">{t.consequence}</th></tr></thead>
      <tbody>{lines.slice(0, SHOWN).map((line, index) => <tr key={`${line.row.entity}:${line.row.key}:${line.change?.field ?? ""}:${index}`} className="border-b align-top" data-impact-row={`${line.row.entity}:${line.row.key}`} data-impact-action={line.row.action} data-impact-conflict={line.row.conflict ?? undefined}>
        <td className="p-2">{entityLabel(line.row.entity)}</td>
        <td className="p-2"><bdi dir="ltr" className="font-medium">{line.row.key}</bdi> <span className="text-muted-foreground">{line.row.label}</span></td>
        <td className="p-2">{line.change ? fieldLabel(line.change.field) : "—"}</td>
        <td className="p-2"><bdi dir="ltr">{line.change?.from ?? "—"}</bdi></td>
        <td className="p-2"><bdi dir="ltr">{line.change?.to ?? "—"}</bdi></td>
        <td className={`p-2 text-xs ${line.row.conflict ? "text-warning" : "text-muted-foreground"}`}>{consequenceOf(line.row)}</td>
      </tr>)}</tbody>
    </table></TableScroll>
    {lines.length > SHOWN ? <p className="text-xs text-muted-foreground">{t.more}</p> : null}
  </div>;
}
