// Owner's order 2026-12-20: «استيراد تقرير القوى العاملة» — the site's MANPOWER workbook read into this report's labour matrix (server/manpowerImport.ts).
// Choose the file (≤ 3 MB) → the server's preview (nothing written): the date in the file against the report's, every company and role row with its match, what does
// not match with its choices (owner 2026-12-21: added to the project's lists by default; map it to the project's entry or skip it instead), the totals against the file's
// own, and the cells that will change. «Import» replaces this report's labour section only. Shown on a saved draft or a report sent back, to whoever may save it.
import React, { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { Button, FileButton, Select } from "@/components/ds";

const MAX_BYTES = 3 * 1024 * 1024;
type Decision = { action: "map"; id: string } | { action: "add" } | { action: "skip" };
type Option = { id: string; name: string; active: boolean; category?: string };

const text = {
  ar: {
    needDraft: "تعذّر حفظ مسودة التقرير قبل الاستيراد. أكمل الحقول المطلوبة في الرأس ثم أعد المحاولة.", savingDraft: "جارٍ حفظ مسودة التقرير…", open: "استيراد تقرير القوى العاملة", title: "استيراد تقرير القوى العاملة (Excel)", hint: "ملف القوى العاملة اليومي (ورقة MANPOWER) حتى 3 ميجابايت. يحلّ محل قسم العمالة في هذا التقرير وحده بعد المعاينة.",
    choose: "اختيار الملف", reading: "جارٍ قراءة الملف…", tooLarge: "الملف أكبر من 3 ميجابايت.", close: "إغلاق",
    fileDate: "تاريخ الملف", reportDate: "تاريخ التقرير", noDate: "لم يُعثر على تاريخ في الملف", dateDiffers: "التاريخ مختلف عن تاريخ التقرير.", acceptDate: (day: string) => `استورد إلى يوم التقرير المفتوح (${day})`,
    errors: "أخطاء تمنع الاستيراد", warnings: "تنبيهات", companies: "الشركات في الملف", roles: "المهن غير المطابقة", rolesMatched: (n: number, all: number) => `طابقت ${n} من ${all} مهنة قوائم المشروع.`,
    main: "المقاول الرئيسي", matched: (name: string) => `يطابق: ${name}`, mainAs: (name: string) => `المقاول الرئيسي في المشروع: ${name}`, noCells: "لا أعداد له في الملف",
    choice: "الاختيار", pick: "اختر…", mapTo: (name: string) => `ربط بـ «${name}»`, add: "إضافة إلى قوائم المشروع", autoAdd: "غير مدرج في قوائم المشروع: يُضاف إليها عند الاستيراد (يمكنك ربطه أو تخطيه).", skip: "تخطٍّ (لا تُستورد أعداده)", direct: "مباشرة", indirect: "غير مباشرة",
    totals: "المجاميع", fromFile: "في الملف", computed: "محسوب من الخلايا", changes: (n: number) => `${n} خلية ستتغير`, more: (n: number) => `و${n} أخرى`, noChanges: "لا خلايا ستتغير: التقرير يحمل هذه الأعداد.",
    skipped: (n: number) => `${n} خلية لن تُستورد (تُخطّت شركتها أو مهنتها).`, undecided: (n: number) => `${n} بندًا يحتاج اختيارًا قبل الاستيراد.`, confirm: "استيراد إلى التقرير", importing: "جارٍ الاستيراد…",
    done: (n: number) => `استُورد قسم العمالة: ${n} خلية.`, noop: "الملف نفسه مستورد إلى هذا التقرير؛ لم يتغير شيء.", day: "نهاري", night: "ليلي",
    summary: { indirectMain: "غير مباشرة — المقاول الرئيسي", directMain: "مباشرة — المقاول الرئيسي", indirectSubs: "غير مباشرة — مقاولو الباطن", directSubs: "مباشرة — مقاولو الباطن", overall: "الإجمالي الكلي" },
    problems: { NOT_XLSX: "الملف ليس Excel (xlsx).", NO_BLOCK: "لم يُعثر على جدول «INDIRECT MANPOWER» أو «DIRECT MANPOWER» (أو «العمالة غير المباشرة» / «المباشرة»).", BAD_HEADCOUNT: "عدد غير صالح (يلزم عدد صحيح من صفر)", HEADCOUNT_TOO_LARGE: "عدد أكبر من المعقول", DUPLICATE_ROLE: "المهنة مكررة في الجدول نفسه", CELL_WITHOUT_COMPANY: "عدد تحت عمود بلا اسم شركة", NUMBERS_WITHOUT_ROLE: "أعداد في صف بلا اسم مهنة", FORMULA_WITHOUT_VALUE: "خلية معادلة بلا قيمة محسوبة", FORMULA_CELL: "خلية معادلة: أُخذت قيمتها المحسوبة", NO_DATE: "لا تاريخ في الملف", NO_TOTAL_ROW: "لا صف «Total» تحت الجدول", TOTAL_MISMATCH: "إجمالي الملف يخالف مجموع الخلايا", SUMMARY_MISMATCH: "ملخص الملف يخالف مجموع الخلايا", MERGED_CELLS: "صفّان رُبطا بالمهنة نفسها فجُمعت أعدادهما", CHOICE_INVALID: "اختيار غير صالح", ADD_NOT_ALLOWED: "الإضافة تتطلب صلاحية إدارة المشروع", NAME_TAKEN: "الاسم مستعمل في المشروع (فئة أخرى أو مهنة معطّلة)" } as Record<string, string>,
  },
  en: {
    needDraft: "The report draft could not be saved before the import. Complete the header's required fields and try again.", savingDraft: "Saving the report draft…", open: "Import a manpower report", title: "Import a manpower report (Excel)", hint: "The daily manpower file (the MANPOWER sheet), up to 3 MB. After the preview it replaces this report's labour section only.",
    choose: "Choose the file", reading: "Reading the file…", tooLarge: "The file is larger than 3 MB.", close: "Close",
    fileDate: "File date", reportDate: "Report date", noDate: "No date found in the file", dateDiffers: "The date differs from the report's date.", acceptDate: (day: string) => `Import into the open report's day (${day})`,
    errors: "Errors that stop the import", warnings: "Warnings", companies: "Companies in the file", roles: "Roles that do not match", rolesMatched: (n: number, all: number) => `${n} of ${all} roles match the project's lists.`,
    main: "Main contractor", matched: (name: string) => `Matches: ${name}`, mainAs: (name: string) => `The project's main contractor: ${name}`, noCells: "No headcount in the file",
    choice: "Choice", pick: "Choose…", mapTo: (name: string) => `Map to “${name}”`, add: "Add to the project's lists", autoAdd: "Not on the project's lists: it is added to them by the import (you may map or skip it instead).", skip: "Skip (its headcount is not imported)", direct: "direct", indirect: "indirect",
    totals: "Totals", fromFile: "In the file", computed: "Computed from the cells", changes: (n: number) => `${n} cells will change`, more: (n: number) => `and ${n} more`, noChanges: "No cell will change: the report already holds these numbers.",
    skipped: (n: number) => `${n} cells will not be imported (their company or role is skipped).`, undecided: (n: number) => `${n} items need a choice before the import.`, confirm: "Import into the report", importing: "Importing…",
    done: (n: number) => `Labour section imported: ${n} cells.`, noop: "This file is already imported into this report; nothing changed.", day: "Day", night: "Night",
    summary: { indirectMain: "Indirect — main contractor", directMain: "Direct — main contractor", indirectSubs: "Indirect — subcontractors", directSubs: "Direct — subcontractors", overall: "Overall total" },
    problems: { NOT_XLSX: "The file is not an Excel workbook (xlsx).", NO_BLOCK: "No “INDIRECT MANPOWER” or “DIRECT MANPOWER” table was found.", BAD_HEADCOUNT: "Invalid count (a whole number from zero is needed)", HEADCOUNT_TOO_LARGE: "Count larger than plausible", DUPLICATE_ROLE: "The role appears twice in the same table", CELL_WITHOUT_COMPANY: "A count under a column with no company", NUMBERS_WITHOUT_ROLE: "Counts in a row with no role name", FORMULA_WITHOUT_VALUE: "A formula cell with no computed value", FORMULA_CELL: "A formula cell: its computed value was taken", NO_DATE: "No date in the file", NO_TOTAL_ROW: "No “Total” row under the table", TOTAL_MISMATCH: "The file's total differs from the sum of the cells", SUMMARY_MISMATCH: "The file's summary differs from the sum of the cells", MERGED_CELLS: "Two rows were mapped to the same role; their counts were added", CHOICE_INVALID: "Invalid choice", ADD_NOT_ALLOWED: "Adding needs the project-management permission", NAME_TAKEN: "The name is used on the project (another category or an inactive role)" } as Record<string, string>,
  },
  ur: {
    needDraft: "درآمد سے پہلے رپورٹ کا مسودہ محفوظ نہ ہو سکا۔ ہیڈر کے لازمی خانے مکمل کر کے دوبارہ کوشش کریں۔", savingDraft: "رپورٹ کا مسودہ محفوظ ہو رہا ہے…", open: "افرادی قوت کی رپورٹ درآمد کریں", title: "افرادی قوت کی رپورٹ درآمد کریں (Excel)", hint: "روزانہ افرادی قوت کی فائل (MANPOWER شیٹ)، 3 MB تک۔ پیش منظر کے بعد یہ صرف اس رپورٹ کے لیبر حصے کی جگہ لیتی ہے۔",
    choose: "فائل منتخب کریں", reading: "فائل پڑھی جا رہی ہے…", tooLarge: "فائل 3 MB سے بڑی ہے۔", close: "بند کریں",
    fileDate: "فائل کی تاریخ", reportDate: "رپورٹ کی تاریخ", noDate: "فائل میں کوئی تاریخ نہیں ملی", dateDiffers: "تاریخ رپورٹ کی تاریخ سے مختلف ہے۔", acceptDate: (day: string) => `کھلی رپورٹ کے دن (${day}) میں درآمد کریں`,
    errors: "درآمد روکنے والی غلطیاں", warnings: "تنبیہات", companies: "فائل میں کمپنیاں", roles: "نہ ملنے والے پیشے", rolesMatched: (n: number, all: number) => `${all} میں سے ${n} پیشے منصوبے کی فہرستوں سے ملتے ہیں۔`,
    main: "مرکزی ٹھیکیدار", matched: (name: string) => `ملتا ہے: ${name}`, mainAs: (name: string) => `منصوبے کا مرکزی ٹھیکیدار: ${name}`, noCells: "فائل میں کوئی تعداد نہیں",
    choice: "انتخاب", pick: "منتخب کریں…", mapTo: (name: string) => `«${name}» سے جوڑیں`, add: "منصوبے کی فہرستوں میں شامل کریں", autoAdd: "منصوبے کی فہرستوں میں نہیں: درآمد اسے ان میں شامل کر دے گی (آپ اسے جوڑ یا چھوڑ بھی سکتے ہیں)۔", skip: "چھوڑ دیں (اس کی تعداد درآمد نہیں ہوگی)", direct: "براہِ راست", indirect: "بالواسطہ",
    totals: "مجموعے", fromFile: "فائل میں", computed: "خانوں سے حساب", changes: (n: number) => `${n} خانے بدلیں گے`, more: (n: number) => `اور ${n} مزید`, noChanges: "کوئی خانہ نہیں بدلے گا: رپورٹ میں یہی تعداد ہے۔",
    skipped: (n: number) => `${n} خانے درآمد نہیں ہوں گے (ان کی کمپنی یا پیشہ چھوڑا گیا)۔`, undecided: (n: number) => `درآمد سے پہلے ${n} اشیاء کا انتخاب درکار ہے۔`, confirm: "رپورٹ میں درآمد کریں", importing: "درآمد ہو رہی ہے…",
    done: (n: number) => `لیبر حصہ درآمد ہو گیا: ${n} خانے۔`, noop: "یہ فائل اس رپورٹ میں پہلے سے درآمد ہے؛ کچھ نہیں بدلا۔", day: "دن", night: "رات",
    summary: { indirectMain: "بالواسطہ — مرکزی ٹھیکیدار", directMain: "براہِ راست — مرکزی ٹھیکیدار", indirectSubs: "بالواسطہ — ذیلی ٹھیکیدار", directSubs: "براہِ راست — ذیلی ٹھیکیدار", overall: "کل مجموعہ" },
    problems: { NOT_XLSX: "فائل Excel (xlsx) نہیں ہے۔", NO_BLOCK: "«INDIRECT MANPOWER» یا «DIRECT MANPOWER» کا جدول نہیں ملا۔", BAD_HEADCOUNT: "غلط تعداد (صفر سے پورا عدد درکار ہے)", HEADCOUNT_TOO_LARGE: "معقول حد سے بڑی تعداد", DUPLICATE_ROLE: "ایک ہی جدول میں پیشہ دو بار ہے", CELL_WITHOUT_COMPANY: "بغیر کمپنی کے کالم میں تعداد", NUMBERS_WITHOUT_ROLE: "بغیر پیشے کے نام کی قطار میں تعداد", FORMULA_WITHOUT_VALUE: "فارمولا خانہ بغیر حساب شدہ قدر", FORMULA_CELL: "فارمولا خانہ: اس کی حساب شدہ قدر لی گئی", NO_DATE: "فائل میں تاریخ نہیں", NO_TOTAL_ROW: "جدول کے نیچے «Total» قطار نہیں", TOTAL_MISMATCH: "فائل کا مجموعہ خانوں کے مجموعے سے مختلف ہے", SUMMARY_MISMATCH: "فائل کا خلاصہ خانوں کے مجموعے سے مختلف ہے", MERGED_CELLS: "دو قطاریں ایک ہی پیشے سے جوڑی گئیں؛ ان کی تعداد جمع ہوئی", CHOICE_INVALID: "غلط انتخاب", ADD_NOT_ALLOWED: "شامل کرنے کے لیے پروجیکٹ مینجمنٹ کی اجازت درکار ہے", NAME_TAKEN: "یہ نام منصوبے میں استعمال ہو چکا ہے (دوسرا زمرہ یا غیر فعال پیشہ)" } as Record<string, string>,
  },
};

const toBase64 = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });
const encode = (decision: Decision) => (decision.action === "map" ? `map:${decision.id}` : decision.action);
const decode = (value: string): Decision | null => (value.startsWith("map:") ? { action: "map", id: value.slice(4) } : value === "add" ? { action: "add" } : value === "skip" ? { action: "skip" } : null);

