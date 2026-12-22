import { LanguageToggle } from "@/components/LanguageToggle";
import { Badge, Button, Card, DirectionProvider, Logo, PageIntro, TableScroll } from "@/components/ds";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CHOSEN_PRODUCT_KEY, PRODUCTS, PRODUCT_PAGES, modulesOf, productCodeFromSlug, productPath, type CatalogLanguage, type CatalogProductCode } from "@shared/productCatalog";
import { toolFromSlug, toolSlug } from "@shared/storeCatalog";
import React, { useEffect } from "react";
import { ZeroDataEntryExample } from "./ZeroDataEntryExample";
import { ZeroDataEntryScope } from "@/components/store/ZeroDataEntryScope";
import { trpc } from "@/lib/trpc";
import { storeMoney, unitLabel } from "@/components/store/money";
import type { Language } from "@/lib/language";
import { Link, useLocation, useParams } from "wouter";

// V4.0 §02 (owner's directive 2026-12-20): one public page per product, from shared/productCatalog.ts. A package shows no amount of money (on quote); a tool shows the
// owner's approved store prices from the server (ToolPrice below). The sample is made up and labelled so on the page.
export default function ProductDetail() {
  const { code: slug } = useParams<{ code: string }>();
  const code = productCodeFromSlug(slug);
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const lang: CatalogLanguage = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, {
    ar: { all: "كل المنتجات", buyer: "لمن", problem: "المشكلة", solution: "الحل", how: "كيف يعمل", inside: "ما بداخله", sample: "مثال على النتيجة", sampleLabel: "مثال توضيحي ببيانات مختلقة، وليس من مشروع حقيقي.", video: "فيديو قصير", price: "السعر", pricePending: "سعر هذا المنتج بانتظار الاعتماد، ولا يُعرض قبل ذلك.", buying: "الاشتراك", buyingLine: "يعمل هذا المنتج وحده باشتراك مستقل، ويمكن جمعه مع منتج آخر في اشتراك واحد. تبدأ الشركة بتجربة، ويفعّل فريق داشيو الاشتراك بعد الاتفاق.", start: "ابدأ تجربة هذا المنتج", service: "اطلب خدمة مخصصة", serviceLine: "طلب التهيئة أو الخدمة المخصصة يُرسل من «الدعم» داخل حسابك بعد تسجيل الدخول.", upgrade: "أضف منتجاً آخر", upgradeLine: "الترقية تجمع منتجاً آخر مع هذا في اشتراك واحد.", standalone: "يعمل وحده", missing: "هذا المنتج غير موجود.", preparing: "قيد التجهيز", trialTitle: "التجربة", trialLine: "تجربة واحدة لكل شخص لهذه الأداة: 30 دقيقة متصلة من أول نتيجة ناجحة لبياناتك، بوقت الخادم. معاينة فقط؛ التصدير والتنزيل والمشاركة مقفلة حتى دفع يؤكده الخادم. لا بطاقة ولا خصم تلقائي، ولا تبدأ مدة جديدة بتغيير البريد أو الجهاز.", tryTool: "جرّب 30 دقيقة", vat: "قبل ضريبة القيمة المضافة 15%، والضريبة", priceError: "تعذّر تحميل السعر الآن. تجده في صفحة المتجر.", home: "الصفحة الرئيسية", signIn: "تسجيل الدخول" },
    en: { all: "All products", buyer: "For", problem: "The problem", solution: "The solution", how: "How it works", inside: "What is inside", sample: "Sample result", sampleLabel: "Illustrative example with made-up data, not from a real project.", video: "Short video", price: "Price", pricePending: "The price of this product is awaiting approval and is not shown before then.", buying: "Subscription", buyingLine: "This product works on its own with its own subscription, and it can be combined with another product in one subscription. A company starts with a trial, and the DASHIO team activates the subscription once agreed.", start: "Start a trial of this product", service: "Request a custom service", serviceLine: "A setup or custom service request is sent from Support inside your account after you sign in.", upgrade: "Add another product", upgradeLine: "Upgrading combines another product with this one in one subscription.", standalone: "Works on its own", missing: "This product does not exist.", preparing: "Being prepared", trialTitle: "Trial", trialLine: "One trial per person for this tool: 30 continuous minutes from the first successful result on your own data, by the server's clock. Preview only; export, download and sharing stay locked until a payment the server confirms. No card and no automatic charge, and changing e-mail or device starts no new period.", tryTool: "Try for 30 minutes", vat: "before the 15% VAT; VAT", priceError: "The price could not be loaded just now. The store page shows it.", home: "Home", signIn: "Sign in" },
    ur: { all: "تمام مصنوعات", buyer: "کس کے لیے", problem: "مسئلہ", solution: "حل", how: "یہ کیسے کام کرتا ہے", inside: "اس کے اندر کیا ہے", sample: "نتیجے کی مثال", sampleLabel: "فرضی ڈیٹا کے ساتھ وضاحتی مثال، کسی حقیقی پروجیکٹ سے نہیں۔", video: "مختصر ویڈیو", price: "قیمت", pricePending: "اس پروڈکٹ کی قیمت منظوری کی منتظر ہے اور اس سے پہلے نہیں دکھائی جاتی۔", buying: "سبسکرپشن", buyingLine: "یہ پروڈکٹ اپنی الگ سبسکرپشن کے ساتھ اکیلے کام کرتی ہے، اور اسے کسی اور پروڈکٹ کے ساتھ ایک سبسکرپشن میں جمع کیا جا سکتا ہے۔ کمپنی ٹرائل سے شروع کرتی ہے، اور معاہدے کے بعد داشیو ٹیم سبسکرپشن فعال کرتی ہے۔", start: "اس پروڈکٹ کا ٹرائل شروع کریں", service: "حسب ضرورت سروس کی درخواست", serviceLine: "سیٹ اپ یا حسب ضرورت سروس کی درخواست سائن ان کے بعد آپ کے اکاؤنٹ میں سپورٹ سے بھیجی جاتی ہے۔", upgrade: "ایک اور پروڈکٹ شامل کریں", upgradeLine: "اپ گریڈ اس پروڈکٹ کے ساتھ ایک اور پروڈکٹ کو ایک سبسکرپشن میں جمع کرتا ہے۔", standalone: "الگ کام کرتا ہے", missing: "یہ پروڈکٹ موجود نہیں۔", preparing: "تیاری میں", trialTitle: "ٹرائل", trialLine: "اس ٹول کا ہر شخص کے لیے ایک ٹرائل: آپ کے اپنے ڈیٹا کے پہلے کامیاب نتیجے سے مسلسل 30 منٹ، سرور کے وقت سے۔ صرف جھلک؛ ایکسپورٹ، ڈاؤن لوڈ اور شیئرنگ سرور کی تصدیق شدہ ادائیگی تک بند۔ کوئی کارڈ یا خودکار کٹوتی نہیں، اور ای میل یا ڈیوائس بدلنے سے نئی مدت شروع نہیں ہوتی۔", tryTool: "30 منٹ آزمائیں", vat: "15% VAT سے پہلے؛ ٹیکس", priceError: "قیمت ابھی لوڈ نہیں ہو سکی۔ یہ اسٹور کے صفحے پر موجود ہے۔", home: "ہوم", signIn: "سائن ان" },
  });
  const product = code ? PRODUCTS.find(item => item.code === code) : undefined;
  const page = code ? PRODUCT_PAGES[code] : undefined;
  const tool = code ? null : toolFromSlug(slug);

  useEffect(() => {
    const title = product?.name[lang] ?? tool?.name[lang];
    const description = product?.problem[lang] ?? tool?.benefit[lang];
    if (!title || !description) return;
    const previous = document.title;
    document.title = `${title} · DASHIO`;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const created = !meta;
    if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
    const previousDescription = meta.content;
    meta.content = description;
    return () => { document.title = previous; if (created) meta?.remove(); else if (meta) meta.content = previousDescription; };
  }, [product, tool, lang]);

  const choose = (chosen: CatalogProductCode) => {
    try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, chosen); } catch { /* no storage: the choice is only a convenience */ }
    if (isAuthenticated) navigate("/"); else startLogin();
  };
  const toAccount = () => { if (isAuthenticated) navigate("/"); else startLogin(); };

  return (
    <DirectionProvider direction="a">
      <main className="min-h-screen bg-background text-foreground">
        <header className="border-b border-border bg-card"><div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 md:px-8"><Link href="/" aria-label={t.home}><Logo size={28} /></Link><div className="flex items-center gap-2"><LanguageToggle />{isAuthenticated ? null : <Button variant="secondary" size="sm" onClick={() => startLogin()}>{t.signIn}</Button>}</div></div></header>
        <div className="mx-auto flex max-w-4xl flex-col gap-5 px-4 py-6 md:px-8 md:py-8">
          <Link href="/products" className="text-sm text-primary underline">{t.all}</Link>
          {tool ? (
            <>
              <PageIntro title={tool.name[lang]} summary={tool.benefit[lang]} details={<Badge tone={tool.status === "ready" ? "success" : "neutral"}>{tool.status === "ready" ? t.standalone : t.preparing}</Badge>} />
              <Card as="section" className="p-5" aria-label={t.trialTitle}><h2 className="text-base font-semibold">{t.trialTitle}</h2><p className="mt-2 text-sm leading-6">{t.trialLine}</p></Card>
              {tool.id === "ZERO_DATA_ENTRY" ? <><ZeroDataEntryExample /><ZeroDataEntryScope /></> : null}
              <ToolPrice tool={tool.id} language={language} title={t.price} pending={t.pricePending} failed={t.priceError} vat={t.vat} lang={lang === "en" ? "en" : "ar"} />
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button data-cta="try-tool" onClick={() => { try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, tool.id); } catch { /* convenience only */ } if (isAuthenticated) navigate(`/try/${toolSlug(tool.id)}`); else startLogin(`/try/${toolSlug(tool.id)}`); }}>{t.tryTool}</Button>
                <Button variant="secondary" data-cta="custom-service" onClick={toAccount}>{t.service}</Button>
              </div>
              <p className="text-xs text-muted-foreground">{t.serviceLine}</p>
            </>
          ) : !product || !page ? <p role="alert" className="text-sm">{t.missing}</p> : (
            <>
              <PageIntro title={product.name[lang]} summary={`${t.buyer}: ${product.buyer[lang]}`} details={<Badge tone="success">{t.standalone}</Badge>} />
              <div className="grid gap-4 md:grid-cols-2">
                <Card as="section" className="p-5" aria-label={t.problem}><h2 className="text-base font-semibold">{t.problem}</h2><p className="mt-2 text-sm leading-6">{product.problem[lang]}</p></Card>
                <Card as="section" className="p-5" aria-label={t.solution}><h2 className="text-base font-semibold">{t.solution}</h2><p className="mt-2 text-sm leading-6">{page.solution[lang]}</p></Card>
              </div>
              <Card as="section" className="p-5" aria-label={t.how}><h2 className="text-base font-semibold">{t.how}</h2><ol className="mt-2 list-decimal space-y-1 ps-5 text-sm leading-6">{page.steps[lang].map(step => <li key={step}>{step}</li>)}</ol></Card>
              <Card as="section" className="p-5" aria-label={t.inside}><h2 className="text-base font-semibold">{t.inside}</h2><ul className="mt-2 flex flex-wrap gap-2">{modulesOf(product.code).map(module => <li key={module.id}><Badge tone="neutral">{module.name[lang]}</Badge></li>)}</ul></Card>
              <Card as="section" className="p-5" aria-label={t.sample} data-sample="illustrative">
                <h2 className="text-base font-semibold">{t.sample}: {page.sample.title[lang]}</h2>
                <p role="note" className="mt-2 rounded-lg bg-warning-soft p-2 text-xs font-semibold text-warning-soft-foreground">{t.sampleLabel}</p>
                <TableScroll label={page.sample.title[lang]} className="mt-3"><table className="w-full text-sm"><thead><tr>{page.sample.columns[lang].map(column => <th key={column} className="border-b border-border p-2 text-start">{column}</th>)}</tr></thead><tbody>{page.sample.rows.map(row => <tr key={row.join("|")}>{row.map((cell, index) => <td key={index} className="border-b border-border p-2" dir="ltr">{cell}</td>)}</tr>)}</tbody></table></TableScroll>
              </Card>
              {page.videoUrl ? <Card as="section" className="p-5" aria-label={t.video}><h2 className="text-base font-semibold">{t.video}</h2><video className="mt-2 w-full rounded-lg" src={page.videoUrl} controls preload="none" /></Card> : null}
              <Card as="section" className="p-5" aria-label={t.price} data-price="pending"><h2 className="text-base font-semibold">{t.price}</h2><p className="mt-2 text-sm">{t.pricePending}</p><h3 className="mt-4 text-sm font-semibold">{t.buying}</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">{t.buyingLine}</p></Card>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button data-cta="product-trial" onClick={() => choose(product.code)}>{t.start}</Button>
                <Button variant="secondary" data-cta="custom-service" onClick={toAccount}>{t.service}</Button>
              </div>
              <p className="text-xs text-muted-foreground">{t.serviceLine}</p>
              <Card as="section" className="p-5" aria-label={t.upgrade}><h2 className="text-base font-semibold">{t.upgrade}</h2><p className="mt-1 text-sm text-muted-foreground">{t.upgradeLine}</p><ul className="mt-3 flex flex-wrap gap-3">{PRODUCTS.filter(other => other.code !== product.code).map(other => <li key={other.code}><Link href={productPath(other.code)} className="text-sm text-primary underline" data-cta="upgrade">{other.name[lang]}</Link></li>)}</ul></Card>
            </>
          )}
        </div>
      </main>
    </DirectionProvider>
  );
}

