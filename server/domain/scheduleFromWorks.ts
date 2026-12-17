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
//      actual start     = written only when the schedule has none and the percent is above 0: the earliest dated change of a started cell in scope;
//      actual finish    = written only when the schedule has none and the percent is 100: the latest dated change of a cell in scope;
//      no dated change  → the date is left as it is (empty), never invented.
//    Skipped and said why: FINISHED_IN_SCHEDULE (the schedule records an actual finish and the works are below 100 — an update never reopens a finished
//    activity), UNCHANGED (nothing would change).
import { unitsInScope, type ActivityLink } from "./scheduleActivityPlan";

export type WorksUnit = { id: string; unitNumber: number; modelCode: string; blockCode: string; zoneCode: string; unitWeight: number };
export type WorksDefinition = { id: string; code: string; modelCode: string; weightPercent: number };
export type WorksCell = { status: string; changedAt: Date | null };
export type LinkedReason = "NOT_LINKED" | "NO_UNITS" | "NO_WEIGHT";
export type LinkedProgress = {
  activityId: string; percent: number | null; reason: LinkedReason | null;
  units: number; cells: number; startedCells: number; undatedCells: number; firstChange: Date | null; lastChange: Date | null;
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
    const base: LinkedProgress = { activityId, percent: null, reason: null, units: 0, cells: 0, startedCells: 0, undatedCells: 0, firstChange: null, lastChange: null };
    const link = linkOf.get(activityId);
    if (!link || !link.itemCodes.length) return { ...base, reason: "NOT_LINKED" };
    const scoped = unitsInScope(link, input.units) as WorksUnit[];
    if (!scoped.length) return { ...base, reason: "NO_UNITS" };
    const codes = Array.from(new Set(link.itemCodes.map(norm)));
    let weight = 0; let earned = 0; let cells = 0; let started = 0; let undated = 0; let first: number | null = null; let last: number | null = null;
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
        if (first === null || at < first) first = at;
        if (last === null || at > last) last = at;
      }
    }
    const dates = { firstChange: first === null ? null : new Date(first), lastChange: last === null ? null : new Date(last) };
    if (!(weight > 0)) return { ...base, units: scoped.length, cells, reason: "NO_WEIGHT" };
    return { ...base, ...dates, units: scoped.length, cells, startedCells: started, undatedCells: undated, percent: Math.min(100, round4((earned / weight) * 100)) };
  });
}

export type ScheduleActivityState = { id: string; code: string; name: string; percentComplete: number | null; status: string; actualStart: Date | null; actualFinish: Date | null };
export type WorksSkip = "FINISHED_IN_SCHEDULE" | "UNCHANGED";
export type WorksChange = {
  activityId: string; code: string; name: string;
  from: number | null; to: number; delta: number | null;
  statusFrom: string; statusTo: "not_started" | "in_progress" | "completed";
  /** a date written by this update (null: left as it is) */
  actualStartTo: Date | null; actualFinishTo: Date | null;
  /** the dates the works could not give although the rule asks for one (no dated cell change) */
  startUndated: boolean; finishUndated: boolean;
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
    const wantsStart = to > 0 && !activity.actualStart; const wantsFinish = to >= 100 && !activity.actualFinish;
    const actualStartTo = wantsStart ? row.firstChange : null; const actualFinishTo = wantsFinish ? row.lastChange : null;
    const from = activity.percentComplete;
    const base = {
      activityId: activity.id, code: activity.code, name: activity.name, from, to, delta: from === null ? null : round2(to - from), statusFrom: activity.status, statusTo,
      actualStartTo, actualFinishTo, startUndated: wantsStart && !row.firstChange, finishUndated: wantsFinish && !row.lastChange,
    };
    let skip: WorksSkip | null = null;
    if (activity.actualFinish && to < 100) skip = "FINISHED_IN_SCHEDULE";
    else if (from !== null && Math.abs(from - to) < 0.005 && activity.status === statusTo && !actualStartTo && !actualFinishTo) skip = "UNCHANGED";
    changes.push({ ...base, skip });
  }
  const applied = changes.filter(change => change.skip === null);
  return {
    changes,
    summary: {
      activities: activities.length, computed: changes.length, toUpdate: applied.length,
      completing: applied.filter(change => change.statusTo === "completed" && change.statusFrom !== "completed").length,
      starting: applied.filter(change => change.statusTo !== "not_started" && change.statusFrom === "not_started").length,
      lowered: applied.filter(change => change.delta !== null && change.delta < 0).length,
      skipped: { FINISHED_IN_SCHEDULE: changes.filter(change => change.skip === "FINISHED_IN_SCHEDULE").length, UNCHANGED: changes.filter(change => change.skip === "UNCHANGED").length },
      notComputed,
    },
  };
}
