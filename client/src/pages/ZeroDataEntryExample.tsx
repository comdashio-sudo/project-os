import { Badge, Card, Field, TextInput } from "@/components/ds";
import { formatAmount as show } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { typedAmount } from "@shared/typedAmount";
import React, { useState } from "react";

// figures are written as the invoice writes them, «1,200»; what is typed is read by typedAmount (Eastern Arabic digits and commas too) and compared to the halala
const halalas = (value: string) => { const amount = typedAmount(value); return amount === null ? null : Math.round(amount * 100); };

// Owner's order D121: the store's interactive example of Zero Data Entry, 1,200 before VAT + 180 VAT against a stated total of 1,400 (the header fields the reader really checks; it reads no item lines) (an invoice since «ZDE for everyone», 2026-12-22). It runs in the browser on numbers the visitor types and
// sends nothing anywhere; it is labelled as an example. The tool itself reads the visitor's own Word or PDF report, through the trial (server/productTrials.ts).
export function ZeroDataEntryExample() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "Zero Data Entry: المجموع الذي لا يطابق", label: "مثال تفاعلي توضيحي، لا يُرسل شيئاً", first: "المبلغ قبل الضريبة", second: "ضريبة القيمة المضافة", stated: "الإجمالي المكتوب في الفاتورة", ok: "المجموع صحيح", wrong: (sum: number, stated: number) => `المبلغ مع الضريبة يساوي ${show(sum)} والفاتورة تقول ${show(stated)}: فرق ${show(Math.abs(stated - sum))} يُوقف قبل أن يُكتب`, invalid: "اكتب المبلغ مثل 1,200 أو 1200.50" },
    en: { title: "Zero Data Entry: the total that does not add up", label: "Interactive illustrative example, sends nothing", first: "Amount before VAT", second: "VAT", stated: "Total written on the invoice", ok: "The total is right", wrong: (sum: number, stated: number) => `The amount plus VAT makes ${show(sum)} and the invoice says ${show(stated)}: a difference of ${show(Math.abs(stated - sum))} is stopped before it is written`, invalid: "Type an amount like 1,200 or 1200.50" },
    ur: { title: "Zero Data Entry: وہ مجموعہ جو نہیں ملتا", label: "انٹرایکٹو وضاحتی مثال، کچھ نہیں بھیجتی", first: "ٹیکس سے پہلے رقم", second: "ویلیو ایڈڈ ٹیکس", stated: "انوائس میں لکھا کل", ok: "مجموعہ درست ہے", wrong: (sum: number, stated: number) => `دونوں چیزیں ${show(sum)} بنتی ہیں اور انوائس ${show(stated)} کہتی ہے: ${show(Math.abs(stated - sum))} کا فرق لکھنے سے پہلے روکا جاتا ہے`, invalid: "رقم یوں لکھیں: 1,200 یا 1200.50" },
  });
  const [values, setValues] = useState({ first: "1,200", second: "180", stated: "1,400" });
  const first = halalas(values.first), second = halalas(values.second), stated = halalas(values.stated);
  const sum = first !== null && second !== null ? first + second : null;
  const verdict = sum === null || stated === null ? t.invalid : sum === stated ? t.ok : t.wrong(sum / 100, stated / 100);
  const fields = [["first", t.first], ["second", t.second], ["stated", t.stated]] as const;
  return (
    <Card as="section" className="flex flex-col gap-3 p-4" aria-label={t.title} data-example="zero-data-entry">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold">{t.title}</h2><Badge tone="info">{t.label}</Badge></div>
      <div className="grid gap-3 sm:grid-cols-3">
        {fields.map(([key, label]) => (
          <Field key={key} label={label}>{props => <TextInput {...props} inputMode="decimal" dir="ltr" value={values[key]} onChange={event => setValues({ ...values, [key]: event.target.value })} />}</Field>
        ))}
      </div>
      <p role="status" className="text-sm font-semibold" data-verdict={sum === null || stated === null ? "unread" : sum === stated ? "ok" : "mismatch"}>{verdict}</p>
    </Card>
  );
}
