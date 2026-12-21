// Owner's note 2026-12-20 on «تحديث الإنجاز»: the section filter shows each section once, by its name in the reader's language, with no code beside it; the
// item list shows each item by its name in the weights table, with the item's own code (its WIR reference or the file's item code) small when it has one,
// never the platform's generated key («ACT-…»). Two items of one list with the same name are told apart by their section, then their models.
import type { ComboOption } from "@/components/SearchCombobox";
import { nameInLanguage } from "@shared/bilingualName";
import { visibleActivityCode } from "@shared/activityCodes";

export type PmcCatalogItem = { code: string; wirCode?: string | null; name: string; nameEn?: string | null; sectionCode: string; section: string; sectionEn?: string | null; models?: string[] };

/** The section's name once, in the reader's language (Arabic for ar and ur, English for en), split from a bilingual stored name when needed. */
export const sectionName = (item: Pick<PmcCatalogItem, "section" | "sectionEn">, language: string) => nameInLanguage(item.section, item.sectionEn, language === "en" ? "en" : "ar");

/** One option per section, by its name only (the section's stored code is often its own bilingual name: it is the value, never shown). */
export function sectionOptions(catalog: readonly PmcCatalogItem[], language: string): Array<ComboOption & { value: string }> {
  const seen = new Map<string, ComboOption>();
  for (const item of catalog) {
    if (seen.has(item.sectionCode)) continue;
    seen.set(item.sectionCode, { value: item.sectionCode, label: sectionName(item, language) || item.sectionCode, keywords: [item.section, item.sectionEn].filter(Boolean).join(" ") });
  }
  return Array.from(seen.values());
}

/**
 * The item options: the label is the item's name (from `label`, the name switch), the code slot its own code when it has one. A label that two items of the
 * list share gets the section's name, and when that is shared too, the models the item applies to.
 */
export function itemOptions<T extends PmcCatalogItem>(items: readonly T[], label: (item: T) => string, language: string, extra: (item: T) => Partial<ComboOption> = () => ({})): ComboOption[] {
  const base = items.map(item => ({ item, label: label(item) }));
  const count = (key: (entry: (typeof base)[number]) => string) => { const counts = new Map<string, number>(); for (const entry of base) counts.set(key(entry), (counts.get(key(entry)) ?? 0) + 1); return counts; };
  const byLabel = count(entry => entry.label);
  const withSection = (entry: (typeof base)[number]) => `${entry.label} · ${sectionName(entry.item, language)}`;
  const bySection = count(withSection);
  return base.map(entry => {
    let shown = entry.label;
    if ((byLabel.get(entry.label) ?? 0) > 1) {
      shown = withSection(entry);
      if ((bySection.get(shown) ?? 0) > 1 && entry.item.models?.length) shown = `${shown} · ${entry.item.models.join(", ")}`;
    }
    const code = visibleActivityCode(entry.item.code, entry.item.wirCode);
    return { value: entry.item.code, label: shown, ...(code ? { code } : {}), ...extra(entry.item) };
  });
}
