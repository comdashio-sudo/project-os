import { LanguageToggle } from "@/components/LanguageToggle";
import { Button, Card, DirectionProvider, TableScroll } from "@/components/ds";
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
import "./Products.store.css";
import "@/components/store/liveShift.css";
import { LiveStage, StoreTitle } from "@/components/store/LiveStage";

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

  const tryThisTool = () => { if (!tool) return; try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, tool.id); } catch { /* convenience only */ } if (isAuthenticated) navigate(`/try/${toolSlug(tool.id)}`); else startLogin(`/try/${toolSlug(tool.id)}`); };
  const intro = (title: string, summary: string, state: React.ReactNode) => (
    <div>
      <Link href="/products" className="sl-crumb">{t.all}</Link>
      <div className="sl-kicker">{state}</div>
      <StoreTitle className="sl-h1">{title.includes(" — ") ? <><span className="sl-h1-main">{title.split(" — ")[0]}</span>{" "}<span className="sl-h1-sub">{title.split(" — ").slice(1).join(" — ")}</span></> : title}</StoreTitle>
      <p className="sl-lead">{summary}</p>
    </div>
  );

  // «الوردية الحية» (owner's choice, 2026-12-22, liveShift.css), the same night indigo as the store.
  return (
    <DirectionProvider direction="a">
      <main className="store-live min-h-screen">
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><LanguageToggle dark />{isAuthenticated ? null : <Button variant="secondary" onClick={() => startLogin()}>{t.signIn}</Button>}</div>
        </div></header>
        {tool ? (
          <>
            <section className="sl-hero"><div className="sl-wrap">
              <div>
                {intro(tool.name[lang], tool.benefit[lang], <><span className="sl-pulse" aria-hidden="true" />{tool.status === "ready" ? t.standalone : t.preparing}</>)}
                <div className="sl-ctas">
                  <button type="button" className="sl-btn sl-btn-main" data-cta="try-tool" onClick={tryThisTool}>{t.tryTool}</button>
                  <button type="button" className="sl-btn sl-btn-ghost" data-cta="custom-service" onClick={toAccount}>{t.service}</button>
                </div>
                <p className="sl-fine">{t.serviceLine}</p>
              </div>
              {tool.id === "ZERO_DATA_ENTRY" ? <LiveStage /> : <section className="sl-panel" aria-label={t.trialTitle}><h2 className="sl-h2" style={{ fontSize: 26 }}>{t.trialTitle}</h2><p className="sl-h2-line">{t.trialLine}</p></section>}
            </div></section>
            <div className="sl-wrap" style={{ display: "grid", gap: 16, paddingBottom: 48 }}>
              {tool.id === "ZERO_DATA_ENTRY" ? <><section className="sl-panel" aria-label={t.trialTitle}><h2 className="sl-h2" style={{ fontSize: 26 }}>{t.trialTitle}</h2><p className="sl-h2-line">{t.trialLine}</p></section><ZeroDataEntryExample /><ZeroDataEntryScope /></> : null}
              <ToolPrice tool={tool.id} language={language} title={t.price} pending={t.pricePending} failed={t.priceError} vat={t.vat} lang={lang === "en" ? "en" : "ar"} action={<button type="button" className="sl-btn sl-btn-main" onClick={tryThisTool}>{t.tryTool}</button>} />
            </div>
          </>
        ) : !product || !page ? <div className="sl-wrap sl-sec"><p role="alert" className="sl-h2-line">{t.missing}</p><Link href="/products" className="sl-btn sl-btn-main" style={{ marginTop: 20 }} data-cta="back-to-store">{t.all}</Link></div> : (
          <>
            <section className="sl-hero" style={{ paddingBottom: 32 }}><div className="sl-wrap" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
              {intro(product.name[lang], `${t.buyer}: ${product.buyer[lang]}`, <><span className="sl-pulse" aria-hidden="true" />{t.standalone}</>)}
            </div></section>
            <div className="sl-wrap" style={{ display: "grid", gap: 16, paddingBottom: 64 }}>
              <div className="sl-grid2">
                <section className="sl-panel" aria-label={t.problem}><h2 className="sl-h2" style={{ fontSize: 24 }}>{t.problem}</h2><p className="sl-h2-line">{product.problem[lang]}</p></section>
                <section className="sl-panel" aria-label={t.solution}><h2 className="sl-h2" style={{ fontSize: 24 }}>{t.solution}</h2><p className="sl-h2-line">{page.solution[lang]}</p></section>
              </div>
              <section className="sl-panel" aria-label={t.how}><h2 className="sl-h2" style={{ fontSize: 24 }}>{t.how}</h2><ol className="sl-steps">{page.steps[lang].map(step => <li key={step}><div><span>{step}</span></div></li>)}</ol></section>
              <section className="sl-panel" aria-label={t.inside}><h2 className="sl-h2" style={{ fontSize: 24 }}>{t.inside}</h2><ul className="sl-facts" style={{ marginTop: 16 }}>{modulesOf(product.code).map(module => <li key={module.id}>{module.name[lang]}</li>)}</ul></section>
              <Card as="section" className="sl-panel" aria-label={t.sample} data-sample="illustrative">
                <h2 className="sl-h2" style={{ fontSize: 24 }}>{t.sample}: {page.sample.title[lang]}</h2>
                <p role="note" className="mt-2 rounded-lg bg-warning-soft p-2 text-xs font-semibold text-warning-soft-foreground">{t.sampleLabel}</p>
                <TableScroll label={page.sample.title[lang]} className="mt-3"><table className="w-full text-sm"><thead><tr>{page.sample.columns[lang].map(column => <th key={column} className="border-b border-border p-2 text-start">{column}</th>)}</tr></thead><tbody>{page.sample.rows.map(row => <tr key={row.join("|")}>{row.map((cell, index) => <td key={index} className="border-b border-border p-2" dir="ltr">{cell}</td>)}</tr>)}</tbody></table></TableScroll>
              </Card>
              {page.videoUrl ? <section className="sl-panel" aria-label={t.video}><h2 className="sl-h2" style={{ fontSize: 24 }}>{t.video}</h2><video className="mt-2 w-full rounded-lg" src={page.videoUrl} controls preload="none" /></section> : null}
              <section className="sl-buy" aria-label={t.price} data-price="pending">
                <div><h2 className="sl-h2">{t.price}</h2><p style={{ marginTop: 10 }}>{t.pricePending}</p><h3 style={{ marginTop: 18, fontWeight: 700 }}>{t.buying}</h3><p style={{ marginTop: 4 }}>{t.buyingLine}</p></div>
                <div className="sl-ctas" style={{ marginTop: 0, flexDirection: "column" }}>
                  <button type="button" className="sl-btn sl-btn-main" data-cta="product-trial" onClick={() => choose(product.code)}>{t.start}</button>
                  <button type="button" className="sl-btn sl-btn-ghost" data-cta="custom-service" onClick={toAccount}>{t.service}</button>
                </div>
              </section>
              <p className="sl-fine">{t.serviceLine}</p>
              <section className="sl-panel" aria-label={t.upgrade}><h2 className="sl-h2" style={{ fontSize: 24 }}>{t.upgrade}</h2><p className="sl-h2-line">{t.upgradeLine}</p><ul className="sl-facts" style={{ marginTop: 16 }}>{PRODUCTS.filter(other => other.code !== product.code).map(other => <li key={other.code}><Link href={productPath(other.code)} data-cta="upgrade">{other.name[lang]}</Link></li>)}</ul></section>
            </div>
          </>
        )}
        <footer className="sl-foot"><div className="sl-wrap">DASHIO</div></footer>
      </main>
    </DirectionProvider>
  );
}

