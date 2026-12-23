import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React from "react";
import { Link } from "wouter";

/** The link to the store's policies page (/policies) in the store's footers: who sells, prices and VAT, refunds and privacy. */
export function PoliciesLink() {
  const { language } = useLanguage();
  return <Link href="/policies" data-cta="policies">{pickLanguage(language, { ar: "سياسات المتجر", en: "Store policies", ur: "اسٹور کی پالیسیاں" })}</Link>;
}

/** Beside the request of a done-for-you service (owner, 2026-12-23: «اعتمد»): a full refund before the work starts, none after it unless the fault is ours. */
export function ServiceRefundNote() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { line: "استرداد كامل قبل بدء التنفيذ، ولا استرداد بعده إلا إن كان الخلل منا.", link: "سياسة الاسترداد" },
    en: { line: "A full refund before the work starts, none after it unless the fault is ours.", link: "Refund policy" },
    ur: { line: "کام شروع ہونے سے پہلے پوری رقم واپس، اس کے بعد نہیں سوائے اس کے کہ غلطی ہماری ہو۔", link: "واپسی کی پالیسی" },
  });
  return <p className="text-sm" data-service-refund>{t.line} <Link href="/policies">{t.link}</Link></p>;
}
