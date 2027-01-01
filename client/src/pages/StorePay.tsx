import { PAGE_PRODUCTS, toolWorkPath } from "@shared/storeCatalog";
import { StoreWay } from "@/components/store/StoreWay";
import { Card, DirectionProvider } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { StoreInvoices } from "@/components/store/StoreInvoices";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { withPostCode } from "@/lib/postCode";
import { trpc } from "@/lib/trpc";
import React, { useEffect, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import { storeMoney } from "@/components/store/money";
import { PageTitle } from "@/components/pageFrame";
import "./Products.store.css";

// a link with no payment id in it (a typed or cut address) asks the server nothing and says the payment was not found
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Owner's P0 order 2026-12-22: the card payment page. It shows the SERVER's frozen quote (store_payment_intents) and opens Moyasar's own form for exactly that
// total; the card goes from the browser to Moyasar and never touches this server. After paying, Moyasar sends the buyer back here: the page then reads the
// intent's own state from the server (the tools open from Moyasar's verified webhook, never from this page or the query string) and refreshes every 4 seconds
// until it is paid, for up to two minutes. This page is opened as a full page load, so its own security policy (which allows Moyasar's script) applies.
const SCRIPT = "https://cdn.moyasar.com/mpf/1.15.0/moyasar.js";
const STYLE = "https://cdn.moyasar.com/mpf/1.15.0/moyasar.css";
type MoyasarGlobal = { init: (settings: Record<string, unknown>) => void };

function loadMoyasar(): Promise<MoyasarGlobal> {
  const existing = (window as unknown as { Moyasar?: MoyasarGlobal }).Moyasar;
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${STYLE}"]`)) { const link = document.createElement("link"); link.rel = "stylesheet"; link.href = STYLE; document.head.appendChild(link); }
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => { const m = (window as unknown as { Moyasar?: MoyasarGlobal }).Moyasar; if (m) resolve(m); else reject(new Error("moyasar_missing")); };
    script.onerror = () => reject(new Error("moyasar_load_failed"));
    document.head.appendChild(script);
  });
}

