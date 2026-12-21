import { LanguageToggle } from "@/components/LanguageToggle";
import { Badge, Button, Card, DirectionProvider, Logo, PageIntro, Segmented } from "@/components/ds";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CHOSEN_PRODUCT_KEY, isCatalogProductCode, type CatalogLanguage, type CatalogProductCode } from "@shared/productCatalog";
import { DASHIO_PACKAGES, DASHIO_TOOLS, STORE_TASKS, TASLEEM_PRODUCTS, toolSlug, type StoreItem, type StorePlatform, type StoreTask } from "@shared/storeCatalog";
import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { ZeroDataEntryExample } from "./ZeroDataEntryExample";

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
    ar: { title: "متجر داشيو وتسليم", summary: "أدوات مستقلة وباقات ومنتجات من منصتين، لكل منصة حسابها.", platform: "المنصة", all: "الكل", tasks: "المهمة", allTasks: "كل المهام", tools: "أدوات داشيو المستقلة", toolsLine: "تجربة واحدة لكل شخص لكل أداة: 30 دقيقة من أول نتيجة ناجحة لبياناتك، معاينة فقط، ولا خصم تلقائي.", packages: "باقات داشيو", packagesLine: "منصة كاملة للشركة، تبدأ بتجربة ويفعّلها فريق داشيو بعد الاتفاق.", tasleem: "منتجات تسليم", tasleemLine: "تُفتح على موقع تسليم بحسابه الخاص.", details: "التفاصيل", tryTool: "جرّب 30 دقيقة", notify: "قيد التجهيز", start: "ابدأ بهذا المنتج", openTasleem: "افتح في تسليم", ready: "جاهز", preparing: "قيد التجهيز", home: "الصفحة الرئيسية", signIn: "تسجيل الدخول", tasleemLogo: "تسليم", empty: "لا منتج يطابق هذا الاختيار.", task_data_entry: "إدخال البيانات", task_reports: "التقارير", task_money: "المال والمستخلصات", task_planning: "التخطيط", task_quality: "الجودة", task_investment: "الاستثمار", task_management: "الإدارة" },
    en: { title: "DASHIO and TASLEEM store", summary: "Standalone tools, packages and products from two platforms, each with its own account.", platform: "Platform", all: "All", tasks: "Task", allTasks: "All tasks", tools: "DASHIO standalone tools", toolsLine: "One trial per person per tool: 30 minutes from the first successful result on your own data, preview only, and no automatic charge.", packages: "DASHIO packages", packagesLine: "A whole platform for the company: it starts with a trial and the DASHIO team activates it once agreed.", tasleem: "TASLEEM products", tasleemLine: "They open on TASLEEM's site, with its own account.", details: "Details", tryTool: "Try for 30 minutes", notify: "Being prepared", start: "Start with this product", openTasleem: "Open in TASLEEM", ready: "Ready", preparing: "Being prepared", home: "Home", signIn: "Sign in", tasleemLogo: "TASLEEM", empty: "No product matches this choice.", task_data_entry: "Data entry", task_reports: "Reports", task_money: "Money and valuations", task_planning: "Planning", task_quality: "Quality", task_investment: "Investment", task_management: "Management" },
    ur: { title: "داشیو اور تسلیم اسٹور", summary: "دو پلیٹ فارمز کے الگ ٹولز، پیکجز اور مصنوعات، ہر ایک کا اپنا اکاؤنٹ۔", platform: "پلیٹ فارم", all: "سب", tasks: "کام", allTasks: "تمام کام", tools: "داشیو کے الگ ٹولز", toolsLine: "ہر شخص کے لیے ہر ٹول کا ایک ٹرائل: آپ کے اپنے ڈیٹا کے پہلے کامیاب نتیجے سے 30 منٹ، صرف جھلک، اور کوئی خودکار کٹوتی نہیں۔", packages: "داشیو پیکجز", packagesLine: "کمپنی کے لیے پورا پلیٹ فارم: ٹرائل سے شروع ہوتا ہے اور معاہدے کے بعد فعال ہوتا ہے۔", tasleem: "تسلیم کی مصنوعات", tasleemLine: "یہ تسلیم کی سائٹ پر اس کے اپنے اکاؤنٹ سے کھلتی ہیں۔", details: "تفصیل", tryTool: "30 منٹ آزمائیں", notify: "تیاری میں", start: "اس پروڈکٹ سے شروع کریں", openTasleem: "تسلیم میں کھولیں", ready: "تیار", preparing: "تیاری میں", home: "ہوم", signIn: "سائن ان", tasleemLogo: "تسلیم", empty: "اس انتخاب سے کوئی پروڈکٹ نہیں ملتی۔", task_data_entry: "ڈیٹا اندراج", task_reports: "رپورٹیں", task_money: "رقم اور بل", task_planning: "منصوبہ بندی", task_quality: "کوالٹی", task_investment: "سرمایہ کاری", task_management: "انتظام" },
  });
  const taskLabel = (value: StoreTask) => t[`task_${value}` as keyof typeof t];
  const choose = (code: CatalogProductCode) => {
    try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, code); } catch { /* no storage: the choice is only a convenience, the person picks the plan again */ }
    if (isAuthenticated) navigate("/"); else startLogin();
  };
  const tryTool = (item: StoreItem) => {
    try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, item.id); } catch { /* the try page is reached again from the store */ }
    if (isAuthenticated) navigate(`/try/${toolSlug(item.id)}`); else startLogin();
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
          <a className="inline-flex min-h-10 items-center rounded-md border border-border px-3 text-sm font-semibold text-primary" href={item.pagePath(lang)} data-cta="open-tasleem" rel="noopener">{t.openTasleem}</a>
        ) : (
          <Link href={item.pagePath(lang)} className="inline-flex min-h-10 items-center rounded-md border border-border px-3 text-sm font-semibold" data-cta="details">{t.details}</Link>
        )}
        {item.kind === "tool" ? <Button size="sm" data-cta="try-tool" onClick={() => tryTool(item)}>{item.status === "ready" ? t.tryTool : t.notify}</Button> : null}
        {item.kind === "package" && isCatalogProductCode(item.id) ? <Button size="sm" data-cta="choose-product" onClick={() => choose(item.id as CatalogProductCode)}>{t.start}</Button> : null}
      </div>
    </Card>
  );
  const section = (key: string, title: string, line: string, items: StoreItem[]) => items.length ? (
    <section className="flex flex-col gap-3" aria-label={title} data-section={key}>
      <div><h2 className="text-lg font-semibold">{title}</h2><p className="text-sm text-muted-foreground">{line}</p></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{items.map(card)}</div>
    </section>
  ) : null;

  return (
    <DirectionProvider direction="a">
      <main className="min-h-screen bg-background text-foreground">
        <header className="border-b border-border bg-card"><div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3 md:px-8">
          <div className="flex items-center gap-3"><Link href="/" aria-label={t.home}><Logo size={28} /></Link><span aria-hidden="true" className="h-6 w-px bg-border" /><img src="/brand/partner/tasleem-mark.svg" alt={t.tasleemLogo} width={28} height={28} /></div>
          <div className="flex items-center gap-2"><LanguageToggle />{isAuthenticated ? null : <Button variant="secondary" size="sm" onClick={() => startLogin()}>{t.signIn}</Button>}</div>
        </div></header>
        <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
          <PageIntro title={t.title} summary={t.summary} />
          <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
            <Segmented label={t.platform} value={platform} onValueChange={value => setPlatform(value as "ALL" | StorePlatform)} options={[{ value: "ALL", label: t.all }, { value: "DASHIO", label: "DASHIO" }, { value: "TASLEEM", label: t.tasleemLogo }]} />
            <Segmented label={t.tasks} value={task} onValueChange={value => setTask(value as "ALL" | StoreTask)} options={[{ value: "ALL", label: t.allTasks }, ...STORE_TASKS.map(value => ({ value, label: taskLabel(value) }))]} />
          </div>
          {showZero ? <ZeroDataEntryExample /> : null}
          {section("tools", t.tools, t.toolsLine, tools)}
          {section("packages", t.packages, t.packagesLine, packages)}
          {section("tasleem", t.tasleem, t.tasleemLine, tasleem)}
          {tools.length + packages.length + tasleem.length === 0 ? <p className="text-sm" role="status">{t.empty}</p> : null}
        </div>
      </main>
    </DirectionProvider>
  );
}
