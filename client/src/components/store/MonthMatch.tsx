import { FromPrice, useServiceRows } from "@/components/store/ServicesSection";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { SAMPLE_PATHS, serviceById, serviceHalalas } from "@shared/storeServices";
import React from "react";
import { Link } from "wouter";

/** The till, bank and delivery-app example of «one workflow automated» on /services/automation (coordinator, 2026-12-26). The figures are those of the report the tool made from
 *  a made-up restaurant's month. The buyer runs it in the browser and nothing is sent; we get one past month to set it up; it has not run on a real business's files, and the page says so. No hours saved are promised. */
export function MonthMatch({ onOrder }: { onOrder: () => void }) {
  const { language } = useLanguage();
  const rows = useServiceRows(), service = serviceById("SMALL_AUTOMATION")!;
  const t = pickLanguage(language, {
    ar: { title: "مطابقة الكاشير والبنك وتطبيق التوصيل كل شهر", what: "تضع ملفات الشهر الثلاثة، فيخرج تقرير واحد: هل وصل كل يوم مدى كاملاً؟ هل النقد المودع يساوي نقد الكاشير؟ هل طلبات التطبيق تساوي ما عندك؟ وكل فرق بتاريخه ومبلغه.", self: "تشغّلها بنفسك كل شهر على جهازك، بلا تثبيت، وملفات كل شهر تبقى عندك.", setup: "قبل التسليم ترسل لنا ملفات شهر سابق واحد لنضبطها على شكلها ونجرّبها عليه، ويمكنك إخفاء الأسماء.", honest: "الأرقام في الصورة لشهر مختلق لمطعم مختلق. ولم نجرّبها بعد على ملفات نشاط حقيقي.", price: "تُطلب ضمن خدمة", order: "اطلب أتمتة مثلها", other: "مثال آخر: فواتير مورديك في جدول واحد كل أسبوع", alt: "قبل وبعد: ملفات الكاشير والبنك وتطبيق التوصيل، والفروق التي كشفها التقرير" },
    en: { title: "Till, bank and delivery app, matched every month", what: "You put in the month's three files, and one report comes out. Did every card day arrive in full? Does the cash deposited equal the till's cash? Do the app's orders equal yours? Each gap comes with its date and amount.", self: "You run it yourself each month on your computer, with nothing to install, and each month's files stay with you.", setup: "Before we hand it over, you send us the files of one past month, so we can set it up for their layout and test it on them. You can hide the names.", honest: "The figures in the picture are a made-up month of a made-up restaurant. We have not yet tried it on a real business's files.", price: "Ordered as", order: "Order one like it", other: "Another example: your suppliers' invoices in one table every week", alt: "Before and after: the till, bank and delivery-app files, and the gaps the report found" },
    ur: { title: "کیش کاؤنٹر، بینک اور ڈیلیوری ایپ کا ہر ماہ ملاپ", what: "آپ مہینے کی تین فائلیں ڈالتے ہیں اور ایک رپورٹ نکلتی ہے: کیا کارڈ کا ہر دن پورا پہنچا؟ کیا جمع کرایا گیا نقد کاؤنٹر کے نقد کے برابر ہے؟ کیا ایپ کے آرڈر آپ کے برابر ہیں؟ ہر فرق اپنی تاریخ اور رقم کے ساتھ۔", self: "آپ اسے ہر ماہ اپنے کمپیوٹر پر خود چلاتے ہیں، کچھ انسٹال نہیں کرنا، اور ہر مہینے کی فائلیں آپ کے پاس رہتی ہیں۔", setup: "حوالے کرنے سے پہلے آپ ہمیں ایک گزشتہ مہینے کی فائلیں بھیجتے ہیں، تاکہ ہم اسے ان کی شکل پر سیٹ کریں اور ان پر آزمائیں۔ آپ نام چھپا سکتے ہیں۔", honest: "تصویر کے اعداد ایک فرضی ریستوران کے فرضی مہینے کے ہیں۔ ابھی کسی حقیقی کاروبار کی فائلوں پر نہیں آزمایا۔", price: "اس سروس کے تحت:", order: "ایسی آٹومیشن کا آرڈر دیں", other: "ایک اور مثال: سپلائرز کی انوائس ہر ہفتے ایک جدول میں", alt: "پہلے اور بعد: کاؤنٹر، بینک اور ڈیلیوری ایپ کی فائلیں، اور رپورٹ نے جو فرق پکڑے" },
  });
  return (
    <section id="month-match" className="sl-sec" data-section="month-match"><div className="sl-wrap sv-match">
      <div>
        <h2 className="sl-h2">{t.title}</h2>
        <p>{t.what}</p>
        <p>{t.self}</p>
        <p>{t.setup}</p>
        <p data-limits="">{t.honest}</p>
        <p className="sv-from" data-match-price="">{t.price} {language === "ar" ? `«${service.name.ar}»: ` : `“${service.name[language]}”: `}<FromPrice halalas={serviceHalalas(service, rows)} one /></p>
        <div className="sl-ctas"><a href="#order" className="sl-btn sl-btn-main" data-cta="order-match" onClick={onOrder}>{t.order}</a></div>
        <p className="sv-worked"><Link href={SAMPLE_PATHS.APPS_SCRIPT_TASK} data-cta="other-example">{t.other}</Link></p>
      </div>
      <img src={`/store/samples/before-after/month-match-${language === "ar" ? "ar" : "en"}.webp`} alt={t.alt} width={1080} height={1350} loading="lazy" decoding="async" />
    </div></section>
  );
}
