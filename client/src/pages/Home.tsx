import { MfaGate } from "@/components/MfaGate";
import { useAuth } from "@/_core/hooks/useAuth";
import { BrandIcon, BrandMark } from "@/components/BrandMark";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Button as UiButton } from "@/components/ui/button";
import { Badge, Button, Card, DirectionProvider, Field, Logo, PageIntro, Select, SkeletonRows, TextInput } from "@/components/ds";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { fieldMessage, numberFieldError, requiredFieldError, slugFieldError } from "@/lib/formValidation";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { slugFromName } from "@shared/slug";
import { Activity, ArrowUpRight, BarChart3, Building2, CircleAlert, ClipboardCheck, Gauge, Layers3, PackageCheck, ShieldCheck, UsersRound } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { FIELD_LANDING_KEY, fieldLandingPath, singleActiveTenant } from "@/lib/fieldLanding";
import { levelHref } from "@/lib/levels";
import { SourceNotice } from "@/components/SectionResilience";
import { enumLabel, permissionLabel, productLabel } from "@/lib/labels";
import { pickLanguage } from "@/lib/language";
import { planLabel } from "@/lib/planNames";
import { CHOSEN_PRODUCT_KEY, productByCode } from "@shared/productCatalog";

/** The DASHIO platform's own page (once the site's root, now /dashio): what the platform does for a company, with sign-in. */
export function PlatformLanding() { return <GuestLanding />; }

