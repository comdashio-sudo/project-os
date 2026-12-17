// Q-102 (batch 4): the executive's «needs a decision» list and the delay in days per project — computed here, read by server/executiveExceptions.ts.
//
// The delay is the schedule comparison the PMO board already computes (domain/pmoSchedule.ts): forecast finish − baseline finish, in days, with which
// source the forecast came from and how old the schedule is. Never a number without its source:
//   · no baseline, or no schedule at all          → «unavailable» with that reason, never 0;
//   · the project's own forecast and the current schedule disagree → «conflict»: both differences are returned and neither is chosen;
//   · a schedule older than STALE_SCHEDULE_DAYS    → the delay is shown, marked stale with its age.
// The list ranks what waits on management: critical first, then the largest impact in days, then the nearest (or most overdue) date, then the code.
// Money is only ever an impact already recorded on the item, and only for whoever may see that project's money; nothing is summed.
import type { PmoScheduleRow } from "./pmoSchedule";
import type { TodayException } from "./pmoTodayExceptions";

export type DelayReason = "no_schedule" | "no_baseline" | "no_forecast";
export type ExecutiveDelay = {
  projectId: string; code: string; name: string;
  state: "late" | "on_time" | "finished" | "conflict" | "unavailable";
  days: number | null; reason: DelayReason | null;
  baselineAt: Date | null; forecastAt: Date | null; forecastSource: "project_forecast" | "current_schedule" | null; actualAt: Date | null;
  /** conflict only: project forecast − baseline and current schedule − baseline, both shown */
  conflict: { projectForecastDays: number | null; scheduleDays: number | null } | null;
  dataDate: Date | null; dataAgeDays: number | null; stale: boolean;
};

export type ExecutiveItemKind = "delay" | "forecast_conflict" | "decision" | TodayException["category"];
export type ExecutiveItem = {
  id: string; kind: ExecutiveItemKind; severity: "critical" | "warning";
  projectId: string; projectCode: string; projectName: string;
  label: string; detail: string;
  /** days of schedule impact the item itself records (the delay, a decision's or a change's impact); null when it records none */
  impactDays: number | null;
  /** a money impact the item records, only when the reader may see this project's money; null otherwise (the screen says «hidden» or nothing) */
  impactCost: number | null;
  dueAt: Date | null; since: Date | null;
};

export function executiveDelayOf(row: PmoScheduleRow): ExecutiveDelay {
  const base = {
    projectId: row.projectId, code: row.code, name: row.name,
    baselineAt: row.finish.baseline, forecastAt: row.finish.forecast, forecastSource: row.finish.forecastSource, actualAt: row.finish.actual,
    dataDate: row.dataDate, dataAgeDays: row.dataAgeDays, stale: row.stale, conflict: null,
  };
  if (!row.activities) return { ...base, state: "unavailable", days: null, reason: "no_schedule" };
  if (!row.hasBaseline || !row.finish.baseline) return { ...base, state: "unavailable", days: null, reason: "no_baseline" };
  if (row.finish.forecastConflictDays !== null) {
    const projectForecastDays = row.finish.forecastVsBaselineDays; // the forecast is the project's own while they disagree
    return { ...base, state: "conflict", days: null, reason: null, conflict: { projectForecastDays, scheduleDays: row.finish.currentVsBaselineDays } };
  }
  const days = row.finish.forecastVsBaselineDays;
  if (days === null) return { ...base, state: "unavailable", days: null, reason: "no_forecast" };
  return { ...base, state: row.finish.actual ? "finished" : days > 0 ? "late" : "on_time", days, reason: null };
}

type Decision = { id: string; projectId: string | null; problem: string; status: string; scheduleImpactDays: number | null; costImpact: number | null; createdAt: Date };
type Change = { id: string; impactScheduleDays: number; impactCost: number };
const OPEN_DECISION = ["draft", "submitted"];

const severityRank = { critical: 0, warning: 1 } as const;
const time = (date: Date | null) => (date ? date.getTime() : Number.POSITIVE_INFINITY);

export function rankExecutiveItems(items: ExecutiveItem[]): ExecutiveItem[] {
  return items.slice().sort((a, b) =>
    severityRank[a.severity] - severityRank[b.severity]
    || (b.impactDays ?? Number.NEGATIVE_INFINITY) - (a.impactDays ?? Number.NEGATIVE_INFINITY)
    || time(a.dueAt ?? a.since) - time(b.dueAt ?? b.since)
    || a.projectCode.localeCompare(b.projectCode, undefined, { numeric: true })
    || a.id.localeCompare(b.id));
}

export function buildExecutiveItems(input: {
  projects: Array<{ id: string; code: string; name: string }>;
  delays: ExecutiveDelay[] | null;
  decisions: Decision[] | null;
  controls: TodayException[] | null;
  changes: Change[];
  moneyVisible: (projectId: string) => boolean;
}): ExecutiveItem[] {
  const projects = new Map(input.projects.map(project => [project.id, project]));
  const items: ExecutiveItem[] = [];
  for (const delay of input.delays ?? []) {
    if (delay.state === "late" && delay.days !== null) {
      items.push({ id: `delay:${delay.projectId}`, kind: "delay", severity: delay.days >= 14 ? "critical" : "warning", projectId: delay.projectId, projectCode: delay.code, projectName: delay.name,
        label: "forecast_finish_delayed", detail: String(delay.days), impactDays: delay.days, impactCost: null, dueAt: delay.forecastAt, since: null });
    } else if (delay.state === "conflict") {
      items.push({ id: `conflict:${delay.projectId}`, kind: "forecast_conflict", severity: "warning", projectId: delay.projectId, projectCode: delay.code, projectName: delay.name,
        label: "forecast_conflict", detail: `${delay.conflict?.projectForecastDays ?? "?"}/${delay.conflict?.scheduleDays ?? "?"}`, impactDays: null, impactCost: null, dueAt: null, since: null });
    }
  }
  for (const decision of input.decisions ?? []) {
    if (!decision.projectId || !OPEN_DECISION.includes(decision.status)) continue;
    const project = projects.get(decision.projectId); if (!project) continue;
    const days = decision.scheduleImpactDays !== null && decision.scheduleImpactDays > 0 ? decision.scheduleImpactDays : null;
    items.push({ id: `decision:${decision.id}`, kind: "decision", severity: (days ?? 0) >= 14 ? "critical" : "warning", projectId: project.id, projectCode: project.code, projectName: project.name,
      label: "open_decision", detail: decision.problem, impactDays: days,
      impactCost: decision.costImpact !== null && input.moneyVisible(project.id) ? decision.costImpact : null, dueAt: null, since: decision.createdAt });
  }
  const changes = new Map(input.changes.map(change => [change.id, change]));
  for (const exception of input.controls ?? []) {
    const change = exception.category === "change" ? changes.get(exception.id.slice("change:".length)) : undefined;
    items.push({ id: exception.id, kind: exception.category, severity: exception.severity, projectId: exception.projectId, projectCode: exception.projectCode, projectName: exception.projectName,
      label: exception.label, detail: exception.detail,
      impactDays: change && change.impactScheduleDays > 0 ? change.impactScheduleDays : null,
      impactCost: change && change.impactCost > 0 && input.moneyVisible(exception.projectId) ? change.impactCost : null,
      dueAt: exception.dueAt ?? null, since: null });
  }
  return rankExecutiveItems(items);
}
