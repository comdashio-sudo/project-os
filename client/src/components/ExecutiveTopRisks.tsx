// Q-102 (batch 8): the executive's top risks, a section of its own — the five open risks with the highest exposure in the executive's scope, from the
// same read as «waiting on management» (dashboards.executiveExceptions → topRisks, server/domain/executiveTopRisks.ts). Each risk shows its exposure
// with its parts (probability × severity), the residual exposure when recorded — a residual above the inherent one is shown as a conflict, neither
// chosen —, its owner, due and review dates (passed ones flagged), and when it last changed (stale after 30 days, with its age). No figure without
// data: an empty register and «no open risk» are said in words; a failed read of the control records is said, and the rest of the dashboard stays.
import React from "react";
import { Link } from "wouter";
import { formatDate } from "@/components/ds/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SectionMessage } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";

const COPY = {
  ar: {
    title: "أهم المخاطر", formula: "التعرّض = الاحتمال × الشدة (كلٌّ من 1 إلى 5)", of: (shown: number, open: number) => `أعلى ${shown} من ${open} خطرًا مفتوحًا`,
    exposure: "التعرّض", residual: "المتبقي", conflict: "تعارض: المتبقي أعلى من الأصلي، ولا يُختار أحدهما", noOwner: "بلا مالك", owner: "له مالك",
    due: "الموعد", overdue: "فات موعده", review: "المراجعة", reviewOverdue: "فاتت المراجعة", updated: "آخر تحديث", stale: (days: number) => `قديمة: عمرها ${days} يومًا`,
    none: "لا مخاطر مفتوحة ضمن نطاقك.", noneRecorded: "غير متاح: لم يُسجَّل أي خطر لمشاريع نطاقك بعد.", noProjects: "لا مشاريع ضمن نطاق صلاحيتك التنفيذية.",
    failed: "غير متاح: تعذّرت قراءة سجل المخاطر، وبقية اللوحة معروضة.", open: "افتح سجل المخاطر",
  },
  en: {
    title: "Top risks", formula: "Exposure = probability × severity (each 1 to 5)", of: (shown: number, open: number) => `Highest ${shown} of ${open} open risks`,
    exposure: "Exposure", residual: "Residual", conflict: "Conflict: the residual is above the inherent exposure; neither is chosen", noOwner: "No owner", owner: "Has an owner",
    due: "Due", overdue: "past due", review: "Review", reviewOverdue: "review passed", updated: "Last updated", stale: (days: number) => `Stale: ${days} days old`,
    none: "No open risk in your scope.", noneRecorded: "Not available: no risk has been recorded for the projects in your scope yet.", noProjects: "No projects in your executive scope.",
    failed: "Not available: the risk register could not be read; the rest of the dashboard is shown.", open: "Open the risk register",
  },
  ur: {
    title: "اہم ترین خطرات", formula: "خطرے کی شدت = امکان × سنگینی (ہر ایک 1 سے 5)", of: (shown: number, open: number) => `${open} کھلے خطرات میں سے سب سے زیادہ ${shown}`,
    exposure: "خطرے کی شدت", residual: "باقی ماندہ", conflict: "تضاد: باقی ماندہ اصل سے زیادہ ہے؛ کسی ایک کا انتخاب نہیں کیا گیا", noOwner: "کوئی مالک نہیں", owner: "مالک مقرر",
    due: "مقررہ تاریخ", overdue: "تاریخ گزر گئی", review: "جائزہ", reviewOverdue: "جائزہ گزر گیا", updated: "آخری تازہ کاری", stale: (days: number) => `پرانا: ${days} دن پرانا`,
    none: "آپ کے دائرے میں کوئی کھلا خطرہ نہیں۔", noneRecorded: "دستیاب نہیں: آپ کے دائرے کے منصوبوں کے لیے ابھی کوئی خطرہ درج نہیں۔", noProjects: "آپ کے انتظامی دائرے میں کوئی منصوبہ نہیں۔",
    failed: "دستیاب نہیں: خطرات کا رجسٹر پڑھا نہ جا سکا؛ باقی ڈیش بورڈ دکھایا گیا ہے۔", open: "خطرات کا رجسٹر کھولیں",
  },
};

