import { formatNumber } from "@/components/ds/format";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { StoreTitle } from "@/components/store/LiveStage";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { ReminderSample } from "@/components/store/ReminderSample";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { OrderHow, ServicePriceTop } from "@/components/store/ServicePriceTop";
import { ServiceGroups } from "@/components/store/ServicesSection";
import { SupplierInvoices } from "@/components/store/SupplierInvoices";
import { serviceWords } from "@/components/store/serviceWords";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { REMINDER_SAMPLE } from "@shared/storeReminderSample";
import { SAMPLE_PATHS, SERVICES_PATH, serviceById, type ServiceSpeed } from "@shared/storeServices";
import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import { Frame, HowAndTerms, ServiceItem, useAnchor, usePageWords } from "./Services";
import "@/components/store/docsSample.css";
import "@/components/store/dashboardSample.css";

// «أتمتة مهمة متكررة» on a page of its own (owner, 2026-12-25: «جهّز لكل خدمة ومنتج نموذجاً حقيقياً، وتجربة واضحة، وصفحة احترافية»): the visitor picks a morning and reads what
// the script sent, opens the register it read and the log it wrote, then orders one task or a whole workflow at the approved prices.

const ID = "APPS_SCRIPT_TASK", PATH = SAMPLE_PATHS[ID], SIZES = [ID, "SMALL_AUTOMATION"].map(id => serviceById(id)!);

