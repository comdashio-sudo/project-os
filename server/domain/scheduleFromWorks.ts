// The owner's order 17-12 («the P6 schedule tied to the weights table, and updated close to or the same as the works, by the breakdown»): a P6 activity
// linked to weight items and a villa scope (Q-88's link, pmc_schedule_activity_links) takes its progress from the villas' cells — and the planning engineer
// can write that progress into the schedule itself. Two pure steps, the caller loads the rows:
//
// 1. computeLinkedProgress — an activity's progress over EVERY villa in its scope:
//      percent = Σ (villa weight × item weight × status factor) ÷ Σ (villa weight × item weight) × 100
//    over the villas of the scope × the linked items present in each villa's model (pmc_units.unit_weight, pmc_activity_definitions.weight_percent, the
//    project's status factors). This is the progress board's rule (a villa's progress weighted by its villa weight), so a link to every item of every villa
//    gives the board's actual when each model's items add up to 100. What cannot be computed is named: NOT_LINKED, NO_UNITS (the scope matches no villa),
//    NO_WEIGHT (none of its items weighs anything in its villas' models). The earliest and latest dated change of a started cell come with it; a cell
//    imported without an execution date (date_unknown) gives no date.
//
// 2. planWorksUpdate — what writing that percent into the schedule would change, activity by activity (the preview, and what the confirm writes):
//      percent complete = the computed percent, to two decimals (the schedule's column);
//      status           = 0 → not started (in progress if the schedule already has an actual start), 100 → completed, otherwise in progress;
//      actual start / finish — the owner's decision of 18-12: NEVER written by the platform on its own. An actual date the schedule already holds is kept as
//      it is (never moved, never cleared). When the schedule has none and the rule asks for one (a start once the percent is above 0, a finish at 100), the
//      preview carries the evidence — the suggested date (the earliest dated change of a started cell in scope for a start, the latest for a finish), the
//      villa and item that change was on, the cells counted and how many of them carry no date — and the reviewer decides per activity: accept the
//      suggestion, enter another date, or leave it empty (server/scheduleFromWorks.ts validates and writes only what was decided).
//    Skipped and said why: FINISHED_IN_SCHEDULE (the schedule records an actual finish and the works are below 100 — an update never reopens a finished
//    activity), UNCHANGED (nothing would change and no date is missing). An activity whose percent and status already match but which misses a date the
//    rule asks for is offered for its dates only (datesOnly).
import { unitsInScope, type ActivityLink } from "./scheduleActivityPlan";

export type WorksUnit = { id: string; unitNumber: number; modelCode: string; blockCode: string; zoneCode: string; unitWeight: number };
export type WorksDefinition = { id: string; code: string; name?: string | null; modelCode: string; weightPercent: number };
export type WorksCell = { status: string; changedAt: Date | null };
export type LinkedReason = "NOT_LINKED" | "NO_UNITS" | "NO_WEIGHT";
/** where a dated cell change was: the villa (number, block, zone) and the weight item */
export type CellPlace = { unitNumber: number; blockCode: string; zoneCode: string; itemCode: string; itemName?: string | null };
export type LinkedProgress = {
  activityId: string; percent: number | null; reason: LinkedReason | null;
  units: number; cells: number; startedCells: number; undatedCells: number; firstChange: Date | null; lastChange: Date | null;
  firstAt: CellPlace | null; lastAt: CellPlace | null;
};

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
// the board's rounding (server/domain/pmc.ts): four decimals; the schedule's percent complete holds two (numeric(5,2)), so the update writes two
const round4 = (value: number) => Math.round((value + Number.EPSILON) * 10000) / 10000;
const norm = (value: string) => value.normalize("NFKC").toUpperCase().replace(/[\s\-_.]+/g, "");

