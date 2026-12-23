import { LanguageToggle } from "@/components/LanguageToggle";
import { SectionErrorBoundary, SourceNotice } from "@/components/SectionResilience";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ds";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";
import { formFieldErrors, slugFieldError } from "@/lib/formValidation";
import { FieldError } from "@/components/FieldError";
import { useCan, WriteGate } from "@/lib/permissions";
import { ErrorState, isRetryable } from "@/components/ScreenStates";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { getOperationalRoleName, operationalRoleProfiles } from "@/lib/operationalRolePresentation";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, Check } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { ProjectImports } from "./ProjectImports";
import { pickLanguage, resolveLanguage } from "@/lib/language";
import { useOptionalLanguage } from "@/contexts/optionalLanguage";

type Step = "company" | "project" | "import" | "invite";
const STEPS: Step[] = ["company", "project", "import", "invite"];

const text = {
  ar: {
    back: "مساحة العمل", title: "معالج الإعداد لأول شركة", sub: "أربع خطوات: الشركة، ثم أول مشروع، ثم استيراد بياناته، ثم دعوة فريقك بأدوار جاهزة. كل خطوة تُحفظ فور إتمامها ويمكنك العودة إليها لاحقًا.",
    steps: { company: "الشركة", project: "أول مشروع", import: "الاستيراد", invite: "دعوة الفريق" },
    stepOf: (n: number) => `الخطوة ${n} من 4`, done: "تمت", next: "التالي", skip: "تخطَّ هذه الخطوة الآن", previous: "السابق",
    company: { head: "1. الشركة", have: "شركتك", legal: "الاسم القانوني", slug: "المعرّف (أحرف إنجليزية صغيرة وأرقام وشرطات)", plan: "الخطة", seats: "عدد المقاعد", create: "إنشاء الشركة", creating: "جارٍ الإنشاء…", loading: "جارٍ التحميل…", pick: "اختر خطة", choose: "اختر الشركة التي تُعدّها", created: "أُنشئت الشركة. انتقل إلى الخطوة التالية." },
    project: { head: "2. أول مشروع", code: "رمز المشروع", name: "اسم المشروع", type: "نوع المشروع", currency: "العملة (3 أحرف)", create: "إنشاء المشروع", creating: "جارٍ الإنشاء…", exists: "مشاريع الشركة", use: "اعتمد هذا المشروع", chosen: "المشروع المعتمد", none: "لا مشروع بعد: أنشئ أول مشروع.", startForm: "ابدأ بإنشاء المشروع الأول", defaultType: "إنشاءات" },
    import: { head: "3. استيراد بيانات المشروع", lead: "ارفع جدولك الزمني (Primavera XER أو Excel) أو قوالب البيانات (Excel/CSV). الملفات تُفحص وتُعرض لك قبل أن يُكتب منها شيء، ويمكنك تخطي الخطوة والعودة إليها من «استيراد البيانات» داخل المشروع.", needProject: "اختر المشروع في الخطوة السابقة أولًا." },
    invite: { emailed: "أُرسلت الدعوة إلى بريده (تذكر الشركة والمشروع والدور).", notEmailed: "لم يُرسل البريد؛ أرسل الرابط بنفسك.", head: "4. دعوة الفريق بأدوار جاهزة", lead: "كل دور جاهز بصلاحيات محدودة وفصل مهام. الدعوة تُقيَّد افتراضيًا بالمشروع الأول فقط.", email: "بريد المدعو", role: "الدور", scope: "نطاق الدعوة", scopeProject: "المشروع الأول فقط", scopeCompany: "كل الشركة", send: "إنشاء الدعوة", sending: "جارٍ الإنشاء…", link: "رابط الدعوة — أرسله للمدعو (يظهر مرة واحدة)", purpose: "الغرض", focus: "التركيز", boundary: "الحدود", sent: "دعوات هذه الجلسة", noRoles: "لا أدوار متاحة.", pickRole: "اختر دورًا", finish: "إنهاء الإعداد والانتقال إلى المشروع", needProject: "اختر المشروع أولًا." },
  },
  en: {
    back: "Workspace", title: "First-company setup", sub: "Four steps: the company, the first project, importing its data, then inviting your team with ready-made roles. Each step is saved as soon as it is done and you can return to it later.",
    steps: { company: "Company", project: "First project", import: "Import", invite: "Invite team" },
    stepOf: (n: number) => `Step ${n} of 4`, done: "Done", next: "Next", skip: "Skip this step for now", previous: "Previous",
    company: { head: "1. Company", have: "Your company", legal: "Legal name", slug: "Identifier (lowercase letters, digits, dashes)", plan: "Plan", seats: "Seats", create: "Create the company", creating: "Creating…", loading: "Loading…", pick: "Choose a plan", choose: "Choose the company you are setting up", created: "The company was created. Go to the next step." },
    project: { head: "2. First project", code: "Project code", name: "Project name", type: "Project type", currency: "Currency (3 letters)", create: "Create the project", creating: "Creating…", exists: "Company projects", use: "Use this project", chosen: "Chosen project", none: "No project yet: create the first one.", startForm: "Start the first project", defaultType: "Construction" },
    import: { head: "3. Import the project data", lead: "Upload your schedule (Primavera XER or Excel) or the data templates (Excel/CSV). Files are checked and shown to you before anything is written, and you can skip the step and come back to it from “Data import” inside the project.", needProject: "Choose the project in the previous step first." },
    invite: { emailed: "The invitation was e-mailed (it names the company, project and role).", notEmailed: "No e-mail was sent; send the link yourself.", head: "4. Invite the team with ready-made roles", lead: "Each role is ready with limited permissions and separation of duties. The invitation is limited to the first project by default.", email: "Invitee e-mail", role: "Role", scope: "Invitation scope", scopeProject: "First project only", scopeCompany: "Whole company", send: "Create the invitation", sending: "Creating…", link: "Invitation link — send it to the invitee (shown once)", purpose: "Purpose", focus: "Focus", boundary: "Boundary", sent: "Invitations from this session", noRoles: "No roles available.", pickRole: "Choose a role", finish: "Finish setup and go to the project", needProject: "Choose the project first." },
  }, ur: {
    back: "ورک اسپیس", title: "پہلی کمپنی کا سیٹ اپ", sub: "چار مراحل: کمپنی، پہلا پروجیکٹ، اس کا ڈیٹا امپورٹ کرنا، پھر تیار کرداروں کے ساتھ اپنی ٹیم کو مدعو کرنا۔ ہر مرحلہ مکمل ہوتے ہی محفوظ ہو جاتا ہے اور آپ بعد میں اس پر واپس آ سکتے ہیں۔",
    steps: { company: "کمپنی", project: "پہلا پروجیکٹ", import: "امپورٹ", invite: "ٹیم کو مدعو کریں" },
    stepOf: (n: number) => `مرحلہ ${n} از 4`, done: "مکمل", next: "اگلا", skip: "فی الحال یہ مرحلہ چھوڑ دیں", previous: "پچھلا",
    company: { head: "1. کمپنی", have: "آپ کی کمپنی", legal: "قانونی نام", slug: "شناخت کنندہ (چھوٹے انگریزی حروف، ہندسے اور ڈیش)", plan: "پلان", seats: "نشستوں کی تعداد", create: "کمپنی بنائیں", creating: "بنایا جا رہا ہے…", loading: "لوڈ ہو رہا ہے…", pick: "پلان منتخب کریں", choose: "وہ کمپنی منتخب کریں جس کا آپ سیٹ اپ کر رہے ہیں", created: "کمپنی بن گئی۔ اگلے مرحلے پر جائیں۔" },
    project: { head: "2. پہلا پروجیکٹ", code: "پروجیکٹ کوڈ", name: "پروجیکٹ کا نام", type: "پروجیکٹ کی قسم", currency: "کرنسی (3 حروف)", create: "پروجیکٹ بنائیں", creating: "بنایا جا رہا ہے…", exists: "کمپنی کے پروجیکٹس", use: "یہ پروجیکٹ استعمال کریں", chosen: "منتخب پروجیکٹ", none: "ابھی کوئی پروجیکٹ نہیں: پہلا پروجیکٹ بنائیں۔", startForm: "پہلا پروجیکٹ بنانا شروع کریں", defaultType: "تعمیرات" },
    import: { head: "3. پروجیکٹ کا ڈیٹا امپورٹ کریں", lead: "اپنا شیڈول (Primavera XER یا Excel) یا ڈیٹا ٹیمپلیٹس (Excel/CSV) اپ لوڈ کریں۔ کچھ بھی لکھے جانے سے پہلے فائلوں کی جانچ کر کے آپ کو دکھایا جاتا ہے، اور آپ یہ مرحلہ چھوڑ کر بعد میں پروجیکٹ کے اندر “ڈیٹا امپورٹ” سے اس پر واپس آ سکتے ہیں۔", needProject: "پہلے پچھلے مرحلے میں پروجیکٹ منتخب کریں۔" },
    invite: { emailed: "دعوت نامہ ای میل کر دیا گیا (اس میں کمپنی، پروجیکٹ اور کردار درج ہیں)۔", notEmailed: "ای میل نہیں بھیجی گئی؛ لنک خود بھیجیں۔", head: "4. تیار کرداروں کے ساتھ ٹیم کو مدعو کریں", lead: "ہر کردار محدود اجازتوں اور فرائض کی علیحدگی کے ساتھ تیار ہے۔ دعوت بطورِ طے شدہ صرف پہلے پروجیکٹ تک محدود ہوتی ہے۔", email: "مدعو شخص کی ای میل", role: "کردار", scope: "دعوت کا دائرہ", scopeProject: "صرف پہلا پروجیکٹ", scopeCompany: "پوری کمپنی", send: "دعوت نامہ بنائیں", sending: "بنایا جا رہا ہے…", link: "دعوت کا لنک — اسے مدعو شخص کو بھیجیں (صرف ایک بار دکھایا جائے گا)", purpose: "مقصد", focus: "توجہ", boundary: "حد", sent: "اس سیشن کے دعوت نامے", noRoles: "کوئی کردار دستیاب نہیں۔", pickRole: "کردار منتخب کریں", finish: "سیٹ اپ مکمل کریں اور پروجیکٹ پر جائیں", needProject: "پہلے پروجیکٹ منتخب کریں۔" },
  },
};

