import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import React from "react";
import { LeadForm } from "./LeadForm";

// How a buyer subscribes while card payment is not live here (storeCommerce.storePaymentMode is «contact»). The owner's order V6 (2026-12-23) takes bank
// transfer out of the buying path, and his decision of 2026-12-23 10:36 is that buyers contact us until payment is linked: the block says so plainly, takes a
// name and a number (LeadForm, which also offers TikTok), and shows no bank account. Nothing here moves money or opens a tool; the owner still records a
// transfer he has seen on /store-admin.
export function ContactToBuy({ compact = false, product = "STORE" }: { compact?: boolean; product?: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "كيف تشترك الآن", failed: "تعذّر تحميل طريقة الاشتراك الآن. أعد فتح الصفحة بعد قليل.",
      line: "الدفع الإلكتروني لم يُربط بعد. اترك اسمك وبريدك هنا أو راسلنا، ونتواصل معك لنفعّل لك المنتج. لا خصم تلقائي، ولا يُفتح التصدير قبل تأكيد الدفع." },
    en: { title: "How to subscribe now", failed: "How to subscribe could not be loaded just now. Open the page again in a moment.",
      line: "Online payment is not linked yet. Leave your name and e-mail here or message us, and we contact you to set the product up for you. Nothing is charged automatically, and export stays locked until a payment is confirmed." },
    ur: { title: "ابھی سبسکرائب کیسے کریں", failed: "سبسکرائب کرنے کا طریقہ ابھی لوڈ نہیں ہو سکا۔ تھوڑی دیر بعد صفحہ دوبارہ کھولیں۔",
      line: "آن لائن ادائیگی ابھی منسلک نہیں۔ یہاں اپنا نام اور ای میل چھوڑیں یا ہمیں پیغام بھیجیں، ہم رابطہ کر کے پروڈکٹ فعال کریں گے۔ کوئی خودکار کٹوتی نہیں، اور ادائیگی کی تصدیق سے پہلے ایکسپورٹ نہیں کھلتا۔" },
  });
  const mode = trpc.storeCommerce.paymentMode.useQuery(undefined, { staleTime: 300_000 });
  // a failed read is said, never shown as an empty block
  if (mode.isError) return <p role="alert" className="text-sm text-destructive" data-payment="failed">{t.failed}</p>;
  if (mode.data?.mode !== "contact") return null;
  return (
    <div className="flex flex-col gap-2" data-payment="contact">
      <h3 className={compact ? "text-sm font-semibold" : "text-base font-semibold"}>{t.title}</h3>
      <p className="text-sm leading-6">{t.line}</p>
      <LeadForm product={product} compact heading="h3" />
    </div>
  );
}
