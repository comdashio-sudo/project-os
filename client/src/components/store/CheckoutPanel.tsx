import { Button, Card, Checkbox, Field, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import React, { useState } from "react";
import { storeMoney } from "./money";

// D126-STORE: buying one item. Every figure on this card is the SERVER's quote (server/storeCommerce.ts), and the checkout charges what the server computes
// again inside its own transaction: nothing typed here is a price. The consent box is unticked until the buyer ticks it (Saudi PDPL), and it only says they
// agree to hear about our other products. Off production the payment is the TEST one; in production (storeCommerce.paymentMode) the card says how to pay by
// bank transfer, which the owner records on /store-admin once the money arrives (decision D-37), and the test button is not shown.
export function CheckoutPanel({ sku, onBought }: { sku: string; onBought: () => void }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "الشراء", list: "السعر", discount: "الخصم", net: "بعد الخصم", vat: "ضريبة القيمة المضافة 15%", total: "الإجمالي", code: "رمز عرض (اختياري)", apply: "طبّق الرمز", consent: "أرغب في تلقي عروض منتجاتكم الأخرى", buy: "ادفع (دفع تجريبي)", bankTitle: "الدفع بالتحويل البنكي", bankLine: "الدفع الإلكتروني لم يُفعَّل بعد. الشراء الآن بتحويل بنكي: يرسل لك فريق داشيو بيانات التحويل والفاتورة على بريد حسابك، وتُفتح الأداة والتصدير لحسابك فور تأكيد وصول المبلغ. لا خصم تلقائي.", buying: "نسجّل الشراء…", bought: (total: string) => `تم الشراء: ${total} شامل الضريبة. فُتح التصدير والتنزيل.`, codeNot: "الرمز لا يطابق عرضاً متاحاً لك الآن.", identity: "العروض تحتاج رقم جوال معتمداً (مرة لكل شخص)." },
    en: { title: "Buy", list: "Price", discount: "Discount", net: "After discount", vat: "VAT 15%", total: "Total", code: "Offer code (optional)", apply: "Apply code", consent: "I'd like to receive offers about your other products", buy: "Pay (test payment)", bankTitle: "Pay by bank transfer", bankLine: "Online payment is not switched on yet. To buy now, pay by bank transfer: the DASHIO team sends the transfer details and the invoice to your account's e-mail, and the tool and its export open for your account as soon as the money is confirmed. Nothing is charged automatically.", buying: "Recording the purchase…", bought: (total: string) => `Bought: ${total} including VAT. Export and download are open.`, codeNot: "The code matches no offer open to you now.", identity: "Offers need an approved mobile number (once per person)." },
    ur: { title: "خریداری", list: "قیمت", discount: "رعایت", net: "رعایت کے بعد", vat: "ٹیکس 15%", total: "کل", code: "پیشکش کوڈ (اختیاری)", apply: "کوڈ لگائیں", consent: "میں آپ کی دوسری پروڈکٹس کی پیشکشیں لینا چاہتا ہوں", buy: "ادائیگی (ٹیسٹ)", bankTitle: "بینک منتقلی سے ادائیگی", bankLine: "آن لائن ادائیگی ابھی فعال نہیں۔ ابھی خریدنے کے لیے بینک منتقلی کریں: داشیو ٹیم منتقلی کی تفصیل اور انوائس آپ کے اکاؤنٹ کی ای میل پر بھیجتی ہے، اور رقم کی تصدیق ہوتے ہی ٹول اور ایکسپورٹ کھل جاتے ہیں۔ کوئی خودکار کٹوتی نہیں۔", buying: "خریداری درج ہو رہی ہے…", bought: (total: string) => `خرید لیا: ${total} VAT سمیت۔ ایکسپورٹ اور ڈاؤن لوڈ کھل گئے۔`, codeNot: "کوڈ کسی دستیاب پیشکش سے نہیں ملتا۔", identity: "پیشکشوں کے لیے منظور شدہ موبائل نمبر درکار ہے (ہر شخص ایک بار)۔" },
  });
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const quote = trpc.storeCommerce.quote.useQuery({ sku, code: applied }, { retry: false });
  const checkout = trpc.storeCommerce.testCheckout.useMutation({ onSuccess: () => { void quote.refetch(); onBought(); }, onError: () => { void quote.refetch(); } });
  const mode = trpc.storeCommerce.paymentMode.useQuery(undefined, { staleTime: 300_000 });
  const bank = mode.data?.mode === "bank_transfer";
  const q = quote.data;
  const row = (label: string, value: string, strong = false) => <div className="flex items-baseline justify-between gap-3"><dt className={strong ? "font-semibold" : "text-muted-foreground"}>{label}</dt><dd className={strong ? "text-lg font-bold" : ""}>{value}</dd></div>;
  return (
    <Card as="section" className="flex flex-col gap-3 p-4" aria-label={t.title} data-checkout={sku}>
      <h2 className="text-lg font-semibold">{t.title}</h2>
      {quote.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(quote.error, language)}</p> : null}
      {q ? (
        <dl className="flex flex-col gap-1 text-sm" data-quote>
          {row(t.list, storeMoney(q.listHalalas, language))}
          {q.discountHalalas > 0 ? <>{row(`${t.discount}${q.offer ? `: ${q.offer.title[language === "en" ? "en" : "ar"]}` : ""}`, `- ${storeMoney(q.discountHalalas, language)}`)}{row(t.net, storeMoney(q.netHalalas, language))}</> : null}
          {row(t.vat, storeMoney(q.vatHalalas, language))}
          {row(t.total, storeMoney(q.totalHalalas, language), true)}
        </dl>
      ) : null}
      {q?.needsIdentityForOffers ? <p className="text-sm text-muted-foreground">{t.identity}</p> : null}
      {bank ? <div className="flex flex-col gap-1" data-payment="bank_transfer"><h3 className="text-sm font-semibold">{t.bankTitle}</h3><p className="text-sm leading-6">{t.bankLine}</p></div> : null}
      {bank ? null : <>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <Field label={t.code}>{props => <TextInput {...props} dir="ltr" value={code} maxLength={40} onChange={event => setCode(event.target.value)} />}</Field>
        <Button variant="secondary" type="button" disabled={!code.trim()} onClick={() => setApplied(code.trim())}>{t.apply}</Button>
      </div>
      {applied && q?.codeRejected ? <p className="text-sm" role="status">{t.codeNot}</p> : null}
      <Checkbox checked={consent} onCheckedChange={setConsent}>{t.consent}</Checkbox>
      <Button type="button" data-cta="test-checkout" disabled={!q || checkout.isPending} onClick={() => checkout.mutate({ sku, code: applied, consent })}>{checkout.isPending ? t.buying : t.buy}</Button>
      {checkout.data ? <p role="status" className="text-sm font-semibold" data-bought>{t.bought(storeMoney(checkout.data.charged.totalHalalas, language))}</p> : null}
      {checkout.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(checkout.error, language)}</p> : null}
      </>}
    </Card>
  );
}
