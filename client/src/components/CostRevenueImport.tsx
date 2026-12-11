// Owner's order 12-12: the cost-and-revenue file of a project on the import page. The file is read and PREVIEWED first (nothing is written): every row with its
// file, sheet, row number, original item, the WBS item it matched (or why not), its amount, its kind and whether it is new, modified or a duplicate of what is
// saved. The figures the cost officer approved are entered here (nothing is read from memory) and the file is checked against them; a file that does not match
// cannot be saved. Saved lines are «imported» (مستورد); a line with exactly one WBS item is «matched» (مطابق); only a person makes a line «approved» (معتمد).
// Every line that is not matched is an EXCEPTION and stays out of the approved figures until someone approves it with a reason.
import React from "react";
import { FileUp, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CheckedForm } from "@/components/CheckedForm";
import { FileButton, Select } from "@/components/ds";
import { formatDateTime } from "@/components/ds/format";
import { SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { formatMoney } from "@/lib/profitabilityView";
import { trpc } from "@/lib/trpc";

const MAX_BYTES = 3 * 1024 * 1024;
type Text = { ar: string; en: string; ur: string };
const T = (ar: string, en: string, ur: string): Text => ({ ar, en, ur });
export const COST_STATE_LABELS: Record<"imported" | "matched" | "approved", Text> = { imported: T("مستورد", "Imported", "درآمد شدہ"), matched: T("مطابق", "Matched", "مطابق"), approved: T("معتمد", "Approved", "منظور شدہ") };
const KIND: Record<string, Text> = { non_precast: T("Non-Precast", "Non-Precast", "Non-Precast"), precast: T("Precast", "Precast", "Precast") };
const MATCH: Record<string, Text> = { unique: T("بند واحد", "One WBS item", "ایک WBS آئٹم"), ambiguous: T("أكثر من بند", "More than one", "ایک سے زیادہ"), contested: T("متنازع عليه", "Contested", "متنازع"), unmatched: T("بلا مطابقة", "No match", "کوئی مطابقت نہیں"), none: T("لا ينطبق", "n/a", "لاگو نہیں") };
const CHANGE: Record<string, Text> = { new: T("جديد", "New", "نیا"), modified: T("معدّل", "Modified", "ترمیم شدہ"), duplicate: T("مكرر (بلا تغيير)", "Duplicate (unchanged)", "دہرایا (بغیر تبدیلی)") };
const PROBLEM: Record<string, Text> = {
  SUM_NOT_TOTAL: T("Precast + Non-Precast لا يساوي الإجمالي المعتمد", "Precast + Non-Precast is not the approved total", "Precast + Non-Precast منظور شدہ کل کے برابر نہیں"),
  ITEMS_DIFFER: T("مجموع بنود الملف لا يساوي Non-Precast المعتمد", "The file's items do not add up to the approved Non-Precast", "فائل کے آئٹمز منظور شدہ Non-Precast کے برابر نہیں"),
  PRECAST_NOT_FOUND: T("رقم Precast المعتمدة غير موجودة في خلايا الملف", "The approved Precast figure is not a cell in the file", "منظور شدہ Precast رقم فائل میں نہیں"),
  TOTAL_NOT_FOUND: T("الإجمالي المعتمد غير موجود في خلايا الملف", "The approved total is not a cell in the file", "منظور شدہ کل فائل میں نہیں"),
};
const L = {
  title: T("تكلفة وإيراد المشروع (ملف Excel)", "Project cost and revenue (Excel file)", "پروجیکٹ کی لاگت اور آمدنی (Excel فائل)"),
  intro: T("يُقرأ الملف ويُعرض صفًا صفًا قبل أي حفظ. تُدخل الأرقام التي اعتمدها مسؤول التكلفة، ويُفحص الملف عليها؛ ولا يُحفظ ملف لا يطابقها. ما لا يُطابق بندًا واحدًا في WBS يبقى استثناءً خارج المعتمد حتى يعتمده شخص بسبب مكتوب. الضريبة تُعرض منفصلة ولا تُضاف.", "The file is read and shown row by row before anything is saved. Enter the figures the cost officer approved; the file is checked against them and a file that does not match is not saved. A line that does not match exactly one WBS item stays an exception, outside the approved figures, until a person approves it with a written reason. VAT is shown apart, never added.", "فائل پڑھی جاتی ہے اور محفوظ کرنے سے پہلے قطار بہ قطار دکھائی جاتی ہے۔ لاگت افسر کے منظور کردہ اعداد درج کریں؛ فائل ان سے جانچی جاتی ہے۔ جو لائن ایک WBS آئٹم سے نہ ملے وہ استثنا رہتی ہے۔ VAT الگ دکھائی جاتی ہے۔"),
  choose: T("اختر ملف Excel (xlsx)", "Choose an Excel file (xlsx)", "Excel فائل (xlsx) منتخب کریں"),
  precast: T("Precast المعتمد (ريال، قبل الضريبة)", "Approved Precast (SAR, before VAT)", "منظور شدہ Precast (ریال، VAT سے پہلے)"),
  nonPrecast: T("Non-Precast المعتمد (ريال، قبل الضريبة)", "Approved Non-Precast (SAR, before VAT)", "منظور شدہ Non-Precast (ریال، VAT سے پہلے)"),
  total: T("الإجمالي المعتمد (ريال، قبل الضريبة)", "Approved total (SAR, before VAT)", "منظور شدہ کل (ریال، VAT سے پہلے)"),
  vat: T("نسبة الضريبة %", "VAT rate %", "VAT شرح %"), tolerance: T("سماح التقريب (هللة)", "Rounding tolerance (halalas)", "راؤنڈنگ رواداری (ہللہ)"),
  preview: T("معاينة (لا يُكتب شيء)", "Preview (nothing is written)", "پیش نظارہ (کچھ نہیں لکھا جاتا)"), save: T("حفظ الاستيراد", "Save the import", "درآمد محفوظ کریں"),
  approveMatched: T("اعتماد كل المطابق", "Approve all matched", "تمام مطابق منظور کریں"), undo: T("التراجع عن آخر استيراد", "Undo the latest import", "تازہ ترین درآمد واپس کریں"),
  tooLarge: T("الملف أكبر من 3 ميغابايت.", "The file is larger than 3 MB.", "فائل 3 MB سے بڑی ہے۔"), badNumber: T("أدخل الأرقام الثلاثة بصيغة صحيحة (مثال 98595413.71).", "Enter the three figures as numbers (e.g. 98595413.71).", "تینوں اعداد درست طور پر درج کریں۔"),
  checkOk: T("الملف يطابق الأرقام المعتمدة (للهللة).", "The file matches the approved figures (to the halala).", "فائل منظور شدہ اعداد سے (ہللہ تک) ملتی ہے۔"), checkBad: T("الملف لا يطابق الأرقام المعتمدة — لن يُحفظ.", "The file does not match the approved figures — it will not be saved.", "فائل منظور شدہ اعداد سے نہیں ملتی — محفوظ نہیں ہوگی۔"),
  sameFile: T("هذا الملف نفسه محفوظ سابقًا: لن يُكتب شيء.", "This same file is already saved: nothing will be written.", "یہی فائل پہلے سے محفوظ ہے: کچھ نہیں لکھا جائے گا۔"),
  vatLine: T("الضريبة (تُعرض منفصلة، لا تُضاف)", "VAT (shown apart, not added)", "VAT (الگ، شامل نہیں)"), withVat: T("الإجمالي مع الضريبة", "Total with VAT", "VAT سمیت کل"),
  residual: T("فرق تقريب مجموع البنود المقرّبة (هللة)", "Rounding residual of the rounded items (halalas)", "راؤنڈ شدہ آئٹمز کا فرق (ہللہ)"),
  stated: T("فرق ملاحظة الورقة «should be» عن مجموع البنود (لا يغيّر الرقم المعتمد)", "Difference of the sheet's «should be» note from the items (does not change the approved figure)", "شیٹ کے «should be» نوٹ کا فرق (منظور شدہ رقم نہیں بدلتا)"),
  missing: T("بنود محفوظة سابقًا وغائبة من هذا الملف (لا تُحذف بصمت)", "Saved lines the file no longer has (never deleted silently)", "پہلے محفوظ لائنیں جو اس فائل میں نہیں (خاموشی سے نہیں ہٹتیں)"),
  cols: [T("الملف / الورقة", "File / sheet", "فائل / شیٹ"), T("الصف", "Row", "قطار"), T("البند الأصلي", "Original item", "اصل آئٹم"), T("بند WBS المطابق", "Matched WBS item", "مطابق WBS"), T("المبلغ", "Amount", "رقم"), T("النوع", "Type", "قسم"), T("المطابقة", "Match", "مطابقت"), T("التغيير", "Change", "تبدیلی"), T("الحالة", "State", "حالت")],
  exceptionTitle: T("الاستثناءات (خارج المعتمد)", "Exceptions (outside the approved figures)", "استثنا (منظور شدہ سے باہر)"), reason: T("السبب (3 أحرف على الأقل)", "Reason (at least 3 characters)", "وجہ (کم از کم 3 حروف)"),
  noWbs: T("بلا بند WBS", "No WBS item", "کوئی WBS نہیں"), approve: T("اعتماد", "Approve", "منظور"), pickWbs: T("بند WBS", "WBS item", "WBS آئٹم"),
  noWbsAtAll: T("لا بنود WBS في المشروع: استورد WBS أولًا من «البرنامج الزمني والتكلفة»، وإلا بقيت كل البنود استثناءات.", "The project has no WBS items: import the WBS first (Programme and cost), or every line stays an exception.", "پروجیکٹ میں WBS نہیں: پہلے WBS درآمد کریں ورنہ ہر لائن استثنا رہے گی۔"),
};
/** «98,595,413.71» or «98595413.71» → halalas, exactly (no floating point); null when it is not a number. */
export function parseHalalas(value: string): number | null {
  const clean = Array.from(value.trim(), char => { const code = char.charCodeAt(0); return code >= 0x660 && code <= 0x669 ? String(code - 0x660) : char; }).join("").replace(/[,\s]/g, "").replace(new RegExp(String.fromCharCode(0x66c), "g"), "");
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(clean); if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}
const toBase64 = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });
const inputClass = "min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm";

