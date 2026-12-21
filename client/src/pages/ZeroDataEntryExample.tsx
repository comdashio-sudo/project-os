import { Badge, Card, Field, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React, { useState } from "react";

// a figure typed with Eastern Arabic digits is read as the same figure (the screen itself shows 0-9 only)
const toNumber = (value: string) => { const parsed = Number(value.trim().replace(/[\u0660-\u0669]/g, digit => String(digit.charCodeAt(0) - 0x660))); return value.trim() !== "" && Number.isFinite(parsed) ? parsed : null; };

// Owner's order D121: the store's interactive example of Zero Data Entry, 12 + 8 against a stated 22. It runs in the browser on numbers the visitor types and
// sends nothing anywhere; it is labelled as an example. The tool itself reads the visitor's own Word or PDF report, through the trial (server/productTrials.ts).
export function ZeroDataEntryExample() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "Zero Data Entry: المجموع الذي لا يطابق", label: "مثال تفاعلي توضيحي، لا يُرسل شيئاً", first: "البند الأول في التقرير", second: "البند الثاني", stated: "المجموع المكتوب في التقرير", ok: "المجموع صحيح", wrong: (sum: number, stated: number) => `البندان يساويان ${sum} والتقرير يقول ${stated}: فرق ${Math.abs(stated - sum)} يُوقف قبل أن يُكتب`, invalid: "اكتب أرقاماً" },
    en: { title: "Zero Data Entry: the total that does not add up", label: "Interactive illustrative example, sends nothing", first: "First line in the report", second: "Second line", stated: "Total written in the report", ok: "The total is right", wrong: (sum: number, stated: number) => `The two lines make ${sum} and the report says ${stated}: a difference of ${Math.abs(stated - sum)} is stopped before it is written`, invalid: "Type numbers" },
    ur: { title: "Zero Data Entry: وہ مجموعہ جو نہیں ملتا", label: "انٹرایکٹو وضاحتی مثال، کچھ نہیں بھیجتی", first: "رپورٹ کی پہلی سطر", second: "دوسری سطر", stated: "رپورٹ میں لکھا مجموعہ", ok: "مجموعہ درست ہے", wrong: (sum: number, stated: number) => `دونوں سطریں ${sum} بنتی ہیں اور رپورٹ ${stated} کہتی ہے: ${Math.abs(stated - sum)} کا فرق لکھنے سے پہلے روکا جاتا ہے`, invalid: "اعداد لکھیں" },
  });
  const [values, setValues] = useState({ first: "12", second: "8", stated: "22" });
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
