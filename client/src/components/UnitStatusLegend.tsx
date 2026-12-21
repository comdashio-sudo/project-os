// The legend of the units' marks for the chosen item (owner's request 2026-12-20), shared by the map and the blocks grid: each state with its swatch, its icon
// and its name, and how many of the units shown are already updated for the item.
import React from "react";
import { formatNumber } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { UNIT_MARKS, UNIT_MARK_ICON, UNIT_MARK_SWATCH, isUpdatedMark, unitMarkOf, unitMarkText } from "@/lib/unitStatusMarks";

export function UnitStatusLegend({ statuses }: { statuses: Array<string | null> }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, unitMarkText);
  const marks = statuses.map(unitMarkOf);
  const updated = marks.filter(isUpdatedMark).length;
  return (
    <div className="flex flex-col gap-1 text-xs" data-unit-legend>
      <p className="font-semibold text-foreground" data-unit-updated-count={updated}>{t.updated(formatNumber(updated), formatNumber(marks.length))}</p>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground" aria-label={t.legend}>
        {UNIT_MARKS.map(mark => (
          <li key={mark} className="inline-flex items-center gap-1" data-unit-legend-mark={mark}>
            <span aria-hidden="true" className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-sm text-[0.6rem] leading-none text-card ${UNIT_MARK_SWATCH[mark]}`}>{UNIT_MARK_ICON[mark]}</span>
            {t.marks[mark]}
          </li>
        ))}
      </ul>
    </div>
  );
}
