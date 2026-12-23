// A work-item filter that holds several items and finds them by typing: a part of the name (Arabic or English), the code, or the section. The chosen items
// live outside the search text — typing, or clearing the text, never changes them. Shared by the master plan and the reports that filter by item.
import React, { useMemo, useRef, useState } from "react";
import { useDismiss } from "@/hooks/useDismiss";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { searchItems, toggleCode, type PickerItem } from "@/lib/itemSearch";
import { visibleActivityCode } from "@shared/activityCodes";

const text = {
  ar: { label: "بنود الأعمال", search: "ابحث باسم البند أو رمزه", none: "لا بند يطابق البحث", chosen: (n: number) => `${n} بند مختار`, all: "كل البنود", clear: "إلغاء اختيار البنود", clearSearch: "مسح البحث", shown: (shown: number, total: number) => `${shown} من ${total}`, section: "القسم" },
  en: { label: "Work items", search: "Search by item name or code", none: "No item matches the search", chosen: (n: number) => `${n} item${n === 1 ? "" : "s"} chosen`, all: "All items", clear: "Clear chosen items", clearSearch: "Clear search", shown: (shown: number, total: number) => `${shown} of ${total}`, section: "Section" },
  ur: { label: "کام کے آئٹمز", search: "آئٹم کے نام یا کوڈ سے تلاش کریں", none: "تلاش سے کوئی آئٹم نہیں ملا", chosen: (n: number) => `${n} آئٹم منتخب`, all: "تمام آئٹمز", clear: "منتخب آئٹمز ہٹائیں", clearSearch: "تلاش صاف کریں", shown: (shown: number, total: number) => `${total} میں سے ${shown}`, section: "حصہ" },
};

export function ItemMultiSelect({ items, selected, onChange, label, disabled, single }: { items: readonly PickerItem[]; selected: readonly string[]; onChange: (next: string[]) => void; label?: string; disabled?: boolean; /** one item at a time (a report whose server filters by one item): choosing another replaces the choice */ single?: boolean }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useDismiss(root, open, () => setOpen(false));
  const found = useMemo(() => searchItems(items, query), [items, query]);
  return <div ref={root} className="relative grid min-w-0 gap-1.5 self-end text-xs font-medium" data-item-filter>
    <button type="button" aria-expanded={open} disabled={disabled} onClick={() => setOpen(value => !value)} data-item-filter-toggle
      className="flex min-h-11 w-full items-center justify-between gap-2 rounded-[var(--radius)] border border-input bg-card px-3 text-start text-sm hover:border-foreground/40 disabled:opacity-60 md:min-h-10">
      <span className="min-w-0 truncate"><span className="text-xs text-muted-foreground">{label ?? t.label}: </span>{selected.length ? t.chosen(selected.length) : t.all}</span>
      <span aria-hidden>{open ? "▴" : "▾"}</span>
    </button>
    {open && <div className="absolute inset-x-0 top-full z-30 mt-1 min-w-[18rem] rounded-lg border border-border bg-card p-2 shadow-lg" data-item-filter-panel>
      <div className="flex items-center gap-2">
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t.search} aria-label={t.search} data-item-search
          className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm" />
        {query && <button type="button" className="min-h-11 shrink-0 px-2 text-sm underline" onClick={() => setQuery("")} data-item-search-clear>{t.clearSearch}</button>}
      </div>
      <p className="mt-1 text-xs text-muted-foreground" aria-live="polite"><bdi>{t.shown(found.length, items.length)}</bdi></p>
      <ul className="mt-1 max-h-60 overflow-y-auto" role="listbox" aria-multiselectable="true" aria-label={label ?? t.label}>
        {found.map(item => {
          const on = selected.includes(item.code);
          return <li key={item.code} role="option" aria-selected={on}>
            <label className={`flex min-h-11 cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted ${on ? "bg-muted" : ""}`} data-item-option={item.code}>
              <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={on} onChange={() => onChange(single ? (on ? [] : [item.code]) : toggleCode(selected, item.code))} />
              <span className="min-w-0"><span className="block font-medium">{item.name}</span>
                {visibleActivityCode(item.code) || item.groupName ? <span className="block text-xs text-muted-foreground">{visibleActivityCode(item.code) ? <bdi>{visibleActivityCode(item.code)}</bdi> : null}{visibleActivityCode(item.code) && item.groupName ? " · " : null}{item.groupName ? <>{t.section}: {item.groupName}</> : null}</span> : null}</span>
            </label>
          </li>;
        })}
        {!found.length && <li className="px-2 py-3 text-sm text-muted-foreground" data-item-none>{t.none}</li>}
      </ul>
      {selected.length > 0 && <button type="button" className="mt-1 min-h-11 px-2 text-sm underline" onClick={() => onChange([])} data-item-clear>{t.clear}</button>}
    </div>}
  </div>;
}
