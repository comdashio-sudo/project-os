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

/** Beside a tool's request or pay button (owner, 2026-12-23: «نعم اعتمد», point 3): no refund once the tool has been used. */
export function ToolRefundNote() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { line: "لا استرداد بعد أول استخدام.", link: "سياسة الاسترداد" },
    en: { line: "No refund after the first use.", link: "Refund policy" },
    ur: { line: "پہلے استعمال کے بعد رقم واپس نہیں۔", link: "واپسی کی پالیسی" },
  });
  return <p className="text-sm" data-no-refund>{t.line} <Link href="/policies">{t.link}</Link></p>;
}

/** Under every form that takes a name and a number: what they are used for and who handles them, as the policy says it (the store's hosting and mail
 *  providers). The policy opens beside the form, so what was written stays. */
export function FormPrivacyNote({ about = "request" }: { about?: "order" | "request" }) {
  const { language } = useLanguage();
  const order = about === "order";
  const t = pickLanguage(language, {
    ar: { line: "نستعمل ما تكتبه هنا لهذا الطلب فقط. يمر عبر مزودي الاستضافة والبريد الذين يشغّلون المتجر، ولا نبيعه.", link: "سياسة الخصوصية" },
    en: { line: `We use what you write here only for this ${order ? "order" : "request"}. It passes through the hosting and mail providers that run the store, and we do not sell it.`, link: "Privacy policy" },
    ur: { line: `آپ یہاں جو لکھتے ہیں وہ صرف اس ${order ? "آرڈر" : "درخواست"} کے لیے استعمال ہوتا ہے۔ یہ اسٹور چلانے والے ہوسٹنگ اور ای میل فراہم کنندگان سے گزرتا ہے، اور ہم اسے بیچتے نہیں۔`, link: "رازداری کی پالیسی" },
  });
  return <p className="sl-fine" data-form-privacy>{t.line} <a href="/policies" target="_blank" rel="noopener">{t.link}</a></p>;
}
