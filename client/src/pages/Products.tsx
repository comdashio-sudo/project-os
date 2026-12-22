import { LanguageToggle } from "@/components/LanguageToggle";
import { Badge, Button, Card, DirectionProvider, PageIntro, Segmented } from "@/components/ds";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CHOSEN_PRODUCT_KEY, isCatalogProductCode, type CatalogLanguage, type CatalogProductCode } from "@shared/productCatalog";
import { DASHIO_PACKAGES, DASHIO_TOOLS, STORE_TASKS, TASLEEM_PRODUCTS, toolSlug, type StoreItem, type StorePlatform, type StoreTask } from "@shared/storeCatalog";
import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { ZeroDataEntryExample } from "./ZeroDataEntryExample";
import { StorePrices } from "@/components/store/StorePrices";
import "./Products.store.css";

// Owner's orders D121 / D125 / D126: one store for DASHIO and TASLEEM, without merging their accounts. It reads shared/storeCatalog.ts and nothing else. A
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
    ar: { title: "متجر داشيو وتسليم", summary: "أدوات مستقلة وباقات ومنتجات من منصتين، لكل منصة حسابها.", platform: "المنصة", all: "الكل", tasks: "المهمة", allTasks: "كل المهام", tools: "أدوات داشيو المستقلة", toolsLine: "تجربة واحدة لكل شخص لكل أداة: 30 دقيقة من أول نتيجة ناجحة لبياناتك، معاينة فقط، ولا خصم تلقائي.", packages: "باقات داشيو", packagesLine: "منصة كاملة للشركة، تبدأ بتجربة ويفعّلها فريق داشيو بعد الاتفاق.", tasleem: "منتجات تسليم", tasleemLine: "تُفتح على موقع تسليم بحسابه الخاص.", details: "التفاصيل", tryTool: "جرّب 30 دقيقة", notify: "قيد التجهيز", start: "ابدأ بهذا المنتج", openTasleem: "جرّب تسليم مجاناً", askTasleem: "اطلبه من تسليم", ready: "جاهز", preparing: "قيد التجهيز", home: "الصفحة الرئيسية", signIn: "تسجيل الدخول", tasleemLogo: "تسليم", lede: "ارفع ملف الموقع كما هو، وجرّب الأداة على بياناتك ثلاثين دقيقة قبل أن تدفع.", startTrial: "جرّب أداة 30 دقيقة", trust1: "كل شركة معزولة عن غيرها في قاعدة البيانات", trust2: "التصدير والتنزيل يُفتحان بعد الدفع فقط", trust3: "التجربة بلا بطاقة ولا خصم تلقائي", trust4: "تجربة واحدة لكل شخص لكل أداة", empty: "لا منتج يطابق هذا الاختيار.", task_data_entry: "إدخال البيانات", task_reports: "التقارير", task_money: "المال والمستخلصات", task_planning: "التخطيط", task_quality: "الجودة", task_investment: "الاستثمار", task_management: "الإدارة" },
    en: { title: "DASHIO and TASLEEM store", summary: "Standalone tools, packages and products from two platforms, each with its own account.", platform: "Platform", all: "All", tasks: "Task", allTasks: "All tasks", tools: "DASHIO standalone tools", toolsLine: "One trial per person per tool: 30 minutes from the first successful result on your own data, preview only, and no automatic charge.", packages: "DASHIO packages", packagesLine: "A whole platform for the company: it starts with a trial and the DASHIO team activates it once agreed.", tasleem: "TASLEEM products", tasleemLine: "They open on TASLEEM's site, with its own account.", details: "Details", tryTool: "Try for 30 minutes", notify: "Being prepared", start: "Start with this product", openTasleem: "Try TASLEEM free", askTasleem: "Ask TASLEEM for it", ready: "Ready", preparing: "Being prepared", home: "Home", signIn: "Sign in", tasleemLogo: "TASLEEM", lede: "Upload the site file as it is, and try the tool on your own data for thirty minutes before you pay.", startTrial: "Try a tool for 30 minutes", trust1: "Each company is kept apart from the others in the database", trust2: "Export and download open only after payment", trust3: "The trial needs no card and charges nothing", trust4: "One trial per person per tool", empty: "No product matches this choice.", task_data_entry: "Data entry", task_reports: "Reports", task_money: "Money and valuations", task_planning: "Planning", task_quality: "Quality", task_investment: "Investment", task_management: "Management" },
    ur: { title: "داشیو اور تسلیم اسٹور", summary: "دو پلیٹ فارمز کے الگ ٹولز، پیکجز اور مصنوعات، ہر ایک کا اپنا اکاؤنٹ۔", platform: "پلیٹ فارم", all: "سب", tasks: "کام", allTasks: "تمام کام", tools: "داشیو کے الگ ٹولز", toolsLine: "ہر شخص کے لیے ہر ٹول کا ایک ٹرائل: آپ کے اپنے ڈیٹا کے پہلے کامیاب نتیجے سے 30 منٹ، صرف جھلک، اور کوئی خودکار کٹوتی نہیں۔", packages: "داشیو پیکجز", packagesLine: "کمپنی کے لیے پورا پلیٹ فارم: ٹرائل سے شروع ہوتا ہے اور معاہدے کے بعد فعال ہوتا ہے۔", tasleem: "تسلیم کی مصنوعات", tasleemLine: "یہ تسلیم کی سائٹ پر اس کے اپنے اکاؤنٹ سے کھلتی ہیں۔", details: "تفصیل", tryTool: "30 منٹ آزمائیں", notify: "تیاری میں", start: "اس پروڈکٹ سے شروع کریں", openTasleem: "تسلیم مفت آزمائیں", askTasleem: "تسلیم سے مانگیں", ready: "تیار", preparing: "تیاری میں", home: "ہوم", signIn: "سائن ان", tasleemLogo: "تسلیم", lede: "سائٹ کی فائل جیسی ہے اپ لوڈ کریں، اور ادائیگی سے پہلے اپنے ڈیٹا پر تیس منٹ ٹول آزمائیں۔", startTrial: "ٹول 30 منٹ آزمائیں", trust1: "ہر کمپنی ڈیٹا بیس میں دوسروں سے الگ رکھی جاتی ہے", trust2: "ایکسپورٹ اور ڈاؤن لوڈ صرف ادائیگی کے بعد کھلتے ہیں", trust3: "ٹرائل کے لیے کارڈ نہیں اور کوئی کٹوتی نہیں", trust4: "ہر شخص کے لیے ہر ٹول کا ایک ٹرائل", empty: "اس انتخاب سے کوئی پروڈکٹ نہیں ملتی۔", task_data_entry: "ڈیٹا اندراج", task_reports: "رپورٹیں", task_money: "رقم اور بل", task_planning: "منصوبہ بندی", task_quality: "کوالٹی", task_investment: "سرمایہ کاری", task_management: "انتظام" },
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

  const card = (item: StoreItem) => (
    <Card as="article" key={item.id} className="flex flex-col gap-3 p-4" data-product={item.id} data-platform={item.platform} data-kind={item.kind}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-base font-semibold">{item.kind === "product" ? item.name[lang] : <Link href={item.pagePath(lang)} className="hover:underline">{item.name[lang]}</Link>}</h3>
        <Badge tone={item.status === "ready" ? "success" : "neutral"}>{item.status === "ready" ? t.ready : t.preparing}</Badge>
      </div>
      <p className="text-sm leading-6 text-muted-foreground">{item.benefit[lang]}</p>
      <div className="mt-auto flex flex-wrap gap-2">
        {item.kind === "product" ? (
          <a className="inline-flex min-h-11 items-center rounded-[var(--radius)] border border-border px-4 text-sm font-semibold md:min-h-10 text-primary" href={item.pagePath(lang)} data-cta={item.status === "ready" ? "open-tasleem" : "ask-tasleem"} rel="noopener">{item.status === "ready" ? t.openTasleem : t.askTasleem}</a>
        ) : (
          <Link href={item.pagePath(lang)} className="inline-flex min-h-11 items-center rounded-[var(--radius)] border border-border px-4 text-sm font-semibold md:min-h-10" data-cta="details">{t.details}</Link>
        )}
        {item.kind === "tool" ? <Button data-cta="try-tool" onClick={() => tryTool(item)}>{item.status === "ready" ? t.tryTool : t.notify}</Button> : null}
        {item.kind === "package" && isCatalogProductCode(item.id) ? <Button data-cta="choose-product" onClick={() => choose(item.id as CatalogProductCode)}>{t.start}</Button> : null}
      </div>
    </Card>
  );
  const section = (key: string, title: string, line: string, items: StoreItem[], mark?: React.ReactNode) => items.length ? (
    <section id={`store-${key}`} className="flex flex-col gap-3" aria-label={title} data-section={key}>
      <div className="flex items-start gap-3">{mark}<div><h2 className="text-xl font-semibold">{title}</h2><p className="text-sm text-muted-foreground">{line}</p></div></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{items.map(card)}</div>
    </section>
  ) : null;

  // Direction C (owner's order 21-12): the page stands on DASHIO's own colours (.store-c in index.css). TASLEEM's mark appears only beside its own products,
  // as the name of where they open, never in DASHIO's header.
  return (
    <DirectionProvider direction="a">
      <main className="store-c min-h-screen bg-background text-foreground">
        <header className="sticky top-0 z-10 border-b border-border bg-background/95"><div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-8">
          <Link href="/" aria-label={t.home} className="flex items-center gap-2.5"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} className="rounded-[10px] ring-1 ring-border" /><span dir="ltr" className="text-xl font-bold">Dashio</span></Link>
          <div className="flex items-center gap-2"><LanguageToggle dark />{isAuthenticated ? null : <Button variant="secondary" onClick={() => startLogin()}>{t.signIn}</Button>}</div>
        </div></header>
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 md:px-8 md:py-8">
          <section className="grid items-start gap-6 lg:grid-cols-2" data-section="hero">
            <div className="flex flex-col gap-4">
              <PageIntro title={t.title} summary={t.summary} />
              <p className="max-w-xl text-2xl font-bold leading-tight md:text-3xl">{t.lede}</p>
              <div><a href="#store-tools" className="inline-flex min-h-11 items-center rounded-[var(--radius)] bg-primary px-6 text-base font-bold text-primary-foreground" data-cta="hero-trial">{t.startTrial}</a></div>
            </div>
            {showZero ? <ZeroDataEntryExample /> : null}
          </section>
          <ul className="grid gap-3 border-y border-border py-5 text-sm sm:grid-cols-2 xl:grid-cols-4" aria-label={t.toolsLine} data-section="trust">
            {[t.trust1, t.trust2, t.trust3, t.trust4].map(line => (
              <li key={line} className="flex items-start gap-2"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className="mt-0.5 shrink-0"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-primary" /></svg><span>{line}</span></li>
            ))}
          </ul>
          <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
            <Segmented label={t.platform} value={platform} onValueChange={value => setPlatform(value as "ALL" | StorePlatform)} options={[{ value: "ALL", label: t.all }, { value: "DASHIO", label: "DASHIO" }, { value: "TASLEEM", label: t.tasleemLogo }]} />
            <Segmented layout="grid" columns={4} label={t.tasks} value={task} onValueChange={value => setTask(value as "ALL" | StoreTask)} options={[{ value: "ALL", label: t.allTasks }, ...STORE_TASKS.map(value => ({ value, label: taskLabel(value) }))]} />
          </div>
          {section("tools", t.tools, t.toolsLine, tools)}
          {platform !== "TASLEEM" ? <StorePrices /> : null}
          {section("packages", t.packages, t.packagesLine, packages)}
          {section("tasleem", t.tasleem, t.tasleemLine, tasleem, <img src="/brand/partner/tasleem-mark.svg" alt={t.tasleemLogo} width={28} height={28} className="mt-1 shrink-0 rounded-md bg-white p-0.5" />)}
          {tools.length + packages.length + tasleem.length === 0 ? <p className="text-sm" role="status">{t.empty}</p> : null}
        </div>
      </main>
    </DirectionProvider>
  );
}
