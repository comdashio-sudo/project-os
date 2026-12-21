// Q-108: the work-item filter of the reports is "any of the chosen items". One code (activityCode, the older callers) and a list (activityCodes) mean the
// same thing; the two are merged here so the table, its count, its figure and the Excel export all select exactly the same rows.
export function chosenActivityCodes(input: { activityCode?: string | null; activityCodes?: readonly string[] | null }): string[] {
  return Array.from(new Set([...(input.activityCodes ?? []), ...(input.activityCode ? [input.activityCode] : [])].map(code => code.trim()).filter(Boolean)));
}

/**
 * Owner's note 2026-12-20 («ACT-001C19D0 هذا ايش؟»): an activity of the weights table that came without its own code is keyed by a stable code the
 * platform makes from its name (`weightActivityCode`, «ACT-» and eight hex digits). That key stays inside — the progress, the links and the imports find the
 * activity by it — but it is never shown: people know the item by its name in the weights table. A code the weights file itself carried (an item code
 * column, or the item's WIR reference) is the owner's own and may be shown, small, beside the name.
 */
export const GENERATED_ACTIVITY_CODE = /^ACT-[0-9A-F]{8}$/;
export const isGeneratedActivityCode = (code: string | null | undefined): boolean => GENERATED_ACTIVITY_CODE.test((code ?? "").trim());
/** The code to show beside an item's name: its WIR reference when it has one, else its own code — never the generated key (null then). */
export function visibleActivityCode(code: string | null | undefined, wirCode?: string | null): string | null {
  const wir = wirCode?.trim();
  if (wir && !isGeneratedActivityCode(wir)) return wir;
  const own = code?.trim();
  return own && !isGeneratedActivityCode(own) ? own : null;
}
/** «code — name» when the item has a code of its own, the name alone otherwise; an item with no name falls back to its own code, never to the generated key. */
export function activityItemLabel(code: string | null | undefined, name: string | null | undefined, separator = " — ", wirCode?: string | null): string {
  const shown = visibleActivityCode(code, wirCode);
  const title = name?.trim();
  if (title) return shown ? `${shown}${separator}${title}` : title;
  return shown ?? "—";
}