export function computeLinkedProgress(input: {
  activityIds: string[]; links: Array<Pick<ActivityLink, "activityId" | "itemCodes" | "scope" | "scopeValues">>; units: WorksUnit[]; definitions: WorksDefinition[];
  cellOf: ReadonlyMap<string, WorksCell>; factors: Readonly<Record<string, number>>;
}): LinkedProgress[] {
  const linkOf = new Map(input.links.map(link => [link.activityId, link]));
  const defOf = new Map<string, WorksDefinition>();
  for (const definition of input.definitions) defOf.set(`${norm(definition.code)}\u0000${definition.modelCode}`, definition);
  const factor = (status: string) => { const value = input.factors[status]; return Number.isFinite(value) ? value : 0; };
  return input.activityIds.map(activityId => {
    const base: LinkedProgress = { activityId, percent: null, reason: null, units: 0, cells: 0, startedCells: 0, undatedCells: 0, firstChange: null, lastChange: null, firstAt: null, lastAt: null };
    const link = linkOf.get(activityId);
    if (!link || !link.itemCodes.length) return { ...base, reason: "NOT_LINKED" };
    const scoped = unitsInScope(link, input.units) as WorksUnit[];
    if (!scoped.length) return { ...base, reason: "NO_UNITS" };
    const codes = Array.from(new Set(link.itemCodes.map(norm)));
    let weight = 0; let earned = 0; let cells = 0; let started = 0; let undated = 0; let first: number | null = null; let last: number | null = null;
    let firstAt: CellPlace | null = null; let lastAt: CellPlace | null = null;
    for (const unit of scoped) {
      const unitWeight = Number.isFinite(unit.unitWeight) && unit.unitWeight > 0 ? unit.unitWeight : 0;
      for (const code of codes) {
        const definition = defOf.get(`${code}\u0000${unit.modelCode}`);
        if (!definition || !(definition.weightPercent > 0)) continue;
        cells += 1;
        const cell = input.cellOf.get(`${unit.id}:${definition.id}`);
        const status = cell?.status ?? "NOT_STARTED";
        const w = unitWeight * definition.weightPercent;
        weight += w; earned += w * factor(status);
        if (status === "NOT_STARTED") continue;
        started += 1;
        if (!cell?.changedAt) { undated += 1; continue; }
        const at = cell.changedAt.getTime();
        const place = (): CellPlace => ({ unitNumber: unit.unitNumber, blockCode: unit.blockCode, zoneCode: unit.zoneCode, itemCode: definition.code, ...(definition.name ? { itemName: definition.name } : {}) });
        if (first === null || at < first) { first = at; firstAt = place(); }
        if (last === null || at > last) { last = at; lastAt = place(); }
      }
    }
    const dates = { firstChange: first === null ? null : new Date(first), lastChange: last === null ? null : new Date(last), firstAt, lastAt };
    if (!(weight > 0)) return { ...base, units: scoped.length, cells, reason: "NO_WEIGHT" };
    return { ...base, ...dates, units: scoped.length, cells, startedCells: started, undatedCells: undated, percent: Math.min(100, round4((earned / weight) * 100)) };
  });
}

export type ScheduleActivityState = { id: string; code: string; name: string; percentComplete: number | null; status: string; actualStart: Date | null; actualFinish: Date | null };
export type WorksSkip = "FINISHED_IN_SCHEDULE" | "UNCHANGED";
/** an actual date the rule asks for and the schedule does not hold: the evidence the reviewer decides on (nothing is written without a decision) */
export type DateEvidence = {
  /** the earliest (start) / latest (finish) dated change of a started cell in scope; null when no started cell carries a date */
  suggested: Date | null; at: CellPlace | null;
  /** cells of the scope (villas × linked items with a weight), started ones, and started ones without an execution date */
  cells: number; startedCells: number; undatedCells: number;
};
export type WorksChange = {
  activityId: string; code: string; name: string;
  from: number | null; to: number; delta: number | null;
  statusFrom: string; statusTo: "not_started" | "in_progress" | "completed";
  /** the actual dates the schedule holds now: kept as they are */
  actualStart: Date | null; actualFinish: Date | null;
  /** a date the rule asks for and the schedule lacks (null: none needed, or the schedule already has one) */
  start: DateEvidence | null; finish: DateEvidence | null;
  /** percent and status already match: offered only for the missing dates */
  datesOnly: boolean;
  skip: WorksSkip | null;
};

