import { Button, Card, DirectionProvider } from "@/components/ds";
import { StoreWay } from "@/components/store/StoreWay";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import React from "react";
import { Link, useParams } from "wouter";
import { storeMoney } from "@/components/store/money";
import { PageTitle } from "@/components/pageFrame";
import "./Products.store.css";

// a link with no order id in it (a typed or cut address) asks the server nothing and says the order was not found
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A done-for-you service the owner agreed with this buyer in writing (server/storeServiceOrders.ts), in the buyer's own account: what was agreed, the amount
// the server fixed, and how to pay it. Card: through Moyasar's form on /pay/<intent>. Bank transfer: only until Moyasar is live (owner, 2026-12-25 «نعم،
// للخدمات فقط»، «وعند تفعيل ميسر الغيه من كل مكان»), and the account shows here only, on this buyer's unpaid order, exactly as the owner saved it.
export default function ServiceOrderPay() {
  const { id } = useParams<{ id: string }>();
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { notFound: "لم نجد هذا الطلب. افتح الرابط الذي وصلك كما هو، أو اطلبه من المتجر.", title: "طلب خدمة", scope: "نطاق العمل المتفق عليه", deliver: "موعد التسليم", speed: "السرعة", normal: "عادي", urgent: "مستعجل", net: "السعر قبل الضريبة", vat: "ضريبة القيمة المضافة 15%", total: "الإجمالي شامل الضريبة",
      card: "ادفع بالبطاقة", transfer: "أو ادفع بتحويل بنكي", holder: "اسم صاحب الحساب", bank: "البنك", iban: "الآيبان", reference: "اكتب في ملاحظة التحويل", transferLine: "حوّل المبلغ الإجمالي كما هو. نؤكد وصوله خلال يوم عمل واحد، ويبدأ العمل بعد تأكيد الدفع واستلام ملفاتك.",
      paid: "دُفع هذا الطلب. نبدأ العمل بعد استلام ملفاتك.", refunded: "رُدّ مبلغ هذا الطلب.", cancelled: "أوقف هذا الطلب.", noWay: "طريقة الدفع غير متاحة الآن. سنتواصل معك.", store: "العودة إلى المتجر" },
    en: { notFound: "We could not find this order. Open the link you received as it is, or ask the store for it.", title: "Service order", scope: "Agreed scope of work", deliver: "Delivery date", speed: "Speed", normal: "Normal", urgent: "Urgent", net: "Price before VAT", vat: "VAT 15%", total: "Total including VAT",
      card: "Pay by card", transfer: "Or pay by bank transfer", holder: "Account holder", bank: "Bank", iban: "IBAN", reference: "Write in the transfer's note", transferLine: "Transfer the total exactly. We confirm it arrived within one business day, and work starts once the payment is confirmed and we have your files.",
      paid: "This order is paid. We start once we have your files.", refunded: "This order was refunded.", cancelled: "This order was stopped.", noWay: "No way to pay is open right now. We will contact you.", store: "Back to the store" },
    ur: { notFound: "یہ آرڈر نہیں ملا۔ آپ کو ملا لنک ویسا ہی کھولیں، یا اسٹور سے مانگیں۔", title: "خدمت کا آرڈر", scope: "طے شدہ کام کا دائرہ", deliver: "ترسیل کی تاریخ", speed: "رفتار", normal: "عام", urgent: "فوری", net: "ٹیکس سے پہلے قیمت", vat: "ٹیکس 15%", total: "ٹیکس سمیت کل",
      card: "کارڈ سے ادائیگی", transfer: "یا بینک ٹرانسفر سے ادائیگی", holder: "اکاؤنٹ ہولڈر", bank: "بینک", iban: "IBAN", reference: "ٹرانسفر کے نوٹ میں لکھیں", transferLine: "کل رقم بالکل یہی منتقل کریں۔ ہم ایک کاروباری دن میں وصولی کی تصدیق کرتے ہیں، اور ادائیگی کی تصدیق اور آپ کی فائلیں ملنے کے بعد کام شروع ہوتا ہے۔",
      paid: "یہ آرڈر ادا ہو گیا۔ آپ کی فائلیں ملنے کے بعد کام شروع ہوگا۔", refunded: "اس آرڈر کی رقم واپس کر دی گئی۔", cancelled: "یہ آرڈر روک دیا گیا۔", noWay: "ابھی ادائیگی کا کوئی طریقہ کھلا نہیں۔ ہم آپ سے رابطہ کریں گے۔", store: "اسٹور پر واپس" },
  });
  const validId = UUID.test(id ?? "");
  const order = trpc.storeCommerce.serviceOrder.useQuery({ id: id ?? "" }, { enabled: validId, retry: false });
  const pay = trpc.storeCommerce.serviceOrderPay.useMutation({ onSuccess: result => window.location.assign(result.payUrl) });
  const data = order.data;
  const waiting = data?.status === "awaiting_payment";
  const status = data?.status === "paid" ? t.paid : data?.status === "refunded" ? t.refunded : data?.status === "cancelled" ? t.cancelled : waiting && !data?.payable && !data?.transfer ? t.noWay : null;
  const row = (label: string, value: React.ReactNode, mark?: string) => (
    <div className="flex justify-between gap-3" data-row={mark}><dt className="text-muted-foreground">{label}</dt><dd dir={mark === "iban" || mark === "reference" ? "ltr" : undefined}>{value}</dd></div>
  );
  return (
    <DirectionProvider direction="a">
      <div className="sl-trybar" data-way-strip><StoreWay back={"/products"} /></div>
      <main className="store-c flex min-h-screen justify-center bg-background px-4 py-10 text-foreground">
        <Card as="section" className="flex w-full max-w-md flex-col gap-4 p-5" aria-label={t.title} data-service-order={id}>
          <PageTitle title={`${t.title}${data ? `: ${data.name[language === "en" ? "en" : "ar"]}` : ""}`} />
          {!validId ? <p role="alert" className="text-sm text-destructive" data-not-found>{t.notFound}</p> : null}
          {order.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(order.error, language)}</p> : null}
          {data ? (
            <>
              <div className="flex flex-col gap-1 text-sm"><p className="text-muted-foreground">{t.scope}</p><p className="whitespace-pre-line" data-scope>{data.scope}</p></div>
              <dl className="flex flex-col gap-1 text-sm">
                {row(t.speed, data.speed === "urgent" ? t.urgent : t.normal)}
                {row(t.deliver, data.deliverBy, "deliver")}
                {row(t.net, storeMoney(data.netHalalas, language))}
                {row(t.vat, storeMoney(data.vatHalalas, language))}
                <div className="flex justify-between gap-3"><dt className="font-semibold">{t.total}</dt><dd className="text-lg font-bold" data-total>{storeMoney(data.totalHalalas, language)}</dd></div>
              </dl>
            </>
          ) : null}
          {status ? <p role="status" className="text-sm font-semibold" data-order-status={data?.status}>{status}</p> : null}
          {waiting && data?.payable ? (
            <Button type="button" disabled={pay.isPending} onClick={() => pay.mutate({ id: id ?? "", consent: false })} data-cta="service-pay-card">{t.card}</Button>
          ) : null}
          {pay.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(pay.error, language)}</p> : null}
          {waiting && data?.transfer ? (
            <section className="flex flex-col gap-2 rounded-xl border p-3 text-sm" data-transfer aria-label={t.transfer}>
              <h2 className="font-semibold">{t.transfer}</h2>
              <dl className="flex flex-col gap-1">
                {row(t.holder, data.transfer.holder, "holder")}
                {row(t.bank, data.transfer.bank, "bank")}
                {row(t.iban, data.transfer.iban, "iban")}
                {row(t.reference, data.transfer.reference, "reference")}
              </dl>
              <p className="text-muted-foreground">{t.transferLine}</p>
            </section>
          ) : null}
          <Link href="/products" className="text-primary underline">{t.store}</Link>
        </Card>
      </main>
    </DirectionProvider>
  );
}
