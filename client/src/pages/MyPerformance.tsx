import { Badge } from "@/components/ui/badge";
import { formatDate, formatDateTime } from "@/components/ds/format";
import { PageMain } from "@/components/pageFrame";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ds/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import { ErrorState, shouldRetryQuery } from "@/components/ScreenStates";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { getProjectError } from "@shared/projectErrors";
import { trpc } from "@/lib/trpc";
import { AlertCircle, Clock3, FileWarning, ShieldCheck, Target, TimerReset } from "lucide-react";
import React, { useState } from "react";
import { useParams } from "wouter";
import { enumLabel } from "@/lib/labels";
import { pickLanguage } from "@/lib/language";

const number = (value: number | null | undefined) => value === null || value === undefined ? "—" : `${value}`;

export default function MyPerformance() {
  const { tenantId, projectId } = useParams<{ tenantId: string; projectId: string }>();
  const { isArabic, language, isRtl } = useLanguage();
  const [sourceStatus, setSourceStatus] = useState("all");
  const [statement, setStatement] = useState("");
  // Q-52: first ask whether this account may read its own indicators here (an active linked employee record and read_own). Only then are the
  // indicators asked for: «no linked employee record» is an ordinary state said in words, not a refused request (a refused request was a console
  // error on every visit, and the UI audit on main failed on it). A refusal of get itself (a race, a revoked role) is still shown and not retried.
  // Q-17 (205-5, G-147): a performance manager may also open a direct report's indicators. The list is asked for only when availability says this
  // account is linked and holds project.performance.manage, so a person who is not a manager here makes no refused request either.
  const [employeeId, setEmployeeId] = useState<string>("");
  const availability = trpc.performance.availability.useQuery({ tenantId, projectId }, { retry: shouldRetryQuery });
  const ready = Boolean(availability.data?.linked && availability.data?.canRead);
  const reports = trpc.performance.directReports.useQuery({ tenantId, projectId }, { retry: false, enabled: Boolean(availability.data?.linked && availability.data?.canManage) });
  const query = trpc.performance.get.useQuery({ tenantId, projectId, ...(employeeId ? { employeeId } : {}) }, { retry: shouldRetryQuery, enabled: ready });
  const unavailableReason = availability.data && !ready ? getProjectError(availability.data.linked ? "PROJECT_OS_PERMISSION_DENIED" : "PROJECT_OS_PERFORMANCE_EMPLOYEE_LINK_REQUIRED").messages : null;
  const objection = trpc.performance.objections.create.useMutation({ onSuccess: () => { setStatement(""); query.refetch(); } });
  const t = pickLanguage(language, { ar: {
    title: "مؤشراتي", viewing: "عرض مؤشرات", me: "أنا", reportTitle: "مؤشرات موظف يتبعك مباشرة", subtitle: "قراءة محسوبة من سجلات التشغيل الفعلية، وليست تقييمًا آليًا أو قرارًا تأديبيًا.", generated: "وقت الحساب", assigned: "المسند إلي", completed: "المنجز", overdue: "المتأخر", onTime: "الإنجاز في الموعد", response: "متوسط زمن الاستجابة", open: "البنود المفتوحة", hours: "ساعة", formula: "المعادلة ومصادر البيانات", sources: "مصادر التشغيل المستخدمة", exclusions: "الاستبعادات الموثقة", objections: "اعتراضاتي", objectionHint: "إن رأيت أن الرقم لا يعكس ظرفًا تشغيليًا، اشرح اعتراضك. لا ينشئ هذا المسار أي أثر تأديبي أو تعاقدي تلقائي.", submit: "إرسال الاعتراض", loading: "يتم حساب مؤشراتك من مصادر التشغيل…", empty: "لا توجد سجلات تشغيلية محسوبة ضمن نطاقك الحالي.", records: "سجلات محتسبة", excluded: "مستبعد بسبب موثق", status: "الحالة", source: "المصدر", notApplicable: "غير منطبق", error: "تعذر تحميل مؤشراتك الآن." }, en: {
    title: "My indicators", viewing: "Show indicators of", me: "Me", reportTitle: "Indicators of a direct report", subtitle: "Calculated from operating records. This is not an automated assessment or a disciplinary decision.", generated: "Calculated at", assigned: "Assigned", completed: "Completed", overdue: "Overdue", onTime: "On-time completion", response: "Average response", open: "Open now", hours: "hours", formula: "Formula & data sources", sources: "Operating sources used", exclusions: "Documented exclusions", objections: "My objections", objectionHint: "If the number does not reflect an operating circumstance, explain your objection. This route creates no automatic disciplinary or contractual effect.", submit: "Submit objection", loading: "Calculating your indicators from operating sources…", empty: "No operating records are currently calculated in your scope.", records: "Records considered", excluded: "Excluded with a documented reason", status: "Status", source: "Source", notApplicable: "Not applicable", error: "Your indicators could not be loaded right now." }, ur: {
    title: "میرے اشاریے", viewing: "اشاریے دکھائیں", me: "میں", reportTitle: "براہِ راست ماتحت کے اشاریے", subtitle: "آپریٹنگ ریکارڈز سے حساب کیا گیا۔ یہ کوئی خودکار جائزہ یا تادیبی فیصلہ نہیں ہے۔", generated: "حساب کا وقت", assigned: "تفویض شدہ", completed: "مکمل", overdue: "تاخیر شدہ", onTime: "بروقت تکمیل", response: "اوسط جوابی وقت", open: "اس وقت کھلے", hours: "گھنٹے", formula: "فارمولا اور ڈیٹا کے ذرائع", sources: "استعمال شدہ آپریٹنگ ذرائع", exclusions: "دستاویزی استثنا", objections: "میرے اعتراضات", objectionHint: "اگر عدد کسی آپریٹنگ صورتحال کی عکاسی نہیں کرتا تو اپنا اعتراض بیان کریں۔ اس راستے سے کوئی خودکار تادیبی یا معاہداتی اثر پیدا نہیں ہوتا۔", submit: "اعتراض جمع کرائیں", loading: "آپریٹنگ ذرائع سے آپ کے اشاریوں کا حساب ہو رہا ہے…", empty: "آپ کے دائرے میں فی الحال کوئی آپریٹنگ ریکارڈ حساب میں نہیں ہے۔", records: "شمار شدہ ریکارڈز", excluded: "دستاویزی وجہ کے ساتھ خارج", status: "حالت", source: "ذریعہ", notApplicable: "قابلِ اطلاق نہیں", error: "آپ کے اشاریے اس وقت لوڈ نہیں ہو سکے۔" } });
  const metrics = query.data?.metrics;
  const work = pickLanguage(language, {
    ar: { title: "متابعة العمل", all: "كل السجلات", open: "المفتوحة", done: "المكتملة", filter: "فلترة السجلات", next: "راجع السجلات المفتوحة أدناه لمعرفة البنود التي تحتاج متابعة.", empty: "لا توجد سجلات مطابقة لهذا الفلتر." },
    en: { title: "Work follow-up", all: "All records", open: "Open", done: "Completed", filter: "Filter records", next: "Review the open records below for items that need follow-up.", empty: "No records match this filter." },
    ur: { title: "کام کی پیروی", all: "تمام ریکارڈ", open: "کھلے", done: "مکمل", filter: "ریکارڈ فلٹر کریں", next: "پیروی کے لیے کھلے ریکارڈ دیکھیں۔", empty: "اس فلٹر سے کوئی ریکارڈ نہیں ملا۔" },
  });
  const visibleSources = (metrics?.sources ?? []).filter(source =>
    sourceStatus === "open" ? !source.completedAt : sourceStatus === "done" ? Boolean(source.completedAt) : true);

  const cards = metrics ? [
    [t.assigned, metrics.assignedCount, Target], [t.completed, metrics.completedCount, ShieldCheck], [t.overdue, metrics.overdueCount, FileWarning], [t.onTime, metrics.onTimeCompletionPercent === null ? t.notApplicable : `${metrics.onTimeCompletionPercent}%`, Clock3], [t.response, metrics.averageResponseHours === null ? t.notApplicable : `${metrics.averageResponseHours} ${t.hours}`, TimerReset], [t.open, metrics.openCount, AlertCircle],
  ] as const : [];
  return <PageMain className="min-h-screen bg-background text-foreground"><div className="container py-7 space-y-6" dir={isRtl ? "rtl" : "ltr"}>
    <section className="rounded-3xl bg-[var(--dashio-indigo)] text-white p-6 md:p-8 shadow-xl"><p className="text-xs font-semibold tracking-[0.18em] uppercase text-white/90">Dashio{query.data?.employee.employeeNumber ? ` · ${query.data.employee.employeeNumber}` : ""}</p><h1 className="mt-2 text-3xl font-bold tracking-tight">{employeeId ? t.reportTitle : t.title}</h1>{employeeId && <p className="mt-1 text-white/90">{query.data?.employee.fullName}</p>}<p className="mt-2 max-w-3xl text-white/80">{t.subtitle}</p>{metrics && <p className="mt-4 text-sm text-white/70">{t.generated}: {formatDateTime(metrics.generatedAt, language)}</p>}</section>
    {availability.error && <ErrorState isArabic={isArabic} error={availability.error} title={t.error} onRetry={() => availability.refetch()} retrying={availability.isFetching} />}
    {unavailableReason && <Card data-performance-unavailable><CardContent className="flex items-start gap-3 py-6 text-sm"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" /><p>{unavailableReason[language]}</p></CardContent></Card>}
    {!reports.error && (reports.data?.length ?? 0) > 0 && <div className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:gap-3"><span className="font-medium">{t.viewing}</span><Select className="sm:w-72" aria-label={t.viewing} value={employeeId || "me"} onValueChange={value => setEmployeeId(value === "me" ? "" : value)} options={[{ value: "me", label: t.me }, ...reports.data!.map(row => ({ value: row.id, label: `${row.employeeNumber} · ${row.fullName}` }))]} /></div>}
    {(availability.isLoading || (ready && query.isLoading)) && <Card><CardContent className="py-8 text-sm text-muted-foreground">{t.loading}</CardContent></Card>}
    {query.error && <ErrorState isArabic={isArabic} error={query.error} title={t.error} onRetry={() => query.refetch()} retrying={query.isFetching} />}
    {metrics && <><section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{cards.map(([label, value, Icon]) => <Card key={label}><CardContent className="flex items-center justify-between p-5"><div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></div><Icon className="h-5 w-5 text-[var(--dashio-aqua)]" /></CardContent></Card>)}</section>
    <Card><CardContent className="space-y-2 p-5">
      <h2 className="text-lg font-semibold">{work.title}</h2>
      <p className="text-sm text-muted-foreground">{work.next}</p>
      <Button variant="outline" onClick={() => { setSourceStatus("open"); document.getElementById("performance-source-records")?.scrollIntoView({ block: "nearest" }); }}>{work.open} · {metrics.openCount}</Button>
    </CardContent></Card>
    <section className="grid gap-5 lg:grid-cols-[1.25fr_.75fr]"><Card><CardHeader><CardTitle>{t.formula}</CardTitle><CardDescription>{metrics.formula}</CardDescription></CardHeader><CardContent className="space-y-3"><div className="flex gap-2 flex-wrap"><Badge variant="secondary">{t.records}: {metrics.recordsConsidered}</Badge><Badge variant="outline">{t.excluded}: {metrics.excludedCount}</Badge></div><div className="grid gap-2 sm:grid-cols-2">{Object.entries(metrics.sourceCounts).map(([source, count]) => <div key={source} className="rounded-xl border px-3 py-2 text-sm flex justify-between"><span>{source.replaceAll("_", " ")}</span><strong>{count}</strong></div>)}</div></CardContent></Card>
      {!employeeId && <Card><CardHeader><CardTitle>{t.objections}</CardTitle><CardDescription>{t.objectionHint}</CardDescription></CardHeader><CardContent className="space-y-3"><Textarea value={statement} onChange={event => setStatement(event.target.value)} placeholder={t.objectionHint} aria-label={t.objections} /><Button disabled={statement.trim().length < 20 || objection.isPending} onClick={() => objection.mutate({ tenantId, projectId, statement })}>{t.submit}</Button>{objection.error && <p className="text-sm text-destructive">{getLocalizedProjectError(objection.error, isArabic)}</p>}{(query.data?.objections ?? []).map(item => <div key={item.id} className="rounded-xl border p-3 text-sm"><div className="flex items-center justify-between gap-2"><Badge variant="outline">{enumLabel(item.status, language)}</Badge><span className="text-xs text-muted-foreground">{formatDate(item.createdAt, language)}</span></div><p className="mt-2">{item.statement}</p>{item.resolutionNote && <p className="mt-2 text-muted-foreground">{item.resolutionNote}</p>}</div>)}</CardContent></Card>}</section>
    <Card id="performance-source-records"><CardHeader><CardTitle>{t.sources}</CardTitle><Select aria-label={work.filter} className="sm:w-64" value={sourceStatus} onValueChange={setSourceStatus} options={[{ value: "all", label: work.all }, { value: "open", label: work.open }, { value: "done", label: work.done }]} /></CardHeader><CardContent className="space-y-2">{visibleSources.length === 0 ? <p className="text-sm text-muted-foreground">{metrics.sources.length ? work.empty : t.empty}</p> : visibleSources.map(source => <div key={`${source.sourceType}:${source.sourceId}`} className="rounded-xl border p-3 text-sm flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-medium">{source.label}</p><p className="text-xs text-muted-foreground">{enumLabel(source.sourceType, language)} · {t.status}: {enumLabel(source.status, language)}</p></div><Badge variant="secondary">{source.completedAt ? t.completed : t.open}</Badge></div>)}</CardContent></Card></>}
  </div></PageMain>;
}
