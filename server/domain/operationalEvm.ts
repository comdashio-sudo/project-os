import { calculateEvm, type EacMethod, type EvmResult } from "./evm";
import { plannedShareAt } from "./plannedValue";
import { parseP6Calendar, type WorkingCalendar } from "./workingCalendar";

// PV: the platform's one planned-value rule (server/domain/plannedValue.ts) — each activity over the working time of its P6 calendar (`calendarId` →
// `calendars`, i.e. schedule_calendars.definition), or over calendar time when it has none.
type ActivityInput = { plannedValue: string | number; plannedStartAt: Date | null; plannedFinishAt: Date | null; calendarId?: string | null };
type BudgetInput = { currentAmount: string | number };
type CostInput = { amount: string | number; status: string; entryType: string; incurredAt: Date };
type ProgressInput = { wbsItemId: string | null; progressPercent: string | number; status: string; measuredAt: Date };
type WbsInput = { id: string; plannedValue: string | number };

export type OperationalEvmInput = {
  periodAt: Date;
  /** The instant PV is read at, on the schedule's clock (plannedValue.scheduleClockOf of a real «now»). Absent: periodAt, as given (a period date). */
  plannedAt?: Date;
  activities: ActivityInput[];
  budgets: BudgetInput[];
  costs: CostInput[];
  progress: ProgressInput[];
  wbs: WbsInput[];
  eacMethod: Exclude<EacMethod, "manual">;
  /** The project's schedule calendars (id → P6 definition). Absent or unknown: the activity is spread over calendar time. */
  calendars?: Array<{ id: string; definition: string | null }>;
};

export type OperationalEvmSources = {
  scheduledActivities: number;
  scheduledActivityValue: number;
  budgetLines: number;
  postedActualCostEntries: number;
  latestSubmittedProgressEntries: number;
  wbsItemsWithProgress: number;
};

function numeric(value: string | number): number {
  const result = Number(value);
  if (!Number.isFinite(result)) throw new RangeError("Operational EVM source contains a non-finite amount.");
  return result;
}

function plannedValueAt(activity: ActivityInput, periodAt: Date, calendars: Map<string, WorkingCalendar | null>): number {
  if (!activity.plannedStartAt || !activity.plannedFinishAt) return 0;
  const calendar = activity.calendarId ? calendars.get(activity.calendarId) ?? null : null;
  return numeric(activity.plannedValue) * plannedShareAt({ start: activity.plannedStartAt.getTime(), finish: activity.plannedFinishAt.getTime(), calendar }, periodAt.getTime());
}

export function calculateOperationalEvm(input: OperationalEvmInput): EvmResult & { sources: OperationalEvmSources } {
  const scheduledActivities = input.activities.filter(activity => activity.plannedStartAt && activity.plannedFinishAt);
  const budgets = input.budgets.map(item => numeric(item.currentAmount));
  const postedCosts = input.costs.filter(item => item.status === "posted" && item.entryType === "actual" && item.incurredAt <= input.periodAt);
  const latestProgressByWbs = new Map<string, ProgressInput>();

  input.progress
    .filter(item => item.wbsItemId && item.status === "submitted" && item.measuredAt <= input.periodAt)
    .forEach(item => {
      const current = latestProgressByWbs.get(item.wbsItemId!);
      if (!current || item.measuredAt > current.measuredAt) latestProgressByWbs.set(item.wbsItemId!, item);
    });

  const wbsById = new Map(input.wbs.map(item => [item.id, numeric(item.plannedValue)]));
  const calendars = new Map((input.calendars ?? []).map(item => [item.id, parseP6Calendar(item.definition)]));
  const pv = scheduledActivities.reduce((total, activity) => total + plannedValueAt(activity, input.plannedAt ?? input.periodAt, calendars), 0);
  const ev = Array.from(latestProgressByWbs.entries()).reduce((total, [wbsItemId, progress]) => total + (wbsById.get(wbsItemId) ?? 0) * (numeric(progress.progressPercent) / 100), 0);
  const ac = postedCosts.reduce((total, entry) => total + numeric(entry.amount), 0);
  const bac = budgets.reduce((total, amount) => total + amount, 0);
  const sources: OperationalEvmSources = {
    scheduledActivities: scheduledActivities.length,
    scheduledActivityValue: scheduledActivities.reduce((total, activity) => total + numeric(activity.plannedValue), 0),
    budgetLines: input.budgets.length,
    postedActualCostEntries: postedCosts.length,
    latestSubmittedProgressEntries: latestProgressByWbs.size,
    wbsItemsWithProgress: Array.from(latestProgressByWbs.keys()).filter(id => wbsById.has(id)).length,
  };

  return { ...calculateEvm({ pv, ev, ac, bac, eacMethod: input.eacMethod }), sources };
}
