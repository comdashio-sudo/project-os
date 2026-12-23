import { LanguageToggle } from "@/components/LanguageToggle";
import { Button, Card, DirectionProvider, TableScroll } from "@/components/ds";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CHOSEN_PRODUCT_KEY, PRODUCTS, PRODUCT_PAGES, modulesOf, productCodeFromSlug, productPath, type CatalogLanguage } from "@shared/productCatalog";
import { toolFromSlug, toolSlug, toolStaticPath } from "@shared/storeCatalog";
import { PAYMENT, say } from "@shared/storeMarketing";
import React, { useEffect, useMemo } from "react";
import { ZeroDataEntryExample } from "./ZeroDataEntryExample";
import { ZeroDataEntryScope } from "@/components/store/ZeroDataEntryScope";
import { BankTransferDetails } from "@/components/store/BankTransferDetails";
import { STORE_CONTACT } from "@/components/store/contact";
import { trpc } from "@/lib/trpc";
import { storeMoney, unitLabel } from "@/components/store/money";
import { buildOffers, offerFromSlug, offerPath, tasleemPricing, type Offer } from "@/components/store/offers";
import { BrandMark, OfferActions, OfferPrice, ReadinessBadge, type StoreActions } from "@/components/store/StoreOffers";
import type { Language } from "@/lib/language";
import { Link, useLocation, useParams } from "wouter";
import "./Products.store.css";
import "@/components/store/liveShift.css";
import { LiveStage, StoreTitle } from "@/components/store/LiveStage";