// Live check 2026-12-22: the store showed the owner's approved prices (store_prices, «اعتمد الأسعار» 21-12) while this page still said «awaiting approval».
// A tool's page now reads the same server prices as the store (storeCommerce.storefront) and shows every price that covers this tool; with none, it keeps
// the pending line. A checkout still never takes a number from a page: the server computes it again.
function ToolPrice({ tool, language, title, pending, failed, vat, lang }: { tool: string; language: Language; title: string; pending: string; failed: string; vat: string; lang: "ar" | "en" }) {
  const query = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  const items = (query.data?.items ?? []).filter(item => item.amountHalalas !== null && item.tools.includes(tool));
  // a failed read is never shown as «awaiting approval»: the visitor is told it could not be loaded and where the price is
  if (query.isError) return <Card as="section" className="p-5" aria-label={title} data-price="error"><h2 className="text-base font-semibold">{title}</h2><p role="status" className="mt-2 text-sm">{failed}</p></Card>;
  if (!items.length) return <Card as="section" className="p-5" aria-label={title} data-price="pending"><h2 className="text-base font-semibold">{title}</h2><p className="mt-2 text-sm">{pending}</p></Card>;
  return (
    <Card as="section" className="p-5" aria-label={title} data-price="live">
      <h2 className="text-base font-semibold">{title}</h2>
      <ul className="mt-2 flex flex-col gap-2">
        {items.map(item => {
          const net = item.offer ? (item.offer.netHalalas as number) : (item.amountHalalas as number);
          const tax = item.offer ? item.offer.netVatHalalas : (item.vatHalalas as number);
          return <li key={item.sku} data-price={item.sku} className="flex flex-wrap items-baseline justify-between gap-2"><span className="text-sm">{item.name[lang]}</span><span><b className="text-lg">{storeMoney(net, language)}</b> <span className="text-sm text-muted-foreground">{unitLabel(item.unit, language)} · {vat} {storeMoney(tax, language)}</span></span></li>;
        })}
      </ul>
    </Card>
  );
}
