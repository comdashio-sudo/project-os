import { formatNumber } from "@/components/ds/format";
import { ClosingSample } from "@/components/store/ClosingSample";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { StoreTitle } from "@/components/store/LiveStage";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { OrderHow, ServicePriceTop } from "@/components/store/ServicePriceTop";
import { ServiceGroups } from "@/components/store/ServicesSection";
import { serviceWords } from "@/components/store/serviceWords";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CLOSING_REPORT, CLOSING_RUN, CLOSING_SCOPE } from "@shared/storeClosingSample";
import { SAMPLE_PATHS, serviceById, serviceGroupPath, SERVICES_PATH, type ServiceSpeed } from "@shared/storeServices";
import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import { Frame, HowAndTerms, ServiceItem, useAnchor, usePageWords } from "./Services";
import "@/components/store/docsSample.css";

// «إغلاق الفروع في تقرير واحد» on a page of its own (owner, 2026-12-26: «انهي الخدمات كلها ايضاً وجرب كل ما يتم انهاءه»): the visitor presses a figure and sees the line it came from,
// meets the file that is held back, opens the report itself, then orders. It is sold as the approved «one workflow automated», at its two approved speeds.

const ID = "SMALL_AUTOMATION", PATH = SAMPLE_PATHS.BRANCH_CLOSING, SERVICE = serviceById(ID)!;