export function CostRevenueImport({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language, isArabic } = useLanguage(); const tx = (text: Text) => pickLanguage(language, text);
  const money = (halalas: number) => formatMoney(halalas / 100, "SAR", language, 2);
  const utils = trpc.useUtils();
  const [file, setFile] = React.useState<{ base64: string; name: string } | null>(null); const [local, setLocal] = React.useState("");
  const [figures, setFigures] = React.useState({ precast: "", nonPrecast: "", total: "", vat: "15", tolerance: "0" });
  const [sent, setSent] = React.useState<{ approvedPrecastHalalas: number; approvedNonPrecastHalalas: number; approvedTotalHalalas: number; vatRateBp: number; toleranceHalalas: number } | null>(null);
  const [notes, setNotes] = React.useState<Record<string, { note: string; wbs: string }>>({});
  const summary = trpc.costRevenue.summary.useQuery({ tenantId, projectId });
  const preview = trpc.costRevenue.preview.useMutation(); const save = trpc.costRevenue.save.useMutation(); const undo = trpc.costRevenue.undo.useMutation(); const approve = trpc.costRevenue.approve.useMutation();
  const refresh = () => Promise.all([utils.costRevenue.summary.invalidate(), utils.profitability.invalidate().catch(() => undefined)]);
  const current = summary.data && summary.data.available ? summary.data : null;
  const choose = async (picked: File | null) => { preview.reset(); save.reset(); setFile(null); setLocal(""); if (!picked) return; if (picked.size > MAX_BYTES) { setLocal(tx(L.tooLarge)); return; } setFile({ base64: await toBase64(picked), name: picked.name }); };
  const run = () => {
    const precast = parseHalalas(figures.precast); const nonPrecast = parseHalalas(figures.nonPrecast); const total = parseHalalas(figures.total);
    const vat = Math.round(Number(figures.vat) * 100); const tolerance = Math.trunc(Number(figures.tolerance));
    if (!file || precast === null || nonPrecast === null || total === null || !Number.isFinite(vat) || !Number.isFinite(tolerance)) { setLocal(tx(L.badNumber)); return; }
    setLocal(""); const next = { approvedPrecastHalalas: precast, approvedNonPrecastHalalas: nonPrecast, approvedTotalHalalas: total, vatRateBp: vat, toleranceHalalas: tolerance };
    setSent(next); save.reset(); preview.mutate({ tenantId, projectId, fileName: file.name, contentBase64: file.base64, ...next });
  };
  const data = preview.data; const error = preview.error ?? save.error ?? undo.error ?? approve.error;
  const exceptions = current ? current.lines.filter(line => line.state === "imported") : [];
  return (
    <section className="flex flex-col gap-4 rounded-[var(--radius)] border border-border bg-card p-4" data-cost-revenue-import>
      <h2 className="text-base font-semibold">{tx(L.title)}</h2>
      <p className="text-sm text-muted-foreground">{tx(L.intro)}</p>
      <SourceNotice query={summary} isArabic={isArabic} title={tx(L.title)} />
      <CheckedForm aria-label={tx(L.title)} className="grid gap-3 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); run(); }}>
        {([["precast", L.precast], ["nonPrecast", L.nonPrecast], ["total", L.total]] as const).map(([key, label]) => (
          <label key={key} className="flex flex-col gap-1 text-sm"><span>{tx(label)}</span><input className={inputClass} inputMode="decimal" dir="ltr" required value={figures[key]} onChange={event => setFigures({ ...figures, [key]: event.target.value })} /></label>
        ))}
        <label className="flex flex-col gap-1 text-sm"><span>{tx(L.vat)}</span><input className={inputClass} inputMode="decimal" dir="ltr" value={figures.vat} onChange={event => setFigures({ ...figures, vat: event.target.value })} /></label>
        <label className="flex flex-col gap-1 text-sm"><span>{tx(L.tolerance)}</span><input className={inputClass} inputMode="numeric" dir="ltr" value={figures.tolerance} onChange={event => setFigures({ ...figures, tolerance: event.target.value })} /></label>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <FileButton label={tx(L.choose)} accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onFile={picked => void choose(picked)} />
          <Button type="submit" className="min-h-11" disabled={!file || preview.isPending}><FileUp aria-hidden className="me-1 h-4 w-4" />{tx(L.preview)}</Button>
        </div>
      </CheckedForm>
      {local ? <p role="alert" className="text-sm text-destructive">{local}</p> : null}
      {error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(error, language)}</p> : null}
      {data ? (
        <div className="flex flex-col gap-3" data-cost-preview>
          <p role="note" className={`rounded-md px-3 py-2 text-sm ring-1 ring-border ${data.check.ok ? "bg-muted" : "bg-warning-soft text-warning-soft-foreground"}`} data-cost-check={data.check.ok ? "ok" : "failed"}>
            <strong>{data.check.ok ? tx(L.checkOk) : tx(L.checkBad)}</strong>
            {data.check.problems.map(problem => <span key={problem} className="block">{tx(PROBLEM[problem] ?? T(problem, problem, problem))}</span>)}
          </p>
          <dl className="grid gap-1 text-sm sm:grid-cols-2">
            <div className="flex justify-between gap-2"><dt>{tx(L.vatLine)} ({data.check.vatRateBp / 100}%)</dt><dd><bdi>{money(data.check.vatHalalas)}</bdi></dd></div>
            <div className="flex justify-between gap-2"><dt>{tx(L.withVat)}</dt><dd><bdi>{money(data.check.totalWithVatHalalas)}</bdi></dd></div>
            <div className="flex justify-between gap-2"><dt>{tx(L.residual)}</dt><dd><bdi>{data.check.roundingResidualHalalas}</bdi></dd></div>
            {data.check.statedExpectationDifferenceHalalas !== null ? <div className="flex justify-between gap-2"><dt>{tx(L.stated)}</dt><dd><bdi>{money(data.check.statedExpectationDifferenceHalalas)}</bdi></dd></div> : null}
          </dl>
          {data.sameFileSaved ? <p role="note" className="rounded-md bg-muted px-3 py-2 text-sm">{tx(L.sameFile)}</p> : null}
          <p className="text-sm text-muted-foreground" data-cost-counts>{`${tx(CHANGE.new)} ${data.summary.new} · ${tx(CHANGE.modified)} ${data.summary.modified} · ${tx(CHANGE.duplicate)} ${data.summary.duplicate} · ${tx(COST_STATE_LABELS.matched)} ${data.summary.matched} · ${tx(L.exceptionTitle)} ${data.summary.exceptions}`}</p>
          {data.summary.missing.length ? <p role="note" className="text-sm" data-cost-missing>{tx(L.missing)}: <bdi>{data.summary.missing.map(line => line.rowKey).join("، ")}</bdi></p> : null}
          <div className="overflow-x-auto"><table className="w-full min-w-[56rem] text-start text-sm" data-cost-lines>
            <thead><tr>{L.cols.map((col, index) => <th key={index} scope="col" className="px-2 py-1 text-start font-semibold">{tx(col)}</th>)}</tr></thead>
            <tbody>{data.lines.map(line => (
              <tr key={line.rowKey} className="border-t border-border" data-cost-line={line.rowKey} data-cost-change={line.change} data-cost-state={line.state}>
                <td className="px-2 py-1"><bdi>{`${data.fileName} / ${line.sheet}`}</bdi></td><td className="px-2 py-1"><bdi>{line.row}</bdi></td>
                <td className="px-2 py-1"><bdi>{line.originalItem}</bdi>{line.repeatedInFile ? " ⟲" : ""}</td>
                <td className="px-2 py-1"><bdi>{line.wbsCode ? `${line.wbsCode} · ${line.wbsName}` : "—"}</bdi></td>
                <td className="px-2 py-1"><bdi>{money(line.amountHalalas)}</bdi></td>
                <td className="px-2 py-1">{tx(KIND[line.kind]!)}</td><td className="px-2 py-1">{tx(MATCH[line.matchStatus] ?? MATCH.none!)}</td>
                <td className="px-2 py-1">{tx(CHANGE[line.change]!)}</td><td className="px-2 py-1">{tx(COST_STATE_LABELS[line.state])}</td>
              </tr>))}</tbody>
          </table></div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11" disabled={!data.canSave || save.isPending || !file || !sent} onClick={() => file && sent && save.mutate({ tenantId, projectId, fileName: file.name, contentBase64: file.base64, ...sent, previewHash: data.previewHash }, { onSuccess: () => { preview.reset(); void refresh(); } })}>{tx(L.save)}</Button>
          </div>
        </div>
      ) : null}
      {save.data ? <p role="status" className="text-sm" data-cost-saved>{`${tx(COST_STATE_LABELS.imported)}: ${save.data.lines}`}</p> : null}
      {current ? (
        <div className="flex flex-col gap-3 border-t border-border pt-3" data-cost-current>
          <CostRevenueFigures tenantId={tenantId} projectId={projectId} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="min-h-11" disabled={approve.isPending || current.tiers.matched.count === current.tiers.approved.count} onClick={() => approve.mutate({ tenantId, projectId, importId: current.source.importId, allMatched: true }, { onSuccess: () => void refresh() })}>{tx(L.approveMatched)}</Button>
            <Button type="button" variant="outline" className="min-h-11" disabled={undo.isPending} onClick={() => undo.mutate({ tenantId, projectId, importId: current.source.importId }, { onSuccess: () => void refresh() })}><Undo2 aria-hidden className="me-1 h-4 w-4" />{tx(L.undo)}</Button>
          </div>
          {!current.wbsOptions.length ? <p role="note" className="text-sm text-muted-foreground">{tx(L.noWbsAtAll)}</p> : null}
          {exceptions.length ? (
            <div className="flex flex-col gap-2" data-cost-exceptions>
              <h3 className="font-semibold">{tx(L.exceptionTitle)} ({exceptions.length})</h3>
              <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
                {exceptions.map(line => {
                  const entry = notes[line.id] ?? { note: "", wbs: "" };
                  return (
                    <li key={line.id} className="flex flex-col gap-2 p-3 text-sm" data-cost-exception={line.rowKey}>
                      <span><bdi>{line.originalItem}</bdi> · <bdi>{money(line.amountHalalas)}</bdi> · {tx(KIND[line.kind]!)} · {tx(MATCH[line.matchStatus] ?? MATCH.none!)}</span>
                      <div className="flex flex-wrap items-end gap-2">
                        <div className="flex min-w-[12rem] flex-col gap-1"><span>{tx(L.pickWbs)}</span>
                          <Select aria-label={tx(L.pickWbs)} value={entry.wbs || "none"} onValueChange={value => setNotes({ ...notes, [line.id]: { ...entry, wbs: value === "none" ? "" : value } })} options={[{ value: "none", label: tx(L.noWbs) }, ...current.wbsOptions.map(option => ({ value: option.id, label: `${option.code} · ${option.name}` }))]} /></div>
                        <label className="flex min-w-[12rem] flex-1 flex-col gap-1"><span>{tx(L.reason)}</span><input className={inputClass} value={entry.note} onChange={event => setNotes({ ...notes, [line.id]: { ...entry, note: event.target.value } })} /></label>
                        <Button type="button" className="min-h-11" disabled={approve.isPending || entry.note.trim().length < 3} onClick={() => approve.mutate({ tenantId, projectId, importId: current.source.importId, decisions: [{ lineId: line.id, wbsItemId: entry.wbs || null, note: entry.note.trim() }] }, { onSuccess: () => void refresh() })}>{tx(L.approve)}</Button>
                      </div>
                    </li>);
                })}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

const F = {
  title: T("أرقام التكلفة والإيراد المستوردة", "Imported cost and revenue figures", "درآمد شدہ لاگت اور آمدنی کے اعداد"),
  source: T("المصدر", "Source", "ماخذ"), lastImport: T("آخر استيراد", "Last import", "آخری درآمد"), lastApproval: T("آخر اعتماد", "Last approval", "آخری منظوری"), none: T("لا اعتماد بعد", "Not approved yet", "ابھی منظوری نہیں"),
  tier: T("المستوى", "Tier", "درجہ"), precast: T("Precast", "Precast", "Precast"), nonPrecast: T("Non-Precast", "Non-Precast", "Non-Precast"), total: T("الإجمالي (قبل الضريبة)", "Total (before VAT)", "کل (VAT سے پہلے)"), lines: T("سطور", "Lines", "لائنیں"),
  vat: T("الضريبة على الإجمالي (منفصلة)", "VAT on the total (apart)", "کل پر VAT (الگ)"), revenue: T("الإيراد التراكمي", "Cumulative revenue", "مجموعی آمدنی"),
  empty: T("لم يُستورد ملف تكلفة وإيراد لهذا المشروع بعد — لا رقم يُعرض.", "No cost and revenue file has been imported for this project — no figure is shown.", "اس پروجیکٹ کے لیے ابھی کوئی فائل درآمد نہیں ہوئی — کوئی رقم نہیں دکھائی جاتی۔"),
  notApproved: T("هذه الأرقام ليست معتمدة بالكامل: ما بقي مستوردًا أو مطابقًا لم يعتمده شخص بعد.", "These figures are not fully approved: what is still imported or matched has not been approved by a person.", "یہ اعداد مکمل منظور شدہ نہیں: جو درآمد یا مطابق ہے اسے ابھی کسی شخص نے منظور نہیں کیا۔"),
  exceptions: T("استثناءات خارج المعتمد", "Exceptions outside the approved figures", "منظور شدہ سے باہر استثنا"),
};
/** The three tiers apart — imported, matched, approved — with the source, the last import date and the approval state; VAT is shown apart. Read by the import page and by profitability. */
export function CostRevenueFigures({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language, isArabic } = useLanguage(); const tx = (text: Text) => pickLanguage(language, text);
  const query = trpc.costRevenue.summary.useQuery({ tenantId, projectId });
  const money = (halalas: number) => formatMoney(halalas / 100, "SAR", language, 2);
  const date = (value: Date | string | null) => (value ? formatDateTime(new Date(value), language) : tx(F.none));
  const data = query.data && query.data.available ? query.data : null;
  return (
    <section className="flex flex-col gap-2" data-cost-figures>
      <h3 className="font-semibold">{tx(F.title)}</h3>
      <SourceNotice query={query} isArabic={isArabic} title={tx(F.title)} />
      {query.data && !query.data.available ? <p role="note" className="rounded-md bg-muted px-3 py-2 text-sm">{tx(F.empty)}</p> : null}
      {data ? (
        <>
          <p className="text-sm text-muted-foreground" data-cost-source>{`${tx(F.source)}: `}<bdi>{`${data.source.fileName} / ${data.source.sheet}`}</bdi>{` · ${tx(F.lastImport)}: `}<bdi>{date(data.source.importedAt)}</bdi>{` · ${tx(F.lastApproval)}: `}<bdi>{date(data.source.lastApprovedAt)}</bdi></p>
          <div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-start text-sm"><thead><tr>{[F.tier, F.precast, F.nonPrecast, F.total, F.lines].map((col, index) => <th key={index} scope="col" className="px-2 py-1 text-start font-semibold">{tx(col)}</th>)}</tr></thead>
            <tbody>{(["imported", "matched", "approved"] as const).map(key => { const tier = data.tiers[key]; return (
              <tr key={key} className="border-t border-border" data-cost-tier={key}><th scope="row" className="px-2 py-1 text-start font-medium">{tx(COST_STATE_LABELS[key])}</th>
                <td className="px-2 py-1"><bdi>{money(tier.precast)}</bdi></td><td className="px-2 py-1"><bdi>{money(tier.nonPrecast)}</bdi></td><td className="px-2 py-1"><bdi>{money(tier.total)}</bdi></td><td className="px-2 py-1"><bdi>{tier.count}</bdi></td></tr>); })}</tbody></table></div>
          <p className="text-sm">{`${tx(F.vat)} (${data.vatRateBp / 100}%): `}<bdi>{money(data.vatOnApproved)}</bdi>{` · ${tx(F.revenue)}: `}<bdi>{`${tx(COST_STATE_LABELS.imported)} ${money(data.revenue.imported)}`}</bdi>{` / `}<bdi>{`${tx(COST_STATE_LABELS.approved)} ${money(data.revenue.approved)}`}</bdi></p>
          {!data.allApproved ? <p role="note" className="text-sm text-muted-foreground" data-cost-not-approved>{tx(F.notApproved)} {data.exceptions ? `${tx(F.exceptions)}: ${data.exceptions}` : ""}</p> : null}
        </>
      ) : null}
    </section>
  );
}
