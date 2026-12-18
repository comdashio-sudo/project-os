// Q-66 (I68, the limit left by #632): the activities of a Primavera file from the P6 card, as the P6 importer reads them, BEFORE the import is confirmed —
// a page at a time (a file of 16,000 activities is never sent whole), with a search by code, name or WBS. Reads only (smartImport.p6Grid): nothing is
// written until the person confirms on the card. A date the schedule does not carry is said on its row, never invented.
import React, { useState } from "react";
import { Button, TableScroll, TextInput, formatNumber } from "@/components/ds";
import { LoadingState } from "@/components/ScreenStates";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { pickLanguage, type Language } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { nextSort, SortHeader, type TableSort } from "@/components/ds/DataTable";

// the columns the server can sort by (server/domain/smartImport/p6GridSort.ts): the whole file is ordered on the server, then a page is cut
const SORT_KEYS = ["row", "code", "name", "wbsCode", "plannedStart", "plannedFinish", "percentComplete", "status"] as const;
type SortKey = (typeof SORT_KEYS)[number];

const text = {
  ar: {
    title: "الأنشطة كما قُرئت من الملف", hint: "هكذا يقرأ المستورد جدولك قبل أي كتابة. ابحث برمز النشاط أو اسمه أو هيكل العمل.", search: "ابحث في الأنشطة",
    row: "#", code: "رمز النشاط", name: "اسم النشاط", wbs: "هيكل العمل", start: "البداية المخططة", finish: "النهاية المخططة", percent: "الإنجاز (%)", status: "الحالة",
    noDates: "بلا تاريخ في الجدول", previous: "السابق", next: "التالي", none: "لا نشاط يطابق البحث.",
    summary: (total: number, wbs: number, missing: number) => `الأنشطة: ${formatNumber(total)} · بنود هيكل العمل: ${formatNumber(wbs)} · أنشطة بلا تواريخ: ${formatNumber(missing)}`,
    page: (from: number, to: number, total: number) => `${formatNumber(from)}–${formatNumber(to)} من ${formatNumber(total)}`,
    statuses: { TK_NotStart: "لم يبدأ", TK_Active: "جارٍ", TK_Complete: "مكتمل" } as Record<string, string>,
  },
  en: {
    title: "The activities as read from the file", hint: "This is how the importer reads your schedule before anything is written. Search by activity code, name or WBS.", search: "Search the activities",
    row: "#", code: "Activity code", name: "Activity name", wbs: "WBS", start: "Planned start", finish: "Planned finish", percent: "Complete (%)", status: "Status",
    noDates: "No date in the schedule", previous: "Previous", next: "Next", none: "No activity matches the search.",
    summary: (total: number, wbs: number, missing: number) => `Activities: ${formatNumber(total)} · WBS items: ${formatNumber(wbs)} · Activities without dates: ${formatNumber(missing)}`,
    page: (from: number, to: number, total: number) => `${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(total)}`,
    statuses: { TK_NotStart: "Not started", TK_Active: "In progress", TK_Complete: "Complete" } as Record<string, string>,
  },
  ur: {
    title: "فائل سے پڑھی گئی سرگرمیاں", hint: "لکھنے سے پہلے درآمد کنندہ آپ کا شیڈول ایسے پڑھتا ہے۔ سرگرمی کے کوڈ، نام یا WBS سے تلاش کریں۔", search: "سرگرمیوں میں تلاش کریں",
    row: "#", code: "سرگرمی کوڈ", name: "سرگرمی کا نام", wbs: "WBS", start: "منصوبہ بند آغاز", finish: "منصوبہ بند اختتام", percent: "تکمیل (%)", status: "حالت",
    noDates: "شیڈول میں تاریخ نہیں", previous: "پچھلا", next: "اگلا", none: "تلاش سے کوئی سرگرمی نہیں ملی۔",
    summary: (total: number, wbs: number, missing: number) => `سرگرمیاں: ${formatNumber(total)} · WBS آئٹمز: ${formatNumber(wbs)} · بغیر تاریخ کی سرگرمیاں: ${formatNumber(missing)}`,
    page: (from: number, to: number, total: number) => `${formatNumber(from)}–${formatNumber(to)} از ${formatNumber(total)}`,
    statuses: { TK_NotStart: "شروع نہیں ہوا", TK_Active: "جاری", TK_Complete: "مکمل" } as Record<string, string>,
  },
};

