// Owner's order 2026-12-22: the billing he worked out in his own sheet, from the platform — what the consultant's approvals of a stored Nahedh report are worth against the
// contract, by division, and the period since the stored Nahedh report before it; then the claim's Excel. For whoever reads the project's money. The contract value and
// the amount billed before may be typed for this claim only: nothing here is saved. Every figure is the server's (server/domain/nahedhBilling.ts).
import React, { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { Button, Field, TableScroll, TextInput, formatDate, formatNumber } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";

export const BILLING_TEXT = {
  ar: { title: "فوترة ناهض", close: "إغلاق", loading: "جارٍ حساب المبالغ…", contract: "قيمة العقد", before: "المفوتر سابقًا", recalc: "احسب", hint: "القيمة = قيمة العقد × وزن البند × الفلل المعتمدة ÷ عدد الفلل. لا تشمل ضريبة القيمة المضافة ولا المحتجزات ولا الدفعة المقدمة ولا الحسميات. ما تكتبه هنا لهذا المستخلص فقط ولا يُحفظ.",
    toDate: "قيمة الأعمال حتى تاريخه", progress: "نسبة الإنجاز المعتمدة", current: "قيمة الفترة الحالية", asOf: (date: string) => `حتى ${date}`, previous: (date: string) => `مقارنة بتقرير ${date}`, noPrevious: "لا تقرير ناهض محفوظًا لشهر سابق. اكتب المفوتر سابقًا، أو استورد ملف ناهض للشهر السابق.",
    moves: (added: number, withdrawn: number) => `اعتمادات الفترة: ${added} — اعتمادات سُحبت: ${withdrawn}`, missing: (units: number, items: number) => `في التقرير السابق ${units} فيلا و${items} بندًا ليست في هذا التقرير، ولم تدخل في الحساب. راجعها قبل إصدار المستخلص.`,
    columns: ["القسم", "الوزن", "القيمة", "حتى تاريخه", "سابقًا"], excel: "ملف الفوترة (Excel)", noContract: "لا قيمة عقد محفوظة لهذا المشروع. اكتبها ثم اضغط «احسب»." },
  en: { title: "Nahedh billing", close: "Close", loading: "Working out the amounts…", contract: "Contract value", before: "Billed before", recalc: "Calculate", hint: "Value = contract value × item weight × villas approved ÷ villas. VAT, retention, the advance payment and deductions are not included. What you type here is for this claim only and is not saved.",
    toDate: "Value of work to date", progress: "Approved progress", current: "Value of this period", asOf: (date: string) => `As of ${date}`, previous: (date: string) => `Compared with the report of ${date}`, noPrevious: "No Nahedh report of an earlier month is stored. Type the amount billed before, or import the earlier month's Nahedh file.",
    moves: (added: number, withdrawn: number) => `Approvals in the period: ${added} — withdrawn: ${withdrawn}`, missing: (units: number, items: number) => `The earlier report has ${units} villas and ${items} items this one does not have; they are not in the calculation. Check them before the claim is issued.`,
    columns: ["Division", "Weight", "Value", "To date", "Before"], excel: "Billing file (Excel)", noContract: "No contract value is saved for this project. Type it, then press «Calculate»." },
  ur: { title: "ناہض بلنگ", close: "بند کریں", loading: "رقوم کا حساب ہو رہا ہے…", contract: "معاہدے کی قیمت", before: "پہلے بل شدہ", recalc: "حساب کریں", hint: "قیمت = معاہدے کی قیمت × شے کا وزن × منظور شدہ ولاز ÷ ولاز کی تعداد۔ ویلیو ایڈڈ ٹیکس، روکی گئی رقم، پیشگی ادائیگی اور کٹوتیاں شامل نہیں۔ یہاں لکھا گیا صرف اس بل کے لیے ہے اور محفوظ نہیں ہوتا۔",
    toDate: "آج تک کام کی قیمت", progress: "منظور شدہ پیش رفت", current: "اس مدت کی قیمت", asOf: (date: string) => `${date} تک`, previous: (date: string) => `${date} کی رپورٹ سے موازنہ`, noPrevious: "پچھلے مہینے کی کوئی ناہض رپورٹ محفوظ نہیں۔ پہلے بل شدہ رقم لکھیں، یا پچھلے مہینے کی ناہض فائل درآمد کریں۔",
    moves: (added: number, withdrawn: number) => `اس مدت کی منظوریاں: ${added} — واپس لی گئیں: ${withdrawn}`, missing: (units: number, items: number) => `پچھلی رپورٹ میں ${units} ولاز اور ${items} اشیاء ہیں جو اس رپورٹ میں نہیں؛ وہ حساب میں شامل نہیں۔ بل جاری کرنے سے پہلے انہیں دیکھیں۔`,
    columns: ["شعبہ", "وزن", "قیمت", "آج تک", "پہلے"], excel: "بلنگ فائل (Excel)", noContract: "اس منصوبے کی معاہدے کی قیمت محفوظ نہیں۔ لکھیں، پھر «حساب کریں» دبائیں۔" },
};
/** «1,234,567.89» → 1234567.89; empty or not a number → undefined */
export const amountOf = (value: string) => { const text = value.normalize("NFKC").replace(/[\u0660-\u0669]/g, digit => String(digit.charCodeAt(0) - 0x660)).replace(/\u066B/g, ".").replace(/[,\s\u066C]/g, ""); return /^\d+(\.\d+)?$/.test(text) ? Number(text) : undefined; };

export function NahedhBilling({ tenantId, projectId, reportId, onClose }: { tenantId: string; projectId: string; reportId: string; onClose: () => void }) {
  const { language } = useLanguage(); const t = pickLanguage(language, BILLING_TEXT);
  const [contract, setContract] = useState<string | null>(null); const [before, setBefore] = useState<string | null>(null); const [typed, setTyped] = useState<{ contractValue?: number; billedBefore?: number }>({});
  const input = { tenantId, projectId, reportId, locale: language, ...typed };
  const query = trpc.pmc.nahedhBilling.useQuery(input);
  const excel = trpc.pmc.exportNahedhBilling.useMutation({ onSuccess: file => {
    const bytes = Uint8Array.from(atob(file.base64), c => c.charCodeAt(0)); const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const link = document.createElement("a"); link.href = url; link.download = file.fileName; link.click(); URL.revokeObjectURL(url);
  } });
  const data = query.data; const money = (value: number) => `${formatNumber(value, 2)} ${data?.currency ?? ""}`.trim(); const failure = query.error ?? excel.error;
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-3" aria-label={t.title} data-nahedh-billing="">
      <div className="flex items-start justify-between gap-2">
        <div><h4 className="font-semibold">{t.title}{data ? ` — ${t.asOf(formatDate(data.asOf, language))}` : ""}</h4><p className="text-sm text-muted-foreground">{t.hint}</p></div>
        <Button type="button" variant="ghost" className="min-h-11" onClick={onClose}>{t.close}</Button>
      </div>
      {query.isLoading && <p role="status" className="text-sm">{t.loading}</p>}
      {failure && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger-soft-foreground">{getLocalizedProjectError(failure, language)}</p>}
      {data && (<>
        <div className="flex flex-wrap items-end gap-3">
          <Field label={t.contract}>{props => <TextInput {...props} inputMode="decimal" dir="ltr" className="min-h-11" value={contract ?? (data.contractValue ? String(data.contractValue) : "")} onChange={event => setContract(event.target.value)} />}</Field>
          <Field label={t.before}>{props => <TextInput {...props} inputMode="decimal" dir="ltr" className="min-h-11" value={before ?? String(data.billedBefore)} onChange={event => setBefore(event.target.value)} />}</Field>
          <Button type="button" variant="secondary" className="min-h-11" data-billing-recalc="" onClick={() => setTyped({ ...(contract !== null && amountOf(contract) ? { contractValue: amountOf(contract) } : {}), ...(before !== null && amountOf(before) !== undefined ? { billedBefore: amountOf(before) } : {}) })}>{t.recalc}</Button>
        </div>
        {data.contractValue > 0 ? (<>
          <dl className="grid gap-3 sm:grid-cols-3" data-billing-totals="">
            {[[t.progress, `${formatNumber(data.progress * 100, 2)}%`], [t.toDate, money(data.toDate)], [t.current, money(data.current)]].map(([label, value]) => <div key={label} className="rounded-lg bg-muted p-3"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-lg font-semibold"><bdi dir="ltr">{value}</bdi></dd></div>)}
          </dl>
          <p className="text-sm" data-billing-previous="">{data.previousAsOf ? `${t.previous(formatDate(data.previousAsOf, language))}. ${t.moves(data.added, data.withdrawn)}` : t.noPrevious}</p>
          {(data.missing.units > 0 || data.missing.items.length > 0) && <p role="alert" className="rounded-lg bg-danger-soft p-2 text-sm text-danger-soft-foreground" data-billing-missing="">{t.missing(data.missing.units, data.missing.items.length)}</p>}
          <TableScroll label={t.title}>
            <table className="w-full text-sm"><thead><tr>{t.columns.slice(0, data.previousAsOf ? 5 : 4).map(label => <th key={label} scope="col" className="p-2 text-start">{label}</th>)}</tr></thead>
              <tbody>{data.divisions.map(row => <tr key={row.name} className="border-t border-border"><td className="p-2">{row.name}</td>{[`${formatNumber(row.weight * 100, 2)}%`, formatNumber(row.value, 2), formatNumber(row.toDate, 2), ...(row.before === null ? [] : [formatNumber(row.before, 2)])].map((value, index) => <td key={index} className="p-2"><bdi dir="ltr">{value}</bdi></td>)}</tr>)}</tbody></table>
          </TableScroll>
          <Button type="button" className="min-h-11" icon={<FileSpreadsheet className="h-4 w-4" />} loading={excel.isPending} data-billing-excel="" onClick={() => excel.mutate(input)}>{t.excel}</Button>
        </>) : <p role="note" className="rounded-lg bg-muted p-2 text-sm">{t.noContract}</p>}
      </>)}
    </section>
  );
}
