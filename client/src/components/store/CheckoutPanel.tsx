import { Button, Card, Checkbox, Field, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import React, { useState } from "react";
import { storeMoney } from "./money";
import { ContactToBuy } from "./ContactToBuy";

// D126-STORE: buying one item. Every figure on this card is the SERVER's quote (server/storeCommerce.ts), and the checkout charges what the server computes
// again inside its own transaction: nothing typed here is a price. The consent box is unticked until the buyer ticks it (Saudi PDPL), and it only says they
// agree to hear about our other products. Off production the payment is the TEST one; in production (storeCommerce.paymentMode) the card says how to pay by
// «contact us» until card payment is live (owner's order V6, 2026-12-23: no bank transfer in the buying path), and the test button is not shown.
export function CheckoutPanel({ sku, onBought }: { sku: string; onBought: () => void }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "الشراء", list: "السعر", discount: "الخصم", net: "بعد الخصم", vat: "ضريبة القيمة المضافة 15%", total: "الإجمالي", code: "رمز عرض (اختياري)", apply: "طبّق الرمز", consent: "أرغب في تلقي عروض منتجاتكم الأخرى", buy: "ادفع (دفع تجريبي)", payCard: "ادفع بالبطاقة (مدى، Visa، Mastercard)", noRefund: "لا استرداد بعد أول استخدام", noRefundLink: "سياسة الاسترداد", policies: "الأسعار والدفع والاسترداد", opening: "نفتح صفحة الدفع…", buying: "نسجّل الشراء…", bought: (total: string) => `تم الشراء: ${total} شامل الضريبة. فُتح التصدير والتنزيل.`, codeNot: "الرمز لا يطابق عرضاً متاحاً لك الآن.", identity: "العروض تحتاج رقم جوال معتمداً (مرة لكل شخص)." },
    en: { title: "Buy", list: "Price", discount: "Discount", net: "After discount", vat: "VAT 15%", total: "Total", code: "Offer code (optional)", apply: "Apply code", consent: "I'd like to receive offers about your other products", buy: "Pay (test payment)", payCard: "Pay by card (mada, Visa, Mastercard)", noRefund: "No refund after the first use", noRefundLink: "Refund policy", policies: "Prices, payment and refunds", opening: "Opening the payment page…", buying: "Recording the purchase…", bought: (total: string) => `Bought: ${total} including VAT. Export and download are open.`, codeNot: "The code matches no offer open to you now.", identity: "Offers need an approved mobile number (once per person)." },
    ur: { title: "خریداری", list: "قیمت", discount: "رعایت", net: "رعایت کے بعد", vat: "ٹیکس 15%", total: "کل", code: "پیشکش کوڈ (اختیاری)", apply: "کوڈ لگائیں", consent: "میں آپ کی دوسری پروڈکٹس کی پیشکشیں لینا چاہتا ہوں", buy: "ادائیگی (ٹیسٹ)", payCard: "کارڈ سے ادائیگی (مدی، Visa، Mastercard)", noRefund: "پہلے استعمال کے بعد رقم واپس نہیں ہوتی", noRefundLink: "واپسی کی پالیسی", policies: "قیمتیں، ادائیگی اور واپسی", opening: "ادائیگی کا صفحہ کھل رہا ہے…", buying: "خریداری درج ہو رہی ہے…", bought: (total: string) => `خرید لیا: ${total} VAT سمیت۔ ایکسپورٹ اور ڈاؤن لوڈ کھل گئے۔`, codeNot: "کوڈ کسی دستیاب پیشکش سے نہیں ملتا۔", identity: "پیشکشوں کے لیے منظور شدہ موبائل نمبر درکار ہے (ہر شخص ایک بار)۔" },
  });
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const quote = trpc.storeCommerce.quote.useQuery({ sku, code: applied }, { retry: false });
  const checkout = trpc.storeCommerce.testCheckout.useMutation({ onSuccess: () => { void quote.refetch(); onBought(); }, onError: () => { void quote.refetch(); } });
  // a full page load, so the pay page's own security policy (which allows Moyasar's script) applies
  const moyasar = trpc.storeCommerce.moyasarStart.useMutation({ onSuccess: started => { window.location.assign(started.payUrl); }, onError: () => { void quote.refetch(); } });
  const mode = trpc.storeCommerce.paymentMode.useQuery(undefined, { staleTime: 300_000 });
  const contact = mode.data?.mode === "contact";
  const card = mode.data?.mode === "moyasar";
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
      {contact ? <ContactToBuy compact product={sku} /> : null}
      {contact ? null : <>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <Field label={t.code}>{props => <TextInput {...props} dir="ltr" value={code} maxLength={40} onChange={event => setCode(event.target.value)} />}</Field>
        <Button variant="secondary" type="button" disabled={!code.trim()} onClick={() => setApplied(code.trim())}>{t.apply}</Button>
      </div>
      {applied && q?.codeRejected ? <p className="text-sm" role="status">{t.codeNot}</p> : null}
      <Checkbox checked={consent} onCheckedChange={setConsent}>{t.consent}</Checkbox>
      {card
        ? <Button type="button" data-cta="moyasar-checkout" disabled={!q || moyasar.isPending} onClick={() => moyasar.mutate({ sku, code: applied, consent })}>{moyasar.isPending ? t.opening : t.payCard}</Button>
        : <Button type="button" data-cta="test-checkout" disabled={!q || checkout.isPending} onClick={() => checkout.mutate({ sku, code: applied, consent })}>{checkout.isPending ? t.buying : t.buy}</Button>}
      {moyasar.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(moyasar.error, language)}</p> : null}
      {/* the store's refund rule beside the card button (owner, 2026-12-23: 7 days only if unused, none after the first use); shown only when card payment is on */}
      {card ? <p className="text-sm" data-no-refund>{t.noRefund} · <a href="/policies" className="text-primary underline">{t.noRefundLink}</a></p> : null}
      <a href="/policies" className="text-sm text-primary underline" data-policies>{t.policies}</a>
      {checkout.data ? <p role="status" className="text-sm font-semibold" data-bought>{t.bought(storeMoney(checkout.data.charged.totalHalalas, language))}</p> : null}
      {checkout.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(checkout.error, language)}</p> : null}
      </>}
    </Card>
  );
}
