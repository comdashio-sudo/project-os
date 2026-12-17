import { chosenActivityCodes } from "./activityCodes";
// Productivity of labour and equipment per activity, computed from the daily reports (owner's order 10-12 09:34). Nothing here is stored.
//
// The link is the ACTIVITY of one REPORT: a report's work lines give the quantity executed of an activity that day, and its labour and equipment lines
// linked to the same activity give the hours spent on it (count × hours). A quantity is divided only by hours of the same report and activity («matched»),
// so a day with a quantity and no hours — or hours and no quantity — never bends the figure; it is counted and shown as «بيانات غير مكتملة».
// The total of an activity is Σ matched quantities ÷ Σ matched hours (never the average of the daily ratios), and only inside one activity code, whose
// quantities share one unit. Activities are not added together.
export const MEASURE_UNITS = ["m2", "m3", "lm", "piece", "ton", "kg"] as const;
export type MeasureUnit = (typeof MEASURE_UNITS)[number];

/** One activity of one daily report: what was executed and the hours linked to it. */
export type ProductivityPair = { reportId: string; date: string; activityCode: string; quantity: number | null; labourHours: number | null; equipmentHours: number | null; blocks: string[] };
export type ProductivitySetting = { activityCode: string; measureUnit: MeasureUnit; labourTarget: number | null; equipmentTarget: number | null };
export type MissingReason = "NO_REPORTS" | "NO_QUANTITY" | "NO_HOURS";
export type ResourceFigure = {
  /** the quantity and hours of the matched reports only */
  quantity: number; hours: number;
  /** quantity ÷ hours, null when no report has both */
  actual: number | null; target: number | null;
  /** actual − target, and that as a share of the target; null without both */
  variance: number | null; variancePercent: number | null;
  /** reports of this activity that had a quantity but no hours of this resource, and hours but no quantity */
  reportsWithoutHours: number; reportsWithoutQuantity: number;
  missing: MissingReason | null;
};
export type ProductivityDay = { date: string; labour: ResourceFigure; equipment: ResourceFigure };
export type ProductivityRow = { activityCode: string; measureUnit: MeasureUnit | null; labour: ResourceFigure; equipment: ResourceFigure; days: ProductivityDay[]; reportsOutsideBlock: number };

const positive = (value: number | null): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;
const round = (value: number, places = 4) => Math.round(value * 10 ** places) / 10 ** places;

function figure(pairs: ProductivityPair[], hoursOf: (pair: ProductivityPair) => number | null, target: number | null): ResourceFigure {
  let quantity = 0, hours = 0, reportsWithoutHours = 0, reportsWithoutQuantity = 0, matched = 0;
  for (const pair of pairs) {
    const pairHours = hoursOf(pair);
    if (positive(pair.quantity) && positive(pairHours)) { quantity += pair.quantity; hours += pairHours; matched += 1; }
    else if (positive(pair.quantity)) reportsWithoutHours += 1;
    else if (positive(pairHours)) reportsWithoutQuantity += 1;
  }
  const actual = matched ? round(quantity / hours) : null;
  const variance = actual !== null && target !== null ? round(actual - target) : null;
  const missing: MissingReason | null = matched ? null : reportsWithoutHours ? "NO_HOURS" : reportsWithoutQuantity ? "NO_QUANTITY" : "NO_REPORTS";
  return { quantity: round(quantity, 3), hours: round(hours, 2), actual, target, variance, variancePercent: variance !== null && target ? round((variance / target) * 100, 2) : null, reportsWithoutHours, reportsWithoutQuantity, missing };
}

/**
 * The report's rows: one per activity code, with its days. `blockCode` keeps only the reports whose work on that activity is all in that block — hours are
 * recorded per activity, not per block, so a report that worked the activity in several blocks cannot be split and is counted in `reportsOutsideBlock`.
 */
export function productivityRows(pairs: ProductivityPair[], settings: ProductivitySetting[], filter: { blockCode?: string; activityCode?: string; activityCodes?: readonly string[] } = {}): ProductivityRow[] {
  const wanted = chosenActivityCodes(filter);
  const settingOf = new Map(settings.map(setting => [setting.activityCode, setting]));
  const byCode = new Map<string, { kept: ProductivityPair[]; outside: number }>();
  for (const pair of pairs) {
    if (wanted.length && !wanted.includes(pair.activityCode)) continue;
    const entry = byCode.get(pair.activityCode) ?? { kept: [], outside: 0 };
    byCode.set(pair.activityCode, entry);
    if (filter.blockCode) {
      const inBlock = pair.blocks.includes(filter.blockCode);
      if (inBlock && pair.blocks.length === 1) entry.kept.push(pair);
      else if (inBlock) entry.outside += 1; // the activity was worked in several blocks that day: its hours cannot be split between them
      // a report with no work in this block (or hours only, with no villa at all) says nothing about this block
    } else entry.kept.push(pair);
  }
  return Array.from(byCode.entries()).filter(([, entry]) => entry.kept.length > 0 || entry.outside > 0).sort(([a], [b]) => a.localeCompare(b)).map(([activityCode, entry]) => {
    const setting = settingOf.get(activityCode);
    const dates = Array.from(new Set(entry.kept.map(pair => pair.date))).sort();
    return {
      activityCode, measureUnit: setting?.measureUnit ?? null,
      labour: figure(entry.kept, pair => pair.labourHours, setting?.labourTarget ?? null),
      equipment: figure(entry.kept, pair => pair.equipmentHours, setting?.equipmentTarget ?? null),
      days: dates.map(date => { const ofDay = entry.kept.filter(pair => pair.date === date); return { date, labour: figure(ofDay, pair => pair.labourHours, setting?.labourTarget ?? null), equipment: figure(ofDay, pair => pair.equipmentHours, setting?.equipmentTarget ?? null) }; }),
      reportsOutsideBlock: entry.outside,
    };
  });
}
