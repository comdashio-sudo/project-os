// Why an invitation mail did not go out, and what fixes it (owner's report 2026-12-15: the screen said only «not sent», so the cause needed the server logs).
// Only the outcome, the failure stage and the provider's codes reach the browser — never a key, an address of the sender or the message.
import React from "react";
import { pickLanguage } from "@/lib/language";

type Failure = { stage: string; code: string; responseCode: number | null } | null | undefined;
const text = {
  ar: {
    head: "السبب:", code: "الرمز",
    disabled: "البريد غير مُعدّ على الخادم (لا خادم SMTP أو لا عنوان للتطبيق). يضيف المالك متغيرات SMTP في Vercel.",
    over_budget: "بلغ الإرسال حدّ اليوم.", reserved_domain: "هذا النطاق لا يستقبل بريدًا.",
    connect: "تعذّر الاتصال بخادم البريد: راجع SMTP_HOST وSMTP_PORT (465 مع TLS، أو 587).",
    auth: "رفض خادم البريد اسم المستخدم أو كلمة المرور: راجع SMTP_USER وSMTP_PASSWORD.",
    sender: "رفض خادم البريد عنوان المرسل: يجب أن يكون EMAIL_FROM على نطاق موثَّق لدى مزود البريد.",
    recipient: "رفض خادم البريد عنوان المستلم.", message: "رفض خادم البريد الرسالة.", unknown: "فشل الإرسال لسبب لم يحدده مزود البريد.",
  },
  en: {
    head: "Reason:", code: "code",
    disabled: "Mail is not configured on the server (no SMTP server or no app address). The owner adds the SMTP variables in Vercel.",
    over_budget: "Today's sending limit is reached.", reserved_domain: "This domain never receives mail.",
    connect: "The mail server could not be reached: check SMTP_HOST and SMTP_PORT (465 with TLS, or 587).",
    auth: "The mail server refused the user name or password: check SMTP_USER and SMTP_PASSWORD.",
    sender: "The mail server refused the sender: EMAIL_FROM must be on a domain verified with the mail provider.",
    recipient: "The mail server refused the recipient.", message: "The mail server refused the message.", unknown: "Sending failed for a reason the provider did not name.",
  },
  ur: {
    head: "وجہ:", code: "کوڈ",
    disabled: "سرور پر ای میل ترتیب نہیں (SMTP سرور یا ایپ کا پتہ نہیں)۔ مالک Vercel میں SMTP متغیرات شامل کرے۔",
    over_budget: "آج کی حد پوری ہو گئی۔", reserved_domain: "یہ ڈومین ای میل وصول نہیں کرتا۔",
    connect: "ای میل سرور سے رابطہ نہ ہو سکا: SMTP_HOST اور SMTP_PORT دیکھیں (465 TLS کے ساتھ، یا 587)۔",
    auth: "ای میل سرور نے صارف نام یا پاس ورڈ رد کیا: SMTP_USER اور SMTP_PASSWORD دیکھیں۔",
    sender: "ای میل سرور نے بھیجنے والا رد کیا: EMAIL_FROM تصدیق شدہ ڈومین پر ہو۔",
    recipient: "ای میل سرور نے وصول کنندہ رد کیا۔", message: "ای میل سرور نے پیغام رد کیا۔", unknown: "بھیجنا ناکام، فراہم کنندہ نے وجہ نہیں بتائی۔",
  },
};

export function MailFailureReason({ outcome, failure, language }: { outcome?: string; failure?: Failure; language: "ar" | "en" | "ur" }) {
  const t = pickLanguage(language, text);
  if (!outcome || outcome === "sent") return null;
  const key = outcome === "failed" ? (failure?.stage ?? "unknown") : outcome;
  const reason = (t as unknown as Record<string, string>)[key] ?? t.unknown;
  const codes = failure ? [failure.code, failure.responseCode].filter(Boolean).join(" ") : "";
  return <p className="text-sm text-muted-foreground" data-mail-failure={key}><strong>{t.head}</strong> {reason}{codes ? <> · {t.code} <bdi dir="ltr">{codes}</bdi></> : null}</p>;
}