export default function ServiceBranchClosing() {
  const { language } = useLanguage();
  const page = usePageWords(), words = serviceWords(language);
  const n = formatNumber;
  const t = pickLanguage(language, {
    ar: { title: "كل فروعك في تقرير واحد، وكل رقم بمصدره", lead: "يرسل كل فرع أرقام المساء بطريقته: ملف Excel أو CSV أو رسالة. يقرؤها البرنامج على كمبيوترك، ويجهّز ملفاً واحداً، ويوقف الملف الذي يناقض نفسه بدل أن يخمّن. في هذا المثال كشف 185 ريالاً ناقصة و500 زائدة قبل اعتماد الإغلاق.", open: "افتح التقرير نفسه (Excel)",
      file: "ما الذي تستلمه", sheets: [["البرنامج لفروعك", "حتى أربعة أشكال ملفات، على كمبيوتر واحد عندك بنظام ويندوز. لا تصلنا أرقامك اليومية."], ["مطابقة قبل أن تبدأ", "نشغّله على عشرة أيام سابقة من ملفاتك، ونقارنه بتقاريرك التي عملتها بيدك."], ["دليل من صفحة واحدة", "أين تضع الملفات كل مساء، وماذا تفعل حين يوقف ملفاً."]],
      facts: ["ليلة مبيعات طابقت كلها على ويندوز 11", "ملف جرّبناه، أغلبها أفسدناه عمداً", "رقم خاطئ دخل التقرير"], daily: "ما يبقى عليك كل مساء: تحفظ ما أرسلته الفروع في مجلد واحد. البرنامج لا يدخل إلى واتساب، ولا يقرأ الصور ولا الملفات الممسوحة ضوئياً.",
      honest: "جرّبناه على ملفات مختلقة، وعلى ويندوز 11 وويندوز سيرفر 2025، ولم نجرّبه بعد عند عميل، ولا على كمبيوتر فيه برنامج Excel. الشكل الذي لم نتفق عليه يُوقف حتى نضيفه. والمتابعة الشهرية اختيارية، تبدأ حين تطلبها، بـ99 ريالاً شهرياً قبل الضريبة، و113.85 ريالاً شاملة.", price: "السعر والمدة", under: "تُطلب هذه الخدمة باسم «أتمتة سير عمل واحد».", back: "خدمات الذكاء الاصطناعي" },
    en: { title: "Every branch in one report, every figure with its source", lead: "Each branch sends its evening figures its own way: an Excel file, a CSV or a message. The program reads them on your computer, prepares one file, and holds back a file that contradicts itself instead of guessing. In this sample it caught SAR 185 missing and SAR 500 too many before the closing was approved.", open: "Open the report itself (Excel, Arabic)",
      file: "What you receive", sheets: [["The program for your branches", "Up to four file layouts, on one Windows computer of yours. Your daily figures do not reach us."], ["Matched before you start", "We run it on ten past days of your files and compare it with the reports you made by hand."], ["A one-page guide", "Where to put the files each evening, and what to do when it holds one back."]],
      facts: ["evenings of sales, all matched on Windows 11", "files tried, most damaged on purpose", "wrong figures let into a report"], daily: "What is left for you each evening: save what the branches sent into one folder. The program does not enter WhatsApp, and does not read pictures or scanned files.",
      honest: "We tried it on made-up files, on Windows 11 and Windows Server 2025, and not yet at a customer's, nor on a computer with Excel on it. A layout we have not agreed on is held until we add it. Monthly follow-up is optional and starts when you ask for it, at SAR 99 a month before VAT, 113.85 with it.", price: "Price and time", under: "You order it under the name “One workflow automated”.", back: "AI services" },
    ur: { title: "تمام شاخیں ایک رپورٹ میں، ہر عدد اپنے ماخذ کے ساتھ", lead: "ہر شاخ شام کے اعداد اپنے طریقے سے بھیجتی ہے: Excel فائل، CSV یا پیغام۔ پروگرام انہیں آپ کے کمپیوٹر پر پڑھتا ہے، ایک فائل تیار کرتا ہے، اور خود سے ٹکرانے والی فائل کو اندازے کے بجائے روک لیتا ہے۔ اس نمونے میں اس نے کلوزنگ منظور ہونے سے پہلے 185 ریال کم اور 500 ریال زائد پکڑے۔", open: "اصل رپورٹ کھولیں (Excel، عربی)",
      file: "آپ کو کیا ملتا ہے", sheets: [["آپ کی شاخوں کا پروگرام", "فائلوں کی چار شکلوں تک، آپ کے ایک ونڈوز کمپیوٹر پر۔ آپ کے روزانہ اعداد ہم تک نہیں پہنچتے۔"], ["شروع سے پہلے ملایا ہوا", "ہم اسے آپ کی فائلوں کے پچھلے دس دنوں پر چلاتے اور آپ کی ہاتھ سے بنی رپورٹس سے ملاتے ہیں۔"], ["ایک صفحے کی رہنما", "ہر شام فائلیں کہاں رکھیں، اور کوئی فائل رکے تو کیا کریں۔"]],
      facts: ["شامیں، ونڈوز 11 پر سب مطابق", "فائلیں آزمائیں، زیادہ تر جان بوجھ کر خراب", "غلط اعداد رپورٹ میں آئے"], daily: "ہر شام آپ کا کام: شاخوں کی بھیجی چیزیں ایک فولڈر میں رکھیں۔ پروگرام واٹس ایپ میں داخل نہیں ہوتا، اور تصاویر یا اسکین شدہ فائلیں نہیں پڑھتا۔",
      honest: "ہم نے اسے فرضی فائلوں پر، ونڈوز 11 اور ونڈوز سرور 2025 پر آزمایا، ابھی کسی گاہک کے پاس نہیں، نہ ایسے کمپیوٹر پر جس میں Excel ہو۔ جس شکل پر اتفاق نہ ہو وہ شامل کرنے تک روکی جاتی ہے۔ ماہانہ دیکھ بھال اختیاری ہے اور آپ کے کہنے پر شروع ہوتی ہے، ٹیکس سے پہلے 99 ریال ماہانہ، اور ٹیکس سمیت 113.85۔", price: "قیمت اور مدت", under: "یہ سروس «ایک ورک فلو کی آٹومیشن» کے نام سے منگوائی جاتی ہے۔", back: "AI خدمات" },
  });
  const [chosen, setChosen] = useState<string | null>(ID);
  const [speed, setSpeed] = useState<ServiceSpeed>("normal");
  useDropFirstPaint();
  useAnchor(PATH);
  useEffect(() => { const before = document.title; document.title = `${t.title} | DASHIO`; return () => { document.title = before; }; }, [t.title]);
  usePageSeo(language, PATH);
  return (
    <Frame id="ai">
      <section className="sv-hero" data-section="service-hero"><div className="sl-wrap dx-hero bc-hero">
        <div>
          <nav className="sv-crumbs"><Link href="/products" data-cta="back-to-store">{page.store}</Link><Link href={SERVICES_PATH} data-cta="all-services">{page.all}</Link><Link href={serviceGroupPath("ai")} data-cta="group">{t.back}</Link></nav>
          <StoreTitle className="sl-h1">{t.title}</StoreTitle>
          <ServicePriceTop services={[SERVICE]} own />
          <p className="sl-lead">{t.lead}</p>
          <div className="sl-ctas"><a href="#order" className="sl-btn sl-btn-main" data-cta="order-service">{page.orderThis}</a><a href={CLOSING_REPORT} download className="sl-btn sl-btn-ghost" data-cta="open-sample">{t.open}</a></div>
          <OrderHow services={[SERVICE]} />
        </div>
        <ClosingSample />
      </div></section>
      <section className="sl-sec" data-section="sample-file"><div className="sl-wrap">
        <dl className="dx-facts">{[CLOSING_RUN.evenings, CLOSING_RUN.tried, CLOSING_RUN.wrong].map((value, index) => <div key={index}><dt>{t.facts[index]}</dt><dd>{n(value)}</dd></div>)}</dl>
        <h2 className="sl-h2">{t.file}</h2>
        <ol className="dx-sheets">{t.sheets.map(([name, line]) => <li key={name}><b>{name}</b><span>{line}</span></li>)}</ol>
        <p className="dx-honest">{t.daily}</p>
        <p className="dx-honest">{t.honest}</p>
      </div></section>
      <section id="prices" className="sl-sec" style={{ paddingTop: 0 }} data-section="service-list"><div className="sl-wrap">
        <h2 className="sl-h2">{t.price}</h2>
        <p className="sl-sub">{t.under}</p>
        <div className="sv-list"><ServiceItem service={SERVICE} worked={false} scope={CLOSING_SCOPE} speed={speed} onSpeed={setSpeed} onOrder={() => setChosen(ID)} /></div>
      </div></section>
      <HowAndTerms />
      <div className="sl-wrap"><section id="order" className="sv-order" data-section="order"><ServiceOrderForm service={chosen} onService={setChosen} speed={speed} onSpeed={setSpeed} /></section></div>
      <section className="sl-sec" data-section="other-services"><div className="sl-wrap"><h2 className="sl-h2" style={{ marginBottom: 22 }}>{words.all}</h2><ServiceGroups except="ai" /></div></section>
      <footer className="sl-foot"><div className="sl-wrap">{page.foot} <PoliciesLink /></div></footer>
    </Frame>
  );
}
