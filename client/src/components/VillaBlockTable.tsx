// Owner's order 15-12: the villa overview as a table instead of the map — every block on its own with its villas, numbers and progress, under the same filters.
// It reads the villas the map already holds (so the filters, the status bar and the item choice mean the same here), and draws nothing the map does not know.
import React, { useMemo } from "react";
import { pickLanguage } from "@/lib/language";
import type { ProgressClass, SiteVilla } from "@/lib/masterPlanSiteMap";
import { TableSortScope } from "@/components/ds/DataTable";

const text = {
  ar: { none: "لا فلل مطابقة للفلاتر", noBlock: "بلا بلوك", block: "بلوك", villas: (n: number) => `${n} فيلا`, mean: "متوسط الإنجاز", villa: "الفيلا", model: "النموذج", phase: "المرحلة", progress: "الإنجاز", status: "الحالة", plan: "عن الخطة", current: "البند الحالي", updated: "آخر تحديث", noData: "لا بيانات",
    classes: { notStarted: "لم تبدأ", inProgress: "قيد التنفيذ", complete: "مكتملة", noData: "لا بيانات" }, pts: "نقطة" },
  en: { none: "No villa matches the filters", noBlock: "No block", block: "Block", villas: (n: number) => `${n} villa${n === 1 ? "" : "s"}`, mean: "Mean progress", villa: "Villa", model: "Model", phase: "Phase", progress: "Progress", status: "Status", plan: "Against plan", current: "Current item", updated: "Last update", noData: "No data",
    classes: { notStarted: "Not started", inProgress: "In progress", complete: "Complete", noData: "No data" }, pts: "pts" },
  ur: { none: "فلٹرز سے کوئی ولا مماثل نہیں", noBlock: "بلاک نہیں", block: "بلاک", villas: (n: number) => `${n} ولا`, mean: "اوسط پیش رفت", villa: "ولا", model: "ماڈل", phase: "مرحلہ", progress: "پیش رفت", status: "حالت", plan: "منصوبے سے", current: "موجودہ آئٹم", updated: "آخری اپ ڈیٹ", noData: "کوئی ڈیٹا نہیں",
    classes: { notStarted: "شروع نہیں", inProgress: "جاری", complete: "مکمل", noData: "کوئی ڈیٹا نہیں" }, pts: "پوائنٹ" },
};

const order = new Intl.Collator(undefined, { numeric: true });
const percentText = (value: number | null) => (value === null ? "—" : `${Math.round(value)}%`);

export function VillaBlockTable({ villas, statusOf, fillOf, hrefFor, language }: {
  villas: ReadonlyArray<SiteVilla>;
  statusOf: (villa: SiteVilla) => ProgressClass;
  fillOf: (villa: SiteVilla) => string;
  hrefFor: (number: string) => string;
  language: string;
}) {
  const t = pickLanguage(language as "ar" | "en" | "ur", text);
  const blocks = useMemo(() => {
    const groups = new Map<string, SiteVilla[]>();
    for (const villa of villas) { const key = villa.block ?? ""; const list = groups.get(key); if (list) list.push(villa); else groups.set(key, [villa]); }
    return Array.from(groups.entries())
      .sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : order.compare(a, b)))
      .map(([block, list]) => ({ block, list: list.slice().sort((a, b) => order.compare(a.number, b.number)) }));
  }, [villas]);
  if (!blocks.length) return <p className="p-6 text-sm text-muted-foreground" role="status" data-villa-table-empty>{t.none}</p>;
  return <div className="grid gap-4 p-3 sm:px-6" data-villa-block-table>
    {blocks.map(({ block, list }) => {
      const known = list.filter(villa => villa.percent !== null && villa.percent !== undefined);
      const mean = known.length ? known.reduce((sum, villa) => sum + (villa.percent as number), 0) / known.length : null;
      return <section key={block || "none"} className="overflow-hidden rounded-xl border border-border" data-block-section={block || "none"} aria-label={`${t.block} ${block || t.noBlock}`}>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted px-4 py-2">
          <h4 className="text-sm font-bold"><bdi>{block ? `${t.block} ${block}` : t.noBlock}</bdi></h4>
          <p className="text-xs text-muted-foreground"><bdi>{t.villas(list.length)}</bdi> · {t.mean}: <bdi className="tabular-nums" dir="ltr">{percentText(mean)}</bdi></p>
        </header>
        <div className="overflow-x-auto">
          <TableSortScope rows={list} readers={{ villa: villa => villa.number, model: villa => villa.model, phase: villa => villa.phase, progress: villa => villa.percent, status: villa => t.classes[statusOf(villa)], plan: villa => villa.againstPlan, current: villa => villa.current }}>{sort => <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-start text-xs text-muted-foreground">
              {([["villa", t.villa], ["model", t.model], ["phase", t.phase], ["progress", t.progress], ["status", t.status], ["plan", t.plan], ["current", t.current]] as const).map(([key, title]) => <th key={key} scope="col" aria-sort={sort.ariaSort(key)} className="px-3 py-1 text-start font-medium">{sort.header(key, title)}</th>)}
            </tr></thead>
            <tbody>
              {sort.rows.map(villa => {
                const state = statusOf(villa);
                return <tr key={villa.polygonId} className="border-t border-border" data-villa-row={villa.number} data-villa-state={state}>
                  <th scope="row" className="px-3 py-1.5 text-start font-semibold"><a className="underline-offset-2 hover:underline" href={hrefFor(villa.number)}><bdi dir="ltr">{villa.number}</bdi></a></th>
                  <td className="px-3 py-1.5"><bdi>{villa.model ?? "—"}</bdi></td>
                  <td className="px-3 py-1.5"><bdi>{villa.phase ?? "—"}</bdi></td>
                  <td className="px-3 py-1.5"><span className="inline-flex items-center gap-2"><span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm border border-border" style={{ background: fillOf(villa) }} /><bdi className="tabular-nums" dir="ltr">{percentText(villa.percent ?? null)}</bdi></span></td>
                  <td className="px-3 py-1.5">{t.classes[state]}</td>
                  <td className="px-3 py-1.5 tabular-nums"><bdi dir="ltr">{villa.againstPlan == null ? "—" : `${villa.againstPlan > 0 ? "+" : ""}${Math.round(villa.againstPlan * 10) / 10} ${t.pts}`}</bdi></td>
                  <td className="px-3 py-1.5 text-muted-foreground"><bdi>{villa.current ?? "—"}</bdi></td>
                </tr>;
              })}
            </tbody>
          </table>}</TableSortScope>
        </div>
      </section>;
    })}
  </div>;
}