/** The setup wizard (item 11): company → first project → import → invite, composed only from procedures that already enforce their own permissions. */
export default function SetupWizard() {
  const { tenantId: routeTenantId } = useParams<{ tenantId?: string }>();
  const { isArabic, isRtl, language } = useLanguage();
  const t = pickLanguage(language, text);
  const [, navigate] = useLocation();
  const tenants = trpc.tenant.mine.useQuery();
  const tenantId = routeTenantId ?? "";
  const [step, setStep] = useState<Step>(() => (typeof window !== "undefined" && (STEPS as string[]).includes(window.location.hash.slice(1)) ? (window.location.hash.slice(1) as Step) : "company"));
  const [projectId, setProjectId] = useState("");
  const goto = (next: Step) => { setStep(next); try { window.history.replaceState(null, "", `#${next}`); } catch { /* the address bar is a convenience */ } };
  const projects = trpc.projects.list.useQuery({ tenantId }, { enabled: Boolean(tenantId) });
  useEffect(() => { if (!projectId && projects.data?.length === 1) setProjectId(projects.data[0]!.id); }, [projects.data, projectId]);
  const index = STEPS.indexOf(step);
  const project = projects.data?.find(item => item.id === projectId);
  const complete: Record<Step, boolean> = { company: Boolean(tenantId), project: Boolean(projectId), import: false, invite: false };

  return (
    <main className="min-h-screen bg-muted text-foreground" dir={isRtl ? "rtl" : "ltr"}>
      <header className="border-b bg-white"><div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4"><Link href="/workspace" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft className="h-4 w-4" />{t.back}</Link><LanguageToggle /></div></header>
      <div className="mx-auto max-w-4xl px-5 py-8">
        <h1 className="text-3xl font-semibold">{t.title}</h1>
        <p className="mt-2 max-w-3xl leading-7 text-muted-foreground">{t.sub}</p>
        <nav aria-label={t.title} className="mt-6"><ol className="grid gap-2 sm:grid-cols-4">
          {STEPS.map((key, i) => (
            <li key={key}><button type="button" aria-current={step === key ? "step" : undefined} disabled={i > 0 && !tenantId} onClick={() => goto(key)} className={`flex min-h-[44px] w-full items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${step === key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white text-foreground disabled:opacity-50"}`}>
              <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-xs">{complete[key] ? <Check className="h-4 w-4" aria-label={t.done} /> : i + 1}</span>{t.steps[key]}</button></li>
          ))}
        </ol></nav>
        <p className="mt-3 text-xs text-muted-foreground">{t.stepOf(index + 1)}</p>
        <SourceNotice query={tenants} isArabic={isArabic} title={pickLanguage(language, { ar: "قائمة شركاتك", en: "Your company list", ur: "آپ کی کمپنیوں کی فہرست" })} className="mt-4" />
        <SourceNotice query={projects} isArabic={isArabic} title={pickLanguage(language, { ar: "قائمة مشاريع الشركة", en: "The company's project list", ur: "کمپنی کے پروجیکٹس کی فہرست" })} className="mt-4" />
        <section className="mt-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-border">
          <SectionErrorBoundary key={step} title={t.steps[step]} isArabic={isArabic}>
            {step === "company" && <CompanyStep t={t.company} isArabic={isArabic} tenantId={tenantId} tenants={tenants.data ?? []} onDone={id => { navigate(`/setup/${id}#project`); setStep("project"); }} />}
            {step === "project" && (tenantId ? <ProjectStep t={t.project} isArabic={isArabic} tenantId={tenantId} projects={projects.data ?? []} chosen={projectId} onChoose={setProjectId} refetch={() => projects.refetch()} listFailed={Boolean(projects.error)} /> : <p>{t.company.choose}</p>)}
            {step === "import" && <div><h2 className="text-xl font-semibold">{t.import.head}</h2><p className="mt-2 leading-7 text-muted-foreground">{t.import.lead}</p>{projectId ? <div className="mt-4"><ProjectImports tenantId={tenantId} projectId={projectId} /></div> : <p role="status" className="mt-4 rounded-xl bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.import.needProject}</p>}</div>}
            {step === "invite" && <InviteStep t={t.invite} isArabic={isArabic} tenantId={tenantId} projectId={projectId} project={project} />}
          </SectionErrorBoundary>
        </section>
        <div className="mt-4 flex flex-wrap justify-between gap-2">
          <Button variant="outline" className="min-h-[44px]" disabled={index === 0} onClick={() => goto(STEPS[index - 1]!)}>{t.previous}</Button>
          <div className="flex gap-2">
            {(step === "import") && <Button variant="ghost" className="min-h-[44px]" onClick={() => goto("invite")}>{t.skip}</Button>}
            {index < STEPS.length - 1 && <Button className="min-h-[44px]" disabled={(step === "company" || step === "project") && !complete[step]} onClick={() => goto(STEPS[index + 1]!)}>{t.next}</Button>}
          </div>
        </div>
      </div>
    </main>
  );
}

function CompanyStep({ t, isArabic, tenantId, tenants, onDone }: { t: (typeof text)["ar"]["company"]; isArabic: boolean; tenantId: string; tenants: Array<{ tenantId: string; legalName?: string | null; name?: string | null }>; onDone: (tenantId: string) => void }) {
  const { language } = useLanguage();
  const plans = trpc.selfService.plans.useQuery();
  const utils = trpc.useUtils();
  const [legalName, setLegalName] = useState(""); const [slug, setSlug] = useState(""); const [planCode, setPlanCode] = useState(""); const [seats, setSeats] = useState("5");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const signup = trpc.selfService.signup.useMutation({ onSuccess: async result => { await utils.tenant.mine.invalidate(); onDone(result.tenantId); } });
  const current = tenants.find(item => item.tenantId === tenantId);
  return (
    <div>
      <h2 className="text-xl font-semibold">{t.head}</h2>
      <SourceNotice query={plans} isArabic={isArabic} title={pickLanguage(language, { ar: "قائمة الخطط", en: "The plan list", ur: "پلانز کی فہرست" })} className="mt-3" />
      {tenants.length > 0 && <div className="mt-4"><Label htmlFor="setup-company">{current ? t.have : t.choose}</Label>
        <Select id="setup-company" className="mt-1" value={tenantId} placeholder="—" onValueChange={value => { if (value) onDone(value); }} options={tenants.map(item => ({ value: item.tenantId, label: item.legalName ?? item.name ?? item.tenantId }))} /></div>}
      {tenantId && <p role="status" className="mt-3 rounded-xl bg-success-soft p-3 text-sm text-success-soft-foreground">{t.created}</p>}
      {!tenants.length && (
        <form noValidate className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); const errors = formFieldErrors(event.currentTarget, language); const slugProblem = slugFieldError(slug, language); if (slugProblem) errors["setup-slug"] = slugProblem; setFieldErrors(errors); if (Object.keys(errors).length === 0) signup.mutate({ legalName, slug, planCode, seats: Number(seats) }); }}>
          <div><Label htmlFor="setup-legal">{t.legal}</Label><Input id="setup-legal" className="mt-1" value={legalName} onChange={event => setLegalName(event.target.value)} required minLength={2} /><FieldError id="setup-legal-error" message={fieldErrors["setup-legal"]} /></div>
          <div><Label htmlFor="setup-slug">{t.slug}</Label><Input id="setup-slug" dir="ltr" className="mt-1" aria-describedby="setup-slug-error" aria-invalid={slug !== "" && !!slugFieldError(slug, language)} value={slug} onChange={event => setSlug(event.target.value.toLowerCase())} required /><FieldError id="setup-slug-error" message={fieldErrors["setup-slug"] ?? (slug !== "" ? slugFieldError(slug, language) : null)} /></div>
          <div><Label htmlFor="setup-plan">{t.plan}</Label><Select id="setup-plan" className="mt-1" value={planCode} placeholder={plans.isLoading ? t.loading : t.pick} onValueChange={setPlanCode} disabled={plans.isLoading} required invalid={!!fieldErrors["setup-plan"]} aria-describedby="setup-plan-error" options={(plans.data ?? []).map(plan => ({ value: plan.code, label: `${plan.name} · ${plan.packageCode}` }))} /><FieldError id="setup-plan-error" message={fieldErrors["setup-plan"]} /></div>
          <div><Label htmlFor="setup-seats">{t.seats}</Label><Input id="setup-seats" type="number" min={1} max={100000} className="mt-1" value={seats} onChange={event => setSeats(event.target.value)} required /><FieldError id="setup-seats-error" message={fieldErrors["setup-seats"]} /></div>
          {signup.error && <div className="sm:col-span-2"><ErrorState isArabic={isArabic} error={signup.error} retrying={signup.isPending} onRetry={signup.variables && isRetryable(signup.error) ? () => signup.mutate(signup.variables!) : undefined} /></div>}
          <div className="sm:col-span-2"><Button className="min-h-[44px]" disabled={signup.isPending || !planCode}>{signup.isPending ? t.creating : t.create}</Button></div>
        </form>
      )}
    </div>
  );
}

