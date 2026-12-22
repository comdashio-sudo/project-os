import { LanguageToggle } from "@/components/LanguageToggle";
import { Badge, Button, Card, DirectionProvider, PageIntro, TableScroll } from "@/components/ds";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CHOSEN_PRODUCT_KEY, PRODUCTS, PRODUCT_PAGES, modulesOf, productCodeFromSlug, productPath, type CatalogLanguage } from "@shared/productCatalog";
import { toolFromSlug, toolSlug } from "@shared/storeCatalog";
import { PAYMENT, say } from "@shared/storeMarketing";
import React, { useEffect, useMemo } from "react";
import { ZeroDataEntryExample } from "./ZeroDataEntryExample";
import { trpc } from "@/lib/trpc";
import { storeMoney, unitLabel } from "@/components/store/money";
import { buildOffers, offerFromSlug, offerPath, tasleemPricing, type Offer } from "@/components/store/offers";
import { BrandMark, OfferActions, OfferPrice, ReadinessBadge, type StoreActions } from "@/components/store/StoreOffers";
import type { Language } from "@/lib/language";
import { Link, useLocation, useParams } from "wouter";
import "./Products.store.css";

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
    ar: { all: "كل الحلول", buyer: "لمن", problem: "المشكلة", solution: "الحل", outputs: "ما تحصل عليه", how: "كيف يعمل", inside: "ما بداخله", sample: "مثال على النتيجة", sampleLabel: "مثال توضيحي ببيانات مختلقة، وليس من مشروع حقيقي.", preview: "معاينة حقيقية من المنتج", previewMoney: "شاشة تقرير المراجعة من TASLEEM Money، ببيانات اصطناعية.", previewInvest: "تقرير جدوى أصدره Dashio Invest لمشروع اصطناعي.", openSample: "افتح التقرير PDF", video: "فيديو قصير", price: "السعر", quote: "باقات الشركات بعرض سعر حسب حجم الشركة ومشاريعها، ولا تُعرض بمبلغ ثابت.", tasleemPrice: "هذا الحل جزء من اشتراك منصة تسليم، وأسعاره المعتمدة على موقع تسليم.", tasleemPriceLink: "أسعار تسليم", buying: "الاشتراك", buyingLine: "يعمل هذا المنتج وحده باشتراك مستقل، ويمكن جمعه مع منتج آخر في اشتراك واحد. تبدأ الشركة بتجربة، ويفعّل فريق داشيو الاشتراك بعد الاتفاق.", payNow: "الدفع والتفعيل", requestSub: "اطلب الاشتراك", payLine: PAYMENT.online ? "ادفع إلكترونياً بعد التجربة، ويُفعَّل اشتراكك فور تأكيد الخادم للدفع." : "الشراء الإلكتروني الفوري لم يُفتح بعد. اطلب الاشتراك من «الدعم» داخل حسابك بعد التجربة، ويتواصل معك فريق داشيو لإتمامه.", start: "ابدأ تجربة هذا المنتج", tryNow: "جرّب على ملفك 30 دقيقة", seePreview: "شاهد المعاينة", service: "اطلب خدمة مخصصة", serviceLine: "طلب التهيئة أو الخدمة المخصصة يُرسل من «الدعم» داخل حسابك بعد تسجيل الدخول.", upgrade: "أضف منتجاً آخر", upgradeLine: "الترقية تجمع منتجاً آخر مع هذا في اشتراك واحد.", missing: "هذا المنتج غير موجود.", trialTitle: "التجربة", trialLine: "تجربة واحدة لكل شخص لهذه الأداة: 30 دقيقة متصلة من أول نتيجة ناجحة لبياناتك، بوقت الخادم. معاينة فقط؛ التصدير والتنزيل والمشاركة مقفلة حتى دفع يؤكده الخادم. لا بطاقة ولا خصم تلقائي، ولا تبدأ مدة جديدة بتغيير البريد أو الجهاز.", pending: "سعر هذا المنتج بانتظار الاعتماد، ولا يُعرض قبل ذلك.", vat: "قبل ضريبة القيمة المضافة 15%، والضريبة", priceError: "تعذّر تحميل السعر الآن. تجده في صفحة المتجر.", limits: "ما ليس جاهزاً بعد", related: "حلول أخرى للمشكلة نفسها", home: "الصفحة الرئيسية", signIn: "تسجيل الدخول" },
    en: { all: "All solutions", buyer: "For", problem: "The problem", solution: "The solution", outputs: "What you get", how: "How it works", inside: "What is inside", sample: "Sample result", sampleLabel: "Illustrative example with made-up data, not from a real project.", preview: "A real preview from the product", previewMoney: "TASLEEM Money screens (the import check, and the review report on a phone), on synthetic data.", previewInvest: "A feasibility report issued by Dashio Invest for a made-up project.", openSample: "Open the report (PDF)", video: "Short video", price: "Price", quote: "Company packages are priced on quote, by the size of the company and its projects, not at a fixed amount.", tasleemPrice: "This solution is part of a TASLEEM platform subscription; its approved prices are on TASLEEM's site.", tasleemPriceLink: "TASLEEM prices", buying: "Subscription", buyingLine: "This product works on its own with its own subscription, and it can be combined with another product in one subscription. A company starts with a trial, and the DASHIO team activates the subscription once agreed.", payNow: "Payment and activation", requestSub: "Ask for the subscription", payLine: PAYMENT.online ? "Pay online after the trial, and your subscription opens as soon as the server confirms the payment." : "Instant online buying is not open yet. After the trial, ask for the subscription from Support inside your account, and the DASHIO team contacts you to complete it.", start: "Start a trial of this product", tryNow: "Try it on your file for 30 minutes", seePreview: "See the preview", service: "Request a custom service", serviceLine: "A setup or custom service request is sent from Support inside your account after you sign in.", upgrade: "Add another product", upgradeLine: "Upgrading combines another product with this one in one subscription.", missing: "This product does not exist.", trialTitle: "Trial", trialLine: "One trial per person for this tool: 30 continuous minutes from the first successful result on your own data, by the server's clock. Preview only; export, download and sharing stay locked until a payment the server confirms. No card and no automatic charge, and changing e-mail or device starts no new period.", pending: "The price of this product is awaiting approval and is not shown before then.", vat: "before the 15% VAT; VAT", priceError: "The price could not be loaded just now. The store page shows it.", limits: "Not ready yet", related: "Other solutions to the same problem", home: "Home", signIn: "Sign in" },
    ur: { all: "تمام حل", buyer: "کس کے لیے", problem: "مسئلہ", solution: "حل", outputs: "آپ کو کیا ملتا ہے", how: "یہ کیسے کام کرتا ہے", inside: "اس کے اندر کیا ہے", sample: "نتیجے کی مثال", sampleLabel: "فرضی ڈیٹا کے ساتھ وضاحتی مثال، کسی حقیقی پروجیکٹ سے نہیں۔", preview: "پروڈکٹ سے حقیقی جھلک", previewMoney: "TASLEEM Money کی جائزہ رپورٹ کی اسکرین، فرضی ڈیٹا پر۔", previewInvest: "Dashio Invest کی ایک فرضی منصوبے کی فزیبلٹی رپورٹ۔", openSample: "رپورٹ کھولیں (PDF)", video: "مختصر ویڈیو", price: "قیمت", quote: "کمپنی پیکجز کی قیمت کمپنی کے حجم کے مطابق طے ہوتی ہے۔", tasleemPrice: "یہ حل تسلیم پلیٹ فارم کی سبسکرپشن کا حصہ ہے؛ قیمتیں تسلیم کی سائٹ پر ہیں۔", tasleemPriceLink: "تسلیم کی قیمتیں", buying: "سبسکرپشن", buyingLine: "یہ پروڈکٹ اپنی الگ سبسکرپشن کے ساتھ اکیلے کام کرتی ہے، اور اسے کسی اور پروڈکٹ کے ساتھ ایک سبسکرپشن میں جمع کیا جا سکتا ہے۔ کمپنی ٹرائل سے شروع کرتی ہے، اور معاہدے کے بعد داشیو ٹیم سبسکرپشن فعال کرتی ہے۔", payNow: "ادائیگی اور فعالیت", requestSub: "سبسکرپشن مانگیں", payLine: PAYMENT.online ? "ٹرائل کے بعد آن لائن ادائیگی کریں، تصدیق ہوتے ہی سبسکرپشن کھلتی ہے۔" : "فوری آن لائن خریداری ابھی نہیں کھلی۔ ٹرائل کے بعد اپنے اکاؤنٹ میں سپورٹ سے سبسکرپشن مانگیں، داشیو ٹیم رابطہ کرے گی۔", start: "اس پروڈکٹ کا ٹرائل شروع کریں", tryNow: "اپنی فائل پر 30 منٹ آزمائیں", seePreview: "جھلک دیکھیں", service: "حسب ضرورت سروس کی درخواست", serviceLine: "سیٹ اپ یا حسب ضرورت سروس کی درخواست سائن ان کے بعد آپ کے اکاؤنٹ میں سپورٹ سے بھیجی جاتی ہے۔", upgrade: "ایک اور پروڈکٹ شامل کریں", upgradeLine: "اپ گریڈ اس پروڈکٹ کے ساتھ ایک اور پروڈکٹ کو ایک سبسکرپشن میں جمع کرتا ہے۔", missing: "یہ پروڈکٹ موجود نہیں۔", trialTitle: "ٹرائل", trialLine: "اس ٹول کا ہر شخص کے لیے ایک ٹرائل: آپ کے اپنے ڈیٹا کے پہلے کامیاب نتیجے سے مسلسل 30 منٹ، سرور کے وقت سے۔ صرف جھلک؛ ایکسپورٹ، ڈاؤن لوڈ اور شیئرنگ سرور کی تصدیق شدہ ادائیگی تک بند۔ کوئی کارڈ یا خودکار کٹوتی نہیں۔", pending: "اس پروڈکٹ کی قیمت منظوری کی منتظر ہے اور اس سے پہلے نہیں دکھائی جاتی۔", vat: "15% VAT سے پہلے؛ ٹیکس", priceError: "قیمت ابھی لوڈ نہیں ہو سکی۔ یہ اسٹور کے صفحے پر موجود ہے۔", limits: "ابھی تیار نہیں", related: "اسی مسئلے کے دوسرے حل", home: "ہوم", signIn: "سائن ان" },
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
    const description = product?.problem[lang] ?? tool?.benefit[lang] ?? (pitch ? say(pitch.outcome, lang) : undefined);
    if (!name || !description) return;
    const previous = document.title;
    document.title = `${name} · DASHIO`;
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
    tryTool: id => { keep(id); if (isAuthenticated) navigate(`/try/${toolSlug(id)}`); else startLogin(); },
    choosePackage: id => { keep(id); toAccount(); },
    requestService: () => toAccount(),
  };
  const prices = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  // a failed read shows no price line at all here; the price section below says it could not be loaded (ToolPrice)
  const rows = (prices.isError ? [] : prices.data?.items ?? []) as unknown as Parameters<typeof OfferPrice>[0]["rows"];
  const section = (title: string, children: React.ReactNode, extra?: Record<string, string>) => <Card as="section" className="p-5" aria-label={title} {...extra}><h2 className="text-base font-semibold">{title}</h2>{children}</Card>;
  const PRIMARY = "inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] bg-primary px-5 text-sm font-bold text-primary-foreground hover:opacity-90";
  const SECONDARY = "inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] border border-border px-5 text-sm font-semibold hover:bg-muted";
  const related = offer ? offers.filter(other => other.id !== offer.id && other.pitch.needs.some(need => offer.pitch.needs.includes(need))).slice(0, 3) : [];

  return (
    <DirectionProvider direction="a">
      <main className="store-c min-h-screen bg-background text-foreground">
        <header className="border-b border-border bg-background/95"><div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 md:px-8"><Link href="/" aria-label={t.home} className="flex items-center gap-2.5"><img src="/brand/icon-primary.svg" alt="" width={32} height={32} className="rounded-[9px] ring-1 ring-border" /><span dir="ltr" className="text-lg font-bold">Dashio</span></Link><div className="flex items-center gap-2"><LanguageToggle dark />{isAuthenticated ? null : <Button variant="secondary" onClick={() => startLogin()}>{t.signIn}</Button>}</div></div></header>
        <div className="mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 md:px-8 md:py-8">
          <Link href="/products" className="text-sm text-primary underline">{t.all}</Link>
          {!offer || !pitch ? <p role="alert" className="text-sm">{t.missing}</p> : (
            <>
              {/* the result first, then the product's name and brand, then the one action */}
              <section className="flex flex-col gap-3" data-section="offer-hero" data-product={offer.id}>
                <div className="flex flex-wrap items-center gap-2"><BrandMark brand={offer.brand} language={language} /><ReadinessBadge offer={offer} language={language} /></div>
                <div data-outcome={say(pitch.outcome, lang)}><PageIntro title={say(pitch.outcome, lang)} summary={product ? `${name} · ${t.buyer}: ${product.buyer[lang]}`.slice(0, 120) : name} /></div>
                <OfferPrice offer={offer} rows={rows} language={language} />
                {product ? (
                  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <Button data-cta="product-trial" onClick={() => { keep(product.code); toAccount(); }}>{t.start}</Button>
                    <Button variant="secondary" data-cta="custom-service" onClick={toAccount}>{t.service}</Button>
                  </div>
                ) : tool ? (
                  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <Button data-cta="try-tool" onClick={() => actions.tryTool(tool.id)}>{pitch.readiness === "live" ? t.tryNow : t.seePreview}</Button>
                    <a className={SECONDARY} href="#buy" data-cta="subscribe">{t.payNow}</a>
                  </div>
                ) : offer.kind !== "soon" ? <OfferActions offer={offer} language={language} actions={actions} primaryClass={PRIMARY} secondaryClass="hidden" /> : null}
              </section>
              {pitch.limits && pitch.readiness !== "live" ? <p className="rounded-lg border border-border bg-muted p-3 text-sm" data-limits><b>{t.limits}: </b>{say(pitch.limits, lang)}</p> : null}
              <div className="grid gap-4 md:grid-cols-2">
                {section(t.problem, <p className="mt-2 text-sm leading-6">{product ? product.problem[lang] : say(pitch.problem, lang)}</p>)}
                {section(t.solution, <p className="mt-2 text-sm leading-6">{page ? page.solution[lang] : say(pitch.solution, lang)}</p>)}
              </div>
              {section(t.outputs, <ul className="mt-2 flex flex-col gap-1.5 text-sm leading-6">{pitch.outputs.map(output => <li key={output.en} className="flex items-start gap-2"><span aria-hidden="true" className="text-primary">✓</span><span>{say(output, lang)}</span></li>)}</ul>, { "data-section": "outputs" })}
              {section(t.how, <ol className="mt-2 list-decimal space-y-1 ps-5 text-sm leading-6">{(page ? page.steps[lang] : pitch.how.map(step => say(step, lang))).map(step => <li key={step}>{step}</li>)}</ol>)}
              {product ? section(t.inside, <ul className="mt-2 flex flex-wrap gap-2">{modulesOf(product.code).map(module => <li key={module.id}><Badge tone="neutral">{module.name[lang]}</Badge></li>)}</ul>) : null}
              {tool ? section(t.trialTitle, <p className="mt-2 text-sm leading-6">{t.trialLine}</p>) : null}
              {/* a real preview only where the product was tested; a package keeps its labelled made-up sample */}
              {pitch.preview === "zero-data-entry-example" ? <ZeroDataEntryExample /> : null}
              {pitch.preview === "money-screens" ? section(t.preview, (
                <figure className="mt-3 flex flex-col gap-2" data-preview="money-screens">
                  {lang === "ar"
                    ? <picture><source media="(max-width: 640px)" srcSet="/store/previews/money-report-mobile.webp" /><img src="/store/previews/money-report-desktop.webp" alt={t.previewMoney} width={1200} height={750} loading="lazy" className="h-auto w-full rounded-lg border border-border" /></picture>
                    : <picture><source media="(max-width: 640px)" srcSet="/store/previews/money-report-mobile-en.webp" /><img src="/store/previews/money-import-desktop-en.webp" alt={t.previewMoney} width={1200} height={750} loading="lazy" className="h-auto w-full rounded-lg border border-border" /></picture>}
                  <figcaption className="text-xs text-muted-foreground">{t.previewMoney}</figcaption>
                </figure>
              )) : null}
              {pitch.preview === "invest-report" ? section(t.preview, (
                <div className="mt-2 flex flex-col items-start gap-2" data-preview="invest-report"><p className="text-sm">{t.previewInvest}</p><a className={SECONDARY} href={`/store/samples/dashio-invest-sample-${lang === "ar" ? "ar" : "en"}.pdf`} target="_blank" rel="noopener" data-cta="sample-report">{t.openSample}</a></div>
              )) : null}
              {product && page ? (
                <Card as="section" className="p-5" aria-label={t.sample} data-sample="illustrative">
                  <h2 className="text-base font-semibold">{t.sample}: {page.sample.title[lang]}</h2>
                  <p role="note" className="mt-2 rounded-lg bg-warning-soft p-2 text-xs font-semibold text-warning-soft-foreground">{t.sampleLabel}</p>
                  <TableScroll label={page.sample.title[lang]} className="mt-3"><table className="w-full text-sm"><thead><tr>{page.sample.columns[lang].map(column => <th key={column} className="border-b border-border p-2 text-start">{column}</th>)}</tr></thead><tbody>{page.sample.rows.map(row => <tr key={row.join("|")}>{row.map((cell, index) => <td key={index} className="border-b border-border p-2" dir="ltr">{cell}</td>)}</tr>)}</tbody></table></TableScroll>
                </Card>
              ) : null}
              {page?.videoUrl ? section(t.video, <video className="mt-2 w-full rounded-lg" src={page.videoUrl} controls preload="none" />) : null}
              {/* the price, and how buying works today, said plainly */}
              {tool ? <ToolPrice tool={tool.id} language={language} title={t.price} pending={t.pending} failed={t.priceError} vat={t.vat} lang={lang === "en" ? "en" : "ar"} />
                : product ? section(t.price, <><p className="mt-2 text-sm">{t.quote}</p><h3 className="mt-4 text-sm font-semibold">{t.buying}</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">{t.buyingLine}</p></>, { "data-price": "quote" })
                : offer.brand === "TASLEEM" ? section(t.price, <><p className="mt-2 text-sm">{t.tasleemPrice}</p><a className={`${SECONDARY} mt-3`} href={tasleemPricing(lang)} rel="noopener" data-cta="tasleem-pricing">{t.tasleemPriceLink}</a></>, { "data-price": "tasleem" })
                : offer.kind === "service" ? <ToolPrice sku={offer.id} language={language} title={t.price} pending={t.pending} failed={t.priceError} vat={t.vat} lang={lang === "en" ? "en" : "ar"} /> : null}
              {offer.brand === "DASHIO" && (offer.kind === "tool" || offer.kind === "service") ? section(t.payNow, <><p className="mt-2 text-sm leading-6" data-payment={PAYMENT.online ? "online" : "on_request"}>{t.payLine}</p>{PAYMENT.online ? null : <Button className="mt-3" variant="secondary" data-cta="request-subscription" onClick={toAccount}>{t.requestSub}</Button>}</>, { id: "buy" }) : null}
              {product ? <p className="text-xs text-muted-foreground">{t.serviceLine}</p> : null}
              {product ? section(t.upgrade, <><p className="mt-1 text-sm text-muted-foreground">{t.upgradeLine}</p><ul className="mt-3 flex flex-wrap gap-3">{PRODUCTS.filter(other => other.code !== product.code).map(other => <li key={other.code}><Link href={productPath(other.code)} className="text-sm text-primary underline" data-cta="upgrade">{other.name[lang]}</Link></li>)}</ul></>) : null}
              {related.length ? section(t.related, <ul className="mt-2 flex flex-col gap-2">{related.map(other => <li key={other.id}><Link href={offerPath(other, lang)} className="text-sm text-primary underline" data-cta="related">{say(other.pitch.outcome, lang)}</Link></li>)}</ul>) : null}
            </>
          )}
        </div>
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
