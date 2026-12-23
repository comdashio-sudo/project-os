import { Button } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import React, { useState } from "react";
import { STORE_CONTACT } from "./contact";

// How a buyer pays today (owner's critique, 2026-12-22: «a customer who wants to buy finds nowhere to pay»). Online payment is not switched on, so the store
// shows the bank account the owner set on the server (storeCommerce.storeBankDetails: STORE_BANK_IBAN / STORE_BANK_HOLDER / STORE_BANK_NAME). The buyer
// writes their account's e-mail in the transfer note, so the owner can match it on /store-admin and open the tool (decision D-37). Until the owner sets the
// account, the block says so plainly instead of promising an e-mail that nobody sends. Nothing here moves money or is charged automatically.
export function BankTransferDetails({ compact = false }: { compact?: boolean }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: {
      title: "الدفع بتحويل بنكي", titleNone: "كيف تشترك الآن",
      steps: ["جرّب الأداة بحسابك أولاً.", "حوّل المبلغ الظاهر في الشراء إلى الحساب أدناه.", "اكتب بريد حسابك في داشيو في وصف التحويل.", "يُفتح التصدير لحسابك بعد تأكد فريق داشيو من وصول المبلغ."],
      holder: "اسم صاحب الحساب", bank: "البنك", iban: "رقم الآيبان", copy: "انسخ الآيبان", copied: "نُسخ",
      failed: "تعذّر تحميل طريقة الدفع الآن. أعد فتح الصفحة بعد قليل.",
      none: "المتجر قيد التجهيز، والدفع الإلكتروني لم يُربط بعد. لتشترك، راسلنا على TikTok أو من «الدعم» في حسابك، ونرسل لك طريقة الدفع. لا خصم تلقائي، ولا يُفتح التصدير قبل تأكيد الدفع.", contact: `راسلنا على TikTok ${STORE_CONTACT.handle}`,
    },
    en: {
      title: "Pay by bank transfer", titleNone: "How to subscribe now",
      steps: ["Try the tool with your account first.", "Transfer the total shown at checkout to the account below.", "Write your DASHIO account's e-mail in the transfer note.", "Export opens for your account once the DASHIO team confirms the money arrived."],
      holder: "Account holder", bank: "Bank", iban: "IBAN", copy: "Copy IBAN", copied: "Copied",
      failed: "How to pay could not be loaded just now. Open the page again in a moment.",
      none: "The store is being set up, and online payment is not linked yet. To subscribe, message us on TikTok or through Support in your account, and we send you how to pay. Nothing is charged automatically, and export stays locked until a payment is confirmed.", contact: `Message us on TikTok ${STORE_CONTACT.handle}`,
    },
    ur: {
      title: "بینک منتقلی سے ادائیگی", titleNone: "ابھی سبسکرائب کیسے کریں",
      steps: ["پہلے اپنے اکاؤنٹ سے ٹول آزمائیں۔", "خریداری میں دکھائی گئی رقم نیچے کے اکاؤنٹ میں منتقل کریں۔", "منتقلی کی تفصیل میں اپنے داشیو اکاؤنٹ کی ای میل لکھیں۔", "رقم کی تصدیق کے بعد آپ کے اکاؤنٹ کے لیے ایکسپورٹ کھل جاتا ہے۔"],
      holder: "اکاؤنٹ ہولڈر", bank: "بینک", iban: "آئی بین نمبر", copy: "آئی بین کاپی کریں", copied: "کاپی ہو گیا",
      failed: "ادائیگی کا طریقہ ابھی لوڈ نہیں ہو سکا۔ تھوڑی دیر بعد صفحہ دوبارہ کھولیں۔",
      none: "اسٹور تیار ہو رہا ہے اور آن لائن ادائیگی ابھی منسلک نہیں۔ سبسکرائب کرنے کے لیے TikTok پر یا اپنے اکاؤنٹ میں سپورٹ سے پیغام بھیجیں، ہم ادائیگی کا طریقہ بھیج دیں گے۔ کوئی خودکار کٹوتی نہیں، اور ادائیگی کی تصدیق سے پہلے ایکسپورٹ نہیں کھلتا۔", contact: `TikTok پر پیغام بھیجیں ${STORE_CONTACT.handle}`,
    },
  });
  const mode = trpc.storeCommerce.paymentMode.useQuery(undefined, { staleTime: 300_000 });
  const [copied, setCopied] = useState(false);
  // a failed read is said, never shown as «no account»
  if (mode.isError) return <p role="alert" className="text-sm text-destructive" data-payment="failed">{t.failed}</p>;
  if (mode.data?.mode !== "bank_transfer") return null;
  const bank = mode.data.bank ?? null;
  // the IBAN in groups of four, as a bank prints it, read left to right inside Arabic text
  const grouped = bank ? bank.iban.replace(/(.{4})(?=.)/g, "$1 ") : "";
  return (
    <div className="flex flex-col gap-2" data-payment="bank_transfer" data-bank={bank ? "published" : "missing"}>
      <h3 className={compact ? "text-sm font-semibold" : "text-base font-semibold"}>{bank ? t.title : t.titleNone}</h3>
      {bank ? (
        <>
          <ol className="list-decimal ps-5 text-sm leading-6">{t.steps.map(step => <li key={step}>{step}</li>)}</ol>
          <dl className="grid gap-1 text-sm" data-bank-account>
            <div className="flex flex-wrap items-baseline justify-between gap-2"><dt className="text-muted-foreground">{t.holder}</dt><dd className="font-semibold">{bank.holder}</dd></div>
            {bank.bankName ? <div className="flex flex-wrap items-baseline justify-between gap-2"><dt className="text-muted-foreground">{t.bank}</dt><dd>{bank.bankName}</dd></div> : null}
            <div className="flex flex-wrap items-baseline justify-between gap-2"><dt className="text-muted-foreground">{t.iban}</dt><dd><bdi dir="ltr" className="break-all font-mono font-semibold" data-iban>{grouped}</bdi></dd></div>
          </dl>
          <Button type="button" variant="secondary" data-cta="copy-iban" onClick={() => { void navigator.clipboard?.writeText(bank.iban).then(() => setCopied(true), () => undefined); }}>{copied ? t.copied : t.copy}</Button>
        </>
      ) : <><p className="text-sm leading-6">{t.none}</p><a className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 text-sm font-semibold" href={STORE_CONTACT.url} target="_blank" rel="noopener noreferrer" data-cta="contact-tiktok"><bdi>{t.contact}</bdi></a></>}
    </div>
  );
}
