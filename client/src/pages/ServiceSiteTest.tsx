import { useDropFirstPaint } from "@/components/store/firstPaint";
import { StoreTitle } from "@/components/store/LiveStage";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { OrderHow, ServicePriceTop, ServiceQuoteTop } from "@/components/store/ServicePriceTop";
import { ServiceGroups } from "@/components/store/ServicesSection";
import { serviceWords } from "@/components/store/serviceWords";
import { SiteTestSample } from "@/components/store/SiteTestSample";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { aiServiceById, SAMPLE_PATHS, serviceById, serviceGroupPath, SERVICES_PATH, type ServiceSpeed } from "@shared/storeServices";
import { SITE_TEST_REPORT } from "@shared/storeSiteTestSample";
import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import { AiItem, Frame, HowAndTerms, ServiceItem, useAnchor, usePageWords } from "./Services";
import "@/components/store/docsSample.css";
import "@/components/store/siteTestSample.css";

// «اختبار موقعك أو تطبيقك» on a page of its own (owner, 2026-12-25: «جهّز لكل خدمة ومنتج نموذجاً حقيقياً، وتجربة واضحة، وصفحة احترافية»): the visitor turns five faults of
// our own store between before and after, opens five pages of the report, then asks for theirs.
// The price waits for the owner; until then the service is on quote. Once he approves it: a priced service SITE_TEST in STORE_SERVICES with its words in SERVICE_PAGES, and
// `from: ["SITE_TEST"]` on its row of LEAD_SERVICES. This page then shows its two speeds and prices by itself, and the form opens with it chosen.

const ID = "AI_SITE_TEST", PATH = SAMPLE_PATHS[ID], PRICED = serviceById("SITE_TEST");