// V4.0 §02, and P0 of 2026-12-22 (the store from the customer's side): one page per offer. The business result first, then the product's name and brand,
// the one action, the problem, the solution, what comes out, how it is used, a real preview where the product has been tested, the price, and how buying
// works today said plainly. A DASHIO package shows no amount of money (on quote); a tool and a service show the owner's approved prices from the server;
// a TASLEEM product points to TASLEEM's own prices.
export default function ProductDetail() {
  const { code: slug } = useParams<{ code: string }>();
  const code = productCodeFromSlug(slug);
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const lang: CatalogLanguage = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, {
    ar: { all: "كل الحلول", buyer: "لمن", problem: "المشكلة", solution: "الحل", outputs: "ما تحصل عليه", how: "كيف يعمل", inside: "ما بداخله", sample: "مثال على النتيجة", sampleLabel: "مثال توضيحي ببيانات مختلقة، وليس من مشروع حقيقي.", preview: "معاينة حقيقية من المنتج", previewMoney: "شاشة تقرير المراجعة من TASLEEM Money، ببيانات اصطناعية.", previewInvest: "تقرير جدوى أصدره Dashio Invest لمشروع اصطناعي.", openSample: "افتح التقرير PDF", video: "فيديو قصير", price: "السعر", quote: "باقات الشركات بعرض سعر حسب حجم الشركة ومشاريعها، ولا تُعرض بمبلغ ثابت.", tasleemPrice: "هذا الحل جزء من اشتراك منصة تسليم، وأسعاره المعتمدة على موقع تسليم.", tasleemPriceLink: "أسعار تسليم", buying: "الاشتراك", buyingLine: "يعمل هذا المنتج وحده باشتراك مستقل، ويمكن جمعه مع منتج آخر في اشتراك واحد. تبدأ الشركة بتجربة، ويفعّل فريق داشيو الاشتراك بعد الاتفاق.", payNow: "الدفع والتفعيل", requestSub: "اطلب الاشتراك", payLine: PAYMENT.online ? "ادفع إلكترونياً بعد التجربة، ويُفعَّل اشتراكك فور تأكيد الخادم للدفع." : "الشراء الإلكتروني الفوري لم يُفتح بعد. اطلب الاشتراك برسالة على TikTok ‎@dashio.sa أو من «الدعم» داخل حسابك بعد التجربة، ويتواصل معك فريق داشيو لإتمامه.", start: "ابدأ تجربة هذا المنتج", tryNow: "جرّب على ملفك 30 دقيقة", tryWeek: "جرّب أسبوعاً على ملفاتك", trialLineWeek: "تجربة واحدة لكل شخص لهذه الأداة: أسبوع متصل من أول نتيجة ناجحة لبياناتك، بوقت الخادم، وحتى 25 ملفاً. معاينة فقط؛ التصدير والتنزيل والمشاركة مقفلة حتى دفع يؤكده الخادم. لا بطاقة ولا خصم تلقائي، ولا تبدأ مدة جديدة بتغيير البريد أو الجهاز.", seePreview: "شاهد المعاينة", service: "اطلب خدمة مخصصة", serviceLine: "طلب التهيئة أو الخدمة المخصصة يُرسل برسالة على TikTok ‎@dashio.sa، أو من «الدعم» داخل حسابك بعد تسجيل الدخول.", upgrade: "أضف منتجاً آخر", upgradeLine: "الترقية تجمع منتجاً آخر مع هذا في اشتراك واحد.", missing: "هذا المنتج غير موجود.", trialTitle: "التجربة", trialLine: "تجربة واحدة لكل شخص لهذه الأداة: 30 دقيقة متصلة من أول نتيجة ناجحة لبياناتك، بوقت الخادم. معاينة فقط؛ التصدير والتنزيل والمشاركة مقفلة حتى دفع يؤكده الخادم. لا بطاقة ولا خصم تلقائي، ولا تبدأ مدة جديدة بتغيير البريد أو الجهاز.", pending: "سعر هذا المنتج بانتظار الاعتماد، ولا يُعرض قبل ذلك.", vat: "قبل ضريبة القيمة المضافة 15%، والضريبة", priceError: "تعذّر تحميل السعر الآن. تجده في صفحة المتجر.", limits: "ما ليس جاهزاً بعد", related: "حلول أخرى للمشكلة نفسها", audience: "لمن هذا", faq: "أسئلة قبل أن تبدأ", home: "الصفحة الرئيسية", signIn: "تسجيل الدخول" },
    en: { all: "All solutions", buyer: "For", problem: "The problem", solution: "The solution", outputs: "What you get", how: "How it works", inside: "What is inside", sample: "Sample result", sampleLabel: "Illustrative example with made-up data, not from a real project.", preview: "A real preview from the product", previewMoney: "TASLEEM Money screens (the import check, and the review report on a phone), on synthetic data.", previewInvest: "A feasibility report issued by Dashio Invest for a made-up project.", openSample: "Open the report (PDF)", video: "Short video", price: "Price", quote: "Company packages are priced on quote, by the size of the company and its projects, not at a fixed amount.", tasleemPrice: "This solution is part of a TASLEEM platform subscription; its approved prices are on TASLEEM's site.", tasleemPriceLink: "TASLEEM prices", buying: "Subscription", buyingLine: "This product works on its own with its own subscription, and it can be combined with another product in one subscription. A company starts with a trial, and the DASHIO team activates the subscription once agreed.", payNow: "Payment and activation", requestSub: "Ask for the subscription", payLine: PAYMENT.online ? "Pay online after the trial, and your subscription opens as soon as the server confirms the payment." : "Instant online buying is not open yet. After the trial, ask for the subscription by messaging @dashio.sa on TikTok or from Support inside your account, and the DASHIO team contacts you to complete it.", start: "Start a trial of this product", tryNow: "Try it on your file for 30 minutes", tryWeek: "Try it on your files for a week", trialLineWeek: "One trial per person for this tool: one continuous week from the first successful result on your own data, by the server's clock, for up to 25 files. Preview only; export, download and sharing stay locked until a payment the server confirms. No card and no automatic charge, and changing e-mail or device starts no new period.", seePreview: "See the preview", service: "Request a custom service", serviceLine: "A setup or custom service request goes by message to @dashio.sa on TikTok, or from Support inside your account after you sign in.", upgrade: "Add another product", upgradeLine: "Upgrading combines another product with this one in one subscription.", missing: "This product does not exist.", trialTitle: "Trial", trialLine: "One trial per person for this tool: 30 continuous minutes from the first successful result on your own data, by the server's clock. Preview only; export, download and sharing stay locked until a payment the server confirms. No card and no automatic charge, and changing e-mail or device starts no new period.", pending: "The price of this product is awaiting approval and is not shown before then.", vat: "before the 15% VAT; VAT", priceError: "The price could not be loaded just now. The store page shows it.", limits: "Not ready yet", related: "Other solutions to the same problem", audience: "Who it is for", faq: "Questions before you start", home: "Home", signIn: "Sign in" },
    ur: { all: "تمام حل", buyer: "کس کے لیے", problem: "مسئلہ", solution: "حل", outputs: "آپ کو کیا ملتا ہے", how: "یہ کیسے کام کرتا ہے", inside: "اس کے اندر کیا ہے", sample: "نتیجے کی مثال", sampleLabel: "فرضی ڈیٹا کے ساتھ وضاحتی مثال، کسی حقیقی پروجیکٹ سے نہیں۔", preview: "پروڈکٹ سے حقیقی جھلک", previewMoney: "TASLEEM Money کی جائزہ رپورٹ کی اسکرین، فرضی ڈیٹا پر۔", previewInvest: "Dashio Invest کی ایک فرضی منصوبے کی فزیبلٹی رپورٹ۔", openSample: "رپورٹ کھولیں (PDF)", video: "مختصر ویڈیو", price: "قیمت", quote: "کمپنی پیکجز کی قیمت کمپنی کے حجم کے مطابق طے ہوتی ہے۔", tasleemPrice: "یہ حل تسلیم پلیٹ فارم کی سبسکرپشن کا حصہ ہے؛ قیمتیں تسلیم کی سائٹ پر ہیں۔", tasleemPriceLink: "تسلیم کی قیمتیں", buying: "سبسکرپشن", buyingLine: "یہ پروڈکٹ اپنی الگ سبسکرپشن کے ساتھ اکیلے کام کرتی ہے، اور اسے کسی اور پروڈکٹ کے ساتھ ایک سبسکرپشن میں جمع کیا جا سکتا ہے۔ کمپنی ٹرائل سے شروع کرتی ہے، اور معاہدے کے بعد داشیو ٹیم سبسکرپشن فعال کرتی ہے۔", payNow: "ادائیگی اور فعالیت", requestSub: "سبسکرپشن مانگیں", payLine: PAYMENT.online ? "ٹرائل کے بعد آن لائن ادائیگی کریں، تصدیق ہوتے ہی سبسکرپشن کھلتی ہے۔" : "فوری آن لائن خریداری ابھی نہیں کھلی۔ ٹرائل کے بعد TikTok پر ‎@dashio.sa کو پیغام بھیج کر یا اپنے اکاؤنٹ میں سپورٹ سے سبسکرپشن مانگیں، داشیو ٹیم رابطہ کرے گی۔", start: "اس پروڈکٹ کا ٹرائل شروع کریں", tryNow: "اپنی فائل پر 30 منٹ آزمائیں", tryWeek: "اپنی فائلوں پر ایک ہفتہ آزمائیں", trialLineWeek: "اس ٹول کا ہر شخص کے لیے ایک ٹرائل: آپ کے اپنے ڈیٹا کے پہلے کامیاب نتیجے سے مسلسل ایک ہفتہ، سرور کے وقت سے، 25 فائلوں تک۔ صرف جھلک؛ ایکسپورٹ، ڈاؤن لوڈ اور شیئرنگ سرور کی تصدیق شدہ ادائیگی تک بند۔ کوئی کارڈ یا خودکار کٹوتی نہیں۔", seePreview: "جھلک دیکھیں", service: "حسب ضرورت سروس کی درخواست", serviceLine: "سیٹ اپ یا حسب ضرورت سروس کی درخواست TikTok پر ‎@dashio.sa کو پیغام سے، یا سائن ان کے بعد اکاؤنٹ میں سپورٹ سے بھیجی جاتی ہے۔", upgrade: "ایک اور پروڈکٹ شامل کریں", upgradeLine: "اپ گریڈ اس پروڈکٹ کے ساتھ ایک اور پروڈکٹ کو ایک سبسکرپشن میں جمع کرتا ہے۔", missing: "یہ پروڈکٹ موجود نہیں۔", trialTitle: "ٹرائل", trialLine: "اس ٹول کا ہر شخص کے لیے ایک ٹرائل: آپ کے اپنے ڈیٹا کے پہلے کامیاب نتیجے سے مسلسل 30 منٹ، سرور کے وقت سے۔ صرف جھلک؛ ایکسپورٹ، ڈاؤن لوڈ اور شیئرنگ سرور کی تصدیق شدہ ادائیگی تک بند۔ کوئی کارڈ یا خودکار کٹوتی نہیں۔", pending: "اس پروڈکٹ کی قیمت منظوری کی منتظر ہے اور اس سے پہلے نہیں دکھائی جاتی۔", vat: "15% VAT سے پہلے؛ ٹیکس", priceError: "قیمت ابھی لوڈ نہیں ہو سکی۔ یہ اسٹور کے صفحے پر موجود ہے۔", limits: "ابھی تیار نہیں", related: "اسی مسئلے کے دوسرے حل", audience: "یہ کس کے لیے ہے", faq: "شروع کرنے سے پہلے سوالات", home: "ہوم", signIn: "سائن ان" },
  });
  const product = code ? PRODUCTS.find(item => item.code === code) : undefined;
  const page = code ? PRODUCT_PAGES[code] : undefined;
  const tool = code ? null : toolFromSlug(slug);
  const offers = useMemo(() => buildOffers(), []);
  // every offer has its page here: a DASHIO package or tool, a TASLEEM product, a done-for-you service, or what is coming
  const offer: Offer | null = product ? offers.find(candidate => candidate.id === product.code) ?? null : tool ? offers.find(candidate => candidate.id === tool.id) ?? null : offerFromSlug(slug);
  const pitch = offer?.pitch ?? null;
  const name = product?.name[lang] ?? tool?.name[lang] ?? (offer?.name ? say(offer.name, lang) : "");

  useEffect(() => {
    const description = pitch?.seo ? say(pitch.seo.description, lang) : product?.problem[lang] ?? tool?.benefit[lang] ?? (pitch ? say(pitch.outcome, lang) : undefined);
    if (!name || !description) return;
    const previous = document.title;
    document.title = pitch?.seo ? say(pitch.seo.title, lang) : `${name} · DASHIO`;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const created = !meta;
    if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
    const previousDescription = meta.content;
    meta.content = description;
    return () => { document.title = previous; if (created) meta?.remove(); else if (meta) meta.content = previousDescription; };
  }, [product, tool, pitch, name, lang]);

  const keep = (id: string) => { try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, id); } catch { /* no storage: the choice is only a convenience */ } };
  const toAccount = () => { if (isAuthenticated) navigate("/"); else startLogin(); };
  const actions: StoreActions = {
    tryTool: id => { keep(id); const open = toolStaticPath(id); if (open) { window.location.assign(open); return; } if (isAuthenticated) navigate(`/try/${toolSlug(id)}`); else startLogin(`/try/${toolSlug(id)}`); },
    choosePackage: id => { keep(id); toAccount(); },
    requestService: () => toAccount(),
  };
  const prices = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  // a tool is bought by bank transfer while online payment is off: its «Payment and activation» panel shows the account (BankTransferDetails)
  const payMode = trpc.storeCommerce.paymentMode.useQuery(undefined, { staleTime: 300_000 });
  // a failed read shows no price line at all here; the price section below says it could not be loaded (ToolPrice)
  const rows = (prices.isError ? [] : prices.data?.items ?? []) as unknown as Parameters<typeof OfferPrice>[0]["rows"];
  const panel = (title: string, children: React.ReactNode, extra?: Record<string, string>) => <section className="sl-panel" aria-label={title} {...extra}><h2 className="sl-h2" style={{ fontSize: 24 }}>{title}</h2>{children}</section>;
  const PRIMARY = "sl-btn sl-btn-main";
  const SECONDARY = "sl-btn sl-btn-ghost";
  const related = offer ? offers.filter(other => other.id !== offer.id && other.pitch.needs.some(need => offer.pitch.needs.includes(need))).slice(0, 3) : [];
  const ctas = !offer || !pitch ? null : product ? (
    <div className="sl-ctas">
      <button type="button" className={PRIMARY} data-cta="product-trial" onClick={() => { keep(product.code); toAccount(); }}>{t.start}</button>
      <button type="button" className={SECONDARY} data-cta="custom-service" onClick={toAccount}>{t.service}</button>
    </div>
  ) : tool ? (
    <div className="sl-ctas">
      <button type="button" className={PRIMARY} data-cta="try-tool" onClick={() => actions.tryTool(tool.id)}>{pitch.readiness === "live" ? (tool.id === "ZERO_DATA_ENTRY" ? t.tryWeek : t.tryNow) : t.seePreview}</button>
      <a className={SECONDARY} href="#buy" data-cta="subscribe">{t.payNow}</a>
    </div>
  ) : offer.kind !== "soon" ? <div className="sl-ctas"><OfferActions offer={offer} language={language} actions={actions} primaryClass={PRIMARY} secondaryClass={SECONDARY} bare /></div> : null;

  // «الوردية الحية» (owner's choice, 2026-12-22, liveShift.css), the same navy night as the store.
  return (
    <DirectionProvider direction="a">
      <main className="store-live min-h-screen">
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><LanguageToggle dark />{isAuthenticated ? null : <Button variant="secondary" onClick={() => startLogin()}>{t.signIn}</Button>}</div>
        </div></header>
        {!offer || !pitch ? <div className="sl-wrap sl-sec"><Link href="/products" className="sl-crumb">{t.all}</Link><p role="alert" className="sl-h2-line">{t.missing}</p><Link href="/products" className="sl-btn sl-btn-main" style={{ marginTop: 20 }} data-cta="back-to-store">{t.all}</Link></div> : (
          <>
            {/* the result first, then the product's name and brand, its price and the one action */}
            <section className="sl-hero" data-section="offer-hero" data-product={offer.id} style={offer.id === "ZERO_DATA_ENTRY" ? undefined : { paddingBottom: 32 }}><div className="sl-wrap" style={offer.id === "ZERO_DATA_ENTRY" ? undefined : { gridTemplateColumns: "minmax(0,1fr)" }}>
              <div>
                <Link href="/products" className="sl-crumb">{t.all}</Link>
                <div className="sl-kicker"><BrandMark brand={offer.brand} language={language} /><ReadinessBadge offer={offer} language={language} /></div>
                <StoreTitle className="sl-h1">{say(pitch.outcome, lang)}</StoreTitle>
                <p className="sl-lead" data-name>{name}{product ? ` · ${t.buyer}: ${product.buyer[lang]}` : ""}</p>
                <div className="mt-4"><OfferPrice offer={offer} rows={rows} language={language} prices={prices.isError ? "failed" : prices.isPending ? "loading" : "ready"} /></div>
                {ctas}
                {pitch.limits && pitch.readiness !== "live" ? <p className="sl-fine" data-limits><b>{t.limits}: </b>{say(pitch.limits, lang)}</p> : null}
              </div>
              {offer.id === "ZERO_DATA_ENTRY" ? <LiveStage /> : null}
            </div></section>
            <div className="sl-wrap" style={{ display: "grid", gap: 16, paddingBottom: 64 }}>
              <div className="sl-grid2">
                {panel(t.problem, <p className="sl-h2-line">{product ? product.problem[lang] : say(pitch.problem, lang)}</p>)}
                {panel(t.solution, <p className="sl-h2-line">{page ? page.solution[lang] : say(pitch.solution, lang)}</p>)}
              </div>
              {panel(t.outputs, <ul className="sl-facts" style={{ marginTop: 16 }}>{pitch.outputs.map(output => <li key={output.en}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{say(output, lang)}</span></li>)}</ul>, { "data-section": "outputs" })}
              {panel(t.how, <ol className="sl-steps">{(page ? page.steps[lang] : pitch.how.map(step => say(step, lang))).map(step => <li key={step}><div><span>{step}</span></div></li>)}</ol>)}
              {pitch.audience ? panel(t.audience, <p className="sl-h2-line">{say(pitch.audience, lang)}</p>, { "data-section": "audience" }) : null}
              {product ? panel(t.inside, <ul className="sl-facts" style={{ marginTop: 16 }}>{modulesOf(product.code).map(module => <li key={module.id}>{module.name[lang]}</li>)}</ul>) : null}
              {tool ? panel(t.trialTitle, <p className="sl-h2-line">{tool.id === "ZERO_DATA_ENTRY" ? t.trialLineWeek : t.trialLine}</p>) : null}
              {/* a real preview only where the product was tested; a package keeps its labelled made-up sample */}
              {pitch.preview === "zero-data-entry-example" ? <><ZeroDataEntryExample /><ZeroDataEntryScope /></> : null}
              {pitch.preview === "money-screens" ? panel(t.preview, (
                <figure className="mt-4 flex flex-col gap-2" data-preview="money-screens">
                  {lang === "ar"
                    ? <picture><source media="(max-width: 640px)" srcSet="/store/previews/money-report-mobile.webp" /><img src="/store/previews/money-report-desktop.webp" alt={t.previewMoney} width={1200} height={750} loading="lazy" className="h-auto w-full rounded-xl" /></picture>
                    : <picture><source media="(max-width: 640px)" srcSet="/store/previews/money-report-mobile-en.webp" /><img src="/store/previews/money-import-desktop-en.webp" alt={t.previewMoney} width={1200} height={750} loading="lazy" className="h-auto w-full rounded-xl" /></picture>}
                  <figcaption className="sl-fine">{t.previewMoney}</figcaption>
                </figure>
              )) : null}
              {pitch.preview === "invest-report" ? panel(t.preview, (
                <div className="mt-3 flex flex-col items-start gap-3" data-preview="invest-report"><p className="sl-h2-line">{t.previewInvest}</p><a className={SECONDARY} href={`/store/samples/dashio-invest-sample-${lang === "ar" ? "ar" : "en"}.pdf`} target="_blank" rel="noopener" data-cta="sample-report">{t.openSample}</a></div>
              )) : null}
              {product && page ? (
                <Card as="section" className="sl-panel" aria-label={t.sample} data-sample="illustrative">
                  <h2 className="sl-h2" style={{ fontSize: 24 }}>{t.sample}: {page.sample.title[lang]}</h2>
                  <p role="note" className="mt-2 rounded-lg bg-warning-soft p-2 text-xs font-semibold text-warning-soft-foreground">{t.sampleLabel}</p>
                  <TableScroll label={page.sample.title[lang]} className="mt-3"><table className="w-full text-sm"><thead><tr>{page.sample.columns[lang].map(column => <th key={column} className="border-b border-border p-2 text-start">{column}</th>)}</tr></thead><tbody>{page.sample.rows.map(row => <tr key={row.join("|")}>{row.map((cell, index) => <td key={index} className="border-b border-border p-2" dir="ltr">{cell}</td>)}</tr>)}</tbody></table></TableScroll>
                </Card>
              ) : null}
              {page?.videoUrl ? panel(t.video, <video className="mt-2 w-full rounded-lg" src={page.videoUrl} controls preload="none" />) : null}
              {/* the price, and how buying works today, said plainly */}
              {tool ? <ToolPrice tool={tool.id} language={language} title={t.price} pending={t.pending} failed={t.priceError} vat={t.vat} lang={lang === "en" ? "en" : "ar"} />
                : product ? (
                  <section className="sl-buy" aria-label={t.price} data-price="quote">
                    <div><h2 className="sl-h2">{t.price}</h2><p style={{ marginTop: 10 }}>{t.quote}</p><h3 style={{ marginTop: 18, fontWeight: 700 }}>{t.buying}</h3><p style={{ marginTop: 4 }}>{t.buyingLine}</p></div>
                    <div className="sl-ctas" style={{ marginTop: 0, flexDirection: "column" }}><button type="button" className={PRIMARY} onClick={() => { keep(product.code); toAccount(); }}>{t.start}</button></div>
                  </section>
                ) : offer.brand === "TASLEEM" ? (
                  <section className="sl-buy" aria-label={t.price} data-price="tasleem">
                    <div><h2 className="sl-h2">{t.price}</h2><p style={{ marginTop: 10 }}>{t.tasleemPrice}</p></div>
                    <div className="sl-ctas" style={{ marginTop: 0, flexDirection: "column" }}><a className={SECONDARY} href={tasleemPricing(lang)} rel="noopener" data-cta="tasleem-pricing">{t.tasleemPriceLink}</a></div>
                  </section>
                ) : offer.kind === "service" ? <ToolPrice sku={offer.id} language={language} title={t.price} pending={t.pending} failed={t.priceError} vat={t.vat} lang={lang === "en" ? "en" : "ar"} /> : null}
              {offer.brand === "DASHIO" && (offer.kind === "tool" || offer.kind === "service") ? panel(t.payNow, offer.kind === "tool" && (payMode.isError || payMode.data?.mode === "bank_transfer") ? <div className="mt-3"><BankTransferDetails /></div> : <><p className="sl-h2-line" data-payment={PAYMENT.online ? "online" : "on_request"}>{t.payLine}</p>{PAYMENT.online ? null : <div className="sl-ctas"><button type="button" className={SECONDARY} data-cta="request-subscription" onClick={toAccount}>{t.requestSub}</button><a className={SECONDARY} href={STORE_CONTACT.url} target="_blank" rel="noopener noreferrer" data-cta="contact-tiktok"><bdi>TikTok {STORE_CONTACT.handle}</bdi></a></div>}</>, { id: "buy" }) : null}
              {product ? <p className="sl-fine">{t.serviceLine}</p> : null}
              {product ? panel(t.upgrade, <><p className="sl-h2-line">{t.upgradeLine}</p><ul className="sl-facts" style={{ marginTop: 16 }}>{PRODUCTS.filter(other => other.code !== product.code).map(other => <li key={other.code}><Link href={productPath(other.code)} data-cta="upgrade">{other.name[lang]}</Link></li>)}</ul></>) : null}
              {pitch.faq?.length ? panel(t.faq, <dl className="mt-4 grid gap-4">{pitch.faq.map(item => <div key={item.q.en}><dt className="font-semibold">{say(item.q, lang)}</dt><dd className="mt-1 text-muted-foreground">{say(item.a, lang)}</dd></div>)}</dl>, { "data-section": "faq" }) : null}
              {related.length ? panel(t.related, <ul className="sl-facts" style={{ marginTop: 16 }}>{related.map(other => <li key={other.id}><Link href={offerPath(other, lang)} data-cta="related">{say(other.pitch.outcome, lang)}</Link></li>)}</ul>) : null}
            </div>
          </>
        )}
        <footer className="sl-foot"><div className="sl-wrap">DASHIO</div></footer>
      </main>
    </DirectionProvider>
  );
}

// Live check 2026-12-22: the store showed the owner's approved prices (store_prices, «اعتمد الأسعار» 21-12) while this page still said «awaiting approval».
// A tool's page reads the same server prices as the store (storeCommerce.storefront) and shows every price that covers this tool (or the one service SKU);
// with none, it keeps the pending line. A checkout still never takes a number from a page: the server computes it again.
function ToolPrice({ tool, sku, language, title, pending, failed, vat, lang }: { tool?: string; sku?: string; language: Language; title: string; pending: string; failed: string; vat: string; lang: "ar" | "en" }) {
  const query = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  const items = (query.data?.items ?? []).filter(item => item.amountHalalas !== null && (sku ? item.sku === sku : item.tools.includes(tool as string)));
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
    </section>
  );
}
