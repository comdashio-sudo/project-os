import { BeforeAfter } from "@/components/store/BeforeAfter";
import { DashboardSample } from "@/components/store/DashboardSample";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { StoreTitle } from "@/components/store/LiveStage";
import { usePageSeo } from "@/components/store/pageSeo";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { OrderHow, ServicePriceTop } from "@/components/store/ServicePriceTop";
import { ServiceGroups } from "@/components/store/ServicesSection";
import { serviceWords } from "@/components/store/serviceWords";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatNumber } from "@/components/ds/format";
import { pickLanguage } from "@/lib/language";
import { DASHBOARD_SAMPLE } from "@shared/storeDashboardSample";
import { SAMPLE_PATHS, SERVICES_PATH, serviceById, type ServiceSpeed } from "@shared/storeServices";
import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import { Frame, HowAndTerms, ServiceItem, useAnchor, usePageWords } from "./Services";
import "@/components/store/docsSample.css";
import "@/components/store/dashboardSample.css";

// «لوحة لبياناتك» on a page of its own (owner, 2026-12-25: «جهّز لكل خدمة ومنتج نموذجاً حقيقياً، وتجربة واضحة، وصفحة احترافية»): the visitor moves a real dashboard,
// opens the Excel file it came from, then orders. The worked sample is the Excel one; the two Power BI sizes stand beside it at their approved prices, and the page says so.

const ID = "EXCEL_DASHBOARD", PATH = SAMPLE_PATHS[ID], SIZES = [ID, "POWER_BI_ONE_PAGE", "POWER_BI"].map(id => serviceById(id)!);