// Live check 2026-12-22: the store showed the owner's approved prices (store_prices, «اعتمد الأسعار» 21-12) while this page still said «awaiting approval».
// A tool's page now reads the same server prices as the store (storeCommerce.storefront) and shows every price that covers this tool; with none, it keeps
// the pending line. A checkout still never takes a number from a page: the server computes it again.
function ToolPrice({ tool, language, title, pending, failed, vat, lang, action }: { tool: string; language: Language; title: string; pending: string; failed: string; vat: string; lang: "ar" | "en"; action: React.ReactNode }) {
  const query = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  const items = (query.data?.items ?? []).filter(item => item.amountHalalas !== null && item.tools.includes(tool));
  // a failed read is never shown as «awaiting approval»: the visitor is told it could not be loaded and where the price is
  const state = query.isError ? "error" : items.length ? "live" : "pending";
  return (
    <section className="sl-buy" aria-label={title} data-price={state}>
      <div>
        <h2 className="sl-h2">{title}</h2>
        {state === "error" ? <p role="status" style={{ marginTop: 10 }}>{failed}</p> : state === "pending" ? <p style={{ marginTop: 10 }}>{pending}</p> : (
          <ul className="sl-prices">
            {items.map(item => {
              const net = item.offer ? (item.offer.netHalalas as number) : (item.amountHalalas as number);
              const tax = item.offer ? item.offer.netVatHalalas : (item.vatHalalas as number);
              return <li key={item.sku} data-price={item.sku}><span>{item.name[lang]}</span><span><b>{storeMoney(net, language)}</b> <small>{unitLabel(item.unit, language)} · {vat} {storeMoney(tax, language)}</small></span></li>;
            })}
          </ul>
        )}
      </div>
      <div>{action}</div>
    </section>
  );
}
