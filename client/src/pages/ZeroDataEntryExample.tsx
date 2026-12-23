import { Badge, Card, Field, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React, { useState } from "react";

// a figure typed with Eastern Arabic digits is read as the same figure (the screen itself shows 0-9 only)
const toNumber = (value: string) => { const parsed = Number(value.trim().replace(/[\u0660-\u0669]/g, digit => String(digit.charCodeAt(0) - 0x660))); return value.trim() !== "" && Number.isFinite(parsed) ? parsed : null; };

// Owner's order D121: the store's interactive example of Zero Data Entry, 1,200 before VAT + 180 VAT against a stated total of 1,400 (the header fields the reader really checks; it reads no item lines) (an invoice since «ZDE for everyone», 2026-12-22). It runs in the browser on numbers the visitor types and
// sends nothing anywhere; it is labelled as an example. The tool itself reads the visitor's own Word or PDF report, through the trial (server/productTrials.ts).
export function ZeroDataEntryExample() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "Zero Data Entry: المجموع الذي لا يطابق", label: "مثال تفاعلي توضيحي، لا يُرسل شيئاً", first: "المبلغ قبل الضريبة", second: "ضريبة القيمة المضافة", stated: "الإجمالي المكتوب في الفاتورة", ok: "المجموع صحيح", wrong: (sum: number, stated: number) => `المبلغ مع الضريبة يساوي ${sum} والفاتورة تقول ${stated}: فرق ${Math.abs(stated - sum)} يُوقف قبل أن يُكتب`, invalid: "اكتب أرقاماً" },
    en: { title: "Zero Data Entry: the total that does not add up", label: "Interactive illustrative example, sends nothing", first: "Amount before VAT", second: "VAT", stated: "Total written on the invoice", ok: "The total is right", wrong: (sum: number, stated: number) => `The amount plus VAT makes ${sum} and the invoice says ${stated}: a difference of ${Math.abs(stated - sum)} is stopped before it is written`, invalid: "Type numbers" },
    ur: { title: "Zero Data Entry: وہ مجموعہ جو نہیں ملتا", label: "انٹرایکٹو وضاحتی مثال، کچھ نہیں بھیجتی", first: "ٹیکس سے پہلے رقم", second: "ویلیو ایڈڈ ٹیکس", stated: "انوائس میں لکھا کل", ok: "مجموعہ درست ہے", wrong: (sum: number, stated: number) => `دونوں چیزیں ${sum} بنتی ہیں اور انوائس ${stated} کہتی ہے: ${Math.abs(stated - sum)} کا فرق لکھنے سے پہلے روکا جاتا ہے`, invalid: "اعداد لکھیں" },
  });
  const [values, setValues] = useState({ first: "1200", second: "180", stated: "1400" });
  const first = toNumber(values.first), second = toNumber(values.second), stated = toNumber(values.stated);
  const sum = first !== null && second !== null ? first + second : null;
  const verdict = sum === null || stated === null ? t.invalid : sum === stated ? t.ok : t.wrong(sum, stated);
  const fields = [["first", t.first], ["second", t.second], ["stated", t.stated]] as const;
  return (
    <Card as="section" className="flex flex-col gap-3 p-4" aria-label={t.title} data-example="zero-data-entry">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold">{t.title}</h2><Badge tone="info">{t.label}</Badge></div>
      <div className="grid gap-3 sm:grid-cols-3">
        {fields.map(([key, label]) => (
          <Field key={key} label={label}>{props => <TextInput {...props} inputMode="decimal" dir="ltr" value={values[key]} onChange={event => setValues({ ...values, [key]: event.target.value })} />}</Field>
        ))}
      </div>
      <p role="status" className="text-sm font-semibold" data-verdict={sum !== null && stated !== null && sum === stated ? "ok" : "mismatch"}>{verdict}</p>
    </Card>
  );
}
