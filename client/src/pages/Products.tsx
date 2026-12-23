import { LanguageToggle } from "@/components/LanguageToggle";
import { Button, DirectionProvider } from "@/components/ds";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CHOSEN_PRODUCT_KEY, isCatalogProductCode } from "@shared/productCatalog";
import { toolSlug, toolStaticPath } from "@shared/storeCatalog";
import { PAYMENT, STORE_NEEDS } from "@shared/storeMarketing";
import React, { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ZeroDataEntryExample } from "./ZeroDataEntryExample";
import { LeadForm } from "@/components/store/LeadForm";
import { ComingLater, StoreOffers, type StoreActions } from "@/components/store/StoreOffers";
import "./Products.store.css";
import "@/components/store/liveShift.css";
import { LiveStage, StoreTitle } from "@/components/store/LiveStage";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { PoliciesLink } from "@/components/store/PoliciesLink";

// Owner's orders D121 / D125 / D126, the «live shift» design of 2026-12-22, and P0 of 2026-12-22 (the store from the customer's side): one store for DASHIO
// and TASLEEM, without merging their accounts, arranged by what the customer needs, then by role and sector (components/store/StoreOffers.tsx, the words in
// shared/storeMarketing.ts). Prices come from the server; what anyone may open is decided by the servers, never by this page.
// The hero names only the sections that sell today; a section that opens (soon removed in shared/storeMarketing.ts) joins the line by itself.
const READY_FIELDS = STORE_NEEDS.filter(section => !section.soon).map(section => section.id);