export function planWorksUpdate(activities: ScheduleActivityState[], computed: LinkedProgress[]) {
  const computedOf = new Map(computed.map(row => [row.activityId, row]));
  const changes: WorksChange[] = [];
  const notComputed: Record<LinkedReason, number> = { NOT_LINKED: 0, NO_UNITS: 0, NO_WEIGHT: 0 };
  for (const activity of activities) {
    const row = computedOf.get(activity.id);
    if (!row || row.percent === null) { notComputed[row?.reason ?? "NOT_LINKED"] += 1; continue; }
    const to = round2(row.percent);
    const statusTo = to >= 100 ? "completed" as const : to > 0 || activity.actualStart ? "in_progress" as const : "not_started" as const;
    const evidence = (suggested: Date | null, at: CellPlace | null): DateEvidence => ({ suggested, at, cells: row.cells, startedCells: row.startedCells, undatedCells: row.undatedCells });
    const finishedInSchedule = Boolean(activity.actualFinish) && to < 100;
    const start = !finishedInSchedule && to > 0 && !activity.actualStart ? evidence(row.firstChange, row.firstAt) : null;
    const finish = !finishedInSchedule && to >= 100 && !activity.actualFinish ? evidence(row.lastChange, row.lastAt) : null;
    const from = activity.percentComplete;
    const same = from !== null && Math.abs(from - to) < 0.005 && activity.status === statusTo;
    let skip: WorksSkip | null = null;
    if (finishedInSchedule) skip = "FINISHED_IN_SCHEDULE";
    else if (same && !start && !finish) skip = "UNCHANGED";
    changes.push({
      activityId: activity.id, code: activity.code, name: activity.name, from, to, delta: from === null ? null : round2(to - from), statusFrom: activity.status, statusTo,
      actualStart: activity.actualStart, actualFinish: activity.actualFinish, start, finish, datesOnly: skip === null && same, skip,
    });
  }
  const applied = changes.filter(change => change.skip === null && !change.datesOnly);
  return {
    changes,
    summary: {
      activities: activities.length, computed: changes.length, toUpdate: applied.length,
      completing: applied.filter(change => change.statusTo === "completed" && change.statusFrom !== "completed").length,
      starting: applied.filter(change => change.statusTo !== "not_started" && change.statusFrom === "not_started").length,
      lowered: applied.filter(change => change.delta !== null && change.delta < 0).length,
      /** activities for which the reviewer is asked to decide an actual start and/or finish */
      datesToDecide: changes.filter(change => change.skip === null && (change.start || change.finish)).length,
      skipped: { FINISHED_IN_SCHEDULE: changes.filter(change => change.skip === "FINISHED_IN_SCHEDULE").length, UNCHANGED: changes.filter(change => change.skip === "UNCHANGED").length },
      notComputed,
    },
  };
}

