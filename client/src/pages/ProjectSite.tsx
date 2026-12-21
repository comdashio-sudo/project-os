import React from "react";
import { Link, useParams } from "wouter";
import { ClipboardCheck, ClipboardList, FileBarChart, FileText, Hammer, MapPinned, PackageMinus, Smartphone, TrendingUp, type LucideIcon } from "lucide-react";
import { Badge, Card, CardBody } from "@/components/ds";
import { PageMain, PageTitle } from "@/components/pageFrame";
import { SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { useAllowedCards, useCan } from "@/lib/permissions";
import { REPORTS_HUB_READERS } from "@shared/pageAccess";
import { ENTRY_CARDS, placeHref } from "@shared/projectStructure";
import { trpc } from "@/lib/trpc";
import { PAGE_NAMES } from "@shared/pageNames";

/** The site's calendar day (Riyadh, UTC+3): the day a report is filed for and a QC receipt is dated by. */
export const siteToday = (now = new Date()) => new Date(now.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
/** The most QC events the card reads (pmc.qcHistory's own ceiling): a full page means there may be more, and the card says «100+» rather than a short count. */
const QC_PAGE = 100;
const dayOf = (value: unknown) => (value instanceof Date ? siteToday(value) : typeof value === "string" ? value.slice(0, 10) : "");

const text = {
  ar: { intro: "شاشات الموقع في مكان واحد: افتح ما تحتاجه اليوم، والعدد على كل بطاقة من بيانات المشروع.", todayReport: "تقرير اليوم", none: "لم يُبدأ", draft: "مسودة", submitted: "بانتظار الاعتماد", approved: "معتمد", rejected: "مُعاد", awaiting: "تقارير بانتظار الاعتماد", activities: "نشاطًا في جدول الأوزان", today: "استلامًا مسجّلًا اليوم", stalled: "متوقفة", long: "متوقفة طويلًا", nothing: "لا تملك صلاحية فتح أي من شاشات الإدخال الميداني في هذا المشروع.", open: "فتح", recordsHint: "سجلات الموقع: التقارير الميدانية والجودة والسلامة وRFI وNCR والتغييرات والموارد", fieldEntryHint: "شاشة الهاتف: الإنجاز وصرف المواد واستلامها وساعات الفريق", quickIssueHint: "ابحث عن المادة أو امسحها واصرفها إلى وحدة", workConfirmationHint: "سجّل ما أنجزه المقاول لاعتماده", siteUpdateHint: "حالة الموقع كما يراها الاستشاري، لعدة وحدات في إدخال واحد", reportsHint: "كل التقارير (الإنجاز والوحدات المتوقفة وسجل الإنجاز وملخص البنود…) في مركز التقارير" },
  en: { intro: "The site's screens in one place: open what you need today; each card's number comes from the project's data.", todayReport: "Today's report", none: "Not started", draft: "Draft", submitted: "Awaiting approval", approved: "Approved", rejected: "Returned", awaiting: "reports awaiting approval", activities: "activities in the weights table", today: "receipts recorded today", stalled: "stalled", long: "long stalled", nothing: "You may not open any of the site's screens in this project.", open: "Open", recordsHint: "The site's records: field reports, quality, safety, RFI, NCR, changes and resources", fieldEntryHint: "The phone screen: progress, issuing and receiving materials, and team hours", quickIssueHint: "Find or scan a material and issue it to a unit", workConfirmationHint: "Record what a subcontractor finished, for approval", siteUpdateHint: "The site status as the consultant sees it, many units in one entry", reportsHint: "Every report (completion, stalled units, progress log, activity summary…) is in the reports centre" },
  ur: { intro: "سائٹ کی اسکرینیں ایک جگہ: آج جو چاہیے کھولیں؛ ہر کارڈ کا عدد منصوبے کے ڈیٹا سے ہے۔", todayReport: "آج کی رپورٹ", none: "شروع نہیں ہوئی", draft: "مسودہ", submitted: "منظوری کی منتظر", approved: "منظور شدہ", rejected: "واپس کی گئی", awaiting: "رپورٹیں منظوری کی منتظر", activities: "سرگرمیاں وزن کی جدول میں", today: "وصولیاں آج درج ہوئیں", stalled: "رکی ہوئی", long: "طویل رکی ہوئی", nothing: "آپ اس منصوبے میں سائٹ کی کوئی اسکرین نہیں کھول سکتے۔", open: "کھولیں", recordsHint: "سائٹ کے ریکارڈ: فیلڈ رپورٹس، معیار، حفاظت، RFI، NCR، تبدیلیاں اور وسائل", fieldEntryHint: "فون اسکرین: پیش رفت، مواد کا اجرا اور وصولی، اور ٹیم کے گھنٹے", quickIssueHint: "مواد تلاش یا اسکین کریں اور یونٹ کو جاری کریں", workConfirmationHint: "ٹھیکیدار نے جو مکمل کیا وہ منظوری کے لیے درج کریں", siteUpdateHint: "مشیر کی نظر میں سائٹ کی حالت، کئی یونٹس ایک اندراج میں", reportsHint: "ہر رپورٹ (تکمیل، رکے ہوئے یونٹس، پیش رفت لاگ، سرگرمیوں کا خلاصہ…) رپورٹس کے مرکز میں ہے" },
};

function SiteCard({ icon: Icon, title, href, children, testId }: { icon: LucideIcon; title: string; href: string; children: React.ReactNode; testId: string }) {
  return (
    <li data-site-card={testId}>
      <Link href={href} className="flex min-h-11 h-full flex-col gap-2 rounded-[var(--radius)] border border-border bg-card p-4 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <span className="flex items-center gap-2 text-base font-semibold"><Icon aria-hidden className="h-5 w-5 text-muted-foreground" />{title}</span>
        <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{children}</span>
      </Link>
    </li>
  );
}

/**
 * Q-36 (step 2 b), owner's note 2026-12-21: «الإدخال الميداني» — every screen the site staff ENTER data on (shared/projectStructure.ts ENTRY_CARDS): the daily
 * report, the progress update and the QC receipt with their counts, the consultant's site status, the site records, the phone's field entry, the quick issue
 * and the work confirmation; each card only for whoever may open that page (its read is not even made otherwise). The reports that were cards here (stalled
 * units, progress log, completion report, activity summary) live in the reports centre now; one line leads there. Nothing is written here.
 */
export default function ProjectSite() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const { language, isArabic } = useLanguage();
  const t = pickLanguage(language, text);
  const name = (key: keyof typeof PAGE_NAMES) => pickLanguage(language, PAGE_NAMES[key]);
  const scope = { tenantId, projectId };
  const allowed = useAllowedCards(ENTRY_CARDS, projectId);
  const can = Object.fromEntries(ENTRY_CARDS.map(card => [card.key, allowed.includes(card)])) as Record<string, boolean>;
  const href = (key: string) => { const card = ENTRY_CARDS.find(item => item.key === key)!; return placeHref(card.path, tenantId, projectId); };
  const reports = trpc.siteReports.list.useQuery(scope, { enabled: can.dailyReport });
  const activities = trpc.pmc.progressActivities.useQuery(scope, { enabled: can.progress });
  const receipts = trpc.pmc.qcHistory.useQuery({ ...scope, limit: QC_PAGE }, { enabled: can.qc });
  const today = siteToday();
  const todayReport = reports.data?.find(report => dayOf(report.reportDate) === today);
  // siteReports.list returns the latest 60 reports; a report still awaiting approval after 60 newer ones is not counted (rare: one report a day)
  const awaiting = reports.data?.filter(report => report.status === "submitted").length ?? 0;
  // pmc.qcHistory returns CHANGE events, newest first: count only those that marked a villa received (not an undo), RECORDED today at the site (`at`, not
  // the receipt date the engineer typed); a full page may hide older ones of today, so it reads «100+» (review of #410 by programmer A)
  const qcEvents = receipts.data ?? [];
  const receivedToday = qcEvents.filter(event => event.to === true && dayOf(event.at) === today).length;
  const cutToday = qcEvents.length >= QC_PAGE && dayOf(qcEvents[qcEvents.length - 1].at) === today; // the oldest on a full page is still today's
  const receivedTodayLabel = cutToday ? `${receivedToday}+` : null;
  const canReports = useCan(REPORTS_HUB_READERS, projectId);
  const count = (value: number) => <bdi dir="ltr" className="font-semibold text-foreground">{value}</bdi>;

  return (
    <PageMain className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 md:p-6">
      <PageTitle title={name("site")} description={t.intro} />
      {can.dailyReport ? <SourceNotice query={reports} isArabic={isArabic} title={name("dailyReport")} /> : null}
      {can.progress ? <SourceNotice query={activities} isArabic={isArabic} title={name("progress")} /> : null}
      {can.qc ? <SourceNotice query={receipts} isArabic={isArabic} title={name("qcReceipt")} /> : null}
      {allowed.length ? (
        <ul className="grid gap-3 sm:grid-cols-2" data-site-cards>
          {can.dailyReport ? <SiteCard testId="dailyReport" icon={FileText} title={name("dailyReport")} href={href("dailyReport")}>
            <Badge tone={todayReport?.status === "approved" ? "success" : todayReport ? "warning" : "neutral"}>{t.todayReport}: {todayReport ? t[todayReport.status] : t.none}</Badge>
            {reports.data ? <span>{count(awaiting)} {t.awaiting}</span> : null}
          </SiteCard> : null}
          {can.progress ? <SiteCard testId="progress" icon={TrendingUp} title={name("progress")} href={href("progress")}>
            {activities.data ? <span>{count(activities.data.length)} {t.activities}</span> : null}
          </SiteCard> : null}
          {can.qc ? <SiteCard testId="qc" icon={ClipboardCheck} title={name("qcReceipt")} href={href("qc")}>
            {receipts.data ? <span>{receivedTodayLabel ? <bdi dir="ltr" className="font-semibold text-foreground">{receivedTodayLabel}</bdi> : count(receivedToday)} {t.today}</span> : null}
          </SiteCard> : null}
          {can.siteUpdate ? <SiteCard testId="siteUpdate" icon={MapPinned} title={name("siteUpdate")} href={href("siteUpdate")}><span>{t.siteUpdateHint}</span></SiteCard> : null}
          {can.fieldRecords ? <SiteCard testId="fieldRecords" icon={ClipboardList} title={name("fieldRecords")} href={href("fieldRecords")}><span>{t.recordsHint}</span></SiteCard> : null}
          {can.fieldEntry ? <SiteCard testId="fieldEntry" icon={Smartphone} title={name("fieldEntry")} href={href("fieldEntry")}><span>{t.fieldEntryHint}</span></SiteCard> : null}
          {can.quickIssue ? <SiteCard testId="quickIssue" icon={PackageMinus} title={name("quickIssue")} href={href("quickIssue")}><span>{t.quickIssueHint}</span></SiteCard> : null}
          {can.workConfirmation ? <SiteCard testId="workConfirmation" icon={Hammer} title={name("workConfirmation")} href={href("workConfirmation")}><span>{t.workConfirmationHint}</span></SiteCard> : null}
        </ul>
      ) : <p role="note" className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground ring-1 ring-border">{t.nothing}</p>}
      {canReports ? <Link href={`/projects/${tenantId}/${projectId}/reports`} data-site-reports-link className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg px-2 text-sm font-semibold text-primary hover:bg-muted"><FileBarChart aria-hidden className="h-4 w-4" />{t.reportsHint}</Link> : null}
    </PageMain>
  );
}
