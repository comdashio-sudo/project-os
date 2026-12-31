import { LanguageToggle } from "@/components/LanguageToggle";
import { DirectionProvider } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { ownFileOpen, pageGate } from "@shared/storeCatalog";
import { flatById, SAMPLE_PATHS } from "@shared/storeServices";
import { launchOf, totalNow } from "@shared/launchOffers";
import { launchLine, storeMoney } from "@/components/store/money";
import { StoreTitle } from "@/components/store/LiveStage";
import React from "react";
import { StoreWay } from "@/components/store/StoreWay";
import { Link } from "wouter";
import "./Products.store.css";
import "@/components/store/liveShift.css";

// The free VAT invoice-check template (owner, 2026-12-23: «أضف الرابط»). One page that a TikTok caption can point at: what the sheet checks, one direct
// download with no sign-up, and the way on to Zero Data Entry, which reads the same fields from the invoice file itself. The file is the marketing
// team's template, copied into client/public/store/samples; its rows are plain examples («مؤسسة مثال أ»), and its results are stored in the file so a
// phone's preview, which does not calculate, shows them. Orders go to the store's own form (TikTok messages are not read; 2026-12-25).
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
      zdeXmlLine: "Zero Data Entry يفحص فواتير الشهر الإلكترونية (XML) بقواعد الهيئة، فاتورةً فاتورة.", zdeXml: "جرّبه مجاناً على ملفات شهرك، والبيع لم يُفتح بعد.", zdeOpen: "جرّبه أسبوعاً على ملفاتك.", zdeClosed: "جرّبه الآن على مثال جاهز، والتجربة على ملفك قريباً.",
      table: ["فواتيرك ورق وما عندك وقت تكتبها؟ نكتبها لك في جدول Excel واحد، حتى 5 صفحات و30 سطراً:", "شامل الضريبة.", "اطلب الجدول"], zde: "تعرّف على Zero Data Entry", order: "أو أرسل طلبك ونكتبها لك في Excel", store: "كل الحلول", home: "الصفحة الرئيسية",
    },
    en: {
      kicker: "Free, no sign-up", title: "VAT invoice check template", lede: "An Excel file where you type your invoices, and it checks each row by itself.",
      checks: ["VAT is 15% of the amount before tax", "The total equals the amount plus VAT", "The seller's VAT number format (15 digits, starts and ends with 3)", "A summary of how many invoices need a second look"],
      download: "Download the template (Excel)", fine: "The first rows are fictional examples. Clear them and start with your own invoices.",
      zdeTitle: "Rather have the file read than typed?", zdeLine: "Zero Data Entry reads the same fields from a PDF or Word invoice and checks them for you.",
      zdeXmlLine: "Zero Data Entry checks the month's e-invoices (XML) by ZATCA's rules, invoice by invoice.", zdeXml: "Try it free on your month's files; sale has not opened yet.", zdeOpen: "Try it for a week on your files.", zdeClosed: "Try it now on a ready sample; the trial on your own file opens soon.",
      table: ["Your invoices are on paper and there is no time to type them? We type them into one Excel table, up to 5 pages and 30 rows:", "with VAT.", "Order the table"], zde: "See Zero Data Entry", order: "Or send an order and we type them for you", store: "All solutions", home: "Home",
    },
    ur: {
      kicker: "مفت، بغیر رجسٹریشن", title: "ٹیکس انوائس جانچ کا سانچہ", lede: "ایک Excel فائل جس میں آپ اپنی انوائسز لکھتے ہیں اور وہ ہر سطر خود جانچتی ہے۔",
      checks: ["ٹیکس، ٹیکس سے پہلے کی رقم کا 15%", "کل رقم، رقم اور ٹیکس کے برابر", "فروخت کنندہ کے ٹیکس نمبر کی شکل (15 ہندسے، 3 سے شروع اور ختم)", "جانچ کی ضرورت والی انوائسز کا خلاصہ"],
      download: "سانچہ ڈاؤن لوڈ کریں (Excel)", fine: "پہلی سطریں فرضی مثالیں ہیں۔ انہیں مٹا کر اپنی انوائسز سے شروع کریں۔",
      zdeTitle: "فائل لکھنے کے بجائے پڑھوانا چاہتے ہیں؟", zdeLine: "Zero Data Entry یہی خانے PDF یا Word انوائس سے پڑھ کر جانچتا ہے۔",
      zdeXmlLine: "Zero Data Entry مہینے کی ای انوائسز (XML) ZATCA کے اصولوں پر، ایک ایک کر کے جانچتا ہے۔", zdeXml: "اپنے مہینے کی فائلوں پر مفت آزمائیں؛ فروخت ابھی شروع نہیں ہوئی۔", zdeOpen: "اپنی فائلوں پر ایک ہفتہ آزمائیں۔", zdeClosed: "ابھی تیار نمونے پر آزمائیں؛ آپ کی اپنی فائل پر ٹرائل جلد کھلے گا۔",
      table: ["انوائس کاغذ پر ہیں اور لکھنے کا وقت نہیں؟ ہم ایک Excel جدول میں لکھ دیتے ہیں، 5 صفحات اور 30 سطروں تک:", "ٹیکس سمیت۔", "جدول منگوائیں"], zde: "Zero Data Entry دیکھیں", order: "یا آرڈر بھیجیں، ہم آپ کے لیے لکھ دیں گے", store: "تمام حل", home: "ہوم",
    },
  });
  const table = flatById("INVOICES_TO_EXCEL_30"), launch = table ? launchOf(table.id) : null;
  return (
    <DirectionProvider direction="a">
      <main className="store-live min-h-screen" data-page="free-vat-template">
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><LanguageToggle dark /></div>
        </div><StoreWay back="/products" /></header>
        <section className="sl-sec"><div className="sl-wrap" style={{ maxWidth: 820 }}>
          <Link href="/products" className="sl-crumb">{t.store}</Link>
          <div className="sl-kicker">{t.kicker}</div>
          <StoreTitle className="sl-h1" style={{ marginTop: 12 }}>{t.title}</StoreTitle>
          <p className="sl-h2-line">{t.lede}</p>
          <ul className="sl-h2-line" style={{ paddingInlineStart: 22, listStyle: "disc", lineHeight: 1.9 }} data-checks>{t.checks.map(item => <li key={item}>{item}</li>)}</ul>
          <div className="sl-ctas"><a className="sl-btn sl-btn-main" href={FREE_VAT_TEMPLATE_FILE} download data-cta="download-vat-template">{t.download}</a></div>
          <p className="sl-fine">{t.fine}</p>
          {/* coordinator, 2026-12-30: right under the free file, the paid work that finishes the job; the file stays free and whole */}
          {table && SAMPLE_PATHS.SMALL_TABLE ? <><p className="sl-h2-line" data-free-to="SMALL_TABLE">{t.table[0]} {storeMoney(totalNow(table), language)} {t.table[1]}{launch ? ` ${launchLine(launch.first, storeMoney(table.totalHalalas, language), language)}` : ""}</p>
          <div className="sl-ctas"><a href={`${SAMPLE_PATHS.SMALL_TABLE}?utm_source=free-tool&utm_campaign=vat`} className="sl-btn sl-btn-ghost" data-cta="free-to-table">{t.table[2]}</a></div></> : null}
          <section className="sl-panel" style={{ marginTop: 40 }} aria-label={t.zdeTitle}>
            <h2 className="sl-h2" style={{ fontSize: 24 }}>{t.zdeTitle}</h2>
            <p className="sl-h2-line" data-zde-line>{pageGate("ZERO_DATA_ENTRY") === "ZDE_XML" ? `${t.zdeXmlLine} ${t.zdeXml}` : `${t.zdeLine} ${ownFileOpen("ZERO_DATA_ENTRY") ? t.zdeOpen : t.zdeClosed}`}</p>
            <div className="sl-ctas">
              <Link href="/products/zero-data-entry" className="sl-btn sl-btn-main" data-cta="to-zde">{t.zde}</Link>
              {/* a full load on purpose: the drawn page already holds #order, so the browser stops at the form itself */}
              <a href={`${SAMPLE_PATHS.DOCS_TO_EXCEL}#order`} className="sl-btn sl-btn-ghost" data-cta="to-order">{t.order}</a>
            </div>
          </section>
        </div></section>
        <footer className="sl-foot"><div className="sl-wrap">DASHIO</div></footer>
      </main>
    </DirectionProvider>
  );
}