export default function ServiceAutomation() {
  const { language } = useLanguage();
  const page = usePageWords(), words = serviceWords(language);
  const n = formatNumber;
  const t = pickLanguage(language, {
    ar: { title: "المهمة التي تعيدها كل يوم تنجز نفسها في موعدها", lead: "فواتير مورديك في ملف Excel واحد، أو تذكير من Google Sheets في موعده. وما يعمل في Google لم نشغّله بعد داخل حساب حقيقي، فنجرّبه على نسخة من ملفك قبل أن تستخدمه.", open: "افتح السجل الذي قرأه السكربت",
      file: "ما الذي تستلمه", sheets: [["السكربت في ملفك", "يعمل من حساب Google الخاص بك، ولا تحتاج برنامجاً جديداً."], ["سجل بما فعله", "كل رسالة خرجت مكتوبة بتاريخها، فلا يُرسل التذكير نفسه مرتين."], ["دليل من صفحة واحدة", "كيف تغيّر الموعد أو نص الرسالة، وكيف توقفه."]],
      facts: [n(REMINDER_SAMPLE.mornings), "صباح عمل شغّلناه فيها", n(REMINDER_SAMPLE.reminders), "تذكيراً كلها في موعدها", "4", "صفوف ناقصة تركها لصاحبها"], honest: "هذا المثال مهمة واحدة على بيانات مختلقة، شغّلناها على بدائل للبريد والجداول، ولم نشغّلها بعد داخل Google نفسه. عملك نجرّبه على نسخة من ملفك قبل أن يرسل شيئاً. ولحسابات Google حد يومي لعدد الرسائل، نراجعه معك قبل البدء.", price: "السعر والمدة", back: "الأتمتة والتطبيقات" },
    en: { title: "The job you repeat every day gets itself done on time", lead: "Your suppliers' invoices in one Excel file, or a reminder sent on time from Google Sheets. Google work has not yet run inside a real account, so we test it on a copy of your file before you use it.", open: "Open the register the script read",
      file: "What you receive", sheets: [["The script in your file", "It runs from your own Google account, with no new program to learn."], ["A log of what it did", "Every message is written down with its date, so no reminder is sent twice."], ["A one-page guide", "How to change the time or the message, and how to stop it."]],
      facts: [n(REMINDER_SAMPLE.mornings), "working mornings it ran", n(REMINDER_SAMPLE.reminders), "reminders, all on their day", "4", "incomplete rows left to their owner"], honest: "This example is one job on made-up data, run on stand-ins for mail and sheets. It has not yet run inside Google itself. We try yours on a copy of your file before it sends anything. Google accounts have a daily limit on messages, which we check with you before starting.", price: "Price and time", back: "Automation and apps" },
    ur: { title: "جو کام آپ روز دہراتے ہیں وہ اپنے وقت پر خود ہو جاتا ہے", lead: "آپ کے سپلائرز کی انوائس ایک Excel فائل میں، یا Google Sheets سے وقت پر یاد دہانی۔ Google کا کام ابھی کسی اصل اکاؤنٹ میں نہیں چلا، اس لیے استعمال سے پہلے آپ کی فائل کی نقل پر آزماتے ہیں۔", open: "وہ رجسٹر کھولیں جو اسکرپٹ نے پڑھا",
      file: "آپ کو کیا ملتا ہے", sheets: [["آپ کی فائل میں اسکرپٹ", "آپ کے اپنے Google اکاؤنٹ سے چلتا ہے، کوئی نیا پروگرام نہیں۔"], ["اس کے کام کا ریکارڈ", "ہر پیغام تاریخ کے ساتھ لکھا جاتا ہے، اس لیے ایک یاد دہانی دو بار نہیں جاتی۔"], ["ایک صفحے کی رہنما", "وقت یا پیغام کیسے بدلیں، اور اسے کیسے روکیں۔"]],
      facts: [n(REMINDER_SAMPLE.mornings), "کام کی صبحیں جن میں چلایا", n(REMINDER_SAMPLE.reminders), "یاد دہانیاں، سب اپنے دن پر", "4", "نامکمل قطاریں مالک پر چھوڑیں"], honest: "یہ مثال فرضی ڈیٹا پر ایک کام ہے، جو میل اور شیٹس کے متبادل پر چلایا گیا۔ ابھی خود Google کے اندر نہیں چلا۔ آپ کا کام کچھ بھیجنے سے پہلے آپ کی فائل کی نقل پر آزماتے ہیں۔ Google اکاؤنٹ میں روزانہ پیغامات کی حد ہوتی ہے، جو ہم شروع سے پہلے آپ کے ساتھ دیکھتے ہیں۔", price: "قیمت اور مدت", back: "آٹومیشن اور ایپس" },
  });
  const [chosen, setChosen] = useState<string | null>(ID);
  const [speed, setSpeed] = useState<ServiceSpeed>("normal");
  useDropFirstPaint();
  useAnchor(PATH);
  useEffect(() => { const before = document.title; document.title = `${t.title} | DASHIO`; return () => { document.title = before; }; }, [t.title]);
  usePageSeo(language, PATH);
  return (
    <Frame id="automation">
      <section className="sv-hero" data-section="service-hero"><div className="sl-wrap dx-hero">
        <div>
          <nav className="sv-crumbs"><Link href="/products" data-cta="back-to-store">{page.store}</Link><Link href={SERVICES_PATH} data-cta="all-services">{page.all}</Link><Link href={`${SERVICES_PATH}/automation`} data-cta="group">{t.back}</Link></nav>
          <StoreTitle className="sl-h1">{t.title}</StoreTitle>
          <ServicePriceTop services={SIZES} own />
          <p className="sl-lead">{t.lead}</p>
          <div className="sl-ctas"><a href="#order" className="sl-btn sl-btn-main" data-cta="order-service">{page.orderThis}</a><a href="/store/samples/invoice-register.xlsx" download className="sl-btn sl-btn-ghost" data-cta="open-sample">{t.open}</a></div>
          <OrderHow services={SIZES} />
        </div>
        <ReminderSample />
      </div></section>
      <SupplierInvoices onOrder={() => setChosen("SMALL_AUTOMATION")} />
      <section className="sl-sec" data-section="sample-file"><div className="sl-wrap">
        <dl className="dx-facts">{[0, 2, 4].map(index => <div key={index}><dt>{t.facts[index + 1]}</dt><dd>{t.facts[index]}</dd></div>)}</dl>
        <h2 className="sl-h2">{t.file}</h2>
        <ol className="dx-sheets">{t.sheets.map(([name, line]) => <li key={name}><b>{name}</b><span>{line}</span></li>)}</ol>
        <p className="dx-honest">{t.honest}</p>
      </div></section>
      <section id="prices" className="sl-sec" style={{ paddingTop: 0 }} data-section="service-list"><div className="sl-wrap">
        <h2 className="sl-h2">{t.price}</h2>
        <div className="sv-list">{SIZES.map(service => <ServiceItem key={service.id} service={service} worked={false} speed={speed} onSpeed={setSpeed} onOrder={() => setChosen(service.id)} />)}</div>
      </div></section>
      <HowAndTerms />
      <div className="sl-wrap"><section id="order" className="sv-order" data-section="order"><ServiceOrderForm service={chosen} onService={setChosen} speed={speed} onSpeed={setSpeed} /></section></div>
      <section className="sl-sec" data-section="other-services"><div className="sl-wrap"><h2 className="sl-h2" style={{ marginBottom: 22 }}>{words.all}</h2><ServiceGroups except="automation" /></div></section>
      <footer className="sl-foot"><div className="sl-wrap">{page.foot} <PoliciesLink /></div></footer>
    </Frame>
  );
}