// Owner, 2026-12-27 («لا اريد للي داخل المنصة ان يروا المتجر ابداً»): the platform's page has no way to the store (its two «Store» links are gone), and
// signing in from it opens the workspace, not this page again.
function GuestLanding() {
  const { isArabic, language } = useLanguage();
  const t = pickLanguage(language, { ar: { signIn: "تسجيل الدخول", tag: "نظام تشغيل مشاريع المؤسسات", title: "إدارة المشروع من الحقيقة التشغيلية، لا من الجداول المتفرقة.", intro: "منصة واحدة تربط البرنامج الزمني والتكلفة والـBOQ والمشتريات والمستودعات والموارد، مع صلاحيات واضحة لكل مستوى إداري.", enter: "ادخل إلى مساحة العمل الآمنة", explore: "استكشف قدرات المنصة", proof: "مصدر واحد لكل قرار", proofText: "تنتقل من المؤشر إلى السجل الأصلي دون فقدان السياق.", tenant: "عزل بيانات الشركات", tenantText: "تُفحص العضوية والاستحقاقات والنطاق قبل كل وصول محمي.", evm: "EVM وضبط التكلفة", evmText: "PV وEV وAC وCPI وSPI وEAC وVAC مرتبطة بسجلات قابلة للمراجعة.", planning: "التخطيط والجدول", planningText: "WBS والأنشطة والتقدم والاستيراد المحكوم من Excel وXER.", commercial: "المقاولون والعقود", commercialText: "BOQ وطلبات المواد وأوامر الشراء والمستخلصات والفواتير.", people: "الأدوار والموارد", peopleText: "إسناد الموظفين والحضور والساعات ومؤشرات الأداء ضمن نطاق المشروع.", materials: "المواد والمستودعات", materialsText: "كميات مطلوبة ومصروفة وأرصدة مشتقة مع منع الرصيد السالب.", rolesTitle: "كل مستوى يرى القرار الذي يخصه", rolesText: "المستوى التنفيذي يرى صورة المحفظة، ومكتب إدارة المشاريع يرى الاستثناءات، ومدير المشروع يقود التفاصيل اليومية.", executive: "المستوى التنفيذي", executiveText: "مؤشرات المحفظة والقرارات والتعرض العام.", pmo: "مكتب إدارة المشاريع (PMO)", pmoText: "التخطيط والمخاطر والصحة والاستثناءات عبر المشاريع.", project: "إدارة المشروع", projectText: "WBS وEVM والتكلفة والمواد والمستندات.", trust: "مصمم للحكم قبل البيع", trustText: "لا تُخفى البيانات الناقصة داخل أرقام صفرية، ولا تُفتح صلاحية بلا نطاق أو تدقيق.", ctaTitle: "ابدأ من واقع مشاريعك", ctaText: "أدخل إلى مساحة العمل أو أنشئ بيئة تجريبية محكومة عندما تكون جاهزًا.", footer: "منصة Dashio المستقلة" , controlRoom: "غرفة تحكم DASHIO", operatingLayers: "طبقات التشغيل", governedByRole: "مُدارة حسب الدور", readyWhenYouAre: "جاهزون عندما تكون جاهزًا", languagesLine: "العربية · English · RTL · LTR" }, en: { signIn: "Sign in", tag: "ENTERPRISE PROJECT OPERATING SYSTEM", title: "Run projects from operational truth, not scattered spreadsheets.", intro: "One governed platform connecting schedule, cost, BOQ, procurement, warehouses and people—with clear responsibility at every management level.", enter: "Enter secure workspace", explore: "Explore the operating model", proof: "One source for every decision", proofText: "Move from a signal to the source record without losing context.", tenant: "Tenant isolation", tenantText: "Membership, entitlement and scope are checked before every protected access.", evm: "EVM and cost control", evmText: "PV, EV, AC, CPI, SPI, EAC and VAC stay tied to auditable records.", planning: "Planning and schedule", planningText: "WBS, activities, progress and governed Excel/XER imports.", commercial: "Contractors and contracts", commercialText: "BOQ, requisitions, purchase orders, subcontract certificates and invoices.", people: "Roles and resources", peopleText: "Employee assignments, attendance, time and performance signals inside project scope.", materials: "Materials and warehouses", materialsText: "Requested, issued and derived on-hand quantities with negative-balance protection.", rolesTitle: "Every level sees the decision it owns", rolesText: "EXECUTIVE sees the portfolio, PMO sees exceptions, and the project manager leads daily delivery.", executive: "EXECUTIVE", executiveText: "Portfolio signals, decisions and enterprise exposure.", pmo: "PMO", pmoText: "Planning, risk, health and exceptions across projects.", project: "PROJECT", projectText: "WBS, EVM, cost, materials and controlled documents.", trust: "Governance before claims", trustText: "Missing data is never hidden as zero, and no permission exists without scope and audit.", ctaTitle: "Start from your project reality", ctaText: "Enter the secure workspace or create a governed trial when you are ready.", footer: "Independent Dashio platform" , controlRoom: "DASHIO CONTROL ROOM", operatingLayers: "OPERATING LAYERS", governedByRole: "GOVERNED BY ROLE", readyWhenYouAre: "READY WHEN YOU ARE", languagesLine: "Arabic · English · RTL · LTR" }, ur: { signIn: "سائن ان", tag: "ادارہ جاتی پروجیکٹ آپریٹنگ سسٹم", title: "پروجیکٹس کو بکھری ہوئی اسپریڈ شیٹس کے بجائے عملی حقائق سے چلائیں۔", intro: "ایک منظم پلیٹ فارم جو شیڈول، لاگت، BOQ، خریداری، گودام اور افرادی قوت کو جوڑتا ہے، اور ہر انتظامی سطح پر ذمہ داری واضح رکھتا ہے۔", enter: "محفوظ ورک اسپیس میں داخل ہوں", explore: "آپریٹنگ ماڈل دیکھیں", proof: "ہر فیصلے کے لیے ایک ہی ماخذ", proofText: "سیاق و سباق کھوئے بغیر اشارے سے اصل ریکارڈ تک جائیں۔", tenant: "کمپنی کی علیحدگی", tenantText: "ہر محفوظ رسائی سے پہلے رکنیت، حق اور دائرے کی جانچ کی جاتی ہے۔", evm: "EVM اور لاگت کنٹرول", evmText: "PV، EV، AC، CPI، SPI، EAC اور VAC جانچ کے قابل ریکارڈز سے منسلک رہتے ہیں۔", planning: "منصوبہ بندی اور شیڈول", planningText: "WBS، سرگرمیاں، پیش رفت اور منظم Excel/XER درآمدات۔", commercial: "ٹھیکیدار اور معاہدے", commercialText: "BOQ، درخواستیں، خریداری کے آرڈرز، ذیلی ٹھیکے کے سرٹیفکیٹ اور انوائسز۔", people: "کردار اور وسائل", peopleText: "پروجیکٹ کے دائرے میں ملازمین کی تفویض، حاضری، وقت اور کارکردگی کے اشارے۔", materials: "مواد اور گودام", materialsText: "منفی بقایا سے تحفظ کے ساتھ درخواست شدہ، جاری شدہ اور موجودہ مقدار کا حساب۔", rolesTitle: "ہر سطح اپنے فیصلے دیکھتی ہے", rolesText: "اعلیٰ انتظامیہ پورٹ فولیو دیکھتا ہے، PMO استثناء دیکھتا ہے، اور پروجیکٹ مینیجر روزانہ کی ترسیل کی قیادت کرتا ہے۔", executive: "اعلیٰ انتظامیہ", executiveText: "پورٹ فولیو کے اشارے، فیصلے اور ادارہ جاتی تعرض۔", pmo: "PMO", pmoText: "تمام پروجیکٹس میں منصوبہ بندی، خطرات، صحت اور استثناء۔", project: "PROJECT", projectText: "WBS، EVM، لاگت، مواد اور کنٹرولڈ دستاویزات۔", trust: "دعووں سے پہلے گورننس", trustText: "غائب ڈیٹا کو کبھی صفر بنا کر نہیں چھپایا جاتا، اور کوئی اجازت دائرے اور آڈٹ کے بغیر موجود نہیں ہوتی۔", ctaTitle: "اپنے پروجیکٹ کی حقیقت سے شروع کریں", ctaText: "جب آپ تیار ہوں تو محفوظ ورک اسپیس میں داخل ہوں یا منظم آزمائشی ورک اسپیس بنائیں۔", footer: "آزاد Dashio پلیٹ فارم" , controlRoom: "DASHIO کنٹرول روم", operatingLayers: "آپریٹنگ پرتیں", governedByRole: "کردار کے مطابق منظم", readyWhenYouAre: "جب آپ تیار ہوں تو ہم تیار ہیں", languagesLine: "اردو · English · RTL · LTR" } });

  return (
    <main className="relative overflow-hidden bg-[var(--dashio-bg-dark)] text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-60 [background-image:linear-gradient(color-mix(in_oklab,var(--dashio-aqua)_5.5%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_oklab,var(--dashio-aqua)_5.5%,transparent)_1px,transparent_1px)] [background-size:44px_44px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -end-32 top-28 h-96 w-96 rounded-full bg-[var(--dashio-indigo)]/25 blur-[130px]" />
      <header className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6" data-platform-header><BrandMark onDark className="h-9 w-auto max-w-36" /><nav className="hidden items-center gap-6 text-sm text-hero-foreground/80 md:flex"><a href="#capabilities" className="transition-colors hover:text-white">{t.explore}</a><a href="#roles" className="transition-colors hover:text-white">{t.rolesTitle}</a></nav><div className="flex min-w-0 flex-wrap items-center justify-end gap-2"><LanguageToggle dark /><UiButton variant="outline" className="border-white/20 bg-white/[.03] text-white hover:bg-white/10 hover:text-white" onClick={() => startLogin("/workspace")}>{t.signIn}</UiButton></div></header>
      <section className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 lg:min-h-[calc(100vh-96px)] lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,.9fr)] lg:py-16"><div><div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--dashio-aqua)]/20 bg-[var(--dashio-aqua)]/10 px-3 py-1.5 text-xs font-semibold tracking-[.12em] text-[var(--dashio-aqua)]"><Activity className="h-3.5 w-3.5" />{t.tag}</div><h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-7xl">{t.title}</h1><p className="mt-6 max-w-2xl text-base leading-8 text-hero-foreground/80 sm:text-lg">{t.intro}</p><div className="mt-8 flex flex-wrap gap-3"><UiButton className="bg-[var(--dashio-aqua)] px-5 text-[var(--dashio-ink)] hover:bg-[var(--dashio-aqua-deep)]" onClick={() => startLogin("/workspace")}>{t.enter}<ArrowUpRight className="ms-2 h-4 w-4" /></UiButton><a href="#capabilities" className="inline-flex items-center rounded-md border border-white/15 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10">{t.explore}</a></div></div><div className="rounded-[24px] border border-white/10 bg-[linear-gradient(145deg,color-mix(in_oklab,var(--dashio-surface-dark)_92%,transparent),color-mix(in_oklab,var(--dashio-surface-dark)_86%,transparent))] p-5 shadow-2xl shadow-black/20 backdrop-blur"><div className="flex items-center justify-between border-b border-white/10 pb-4"><div><p className="text-xs font-semibold tracking-[.14em] text-[var(--dashio-aqua)]">{t.controlRoom}</p><p className="mt-1 text-sm font-semibold">{t.proof}</p></div><BrandIcon className="h-9 w-9" alt="Dashio" /></div><div className="mt-4 grid gap-3"><LandingSignal icon={ShieldCheck} title={t.tenant} text={t.tenantText} /><LandingSignal icon={Gauge} title={t.evm} text={t.evmText} /><LandingSignal icon={ClipboardCheck} title={t.proof} text={t.proofText} /></div></div></section>
      <section id="capabilities" className="relative mx-auto max-w-7xl scroll-mt-10 px-5 py-20"><div className="max-w-2xl"><p className="text-xs font-bold tracking-[.16em] text-[var(--dashio-aqua)]">{t.operatingLayers}</p><h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{t.explore}</h2></div><div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Capability icon={BarChart3} title={t.planning} text={t.planningText} /><Capability icon={Gauge} title={t.evm} text={t.evmText} /><Capability icon={Layers3} title={t.commercial} text={t.commercialText} /><Capability icon={UsersRound} title={t.people} text={t.peopleText} /><Capability icon={PackageCheck} title={t.materials} text={t.materialsText} /><Capability icon={ShieldCheck} title={t.trust} text={t.trustText} /></div></section>
      <section id="roles" className="relative border-y border-white/10 bg-white/[.03] px-5 py-20"><div className="mx-auto max-w-7xl"><div className="grid gap-8 lg:grid-cols-[.8fr_1.2fr] lg:items-end"><div><p className="text-xs font-bold tracking-[.16em] text-[var(--dashio-aqua)]">{t.governedByRole}</p><h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{t.rolesTitle}</h2></div><p className="max-w-2xl text-base leading-8 text-hero-foreground/80">{t.rolesText}</p></div><div className="mt-10 grid gap-4 md:grid-cols-3"><RoleCard title={t.executive} text={t.executiveText} accent="text-[var(--dashio-aqua)]" /><RoleCard title={t.pmo} text={t.pmoText} accent="text-[var(--dashio-indigo-soft)]" /><RoleCard title={t.project} text={t.projectText} accent="text-white" /></div></div></section>
      <section className="relative mx-auto max-w-7xl px-5 py-20"><div className="rounded-[28px] border border-[var(--dashio-aqua)]/20 bg-[linear-gradient(135deg,color-mix(in_oklab,var(--dashio-indigo)_28%,transparent),color-mix(in_oklab,var(--dashio-aqua)_12%,transparent))] p-8 sm:p-12"><div className="max-w-3xl"><p className="text-xs font-bold tracking-[.16em] text-[var(--dashio-aqua)]">{t.readyWhenYouAre}</p><h2 className="mt-3 text-3xl font-semibold sm:text-4xl">{t.ctaTitle}</h2><p className="mt-4 text-base leading-8 text-hero-foreground/80">{t.ctaText}</p><UiButton className="mt-7 bg-[var(--dashio-aqua)] text-[var(--dashio-ink)] hover:bg-[var(--dashio-aqua-deep)]" onClick={() => startLogin("/workspace")}>{t.enter}<ArrowUpRight className="ms-2 h-4 w-4" /></UiButton></div></div><footer className="flex flex-wrap justify-between gap-4 py-8 text-xs text-hero-foreground/70"><span>{t.footer}</span><span>{t.languagesLine}</span></footer></section>
    </main>
  );
}