export default function ServiceSiteTest() {
  const { language } = useLanguage();
  const page = usePageWords(), words = serviceWords(language);
  const t = pickLanguage(language, {
    ar: { title: "اعرف أين يتوقف المشتري في موقعك", lead: "نمشي في موقعك كما يمشي المشتري، على مقاس شاشة الجوال وعلى الكمبيوتر، ونسلّمك كل عيب بصورته، وخطوات إعادته، وما يكلفك، وإصلاحه المقترح.", open: "افتح نموذجاً من التقرير (PDF)",
      file: "ما في التقرير الذي تستلمه", sheets: [["الملخص", "صفحة واحدة: أين يتعثر المشتري، وكل العيوب مرتبة، وبأيها تبدأ."], ["كل عيب بصورته", "صورة معلّمة، وخطوات إعادته، وأثره على البيع، والإصلاح، ونص جاهز للنسخ حين يلزم."], ["حين تتعارض صفحتان", "جدول بما تقوله صفحاتك بشكل متناقض عن السعر والمدة والاسترداد، منقولاً بنصه."]],
      facts: ["صفحة قرأناها في متجرنا", "عيباً بصورته", "موضعاً تتعارض فيه صفحتان"], honest: "هذه نتيجة اختبار متجرنا نحن، ولا نعدك بالعدد نفسه في موقعك. نستعمل متصفحاً بمقاس شاشة الجوال، وليس جهازاً في اليد، ولا ندفع بمال حقيقي. والخدمة تسلّمك العيوب وإصلاحها المقترح، أما تنفيذ الإصلاح فنسعّره وحده.", price: "النطاق والسعر", foot: "داشيو. النموذج في هذه الصفحة نتيجة اختبار متجرنا نفسه.", back: "خدمات الذكاء الاصطناعي" },
    en: { title: "See where buyers stop on your site", lead: "We walk through your site the way a buyer does, at phone size and on a computer, and hand you every fault with its picture, the steps to repeat it, what it costs you and the fix we suggest.", open: "Open a sample of the report (PDF, Arabic)",
      file: "What is in the report you receive", sheets: [["The summary", "One page: where the buyer gets stuck, every fault in order, and which to start with."], ["Each fault with its picture", "A marked picture, the steps to repeat it, its effect on sales, the fix, and words ready to copy where they help."], ["Where two pages disagree", "A table of what your pages say against each other on price, time and refunds, quoted word for word."]],
      facts: ["pages read in our own store", "faults, each with its picture", "places where two pages disagree"], honest: "This is the result of testing our own store, and we do not promise the same number on yours. We use a browser at phone size, not a phone in the hand, and we pay with no real money. The service gives you the faults and the fixes we suggest; carrying out a fix is priced on its own.", price: "Scope and price", foot: "DASHIO. The sample on this page is the result of testing our own store.", back: "AI services" },
    ur: { title: "جانیں خریدار آپ کی سائٹ پر کہاں رکتا ہے", lead: "ہم آپ کی سائٹ میں خریدار کی طرح چلتے ہیں، موبائل اسکرین کے سائز پر اور کمپیوٹر پر، اور ہر خرابی تصویر، دہرانے کے مراحل، اس کے نقصان اور تجویز کردہ حل کے ساتھ دیتے ہیں۔", open: "رپورٹ کا نمونہ کھولیں (PDF، عربی)",
      file: "آپ کو ملنے والی رپورٹ میں کیا ہے", sheets: [["خلاصہ", "ایک صفحہ: خریدار کہاں اٹکتا ہے، تمام خرابیاں ترتیب سے، اور کس سے شروع کریں۔"], ["ہر خرابی تصویر کے ساتھ", "نشان زدہ تصویر، دہرانے کے مراحل، فروخت پر اثر، حل، اور جہاں ضروری ہو نقل کے لیے تیار متن۔"], ["جہاں دو صفحے ٹکراتے ہیں", "قیمت، مدت اور رقم کی واپسی پر آپ کے صفحوں کی متضاد باتوں کا جدول، لفظ بہ لفظ۔"]],
      facts: ["صفحے ہم نے اپنے اسٹور میں پڑھے", "خرابیاں، ہر ایک تصویر کے ساتھ", "جگہیں جہاں دو صفحے ٹکراتے ہیں"], honest: "یہ ہمارے اپنے اسٹور کی جانچ کا نتیجہ ہے، اور ہم آپ کی سائٹ پر اسی تعداد کا وعدہ نہیں کرتے۔ ہم موبائل کے سائز کا براؤزر استعمال کرتے ہیں، ہاتھ میں فون نہیں، اور اصل رقم سے ادائیگی نہیں کرتے۔ سروس آپ کو خرابیاں اور تجویز کردہ حل دیتی ہے، مرمت کی قیمت الگ ہے۔", price: "دائرہ اور قیمت", foot: "داشیو۔ اس صفحے کا نمونہ ہمارے اپنے اسٹور کی جانچ کا نتیجہ ہے۔", back: "AI خدمات" },
  });
  const [chosen, setChosen] = useState<string | null>(PRICED?.id ?? ID);
  const [speed, setSpeed] = useState<ServiceSpeed>("normal");
  useDropFirstPaint();
  useAnchor(PATH);
  useEffect(() => { const before = document.title; document.title = `${t.title} | DASHIO`; return () => { document.title = before; }; }, [t.title]);
  usePageSeo(language, PATH);
  return (
    <Frame id="ai">
      <section className="sv-hero" data-section="service-hero"><div className="sl-wrap dx-hero">
        <div>
          <nav className="sv-crumbs"><Link href="/products" data-cta="back-to-store">{page.store}</Link><Link href={SERVICES_PATH} data-cta="all-services">{page.all}</Link><Link href={serviceGroupPath("ai")} data-cta="group">{t.back}</Link></nav>
          <StoreTitle className="sl-h1">{t.title}</StoreTitle>
          {PRICED ? <ServicePriceTop services={[PRICED]} own /> : <ServiceQuoteTop service={ID} />}
          <p className="sl-lead">{t.lead}</p>
          <div className="sl-ctas"><a href="#order" className="sl-btn sl-btn-main" data-cta="order-service">{page.orderThis}</a><a href={SITE_TEST_REPORT.path} target="_blank" rel="noopener" className="sl-btn sl-btn-ghost" data-cta="open-sample">{t.open}</a></div>
          <OrderHow files={false} />
        </div>
        <SiteTestSample />
      </div></section>
      <section className="sl-sec" data-section="sample-file"><div className="sl-wrap">
        <dl className="dx-facts">{[SITE_TEST_REPORT.pages, SITE_TEST_REPORT.faults, SITE_TEST_REPORT.conflicts].map((value, index) => <div key={index}><dt>{t.facts[index]}</dt><dd>{value}</dd></div>)}</dl>
        <h2 className="sl-h2">{t.file}</h2>
        <ol className="dx-sheets">{t.sheets.map(([name, line]) => <li key={name}><b>{name}</b><span>{line}</span></li>)}</ol>
        <p className="dx-honest">{t.honest}</p>
      </div></section>
      <section id="prices" className="sl-sec" style={{ paddingTop: 0 }} data-section="service-list"><div className="sl-wrap">
        <h2 className="sl-h2">{t.price}</h2>
        <div className="sv-list">{PRICED ? <ServiceItem service={PRICED} worked={false} speed={speed} onSpeed={setSpeed} onOrder={() => setChosen(PRICED.id)} /> : <AiItem service={aiServiceById(ID)!} worked={false} onOrder={() => setChosen(ID)} />}</div>
      </div></section>
      <HowAndTerms />
      <div className="sl-wrap"><section id="order" className="sv-order" data-section="order"><ServiceOrderForm service={chosen} onService={setChosen} speed={speed} onSpeed={setSpeed} /></section></div>
      <section className="sl-sec" data-section="other-services"><div className="sl-wrap"><h2 className="sl-h2" style={{ marginBottom: 22 }}>{words.all}</h2><ServiceGroups except="ai" /></div></section>
      <footer className="sl-foot"><div className="sl-wrap">{t.foot} <PoliciesLink /></div></footer>
    </Frame>
  );
}
