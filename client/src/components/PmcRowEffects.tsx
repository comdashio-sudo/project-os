import React, { useState } from "react";
import { pickLanguage } from "@/lib/language";
import { formatNumber } from "@/components/ds/format";

/**
 * Q-96 (owner's order 07-12 22:54, item 2): before a PMC file is saved, what each of its rows will do — new, modified (from → to), unchanged, a duplicate of an
 * earlier row of the same file, a row naming something the project does not have, or a row with a bad value — with the sheet's name and the file's row number.
 * The rows come from the server's plan (the same plan the save then applies); this screen computes nothing.
 */
export type RowEffectKind = "new" | "modified" | "unchanged" | "duplicate" | "unmatched" | "invalid";
export type RowEffects = { sheet: string | null; counts: Record<RowEffectKind, number>; total: number; rows: Array<{ row: number; effect: RowEffectKind; key: string; detail?: string }>; truncated: boolean };

const ORDER: RowEffectKind[] = ["new", "modified", "duplicate", "unmatched", "invalid", "unchanged"];
const TEXT = {
  ar: { title: "ماذا سيفعل كل صف قبل الحفظ", sheet: "الورقة", row: "الصف", key: "المرجع (الوحدة · البند أو النموذج/النشاط)", effect: "الأثر", detail: "التفاصيل", all: "الكل", truncated: "تُعرض الصفوف التي تتغير فقط (القائمة طويلة).", none: "لا صف في هذا الاختيار.",
    names: { new: "جديد", modified: "معدّل", unchanged: "بلا تغيير", duplicate: "مكرر في الملف", unmatched: "غير مطابق للمشروع", invalid: "قيمة غير صالحة" }, again: "إعادة رفع الملف نفسه: لا جديد ولا تعديل." },
  en: { title: "What each row will do before saving", sheet: "Sheet", row: "Row", key: "Reference (unit · item, or model/activity)", effect: "Effect", detail: "Details", all: "All", truncated: "Only the rows that change are listed (the list is long).", none: "No row in this choice.",
    names: { new: "New", modified: "Modified", unchanged: "Unchanged", duplicate: "Duplicate in the file", unmatched: "Not in the project", invalid: "Invalid value" }, again: "The same file again: nothing new, nothing modified." },
  ur: { title: "محفوظ کرنے سے پہلے ہر قطار کیا کرے گی", sheet: "شیٹ", row: "قطار", key: "حوالہ (یونٹ · آئٹم، یا ماڈل/سرگرمی)", effect: "اثر", detail: "تفصیل", all: "سب", truncated: "صرف بدلنے والی قطاریں دکھائی گئی ہیں (فہرست لمبی ہے)۔", none: "اس انتخاب میں کوئی قطار نہیں۔",
    names: { new: "نیا", modified: "ترمیم شدہ", unchanged: "بغیر تبدیلی", duplicate: "فائل میں دہرایا گیا", unmatched: "پروجیکٹ میں نہیں", invalid: "غلط قدر" }, again: "وہی فائل دوبارہ: کچھ نیا نہیں، کوئی ترمیم نہیں۔" },
};
const TONE: Record<RowEffectKind, string> = {
  new: "bg-success-soft text-success-soft-foreground", modified: "bg-warning-soft text-warning-soft-foreground", unchanged: "bg-muted text-muted-foreground",
  duplicate: "bg-danger-soft text-danger-soft-foreground", unmatched: "bg-danger-soft text-danger-soft-foreground", invalid: "bg-danger-soft text-danger-soft-foreground",
};

export function PmcRowEffects({ effects, language }: { effects: RowEffects; language: "ar" | "en" | "ur" }) {
  const t = pickLanguage(language, TEXT);
  const first = ORDER.find(kind => kind !== "unchanged" && effects.counts[kind] > 0) ?? "all";
  const [pick, setPick] = useState<RowEffectKind | "all">(first);
  const shown = pick === "all" ? effects.rows : effects.rows.filter(item => item.effect === pick);
  const nothing = effects.counts.new + effects.counts.modified + effects.counts.duplicate + effects.counts.unmatched + effects.counts.invalid === 0;
  return (
    <section className="rounded-lg border border-border bg-card p-3 text-sm" aria-label={t.title} data-row-effects>
      <h3 className="font-semibold">{t.title}{effects.sheet ? <span className="ms-2 font-normal text-muted-foreground">{t.sheet}: <bdi>{effects.sheet}</bdi></span> : null}</h3>
      {nothing ? <p className="mt-1 text-muted-foreground" data-row-effects-same>{t.again}</p> : null}
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={t.effect}>
        <button type="button" className={`min-h-11 rounded-full border px-3 ${pick === "all" ? "border-primary bg-primary text-primary-foreground" : "border-border"}`} aria-pressed={pick === "all"} onClick={() => setPick("all")}>{t.all} <bdi dir="ltr">{formatNumber(effects.total)}</bdi></button>
        {ORDER.map(kind => <button key={kind} type="button" disabled={effects.counts[kind] === 0} className={`min-h-11 rounded-full border px-3 disabled:opacity-50 ${pick === kind ? "border-primary bg-primary text-primary-foreground" : `border-transparent ${TONE[kind]}`}`} aria-pressed={pick === kind} onClick={() => setPick(kind)} data-row-effect-chip={kind}>{t.names[kind]} <bdi dir="ltr">{formatNumber(effects.counts[kind])}</bdi></button>)}
      </div>
      {effects.truncated ? <p className="mt-2 text-xs text-muted-foreground">{t.truncated}</p> : null}
      {shown.length ? <div className="mt-2 max-h-96 overflow-auto">
        <table className="w-full text-start text-xs">
          <thead className="sticky top-0 bg-card"><tr className="text-muted-foreground"><th className="p-1.5 text-start">{t.row}</th><th className="p-1.5 text-start">{t.key}</th><th className="p-1.5 text-start">{t.effect}</th><th className="p-1.5 text-start">{t.detail}</th></tr></thead>
          <tbody>{shown.slice(0, 300).map(item => <tr key={item.row} className="border-t border-border" data-row-effect={item.effect} data-row-number={item.row}>
            <td className="p-1.5 tabular-nums"><bdi dir="ltr">{item.row}</bdi></td>
            <td className="p-1.5"><bdi dir="ltr">{item.key}</bdi></td>
            <td className="p-1.5"><span className={`rounded-full px-2 py-0.5 ${TONE[item.effect]}`}>{t.names[item.effect]}</span></td>
            <td className="p-1.5 text-muted-foreground"><bdi dir="ltr">{item.detail ?? ""}</bdi></td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="mt-2 text-muted-foreground">{t.none}</p>}
    </section>
  );
}