export function P6ActivitiesTable({ tenantId, projectId, uploadKey, language }: { tenantId: string; projectId: string; uploadKey: string; language: Language }) {
  const t = pickLanguage(language, text);
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [sort, setSort] = useState<TableSort | null>(null);
  const grid = trpc.smartImport.p6Grid.useQuery({ tenantId, projectId, uploadKey, offset, ...(search.trim() ? { search: search.trim() } : {}), ...(sort ? { sort: { key: sort.key as SortKey, direction: sort.direction === "descending" ? "desc" as const : "asc" as const } } : {}) }, { placeholderData: previous => previous });
  const direction = (key: SortKey) => (sort?.key === key ? sort.direction : undefined);
  const ariaSort = direction;
  const page = grid.data;
  return (
    <section className="flex flex-col gap-2" aria-label={t.title} data-p6-activities>
      <div><h3 className="text-sm font-semibold">{t.title}</h3><p className="text-xs text-muted-foreground">{t.hint}</p></div>
      <TextInput type="search" aria-label={t.search} placeholder={t.search} value={search} onChange={event => { setSearch(event.target.value); setOffset(0); }} className="max-w-xs" />
      {grid.isLoading ? <LoadingState isArabic={language === "ar"} label={t.title} shape="table" rows={5} /> : null}
      {grid.error ? <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(grid.error, language)}</p> : null}
      {page ? <>
        <p className="text-xs text-muted-foreground" data-p6-activities-summary>{t.summary(page.total, page.wbs, page.missingDates)}</p>
        {page.rows.length ? (
          <TableScroll label={t.title}>
            <table className="w-full min-w-[44rem] text-sm">
              <thead className="text-xs text-muted-foreground"><tr>{([t.row, t.code, t.name, t.wbs, t.start, t.finish, t.percent, t.status] as const).map((head, index) => { const key = SORT_KEYS[index]!; return <th key={key} scope="col" aria-sort={ariaSort(key)} className="p-2 text-start font-medium"><SortHeader label={head} direction={direction(key)} onSort={() => { setSort(current => nextSort(current, key)); setOffset(0); }} /></th>; })}</tr></thead>
              <tbody className="divide-y">
                {page.rows.map(row => (
                  <tr key={row.row} data-p6-activity={row.code} data-missing-dates={row.missingDates || undefined}>
                    <td className="p-2 tabular-nums"><bdi>{row.row}</bdi></td>
                    <td className="p-2"><bdi dir="ltr">{row.code}</bdi></td>
                    <td className="p-2"><bdi>{row.name}</bdi></td>
                    <td className="p-2"><bdi dir="ltr">{row.wbsCode}</bdi></td>
                    {row.missingDates && !row.plannedStart && !row.plannedFinish ? <td colSpan={2} className="p-2 text-warning-soft-foreground">{t.noDates}</td> : <>
                      <td className="p-2 tabular-nums"><bdi dir="ltr">{row.plannedStart || "—"}</bdi></td>
                      <td className="p-2 tabular-nums"><bdi dir="ltr">{row.plannedFinish || "—"}</bdi></td>
                    </>}
                    <td className="p-2 tabular-nums"><bdi dir="ltr">{formatNumber(row.percentComplete)}</bdi></td>
                    <td className="p-2">{t.statuses[row.status] ?? row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        ) : <p className="text-sm text-muted-foreground">{t.none}</p>}
        {page.shownTotal > page.pageSize ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Button size="md" variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - page.pageSize))}>{t.previous}</Button>
            <span data-p6-activities-page>{t.page(offset + 1, Math.min(offset + page.pageSize, page.shownTotal), page.shownTotal)}</span>
            <Button size="md" variant="secondary" disabled={offset + page.pageSize >= page.shownTotal} onClick={() => setOffset(offset + page.pageSize)}>{t.next}</Button>
          </div>
        ) : null}
      </> : null}
    </section>
  );
}
