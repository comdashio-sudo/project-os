// Searching a list of work items (activities) by a part of its name in Arabic or English, or by its code. Shared by the master plan's item filter and the reports
// that filter by item, so every screen finds an item the same way.
export type PickerItem = { code: string; name: string; groupName?: string | null };

const MARKS = /[ً-ٰٟـ]/g; // Arabic vowel marks and the tatweel
/** Lower-case, no vowel marks, the alef/yeh/teh-marbuta variants folded, one space: «أعمال الدهان» finds «اعمال الدهان». */
export function foldText(value: string): string {
  return value.normalize("NFKC").replace(MARKS, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").toLowerCase().replace(/\s+/g, " ").trim();
}

/** The items whose code, name or section holds every word typed (any order). An empty query returns them all. */
export function searchItems<T extends PickerItem>(items: readonly T[], query: string): T[] {
  const words = foldText(query).split(" ").filter(Boolean);
  if (!words.length) return items.slice();
  return items.filter(item => { const hay = foldText(`${item.code} ${item.name} ${item.groupName ?? ""}`); return words.every(word => hay.includes(word)); });
}

/** Toggle one code in a selection, keeping the order the person chose them in. */
export const toggleCode = (selected: readonly string[], code: string): string[] => selected.includes(code) ? selected.filter(entry => entry !== code) : [...selected, code];