// ---- the reviewer's date decisions (validated before anything is written) ----
export type DateDecision = { decision: "suggested" | "entered"; date: string };
export type DateProblem = "NOT_ALLOWED" | "SUGGESTION_CHANGED" | "IN_FUTURE" | "BEFORE_PROJECT" | "FINISH_BEFORE_START" | "INVALID";
/** An actual date may be at most this many days before the project's planned start (an early start is possible; months before it is a typo). */
export const ACTUAL_DATE_TOLERANCE_DAYS = 90;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
export const dayOf = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : null);
/** today in Riyadh (UTC+3, no daylight saving): an actual date after it is in the future */
export const riyadhToday = (now: Date) => new Date(now.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
export function earliestActualDate(plannedProjectStart: Date | null) {
  return plannedProjectStart ? new Date(Date.parse(`${dayOf(plannedProjectStart)}T00:00:00Z`) - ACTUAL_DATE_TOLERANCE_DAYS * DAY_MS).toISOString().slice(0, 10) : null;
}
const validDay = (value: string) => DATE_ONLY.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

/**
 * The dates one activity's decision would write, or the first problem found. A date is written only where the change asks for it (the schedule has none);
 * an accepted suggestion must still be the suggestion; no date after today (Riyadh), none before the project's planned start minus the tolerance, and the
 * finish never before the start (the start the schedule holds, or the one decided with it). A finish with no start at all is refused as well.
 */
export function resolveDateDecisions(change: Pick<WorksChange, "start" | "finish" | "actualStart">, decided: { start?: DateDecision | null; finish?: DateDecision | null }, bounds: { today: string; earliest: string | null }):
  { ok: true; start: string | null; finish: string | null } | { ok: false; field: "start" | "finish"; problem: DateProblem } {
  const out: { start: string | null; finish: string | null } = { start: null, finish: null };
  for (const field of ["start", "finish"] as const) {
    const decision = decided[field];
    if (!decision) continue;
    const evidence = change[field];
    if (!evidence) return { ok: false, field, problem: "NOT_ALLOWED" };
    if (!validDay(decision.date)) return { ok: false, field, problem: "INVALID" };
    if (decision.decision === "suggested" && dayOf(evidence.suggested) !== decision.date) return { ok: false, field, problem: "SUGGESTION_CHANGED" };
    if (decision.date > bounds.today) return { ok: false, field, problem: "IN_FUTURE" };
    if (bounds.earliest && decision.date < bounds.earliest) return { ok: false, field, problem: "BEFORE_PROJECT" };
    out[field] = decision.date;
  }
  if (out.finish) {
    const start = out.start ?? dayOf(change.actualStart);
    if (!start || out.finish < start) return { ok: false, field: "finish", problem: "FINISH_BEFORE_START" };
  }
  return { ok: true, ...out };
}

// ---- restoring an applied update from its audit row ----
/** one activity's values as an applied update's audit row records them (version 2 rows: exact instants and remaining; earlier rows: days only) */
export type RecordedValues = { percentComplete: number | null; status: string; actualStart: string | null; actualFinish: string | null; actualStartAt?: string | null; actualFinishAt?: string | null; remainingHours?: string | null };
export type CurrentValues = { percentComplete: number | null; status: string; actualStartAt: Date | null; actualFinishAt: Date | null; remainingHours: string | null };
export type RevertBlock = "ACTIVITY_GONE" | "CHANGED_SINCE" | "REMAINING_NOT_RECORDED";
export type RevertField = "percentComplete" | "status" | "actualStart" | "actualFinish" | "remainingHours";

const samePercent = (a: number | null, b: number | null) => (a === null || b === null ? a === b : Math.abs(a - b) < 0.005);
const sameInstant = (current: Date | null, exact: string | null | undefined, day: string | null) =>
  exact !== undefined ? (current === null ? exact === null : exact !== null && current.getTime() === Date.parse(exact)) : dayOf(current) === day;
const sameHours = (a: string | null, b: string | null) => (a === null || b === null ? a === b : Math.abs(Number(a) - Number(b)) < 0.005);

/**
 * Whether one activity can be put back to what it was before an applied update: only when it still holds exactly what that update wrote (else the fields
 * that moved since are named and nothing of it is touched). The values to write come from the row's `before`; a date the update did not write is left as
 * the schedule holds it. A row written before version 2 did not record the remaining duration, so an activity it completed (remaining set to 0) is refused.
 */
export function planRevertActivity(current: CurrentValues | null, before: RecordedValues, after: RecordedValues):
  { ok: true; values: CurrentValues } | { ok: false; reason: RevertBlock; fields?: RevertField[] } {
  if (!current) return { ok: false, reason: "ACTIVITY_GONE" };
  const moved: RevertField[] = [];
  if (!samePercent(current.percentComplete, after.percentComplete)) moved.push("percentComplete");
  if (current.status !== after.status) moved.push("status");
  if (!sameInstant(current.actualStartAt, after.actualStartAt, after.actualStart)) moved.push("actualStart");
  if (!sameInstant(current.actualFinishAt, after.actualFinishAt, after.actualFinish)) moved.push("actualFinish");
  const recordsRemaining = after.remainingHours !== undefined && before.remainingHours !== undefined;
  if (recordsRemaining && !sameHours(current.remainingHours, after.remainingHours ?? null)) moved.push("remainingHours");
  if (moved.length) return { ok: false, reason: "CHANGED_SINCE", fields: moved };
  if (!recordsRemaining && after.status === "completed" && before.status !== "completed") return { ok: false, reason: "REMAINING_NOT_RECORDED" };
  const restoreDate = (now: Date | null, exact: string | null | undefined, beforeDay: string | null, afterDay: string | null) => {
    if (exact !== undefined) return exact === null ? null : new Date(exact);
    // an earlier row: the update wrote a date only where there was none, so a date that moved goes back to empty; one that did not is left
    return beforeDay === afterDay ? now : beforeDay === null ? null : now;
  };
  return {
    ok: true,
    values: {
      percentComplete: before.percentComplete, status: before.status,
      actualStartAt: restoreDate(current.actualStartAt, before.actualStartAt, before.actualStart, after.actualStart),
      actualFinishAt: restoreDate(current.actualFinishAt, before.actualFinishAt, before.actualFinish, after.actualFinish),
      remainingHours: recordsRemaining ? before.remainingHours ?? null : current.remainingHours,
    },
  };
}
