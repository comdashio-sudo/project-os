import { LanguageToggle } from "@/components/LanguageToggle";
import { DirectionProvider } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { STORE_CONTACT } from "@/components/store/contact";
import { ownFileOpen } from "@shared/storeCatalog";
import { StoreTitle } from "@/components/store/LiveStage";
import React from "react";
import { Link } from "wouter";
import "./Products.store.css";
import "@/components/store/liveShift.css";

// The free VAT invoice-check template (owner, 2026-12-23: «أضف الرابط»). One page that a TikTok caption can point at: what the sheet checks, one direct
// download with no sign-up, and the way on to Zero Data Entry, which reads the same fields from the invoice file itself. The file is the marketing
// team's template, copied into client/public/store/samples; every row in it is fictional sample data.
export const FREE_VAT_TEMPLATE_PATH = "/free/vat-invoice-check";
export const FREE_VAT_TEMPLATE_FILE = "/store/samples/dashio-vat-invoice-check.xlsx";

export default function FreeVatTemplate() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: {
      kicker: "مجاني، بلا تسجيل", title: "قالب فحص الفاتورة الضريبية", lede: "ملف Excel تكتب فيه بيانات فواتيرك، فيفحص كل سطر وحده.",
      checks: ["الضريبة 15% من المبلغ قبل الضريبة", "الإجمالي يساوي المبلغ مع الضريبة", "صيغة الرقم الضريبي للبائع (15 رقماً، يبدأ وينتهي بـ3)", "ملخص بعدد الفواتير التي تحتاج مراجعة"],
      download: "نزّل القالب (Excel)", fine: "الصفوف الأولى أمثلة خيالية للتوضيح. امسحها وابدأ بفواتيرك.",
      zdeTitle: "تريد أن يُقرأ الملف بدل أن تكتبه؟", zdeLine: "Zero Data Entry يقرأ الحقول نفسها من فاتورة PDF أو Word ويفحصها لك.",
      zdeOpen: "جرّبه أسبوعاً على ملفاتك.", zdeClosed: "جرّبه الآن على مثال جاهز، والتجربة على ملفك قريباً.",
      zde: "تعرّف على Zero Data Entry", contact: `أو راسلنا على TikTok ${STORE_CONTACT.inText}`, store: "كل الحلول", home: "الصفحة الرئيسية",
    },
    en: {
      kicker: "Free, no sign-up", title: "VAT invoice check template", lede: "An Excel file where you type your invoices, and it checks each row by itself.",
      checks: ["VAT is 15% of the amount before tax", "The total equals the amount plus VAT", "The seller's VAT number format (15 digits, starts and ends with 3)", "A summary of how many invoices need a second look"],
      download: "Download the template (Excel)", fine: "The first rows are fictional examples. Clear them and start with your own invoices.",
      zdeTitle: "Rather have the file read than typed?", zdeLine: "Zero Data Entry reads the same fields from a PDF or Word invoice and checks them for you.",
      zdeOpen: "Try it for a week on your files.", zdeClosed: "Try it now on a ready sample; the trial on your own file opens soon.",
      zde: "See Zero Data Entry", contact: `Or message us on TikTok ${STORE_CONTACT.inText}`, store: "All solutions", home: "Home",
    },
    ur: {
      kicker: "مفت، بغیر رجسٹریشن", title: "ٹیکس انوائس جانچ کا سانچہ", lede: "ایک Excel فائل جس میں آپ اپنی انوائسز لکھتے ہیں اور وہ ہر سطر خود جانچتی ہے۔",
      checks: ["ٹیکس، ٹیکس سے پہلے کی رقم کا 15%", "کل رقم، رقم اور ٹیکس کے برابر", "فروخت کنندہ کے ٹیکس نمبر کی شکل (15 ہندسے، 3 سے شروع اور ختم)", "جانچ کی ضرورت والی انوائسز کا خلاصہ"],
      download: "سانچہ ڈاؤن لوڈ کریں (Excel)", fine: "پہلی سطریں فرضی مثالیں ہیں۔ انہیں مٹا کر اپنی انوائسز سے شروع کریں۔",
      zdeTitle: "فائل لکھنے کے بجائے پڑھوانا چاہتے ہیں؟", zdeLine: "Zero Data Entry یہی خانے PDF یا Word انوائس سے پڑھ کر جانچتا ہے۔",
      zdeOpen: "اپنی فائلوں پر ایک ہفتہ آزمائیں۔", zdeClosed: "ابھی تیار نمونے پر آزمائیں؛ آپ کی اپنی فائل پر ٹرائل جلد کھلے گا۔",
      zde: "Zero Data Entry دیکھیں", contact: `یا TikTok پر پیغام بھیجیں ${STORE_CONTACT.inText}`, store: "تمام حل", home: "ہوم",
    },
  });
  return (
    <DirectionProvider direction="a">
      <main className="store-live min-h-screen" data-page="free-vat-template">
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><LanguageToggle dark /></div>
        </div></header>
        <section className="sl-sec"><div className="sl-wrap" style={{ maxWidth: 820 }}>
          <Link href="/products" className="sl-crumb">{t.store}</Link>
          <div className="sl-kicker">{t.kicker}</div>
          <StoreTitle className="sl-h1" style={{ marginTop: 12 }}>{t.title}</StoreTitle>
          <p className="sl-h2-line">{t.lede}</p>
          <ul className="sl-h2-line" style={{ paddingInlineStart: 22, listStyle: "disc", lineHeight: 1.9 }} data-checks>{t.checks.map(item => <li key={item}>{item}</li>)}</ul>
          <div className="sl-ctas"><a className="sl-btn sl-btn-main" href={FREE_VAT_TEMPLATE_FILE} download data-cta="download-vat-template">{t.download}</a></div>
          <p className="sl-fine">{t.fine}</p>
          <section className="sl-panel" style={{ marginTop: 40 }} aria-label={t.zdeTitle}>
            <h2 className="sl-h2" style={{ fontSize: 24 }}>{t.zdeTitle}</h2>
            <p className="sl-h2-line">{t.zdeLine} {ownFileOpen("ZERO_DATA_ENTRY") ? t.zdeOpen : t.zdeClosed}</p>
            <div className="sl-ctas">
              <Link href="/products/zero-data-entry" className="sl-btn sl-btn-main" data-cta="to-zde">{t.zde}</Link>
              <a className="sl-btn sl-btn-ghost" href={STORE_CONTACT.url} target="_blank" rel="noopener noreferrer" data-cta="contact-tiktok"><bdi>{t.contact}</bdi></a>
            </div>
          </section>
        </div></section>
        <footer className="sl-foot"><div className="sl-wrap">DASHIO</div></footer>
      </main>
    </DirectionProvider>
  );
}