export default function ServiceDashboard() {
  const { language } = useLanguage();
  const page = usePageWords(), words = serviceWords(language);
  const rows = formatNumber(DASHBOARD_SAMPLE.rows), compared = formatNumber(DASHBOARD_SAMPLE.compared);
  const t = pickLanguage(language, {
    ar: { title: "آلاف الصفوف تصير صفحة واحدة تقول لك أين الخلل", lead: "ترسل ملف مبيعاتك أو مصروفاتك أو نتائج متدربيك كما هو، وتستلم لوحة تختار فيها الفرع والشهر، أو المجموعة والدورة، فتتغيّر الأرقام والرسوم معاً.", open: "افتح لوحة Excel نفسها",
      file: "ما في الملف الذي تستلمه", sheets: [["اللوحة", "صفحة واحدة: أهم أرقامك، ورسومها، وجملتان تقولان ما تغيّر."], ["البيانات والمستهدف", "تلصق صفوفك الجديدة وتكتب مستهدفك، وتتحدّث اللوحة وحدها."], ["المطابقة", "مجموع اللوحة مقابل مجموع بياناتك، والفرق بينهما مكتوب."]],
      facts: ["صف في ملف البيانات", "صفحة تقرأها", "رقماً حسبناه مرتين، بلا فرق"], honest: "هذا المثال ملف Excel على بيانات مختلقة، أعدنا حسابه في LibreOffice، ولم نفتحه بعد في برنامج Excel نفسه. لوحة Power BI تُبنى من بياناتك وتستلمها ملف PBIX، وليست في هذا المثال. وإن كانت بياناتك مكررة أو ناقصة، نخبرك قبل أن نبدأ، وتنظيفها خدمة بسعرها.", price: "السعر والمدة", back: "اللوحات والتقارير" },
    en: { title: "Thousands of rows become one page that shows where the problem is", lead: "Send your sales, expenses or trainees' results file as it is, and receive a dashboard where you choose the branch and the month, or the group and the course, and the figures and charts change together.", open: "Open the Excel dashboard itself",
      file: "What is in the file you receive", sheets: [["The dashboard", "One page: your key figures, their charts, and two sentences that say what changed."], ["Data and targets", "Paste your new rows and write your targets, and the dashboard updates by itself."], ["Matching", "The dashboard's total against your data's total, with the difference written down."]],
      facts: ["rows in the data file", "page to read", "figures worked out twice, no difference"], honest: "This example is an Excel file on made-up data. We recalculated it in LibreOffice and have not yet opened it in Excel itself. A Power BI dashboard is built from your data and delivered as a PBIX file; it is not in this example. If your data has repeats or gaps, we tell you before we start, and cleaning it is a service with its own price.", price: "Price and time", back: "Dashboards and reports" },
    ur: { title: "ہزاروں قطاریں ایک صفحہ بنتی ہیں جو بتاتا ہے مسئلہ کہاں ہے", lead: "اپنی فروخت، اخراجات یا زیرِ تربیت افراد کے نتائج کی فائل جیسی ہے بھیجیں، اور ایسا ڈیش بورڈ لیں جس میں شاخ اور مہینہ، یا گروپ اور کورس چننے سے اعداد اور چارٹ ایک ساتھ بدلتے ہیں۔", open: "وہی Excel ڈیش بورڈ کھولیں",
      file: "آپ کو ملنے والی فائل میں کیا ہے", sheets: [["ڈیش بورڈ", "ایک صفحہ: آپ کے اہم اعداد، ان کے چارٹ، اور دو جملے جو بتاتے ہیں کیا بدلا۔"], ["ڈیٹا اور ہدف", "نئی قطاریں چسپاں کریں اور اپنا ہدف لکھیں، ڈیش بورڈ خود بدل جاتا ہے۔"], ["مطابقت", "ڈیش بورڈ کا مجموعہ اور آپ کے ڈیٹا کا مجموعہ، اور ان کا فرق لکھا ہوا۔"]],
      facts: ["قطاریں ڈیٹا فائل میں", "صفحہ پڑھنے کو", "اعداد دو بار نکالے، کوئی فرق نہیں"], honest: "یہ مثال فرضی ڈیٹا پر Excel فائل ہے۔ ہم نے اسے LibreOffice میں دوبارہ شمار کیا، اور ابھی خود Excel میں نہیں کھولا۔ Power BI ڈیش بورڈ آپ کے ڈیٹا سے بنتا ہے اور PBIX فائل میں ملتا ہے، وہ اس مثال میں نہیں۔ اگر ڈیٹا میں تکرار یا کمی ہو تو ہم شروع کرنے سے پہلے بتاتے ہیں، اور صفائی الگ قیمت کی سروس ہے۔", price: "قیمت اور مدت", back: "ڈیش بورڈ اور رپورٹس" },
  });
  const [chosen, setChosen] = useState<string | null>(ID);
  const [speed, setSpeed] = useState<ServiceSpeed>("normal");
  useDropFirstPaint();
  useAnchor(PATH);
  useEffect(() => { const before = document.title; document.title = `${t.title} | DASHIO`; return () => { document.title = before; }; }, [t.title]);
  usePageSeo(language, PATH);
  return (
    <Frame id="dashboards">
      <section className="sv-hero" data-section="service-hero"><div className="sl-wrap dx-hero">
        <div>
          <nav className="sv-crumbs"><Link href="/products" data-cta="back-to-store">{page.store}</Link><Link href={SERVICES_PATH} data-cta="all-services">{page.all}</Link><Link href={`${SERVICES_PATH}/dashboards`} data-cta="group">{t.back}</Link></nav>
          <StoreTitle className="sl-h1">{t.title}</StoreTitle>
          <ServicePriceTop services={SIZES} own />
          <p className="sl-lead">{t.lead}</p>
          <div className="sl-ctas"><a href="#order" className="sl-btn sl-btn-main" data-cta="order-service">{page.orderThis}</a><a href="/store/samples/sales-dashboard.xlsx" download className="sl-btn sl-btn-ghost" data-cta="open-sample">{t.open}</a></div>
          <OrderHow services={SIZES} />
        </div>
        <DashboardSample />
      </div></section>
      <section className="sl-sec" data-section="sample-file"><div className="sl-wrap">
        <dl className="dx-facts">{[rows, "1", compared].map((value, index) => <div key={index}><dt>{t.facts[index]}</dt><dd>{value}</dd></div>)}</dl>
        <h2 className="sl-h2">{t.file}</h2>
        <ol className="dx-sheets">{t.sheets.map(([name, line]) => <li key={name}><b>{name}</b><span>{line}</span></li>)}</ol>
        <p className="dx-honest">{t.honest}</p>
      </div></section>
      <BeforeAfter id="dashboard" />
      <section id="prices" className="sl-sec" style={{ paddingTop: 0 }} data-section="service-list"><div className="sl-wrap">
        <h2 className="sl-h2">{t.price}</h2>
        <div className="sv-list">{SIZES.map(service => <ServiceItem key={service.id} service={service} worked={false} speed={speed} onSpeed={setSpeed} onOrder={() => setChosen(service.id)} />)}</div>
      </div></section>
      <HowAndTerms />
      <div className="sl-wrap"><section id="order" className="sv-order" data-section="order"><ServiceOrderForm service={chosen} onService={setChosen} speed={speed} onSpeed={setSpeed} /></section></div>
      <section className="sl-sec" data-section="other-services"><div className="sl-wrap"><h2 className="sl-h2" style={{ marginBottom: 22 }}>{words.all}</h2><ServiceGroups except="dashboards" /></div></section>
      <footer className="sl-foot"><div className="sl-wrap">{page.foot} <PoliciesLink /></div></footer>
    </Frame>
  );
}