function LandingSignal({ icon: Icon, title, text }: { icon: typeof ShieldCheck; title: string; text: string }) {
  return <article className="grid grid-cols-[auto_1fr] gap-3 rounded-[var(--radius-md)] border border-white/10 bg-black/10 p-4"><Icon className="h-5 w-5 text-[var(--dashio-aqua)]" /><div><p className="font-semibold">{title}</p><p className="mt-1 text-sm leading-6 text-hero-foreground/80">{text}</p></div></article>;
}

function Capability({ icon: Icon, title, text }: { icon: typeof BarChart3; title: string; text: string }) {
  return <article className="rounded-[var(--radius-md)] border border-white/10 bg-white/[.04] p-5 transition-colors hover:border-[var(--dashio-aqua)]/40 hover:bg-white/[.07]"><Icon className="h-6 w-6 text-[var(--dashio-aqua)]" /><h3 className="mt-5 text-lg font-semibold">{title}</h3><p className="mt-2 text-sm leading-7 text-hero-foreground/75">{text}</p></article>;
}

function RoleCard({ title, text, accent }: { title: string; text: string; accent: string }) {
  return <article className="rounded-[var(--radius-md)] border border-white/10 bg-[var(--dashio-bg-dark)] p-5"><p className={`text-xs font-bold tracking-[.16em] ${accent}`}>{title}</p><p className="mt-4 leading-7 text-hero-foreground/80">{text}</p></article>;
}