function ProjectStep({ t, isArabic, tenantId, projects, chosen, onChoose, refetch, listFailed = false }: { t: (typeof text)["ar"]["project"]; isArabic: boolean; tenantId: string; projects: Array<{ id: string; code: string; name: string }>; chosen: string; onChoose: (id: string) => void; refetch: () => void; listFailed?: boolean }) {
  const { language } = useLanguage();
  const [form, setForm] = useState({ code: "", name: "", projectType: t.defaultType, currency: "SAR" });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const canCreate = useCan("project.write");
  const create = trpc.projects.create.useMutation({ onSuccess: async result => { await refetch(); const id = (result as { id?: string; projectId?: string } | undefined)?.id ?? (result as { projectId?: string } | undefined)?.projectId; if (id) onChoose(id); setForm({ ...form, code: "", name: "" }); } });
  return (
    <div>
      <h2 className="text-xl font-semibold">{t.head}</h2>
      {projects.length > 0 ? <div className="mt-4"><p className="text-sm font-semibold">{t.exists}</p><ul className="mt-2 space-y-2">{projects.map(project => <li key={project.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3"><span><span dir="ltr" className="font-mono text-xs text-muted-foreground">{project.code}</span> {project.name}</span>{chosen === project.id ? <span className="text-sm font-semibold text-success-soft-foreground">✓ {t.chosen}</span> : <Button variant="outline" className="min-h-[44px]" onClick={() => onChoose(project.id)}>{t.use}</Button>}</li>)}</ul></div> : listFailed ? null : <div className="mt-3 text-sm text-muted-foreground" data-empty="projects"><p>{t.none}</p>{canCreate && <Button type="button" variant="outline" className="mt-2 min-h-[44px]" onClick={() => document.getElementById("setup-code")?.focus()}>{t.startForm}</Button>}</div>}
      <WriteGate permission="project.write" reason={{ ar: "لا تملك صلاحية إنشاء المشاريع.", en: "You do not have permission to create projects.", ur: "آپ کو پروجیکٹ بنانے کی اجازت نہیں ہے۔" }}>
        <form noValidate className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); const errors = formFieldErrors(event.currentTarget, language); setFieldErrors(errors); if (Object.keys(errors).length === 0) create.mutate({ tenantId, ...form }); }}>
          <div><Label htmlFor="setup-code">{t.code}</Label><Input id="setup-code" dir="ltr" className="mt-1" value={form.code} onChange={event => setForm({ ...form, code: event.target.value })} required minLength={2} /><FieldError id="setup-code-error" message={fieldErrors["setup-code"]} /></div>
          <div><Label htmlFor="setup-name">{t.name}</Label><Input id="setup-name" className="mt-1" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} required minLength={2} /><FieldError id="setup-name-error" message={fieldErrors["setup-name"]} /></div>
          <div><Label htmlFor="setup-type">{t.type}</Label><Input id="setup-type" className="mt-1" value={form.projectType} onChange={event => setForm({ ...form, projectType: event.target.value })} required minLength={2} /><FieldError id="setup-type-error" message={fieldErrors["setup-type"]} /></div>
          <div><Label htmlFor="setup-currency">{t.currency}</Label><Input id="setup-currency" dir="ltr" className="mt-1" maxLength={3} minLength={3} value={form.currency} onChange={event => setForm({ ...form, currency: event.target.value.toUpperCase() })} required /><FieldError id="setup-currency-error" message={fieldErrors["setup-currency"]} /></div>
          {create.error && <div className="sm:col-span-2"><ErrorState isArabic={isArabic} error={create.error} retrying={create.isPending} onRetry={create.variables && isRetryable(create.error) ? () => create.mutate(create.variables!) : undefined} /></div>}
          <div className="sm:col-span-2"><Button className="min-h-[44px]" disabled={create.isPending}>{create.isPending ? t.creating : t.create}</Button></div>
        </form>
      </WriteGate>
    </div>
  );
}

