// Q-93 batch 2 (owner's order 09-12 16:46, programmer C): the BOQ inside the villa's card on the master plan — planned, executed, approved and invoiced
// for this villa, its block and the whole project, side by side, from masterPlans.boqByVilla (server/boqVillaRollup.ts, batch 1). The server sums in
// halalas so villas = block = project exactly, and sends riyals; this view only formats them. Amounts reach only people who may see BOQ money: for anyone
// else the server returns null and this panel is not drawn. A project with no activity priced from the BOQ shows
// nothing at all (no empty table), and a villa or line the server could not price is counted under the table, never guessed.
import React from "react";
import { trpc } from "@/lib/trpc";
import { pickLanguage, type Language } from "@/lib/language";
import { formatAmount } from "@/components/ds/format";
import { riyalLabel } from "@/lib/profitabilityView";

type Money = { planned: number | null; executed: number | null; approved: number | null; invoiced: number | null };
const KEYS = ["planned", "executed", "approved", "invoiced"] as const;

const TEXT = {
  ar: {
    title: "جدول الكميات (BOQ)", villa: "الفيلا", block: "البلوك", project: "المشروع", loading: "جارٍ تحميل مبالغ جدول الكميات…", failed: "تعذّر تحميل مبالغ جدول الكميات.",
    rows: { planned: "المخطط", executed: "المنفذ", approved: "المعتمد", invoiced: "المفوتر" },
    note: "المخطط: كمية كل نشاط في الفيلا × سعر بنده. المنفذ: الأنشطة المكتملة. المعتمد: تأكيدات الأعمال المعتمدة. المفوتر: ما دخل منها مستخلصًا معتمدًا أو مدفوعًا.",
    gaps: (links: number, lines: number) => [links ? `${links} نشاط بلا ربط ببند` : "", lines ? `${lines} سطر معتمد بلا سعر` : ""].filter(Boolean).join(" · ") + " — لا يدخل في المبالغ.",
  },
  en: {
    title: "Bill of quantities (BOQ)", villa: "Villa", block: "Block", project: "Project", loading: "Loading the BOQ amounts…", failed: "The BOQ amounts could not be loaded.",
    rows: { planned: "Planned", executed: "Executed", approved: "Approved", invoiced: "Invoiced" },
    note: "Planned: each activity's quantity in the villa × its item's rate. Executed: completed activities. Approved: approved work confirmations. Invoiced: those in an approved or paid certificate.",
    gaps: (links: number, lines: number) => [links ? `${links} activities without an item link` : "", lines ? `${lines} approved lines without a rate` : ""].filter(Boolean).join(" · ") + " — not in the amounts.",
  },
  ur: {
    title: "مقداروں کا جدول (BOQ)", villa: "ولا", block: "بلاک", project: "منصوبہ", loading: "BOQ کی رقوم لوڈ ہو رہی ہیں…", failed: "BOQ کی رقوم لوڈ نہیں ہو سکیں۔",
    rows: { planned: "منصوبہ بند", executed: "مکمل شدہ", approved: "منظور شدہ", invoiced: "بل شدہ" },
    note: "منصوبہ بند: ولا میں ہر سرگرمی کی مقدار × اس کے آئٹم کی شرح۔ مکمل شدہ: مکمل سرگرمیاں۔ منظور شدہ: منظور شدہ کام کی تصدیقیں۔ بل شدہ: جو منظور یا ادا شدہ بل میں شامل ہوں۔",
    gaps: (links: number, lines: number) => [links ? `${links} سرگرمیاں آئٹم سے منسلک نہیں` : "", lines ? `${lines} منظور شدہ سطریں بغیر شرح` : ""].filter(Boolean).join(" · ") + " — رقوم میں شامل نہیں۔",
  },
};

/** The BOQ for one villa (by its number on the plan), beside its block and the project. */
export function VillaBoq({ tenantId, projectId, unitNumber, language }: { tenantId: string; projectId: string; unitNumber: number | null; language: Language }) {
  const t = pickLanguage(language, TEXT);
  const rollup = trpc.masterPlans.boqByVilla.useQuery({ tenantId, projectId }, { enabled: unitNumber !== null, retry: false, staleTime: 60_000 });
  if (unitNumber === null) return null;
  if (rollup.isLoading) return <p className="text-sm text-muted-foreground" role="status" data-villa-boq="loading">{t.loading}</p>;
  if (rollup.error || !rollup.data) return <p className="text-sm text-muted-foreground" role="alert" data-villa-boq="failed">{t.failed}</p>;
  const data = rollup.data;
  // someone who may not see BOQ money gets nothing here (the server sent no amount); a project with nothing priced from the BOQ shows no table of zeros
  if (!data.moneyVisible) return null;
  const gapCount = data.gaps.activitiesWithoutLink + data.gaps.unpricedApprovedLines;
  if (!data.planned && !data.approved && !gapCount) return null;
  const block = data.blocks.find(row => row.villas.some(villa => villa.unitNumber === unitNumber));
  const villa = block?.villas.find(row => row.unitNumber === unitNumber);
  const cell = (money: Money | undefined, key: (typeof KEYS)[number]) => {
    const value = money?.[key];
    return value === null || value === undefined ? "—" : formatAmount(value, 2);
  };
  const columns: { id: string; label: string; money: Money | undefined }[] = [
    { id: "villa", label: t.villa, money: villa },
    { id: "block", label: block ? `${t.block} ${block.code}` : t.block, money: block },
    { id: "project", label: t.project, money: data },
  ];
  return <div className="rounded-lg border border-border" data-villa-boq="shown">
    {/* the figures alone in the cells (the riyal once, in the caption) keep three columns inside a 24 rem card; a wider figure scrolls inside the card */}
    <div className="overflow-x-auto">
    <table className="w-full text-sm">
      <caption className="px-3 pt-2 text-start text-xs font-semibold text-muted-foreground">{t.title} · <span data-villa-boq-currency>{riyalLabel(language)}</span></caption>
      <thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="px-3 py-1 text-start font-medium" scope="col"><span className="sr-only">{t.title}</span></th>
        {columns.map(column => <th key={column.id} className="px-2 py-1 text-end font-medium" scope="col"><bdi>{column.label}</bdi></th>)}</tr></thead>
      <tbody>{KEYS.map(key => <tr key={key} className="border-b border-border/60 last:border-0" data-villa-boq-row={key}>
        <th className="px-3 py-1.5 text-start font-medium" scope="row">{t.rows[key]}</th>
        {columns.map(column => <td key={column.id} dir="ltr" className={`whitespace-nowrap px-2 py-1.5 text-end tabular-nums ${column.id === "villa" ? "font-semibold" : "text-muted-foreground"}`} data-villa-boq-cell={`${column.id}-${key}`}>{cell(column.money, key)}</td>)}
      </tr>)}</tbody>
    </table>
    </div>
    <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">{t.note}</p>
    {gapCount > 0 && <p className="border-t border-border px-3 py-2 text-xs text-amber-700 dark:text-amber-400" data-villa-boq-gaps>{t.gaps(data.gaps.activitiesWithoutLink, data.gaps.unpricedApprovedLines)}</p>}
  </div>;
}
