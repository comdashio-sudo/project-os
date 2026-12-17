// What a report is showing, always in view even while its filter panel is folded: how many results, the chosen filters as badges that each come off alone,
// and «clear all». Pure display; the page owns the filters. The same words feed the Excel file's header (filtersText) so the file says what the screen says.
import React from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";

const text = {
  ar: { remove: "إزالة الفلتر", clearAll: "مسح الكل", none: "لا توجد نتائج بهذه الفلاتر", noneHint: "الاختيارات ما زالت مفعّلة؛ أزل أحدها لترى نتائج.", applied: "الفلاتر المطبقة", noFilters: "بلا فلاتر" },
  en: { remove: "Remove filter", clearAll: "Clear all", none: "No results for these filters", noneHint: "Your choices are still on; remove one to see results.", applied: "Applied filters", noFilters: "No filters" },
  ur: { remove: "فلٹر ہٹائیں", clearAll: "سب صاف کریں", none: "ان فلٹرز سے کوئی نتیجہ نہیں", noneHint: "آپ کے انتخاب برقرار ہیں؛ نتائج کے لیے کوئی ہٹائیں۔", applied: "لاگو فلٹرز", noFilters: "کوئی فلٹر نہیں" },
};

export type ReportBadge = { key: string; label: string; onRemove: () => void };

/** «title: value, title: value» — the filters in words, for the file's header. */
export const filtersText = (badges: ReadonlyArray<Pick<ReportBadge, "label">>, period?: string | null) => [period, ...badges.map(badge => badge.label)].filter(Boolean).join(" · ");

export function ReportFilterSummary({ count, countLabel, badges, onClear, period, loaded = true }: { count: number; countLabel: string; badges: ReportBadge[]; onClear: () => void; period?: string | null; loaded?: boolean }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  return <div className="flex flex-wrap items-center gap-2" data-report-summary aria-live="polite">
    {loaded ? <p className="text-sm font-semibold" data-report-count><bdi dir="ltr">{count}</bdi> {countLabel}</p> : null}
    {period ? <span className="text-xs text-muted-foreground" data-report-period><bdi>{period}</bdi></span> : null}
    {badges.length > 0 ? <ul className="flex flex-wrap gap-1" aria-label={t.applied} data-report-badges>{badges.map(badge => <li key={badge.key} className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs" data-report-badge={badge.key}>
      <span className="max-w-56 truncate">{badge.label}</span>
      <button type="button" className="min-h-6 min-w-6 rounded-full" aria-label={`${t.remove}: ${badge.label}`} onClick={badge.onRemove}>×</button></li>)}</ul> : null}
    {badges.length > 0 ? <button type="button" className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm" onClick={onClear} data-report-clear-all>{t.clearAll}</button> : null}
    {loaded && count === 0 && badges.length > 0 ? <p role="status" className="basis-full text-sm font-semibold" data-report-none>{t.none}<span className="block text-xs font-normal text-muted-foreground">{t.noneHint}</span></p> : null}
  </div>;
}
