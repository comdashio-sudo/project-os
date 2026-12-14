// The master plan's filter bar: every filter on its own, chosen filters shown as badges that each come off alone, «clear all» apart, the matching count, and the
// reason (never a silent reset) when a choice leaves nothing to show. Pure display: the screen owns the filter state.
import React from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { Select } from "@/components/ds";
import { ItemMultiSelect } from "@/components/ItemMultiSelect";
import type { PickerItem } from "@/lib/itemSearch";
import type { FilterReason, SiteFilters } from "@/lib/siteMapFilters";
import type { ProgressClass } from "@/lib/masterPlanSiteMap";

const ANY = "__any";
const text = {
  ar: { itemsStatus: "حالة البنود المختارة", applied: "الفلاتر المطبقة", block: "البلوك", model: "نوع الفيلا", phase: "المرحلة", all: "الكل", status: "حالة الفيلا", statusNote: "حسب إنجاز الفيلا الإجمالي", clearAll: "مسح الكل", remove: "إزالة الفلتر", matching: (n: number, total: number) => `الفلل المطابقة: ${n} من ${total}`, noResults: "لا توجد نتائج بهذه الفلاتر", noResultsHint: "الاختيارات ما زالت مفعّلة؛ أزل أحدها لترى نتائج.",
    overall: "الألوان تعرض: إنجاز الفيلا الإجمالي", overallItemsFilter: "الألوان تعرض: إنجاز الفيلا الإجمالي، والبنود المختارة تحدد الفلل المعروضة فقط", item: "الألوان تعرض: إنجاز البند داخل الفيلا", severalItems: "اخترت أكثر من بند: الألوان تعرض إنجاز الفيلا الإجمالي، ولا يُلوَّن بالبند إلا عند اختيار بند واحد.",
    states: { notStarted: "لم تبدأ (0%)", inProgress: "قيد التنفيذ", complete: "مكتملة (100%)", noData: "لا بيانات" } as Record<ProgressClass, string>, statusWord: "حالة الفيلا", itemWord: "بند",
    reasons: { itemNotInModel: (items: string, model: string) => `البند ${items} غير موجود في نوع الفيلا ${model}؛ لذلك لا تظهر فلل. اختيارك محفوظ.`, notTogether: (items: string) => `لا يجمع أي نوع فيلا هذه البنود معًا: ${items}. اختيارك محفوظ.`, needsOne: "حالة البند تحتاج اختيار بند واحد فقط." } },
  en: { itemsStatus: "Status of the chosen items", applied: "Applied filters", block: "Block", model: "Villa type", phase: "Phase", all: "All", status: "Villa status", statusNote: "by the villa's overall progress", clearAll: "Clear all", remove: "Remove filter", matching: (n: number, total: number) => `Matching villas: ${n} of ${total}`, noResults: "No results for these filters", noResultsHint: "Your choices are still on; remove one to see results.",
    overall: "Colours show: the villa's overall progress", overallItemsFilter: "Colours show: the villa's overall progress; the chosen items only decide which villas show", item: "Colours show: the item's progress inside the villa", severalItems: "More than one item is chosen: colours show the villa's overall progress; colouring by item needs exactly one item.",
    states: { notStarted: "Not started (0%)", inProgress: "In progress", complete: "Complete (100%)", noData: "No data" } as Record<ProgressClass, string>, statusWord: "Villa status", itemWord: "Item",
    reasons: { itemNotInModel: (items: string, model: string) => `Item ${items} is not in villa type ${model}, so no villa shows. Your choices are kept.`, notTogether: (items: string) => `No villa type carries these items together: ${items}. Your choices are kept.`, needsOne: "An item status needs exactly one item." } },
  ur: { itemsStatus: "منتخب آئٹمز کی حالت", applied: "لاگو فلٹرز", block: "بلاک", model: "ولا کی قسم", phase: "مرحلہ", all: "سب", status: "ولا کی حالت", statusNote: "ولا کی مجموعی پیش رفت کے مطابق", clearAll: "سب صاف کریں", remove: "فلٹر ہٹائیں", matching: (n: number, total: number) => `مماثل ولاز: ${total} میں سے ${n}`, noResults: "ان فلٹرز سے کوئی نتیجہ نہیں", noResultsHint: "آپ کے انتخاب برقرار ہیں؛ نتائج کے لیے کوئی ہٹائیں۔",
    overall: "رنگ دکھاتے ہیں: ولا کی مجموعی پیش رفت", overallItemsFilter: "رنگ دکھاتے ہیں: ولا کی مجموعی پیش رفت؛ منتخب آئٹمز صرف ولاز کا انتخاب کرتے ہیں", item: "رنگ دکھاتے ہیں: ولا کے اندر آئٹم کی پیش رفت", severalItems: "ایک سے زیادہ آئٹم منتخب ہیں: رنگ ولا کی مجموعی پیش رفت دکھاتے ہیں؛ آئٹم سے رنگ صرف ایک آئٹم پر۔",
    states: { notStarted: "شروع نہیں (0%)", inProgress: "جاری", complete: "مکمل (100%)", noData: "کوئی ڈیٹا نہیں" } as Record<ProgressClass, string>, statusWord: "ولا کی حالت", itemWord: "آئٹم",
    reasons: { itemNotInModel: (items: string, model: string) => `آئٹم ${items} ولا قسم ${model} میں نہیں، اس لیے کوئی ولا نہیں۔ آپ کے انتخاب برقرار ہیں۔`, notTogether: (items: string) => `کوئی ولا قسم یہ آئٹمز ایک ساتھ نہیں رکھتی: ${items}۔ آپ کے انتخاب برقرار ہیں۔`, needsOne: "آئٹم کی حالت کے لیے ایک آئٹم ضروری ہے۔" } },
};
export const usePlanFilterText = () => pickLanguage(useLanguage().language, text);

