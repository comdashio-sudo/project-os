import { Field, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React from "react";

// Owner's order 2026-12-26: every store request can be confirmed at once by e-mail (server/leadConfirmation.ts). The e-mail is optional in both forms, and the
// request's number shows on the screen with or without it, so the visitor and the store speak of the same request.
export const EMAIL_SHAPE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;
export type LeadAnswer = { ref?: string; mailed?: boolean } | undefined;

function useEmailWords() {
  const { language } = useLanguage();
  return pickLanguage(language, {
    ar: { label: "البريد الإلكتروني", hint: "نرسل إليه رقم طلبك وما يحدث بعده", bad: "اكتب بريداً صحيحاً، أو اترك الخانة فارغة.", ref: "رقم طلبك", mailed: "أرسلنا نسخة إلى بريدك. إن لم تجدها فابحث في الرسائل غير المرغوبة." },
    en: { label: "E-mail", hint: "We send your request number and what happens next", bad: "Enter a valid e-mail, or leave it empty.", ref: "Your request number", mailed: "We sent a copy to your e-mail. If you do not see it, look in spam." },
    ur: { label: "ای میل", hint: "ہم درخواست نمبر اور اگلا قدم اس پر بھیجتے ہیں", bad: "درست ای میل لکھیں، یا خانہ خالی چھوڑ دیں۔", ref: "آپ کی درخواست نمبر", mailed: "ہم نے ایک کاپی آپ کی ای میل پر بھیج دی۔ نہ ملے تو اسپام میں دیکھیں۔" },
  });
}

export function LeadEmailField({ value, onChange, wrong }: { value: string; onChange: (value: string) => void; wrong: boolean }) {
  const t = useEmailWords();
  return <Field label={t.label} hint={t.hint} optional error={wrong ? t.bad : undefined}>{props => <TextInput {...props} type="email" inputMode="email" autoComplete="email" dir="ltr" maxLength={200} value={value} onChange={event => onChange(event.target.value)} />}</Field>;
}

export function LeadNumber({ answer }: { answer: LeadAnswer }) {
  const t = useEmailWords();
  if (!answer?.ref) return null;
  return <p className="sl-lead-line" data-lead-ref="">{t.ref}: <b><bdi dir="ltr">{answer.ref}</bdi></b>{answer.mailed ? <><br />{t.mailed}</> : null}</p>;
}
