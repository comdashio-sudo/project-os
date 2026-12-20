// Owner's order 2026-12-20: «شكل الجدول» — the labour section drawn as the site's own MANPOWER sheet. Two tables (indirect, then direct): a row per role of that
// category (the project's active roles in their order), a Day / Night pair per company — the main contractor (the company whose role is «main») first, then the
// subcontractors in the order they were added — a live total row, then each subcontractor's total and the summary. The cells are the same state as the per-company
// cards (the other choice of the toggle), so the save, the autosave and the checks do not change. A locked report shows the same sheet without inputs.
import React, { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { Segmented } from "@/components/ds";
import { sheetCellKey, sheetCompanies, sheetRoles, sheetTotals, type ManpowerCategory, type SheetCompany, type SheetRole } from "@shared/manpowerSheet";
import { LabourMatrix, labourProblems, type LabourCells } from "./CoreSections";

const text = {
  ar: {
    view: "طريقة العرض", sheet: "شكل الجدول", cards: "بطاقة لكل شركة", hideEmpty: "إخفاء الصفوف الفارغة", indirect: "العمالة غير المباشرة", direct: "العمالة المباشرة",
    role: "المهنة", day: "نهاري", night: "ليلي", total: "الإجمالي", noMain: "لم يُحدَّد مقاول رئيسي في المشروع؛ يحدده مدير المشروع من «بيانات المشروع».", noRoles: "لا مهن من هذه الفئة في قائمة المشروع.",
    noCompanies: "لا شركات في المشروع بعد؛ يضيفها مدير المشروع من «بيانات المشروع».", subList: "مقاولو الباطن - القوى العاملة", summary: "الملخص",
    indirectMain: (name: string) => `إجمالي العمالة غير المباشرة (${name})`, directMain: (name: string) => `إجمالي العمالة المباشرة (${name})`, indirectSubs: "إجمالي العمالة غير المباشرة لمقاولي الباطن", directSubs: "إجمالي العمالة المباشرة لمقاولي الباطن", overall: "الإجمالي الكلي للقوى العاملة",
    badCount: "العدد عدد صحيح من صفر فأكثر.", main: "المقاول الرئيسي",
  },
  en: {
    view: "View", sheet: "Sheet view", cards: "A card per company", hideEmpty: "Hide empty rows", indirect: "Indirect manpower", direct: "Direct manpower",
    role: "Role", day: "Day", night: "Night", total: "Total", noMain: "The project has no main contractor yet; the project manager sets it under Project details.", noRoles: "The project's list has no roles of this category.",
    noCompanies: "The project has no companies yet; the project manager adds them under Project details.", subList: "Subcontractors — manpower", summary: "Summary",
    indirectMain: (name: string) => `Total indirect manpower (${name})`, directMain: (name: string) => `Total direct manpower (${name})`, indirectSubs: "Total indirect subcontractor manpower", directSubs: "Total direct subcontractor manpower", overall: "Overall total manpower",
    badCount: "A count is a whole number from zero.", main: "Main contractor",
  },
  ur: {
    view: "دکھانے کا انداز", sheet: "جدول کی شکل", cards: "ہر کمپنی کا کارڈ", hideEmpty: "خالی قطاریں چھپائیں", indirect: "بالواسطہ افرادی قوت", direct: "براہِ راست افرادی قوت",
    role: "پیشہ", day: "دن", night: "رات", total: "کل", noMain: "منصوبے میں ابھی مرکزی ٹھیکیدار مقرر نہیں؛ پروجیکٹ مینیجر اسے «منصوبے کی تفصیلات» سے مقرر کرتا ہے۔", noRoles: "منصوبے کی فہرست میں اس زمرے کا کوئی پیشہ نہیں۔",
    noCompanies: "منصوبے میں ابھی کوئی کمپنی نہیں؛ پروجیکٹ مینیجر انہیں «منصوبے کی تفصیلات» سے شامل کرتا ہے۔", subList: "ذیلی ٹھیکیدار — افرادی قوت", summary: "خلاصہ",
    indirectMain: (name: string) => `کل بالواسطہ افرادی قوت (${name})`, directMain: (name: string) => `کل براہِ راست افرادی قوت (${name})`, indirectSubs: "ذیلی ٹھیکیداروں کی کل بالواسطہ افرادی قوت", directSubs: "ذیلی ٹھیکیداروں کی کل براہِ راست افرادی قوت", overall: "کل افرادی قوت",
    badCount: "تعداد صفر یا اس سے زیادہ پورا عدد ہو۔", main: "مرکزی ٹھیکیدار",
  },
};
export const useSheetText = () => pickLanguage(useLanguage().language, text);

export type LabourView = "sheet" | "cards";
export const LABOUR_VIEW_KEY = "dashio.dailyReport.labourView";
/** The choice remembered on this browser; without one, the sheet on a desk's width and the cards on a phone. A blocked storage falls back to the width. */
export function initialLabourView(): LabourView {
  try { const kept = window.localStorage.getItem(LABOUR_VIEW_KEY); if (kept === "sheet" || kept === "cards") return kept; } catch { /* storage blocked: the width decides */ }
  try { return window.matchMedia?.("(min-width: 1024px)").matches ? "sheet" : "cards"; } catch { return "cards"; }
}
const keepView = (view: LabourView) => { try { window.localStorage.setItem(LABOUR_VIEW_KEY, view); } catch { /* not kept: the choice holds for this page only */ } };

const filled = (value: string | undefined) => value !== undefined && value.trim() !== "" && value.trim() !== "0";

export function ManpowerSheet({ companies, roles, cells, onChange, locked, hideEmpty }: { companies: SheetCompany[]; roles: SheetRole[]; cells: LabourCells; onChange: (cells: LabourCells) => void; locked: boolean; hideEmpty: boolean }) {
  const t = useSheetText();
  const { main, subs } = sheetCompanies(companies, cells);
  const columns = [...(main ? [main] : []), ...subs];
  const totals = sheetTotals(companies, roles, cells);
  const set = (key: string, value: string) => onChange({ ...cells, [key]: value });
  if (columns.length === 0) return <p className="text-sm text-muted-foreground">{t.noCompanies}</p>;
  const header = (company: SheetCompany, index: number) => (company === main ? company.name : `${index + (main ? 0 : 1)}- ${company.name}`);
  const block = (category: ManpowerCategory) => {
    const all = sheetRoles(roles, category, cells);
    const rows = hideEmpty ? all.filter(role => columns.some(company => (["day", "night"] as const).some(shift => filled(cells[sheetCellKey(company.id, role.id, shift)])))) : all;
    return (
      <section className="space-y-1" data-sheet-block={category}>
        <h3 className="text-sm font-semibold">{category === "indirect" ? t.indirect : t.direct}</h3>
        {all.length === 0 ? <p className="text-sm text-muted-foreground">{t.noRoles}</p> : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="min-w-max border-collapse text-sm">
              <thead className="bg-muted">
                <tr>
                  <th rowSpan={2} scope="col" className="sticky start-0 z-10 min-w-[10rem] border bg-muted px-2 py-1 text-start">{t.role}</th>
                  {columns.map((company, index) => <th key={company.id} colSpan={2} scope="colgroup" className="border px-2 py-1 text-center" data-sheet-company={company.id} title={company === main ? t.main : undefined}>{header(company, index)}</th>)}
                </tr>
                <tr>{columns.flatMap(company => (["day", "night"] as const).map(shift => <th key={`${company.id}-${shift}`} scope="col" className="border px-2 py-1 text-center text-xs font-medium">{t[shift]}</th>))}</tr>
              </thead>
              <tbody>
                {rows.map(role => (
                  <tr key={role.id} data-sheet-role={role.id}>
                    <th scope="row" className="sticky start-0 z-10 border bg-card px-2 py-1 text-start font-normal">{role.name}</th>
                    {columns.flatMap(company => (["day", "night"] as const).map(shift => {
                      const key = sheetCellKey(company.id, role.id, shift);
                      const value = cells[key] ?? "";
                      const bad = labourProblems({ [key]: value }).length > 0;
                      return (
                        <td key={key} className="border p-0 text-center">
                          {locked ? <span className="block min-w-[3.5rem] px-2 py-2" data-sheet-cell={key}>{filled(value) ? value : ""}</span>
                            : <input className={`h-11 w-16 bg-transparent px-1 text-center ${bad ? "outline outline-2 outline-danger" : ""}`} aria-label={`${company.name} · ${role.name} · ${t[shift]}`} aria-invalid={bad || undefined}
                              type="number" inputMode="numeric" min="0" step="1" value={value} onChange={event => set(key, event.target.value)} data-sheet-cell={key} />}
                        </td>
                      );
                    }))}
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-muted font-semibold">
                <tr data-sheet-total={category}>
                  <th scope="row" className="sticky start-0 z-10 border bg-muted px-2 py-1 text-start">{t.total}</th>
                  {columns.flatMap(company => (["day", "night"] as const).map(shift => <td key={`${company.id}-${shift}`} className="border px-2 py-1 text-center" data-sheet-column-total={`${company.id}|${shift}`}>{totals.columns[category][`${company.id}|${shift}`] ?? 0}</td>))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    );
  };
  const mainName = main?.name ?? "—";
  const summary: Array<[string, number, string]> = [
    [t.indirectMain(mainName), totals.summary.indirectMain, "indirectMain"], [t.directMain(mainName), totals.summary.directMain, "directMain"],
    [t.indirectSubs, totals.summary.indirectSubs, "indirectSubs"], [t.directSubs, totals.summary.directSubs, "directSubs"],
  ];
  return (
    <div className="space-y-4" data-manpower-sheet>
      {!main && <p role="note" className="text-sm text-muted-foreground">{t.noMain}</p>}
      {block("indirect")}
      {block("direct")}
      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-lg border p-2" data-sheet-subs>
          <h3 className="mb-1 text-sm font-semibold">{t.subList}</h3>
          <ul className="space-y-1 text-sm">{totals.perSub.map((row, index) => <li key={row.companyId} className="flex justify-between gap-2" data-sheet-sub={row.companyId}><span>{`${index + 1}- ${row.name}`}</span><span className="font-semibold">{row.total}</span></li>)}</ul>
        </section>
        <section className="rounded-lg border p-2" data-sheet-summary>
          <h3 className="mb-1 text-sm font-semibold">{t.summary}</h3>
          <ul className="space-y-1 text-sm">
            {summary.map(([label, value, key]) => <li key={key} className="flex justify-between gap-2" data-summary={key}><span>{label}</span><span className="font-semibold">{value}</span></li>)}
            <li className="flex justify-between gap-2 border-t pt-1 font-semibold" data-summary="overall"><span>{t.overall}</span><span>{totals.summary.overall}</span></li>
          </ul>
        </section>
      </div>
    </div>
  );
}

/** The labour section: the sheet or the per-company cards (remembered per browser), and «hide empty rows» for the sheet. */
export function LabourSection({ companies, roles, cells, onChange, locked }: { companies: SheetCompany[]; roles: SheetRole[]; cells: LabourCells; onChange: (cells: LabourCells) => void; locked: boolean }) {
  const t = useSheetText();
  const [view, setView] = useState<LabourView>(initialLabourView);
  const [hideEmpty, setHideEmpty] = useState(false);
  const choose = (value: string) => { const next = value === "sheet" ? "sheet" : "cards"; setView(next); keepView(next); };
  return (
    <div className="space-y-3" data-labour-section={view}>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label={t.view} value={view} onValueChange={choose} options={[{ value: "sheet", label: t.sheet }, { value: "cards", label: t.cards }]} />
        {view === "sheet" && <label className="inline-flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={hideEmpty} onChange={event => setHideEmpty(event.target.checked)} />{t.hideEmpty}</label>}
      </div>
      {view === "sheet" ? (
        <>
          <ManpowerSheet companies={companies} roles={roles} cells={cells} onChange={onChange} locked={locked} hideEmpty={hideEmpty} />
          {labourProblems(cells).length > 0 && <p role="alert" className="text-sm text-danger-soft-foreground">{t.badCount}</p>}
        </>
      ) : <LabourMatrix companies={companies} roles={roles} cells={cells} onChange={onChange} locked={locked} />}
    </div>
  );
}
