import { LanguageToggle } from "@/components/LanguageToggle";
import { Button, Card, DirectionProvider, Segmented } from "@/components/ds";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CHOSEN_PRODUCT_KEY, isCatalogProductCode, type CatalogLanguage, type CatalogProductCode } from "@shared/productCatalog";
import { DASHIO_PACKAGES, DASHIO_TOOLS, STORE_TASKS, TASLEEM_PRODUCTS, toolSlug, type StoreItem, type StorePlatform, type StoreTask } from "@shared/storeCatalog";
import React, { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ZeroDataEntryExample } from "./ZeroDataEntryExample";
import { StorePrices } from "@/components/store/StorePrices";
import "./Products.store.css";
import "@/components/store/liveShift.css";
import { LiveStage, StoreTitle, TrialClock } from "@/components/store/LiveStage";

// Owner's orders D121 / D125 / D126, and the «live shift» design of 2026-12-22: one store for DASHIO and TASLEEM, without merging their accounts. It reads shared/storeCatalog.ts and nothing else. A
// DASHIO item opens here; a TASLEEM item opens TASLEEM's own page on its own site in the visitor's language. Tools are kept apart from the three packages.
// No amount of money is shown: prices are a reserved owner decision. What anyone may open is decided by the servers, never by this page.
export default function Products() {
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const [platform, setPlatform] = useState<"ALL" | StorePlatform>("ALL");
  const [task, setTask] = useState<"ALL" | StoreTask>("ALL");
  const lang: CatalogLanguage = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, {
    ar: { title: "متجر داشيو وتسليم", summary: "أدوات مستقلة وباقات ومنتجات من منصتين، لكل منصة حسابها.", platform: "المنصة", all: "الكل", tasks: "المهمة", allTasks: "كل المهام", tools: "أدوات داشيو المستقلة", toolsLine: "تجربة واحدة لكل شخص لكل أداة: 30 دقيقة من أول نتيجة ناجحة لبياناتك، معاينة فقط، ولا خصم تلقائي.", packages: "باقات داشيو", packagesLine: "منصة كاملة للشركة، تبدأ بتجربة ويفعّلها فريق داشيو بعد الاتفاق.", tasleem: "منتجات تسليم", tasleemLine: "تُفتح على موقع تسليم بحسابه الخاص.", details: "التفاصيل", tryTool: "جرّب 30 دقيقة", notify: "قيد التجهيز", start: "ابدأ بهذا المنتج", openTasleem: "جرّب تسليم مجاناً", askTasleem: "اطلبه من تسليم", ready: "جاهز", preparing: "قيد التجهيز", home: "الصفحة الرئيسية", signIn: "تسجيل الدخول", tasleemLogo: "تسليم", lede: "ارفع ملف الموقع كما هو، وجرّب الأداة على بياناتك ثلاثين دقيقة قبل أن تدفع.", startTrial: "جرّب أداة 30 دقيقة", trust1: "كل شركة معزولة عن غيرها في قاعدة البيانات", trust2: "التصدير والتنزيل يُفتحان بعد الدفع فقط", trust3: "التجربة بلا بطاقة ولا خصم تلقائي", trust4: "تجربة واحدة لكل شخص لكل أداة", empty: "لا منتج يطابق هذا الاختيار.", task_data_entry: "إدخال البيانات", task_reports: "التقارير", task_money: "المال والمستخلصات", task_planning: "التخطيط", task_quality: "الجودة", task_investment: "الاستثمار", task_management: "الإدارة", kicker: "يعمل الآن على ملف مثال", headline: "موظفون رقميون يقرؤون ملفات موقعك ويسلّمونك أرقاماً مراجَعة.", seeExample: "جرّبه بيدك", fine: "بلا بطاقة. تحتاج حساباً ورقم جوال.", handsOn: "جرّب المراجعة بيدك", handsOnLine: "غيّر الأرقام وشاهد كيف يوقف الفرق قبل أن يُكتب.", choose: "اختر ما يناسب عملك", trialTitle: "ثلاثون دقيقة على ملفك أنت", clockCaption: "دقيقة متبقية، مثال", step1: "ارفع ملفاً من موقعك", step1Line: "كما هو. تبدأ الدقائق الثلاثون عند أول نتيجة صحيحة.", step2: "شاهد المعاينة كاملة", step2Line: "الجدول والمجاميع والفروقات أمامك، بلا حفظ وبلا خصم.", step3: "ادفع لتصدّر", step3Line: "التصدير والتنزيل يُفتحان بعد دفع يتحقق منه الخادم.", now: "الآن:", tick1: "فاتورة الخرسانة صارت صفاً في الشيت", tick2: "تقرير فيلا 14: فرق في العمالة", tick3: "فاتورة الرافعة تحتاج نظرتك", foot: "داشيو. كل الأمثلة في هذه الصفحة بيانات اصطناعية.", flowMail: "البريد", kMargin: "الهامش", kBreak: "التعادل للمتر", kStress: "إن هبط البيع 10%", example: "مثال ببيانات اصطناعية" },
    en: { title: "DASHIO and TASLEEM store", summary: "Standalone tools, packages and products from two platforms, each with its own account.", platform: "Platform", all: "All", tasks: "Task", allTasks: "All tasks", tools: "DASHIO standalone tools", toolsLine: "One trial per person per tool: 30 minutes from the first successful result on your own data, preview only, and no automatic charge.", packages: "DASHIO packages", packagesLine: "A whole platform for the company: it starts with a trial and the DASHIO team activates it once agreed.", tasleem: "TASLEEM products", tasleemLine: "They open on TASLEEM's site, with its own account.", details: "Details", tryTool: "Try for 30 minutes", notify: "Being prepared", start: "Start with this product", openTasleem: "Try TASLEEM free", askTasleem: "Ask TASLEEM for it", ready: "Ready", preparing: "Being prepared", home: "Home", signIn: "Sign in", tasleemLogo: "TASLEEM", lede: "Upload the site file as it is, and try the tool on your own data for thirty minutes before you pay.", startTrial: "Try a tool for 30 minutes", trust1: "Each company is kept apart from the others in the database", trust2: "Export and download open only after payment", trust3: "The trial needs no card and charges nothing", trust4: "One trial per person per tool", empty: "No product matches this choice.", task_data_entry: "Data entry", task_reports: "Reports", task_money: "Money and valuations", task_planning: "Planning", task_quality: "Quality", task_investment: "Investment", task_management: "Management", kicker: "Working now on a sample file", headline: "Digital employees that read your site files and hand you checked numbers.", seeExample: "Try it by hand", fine: "No card. You need an account and a mobile number.", handsOn: "Try the check by hand", handsOnLine: "Change the figures and watch the difference stopped before it is written.", choose: "Pick what fits your work", trialTitle: "Thirty minutes on your own file", clockCaption: "minutes left, example", step1: "Upload a file from your site", step1Line: "As it is. The thirty minutes start at the first correct result.", step2: "See the full preview", step2Line: "Table, totals and mismatches in front of you, nothing saved, nothing charged.", step3: "Pay to export", step3Line: "Export and download open after a payment the server verifies.", now: "Now:", tick1: "The concrete invoice became a row in the sheet", tick2: "Villa 14 report: a labour mismatch", tick3: "The crane invoice needs your eye", foot: "DASHIO. Every example on this page is synthetic data.", flowMail: "Email", kMargin: "Margin", kBreak: "Break-even per m²", kStress: "If sales drop 10%", example: "Example with synthetic data" },
    ur: { title: "داشیو اور تسلیم اسٹور", summary: "دو پلیٹ فارمز کے الگ ٹولز، پیکجز اور مصنوعات، ہر ایک کا اپنا اکاؤنٹ۔", platform: "پلیٹ فارم", all: "سب", tasks: "کام", allTasks: "تمام کام", tools: "داشیو کے الگ ٹولز", toolsLine: "ہر شخص کے لیے ہر ٹول کا ایک ٹرائل: آپ کے اپنے ڈیٹا کے پہلے کامیاب نتیجے سے 30 منٹ، صرف جھلک، اور کوئی خودکار کٹوتی نہیں۔", packages: "داشیو پیکجز", packagesLine: "کمپنی کے لیے پورا پلیٹ فارم: ٹرائل سے شروع ہوتا ہے اور معاہدے کے بعد فعال ہوتا ہے۔", tasleem: "تسلیم کی مصنوعات", tasleemLine: "یہ تسلیم کی سائٹ پر اس کے اپنے اکاؤنٹ سے کھلتی ہیں۔", details: "تفصیل", tryTool: "30 منٹ آزمائیں", notify: "تیاری میں", start: "اس پروڈکٹ سے شروع کریں", openTasleem: "تسلیم مفت آزمائیں", askTasleem: "تسلیم سے مانگیں", ready: "تیار", preparing: "تیاری میں", home: "ہوم", signIn: "سائن ان", tasleemLogo: "تسلیم", lede: "سائٹ کی فائل جیسی ہے اپ لوڈ کریں، اور ادائیگی سے پہلے اپنے ڈیٹا پر تیس منٹ ٹول آزمائیں۔", startTrial: "ٹول 30 منٹ آزمائیں", trust1: "ہر کمپنی ڈیٹا بیس میں دوسروں سے الگ رکھی جاتی ہے", trust2: "ایکسپورٹ اور ڈاؤن لوڈ صرف ادائیگی کے بعد کھلتے ہیں", trust3: "ٹرائل کے لیے کارڈ نہیں اور کوئی کٹوتی نہیں", trust4: "ہر شخص کے لیے ہر ٹول کا ایک ٹرائل", empty: "اس انتخاب سے کوئی پروڈکٹ نہیں ملتی۔", task_data_entry: "ڈیٹا اندراج", task_reports: "رپورٹیں", task_money: "رقم اور بل", task_planning: "منصوبہ بندی", task_quality: "کوالٹی", task_investment: "سرمایہ کاری", task_management: "انتظام", kicker: "ایک مثالی فائل پر ابھی کام جاری ہے", headline: "ڈیجیٹل ملازم جو آپ کی سائٹ کی فائلیں پڑھ کر جانچے ہوئے اعداد دیتے ہیں۔", seeExample: "خود آزمائیں", fine: "کارڈ نہیں۔ اکاؤنٹ اور موبائل نمبر درکار ہے۔", handsOn: "جانچ خود آزمائیں", handsOnLine: "اعداد بدلیں اور دیکھیں کہ فرق لکھنے سے پہلے کیسے روکا جاتا ہے۔", choose: "اپنے کام کے مطابق چنیں", trialTitle: "آپ کی اپنی فائل پر تیس منٹ", clockCaption: "منٹ باقی، مثال", step1: "اپنی سائٹ کی فائل اپ لوڈ کریں", step1Line: "جیسی ہے۔ تیس منٹ پہلے درست نتیجے سے شروع ہوتے ہیں۔", step2: "پوری جھلک دیکھیں", step2Line: "جدول، مجموعے اور فرق سامنے، نہ محفوظ نہ کٹوتی۔", step3: "ایکسپورٹ کے لیے ادائیگی کریں", step3Line: "ایکسپورٹ اور ڈاؤن لوڈ سرور کی تصدیق شدہ ادائیگی کے بعد کھلتے ہیں۔", now: "ابھی:", tick1: "کنکریٹ کا بل شیٹ میں ایک قطار بن گیا", tick2: "ولا 14 کی رپورٹ: مزدوروں میں فرق", tick3: "کرین کا بل آپ کی نظر چاہتا ہے", foot: "داشیو۔ اس صفحے کی ہر مثال فرضی ڈیٹا ہے۔", flowMail: "ای میل", kMargin: "منافع", kBreak: "فی مربع میٹر برابری", kStress: "اگر فروخت 10% گرے", example: "فرضی ڈیٹا کی مثال" },
  });
  const taskLabel = (value: StoreTask) => t[`task_${value}` as keyof typeof t];
  const choose = (code: CatalogProductCode) => {
    try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, code); } catch { /* no storage: the choice is only a convenience, the person picks the plan again */ }
    if (isAuthenticated) navigate("/"); else startLogin();
  };
  const tryTool = (item: StoreItem) => {
    try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, item.id); } catch { /* the try page is reached again from the store */ }
    if (isAuthenticated) navigate(`/try/${toolSlug(item.id)}`); else startLogin(`/try/${toolSlug(item.id)}`);
  };
  const visible = (item: StoreItem) => (platform === "ALL" || item.platform === platform) && (task === "ALL" || item.tasks.includes(task));
  const tools = DASHIO_TOOLS.filter(visible), packages = DASHIO_PACKAGES.filter(visible), tasleem = TASLEEM_PRODUCTS.filter(visible);
  const showZero = tools.some(item => item.id === "ZERO_DATA_ENTRY");

  // the mobile bar appears once the first call to action has scrolled away, so the first screen never shows the same button twice
  const [barShown, setBarShown] = useState(false);
  useEffect(() => {
    const onScroll = () => setBarShown(window.scrollY > 520);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const card = (item: StoreItem) => (
    <Card as="article" key={item.id} className="sl-emp" data-product={item.id} data-platform={item.platform} data-kind={item.kind} data-status={item.status}>
      <div className="sl-emp-hd">
        <h3>{item.kind === "product" ? item.name[lang] : <Link href={item.pagePath(lang)}>{item.name[lang]}</Link>}</h3>
        <span className="sl-state" data-wait={item.status === "ready" ? undefined : ""}><i aria-hidden="true" />{item.status === "ready" ? t.ready : t.preparing}</span>
      </div>
      <p>{item.benefit[lang]}</p>
      {item.id === "ZERO_DATA_ENTRY" ? <div className="sl-ticker" aria-hidden="true">{[t.tick1, t.tick2, t.tick3].map(line => <span key={line}><b>{t.now}</b>{line}</span>)}</div> : null}
      {item.id === "AUTOPILOT" ? <div className="sl-flow" aria-hidden="true">{[t.flowMail, "Drive", "Sheets"].map((node, index) => <React.Fragment key={node}>{index ? <i className="sl-wire" /> : null}<span className="sl-node">{node}</span></React.Fragment>)}</div> : null}
      {item.id === "INVEST" ? <div className="sl-slider" aria-hidden="true"><div className="sl-track"><i /><b /></div><div className="sl-kpis"><span>{t.kMargin}<b>18%</b></span><span>{t.kBreak}<b>4,310</b></span><span>{t.kStress}<b data-bad="">6%</b></span></div><small>{t.example}</small></div> : null}
      <div className="sl-emp-ft">
        {item.kind === "tool" ? <Button data-cta="try-tool" onClick={() => tryTool(item)}>{item.status === "ready" ? t.tryTool : t.notify}</Button> : null}
        {item.kind === "package" && isCatalogProductCode(item.id) ? <Button data-cta="choose-product" onClick={() => choose(item.id as CatalogProductCode)}>{t.start}</Button> : null}
        {item.kind === "product" ? (
          <a className="sl-btn sl-btn-ghost" href={item.pagePath(lang)} data-cta={item.status === "ready" ? "open-tasleem" : "ask-tasleem"} rel="noopener">{item.status === "ready" ? t.openTasleem : t.askTasleem}</a>
        ) : (
          <Link href={item.pagePath(lang)} className="sl-btn sl-btn-ghost" data-cta="details">{t.details}</Link>
        )}
      </div>
    </Card>
  );
  const section = (key: string, title: string, line: string, items: StoreItem[], mark?: React.ReactNode) => items.length ? (
    <section id={`store-${key}`} className="sl-sec" aria-label={title} data-section={key}>
      <div className="sl-sec-hd">{mark}<div><h2 className="sl-h2">{title}</h2><p className="sl-h2-line">{line}</p></div></div>
      <div className="sl-roster">{items.map(card)}</div>
    </section>
  ) : null;

  // «الوردية الحية» (owner's choice, 2026-12-22, liveShift.css): night indigo, the aqua only where the AI is working. TASLEEM's mark appears only beside its own
  // products, as the name of where they open, never in DASHIO's header.
  return (
    <DirectionProvider direction="a">
      <main className="store-live min-h-screen">
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><LanguageToggle dark />{isAuthenticated ? null : <Button variant="secondary" onClick={() => startLogin()}>{t.signIn}</Button>}</div>
        </div></header>
        <section className="sl-hero" data-section="hero"><div className="sl-wrap">
          <div>
            <div className="sl-kicker"><span className="sl-pulse" aria-hidden="true" />{t.kicker}</div>
            <StoreTitle className="sl-sub" style={{ margin: 0 }}>{t.title}</StoreTitle>
            <p className="sl-h1">{t.headline}</p>
            <p className="sl-lead">{t.lede}</p>
            <div className="sl-ctas">
              <a href="#store-tools" className="sl-btn sl-btn-main" data-cta="hero-trial">{t.startTrial}</a>
              {showZero ? <a href="#store-hands-on" className="sl-btn sl-btn-ghost">{t.seeExample}</a> : null}
            </div>
            <p className="sl-fine">{t.fine}</p>
          </div>
          <LiveStage />
        </div></section>
        <div className="sl-wrap">
          <ul className="sl-facts" aria-label={t.toolsLine} data-section="trust">
            {[t.trust1, t.trust2, t.trust3, t.trust4].map(line => (
              <li key={line}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{line}</span></li>
            ))}
          </ul>
          <section className="sl-sec" aria-label={t.choose}>
            <h2 className="sl-h2" style={{ marginBottom: 20 }}>{t.choose}</h2>
            <div className="sl-filters">
              <Segmented label={t.platform} value={platform} onValueChange={value => setPlatform(value as "ALL" | StorePlatform)} options={[{ value: "ALL", label: t.all }, { value: "DASHIO", label: "DASHIO" }, { value: "TASLEEM", label: t.tasleemLogo }]} />
              <Segmented layout="grid" columns={4} label={t.tasks} value={task} onValueChange={value => setTask(value as "ALL" | StoreTask)} options={[{ value: "ALL", label: t.allTasks }, ...STORE_TASKS.map(value => ({ value, label: taskLabel(value) }))]} />
            </div>
          </section>
          {section("tools", t.tools, t.toolsLine, tools)}
          {showZero ? (
            <section id="store-hands-on" className="sl-sec" aria-label={t.handsOn} style={{ paddingTop: 0 }}>
              <div className="sl-sec-hd"><div><h2 className="sl-h2">{t.handsOn}</h2><p className="sl-h2-line">{t.handsOnLine}</p></div></div>
              <ZeroDataEntryExample />
            </section>
          ) : null}
          {platform !== "TASLEEM" ? <div className="sl-sec" style={{ paddingTop: 0 }}><StorePrices /></div> : null}
          {section("packages", t.packages, t.packagesLine, packages)}
          {section("tasleem", t.tasleem, t.tasleemLine, tasleem, <img src="/brand/partner/tasleem-mark.svg" alt={t.tasleemLogo} width={30} height={30} className="sl-tasleem-mark" />)}
          {tools.length + packages.length + tasleem.length === 0 ? <p className="sl-h2-line" role="status">{t.empty}</p> : null}
        </div>
        <section className="sl-sec sl-trial" aria-label={t.trialTitle} data-section="trial"><div className="sl-wrap">
          <TrialClock caption={t.clockCaption} />
          <div>
            <h2 className="sl-h2">{t.trialTitle}</h2>
            <ol className="sl-steps">
              {[[t.step1, t.step1Line], [t.step2, t.step2Line], [t.step3, t.step3Line]].map(([title, line]) => <li key={title}><div><b>{title}</b><span>{line}</span></div></li>)}
            </ol>
            <div className="sl-ctas"><a href="#store-tools" className="sl-btn sl-btn-main">{t.startTrial}</a></div>
          </div>
        </div></section>
        <footer className="sl-foot"><div className="sl-wrap">{t.foot}</div></footer>
        <div className="sl-mbar" data-shown={barShown ? "" : undefined}><a href="#store-tools" className="sl-btn sl-btn-main">{t.startTrial}</a></div>
      </main>
    </DirectionProvider>
  );
}
