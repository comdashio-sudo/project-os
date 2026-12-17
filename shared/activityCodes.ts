// Q-108: the work-item filter of the reports is "any of the chosen items". One code (activityCode, the older callers) and a list (activityCodes) mean the
// same thing; the two are merged here so the table, its count, its figure and the Excel export all select exactly the same rows.
export function chosenActivityCodes(input: { activityCode?: string | null; activityCodes?: readonly string[] | null }): string[] {
  return Array.from(new Set([...(input.activityCodes ?? []), ...(input.activityCode ? [input.activityCode] : [])].map(code => code.trim()).filter(Boolean)));
}
