import { BeforeAfter } from "@/components/store/BeforeAfter";
import { DocsSample } from "@/components/store/DocsSample";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { StoreTitle } from "@/components/store/LiveStage";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { FreeSampleChip, FreeSampleOffer, useFreeSample } from "@/components/store/FreeSample";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { OrderHow, ServicePriceTop } from "@/components/store/ServicePriceTop";
import { ServiceGroups } from "@/components/store/ServicesSection";
import { serviceWords } from "@/components/store/serviceWords";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { FREE_SAMPLE } from "@shared/freeSample";
import { DOCS_SAMPLE } from "@shared/storeDocsSample";
import { SAMPLE_PATHS, SERVICES_PATH, serviceById, type ServiceSpeed } from "@shared/storeServices";
import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import { Frame, HowAndTerms, ServiceItem, useAnchor, usePageWords } from "./Services";
import "@/components/store/docsSample.css";

/** One line to the tool that checks suppliers' XML invoices: another job than this service, which reads paper (owner, 2026-12-28 17:54). */
const XML_CHECK = { ar: "عندك ملفات XML من مورديك؟ هذه لا تحتاج تفريغاً:", en: "Have XML files from your suppliers? Those need no copying out:", ur: "سپلائرز سے XML فائلیں ہیں؟ انہیں نقل کرنے کی ضرورت نہیں:" };
const XML_LINK = { ar: "افحصها قبل أن تدفع", en: "check them before you pay", ur: "ادائیگی سے پہلے انہیں جانچیں" };

// «تحويل المستندات إلى Excel» on a page of its own (owner, 2026-12-25: «جهّز لكل خدمة ومنتج نموذجاً حقيقياً، وتجربة واضحة، وصفحة احترافية»): the visitor tries a real run,
// opens the scans and the file it became, then orders. Two sizes at the approved prices: 100 rows (199 SAR, «نعم، بالسعرين») and 500.

const ID = "DOCS_TO_EXCEL_100", PATH = SAMPLE_PATHS[ID], SIZES = [ID, "DOCS_TO_EXCEL"].map(id => serviceById(id)!);