export default function StorePay() {
  const { intent: id } = useParams<{ intent: string }>();
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { notFound: "لم نجد هذه الدفعة. افتح الرابط الذي وصلك كما هو، أو ابدأ الشراء من صفحة المنتج.", title: "الدفع", total: "الإجمالي شامل الضريبة", net: "السعر قبل الضريبة", vat: "ضريبة القيمة المضافة 15%", test: "بيئة اختبار: استعمل بطاقات Moyasar الاختبارية، ولا يُخصم أي مبلغ.", paid: "تم الدفع، وفُتح المنتج في حسابك.", open: "افتح الأداة وابدأ ملفك الأول", waiting: "استلمنا عودتك من صفحة الدفع، ونتحقق من الدفع لدى Moyasar…", slow: "لم يصلنا تأكيد الدفع بعد. إن خُصم المبلغ فسيُفتح المنتج تلقائياً حين يصل التأكيد، ويمكنك تحديث الصفحة لاحقاً.", expired: "انتهت مهلة هذا الطلب (30 دقيقة). ارجع إلى المتجر وابدأ الدفع من جديد.", failed: "لم يكتمل الدفع. يمكنك المحاولة مرة أخرى.", review: "وصلنا دفعك ويراجعه الفريق قبل فتح المنتج، وسنتواصل معك.", refunded: "أُعيد مبلغ هذا الطلب.", unavailable: "الدفع بالبطاقة غير متاح الآن. ارجع إلى المتجر لطرق الدفع الأخرى.", loadFailed: "تعذّر تحميل نموذج الدفع. حدّث الصفحة.", store: "العودة إلى المتجر", again: "ارجع إلى ما كتبته وجرّب مرة أخرى" },
    en: { notFound: "We could not find this payment. Open the link you received as it is, or start the purchase from the product page.", title: "Payment", total: "Total including VAT", net: "Price before VAT", vat: "VAT 15%", test: "Test environment: use Moyasar's test cards; nothing is charged.", paid: "Paid. The product is open in your account.", open: "Open the tool and start your first file", waiting: "You are back from the payment page; we are checking the payment with Moyasar…", slow: "The payment confirmation has not reached us yet. If you were charged, the product opens by itself when it arrives; you can refresh this page later.", expired: "This order expired (30 minutes). Go back to the store and start the payment again.", failed: "The payment did not complete. You can try again.", review: "Your payment arrived and the team reviews it before opening the product; we will contact you.", refunded: "This order was refunded.", unavailable: "Card payment is not available now. Go back to the store for the other ways to pay.", loadFailed: "The payment form could not load. Refresh the page.", store: "Back to the store", again: "Back to what you wrote, and try again" },
    ur: { notFound: "یہ ادائیگی نہیں ملی۔ آپ کو ملا لنک ویسا ہی کھولیں، یا پروڈکٹ کے صفحے سے خریداری شروع کریں۔", title: "ادائیگی", total: "VAT سمیت کل", net: "ٹیکس سے پہلے قیمت", vat: "ٹیکس 15%", test: "ٹیسٹ ماحول: Moyasar کے ٹیسٹ کارڈ استعمال کریں؛ کچھ نہیں کٹے گا۔", paid: "ادائیگی ہو گئی، پروڈکٹ آپ کے اکاؤنٹ میں کھل گئی۔", open: "ٹول کھولیں اور پہلی فائل شروع کریں", waiting: "ہم Moyasar سے ادائیگی کی تصدیق کر رہے ہیں…", slow: "ادائیگی کی تصدیق ابھی نہیں پہنچی۔ اگر رقم کٹی ہے تو تصدیق آتے ہی پروڈکٹ خود کھل جائے گی۔", expired: "اس آرڈر کی مدت ختم ہو گئی (30 منٹ)۔ اسٹور پر واپس جا کر دوبارہ شروع کریں۔", failed: "ادائیگی مکمل نہیں ہوئی۔ دوبارہ کوشش کریں۔", review: "آپ کی ادائیگی پہنچ گئی ہے اور ٹیم اسے دیکھ رہی ہے۔", refunded: "اس آرڈر کی رقم واپس کر دی گئی۔", unavailable: "کارڈ سے ادائیگی ابھی دستیاب نہیں۔", loadFailed: "ادائیگی فارم لوڈ نہیں ہوا۔ صفحہ ریفریش کریں۔", store: "اسٹور پر واپس", again: "اپنی تحریر پر واپس جائیں اور دوبارہ کوشش کریں" },
  });
  const returned = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("id");
  const [polls, setPolls] = useState(0);
  const validId = UUID.test(id ?? "");
  const intent = trpc.storeCommerce.moyasarIntent.useQuery({ id: id ?? "" }, { enabled: validId, retry: false,
    refetchInterval: query => (returned && query.state.data?.status === "pending" && polls < 30 ? 4000 : false) });
  useEffect(() => { if (intent.dataUpdatedAt) setPolls(n => n + 1); }, [intent.dataUpdatedAt]);
  const formRef = useRef<HTMLDivElement>(null);
  const [loadError, setLoadError] = useState(false);
  const data = intent.data;
  const showForm = !!data?.form && !returned;
  useEffect(() => {
    const form = data?.form;
    if (!showForm || !form || !formRef.current) return;
    let cancelled = false;
    loadMoyasar().then(m => { if (!cancelled) m.init({ element: ".dashio-moyasar-form", language: language === "en" ? "en" : "ar", ...withPostCode(form) }); }).catch(() => setLoadError(true));
    return () => { cancelled = true; };
  }, [showForm, data?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const status = data?.status;
  // owner, 2026-12-23: after payment the buyer lands on the tool itself, ready for the first file (the button stays for a browser that blocks the move)
  const workPath = data?.tools?.map(toolWorkPath).find((path): path is string => Boolean(path)) ?? null;
  const ownPage = data?.tools?.some(tool => tool in PAGE_PRODUCTS) ? workPath : null;
  useEffect(() => { if (status === "paid" && workPath) { const timer = window.setTimeout(() => window.location.assign(workPath), 1500); return () => window.clearTimeout(timer); } }, [status, workPath]);
  const message = status === "paid" ? t.paid : status === "expired" ? t.expired : status === "needs_review" ? t.review : status === "refunded" ? t.refunded
    : status === "failed" && returned ? t.failed : returned && status === "pending" ? (polls >= 30 ? t.slow : t.waiting) : !data?.form && data ? t.unavailable : null;
  return (
    <DirectionProvider direction="a">
      <div className="sl-trybar" data-way-strip><StoreWay back={"/products"} /></div>
      <main className="store-c flex min-h-screen justify-center bg-background px-4 py-10 text-foreground">
        <Card as="section" className="flex w-full max-w-md flex-col gap-4 p-5" aria-label={t.title} data-pay={id}>
          <PageTitle title={`${t.title}${data ? `: ${data.name[language === "en" ? "en" : "ar"]}` : ""}`} />
          {!validId ? <p role="alert" className="text-sm text-destructive" data-not-found>{t.notFound}</p> : null}
          {intent.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(intent.error, language)}</p> : null}
          {data ? (
            <dl className="flex flex-col gap-1 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t.net}</dt><dd>{storeMoney(data.netHalalas, language)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t.vat}</dt><dd>{storeMoney(data.vatHalalas, language)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="font-semibold">{t.total}</dt><dd className="text-lg font-bold" data-total>{storeMoney(data.totalHalalas, language)}</dd></div>
            </dl>
          ) : null}
          {data && !data.live ? <p className="text-sm text-muted-foreground" data-test-mode>{t.test}</p> : null}
          {message ? <p role="status" className="text-sm font-semibold" data-pay-status={status}>{message}</p> : null}
          {status === "paid" && id ? <StoreInvoices intentId={id} /> : null}
          {status === "paid" && workPath ? <a href={workPath} className="inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground" data-cta="open-bought-tool">{t.open}</a> : null}
          {/* a payment that did not go through leads back to the page that kept what the buyer wrote (the instant CV), not only to the store */}
          {ownPage && (status === "failed" || status === "expired") ? <a href={ownPage} className="inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground" data-cta="pay-again">{t.again}</a> : null}
          {showForm ? <div ref={formRef} className="dashio-moyasar-form" /> : null}
          {loadError ? <p role="alert" className="text-sm text-destructive">{t.loadFailed}</p> : null}
          <Link href="/products" className="text-primary underline">{t.store}</Link>
        </Card>
      </main>
    </DirectionProvider>
  );
}