export function ExecutiveTopRisks({ tenantId }: { tenantId: string }) {
  const { isArabic, language } = useLanguage();
  const t = pickLanguage(language, COPY);
  // the same query as «waiting on management»: one read, shared
  const query = trpc.dashboards.executiveExceptions.useQuery({ tenantId });
  if (query.isLoading) return <div className="mt-6"><SectionMessage title={t.title} isArabic={isArabic} kind="loading" /></div>;
  if (query.error || !query.data) return <div className="mt-6"><SectionMessage title={t.title} isArabic={isArabic} kind="error" error={query.error} detail={query.error ? getLocalizedProjectError(query.error, isArabic) : undefined} onRetry={() => void query.refetch()} /></div>;
  const data = query.data;
  const top = data.topRisks ?? null;
  const state = !data.projectCount ? "no_projects" : top === null ? "failed" : top.recorded === 0 ? "none_recorded" : top.open === 0 ? "none_open" : "ok";
  return (
    <Card className="mt-6" data-testid="executive-top-risks" data-top-risks-state={state}>
      <CardHeader>
        <CardTitle>{t.title}</CardTitle>
        <p className="text-xs text-muted-foreground" data-top-risks-formula>{t.formula}{top && top.items.length ? ` · ${t.of(top.items.length, top.open)}` : ""}</p>
      </CardHeader>
      <CardContent>
        {state === "no_projects" ? <p className="text-sm text-muted-foreground">{t.noProjects}</p>
          : state === "failed" ? <p role="status" className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning-soft-foreground">{t.failed}</p>
          : state === "none_recorded" ? <p className="text-sm text-muted-foreground">{t.noneRecorded}</p>
          : state === "none_open" ? <p className="text-sm text-muted-foreground">{t.none}</p>
          : <ol className="space-y-2">
            {top!.items.map(risk => (
              <li key={risk.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border px-3 py-2 text-sm" data-top-risk={risk.code} data-top-risk-project={risk.projectCode} data-exposure={risk.exposure}>
                <div className="min-w-0">
                  <p className="font-semibold">{risk.projectCode} · {risk.code} · <bdi>{risk.title}</bdi></p>
                  <p className="mt-1 text-xs">
                    <span className={risk.exposure >= 20 ? "font-semibold text-danger-soft-foreground" : risk.exposure >= 15 ? "font-semibold text-warning-soft-foreground" : "font-semibold"}>{t.exposure} <bdi dir="ltr">{risk.exposure} = {risk.probability} × {risk.severity}</bdi></span>
                    {risk.residualExposure !== null ? <span className="ms-2 text-muted-foreground">{t.residual} <bdi dir="ltr">{risk.residualExposure}</bdi></span> : null}
                  </p>
                  {risk.residualConflict ? <p className="mt-1 text-xs font-semibold text-warning-soft-foreground" data-residual-conflict>{t.conflict}</p> : null}
                  <p className="mt-1 text-xs text-muted-foreground">
                    <span className="me-2" data-owner={risk.hasOwner ? "yes" : "no"}>{risk.hasOwner ? t.owner : t.noOwner}</span>
                    {risk.dueAt ? <span className="me-2">{t.due}: {formatDate(risk.dueAt, language)}{risk.overdue ? <span className="ms-1 font-semibold text-danger-soft-foreground" data-overdue>({t.overdue})</span> : null}</span> : null}
                    {risk.nextReviewAt ? <span className="me-2">{t.review}: {formatDate(risk.nextReviewAt, language)}{risk.reviewOverdue ? <span className="ms-1 font-semibold text-warning-soft-foreground" data-review-overdue>({t.reviewOverdue})</span> : null}</span> : null}
                    <span>{t.updated}: {formatDate(risk.updatedAt, language)}{risk.stale ? <span className="ms-1 font-semibold text-warning-soft-foreground" data-stale>{t.stale(risk.ageDays)}</span> : null}</span>
                  </p>
                </div>
                <Link href={`/projects/${tenantId}/${risk.projectId}/risks`} className="text-xs font-semibold text-primary">{t.open}</Link>
              </li>
            ))}
          </ol>}
      </CardContent>
    </Card>
  );
}