export default function Products() {
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const t = pickLanguage(language, {
    ar: { myWorkspace: "مساحة عملي", title: "متجر داشيو", platform: "منصة داشيو للشركات", companies: "للشركات", companiesTitle: "لشركتك منصة كاملة: داشيو وتسليم", companiesLine: "إدارة المشاريع والمحفظة والتسليمات والمستخلصات لشركة المقاولات والتطوير، بعرض سعر على قدر مشاريعك وعرض توضيحي على بياناتك.", companiesCta: "اطّلع واطلب عرض سعر", home: "الصفحة الرئيسية", signIn: "تسجيل الدخول", lede: "جرّب قبل أن تدفع: بعض الحلول تقرأ ملفك نفسه، وبعضها يفتح على مثال جاهز تغيّر أرقامه بنفسك.", startTrial: "ابدأ مجاناً", browse: "اختر ما تريد إنجازه", trust1: "كل شركة معزولة عن غيرها في قاعدة البيانات", trust2: "التصدير والتنزيل يُفتحان بعد الاشتراك فقط", trust3: "التجربة بلا بطاقة ولا خصم تلقائي", trust4: "تجربة واحدة لكل شخص لكل أداة", trustLabel: "ضماناتك", kicker: "مصنع النتائج الرقمية", headline: "أنجز في دقائق ما يأخذ منك يوماً كاملاً.", headlineSub: (fields: string[]) => `نتائج جاهزة اليوم في ${fields.join(" و")}.`, field: { education: "التعليم", business: "الأعمال", careers: "الوظائف", design: "التصميم", automation: "الأتمتة", engineering: "المشاريع الهندسية" }, whyTitle: "لماذا داشيو؟", why1: "أسرع: النتيجة في دقائق بدل يوم عمل كامل.", why2: "أوفر من التوظيف: تدفع لما تحتاجه فقط، وتجرّب قبل أن تدفع.", why3: "بالعربية أولاً: مصمّم لملفاتك وسوقك ولغتك.", finalTitle: "ابدأ الآن، والتجربة مجانية", finalLine: "جرّب على ملفاتك أسبوعاً بلا بطاقة، أو اترك رقمك ونتواصل معك.", freeTemplate: "قالب فحص الفاتورة الضريبية مجاناً", askContact: "اطلب تواصلاً", fine: "بلا بطاقة. الحلول التي تقرأ ملفك تحتاج حساباً ورقم جوال.", handsOn: "قبل وبعد: جرّبها بيدك", handsOnLine: "فاتورة مثال قبل المراجعة وبعدها. غيّر الأرقام وشاهد كيف يُكتشف الفرق قبل أن يُكتب.", trialTitle: "أسبوع على ملفاتك أنت", clockCaption: "أيام متبقية، مثال", step1: "ارفع ملفاً من عملك", step1Line: "كما هو. يبدأ الأسبوع عند أول نتيجة صحيحة، وحتى 25 ملفاً.", step2: "شاهد المعاينة كاملة", step2Line: "الجدول والمجاميع والفروقات أمامك، بلا حفظ وبلا خصم.", step3: "اشترك لتصدّر", step3Line: PAYMENT.online ? "التصدير والتنزيل يُفتحان بعد دفع يتحقق منه الخادم." : "التصدير يُفتح بعد الاشتراك. الشراء الإلكتروني لم يُفتح بعد، فاترك اسمك ورقمك في «اطلب تواصلاً» ونتواصل معك، أو راسلنا على TikTok ‎@dashio.sa.", foot: "داشيو. كل الأمثلة في هذه الصفحة بيانات اصطناعية." },
    en: { myWorkspace: "My workspace", title: "DASHIO store", platform: "The DASHIO platform for companies", companies: "For companies", companiesTitle: "A full platform for your company: DASHIO and TASLEEM", companiesLine: "Projects, portfolio, deliverables and valuations for contractors and developers, with a quote sized to your projects and a demo on your data.", companiesCta: "See it and request a quote", home: "Home", signIn: "Sign in", lede: "Try before you pay: some solutions read your own file, others open on a ready example whose figures you change yourself.", startTrial: "Start free", browse: "Choose what to get done", trust1: "Each company is kept apart from the others in the database", trust2: "Export and download open only after you subscribe", trust3: "The trial needs no card and charges nothing", trust4: "One trial per person per tool", trustLabel: "What you can count on", kicker: "The digital results factory", headline: "Get done in minutes what takes you a whole day.", headlineSub: (fields: string[]) => `Ready results today for ${fields.length > 1 ? `${fields.slice(0, -1).join(", ")} and ${fields[fields.length - 1]}` : fields[0]}.`, field: { education: "education", business: "business", careers: "careers", design: "design", automation: "automation", engineering: "engineering projects" }, whyTitle: "Why DASHIO?", why1: "Faster: the result in minutes instead of a full working day.", why2: "Cheaper than hiring: pay only for what you need, and try before you pay.", why3: "Made for this market: your files and your market, in Arabic, English or Urdu.", finalTitle: "Start now, the trial is free", finalLine: "Try it on your files for a week with no card, or leave your number and we contact you.", freeTemplate: "Free VAT invoice check template", askContact: "Ask us to contact you", fine: "No card. The solutions that read your file need an account and a mobile number.", handsOn: "Before and after: try it yourself", handsOnLine: "A sample invoice before and after the check. Change the figures and watch the difference caught before it is typed.", trialTitle: "A week on your own files", clockCaption: "days left, example", step1: "Upload a file from your work", step1Line: "As it is. The week starts at the first correct result, for up to 25 files.", step2: "See the whole preview", step2Line: "The table, the totals and the differences in front of you, nothing saved and nothing charged.", step3: "Subscribe to export", step3Line: PAYMENT.online ? "Export and download open after a payment the server confirms." : "Export opens once you subscribe. Online buying is not open yet, so leave your name and number under Ask us to contact you, or message @dashio.sa on TikTok.", foot: "DASHIO. Every example on this page is synthetic data." },
    ur: { myWorkspace: "میرا ورک اسپیس", title: "داشیو اسٹور", platform: "کمپنیوں کے لیے داشیو پلیٹ فارم", companies: "کمپنیوں کے لیے", companiesTitle: "آپ کی کمپنی کے لیے مکمل پلیٹ فارم: داشیو اور تسلیم", companiesLine: "ٹھیکیداروں اور ڈیولپرز کے لیے پروجیکٹس، پورٹ فولیو، ڈیلیوریبلز اور بل، آپ کے پروجیکٹس کے مطابق قیمت کے ساتھ۔", companiesCta: "دیکھیں اور قیمت مانگیں", home: "ہوم", signIn: "سائن ان", lede: "ادائیگی سے پہلے آزمائیں: کچھ حل آپ کی اپنی فائل پڑھتے ہیں، اور کچھ ایک تیار مثال پر کھلتے ہیں جس کے اعداد آپ خود بدلتے ہیں۔", startTrial: "مفت شروع کریں", browse: "چنیں کیا کرنا ہے", trust1: "ہر کمپنی ڈیٹا بیس میں دوسروں سے الگ رکھی جاتی ہے", trust2: "ایکسپورٹ اور ڈاؤن لوڈ صرف سبسکرپشن کے بعد کھلتے ہیں", trust3: "ٹرائل کے لیے کارڈ نہیں اور کوئی کٹوتی نہیں", trust4: "ہر شخص کے لیے ہر ٹول کا ایک ٹرائل", trustLabel: "آپ کی ضمانتیں", kicker: "ڈیجیٹل نتائج کی فیکٹری", headline: "جو کام پورا دن لیتا ہے، منٹوں میں مکمل کریں۔", headlineSub: (fields: string[]) => `${fields.length > 1 ? `${fields.slice(0, -1).join("، ")} اور ${fields[fields.length - 1]}` : fields[0]} کے لیے آج ہی تیار نتائج۔`, field: { education: "تعلیم", business: "کاروبار", careers: "کیریئر", design: "ڈیزائن", automation: "آٹومیشن", engineering: "انجینئرنگ منصوبوں" }, whyTitle: "داشیو کیوں؟", why1: "تیز: پورے دن کے بجائے منٹوں میں نتیجہ۔", why2: "ملازم رکھنے سے سستا: صرف ضرورت کی ادائیگی، اور ادائیگی سے پہلے آزمائش۔", why3: "اس مارکیٹ کے لیے بنا: آپ کی فائلیں اور آپ کی مارکیٹ، عربی، انگریزی یا اردو میں۔", finalTitle: "ابھی شروع کریں، آزمائش مفت ہے", finalLine: "بغیر کارڈ ایک ہفتہ اپنی فائلوں پر آزمائیں، یا نمبر چھوڑیں ہم رابطہ کریں گے۔", freeTemplate: "مفت VAT انوائس جانچ ٹیمپلیٹ", askContact: "رابطے کی درخواست", fine: "کارڈ نہیں۔ جو حل آپ کی فائل پڑھتے ہیں انہیں اکاؤنٹ اور موبائل نمبر چاہیے۔", handsOn: "پہلے اور بعد: خود آزمائیں", handsOnLine: "جانچ سے پہلے اور بعد ایک مثالی انوائس۔ اعداد بدلیں اور دیکھیں فرق لکھنے سے پہلے کیسے پکڑا جاتا ہے۔", trialTitle: "آپ کی اپنی فائلوں پر ایک ہفتہ", clockCaption: "دن باقی، مثال", step1: "اپنے کام کی فائل اپ لوڈ کریں", step1Line: "جیسی ہے۔ ہفتہ پہلے درست نتیجے سے شروع ہوتا ہے، 25 فائلوں تک۔", step2: "پوری جھلک دیکھیں", step2Line: "جدول، مجموعے اور فرق آپ کے سامنے، بغیر محفوظ کیے اور بغیر کٹوتی۔", step3: "ایکسپورٹ کے لیے سبسکرائب کریں", step3Line: PAYMENT.online ? "ایکسپورٹ اور ڈاؤن لوڈ سرور کی تصدیق شدہ ادائیگی کے بعد کھلتے ہیں۔" : "ایکسپورٹ سبسکرپشن کے بعد کھلتا ہے۔ آن لائن خریداری ابھی نہیں کھلی، «رابطے کی درخواست» میں نام اور نمبر چھوڑیں یا TikTok پر ‎@dashio.sa کو پیغام بھیجیں۔", foot: "داشیو۔ اس صفحے کی تمام مثالیں فرضی ڈیٹا ہیں۔" },
  });
  const keep = (id: string) => { try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, id); } catch { /* no storage: the choice is only a convenience, the person picks again */ } };
  const actions: StoreActions = {
    tryTool: id => { keep(id); const open = toolStaticPath(id); if (open) { window.location.assign(open); return; } if (isAuthenticated) navigate(`/try/${toolSlug(id)}`); else startLogin(`/try/${toolSlug(id)}`); },
    choosePackage: id => { if (isCatalogProductCode(id)) keep(id); if (isAuthenticated) navigate("/workspace"); else startLogin(); },
    // a service is ordered from Support inside the account (as before): the visitor signs in first
    requestService: () => { if (isAuthenticated) navigate("/workspace"); else startLogin(); },
  };

  // the mobile bar appears once the first call to action has scrolled away, so the first screen never shows the same button twice
  useDropFirstPaint();
  // the other store page's code is fetched while the browser is idle, so opening an offer (or going back to the list) does not wait for it
  useEffect(() => {
    const fetchOther = () => { void import("./ProductDetail"); };
    const idle = (window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
    const handle = idle ? idle(fetchOther, { timeout: 3000 }) : window.setTimeout(fetchOther, 1500);
    return () => { if (!idle) window.clearTimeout(handle); };
  }, []);
  const [barShown, setBarShown] = useState(false);
  useEffect(() => {
    const onScroll = () => setBarShown(window.scrollY > 520);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // «الوردية الحية» (owner's choice, 2026-12-22, liveShift.css): navy night (owner's navy + teal, 22-12), the aqua only where the AI is working. TASLEEM's mark appears only beside its own
  // products, never in DASHIO's header.
  return (
    <DirectionProvider direction="a">
      <main className="store-live min-h-screen">
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><Link href="/for-companies" className="sl-btn sl-btn-ghost" data-cta="for-companies">{t.companies}</Link><LanguageToggle dark />{isAuthenticated ? <Link href="/workspace" className="sl-btn sl-btn-ghost" data-cta="my-workspace">{t.myWorkspace}</Link> : <Button variant="secondary" onClick={() => startLogin()}>{t.signIn}</Button>}</div>
        </div></header>
        <section className="sl-hero" data-section="hero"><div className="sl-wrap">
          <div>
            <div className="sl-kicker"><span className="sl-pulse" aria-hidden="true" />{t.kicker}</div>
            <StoreTitle className="sl-sub" style={{ margin: "0 0 14px" }}>{t.title}</StoreTitle>
            <p className="sl-h1"><span className="sl-h1-main">{t.headline}</span><span className="sl-h1-sub">{t.headlineSub(READY_FIELDS.map(id => t.field[id]))}</span></p>
            <p className="sl-lead">{t.lede}</p>
            <div className="sl-ctas">
              <button type="button" className="sl-btn sl-btn-main" data-cta="hero-trial" onClick={() => actions.tryTool("ZERO_DATA_ENTRY")}>{t.startTrial}</button>
              <a href="#store-needs" className="sl-btn sl-btn-ghost" data-cta="hero-browse">{t.browse}</a>
            </div>
            <p className="sl-fine">{t.fine}</p>
          </div>
          <LiveStage />
        </div></section>
        <div className="sl-wrap">
          <StoreOffers actions={actions} />
          <section id="store-hands-on" className="sl-sec" aria-label={t.handsOn} data-section="proof" style={{ paddingTop: 0 }}>
            <div className="sl-sec-hd"><div><h2 className="sl-h2">{t.handsOn}</h2><p className="sl-h2-line">{t.handsOnLine}</p></div></div>
            <ZeroDataEntryExample />
          </section>
          <section className="sl-sec" aria-label={t.whyTitle} data-section="why" style={{ paddingTop: 0 }}>
            <h2 className="sl-h2">{t.whyTitle}</h2>
            <ul className="sl-facts" style={{ marginTop: 16 }}>
              {[t.why1, t.why2, t.why3].map(line => (
                <li key={line}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{line}</span></li>
              ))}
            </ul>
          </section>
          <section className="sl-panel" data-section="companies" aria-label={t.companiesTitle} style={{ marginBottom: 40 }}><h2 className="sl-h2" style={{ fontSize: "clamp(24px,2.4vw,32px)" }}>{t.companiesTitle}</h2><p className="sl-h2-line">{t.companiesLine}</p><div className="sl-ctas"><Link href="/for-companies" className="sl-btn sl-btn-main" data-cta="companies-band">{t.companiesCta}</Link></div></section>
        </div>
        <section className="sl-sec sl-trial" aria-label={t.finalTitle} data-section="trial"><div className="sl-wrap">
          {/* no example countdown here (coordinator, 2026-12-23: «5 أيام متبقية، مثال» read as pressure); a clock shows only inside a real trial */}
          <div style={{ gridColumn: "1 / -1", maxWidth: 820 }}>
            <h2 className="sl-h2">{t.finalTitle}</h2>
            <p className="sl-h2-line">{t.finalLine}</p>
            <ol className="sl-steps">
              {[[t.step1, t.step1Line], [t.step2, t.step2Line], [t.step3, t.step3Line]].map(([title, line], index) => <li key={title}><div><b>{title}</b><span data-payment={index === 2 ? (PAYMENT.online ? "online" : "on_request") : undefined}>{line}</span></div></li>)}
            </ol>
            <div className="sl-ctas"><button type="button" className="sl-btn sl-btn-main" onClick={() => actions.tryTool("ZERO_DATA_ENTRY")}>{t.startTrial}</button><Link href="/free/vat-invoice-check" className="sl-btn sl-btn-ghost" data-cta="hero-free-template">{t.freeTemplate}</Link></div>
          </div>
        </div></section>
        <div className="sl-wrap"><section id="store-lead" className="sl-sec" data-section="lead"><LeadForm product="STORE" /></section><ComingLater /></div>
        <footer className="sl-foot"><div className="sl-wrap">{t.foot} <Link href="/dashio" data-cta="platform-page">{t.platform}</Link> · <PoliciesLink /></div></footer>
        <div className="sl-mbar" data-shown={barShown ? "" : undefined}><button type="button" className="sl-btn sl-btn-main" onClick={() => actions.tryTool("ZERO_DATA_ENTRY")}>{t.startTrial}</button></div>
      </main>
    </DirectionProvider>
  );
}