export default function ServiceDocuments() {
  const { language } = useLanguage();
  const page = usePageWords(), words = serviceWords(language);
  const t = pickLanguage(language, {
    ar: { title: "أوراقك الممسوحة تصير جدول Excel مطابقاً لمصدره", lead: "فواتير أو سندات أو كشوف حضور ودرجات مطبوعة: ننقلها صفاً صفاً، ونطابق كل مجموع مع المطبوع في الورقة. وما لا يُقرأ نسألك عنه ولا نخمّنه.", open: "افتح ملف Excel الناتج", scans: "الأوراق الأصلية (PDF)",
      file: "ما في الملف الذي تستلمه", sheets: [["الجدول", "كل صف كما كُتب في ورقته، ومعه رقم صفحته لترجع إليها."], ["يحتاج قرارك", "الناقص وغير المقروء والمكرر وما لا يطابق حسابه، ومع كل واحد سؤال واضح."], ["مطابقة السندات", "مجموع ما نقلناه مقابل المطبوع في كل ورقة، والفرق بينهما."]],
      facts: [`${DOCS_SAMPLE.rows}`, "صف من سندات ممسوحة", `${DOCS_SAMPLE.cells}`, "خانة طابقناها، بلا خطأ", `${DOCS_SAMPLE.questions}`, "أسئلة كتبناها بدل أن نخمّن"], honest: "هذا المثال نموذج واحد مطبوع. جودة أوراقك هي التي تحدد عدد الأسئلة، وخط اليد نسعّره بعد أن نرى عينة منه.", price: "السعر والمدة", back: "البيانات والمستندات" },
    en: { title: "Your scanned papers become an Excel table matched to its source", lead: "Invoices, delivery notes, or printed attendance and marks sheets: we copy each row and match every printed total. What cannot be read, we ask you about.", open: "Open the finished Excel file", scans: "The original papers (PDF)",
      file: "What is in the file you receive", sheets: [["The table", "Every row as its paper says it, with its page number so you can go back to it."], ["Needs your decision", "What is missing, unreadable, repeated or does not add up, each with a clear question."], ["Matching", "The total we copied against the one printed on each paper, and the difference."]],
      facts: [`${DOCS_SAMPLE.rows}`, "rows from scanned notes", `${DOCS_SAMPLE.cells}`, "cells matched, none wrong", `${DOCS_SAMPLE.questions}`, "questions we asked instead of guessing"], honest: "This example is one printed form. The quality of your papers decides how many questions there are, and handwriting is priced after we see a sample of it.", price: "Price and time", back: "Data and documents" },
    ur: { title: "آپ کے اسکین شدہ کاغذ ماخذ سے ملا ہوا Excel جدول بنتے ہیں", lead: "انوائس، رسیدیں، یا چھپی ہوئی حاضری اور نمبروں کی فہرستیں: ہم قطار بہ قطار لکھتے ہیں اور ہر مجموعہ کاغذ پر چھپے مجموعے سے ملاتے ہیں۔ جو پڑھا نہ جائے، ہم اندازہ نہیں لگاتے، آپ سے پوچھتے ہیں۔", open: "تیار Excel فائل کھولیں", scans: "اصل کاغذات (PDF)",
      file: "آپ کو ملنے والی فائل میں کیا ہے", sheets: [["جدول", "ہر قطار جیسے کاغذ پر لکھی ہے، صفحہ نمبر کے ساتھ۔"], ["آپ کا فیصلہ درکار", "جو غائب، ناقابلِ مطالعہ، دہرایا ہوا یا حساب سے مختلف ہو، ہر ایک کے ساتھ واضح سوال۔"], ["مطابقت", "ہمارا لکھا مجموعہ اور ہر کاغذ پر چھپا مجموعہ، اور ان کا فرق۔"]],
      facts: [`${DOCS_SAMPLE.rows}`, "قطاریں اسکین شدہ رسیدوں سے", `${DOCS_SAMPLE.cells}`, "خانے ملائے، کوئی غلطی نہیں", `${DOCS_SAMPLE.questions}`, "سوال جو ہم نے اندازہ لگانے کے بجائے پوچھے"], honest: "یہ مثال ایک ہی چھپے ہوئے فارم کی ہے۔ سوالوں کی تعداد آپ کے کاغذات کے معیار پر ہے، اور ہاتھ کی لکھائی کی قیمت نمونہ دیکھ کر بتاتے ہیں۔", price: "قیمت اور مدت", back: "ڈیٹا اور دستاویزات" },
  });
  const sample = useFreeSample();
  const [chosen, setChosen] = useState<string | null>(ID);
  const [speed, setSpeed] = useState<ServiceSpeed>("normal");
  useDropFirstPaint();
  useAnchor(PATH);
  useEffect(() => { const before = document.title; document.title = `${t.title} | DASHIO`; return () => { document.title = before; }; }, [t.title]);
  usePageSeo(language, PATH);
  return (
    <Frame id="data">
      <section className="sv-hero" data-section="service-hero"><div className="sl-wrap dx-hero">
        <div>
          <nav className="sv-crumbs"><Link href="/products" data-cta="back-to-store">{page.store}</Link><Link href={SERVICES_PATH} data-cta="all-services">{page.all}</Link><Link href={`${SERVICES_PATH}/data`} data-cta="group">{t.back}</Link></nav>
          {/* the offer is named on the first phone screen beside the price and the order button; so while it is on, the lead waits under the buttons */}
          {sample ? <FreeSampleChip /> : null}
          <StoreTitle className="sl-h1">{t.title}</StoreTitle>
          <ServicePriceTop services={SIZES} own />
          {sample ? null : <p className="sl-lead">{t.lead}</p>}
          <div className="sl-ctas"><a href="#order" className="sl-btn sl-btn-main" data-cta="order-service">{page.orderThis}</a><a href="/store/samples/documents-to-excel.xlsx" download className="sl-btn sl-btn-ghost" data-cta="open-sample">{t.open}</a></div>
          <OrderHow services={SIZES} />
          {sample ? <><FreeSampleOffer onPick={() => setChosen(FREE_SAMPLE.id)} /><p className="sl-lead">{t.lead}</p></> : null}
        </div>
        <DocsSample />
      </div></section>
      <section className="sl-sec" data-section="sample-file"><div className="sl-wrap">
        <dl className="dx-facts">{[0, 2, 4].map(index => <div key={index}><dt>{t.facts[index + 1]}</dt><dd>{t.facts[index]}</dd></div>)}</dl>
        <h2 className="sl-h2">{t.file}</h2>
        <ol className="dx-sheets">{t.sheets.map(([name, line]) => <li key={name}><b>{name}</b><span>{line}</span></li>)}</ol>
        <p className="dx-honest">{t.honest} <a href="/store/samples/documents-scans.pdf" download data-cta="open-scans">{t.scans}</a></p>
      </div></section>
      <BeforeAfter id="documents" />
      <section id="prices" className="sl-sec" style={{ paddingTop: 0 }} data-section="service-list"><div className="sl-wrap">
        <h2 className="sl-h2">{t.price}</h2>
        <div className="sv-list">{SIZES.map(service => <ServiceItem key={service.id} service={service} worked={false} speed={speed} onSpeed={setSpeed} onOrder={() => setChosen(service.id)} />)}</div>
      </div></section>
      <HowAndTerms />
      <div className="sl-wrap"><section id="order" className="sv-order" data-section="order"><ServiceOrderForm sample={sample} service={chosen} onService={setChosen} speed={speed} onSpeed={setSpeed} /></section></div>
      <section className="sl-sec" data-section="other-services"><div className="sl-wrap"><h2 className="sl-h2" style={{ marginBottom: 22 }}>{words.all}</h2><ServiceGroups except="data" /></div></section>
      <div className="sl-wrap"><p className="sl-lead" data-section="xml-check">{pickLanguage(language, XML_CHECK)} <Link href="/products/zero-data-entry">{pickLanguage(language, XML_LINK)}</Link></p></div>
      <footer className="sl-foot"><div className="sl-wrap">{page.foot} <PoliciesLink /></div></footer>
    </Frame>
  );
}
