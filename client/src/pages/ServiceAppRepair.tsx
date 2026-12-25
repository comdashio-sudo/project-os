import { useDropFirstPaint } from "@/components/store/firstPaint";
import { StoreTitle } from "@/components/store/LiveStage";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { AppRepairSample } from "@/components/store/AppRepairSample";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { OrderHow, ServicePriceTop, ServiceQuoteTop } from "@/components/store/ServicePriceTop";
import { ServiceGroups } from "@/components/store/ServicesSection";
import { serviceWords } from "@/components/store/serviceWords";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { aiServiceById, SAMPLE_PATHS, serviceById, serviceGroupPath, SERVICES_PATH, type ServiceSpeed } from "@shared/storeServices";
import { APP_REPAIR_REPORT } from "@shared/storeAppRepairSample";
import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import { AiItem, Frame, HowAndTerms, ServiceItem, useAnchor, usePageWords } from "./Services";
import "@/components/store/docsSample.css";
import "@/components/store/siteTestSample.css";

// «إصلاح تطبيق بُني بالذكاء ونشره» on a page of its own (owner, 2026-12-25: «والخدمات تصير جاهزة بالمستوى اللي اتفقنا عليه»): four complaints of shop owners before and
// after, what we do and the little that stays with the owner, then the form.
// The price waits for the owner; until then the service is on quote. Once he approves it: a priced service APP_REPAIR in STORE_SERVICES with its words in SERVICE_PAGES, and
// `from: ["APP_REPAIR"]` on its row of LEAD_SERVICES. This page then shows its two speeds and prices by itself, and the form opens with it chosen.

const ID = "AI_APP_REPAIR", PATH = SAMPLE_PATHS[ID], PRICED = serviceById("APP_REPAIR");