export const STATUS_ORDER: ProgressClass[] = ["notStarted", "inProgress", "complete", "noData"];

/** The villa-status bar that sits directly above the map: All / Not started / In progress / Complete / No data. Wraps on a narrow screen. */
export function VillaStatusBar({ value, onChange, counts, itemMode }: { value: "" | ProgressClass; onChange: (next: "" | ProgressClass) => void; counts?: Partial<Record<ProgressClass, number>>; itemMode?: boolean }) {
  const t = usePlanFilterText();
  const choices: Array<["" | ProgressClass, string]> = [["", t.all], ...STATUS_ORDER.map(key => [key, t.states[key]] as ["" | ProgressClass, string])];
  return <div className="flex min-w-0 flex-wrap items-center gap-1" role="group" aria-label={itemMode ? t.itemsStatus : t.status} data-villa-status-bar data-status-scope={itemMode ? "items" : "villa"}>
    <span className="me-1 text-xs font-medium">{itemMode ? t.itemsStatus : t.status}</span>
    {choices.map(([key, label]) => <button type="button" key={key || "all"} aria-pressed={value === key} data-villa-status={key || "all"} onClick={() => onChange(key)}
      className={`min-h-11 rounded-lg border px-3 text-sm ${value === key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>
      {label}{key && counts?.[key] !== undefined ? <bdi className="ms-1 tabular-nums opacity-80">{counts[key]}</bdi> : null}</button>)}
  </div>;
}

export type Badge = { key: string; label: string; remove: () => void };
export function buildBadges(filters: SiteFilters, items: readonly PickerItem[], set: (patch: Partial<SiteFilters>) => void, t: ReturnType<typeof usePlanFilterText>, extra: Array<{ key: keyof SiteFilters; title: string; show: (value: string) => string }> = []): Badge[] {
  const list: Badge[] = [];
  for (const code of filters.items) list.push({ key: `item:${code}`, label: `${t.itemWord}: ${items.find(item => item.code === code)?.name ?? code}`, remove: () => set({ items: filters.items.filter(entry => entry !== code) }) });
  if (filters.block) list.push({ key: "block", label: `${t.block}: ${filters.block}`, remove: () => set({ block: "" }) });
  if (filters.model) list.push({ key: "model", label: `${t.model}: ${filters.model}`, remove: () => set({ model: "" }) });
  if (filters.phase) list.push({ key: "phase", label: `${t.phase}: ${filters.phase}`, remove: () => set({ phase: "" }) });
  if (filters.villaStatus) list.push({ key: "villaStatus", label: `${t.statusWord}: ${t.states[filters.villaStatus]}`, remove: () => set({ villaStatus: "" }) });
  for (const entry of extra) { const value = filters[entry.key]; if (typeof value === "string" && value) list.push({ key: String(entry.key), label: `${entry.title}: ${entry.show(value)}`, remove: () => set({ [entry.key]: "" } as Partial<SiteFilters>) }); }
  return list;
}

export function PlanFilterBar(props: {
  filters: SiteFilters; set: (patch: Partial<SiteFilters>) => void; clearAll: () => void;
  items: readonly PickerItem[]; blocks: string[]; models: string[]; phases?: string[];
  matching: number; total: number; reasons: FilterReason[]; extraBadges?: Array<{ key: keyof SiteFilters; title: string; show: (value: string) => string }>;
  /** colours show the item's progress (exactly one item) rather than the villa's overall progress */
  byItem: boolean;
  /** the chosen items only decide which villas show (the map is coloured by the villa's overall progress) */
  itemsFilterOnly?: boolean;
}) {
  const t = usePlanFilterText();
  const { filters, set } = props;
  const badges = buildBadges(filters, props.items, set, t, props.extraBadges);
  const select = (title: string, key: "block" | "model" | "phase", values: string[]) => <label className="grid min-w-0 gap-1.5 text-xs font-medium" {...(key === "phase" ? { "data-phase-filter": true } : {})}>{title}
    <Select aria-label={title} className="w-full min-w-0 text-sm" value={filters[key] || ANY} onValueChange={value => set({ [key]: value === ANY ? "" : value } as Partial<SiteFilters>)}
      options={[{ value: ANY, label: t.all }, ...values.map(value => ({ value, label: value }))]} /></label>;
  const reasonText = (reason: FilterReason) => reason.code === "item_not_in_model" ? t.reasons.itemNotInModel(reason.items.join("، "), reason.model) : reason.code === "items_not_together" ? t.reasons.notTogether(reason.items.join("، ")) : t.reasons.needsOne;
  return <section className="space-y-2 rounded-lg bg-muted p-3" data-plan-filters aria-label={t.status}>
    <div className="grid grid-cols-2 items-end gap-2 lg:grid-cols-4">
      <div className="col-span-2 lg:col-span-1"><ItemMultiSelect items={props.items} selected={filters.items} onChange={next => set({ items: next })} /></div>
      {select(t.block, "block", props.blocks)}
      {select(t.model, "model", props.models)}
      {props.phases && props.phases.length > 0 ? select(t.phase, "phase", props.phases) : null}
    </div>
    <div className="flex flex-wrap items-center gap-2" aria-live="polite">
      <p className="text-sm font-semibold" data-matching-count><bdi>{t.matching(props.matching, props.total)}</bdi></p>
      {badges.length > 0 && <ul className="flex flex-wrap gap-1" aria-label={t.applied} data-filter-badges>{badges.map(badge => <li key={badge.key} className="inline-flex items-center gap-1 rounded-full bg-card px-2 py-1 text-xs ring-1 ring-border" data-filter-badge={badge.key}>
        <span className="max-w-56 truncate">{badge.label}</span>
        <button type="button" className="min-h-6 min-w-6 rounded-full" aria-label={`${t.remove}: ${badge.label}`} onClick={badge.remove}>×</button></li>)}</ul>}
      {badges.length > 0 && <button type="button" className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm" onClick={props.clearAll} data-clear-all>{t.clearAll}</button>}
    </div>
    <p className="text-xs text-muted-foreground" data-colour-meaning>{props.itemsFilterOnly ? t.overallItemsFilter : filters.items.length > 1 ? t.severalItems : props.byItem ? t.item : t.overall}{filters.villaStatus && props.byItem ? ` · ${t.statusNote}` : ""}</p>
    {props.reasons.length > 0 && <ul className="space-y-1 text-xs" role="note" data-filter-reasons>{props.reasons.map(reason => <li key={reason.code} className="text-warning-soft-foreground">{reasonText(reason)}</li>)}</ul>}
    {props.matching === 0 && badges.length > 0 && <p role="status" className="text-sm font-semibold" data-no-results>{t.noResults}<span className="block text-xs font-normal text-muted-foreground">{t.noResultsHint}</span></p>}
  </section>;
}
