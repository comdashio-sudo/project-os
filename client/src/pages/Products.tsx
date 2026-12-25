import { LanguageToggle } from "@/components/LanguageToggle";
import { StoreAccountButton } from "@/components/store/StoreAccountButton";
import { Button, DirectionProvider } from "@/components/ds";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CHOSEN_PRODUCT_KEY, isCatalogProductCode } from "@shared/productCatalog";
import { toolSlug, toolStaticPath } from "@shared/storeCatalog";
import { PAYMENT } from "@shared/storeMarketing";
import React, { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { LeadForm } from "@/components/store/LeadForm";
import { StoreOffers, type StoreActions } from "@/components/store/StoreOffers";
import "./Products.store.css";
import "@/components/store/liveShift.css";
import { StoreTitle } from "@/components/store/LiveStage";
<<<<<<< HEAD
=======
import { ServicesLink, ServicesSection } from "@/components/store/ServicesSection";
import { serviceWords } from "@/components/store/serviceWords";
>>>>>>> fix/store-first-screen-still
import { StoreWindow, WINDOW_CLOSED } from "@/components/store/StoreWindow";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";

// Owner's orders D121 / D125 / D126, the «live shift» design of 2026-12-22, and P0 of 2026-12-22 (the store from the customer's side): one store for DASHIO
// and TASLEEM, without merging their accounts, arranged by what the customer needs, then by role and sector (components/store/StoreOffers.tsx, the words in
// shared/storeMarketing.ts). Prices come from the server; what anyone may open is decided by the servers, never by this page.
// The hero names only the sections that sell today; a section that opens (soon removed in shared/storeMarketing.ts) joins the line by itself.

export default function Products() {
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const t = pickLanguage(language, {
    ar: { proof: ["يكشف الخطأ ويقول أين", "كل رقم يدلّك على خانته"], storeTitle: "متجر داشيو: موظفون رقميون ينجزون شغلك", windowLede: "لأصحاب المحلات ومحاسبيهم: أدوات تراها تعمل الآن على أمثلة. فاتورة يُكشف خطؤها، ومبيعات تصير داشبورد، وربحك بعد كل التكاليف.", openLede: "لأصحاب المحلات ومحاسبيهم: تعطيه ملفاً أو بضعة أرقام فيسلّمك نتيجة جاهزة، ولكل أداة مثال تجرّبه قبل أن تدفع.", watch: "شاهد كيف يكشف خطأ الفاتورة", seeExamples: "شاهد الأمثلة", leaveNumber: "اترك رقمك", myWorkspace: "مساحة عملي", title: "متجر داشيو", platform: "منصة داشيو للشركات", companies: "للشركات", companiesTitle: "لشركتك منصة كاملة: داشيو وتسليم", companiesLine: "إدارة المشاريع والمحفظة والتسليمات والمستخلصات لشركة المقاولات والتطوير، بعرض سعر على قدر مشاريعك وعرض توضيحي على بياناتك.", companiesCta: "اطّلع واطلب عرض سعر", home: "الصفحة الرئيسية", signIn: "تسجيل الدخول", lede: "شاهد كل أداة على مثال جاهز قبل أن تدفع، واترك رقمك لنفتح لك التجربة على ملفك حين تنتهي مراجعة دقتها.", startTrial: "ابدأ مجاناً", browse: "اختر ما تريد إنجازه", trust1: "كل شركة معزولة عن غيرها في قاعدة البيانات", trust2: "التصدير والتنزيل يُفتحان بعد الاشتراك فقط", trust3: "التجربة بلا بطاقة ولا خصم تلقائي", trust4: "تجربة واحدة لكل شخص لكل أداة", trustLabel: "ضماناتك", kicker: "مصنع النتائج الرقمية", headline: "أنجز في دقائق ما يأخذ منك يوماً كاملاً.", headlineSub: (fields: string[]) => `أمثلة جاهزة اليوم في ${fields.join(" و")}.`, field: { education: "التعليم", business: "الأعمال", careers: "الوظائف", design: "التصميم", automation: "الأتمتة", engineering: "المشاريع الهندسية" }, whyTitle: "لماذا داشيو؟", why1: "أسرع: النتيجة في دقائق بدل يوم عمل كامل.", why2: "أوفر من التوظيف: تدفع لما تحتاجه فقط، وترى المثال قبل أن تدفع.", why3: "بالعربية أولاً: مصمّم لملفاتك وسوقك ولغتك.", finalTitle: "ابدأ بالمثال، ونخبرك حين تُفتح التجربة على ملفك", finalLine: "كل أداة هنا تفتح على مثال جاهز. التجربة على ملفك تُفتح بعد أن تجتاز الأداة مراجعة الدقة على ملفات حقيقية، فاترك رقمك ونخبرك.", freeTemplate: "قالب فحص الفاتورة الضريبية مجاناً", askContact: "اطلب تواصلاً", fine: "الأمثلة مفتوحة بلا تسجيل ولا بطاقة، وكلها بيانات اصطناعية.", handsOn: "قبل وبعد: جرّبها بيدك", handsOnLine: "فاتورة مثال قبل المراجعة وبعدها. غيّر الأرقام وشاهد كيف يُكتشف الفرق قبل أن يُكتب.", trialTitle: "أسبوع على ملفاتك أنت", clockCaption: "أيام متبقية، مثال", step1: "افتح مثال الأداة", step1Line: "بيانات اصطناعية، بلا تسجيل ولا بطاقة.", step2: "اترك رقمك", step2Line: "نتواصل معك على واتساب أو بالاتصال.", step3: "جرّب على ملفك حين تُفتح", step3Line: PAYMENT.online ? "التصدير والتنزيل يُفتحان بعد دفع يتحقق منه الخادم." : "التصدير يُفتح بعد الاشتراك. الشراء الإلكتروني لم يُفتح بعد، فاترك اسمك ورقمك في «اطلب تواصلاً» ونتواصل معك، أو راسلنا على TikTok ‎@dashio.sa.", foot: "داشيو. كل الأمثلة في هذه الصفحة بيانات اصطناعية." },
    en: { proof: ["Catches the error and says where", "Every figure points to its cell"], storeTitle: "The DASHIO store: digital employees that get your work done", windowLede: "For shop owners and their accountants: tools you can watch at work now, on examples. An invoice's error caught, sales turned into a dashboard, your profit after every cost.", openLede: "For shop owners and their accountants: give it a file or a few numbers and get a finished result, and every tool has a worked example to try before you pay.", watch: "Watch it catch an invoice error", seeExamples: "See the examples", leaveNumber: "Leave your number", myWorkspace: "My workspace", title: "DASHIO store", platform: "The DASHIO platform for companies", companies: "For companies", companiesTitle: "A full platform for your company: DASHIO and TASLEEM", companiesLine: "Projects, portfolio, deliverables and valuations for contractors and developers, with a quote sized to your projects and a demo on your data.", companiesCta: "See it and request a quote", home: "Home", signIn: "Sign in", lede: "See each tool on a ready example before you pay, and leave your number so we open the trial on your own file once its accuracy check is done.", startTrial: "Start free", browse: "Choose what to get done", trust1: "Each company is kept apart from the others in the database", trust2: "Export and download open only after you subscribe", trust3: "The trial needs no card and charges nothing", trust4: "One trial per person per tool", trustLabel: "What you can count on", kicker: "The digital results factory", headline: "Get done in minutes what takes you a whole day.", headlineSub: (fields: string[]) => `Ready examples today for ${fields.length > 1 ? `${fields.slice(0, -1).join(", ")} and ${fields[fields.length - 1]}` : fields[0]}.`, field: { education: "education", business: "business", careers: "careers", design: "design", automation: "automation", engineering: "engineering projects" }, whyTitle: "Why DASHIO?", why1: "Faster: the result in minutes instead of a full working day.", why2: "Cheaper than hiring: pay only for what you need, and see the example before you pay.", why3: "Made for this market: your files and your market, in Arabic, English or Urdu.", finalTitle: "Start with the example, and we tell you when the trial on your file opens", finalLine: "Every tool here opens on a ready example. The trial on your own file opens once the tool passes its accuracy check on real files, so leave your number and we will tell you.", freeTemplate: "Free VAT invoice check template", askContact: "Ask us to contact you", fine: "The examples are open with no sign-up and no card, and all of them are made-up data.", handsOn: "Before and after: try it yourself", handsOnLine: "A sample invoice before and after the check. Change the figures and watch the difference caught before it is typed.", trialTitle: "A week on your own files", clockCaption: "days left, example", step1: "Open the tool's example", step1Line: "Made-up data, no sign-up, no card.", step2: "Leave your number", step2Line: "We contact you on WhatsApp or by phone.", step3: "Try it on your file once it opens", step3Line: PAYMENT.online ? "Export and download open after a payment the server confirms." : "Export opens once you subscribe. Online buying is not open yet, so leave your name and number under Ask us to contact you, or message @dashio.sa on TikTok.", foot: "DASHIO. Every example on this page is synthetic data." },
    ur: { proof: ["غلطی پکڑتا ہے اور بتاتا ہے کہاں", "ہر عدد اپنے خانے کی طرف لے جاتا ہے"], storeTitle: "داشیو اسٹور: ڈیجیٹل ملازم جو آپ کا کام کرتے ہیں", windowLede: "دکان داروں اور ان کے اکاؤنٹنٹس کے لیے: ٹولز جنہیں آپ ابھی مثالوں پر کام کرتے دیکھ سکتے ہیں۔ انوائس کی غلطی پکڑی گئی، سیلز ڈیش بورڈ بنی، اور سب لاگتوں کے بعد آپ کا منافع۔", openLede: "دکان داروں اور ان کے اکاؤنٹنٹس کے لیے: اسے فائل یا چند رقمیں دیں اور تیار نتیجہ لیں، اور ہر ٹول کی ایک مثال ہے جو آپ ادائیگی سے پہلے آزما سکتے ہیں۔", watch: "دیکھیں یہ انوائس کی غلطی کیسے پکڑتا ہے", seeExamples: "مثالیں دیکھیں", leaveNumber: "اپنا نمبر چھوڑیں", myWorkspace: "میرا ورک اسپیس", title: "داشیو اسٹور", platform: "کمپنیوں کے لیے داشیو پلیٹ فارم", companies: "کمپنیوں کے لیے", companiesTitle: "آپ کی کمپنی کے لیے مکمل پلیٹ فارم: داشیو اور تسلیم", companiesLine: "ٹھیکیداروں اور ڈیولپرز کے لیے پروجیکٹس، پورٹ فولیو، ڈیلیوریبلز اور بل، آپ کے پروجیکٹس کے مطابق قیمت کے ساتھ۔", companiesCta: "دیکھیں اور قیمت مانگیں", home: "ہوم", signIn: "سائن ان", lede: "ادائیگی سے پہلے ہر ٹول کو تیار مثال پر دیکھیں، اور اپنا نمبر چھوڑیں تاکہ درستگی کی جانچ مکمل ہونے پر ہم آپ کی فائل پر ٹرائل کھولیں۔", startTrial: "مفت شروع کریں", browse: "چنیں کیا کرنا ہے", trust1: "ہر کمپنی ڈیٹا بیس میں دوسروں سے الگ رکھی جاتی ہے", trust2: "ایکسپورٹ اور ڈاؤن لوڈ صرف سبسکرپشن کے بعد کھلتے ہیں", trust3: "ٹرائل کے لیے کارڈ نہیں اور کوئی کٹوتی نہیں", trust4: "ہر شخص کے لیے ہر ٹول کا ایک ٹرائل", trustLabel: "آپ کی ضمانتیں", kicker: "ڈیجیٹل نتائج کی فیکٹری", headline: "جو کام پورا دن لیتا ہے، منٹوں میں مکمل کریں۔", headlineSub: (fields: string[]) => `${fields.length > 1 ? `${fields.slice(0, -1).join("، ")} اور ${fields[fields.length - 1]}` : fields[0]} کے لیے آج ہی تیار مثالیں۔`, field: { education: "تعلیم", business: "کاروبار", careers: "کیریئر", design: "ڈیزائن", automation: "آٹومیشن", engineering: "انجینئرنگ منصوبوں" }, whyTitle: "داشیو کیوں؟", why1: "تیز: پورے دن کے بجائے منٹوں میں نتیجہ۔", why2: "ملازم رکھنے سے سستا: صرف ضرورت کی ادائیگی، اور ادائیگی سے پہلے مثال دیکھیں۔", why3: "اس مارکیٹ کے لیے بنا: آپ کی فائلیں اور آپ کی مارکیٹ، عربی، انگریزی یا اردو میں۔", finalTitle: "مثال سے شروع کریں، آپ کی فائل پر ٹرائل کھلنے پر ہم بتائیں گے", finalLine: "یہاں ہر ٹول تیار مثال پر کھلتا ہے۔ آپ کی فائل پر ٹرائل تب کھلے گا جب ٹول حقیقی فائلوں پر درستگی کی جانچ پاس کر لے، اس لیے اپنا نمبر چھوڑیں۔", freeTemplate: "مفت VAT انوائس جانچ ٹیمپلیٹ", askContact: "رابطے کی درخواست", fine: "مثالیں بغیر سائن اپ اور کارڈ کے کھلی ہیں، اور سب فرضی ڈیٹا ہیں۔", handsOn: "پہلے اور بعد: خود آزمائیں", handsOnLine: "جانچ سے پہلے اور بعد ایک مثالی انوائس۔ اعداد بدلیں اور دیکھیں فرق لکھنے سے پہلے کیسے پکڑا جاتا ہے۔", trialTitle: "آپ کی اپنی فائلوں پر ایک ہفتہ", clockCaption: "دن باقی، مثال", step1: "ٹول کی مثال کھولیں", step1Line: "فرضی ڈیٹا، بغیر سائن اپ اور کارڈ کے۔", step2: "اپنا نمبر چھوڑیں", step2Line: "ہم واٹس ایپ یا کال پر رابطہ کریں گے۔", step3: "کھلنے پر اپنی فائل پر آزمائیں", step3Line: PAYMENT.online ? "ایکسپورٹ اور ڈاؤن لوڈ سرور کی تصدیق شدہ ادائیگی کے بعد کھلتے ہیں۔" : "ایکسپورٹ سبسکرپشن کے بعد کھلتا ہے۔ آن لائن خریداری ابھی نہیں کھلی، «رابطے کی درخواست» میں نام اور نمبر چھوڑیں یا TikTok پر ‎@dashio.sa کو پیغام بھیجیں۔", foot: "داشیو۔ اس صفحے کی تمام مثالیں فرضی ڈیٹا ہیں۔" },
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
  // the tab's title and description in the visitor's language, from the page's own HTML (search words, shared/storeSeo.ts)
  usePageSeo(language);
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
          <div className="sl-actions"><Link href="/for-companies" className="sl-btn sl-btn-ghost" data-cta="for-companies">{t.companies}</Link><LanguageToggle dark /><StoreAccountButton myWorkspace={t.myWorkspace} signIn={t.signIn} /></div>
        </div></header>
        {/* owner's pick «نافذة حية» (2026-12-24 10:07): «متجر» in the title, who it is for, then one window over the three listed tools (StoreWindow) in
            place of the old two-column hero and the hands-on example; the first screen is drawn text with no wait on the app */}
        <section className="sl-hero sl-hero-window" data-section="hero"><div className="sl-wrap">
          <StoreTitle className="sl-h1 sl-h1-store">{t.storeTitle}</StoreTitle>
          <p className="sl-lead">{WINDOW_CLOSED ? t.windowLede : t.openLede}</p>
<<<<<<< HEAD
          <div className="sl-ctas sw-hero-cta"><a href="#store-window" className="sl-btn sl-btn-main" data-cta="hero-window">{t.watch}</a></div>
=======
          <ServicesLink />
          <div className="sl-ctas sw-hero-cta"><a href="#store-window" className="sl-btn sl-btn-main" data-cta="hero-window">{t.watch}</a><a href="#services" className="sl-btn sl-btn-ghost" data-cta="hero-services">{serviceWords(language).title}</a></div>
>>>>>>> fix/store-first-screen-still
          <ul className="sw-proof">{t.proof.map(line => <li key={line}>{line}</li>)}</ul>
          <StoreWindow />
        </div></section>
        {/* owner, 2026-12-24 («جهّز قسم الخدمات»): the done-for-you services, on a ground of their own between the window and the tools */}
        <ServicesSection />
        <div className="sl-wrap">
          <StoreOffers actions={actions} />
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
            <div className="sl-ctas"><a href="#store-lead" className="sl-btn sl-btn-main" data-cta="final-lead">{t.leaveNumber}</a><Link href="/free/vat-invoice-check" className="sl-btn sl-btn-ghost" data-cta="hero-free-template">{t.freeTemplate}</Link></div>
          </div>
        </div></section>
        <div className="sl-wrap"><section id="store-lead" className="sl-sec" data-section="lead"><LeadForm product="STORE" forTool /></section></div>
        <footer className="sl-foot"><div className="sl-wrap">{t.foot} <Link href="/dashio" data-cta="platform-page">{t.platform}</Link> · <PoliciesLink /></div></footer>
        <div className="sl-mbar" data-shown={barShown ? "" : undefined}><a href="#store-lead" className="sl-btn sl-btn-main" data-cta="bar-lead">{t.leaveNumber}</a></div>
      </main>
    </DirectionProvider>
  );
}