export function ManpowerImport({ scope, reportId, ensureReport, startOpen = false, onClose, companies, roles, onImported }: { scope: { tenantId: string; projectId: string }; reportId: string | null; ensureReport?: () => Promise<string | null>; startOpen?: boolean; onClose?: () => void; companies: Option[]; roles: Option[]; onImported: (labour: Array<{ companyId: string; labourRoleId: string; shift: string; headcount: number }>) => void }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const [open, setOpen] = useState(startOpen);
  const [id, setId] = useState<string | null>(reportId);
  React.useEffect(() => { setId(reportId); }, [reportId]);
  const [file, setFile] = useState<{ name: string; base64: string } | null>(null);
  const [companyChoices, setCompanyChoices] = useState<Record<string, Decision>>({});
  const [roleChoices, setRoleChoices] = useState<Record<string, Decision>>({});
  const [acceptDate, setAcceptDate] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const preview = trpc.siteReports.manpowerPreview.useMutation();
  const confirm = trpc.siteReports.manpowerImport.useMutation({
    onSuccess: result => {
      if (result.noop) { setNotice(t.noop); return; }
      if ("labour" in result && result.labour) onImported(result.labour);
      setNotice(t.done(result.cells.length)); setFile(null); preview.reset();
    },
  });
  const body = (next?: { companyChoices?: Record<string, Decision>; roleChoices?: Record<string, Decision>; acceptDate?: boolean }, picked = file, target = id) => picked && target ? ({ ...scope, reportId: target, fileName: picked.name, fileBase64: picked.base64, companyChoices: next?.companyChoices ?? companyChoices, roleChoices: next?.roleChoices ?? roleChoices, acceptDate: next?.acceptDate ?? acceptDate }) : null;
  const ask = (next?: Parameters<typeof body>[0], picked = file, target = id) => { const input = body(next, picked, target); if (input) preview.mutate(input); };
  const choose = async (picked: File | null) => {
    setNotice(null); setLocalError(null); confirm.reset();
    if (!picked) return;
    if (picked.size > MAX_BYTES) { setLocalError(t.tooLarge); return; }
    const next = { name: picked.name, base64: await toBase64(picked) };
    // a new report not saved yet: its draft is saved first, so the file has a report to go into (the same save as «save the draft»)
    let target = id;
    if (!target && ensureReport) { setSaving(true); try { target = await ensureReport(); } catch { target = null; } finally { setSaving(false); } }
    if (!target) { setLocalError(t.needDraft); return; }
    setId(target);
    setFile(next); setCompanyChoices({}); setRoleChoices({}); setAcceptDate(false);
    ask({ companyChoices: {}, roleChoices: {}, acceptDate: false }, next, target);
  };
  const data = preview.data;
  const problem = (item: { code: string; address?: string; detail?: string }) => [t.problems[item.code] ?? item.code, item.address, item.detail].filter(Boolean).join(" · ");
  const shown = data?.roles.filter(role => role.matchedBy !== "name") ?? [];
  if (!open) return <Button type="button" variant="secondary" className="min-h-11" onClick={() => setOpen(true)} data-manpower-import-open>{t.open}</Button>;
  const choiceSelect = (label: string, value: Decision | undefined, options: Option[], canAdd: boolean, onPick: (decision: Decision) => void) => (
    <Select className="mt-1" aria-label={label} value={value ? encode(value) : "__none"} onValueChange={raw => { const decision = decode(raw); if (decision) onPick(decision); }}
      options={[{ value: "__none", label: t.pick }, ...options.filter(option => option.active).map(option => ({ value: `map:${option.id}`, label: t.mapTo(option.name) })), ...(canAdd ? [{ value: "add", label: t.add }] : []), { value: "skip", label: t.skip }]} />
  );
  return (
    <section className="space-y-3 rounded-xl border bg-card p-3" aria-label={t.title} data-manpower-import>
      <div className="flex items-start justify-between gap-2">
        <div><h3 className="text-base font-semibold">{t.title}</h3><p className="text-sm text-muted-foreground">{t.hint}</p></div>
        <Button type="button" variant="ghost" className="min-h-11" onClick={() => { setOpen(false); setFile(null); preview.reset(); setNotice(null); onClose?.(); }}>{t.close}</Button>
      </div>
      <FileButton label={t.choose} accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onFile={picked => { void choose(picked); }} />
      {localError && <p role="alert" className="text-sm text-danger-soft-foreground">{localError}</p>}
      {saving && <p role="status" className="text-sm text-muted-foreground">{t.savingDraft}</p>}
      {preview.isPending && <p role="status" className="text-sm text-muted-foreground">{t.reading}</p>}
      {preview.error && <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(preview.error, language)}</p>}
      {data && (
        <div className="space-y-3" data-manpower-preview>
          <p className="text-sm"><span className="text-muted-foreground">{t.fileDate}: </span><bdi>{data.fileDate ?? t.noDate}</bdi> · <span className="text-muted-foreground">{t.reportDate}: </span><bdi>{data.reportDate}</bdi></p>
          {!data.dateMatches && (
            <div className="rounded-lg bg-warning-soft p-2 text-sm" data-date-mismatch>
              <p>{t.dateDiffers}</p>
              <label className="mt-1 inline-flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={acceptDate} onChange={event => { setAcceptDate(event.target.checked); ask({ acceptDate: event.target.checked }); }} />{t.acceptDate(data.reportDate)}</label>
            </div>
          )}
          {data.errors.length > 0 && <div role="alert" className="text-sm text-danger-soft-foreground"><p className="font-semibold">{t.errors}</p><ul className="list-inside list-disc">{data.errors.map((item, index) => <li key={index}>{problem(item)}</li>)}</ul></div>}
          {data.warnings.length > 0 && <div className="text-sm" data-manpower-warnings><p className="font-semibold">{t.warnings}</p><ul className="list-inside list-disc">{data.warnings.map((item, index) => <li key={index}>{problem(item)}</li>)}</ul></div>}
          <div className="space-y-2">
            <p className="text-sm font-semibold">{t.companies}</p>
            {data.companies.map(company => (
              <div key={company.key} className="rounded-lg border p-2 text-sm" data-import-company={company.key}>
                <p className="font-medium"><bdi>{company.name}</bdi>{company.isMain ? ` · ${t.main}` : ""} · {company.total}</p>
                {company.match && company.matchedBy !== "choice" ? <p className="text-muted-foreground">{company.isMain ? t.mainAs(company.match.name) : t.matched(company.match.name)}</p> : null}
                {company.problem && <p role="alert" className="text-danger-soft-foreground">{t.problems[company.problem] ?? company.problem}</p>}
                {(!company.match || company.matchedBy === "choice") && (
                  <label className="block text-xs">{t.choice}{company.cells === 0 ? ` (${t.noCells})` : ""}
                    {company.auto && !companyChoices[company.key] ? <span className="mt-1 block text-success-soft-foreground" data-auto-add>{t.autoAdd}</span> : null}
                    {choiceSelect(`${t.choice}: ${company.name}`, companyChoices[company.key] ?? (company.decision === "add" ? { action: "add" } : undefined), companies, data.canAddToLists, decision => { const next = { ...companyChoices, [company.key]: decision }; setCompanyChoices(next); ask({ companyChoices: next }); })}
                  </label>
                )}
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <p className="text-sm">{t.rolesMatched(data.roles.length - shown.length, data.roles.length)}</p>
            {shown.length > 0 && <p className="text-sm font-semibold">{t.roles}</p>}
            {shown.map(role => (
              <div key={role.choiceKey} className="rounded-lg border p-2 text-sm" data-import-role={role.choiceKey}>
                <p className="font-medium"><bdi>{role.name}</bdi> · {role.category === "direct" ? t.direct : t.indirect} · {role.total}</p>
                {role.problem && <p role="alert" className="text-danger-soft-foreground">{t.problems[role.problem] ?? role.problem}</p>}
                <label className="block text-xs">{t.choice}{role.cells === 0 ? ` (${t.noCells})` : ""}
                  {role.auto && !roleChoices[role.choiceKey] ? <span className="mt-1 block text-success-soft-foreground" data-auto-add>{t.autoAdd}</span> : null}
                  {choiceSelect(`${t.choice}: ${role.name}`, roleChoices[role.choiceKey] ?? (role.decision === "add" ? { action: "add" } : undefined), roles.filter(option => option.category === role.category), data.canAddToLists && !role.taken, decision => { const next = { ...roleChoices, [role.choiceKey]: decision }; setRoleChoices(next); ask({ roleChoices: next }); })}
                </label>
              </div>
            ))}
          </div>
          <div className="text-sm" data-import-totals>
            <p className="font-semibold">{t.totals}</p>
            <ul className="space-y-1">{(["indirectMain", "directMain", "indirectSubs", "directSubs", "overall"] as const).map(key => (
              <li key={key} className="flex flex-wrap justify-between gap-2"><span>{t.summary[key]}</span><span>{t.computed}: <b>{data.totals[key]}</b>{data.totals.fileSummary[key] ? ` · ${t.fromFile}: ${data.totals.fileSummary[key]!.value}` : ""}</span></li>
            ))}</ul>
          </div>
          <div className="text-sm" data-import-changes>
            {data.changes.length === 0 ? <p>{t.noChanges}</p> : <>
              <p className="font-semibold">{t.changes(data.changes.length)}</p>
              <ul className="list-inside list-disc">{data.changes.slice(0, 40).map((change, index) => <li key={index}><bdi>{change.company}</bdi> · <bdi>{change.role}</bdi> · {t[change.shift]}: <bdi dir="ltr">{change.from} → {change.to}</bdi></li>)}</ul>
              {data.changes.length > 40 && <p>{t.more(data.changes.length - 40)}</p>}
            </>}
            {data.skippedCells > 0 && <p className="text-muted-foreground">{t.skipped(data.skippedCells)}</p>}
            {data.unresolved > 0 && <p className="text-danger-soft-foreground">{t.undecided(data.unresolved)}</p>}
          </div>
          <Button type="button" className="min-h-11 w-full sm:w-auto" disabled={!data.ready || confirm.isPending || preview.isPending} onClick={() => { const input = body(); if (input) confirm.mutate(input); }} data-manpower-confirm>{confirm.isPending ? t.importing : t.confirm}</Button>
        </div>
      )}
      {confirm.error && <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(confirm.error, language)}</p>}
      {notice && <p role="status" className="text-sm text-success-soft-foreground">{notice}</p>}
    </section>
  );
}