export default function Home() {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const { isArabic, language } = useLanguage();
  const tenants = trpc.tenant.mine.useQuery(undefined, { enabled: isAuthenticated });
  // Q-4 part 2: a site engineer with one project opens straight on «Progress update» (client/src/lib/fieldLanding.ts), once per browser session
  const [, navigate] = useLocation();
  const onlyTenant = singleActiveTenant(tenants.data);
  const access = trpc.accessSummary.mine.useQuery({ tenantId: onlyTenant ?? "" }, { enabled: Boolean(onlyTenant), staleTime: 30_000, retry: 1 });
  // a failed reading only means no shortcut: the workspace is shown as for everyone (nothing on the page depends on it)
  const landing = access.isError ? null : fieldLandingPath(onlyTenant, access.data);
  // Everyone else with one active company opens on the dashboard of their own level (company, portfolio, project or warehouse: the server decides it per assignment,
  // `levelReads.entry`). A person with no level stays on the workspace. Same once-per-session guard, so «Workspace» stays reachable.
  const accessSettled = Boolean(onlyTenant) && (access.isSuccess || access.isError);
  const level = trpc.levelReads.entry.useQuery({ tenantId: onlyTenant ?? "" }, { enabled: accessSettled && !landing, staleTime: 30_000, retry: 1 });
  // a failed reading only means no shortcut: the workspace is shown as for everyone
  const levelTarget = !level.isError && onlyTenant && level.data ? levelHref(onlyTenant, level.data.level, "projectId" in level.data ? level.data.projectId : undefined) : null;
  const destination = landing ?? levelTarget;
  useEffect(() => {
    if (!destination) return;
    try { if (sessionStorage.getItem(FIELD_LANDING_KEY)) return; sessionStorage.setItem(FIELD_LANDING_KEY, "1"); } catch { /* no storage: still go, the guard is only for coming back */ }
    navigate(destination);
  }, [destination, navigate]);
  const plans = trpc.selfService.plans.useQuery(undefined, { enabled: isAuthenticated });
  const [legalName, setLegalName] = useState("");
  const [slug, setSlug] = useState("");
  const [planCode, setPlanCode] = useState("");
  // GPT-D95: a product chosen on /products preselects its standalone plan, once, if that plan is offered; the person can still pick another.
  useEffect(() => {
    if (planCode || !plans.data?.length) return;
    let chosen: string | null = null;
    try { chosen = sessionStorage.getItem(CHOSEN_PRODUCT_KEY); } catch { /* no storage: nothing to preselect */ }
    const product = chosen ? productByCode(chosen) : undefined;
    if (product && plans.data.some(plan => plan.code === product.standalonePlan)) setPlanCode(product.standalonePlan);
  }, [plans.data, planCode]);
  const [seats, setSeats] = useState("1");
  // The short name follows the legal name until the person types in it; after that it is theirs, and the suggestion stops.
  const [slugEdited, setSlugEdited] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [createdTenantId, setCreatedTenantId] = useState<string | null>(null);
  const signup = trpc.selfService.signup.useMutation({
    onSuccess: result => {
      setCreatedTenantId(result.tenantId);
      void tenants.refetch();
    },
  });
  const t = pickLanguage(language, { ar: { signOut: "تسجيل الخروج", slugHint: "أحرف إنجليزية صغيرة وأرقام وشرطة فقط، مثل: fanaa", workspace: "مساحة عملك التشغيلية", hero: "مشاريع المؤسسات، محكومة بالتصميم.", sub: "مساحة عزل واحدة لكل شركة، مع مؤشرات EVM وضوابط الوصول في طبقة تشغيل موحدة.", loading: "جارٍ تحميل وصول الشركة…", registry: "فتح سجل المشاريع", start: "ابدأ بحدود شركتك", startText: "أنشئ مساحة تجريبية من كتالوج خطط مُدار خادميًا. تُعين تلقائيًا مالك الشركة ولا تخزن بيانات بطاقة دفع.", warning: "يتطلب المسار بريدًا في حسابك ويطبق حدًا مؤقتًا لمحاولات الإنشاء. الأسعار المعلنة في المتجر، ولا بطاقة ولا خصم قبل أن تطلب الاشتراك.", create: "بدء مساحة عمل تجريبية", legal: "الاسم القانوني", slug: "الاسم المختصر لمساحة العمل", plan: "الخطة", seats: "المقاعد", loadingPlans: "جارٍ تحميل الخطط…", inviteOnlyTitle: "الدخول بدعوة", inviteOnlyText: "لا توجد شركة مرتبطة بحسابك. اطلب من مدير شركتك دعوتك، أو من مالك المنصة إنشاء شركتك.", platformAdmin: "إدارة المنصة", platformAdminText: "الشركات والخطط والتراخيص في مكان واحد (لمالك المنصة فقط).", choosePlan: "اختر الخطة", plansFailed: "تعذّر تحميل الخطط", plansEmpty: "لا توجد خطة متاحة بعد. لم يُنشأ شيء — أبلغ مالك المنصة ليزرع كتالوج الخطط.", creating: "جارٍ إنشاء مساحة العمل الآمنة…", submit: "إنشاء مساحة العمل", workspacesLoadFailure: "تعذر تحميل مساحات العمل الحالية. لم يُعرض نموذج الإنشاء لتجنب إنشاء مساحة مكررة.", reloadWorkspaces: "إعادة تحميل مساحات العمل", created: "أُنشئت مساحة العمل التجريبية بنجاح. يمكنك الآن فتح سجل مشاريعها." , tenantLabel: "الشركة", evm: "EVM", auditLabel: "التدقيق", setupWizardLine: "معالج الإعداد: مشروع واستيراد ودعوات", continueSetup: "أكمل الإعداد بالمعالج", planList: "قائمة الخطط" }, en: { signOut: "Sign out", slugHint: "Lowercase English letters, digits and dashes only, for example: fanaa", workspace: "YOUR OPERATING WORKSPACE", hero: "Enterprise projects, governed by design.", sub: "One isolated operating boundary per company, with EVM signals and access controls in a unified operating layer.", loading: "Loading organization access…", registry: "Open project registry", start: "Start with your company boundary", startText: "Create a trial workspace from a server-managed plan catalog. It assigns the Tenant Owner automatically and never stores payment-card data.", warning: "The flow requires an email on your account and applies a temporary creation limit. Announced prices are in the store; no card and no charge before you ask to subscribe.", create: "Start a trial workspace", legal: "Legal name", slug: "Workspace slug", plan: "Plan", seats: "Seats", loadingPlans: "Loading plans…", inviteOnlyTitle: "Access is by invitation", inviteOnlyText: "No company is linked to your account. Ask your company administrator to invite you, or the platform owner to create your company.", platformAdmin: "Platform administration", platformAdminText: "Companies, plans and licences in one place (platform owner only).", choosePlan: "Choose a plan", plansFailed: "Plans could not be loaded", plansEmpty: "No plan is available yet. Nothing was created — ask the platform owner to plant the plan catalogue.", creating: "Creating secure workspace…", submit: "Create workspace", workspacesLoadFailure: "Your current workspaces could not be loaded. The creation form is hidden to avoid creating a duplicate workspace.", reloadWorkspaces: "Reload workspaces", created: "The trial workspace was created. You can now open its project registry." , tenantLabel: "TENANT", evm: "EVM", auditLabel: "AUDIT", setupWizardLine: "Setup wizard: project, import, invitations", continueSetup: "Continue with the setup wizard", planList: "The plan list" }, ur: { signOut: "سائن آؤٹ", slugHint: "صرف چھوٹے انگریزی حروف، ہندسے اور ڈیش، مثلاً: fanaa", workspace: "آپ کا آپریٹنگ ورک اسپیس", hero: "ادارہ جاتی پروجیکٹس، ڈیزائن ہی سے منظم۔", sub: "ہر کمپنی کے لیے ایک الگ آپریٹنگ حد، جس میں EVM کے اشارے اور رسائی کے کنٹرولز ایک متحد آپریٹنگ تہہ میں ہوں۔", loading: "ادارے کی رسائی لوڈ ہو رہی ہے…", registry: "پروجیکٹ رجسٹر کھولیں", start: "اپنی کمپنی کی حد سے شروع کریں", startText: "سرور کے منظم پلان کیٹلاگ سے آزمائشی ورک اسپیس بنائیں۔ یہ خودکار طور پر کمپنی کا مالک مقرر کرتا ہے اور ادائیگی کارڈ کا ڈیٹا کبھی محفوظ نہیں کرتا۔", warning: "اس عمل کے لیے آپ کے اکاؤنٹ پر ای میل ضروری ہے اور اس پر بنانے کی عارضی حد لاگو ہوتی ہے۔ اعلان شدہ قیمتیں اسٹور میں ہیں؛ سبسکرپشن کی درخواست سے پہلے نہ کارڈ، نہ کٹوتی۔", create: "آزمائشی ورک اسپیس شروع کریں", legal: "قانونی نام", slug: "ورک اسپیس کا شناختی نام (slug)", plan: "پلان", seats: "نشستیں", loadingPlans: "پلانز لوڈ ہو رہے ہیں…", inviteOnlyTitle: "رسائی صرف دعوت پر", inviteOnlyText: "آپ کے اکاؤنٹ سے کوئی کمپنی منسلک نہیں۔ اپنی کمپنی کے منتظم سے دعوت مانگیں، یا پلیٹ فارم کے مالک سے اپنی کمپنی بنوائیں۔", platformAdmin: "پلیٹ فارم کا انتظام", platformAdminText: "کمپنیاں، پلانز اور لائسنس ایک جگہ (صرف پلیٹ فارم کے مالک کے لیے)۔", choosePlan: "پلان منتخب کریں", plansFailed: "پلانز لوڈ نہیں ہو سکے", plansEmpty: "ابھی کوئی پلان دستیاب نہیں۔ کچھ نہیں بنایا گیا — پلیٹ فارم کے مالک سے پلان کیٹلاگ شامل کرنے کو کہیں۔", creating: "محفوظ ورک اسپیس بنایا جا رہا ہے…", submit: "ورک اسپیس بنائیں", workspacesLoadFailure: "آپ کے موجودہ ورک اسپیسز لوڈ نہیں ہو سکے۔ ڈپلیکیٹ ورک اسپیس سے بچنے کے لیے بنانے کا فارم چھپا دیا گیا ہے۔", reloadWorkspaces: "ورک اسپیسز دوبارہ لوڈ کریں", created: "آزمائشی ورک اسپیس بن گیا ہے۔ اب آپ اس کا پروجیکٹ رجسٹر کھول سکتے ہیں۔" , tenantLabel: "کمپنی", evm: "EVM", auditLabel: "آڈٹ", setupWizardLine: "سیٹ اپ وزرڈ: پروجیکٹ، درآمد، دعوتیں", continueSetup: "سیٹ اپ وزرڈ کے ساتھ جاری رکھیں", planList: "پلانز کی فہرست" } });
  if (loading || !user) return <GuestLanding />;
  // The form checks every field itself, in the person's language, and shows the message next to the field. No browser check runs (its text is English).
  const legalError = requiredFieldError(legalName, language);
  const slugError = slugFieldError(slug, language);
  const seatsError = numberFieldError(seats, language) ?? (Number(seats) >= 1 && Number(seats) <= 100000 ? null : fieldMessage("PROJECT_OS_FIELD_NUMBER_INVALID", language));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitAttempted(true);
    if (planCode && !legalError && !slugError && !seatsError) signup.mutate({ legalName: legalName.trim(), slug: slug.trim(), planCode, seats: Number(seats) });
  };
  // Registration is open (owner's order 2026-12-22, «افتح التسجيل»): anyone signed in without a company is offered the creation form. The server still decides
  // (assertMayCreateCompany): with REGISTRATION=invite-only it refuses a non-owner, and the form shows that refusal in the person's language.
  const noCompanyYet = tenants.isSuccess && tenants.data?.length === 0 && !createdTenantId;
  const canOfferSignup = noCompanyYet;

  const linkPrimary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius)] bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90";
  const linkSecondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius)] border border-input bg-card px-4 text-sm font-medium text-foreground hover:bg-muted";
  return (
    <MfaGate>
    <DirectionProvider direction="a">
    <main className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-8"><Logo size={28} /><div className="flex items-center gap-2 text-sm"><span className="hidden text-muted-foreground sm:block">{user.name ?? user.email}</span><LanguageToggle /><Button variant="ghost" onClick={logout}>{t.signOut}</Button></div></div></header>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <PageIntro title={t.hero} summary={t.workspace} details={<p className="max-w-2xl text-muted-foreground">{t.sub}</p>} />
        {user.role === "admin" ? <Card aria-label={t.platformAdmin} className="flex flex-wrap items-center justify-between gap-4 p-5"><div><h2 className="text-lg font-semibold">{t.platformAdmin}</h2><p className="mt-1 text-sm text-muted-foreground">{t.platformAdminText}</p></div><Link href="/platform" className={linkPrimary}>{t.platformAdmin}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link></Card> : null}
        {tenants.isLoading ? <SkeletonRows rows={3} label={t.loading} /> : null}
        {tenants.isError ? <section role="alert" className="rounded-[var(--radius)] bg-danger-soft p-5 text-danger-soft-foreground"><div className="flex gap-3"><CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /><div><h2 className="font-semibold">{t.workspacesLoadFailure}</h2><Button className="mt-4" variant="secondary" onClick={() => void tenants.refetch()}>{t.reloadWorkspaces}</Button></div></div></section> : null}
        {tenants.data?.length ? <section className="grid gap-4 sm:grid-cols-2">{tenants.data.map(tenant => (
          <Card as="article" key={tenant.tenantId} className="flex flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-lg font-semibold"><bdi>{tenant.legalName}</bdi></h2><p dir="ltr" className="mt-1 text-sm text-muted-foreground">{tenant.slug}</p></div><Badge tone={tenant.status === "active" ? "success" : "neutral"}>{pickLanguage(language, { ar: enumLabel(tenant.status, "ar"), en: tenant.status, ur: enumLabel(tenant.status, "ur") })}</Badge></div>
            <div className="flex flex-wrap gap-2">{tenant.products.map(product => <Badge key={product} tone="primary">{productLabel(product, language)}</Badge>)}</div>
            {tenant.products.includes("PROJECT") ? <div className="flex flex-col gap-2 sm:flex-row"><Link href={`/projects/${tenant.tenantId}`} className={`${linkPrimary} flex-1`}>{t.registry}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link><Link href={`/setup/${tenant.tenantId}`} className={`${linkSecondary} flex-1`}>{t.setupWizardLine}</Link></div> : null}
          </Card>
        ))}</section> : null}
        {createdTenantId ? <section role="status" className="rounded-[var(--radius)] bg-success-soft p-5 text-success-soft-foreground"><h2 className="text-lg font-semibold">{t.created}</h2><div className="mt-4 flex flex-wrap gap-3"><Link href={`/projects/${createdTenantId}`} className={linkPrimary}>{t.registry}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></Link><Link href={`/setup/${createdTenantId}#project`} className={linkSecondary}>{t.continueSetup}</Link></div></section> : null}
        {canOfferSignup ? <section className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,.9fr)]">
          <Card className="border-dashed p-6"><Layers3 className="h-8 w-8 text-primary" aria-hidden="true" /><h2 className="mt-4 text-xl font-semibold">{t.start}</h2><p className="mt-2 max-w-xl leading-7 text-muted-foreground">{t.startText}</p><div className="mt-5 flex gap-3 rounded-[var(--radius)] bg-warning-soft p-4 text-sm text-warning-soft-foreground"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t.warning}</div></Card>
          <Card as="div" className="p-6">
            <form noValidate className="grid gap-4" onSubmit={submit}>
              <h2 className="text-lg font-semibold">{t.create}</h2>
              <Field label={t.legal} required error={submitAttempted && legalError ? legalError : undefined}>{props => <TextInput {...props} value={legalName} onChange={event => { setLegalName(event.target.value); if (!slugEdited) setSlug(slugFromName(event.target.value)); }} />}</Field>
              <Field label={t.slug} required hint={t.slugHint} error={(submitAttempted || slug !== "") && slugError ? slugError : undefined}>{props => <TextInput {...props} dir="ltr" value={slug} onChange={event => { setSlugEdited(true); setSlug(event.target.value.toLowerCase()); }} />}</Field>
              <Field label={t.plan} required>{props => <Select id={props.id} aria-describedby={props["aria-describedby"]} aria-required={props["aria-required"]} invalid={props["aria-invalid"]} value={planCode} onValueChange={setPlanCode} disabled={plans.isLoading || !plans.data?.length}
                placeholder={plans.isLoading ? t.loadingPlans : plans.error ? t.plansFailed : plans.data?.length === 0 ? t.plansEmpty : t.choosePlan}
                options={(plans.data ?? []).map(plan => ({ value: plan.code, label: language === "en" ? `${plan.name} · ${plan.packageCode}` : planLabel(plan, language) }))} />}</Field>
              <SourceNotice query={plans} isArabic={isArabic} title={t.planList} />
              {!plans.isLoading && !plans.error && plans.data?.length === 0 ? <p role="alert" className="rounded-[var(--radius)] bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.plansEmpty}</p> : null}
              <Field label={t.seats} required error={submitAttempted && seatsError ? seatsError : undefined}>{props => <TextInput {...props} type="number" min="1" max="100000" value={seats} onChange={event => setSeats(event.target.value)} />}</Field>
              {signup.error ? <p role="alert" className="text-sm font-medium text-destructive">{getLocalizedProjectError(signup.error, language)}</p> : null}
              <Button type="submit" className="w-full" loading={signup.isPending} disabled={plans.isLoading || !planCode}>{signup.isPending ? t.creating : t.submit}</Button>
            </form>
          </Card>
        </section> : null}
      </div>
    </main>
    </DirectionProvider>
    </MfaGate>
  );
}