export default function ServiceAppRepair() {
  const { language } = useLanguage();
  const page = usePageWords(), words = serviceWords(language);
  const t = pickLanguage(language, {
    ar: { title: "تطبيقك يعمل عندك، ونجعله يعمل لعملائك", lead: "بنيت تطبيقاً بالذكاء الاصطناعي ثم توقف عند النشر، أو حين استعمله شخص ثانٍ؟ نصلحه، وننشره على استضافتك، وننقل بياناتك، ونفحصه أمامك.", open: "افتح قبل وبعد (PDF)",
      facts: ["جهازاً في النموذج نقلناها إلى سجل واحد", "فحصاً نجحت كلها على النسخة المنشورة", "أجهزة أو مبالغ ضاعت في النقل"],
      ours: "ما نفعله نحن", does: [["نجد السبب", "نشغّل تطبيقك كما يستعمله عميلك، ونعيد العطل قبل أن نلمس شيئاً."], ["نصلح وننشر", "على حساب الاستضافة الذي باسمك، وبالشكل الذي اعتدته."], ["ننقل بياناتك ونطابقها", "نجمع نسختين من التطبيق نفسه، ونقارن العدد والمجاميع قبل النقل وبعده."], ["نفحص النسخة المنشورة", "القائمة نفسها قبل الإصلاح وبعده، ومعها صور."], ["نسلّمك كل شيء", "الملفات كاملة، وورقة واحدة: كيف تدخل، وكيف تغيّر كلمة السر، ومن أين تأخذ نسخة من بياناتك."]],
      yours: "ما يبقى عليك", keeps: [["حساب استضافة باسمك", "تفتحه أنت وتدعونا إليه. لا نطلب كلمة سر، ونكتب لك كلفته الشهرية قبل أن توافق."], ["نسخة من بياناتك", "من كل جهاز يعمل عليه التطبيق، ونكتب لك أين تضغط."], ["كلمات السر الجديدة", "تختارها أنت وتكتبها في حسابك، ولا نراها."]],
      honest: "النموذجان لمحلين غير حقيقيين. فحصناهما في متصفح بمقاس شاشة الجوال، وليس على جهاز في اليد ولا على طابعة إيصالات. وإن ظهر أن الإصلاح أكبر من النطاق، نخبرك قبل البدء، فتوافق على سعر آخر أو تسترد مبلغك كاملاً.", price: "النطاق والسعر", foot: "داشيو. النماذج في هذه الصفحة لمحلين غير حقيقيين، وبياناتها مخترعة.", back: "خدمات الذكاء الاصطناعي" },
    en: { title: "Your app works for you. We make it work for your customers", lead: "You built an app with AI, and it stopped when you published it, or when a second person used it? We fix it, publish it on your hosting, move your data and check it in front of you.", open: "Open the before and after (PDF, Arabic)",
      facts: ["devices in the sample, moved into one record", "checks, all passed on the published version", "devices or amounts lost in the move"],
      ours: "What we do", does: [["Find the cause", "We run your app the way your customer does, and repeat the fault before we touch anything."], ["Fix and publish", "On the hosting account in your name, with the look you are used to."], ["Move your data and match it", "We join two copies of the same app's data and compare the count and the totals before and after."], ["Check the published version", "The same list before the repair and after it, with pictures."], ["Hand you everything", "All the files, and one page: how to sign in, how to change the password, and where to take a copy of your data."]],
      yours: "What stays with you", keeps: [["A hosting account in your name", "You open it and invite us. We ask for no password, and we write you its monthly cost before you agree."], ["A copy of your data", "From each device the app runs on. We write you where to press."], ["The new passwords", "You choose them and type them in your own account. We never see them."]],
      honest: "The two samples are for shops that are not real. We checked them in a browser at phone size, not on a phone in the hand or a receipt printer. If the repair turns out to be larger than the scope, we tell you before we start: you agree to another price or take back all of your money.", price: "Scope and price", foot: "DASHIO. The samples on this page are for two shops that are not real, with made-up data.", back: "AI services" },
    ur: { title: "ایپ آپ کے پاس چلتی ہے، ہم اسے گاہکوں کے لیے چلاتے ہیں", lead: "آپ نے AI سے ایپ بنائی، اور شائع کرتے ہی یا دوسرے شخص کے استعمال پر رک گئی؟ ہم اسے ٹھیک کرتے، آپ کی ہوسٹنگ پر شائع کرتے، ڈیٹا منتقل کرتے اور آپ کے سامنے جانچتے ہیں۔", open: "پہلے اور بعد کھولیں (PDF، عربی)",
      facts: ["نمونے کی ڈیوائسز ایک ریکارڈ میں منتقل", "جانچیں، سب شائع شدہ نسخے پر کامیاب", "ڈیوائسز یا رقوم جو منتقلی میں ضائع ہوئیں"],
      ours: "ہم کیا کرتے ہیں", does: [["وجہ ڈھونڈتے ہیں", "آپ کی ایپ گاہک کی طرح چلاتے ہیں، اور کچھ چھونے سے پہلے خرابی دہراتے ہیں۔"], ["مرمت اور اشاعت", "آپ کے نام کے ہوسٹنگ اکاؤنٹ پر، اسی شکل میں جس کے آپ عادی ہیں۔"], ["ڈیٹا کی منتقلی اور میل", "ایک ہی ایپ کی دو نقلیں ملاتے ہیں، اور تعداد اور مجموعے پہلے اور بعد میں ملاتے ہیں۔"], ["شائع شدہ نسخے کی جانچ", "مرمت سے پہلے اور بعد وہی فہرست، تصاویر کے ساتھ۔"], ["سب کچھ آپ کے حوالے", "تمام فائلیں، اور ایک صفحہ: لاگ اِن کیسے کریں، پاس ورڈ کیسے بدلیں، اور ڈیٹا کی نقل کہاں سے لیں۔"]],
      yours: "آپ کے ذمے کیا ہے", keeps: [["آپ کے نام ہوسٹنگ اکاؤنٹ", "آپ کھولتے ہیں اور ہمیں دعوت دیتے ہیں۔ ہم پاس ورڈ نہیں مانگتے، اور ماہانہ لاگت منظوری سے پہلے لکھ دیتے ہیں۔"], ["ڈیٹا کی نقل", "ہر اس ڈیوائس سے جس پر ایپ چلتی ہے۔ ہم لکھ دیتے ہیں کہاں دبانا ہے۔"], ["نئے پاس ورڈ", "آپ خود چنتے اور اپنے اکاؤنٹ میں لکھتے ہیں۔ ہم انہیں نہیں دیکھتے۔"]],
      honest: "دونوں نمونے فرضی دکانوں کے ہیں۔ ہم نے انہیں موبائل سائز کے براؤزر میں جانچا، ہاتھ کے فون یا رسید پرنٹر پر نہیں۔ اگر مرمت دائرے سے بڑی نکلے تو شروع کرنے سے پہلے بتاتے ہیں: آپ دوسری قیمت مانیں یا پوری رقم واپس لیں۔", price: "دائرہ اور قیمت", foot: "داشیو۔ اس صفحے کے نمونے دو فرضی دکانوں کے ہیں، ڈیٹا بھی فرضی ہے۔", back: "AI خدمات" },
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
          <div className="sl-ctas"><a href="#order" className="sl-btn sl-btn-main" data-cta="order-service">{page.orderThis}</a><a href={APP_REPAIR_REPORT.path} target="_blank" rel="noopener" className="sl-btn sl-btn-ghost" data-cta="open-sample">{t.open}</a></div>
          <OrderHow />
        </div>
        <AppRepairSample />
      </div></section>
      <section className="sl-sec" data-section="sample-file"><div className="sl-wrap">
        <dl className="dx-facts">{[APP_REPAIR_REPORT.devices, APP_REPAIR_REPORT.checks, APP_REPAIR_REPORT.lost].map((value, index) => <div key={index}><dt>{t.facts[index]}</dt><dd>{value}</dd></div>)}</dl>
        {([[t.ours, t.does], [t.yours, t.keeps]] as const).map(([title, items]) => <React.Fragment key={title}>
          <h2 className="sl-h2" style={{ marginTop: 34 }}>{title}</h2>
          <ol className="dx-sheets">{items.map(([name, line]) => <li key={name}><b>{name}</b><span>{line}</span></li>)}</ol>
        </React.Fragment>)}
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
