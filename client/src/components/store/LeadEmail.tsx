import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React from "react";

// Owner's order 2026-12-26: every store request is confirmed at once by e-mail (server/leadConfirmation.ts). The request's number shows on the screen too, sent or
// not, so the visitor and the store speak of the same request.
export type LeadAnswer = { ref?: string; mailed?: boolean } | undefined;

export function LeadNumber({ answer }: { answer: LeadAnswer }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { ref: "رقم طلبك", mailed: "أرسلنا نسخة إلى بريدك الآن." },
    en: { ref: "Your request number", mailed: "We have just sent a copy to your e-mail." },
    ur: { ref: "آپ کی درخواست نمبر", mailed: "ہم نے ابھی ایک کاپی آپ کی ای میل پر بھیج دی۔" },
  });
  if (!answer?.ref) return null;
  return <p className="sl-lead-line" data-lead-ref="">{t.ref}: <b><bdi dir="ltr">{answer.ref}</bdi></b>{answer.mailed ? <><br />{t.mailed}</> : null}</p>;
}