function InviteStep({ t, isArabic, tenantId, projectId, project }: { t: (typeof text)["ar"]["invite"]; isArabic: boolean; tenantId: string; projectId: string; project?: { id: string; code: string; name: string } }) {
  const language = useOptionalLanguage() ?? resolveLanguage(isArabic);
  const admin = trpc.tenant.administration.useQuery({ tenantId }, { enabled: Boolean(tenantId) }); // opening it installs the ready-made system roles for the company
  const [email, setEmail] = useState(""); const [roleId, setRoleId] = useState(""); const [scopeChoice, setScopeChoice] = useState<"project" | "company" | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const scope = scopeChoice ?? (projectId ? "project" : "company"); // follows the chosen project until the person picks a scope on purpose
  const [sent, setSent] = useState<Array<{ email: string; role: string; token: string; emailed: boolean }>>([]);
  const roles = useMemo(() => (admin.data?.roles ?? []).filter(role => role.code !== "TENANT_OWNER"), [admin.data]);
  const role = roles.find(item => item.id === roleId);
  const profile = role ? operationalRoleProfiles[role.code as keyof typeof operationalRoleProfiles] : undefined;
  const invite = trpc.tenant.createInvitation.useMutation({ onSuccess: result => { setSent(list => [{ email, role: role ? getOperationalRoleName(role, isArabic) : "", token: result.inviteToken, emailed: Boolean(result.emailed) }, ...list]); setEmail(""); } });
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return (
    <div>
      <h2 className="text-xl font-semibold">{t.head}</h2>
      <p className="mt-2 leading-7 text-muted-foreground">{t.lead}</p>
      {admin.error ? <div className="mt-3"><ErrorState isArabic={isArabic} error={admin.error} retrying={admin.isFetching} onRetry={() => admin.refetch()} /></div> : null}
      {!roles.length && !admin.isLoading && !admin.error ? <div className="mt-3 text-sm text-muted-foreground" data-empty="roles"><p>{t.noRoles}</p><Button type="button" variant="outline" className="mt-2 min-h-[44px]" disabled={admin.isFetching} onClick={() => void admin.refetch()}>{pickLanguage(resolveLanguage(isArabic), { ar: "إعادة تحميل الأدوار الجاهزة", en: "Reload the ready-made roles", ur: "تیار کردار دوبارہ لوڈ کریں" })}</Button></div> : null}
      <WriteGate permission="tenant.manage" reason={{ ar: "لا تملك صلاحية إدارة الشركة، فلا تُرسل دعوات.", en: "You do not have permission to manage the company, so you cannot invite.", ur: "آپ کو کمپنی کا انتظام کرنے کی اجازت نہیں ہے، اس لیے آپ دعوت نہیں دے سکتے۔" }}>
        <form noValidate className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); const errors = formFieldErrors(event.currentTarget, language); setFieldErrors(errors); if (Object.keys(errors).length === 0) invite.mutate({ tenantId, email, roleId, scopeType: scope, scopeId: scope === "project" ? projectId : undefined }); }}>
          <div><Label htmlFor="setup-email">{t.email}</Label><Input id="setup-email" type="email" dir="ltr" className="mt-1" value={email} onChange={event => setEmail(event.target.value)} required /><FieldError id="setup-email-error" message={fieldErrors["setup-email"]} /></div>
          <div><Label htmlFor="setup-role">{t.role}</Label><Select id="setup-role" className="mt-1" value={roleId} placeholder={t.pickRole} onValueChange={setRoleId} required invalid={!!fieldErrors["setup-role"]} aria-describedby="setup-role-error" options={roles.map(item => ({ value: item.id, label: getOperationalRoleName(item, isArabic) }))} /><FieldError id="setup-role-error" message={fieldErrors["setup-role"]} /></div>
          <div><Label htmlFor="setup-scope">{t.scope}</Label><Select id="setup-scope" className="mt-1" value={scope} onValueChange={value => setScopeChoice(value as "project" | "company")} options={[{ value: "project", label: `${t.scopeProject}${project ? ` — ${project.name}` : ""}`, disabled: !projectId }, { value: "company", label: t.scopeCompany }]} /></div>
          {profile && <dl className="rounded-xl bg-muted p-3 text-sm sm:col-span-2"><dt className="font-semibold">{t.purpose}</dt><dd>{profile[language].purpose}</dd><dt className="mt-2 font-semibold">{t.focus}</dt><dd>{profile[language].focus}</dd><dt className="mt-2 font-semibold">{t.boundary}</dt><dd>{profile[language].boundary}</dd></dl>}
          {invite.error && <div className="sm:col-span-2"><ErrorState isArabic={isArabic} error={invite.error} retrying={invite.isPending} onRetry={invite.variables && isRetryable(invite.error) ? () => invite.mutate(invite.variables!) : undefined} /></div>}
          <div className="sm:col-span-2"><Button className="min-h-[44px]" disabled={invite.isPending || !roleId}>{invite.isPending ? t.sending : t.send}</Button></div>
        </form>
      </WriteGate>
      {sent.length > 0 && <div className="mt-5"><p className="text-sm font-semibold">{t.sent}</p><ul className="mt-2 space-y-2">{sent.map(item => <li key={item.token} className="rounded-xl border border-border p-3 text-sm"><p><span dir="ltr">{item.email}</span> · {item.role}</p><p className="mt-1 text-xs text-muted-foreground">{item.emailed ? t.emailed : t.notEmailed} {t.link}</p><code dir="ltr" className="mt-1 block break-all rounded bg-muted p-2 text-xs">{`${origin}/invite/accept?token=${item.token}`}</code></li>)}</ul></div>}
      <div className="mt-6">{projectId ? <Link href={`/projects/${tenantId}/${projectId}/controls`} className="inline-flex min-h-[44px] items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">{t.finish}</Link> : <p className="text-sm text-muted-foreground">{t.needProject}</p>}</div>
    </div>
  );
}
