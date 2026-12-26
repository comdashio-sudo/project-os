import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { SAMPLE_PATHS } from "@shared/storeServices";
import React from "react";
import { Link } from "wouter";

// The first example on the automation page (coordinator, 2026-12-26): a week of suppliers' PDF invoices becomes one workbook. The figures are those of the program's own report
// on 41 made-up files (`supplier-invoices-report.xlsx`). No time or hours are promised. It reads digital PDFs only, and it has not run on a real supplier's invoice or on Windows:
// the page says both. The branches' closing is the second example, linked once its page exists.
export function SupplierInvoices({ onOrder }: { onOrder: () => void }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "فواتير مورديك في جدول واحد كل أسبوع", what: "مثال على ملفات مختلقة: 41 فاتورة PDF من أربعة موردين، وكل مورد بشكل. خرج منها ملف Excel فيه 39 فاتورة و207 بنود، وصفحته الأولى تقول ما يحتاج نظرك: فاتورة وصلت مرتين، وسعر فوق المتفق عليه، وفاتورة أوقفها لأن مجموعها أكبر من سطورها. وضعنا هذه الأخطاء بأنفسنا لنختبره.", check: "وفي فحص آخر على ملفات مختلقة أيضاً، قرأ 240 فاتورة كلها بلا رقم خاطئ، وأوقف 42 ملفاً عُدّلت لتخدعه.",
      fits: "تناسبك من نحو 70 فاتورة PDF في الأسبوع. وإن كانت أقل فهذه الخدمة تكفيك، وتدفع لها مرة واحدة:", docs: "تحويل المستندات إلى Excel", setup: "قبل أن تستخدمها، نضبط شكل فاتورة كل مورد لديك ونختبره على فواتيرك السابقة.", honest: "تقرأ ملفات PDF الرقمية، لا الورق المصوّر. ولم نجرّبها بعد على فاتورة مورد حقيقي ولا على ويندوز.",
      order: "اطلب أتمتة مثلها", open: "افتح التقرير الناتج", second: "مثال ثانٍ: إغلاق الفروع في تقرير واحد", alt: "قبل وبعد: فواتير أربعة موردين، وما كشفه ملف Excel الناتج" },
    en: { title: "Your suppliers' invoices in one table every week", what: "An example on made-up files: 41 PDF invoices from four suppliers, each with its own layout. They became one Excel file of 39 invoices and 207 lines, and its first sheet says what needs your eye: an invoice that came twice, a price above the agreed one, and an invoice held because its total is more than its lines. We put those faults there ourselves to test it.", check: "In another check, also on made-up files, it read all 240 invoices with no wrong figure, and held 42 files altered to mislead it.",
      fits: "It suits you from about 70 PDF invoices a week. If you get fewer, this service is enough, and you pay for it once:", docs: "Documents to Excel", setup: "Before you use it, we set up each of your suppliers' invoice layouts and test it on your own past invoices.", honest: "It reads digital PDF files, not photographed paper. We have not yet tried it on a real supplier's invoice or on Windows.",
      order: "Order one like it", open: "Open the finished report (Arabic)", second: "A second example: every branch's closing in one report", alt: "Before and after: four suppliers' invoices, and what the finished Excel file found" },
    ur: { title: "آپ کے سپلائرز کی انوائس ہر ہفتے ایک جدول میں", what: "فرضی فائلوں پر مثال: چار سپلائرز کی 41 PDF انوائس، ہر ایک کی اپنی شکل۔ ان سے ایک Excel فائل بنی جس میں 39 انوائس اور 207 سطریں ہیں، اور اس کا پہلا صفحہ بتاتا ہے کہ کیا آپ کی نظر چاہتا ہے: دو بار آئی انوائس، طے شدہ سے زیادہ قیمت، اور ایک انوائس جو روکی گئی کیونکہ اس کا مجموعہ سطروں سے زیادہ ہے۔ یہ غلطیاں ہم نے خود آزمانے کے لیے رکھیں۔", check: "ایک اور جانچ میں، وہ بھی فرضی فائلوں پر، اس نے تمام 240 انوائس بغیر کسی غلط عدد کے پڑھیں، اور 42 فائلیں روک لیں جو اسے دھوکا دینے کے لیے بدلی گئی تھیں۔",
      fits: "یہ ہفتے میں تقریباً 70 PDF انوائس سے آپ کے لیے مناسب ہے۔ اگر کم ہیں تو یہ سروس کافی ہے، اور ادائیگی ایک ہی بار ہوتی ہے:", docs: "دستاویزات سے Excel", setup: "استعمال سے پہلے ہم آپ کے ہر سپلائر کی انوائس کی شکل سیٹ کرتے ہیں اور اسے آپ کی پرانی انوائس پر آزماتے ہیں۔", honest: "یہ ڈیجیٹل PDF فائلیں پڑھتا ہے، کاغذ کی تصویر نہیں۔ ابھی کسی حقیقی سپلائر کی انوائس پر یا Windows پر نہیں آزمایا۔",
      order: "ایسی آٹومیشن کا آرڈر دیں", open: "تیار رپورٹ کھولیں (عربی)", second: "دوسری مثال: تمام شاخوں کی کلوزنگ ایک رپورٹ میں", alt: "پہلے اور بعد: چار سپلائرز کی انوائس، اور تیار Excel فائل نے کیا پایا" },
  });
  const closing = SAMPLE_PATHS.BRANCH_CLOSING;
  return (
    <section className="sl-sec" data-section="supplier-invoices"><div className="sl-wrap dx-ba">
      <div>
        <h2 className="sl-h2">{t.title}</h2>
        <p>{t.what}</p>
        <p data-check="">{t.check}</p>
        <p data-fits="">{t.fits} <Link href={SAMPLE_PATHS.DOCS_TO_EXCEL} className="dx-link">{t.docs}</Link></p>
        <p>{t.setup}</p>
        <p data-limits="">{t.honest}</p>
        <div className="sl-ctas"><a href="#order" className="sl-btn sl-btn-main" data-cta="order-invoices" onClick={onOrder}>{t.order}</a><a href="/store/samples/supplier-invoices-report.xlsx" download className="sl-btn sl-btn-ghost" data-cta="open-invoices-report">{t.open}</a></div>
        {closing ? <p><Link href={closing} className="dx-link" data-cta="second-example">{t.second}</Link></p> : null}
      </div>
      <img src={`/store/samples/before-after/invoices-${language === "ar" ? "ar" : "en"}.webp`} alt={t.alt} width={1080} height={1350} loading="lazy" decoding="async" />
    </div></section>
  );
}
