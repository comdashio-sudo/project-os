// The numbers behind the PMC screens. Pure: the service loads one dataset for the
// project and every screen is a function of it, so each figure can be checked by
// hand against a small dataset (docs/PMC_PHASE_C_HAND_CHECKS.md).
import { plannedToday as plannedTodayOf } from "./plannedToday";
import { calculateUnitProgress, calculateUnitProgressExact, normalizeUnitRange, type PmcUnitActivityStatus as Status } from "./pmc";

export const SCREEN_STATUSES: readonly Status[] = ["NOT_STARTED", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETE"];
export type PmcUnit = { id: string; number: number; modelCode: string; weight: number; zoneCode: string; blockCode: string; geometry?: unknown; phase?: string | null; package?: string | null; isMockup?: boolean | null };
export type PmcDefinition = { id: string; modelCode: string; code: string; name: string; weightPercent: number; groupCode: string; groupName: string; stageCode: string; stageName: string; nameEn?: string | null; groupNameEn?: string | null; stageNameEn?: string | null };

/**
 * Q-49: the PMC screens (and their exports) with the activity, group and stage names in the chosen language. «en» shows each English name and, where one
 * is missing, the Arabic name with a light mark in the reader's language; «ar» (and a project with no English name at all) leaves the names as stored.
 * Display only: codes, weights and every figure are untouched, so a screen reads the same numbers in both languages.
 */
const OTHER_LANGUAGE_MARK = { ar: "بالعربية", en: "in Arabic", ur: "عربی میں" } as const;
export const datasetHasEnglishNames = (ds: Pick<PmcDataset, "definitions">) => ds.definitions.some(d => Boolean(d.nameEn?.trim() || d.groupNameEn?.trim() || d.stageNameEn?.trim()));
export function withActivityNames(ds: PmcDataset, names: "ar" | "en" | undefined, language: keyof typeof OTHER_LANGUAGE_MARK = "ar"): PmcDataset {
  if (names !== "en" || !datasetHasEnglishNames(ds)) return ds;
  const pick = (arabic: string, english: string | null | undefined, mark: boolean) => (english?.trim() ? english.trim() : mark ? `${arabic} · ${OTHER_LANGUAGE_MARK[language]}` : arabic);
  return { ...ds, definitions: ds.definitions.map(d => ({ ...d, name: pick(d.name, d.nameEn, true), groupName: pick(d.groupName, d.groupNameEn, false), stageName: pick(d.stageName, d.stageNameEn, false) })) };
}
export type PmcCell = { id: string; unitId: string; definitionId: string; status: Status; verificationStatusId: string | null; assignedUserId: number | null; lastChangedAt: Date; /** 210-5: written by a historical status import (outside the quality block) */ historical?: boolean };
export type PmcHistory = { unitId: string; definitionId: string; from: Status | null; to: Status; userId: number; at: Date };
export type PmcVerification = { id: string; code: string; label: string; pending: boolean; sortOrder: number };
export type PmcRequest = { id: string; code: string; definitionId: string; contractor: string | null; consultant: string | null; response: "A" | "B" | "C" | "UR" | null; requestedAt: Date; unitNumbers: number[]; steps: Array<{ code: string; status: string; holder: string | null; order: number }> };
export type PmcDataset = {
  now: Date;
  factors: Record<Status, number>;
  units: PmcUnit[];
  definitions: PmcDefinition[];
  cells: PmcCell[];
  history: PmcHistory[];
  verification: PmcVerification[];
  requests: PmcRequest[];
  baselines: Map<string, Array<{ at: Date; percent: number }>>;
  /** The project's own P6 curve, cumulative percent (0–100) by month key: the plan when no per-item baseline was imported (owner's order 06-12 20:27). */
  projectPlan?: Array<{ key: string; cumulative: number }>;
  people: Map<number, string>;
  sources: Array<{ source: string; lastAt: Date | null }>;
};
export type PmcFilters = { zone?: string; block?: string; unitFrom?: number; unitTo?: number; group?: string; stage?: string; activity?: string; contractor?: string; consultant?: string; since?: Date; until?: Date };

const r2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const r4 = (value: number) => Math.round((value + Number.EPSILON) * 10000) / 10000;
const day = (date: Date) => date.toISOString().slice(0, 10);
/** Adds to the list a key holds, in place. (Not `map.set(key, [...(map.get(key) ?? []), item])`, which copies the whole list for every item: one engineer's 95,000 updates took 52 seconds.) */
const append = <K, V>(map: Map<K, V[]>, key: K, item: V) => { const list = map.get(key); if (list) list.push(item); else map.set(key, [item]); };
const personName = (ds: PmcDataset, userId: number | null) => (userId === null ? null : (ds.people.get(userId) ?? `#${userId}`));

export function filterDataset(ds: PmcDataset, f: PmcFilters): PmcDataset {
  const units = ds.units.filter(u => (!f.zone || u.zoneCode === f.zone) && (!f.block || u.blockCode === f.block) && (f.unitFrom === undefined || u.number >= f.unitFrom) && (f.unitTo === undefined || u.number <= f.unitTo));
  const definitions = ds.definitions.filter(d => (!f.group || d.groupCode === f.group) && (!f.stage || d.stageCode === f.stage) && (!f.activity || d.code === f.activity));
  const unitIds = new Set(units.map(u => u.id));
  const unitNumbers = new Set(units.map(u => u.number));
  const definitionIds = new Set(definitions.map(d => d.id));
  const inWindow = (at: Date) => (!f.since || at >= f.since) && (!f.until || at <= f.until);
  const unitsFiltered = Boolean(f.zone || f.block || f.unitFrom !== undefined || f.unitTo !== undefined);
  return {
    ...ds,
    units,
    definitions,
    cells: ds.cells.filter(c => unitIds.has(c.unitId) && definitionIds.has(c.definitionId)),
    history: ds.history.filter(h => unitIds.has(h.unitId) && definitionIds.has(h.definitionId) && inWindow(h.at)),
    requests: ds.requests.filter(r => definitionIds.has(r.definitionId) && (!f.contractor || r.contractor === f.contractor) && (!f.consultant || r.consultant === f.consultant) && inWindow(r.requestedAt) && (!unitsFiltered || r.unitNumbers.some(n => unitNumbers.has(n)))),
  };
}

/** Every (unit x activity of the unit's model), with the stored cell if any: a cell nobody touched is NOT_STARTED. */
export function grid(ds: PmcDataset) {
  const byModel = new Map<string, PmcDefinition[]>();
  for (const d of ds.definitions) append(byModel, d.modelCode, d);
  const cellOf = new Map(ds.cells.map(c => [`${c.unitId}:${c.definitionId}`, c]));
  return ds.units.flatMap(unit => (byModel.get(unit.modelCode) ?? []).map(definition => { const cell = cellOf.get(`${unit.id}:${definition.id}`) ?? null; return { unit, definition, cell, status: (cell?.status ?? "NOT_STARTED") as Status }; }));
}

const credit = (ds: PmcDataset, h: PmcHistory) => ds.factors[h.to] - ds.factors[h.from ?? "NOT_STARTED"];

// ---------------------------------------------------------------- screen 1

export function latestUpdates(ds: PmcDataset) {
  const totalUnitWeight = ds.units.reduce((sum, u) => sum + u.weight, 0) || 1;
  const unitById = new Map(ds.units.map(u => [u.id, u]));
  const defById = new Map(ds.definitions.map(d => [d.id, d]));
  const perUser = new Map<number, PmcHistory[]>();
  for (const h of ds.history) append(perUser, h.userId, h);
  const engineers = Array.from(perUser, ([userId, rows]) => {
    const perDay = new Map<string, number>();
    const byGroup = new Map<string, { groupName: string; added: number; updates: number }>();
    let added = 0;
    for (const h of rows) {
      const unit = unitById.get(h.unitId)!;
      const def = defById.get(h.definitionId)!;
      const projectPoints = (unit.weight * def.weightPercent * credit(ds, h)) / totalUnitWeight;
      added += projectPoints;
      perDay.set(day(h.at), (perDay.get(day(h.at)) ?? 0) + 1);
      const group = byGroup.get(def.groupCode) ?? { groupName: def.groupName, added: 0, updates: 0 };
      byGroup.set(def.groupCode, { groupName: group.groupName, added: group.added + projectPoints, updates: group.updates + 1 });
    }
    const range = normalizeUnitRange(rows.map(h => unitById.get(h.unitId)!.number));
    return { userId, name: personName(ds, userId)!, updates: rows.length, activeDays: perDay.size, perDay: Array.from(perDay, ([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date, undefined, { numeric: true })), unitFrom: range.from, unitTo: range.to, addedProjectPercent: r4(added), byGroup: Array.from(byGroup, ([groupCode, v]) => ({ groupCode, groupName: v.groupName, addedProjectPercent: r4(v.added), updates: v.updates })).sort((a, b) => a.groupCode.localeCompare(b.groupCode, undefined, { numeric: true })) };
  }).sort((a, b) => b.updates - a.updates || a.name.localeCompare(b.name, undefined, { numeric: true }));
  return { engineers, totals: { updates: ds.history.length, addedProjectPercent: r4(engineers.reduce((s, e) => s + e.addedProjectPercent, 0)) } };
}

// ---------------------------------------------------------------- screens 2 and 4

type Reply = "A" | "B" | "C" | "UR" | "pending";
const emptyReplies = () => ({ A: 0, B: 0, C: 0, UR: 0, pending: 0, total: 0 });
const replyOf = (r: PmcRequest): Reply => r.response ?? "pending";

export function approvals(ds: PmcDataset) {
  const defById = new Map(ds.definitions.map(d => [d.id, d]));
  const bucket = <K extends string>(key: (r: PmcRequest) => K) => {
    const map = new Map<K, ReturnType<typeof emptyReplies>>();
    for (const r of ds.requests) { const entry = map.get(key(r)) ?? emptyReplies(); entry[replyOf(r)] += 1; entry.total += 1; map.set(key(r), entry); }
    return Array.from(map, ([k, counts]) => ({ key: k, ...counts })).sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
  };
  return {
    requests: ds.requests.slice().sort((a, b) => b.requestedAt.getTime() - a.requestedAt.getTime() || a.code.localeCompare(b.code, undefined, { numeric: true })).map(r => ({ code: r.code, activityCode: defById.get(r.definitionId)?.code ?? "", activityName: defById.get(r.definitionId)?.name ?? "", requestedAt: r.requestedAt, contractor: r.contractor, consultant: r.consultant, response: r.response, units: r.unitNumbers.length })),
    byConsultant: bucket(r => r.consultant ?? "—"),
    byDay: bucket(r => day(r.requestedAt)),
    byActivity: bucket(r => defById.get(r.definitionId)?.code ?? "—"),
    contractors: Array.from(new Set(ds.requests.flatMap(r => (r.contractor ? [r.contractor] : [])))).sort(),
    consultants: Array.from(new Set(ds.requests.flatMap(r => (r.consultant ? [r.consultant] : [])))).sort(),
  };
}

const currentStep = (r: PmcRequest) => (r.response ? "ANSWERED" : (r.steps.find(s => s.status === "in_progress")?.code ?? (r.steps.some(s => s.status === "rejected") ? "REJECTED" : "NOT_STARTED")));

export function inspections(ds: PmcDataset) {
  const defById = new Map(ds.definitions.map(d => [d.id, d]));
  const total = ds.requests.length;
  const stages = new Map<string, number>();
  const holders = new Map<string, number>();
  const stalled = new Map<string, { name: string; open: number; oldest: Date }>();
  for (const r of ds.requests) {
    const stage = currentStep(r);
    stages.set(stage, (stages.get(stage) ?? 0) + 1);
    if (stage === "ANSWERED") continue;
    const holder = r.steps.find(s => s.status === "in_progress")?.holder ?? "—";
    holders.set(holder, (holders.get(holder) ?? 0) + 1);
    const def = defById.get(r.definitionId);
    const key = def?.code ?? "—";
    const entry = stalled.get(key) ?? { name: def?.name ?? "", open: 0, oldest: r.requestedAt };
    stalled.set(key, { name: entry.name, open: entry.open + 1, oldest: r.requestedAt < entry.oldest ? r.requestedAt : entry.oldest });
  }
  const order = ["CONFIGURATIONS", "MANAGER_APPROVAL", "TECHNICAL_ASSISTANT", "WAITING_CONSULTANT", "RESULT_RECEIVING", "ANSWERED", "REJECTED", "NOT_STARTED"];
  return {
    total,
    byStage: order.filter(s => stages.has(s)).map(stage => ({ stage, count: stages.get(stage)!, percent: r2((stages.get(stage)! / total) * 100) })),
    heldBy: Array.from(holders, ([holder, count]) => ({ holder, count })).sort((a, b) => b.count - a.count || a.holder.localeCompare(b.holder, undefined, { numeric: true })),
    stalledActivities: Array.from(stalled, ([activityCode, v]) => ({ activityCode, activityName: v.name, open: v.open, oldestDays: Math.floor((ds.now.getTime() - v.oldest.getTime()) / 86_400_000) })).sort((a, b) => b.open - a.open || b.oldestDays - a.oldestDays || a.activityCode.localeCompare(b.activityCode, undefined, { numeric: true })),
  };
}

// ---------------------------------------------------------------- screen 5

export function activitiesMatrix(ds: PmcDataset) {
  const columns = [...ds.verification.slice().sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code, undefined, { numeric: true })).map(v => ({ id: v.id as string | null, code: v.code, label: v.label })), { id: null as string | null, code: "—", label: "—" }];
  const cells = grid(ds);
  const groups = new Map<string, { groupName: string; activities: Map<string, { name: string; cells: Map<string | null, { count: number; weight: number }>; total: number; weight: number }> }>();
  for (const { definition, cell } of cells) {
    const group = groups.get(definition.groupCode) ?? { groupName: definition.groupName, activities: new Map() };
    const activity = group.activities.get(definition.code) ?? { name: definition.name, cells: new Map(), total: 0, weight: 0 };
    const key = cell?.verificationStatusId ?? null;
    const slot = activity.cells.get(key) ?? { count: 0, weight: 0 };
    activity.cells.set(key, { count: slot.count + 1, weight: slot.weight + definition.weightPercent });
    activity.total += 1;
    activity.weight += definition.weightPercent;
    group.activities.set(definition.code, activity);
    groups.set(definition.groupCode, group);
  }
  const render = (cellsMap: Map<string | null, { count: number; weight: number }>, totalWeight: number) => columns.map(c => { const slot = cellsMap.get(c.id) ?? { count: 0, weight: 0 }; return { statusId: c.id, count: slot.count, weightPoints: r2(slot.weight), sharePercent: totalWeight ? r2((slot.weight / totalWeight) * 100) : 0 }; });
  return {
    columns,
    groups: Array.from(groups, ([groupCode, g]) => {
      const merged = new Map<string | null, { count: number; weight: number }>();
      let groupWeight = 0;
      g.activities.forEach(a => { groupWeight += a.weight; a.cells.forEach((slot, key) => { const m = merged.get(key) ?? { count: 0, weight: 0 }; merged.set(key, { count: m.count + slot.count, weight: m.weight + slot.weight }); }); });
      return { groupCode, groupName: g.groupName, cells: render(merged, groupWeight), activities: Array.from(g.activities, ([code, a]) => ({ code, name: a.name, total: a.total, cells: render(a.cells, a.weight) })).sort((x, y) => x.code.localeCompare(y.code)) };
    }).sort((a, b) => a.groupCode.localeCompare(b.groupCode, undefined, { numeric: true })),
  };
}

// ---------------------------------------------------------------- screen 6

export function zones(ds: PmcDataset) {
  const rows = new Map<string, { zoneCode: string; stageCode: string; stageName: string; userId: number | null; cells: number; complete: number; weightComplete: number }>();
  for (const { unit, definition, cell, status } of grid(ds)) {
    const userId = cell?.assignedUserId ?? null;
    const key = `${unit.zoneCode}\u0000${definition.stageCode}\u0000${userId ?? ""}`;
    const row = rows.get(key) ?? { zoneCode: unit.zoneCode, stageCode: definition.stageCode, stageName: definition.stageName, userId, cells: 0, complete: 0, weightComplete: 0 };
    row.cells += 1;
    if (status === "COMPLETE") { row.complete += 1; row.weightComplete += definition.weightPercent; }
    rows.set(key, row);
  }
  return { rows: Array.from(rows.values()).map(r => ({ zoneCode: r.zoneCode, stageCode: r.stageCode, stageName: r.stageName, engineer: personName(ds, r.userId), cells: r.cells, completeCells: r.complete, weightComplete: r2(r.weightComplete), completionPercent: r2((r.complete / r.cells) * 100) })).sort((a, b) => a.zoneCode.localeCompare(b.zoneCode, undefined, { numeric: true }) || a.stageCode.localeCompare(b.stageCode, undefined, { numeric: true }) || (a.engineer ?? "").localeCompare(b.engineer ?? "", undefined, { numeric: true })) };
}

// ---------------------------------------------------------------- screens 7 and 8

const weekStart = (date: Date) => { const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())); const offset = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - offset); return d; };
const monthStartOf = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));

export function periodReport(ds: PmcDataset, period: "week" | "month") {
  const totalUnitWeight = ds.units.reduce((sum, u) => sum + u.weight, 0) || 1;
  const unitById = new Map(ds.units.map(u => [u.id, u]));
  const defById = new Map(ds.definitions.map(d => [d.id, d]));
  const periods = new Map<string, { updates: number; added: number; byGroup: Map<string, number>; byStatus: Map<Status, number>; rows: Map<string, { engineer: string; activityCode: string; activityName: string; updates: number; units: number }> }>();
  for (const h of ds.history) {
    const key = (period === "week" ? weekStart(h.at) : monthStartOf(h.at)).toISOString().slice(0, 10);
    const unit = unitById.get(h.unitId)!;
    const def = defById.get(h.definitionId)!;
    const p = periods.get(key) ?? { updates: 0, added: 0, byGroup: new Map(), byStatus: new Map(), rows: new Map() };
    const points = (unit.weight * def.weightPercent * credit(ds, h)) / totalUnitWeight;
    p.updates += 1;
    p.added += points;
    p.byGroup.set(def.groupCode, (p.byGroup.get(def.groupCode) ?? 0) + points);
    p.byStatus.set(h.to, (p.byStatus.get(h.to) ?? 0) + 1);
    const rowKey = `${h.userId}\u0000${def.code}`;
    const row = p.rows.get(rowKey) ?? { engineer: personName(ds, h.userId)!, activityCode: def.code, activityName: def.name, updates: 0, units: 0 };
    p.rows.set(rowKey, { ...row, updates: row.updates + 1, units: row.units + 1 });
    periods.set(key, p);
  }
  return { period, periods: Array.from(periods, ([from, p]) => ({ from, updates: p.updates, addedProjectPercent: r4(p.added), byGroup: Array.from(p.byGroup, ([groupCode, v]) => ({ groupCode, addedProjectPercent: r4(v) })).sort((a, b) => a.groupCode.localeCompare(b.groupCode, undefined, { numeric: true })), byStatus: SCREEN_STATUSES.filter(s => p.byStatus.has(s)).map(status => ({ status, updates: p.byStatus.get(status)! })), rows: Array.from(p.rows.values()).sort((a, b) => a.engineer.localeCompare(b.engineer, undefined, { numeric: true }) || a.activityCode.localeCompare(b.activityCode, undefined, { numeric: true })) })).sort((a, b) => b.from.localeCompare(a.from)) };
}

// ---------------------------------------------------------------- screen 9

export function pendingAtVerifier(ds: PmcDataset) {
  const pendingIds = new Set(ds.verification.filter(v => v.pending).map(v => v.id));
  const labelOf = new Map(ds.verification.map(v => [v.id, v.label]));
  const unitById = new Map(ds.units.map(u => [u.id, u]));
  const defById = new Map(ds.definitions.map(d => [d.id, d]));
  const rows = ds.cells.filter(c => c.verificationStatusId && pendingIds.has(c.verificationStatusId)).map(c => ({ unitNumber: unitById.get(c.unitId)!.number, activityCode: defById.get(c.definitionId)!.code, activityName: defById.get(c.definitionId)!.name, verificationStatus: labelOf.get(c.verificationStatusId!)!, engineer: personName(ds, c.assignedUserId), since: c.lastChangedAt, ageDays: Math.max(0, Math.floor((ds.now.getTime() - c.lastChangedAt.getTime()) / 86_400_000)) })).sort((a, b) => b.ageDays - a.ageDays || a.unitNumber - b.unitNumber || a.activityCode.localeCompare(b.activityCode, undefined, { numeric: true }));
  const buckets = [{ label: "0-7", from: 0, to: 7 }, { label: "8-14", from: 8, to: 14 }, { label: "15-30", from: 15, to: 30 }, { label: "31+", from: 31, to: Infinity }];
  return { total: rows.length, buckets: buckets.map(b => ({ label: b.label, count: rows.filter(r => r.ageDays >= b.from && r.ageDays <= b.to).length })), rows };
}

// ---------------------------------------------------------------- screen 11

export function stagesView(ds: PmcDataset) {
  const stages = new Map<string, { stageName: string; counts: Record<Status, number>; weight: Record<Status, number> }>();
  const perActivity = new Map<string, { definition: PmcDefinition; included: number; complete: number }>();
  for (const { definition, status } of grid(ds)) {
    const s = stages.get(definition.stageCode) ?? { stageName: definition.stageName, counts: { NOT_STARTED: 0, IN_PROGRESS: 0, UNDER_REVIEW: 0, COMPLETE: 0 }, weight: { NOT_STARTED: 0, IN_PROGRESS: 0, UNDER_REVIEW: 0, COMPLETE: 0 } };
    s.counts[status] += 1;
    s.weight[status] += definition.weightPercent;
    stages.set(definition.stageCode, s);
    const a = perActivity.get(definition.id) ?? { definition, included: 0, complete: 0 };
    a.included += 1;
    if (status === "COMPLETE") a.complete += 1;
    perActivity.set(definition.id, a);
  }
  // An activity is late when fewer of its units are complete than the baseline planned by now.
  const plannedByNow = (definitionId: string) => { const points = (ds.baselines.get(definitionId) ?? []).filter(p => p.at <= ds.now).sort((a, b) => a.at.getTime() - b.at.getTime()); return points.length ? points[points.length - 1].percent : null; };
  const late = new Map<string, Array<{ activityCode: string; activityName: string; actualPercent: number; plannedPercent: number }>>();
  perActivity.forEach(a => {
    const planned = plannedByNow(a.definition.id);
    const actual = a.included === 0 ? 0 : r2((a.complete / a.included) * 100);
    if (planned !== null && actual < planned - 0.0001) late.set(a.definition.stageCode, [...(late.get(a.definition.stageCode) ?? []), { activityCode: a.definition.code, activityName: a.definition.name, actualPercent: actual, plannedPercent: planned }]);
  });
  return { stages: Array.from(stages, ([stageCode, s]) => { const total = SCREEN_STATUSES.reduce((sum, st) => sum + s.counts[st], 0); const totalWeight = SCREEN_STATUSES.reduce((sum, st) => sum + s.weight[st], 0); return { stageCode, stageName: s.stageName, total, byStatus: SCREEN_STATUSES.map(status => ({ status, count: s.counts[status], weightPoints: r2(s.weight[status]), percent: total ? r2((s.counts[status] / total) * 100) : 0, weightSharePercent: totalWeight ? r2((s.weight[status] / totalWeight) * 100) : 0 })), lateActivities: (late.get(stageCode) ?? []).sort((a, b) => a.activityCode.localeCompare(b.activityCode, undefined, { numeric: true })) }; }).sort((a, b) => a.stageCode.localeCompare(b.stageCode, undefined, { numeric: true })) };
}

export const freshnessOf = (ds: PmcDataset) => ds.sources.map(s => ({ source: s.source, lastAt: s.lastAt, ageDays: s.lastAt ? Math.max(0, Math.floor((ds.now.getTime() - s.lastAt.getTime()) / 86_400_000)) : null }));

// ---------------------------------------------------------------- screen 3 (site plan) and the unit card

/** A unit's progress, or null with the reason when its model's weights do not total 100. */
// Q-83 (4): each villa's statuses and each model's activities, indexed once per dataset. Scanning every cell of the project once per villa
// (and three times per villa on the site map) made pmc.siteMap take ~17 s for 1,230 villas × ~30 activities; the dataset is not changed after it is loaded
// (withActivityNames returns a new one), so the index is kept beside it.
type DatasetIndex = { statusByUnit: Map<string, Map<string, Status>>; definitionsByModel: Map<string, PmcDefinition[]>; orderedByModel: Map<string, PmcDefinition[]> };
const datasetIndexes = new WeakMap<PmcDataset, DatasetIndex>();
const numericOrder = new Intl.Collator(undefined, { numeric: true });
function indexOf(ds: PmcDataset): DatasetIndex {
  const known = datasetIndexes.get(ds);
  if (known) return known;
  const statusByUnit = new Map<string, Map<string, Status>>();
  for (const cell of ds.cells) { let own = statusByUnit.get(cell.unitId); if (!own) statusByUnit.set(cell.unitId, (own = new Map())); own.set(cell.definitionId, cell.status); }
  const definitionsByModel = new Map<string, PmcDefinition[]>();
  for (const definition of ds.definitions) { const list = definitionsByModel.get(definition.modelCode); if (list) list.push(definition); else definitionsByModel.set(definition.modelCode, [definition]); }
  const orderedByModel = new Map<string, PmcDefinition[]>();
  definitionsByModel.forEach((list, model) => orderedByModel.set(model, list.slice().sort((a, b) => numericOrder.compare(a.groupName, b.groupName) || numericOrder.compare(a.code, b.code))));
  const index = { statusByUnit, definitionsByModel, orderedByModel };
  datasetIndexes.set(ds, index);
  return index;
}
const NO_STATUSES = new Map<string, Status>();

export function unitProgressOf(ds: PmcDataset, unit: PmcUnit) {
  const index = indexOf(ds);
  const definitions = index.definitionsByModel.get(unit.modelCode) ?? [];
  const statusOf = index.statusByUnit.get(unit.id) ?? NO_STATUSES;
  try { return calculateUnitProgress({ statusFactors: ds.factors, activities: definitions.map(d => ({ weightPercent: d.weightPercent, status: statusOf.get(d.id) ?? "NOT_STARTED" })) }); } catch { return null; }
}

/** The villa-status filter's class, taken from the exact weighted progress (never the rounded figure shown): no_data = the villa has no update at all, or its
 *  model's weights do not total 100 — a villa nobody has updated is not «not started». 99.996% stays in_progress. */
export type ProgressState = "no_data" | "not_started" | "in_progress" | "complete";
export function progressStateOf(ds: PmcDataset, unit: PmcUnit): ProgressState {
  const index = indexOf(ds);
  const statusOf = index.statusByUnit.get(unit.id);
  if (!statusOf || statusOf.size === 0) return "no_data";
  const definitions = index.definitionsByModel.get(unit.modelCode) ?? [];
  let exact: number;
  try { exact = calculateUnitProgressExact({ statusFactors: ds.factors, activities: definitions.map(d => ({ weightPercent: d.weightPercent, status: statusOf.get(d.id) ?? "NOT_STARTED" })) }); } catch { return "no_data"; }
  return exact <= 1e-9 ? "not_started" : exact >= 100 - 1e-6 ? "complete" : "in_progress";
}

/** Q-20: the villa's current activity: the first of its model's activities, in the same order as its card (group, then code), that is not complete. */
export function currentActivityOf(ds: PmcDataset, unit: PmcUnit): { code: string; name: string } | null {
  const index = indexOf(ds);
  const statusOf = index.statusByUnit.get(unit.id) ?? NO_STATUSES;
  const current = (index.orderedByModel.get(unit.modelCode) ?? []).find(d => (statusOf.get(d.id) ?? "NOT_STARTED") !== "COMPLETE");
  return current ? { code: current.code, name: current.name } : null;
}

/** Each unit with its polygon and, for the chosen activity, its status; without an activity, its overall progress. */
export function siteMap(ds: PmcDataset, activityCode?: string, activityCodes?: readonly string[]) {
  // the status of each chosen item in each villa (null: the villa's model does not carry the item), so the screen's status filter can say «complete» about
  // the items the person chose and not only about the villa as a whole
  const wanted = new Set(activityCodes ?? []);
  const wantedDefinitions = wanted.size ? new Map(ds.definitions.filter(d => wanted.has(d.code)).map(d => [d.modelCode + "\u0000" + d.code, d])) : null;
  const definitionOf = new Map(ds.definitions.filter(d => !activityCode || d.code === activityCode).map(d => [d.modelCode + "\u0000" + d.code, d]));
  // owner's order 07-12 (map lenses): the villa's last update, for its card on the map — the latest change of any of its items, in the same one pass
  const cellOf = new Map<string, PmcCell>(); const lastByUnit = new Map<string, Date>();
  for (const c of ds.cells) { cellOf.set(`${c.unitId}:${c.definitionId}`, c); const seen = lastByUnit.get(c.unitId); if (!seen || c.lastChangedAt > seen) lastByUnit.set(c.unitId, c.lastChangedAt); }
  return ds.units.slice().sort((a, b) => a.number - b.number).map(unit => {
    const definition = activityCode ? definitionOf.get(unit.modelCode + "\u0000" + activityCode) : undefined;
    const overallPercent = unitProgressOf(ds, unit);
    const cell = definition ? cellOf.get(`${unit.id}:${definition.id}`) : undefined;
    const itemStatus = wantedDefinitions ? Object.fromEntries(Array.from(wanted).map(code => { const def = wantedDefinitions.get(unit.modelCode + "\u0000" + code); return [code, def ? (cellOf.get(`${unit.id}:${def.id}`)?.status ?? ("NOT_STARTED" as Status)) : null]; })) as Record<string, Status | null> : undefined;
    return { itemStatus, unitNumber: unit.number, modelCode: unit.modelCode, zoneCode: unit.zoneCode, blockCode: unit.blockCode, phase: unit.phase ?? null, geometry: unit.geometry ?? null, status: activityCode ? (definition ? (cell?.status ?? ("NOT_STARTED" as Status)) : null) : null, progressPercent: activityCode ? null : overallPercent,
      // Q-20: what the plan shows inside a villa when zoomed in: its weighted progress, and the first activity of its model (in order) not yet complete.
      overallPercent, progressState: progressStateOf(ds, unit), currentActivity: currentActivityOf(ds, unit), lastUpdatedAt: lastByUnit.get(unit.id) ?? null };
  });
}

export function unitCard(ds: PmcDataset, unitNumber: number) {
  const unit = ds.units.find(u => u.number === unitNumber);
  if (!unit) return null;
  const cellOf = new Map(ds.cells.filter(c => c.unitId === unit.id).map(c => [c.definitionId, c]));
  const verification = new Map(ds.verification.map(v => [v.id, v.label]));
  return {
    unitId: unit.id, unitNumber: unit.number, modelCode: unit.modelCode, zoneCode: unit.zoneCode, blockCode: unit.blockCode, phase: unit.phase ?? null, package: unit.package ?? null, isMockup: unit.isMockup ?? null, progressPercent: unitProgressOf(ds, unit),
    activities: ds.definitions.filter(d => d.modelCode === unit.modelCode).map(d => { const cell = cellOf.get(d.id); return { definitionId: d.id, code: d.code, name: d.name, groupName: d.groupName, stageName: d.stageName, weightPercent: d.weightPercent, status: (cell?.status ?? "NOT_STARTED") as Status, verificationStatus: cell?.verificationStatusId ? (verification.get(cell.verificationStatusId) ?? null) : null, engineer: personName(ds, cell?.assignedUserId ?? null), lastChangedAt: cell?.lastChangedAt ?? null, historical: cell?.historical === true }; }).sort((a, b) => a.groupName.localeCompare(b.groupName, undefined, { numeric: true }) || a.code.localeCompare(b.code, undefined, { numeric: true })),
  };
}

// ---------------------------------------------------------------- screen 10

const monthKeyOf = (date: Date) => monthStartOf(date).toISOString().slice(0, 10);
const nextMonthKey = (key: string) => { const d = new Date(`${key}T00:00:00.000Z`); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString().slice(0, 10); };

/**
 * Planned against actual project progress by month, cumulative and per month.
 * Planned = the imported baseline: each activity's planned completion (carried forward from its latest
 * point at or before the month) x its weight in the unit x the unit's weight, over the project.
 * Actual = the credit the status history added up to the end of the month (the same credit screens 1, 7 and 8 sum),
 * so the last point equals the project's progress whenever every cell has history.
 */
const riyadhDay = (at: Date) => Math.floor((at.getTime() + 3 * 3_600_000) / 86_400_000);

export function programme(ds: PmcDataset) {
  const totalUnitWeight = ds.units.reduce((sum, u) => sum + u.weight, 0) || 1;
  const unitById = new Map(ds.units.map(u => [u.id, u]));
  const defById = new Map(ds.definitions.map(d => [d.id, d]));
  const nowKey = monthKeyOf(ds.now);

  const points = Array.from(ds.baselines.entries()).flatMap(([definitionId, list]) => (defById.has(definitionId) ? list.map(p => ({ definitionId, key: monthKeyOf(p.at), percent: p.percent })) : []));
  // owner's order 06-12 20:27: with no per-item baseline, the project's own P6 curve is the plan (the Asala project imported «PLanned P6», 31 months, and the
  // board said «no plan»); per-item baselines, when imported, still win — they are finer
  const projectCurve = points.length === 0 && ds.projectPlan?.length ? ds.projectPlan : null;
  const hasBaseline = points.length > 0 || projectCurve !== null;
  const today = riyadhDay(ds.now);
  const history = ds.history.filter(h => riyadhDay(h.at) <= today);
  const historyKeys = history.map(h => monthKeyOf(h.at));
  const allKeys = [...points.map(p => p.key), ...(projectCurve ?? []).map(p => p.key), ...historyKeys, nowKey].sort();
  if (!allKeys.length) return { hasBaseline, months: [] as Array<{ month: string; planned: number | null; actual: number | null; plannedInMonth: number | null; actualInMonth: number | null; variance: number | null }>, plannedToDate: null as number | null, actualToDate: 0, progressFromCells: 0, cellsWithoutHistory: 0 };
  const months: string[] = [];
  for (let key = allKeys[0]; key <= allKeys[allKeys.length - 1]; key = nextMonthKey(key)) months.push(key);

  const byDefinition = new Map<string, Array<{ key: string; percent: number }>>();
  for (const p of points) append(byDefinition, p.definitionId, { key: p.key, percent: p.percent });
  byDefinition.forEach(list => list.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)));
  const unitsByModel = new Map<string, number>();
  for (const u of ds.units) unitsByModel.set(u.modelCode, (unitsByModel.get(u.modelCode) ?? 0) + u.weight);
  const plannedAt = (key: string) => {
    if (projectCurve) { let cumulative = 0; for (const p of projectCurve) { if (p.key <= key) cumulative = p.cumulative; else break; } return cumulative; }
    let total = 0;
    for (const [definitionId, list] of Array.from(byDefinition.entries())) {
      const definition = defById.get(definitionId)!;
      let percent = 0;
      for (const p of list) { if (p.key <= key) percent = p.percent; else break; }
      total += ((unitsByModel.get(definition.modelCode) ?? 0) * definition.weightPercent * percent) / 100;
    }
    return total / totalUnitWeight;
  };

  const addedInMonth = new Map<string, number>();
  const previousStatus = new Map<string, PmcHistory["to"]>();
  for (const h of history.slice().sort((a, b) => a.at.getTime() - b.at.getTime())) {
    const unit = unitById.get(h.unitId);
    const def = defById.get(h.definitionId);
    if (!unit || !def) continue;
    const cellKey = `${h.unitId}:${h.definitionId}`;
    const previous = previousStatus.get(cellKey) ?? h.from ?? "NOT_STARTED";
    previousStatus.set(cellKey, h.to);
    const delta = ds.factors[h.to] - ds.factors[previous];
    const key = monthKeyOf(h.at);
    addedInMonth.set(key, (addedInMonth.get(key) ?? 0) + (unit.weight * def.weightPercent * delta) / totalUnitWeight);
  }

  let cumulativeActual = 0;
  let previousPlanned = 0;
  const rows = months.map(month => {
    const inMonth = addedInMonth.get(month) ?? 0;
    cumulativeActual += inMonth;
    const planned = hasBaseline ? plannedAt(month) : null;
    const future = month > nowKey;
    const row = {
      month,
      planned: planned === null ? null : r4(planned),
      actual: future ? null : r4(cumulativeActual),
      plannedInMonth: planned === null ? null : r4(planned - previousPlanned),
      actualInMonth: future ? null : r4(inMonth),
      variance: planned === null || future ? null : r4(cumulativeActual - planned),
    };
    if (planned !== null) previousPlanned = planned;
    return row;
  });

  const cellOf = new Set(ds.history.map(h => `${h.unitId}:${h.definitionId}`));
  const cellsWithoutHistory = ds.cells.filter(c => c.status !== "NOT_STARTED" && !cellOf.has(`${c.unitId}:${c.definitionId}`)).length;
  const unitProgress = ds.units.map(u => ({ weight: u.weight, progress: unitProgressOf(ds, u) }));
  const progressFromCells = r4(unitProgress.reduce((sum, u) => sum + u.weight * (u.progress ?? 0), 0) / totalUnitWeight);
  const current = rows.find(r => r.month === nowKey);
  return { hasBaseline, months: rows, plannedToDate: current?.planned ?? null, actualToDate: current?.actual ?? 0, progressFromCells, cellsWithoutHistory };
}

// ---------------------------------------------------------------- Q-63: the progress board

/**
 * Q-63 (batch 1): the progress board's figures, from the same dataset and the same credit every PMC screen sums — nothing new is measured here.
 *   actual: the project's weighted progress (screen 10's progressFromCells); planned and its variance, SPI and the month's target only when an imported
 *   baseline exists (screen 10's plannedToDate), else null — an unknown is «—» on the screen, never 0.
 *   monthTarget: where the baseline puts the project at the end of this month; perWeekNeeded: what is left to reach it, over the weeks left in the month.
 *   per villa: its weighted progress and what this month added to it (the status history of this month, the same credit), for the map's two colourings.
 */
/** Q-63 (3): what the board takes besides the dataset — the open NCRs by villa number (a cell's NCR names its villa), read by the service. */
export type ProgressBoardExtras = { openNcrsByUnit?: ReadonlyMap<number, readonly string[]> };
export function progressBoard(ds: PmcDataset, extras: ProgressBoardExtras = {}) {
  const plan = programme(ds);
  const nowKey = monthKeyOf(ds.now);
  const actual = plan.progressFromCells;
  // screen 10's planned point for a month counts every baseline point dated in that month, so it is the plan at the END of the month: the month's
  // target. Today's plan lies between the end of last month and that target, by the share of the month gone (linear inside the month).
  const monthStart = monthStartOf(ds.now);
  const monthEnd = new Date(Date.UTC(ds.now.getUTCFullYear(), ds.now.getUTCMonth() + 1, 1));
  const monthTarget = plan.hasBaseline ? plan.plannedToDate : null;
  const index = plan.months.findIndex(m => m.month === nowKey);
  const lastMonthPlanned = index > 0 ? (plan.months[index - 1].planned ?? 0) : 0;
  const share = (ds.now.getTime() - monthStart.getTime()) / (monthEnd.getTime() - monthStart.getTime());
  const plannedToday = monthTarget === null ? null : r4(lastMonthPlanned + (monthTarget - lastMonthPlanned) * share);
  const weeksLeft = Math.max((monthEnd.getTime() - ds.now.getTime()) / (7 * 86_400_000), 1 / 7);
  const definitionOf = new Map(ds.definitions.map(d => [d.id, d]));
  const addedThisMonth = new Map<string, number>();
  for (const h of ds.history) {
    if (monthKeyOf(h.at) !== nowKey) continue;
    const definition = definitionOf.get(h.definitionId);
    if (!definition) continue;
    addedThisMonth.set(h.unitId, (addedThisMonth.get(h.unitId) ?? 0) + definition.weightPercent * credit(ds, h));
  }
  // Q-63 (3): each villa's inspection requests by their reply (A and B approve, C rejects, none yet is pending), counted once per request that names the villa
  const repliesOfUnit = new Map<number, { approved: number; rejected: number; pending: number }>();
  for (const request of ds.requests) for (const number of Array.from(new Set(request.unitNumbers))) {
    const entry = repliesOfUnit.get(number) ?? { approved: 0, rejected: 0, pending: 0 };
    const reply = replyOf(request);
    if (reply === "A" || reply === "B") entry.approved += 1; else if (reply === "C") entry.rejected += 1; else entry.pending += 1;
    repliesOfUnit.set(number, entry);
  }
  // Q-63 (2), review B on #604: a villa's plan today — each item of its model at its plan today, by the item's weight; null when no item of the model
  // has a baseline (unknown, never 0). The item's plan today is the board's one rule (domain/plannedToday, from #605: a month's point is its end, today
  // lies between last month's end and this month's point by the share of the month gone) — the same rule as the KPI and the villa card, so the phase
  // cards, the map's «against plan» and the KPI never show two different plans (review D on #605, note 2).
  const plannedNowOf = (definitionId: string) => plannedTodayOf(ds.baselines.get(definitionId) ?? [], ds.now);
  const plannedByModel = new Map<string, number | null>();
  for (const model of Array.from(new Set(ds.units.map(u => u.modelCode)))) {
    const defs = ds.definitions.filter(d => d.modelCode === model);
    const planned = defs.map(d => ({ weight: d.weightPercent, percent: plannedNowOf(d.id) }));
    plannedByModel.set(model, planned.some(p => p.percent !== null) ? r4(planned.reduce((sum, p) => sum + p.weight * ((p.percent ?? 0) / 100), 0)) : null);
  }
  const units = ds.units.slice().sort((a, b) => a.number - b.number).map(unit => {
    const progress = unitProgressOf(ds, unit);
    const plannedPercent = plannedByModel.get(unit.modelCode) ?? null;
    return { unitNumber: unit.number, zoneCode: unit.zoneCode, blockCode: unit.blockCode, modelCode: unit.modelCode, phase: unit.phase ?? null, package: unit.package ?? null, weight: unit.weight, plannedPercent,
      // Q-63 (3): the villa against ITS OWN plan today (its model's items at their baselines; null when there is no baseline or the villa has no number — never 0)
      variancePercent: progress === null || plannedPercent === null ? null : r4(progress - plannedPercent),
      approvals: repliesOfUnit.get(unit.number) ?? { approved: 0, rejected: 0, pending: 0 }, openNcrs: Array.from(extras.openNcrsByUnit?.get(unit.number) ?? []),
      hasGeometry: Boolean(unit.geometry), progressPercent: progress, thisMonthPercent: progress === null ? null : r4(addedThisMonth.get(unit.id) ?? 0) };
  });
  const known = units.filter(u => u.progressPercent !== null);
  // I4 (4 د): the data date — the last moment the site moved a cell (its status or its history); null when nothing was ever recorded (never «today»)
  let dataDate: Date | null = null;
  // Legacy imports could save future execution dates. Ignore those when choosing the reporting date.
  const today = riyadhDay(ds.now);
  for (const at of [...ds.cells.map(c => c.lastChangedAt), ...ds.history.map(h => h.at)]) {
    if (at && riyadhDay(at) <= today && (!dataDate || at > dataDate)) dataDate = at;
  }
  return {
    hasBaseline: plan.hasBaseline,
    dataDate,
    kpi: {
      actual,
      plannedToday,
      variance: plannedToday === null ? null : r4(actual - plannedToday),
      spi: plannedToday === null || plannedToday <= 0 ? null : r4(actual / plannedToday),
      monthTarget,
      perWeekNeeded: monthTarget === null ? null : r4(Math.max(monthTarget - actual, 0) / weeksLeft),
      thisMonth: plan.months.find(m => m.month === nowKey)?.actualInMonth ?? 0,
    },
    counts: { villas: units.length, done: known.filter(u => (u.progressPercent ?? 0) >= 100).length, inProgress: known.filter(u => (u.progressPercent ?? 0) > 0 && (u.progressPercent ?? 0) < 100).length, notStarted: known.filter(u => u.progressPercent === 0).length, unknown: units.length - known.length },
    phases: phaseCards(units),
    // Q-63 (2): the S-curve — screen 10's months, planned (baseline) against actual, cumulative; and this month's works per item
    curve: plan.months.map(m => ({ month: m.month, planned: m.planned, actual: m.actual })),
    monthWorks: monthWorks(ds),
    // owner's order 07-12 20:27: the concept's sections, zone × section matrix and finish forecast
    breakdown: sectionBreakdown(ds),
    forecast: forecastOf(plan.months.map(m => ({ month: m.month, planned: m.planned, actual: m.actual })), actual, ds.now),
    units,
  };
}

/**
 * Owner's order 07-12 20:27 (the command-centre concept): the board's sections (the item groups) and its zone × section matrix, from the villa-item cells
 * and the same rule as the villa's progress (each cell's status factor, by the item's weight; the villa by its weight). A section's plan today is its
 * items' plans by weight, and null when none of its items has a baseline (never 0). Rows are the zones, or the blocks when the project has one zone.
 */
export function sectionBreakdown(ds: PmcDataset) {
  const sections = new Map<string, { code: string; name: string; nameEn: string | null }>();
  for (const d of ds.definitions) if (!sections.has(d.groupCode)) sections.set(d.groupCode, { code: d.groupCode, name: d.groupName, nameEn: d.groupNameEn ?? null });
  const order = Array.from(sections.values()).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  const defsByModel = new Map<string, PmcDefinition[]>();
  for (const d of ds.definitions) append(defsByModel, d.modelCode, d);
  const cellOf = new Map(ds.cells.map(c => [`${c.unitId}:${c.definitionId}`, c]));
  const factor = (status: Status) => ds.factors[status] ?? 0;
  // one villa's progress in one section (0–100), or nothing when its model has no item in that section
  const villaSection = new Map<string, Map<string, number>>();
  const villaOverall = new Map<string, number>();
  for (const unit of ds.units) {
    const sums = new Map<string, { weight: number; done: number }>();
    for (const d of defsByModel.get(unit.modelCode) ?? []) {
      const cell = cellOf.get(`${unit.id}:${d.id}`);
      const slot = sums.get(d.groupCode) ?? { weight: 0, done: 0 };
      slot.weight += d.weightPercent; slot.done += d.weightPercent * factor((cell?.status ?? "NOT_STARTED") as Status);
      sums.set(d.groupCode, slot);
    }
    villaSection.set(unit.id, new Map(Array.from(sums, ([code, v]) => [code, v.weight > 0 ? (v.done / v.weight) * 100 : 0])));
    const all = Array.from(sums.values()).reduce((t, v) => ({ weight: t.weight + v.weight, done: t.done + v.done }), { weight: 0, done: 0 });
    if (all.weight > 0) villaOverall.set(unit.id, (all.done / all.weight) * 100);
  }
  const overallOf = (units: ReadonlyArray<PmcUnit>) => { let weight = 0, sum = 0; for (const u of units) { const v = villaOverall.get(u.id); if (v === undefined) continue; weight += u.weight; sum += u.weight * v; } return weight > 0 ? r2(sum / weight) : null; };
  // owner's order 07-12 22:54: the items against their own plan — only where the detailed programme (item baselines) exists; otherwise nothing is drawn
  const later = new Date(ds.now.getTime() + 14 * 86_400_000);
  const itemRows = ds.definitions.filter(d => (ds.baselines.get(d.id) ?? []).length > 0).map(d => {
    const units = ds.units.filter(u => u.modelCode === d.modelCode);
    let weight = 0, sum = 0; for (const u of units) { const cell = cellOf.get(`${u.id}:${d.id}`); weight += u.weight; sum += u.weight * factor((cell?.status ?? "NOT_STARTED") as Status); }
    const points = ds.baselines.get(d.id) ?? [];
    const planned = plannedTodayOf(points, ds.now), plannedLater = plannedTodayOf(points, later);
    return { code: d.code, name: d.name, model: d.modelCode, villas: units.length, actual: weight > 0 ? r2((sum / weight) * 100) : 0, planned: planned === null ? null : r2(planned), plannedIn14Days: plannedLater === null ? null : r2(plannedLater) };
  });
  const average = (units: ReadonlyArray<PmcUnit>, code: string) => {
    let weight = 0, sum = 0;
    for (const unit of units) { const v = villaSection.get(unit.id)?.get(code); if (v === undefined) continue; weight += unit.weight; sum += unit.weight * v; }
    return weight > 0 ? r2(sum / weight) : null;
  };
  // the plan today of a section: its items' plans by weight over the items that have one, within the models that have the section
  const plannedOf = (code: string) => {
    let weight = 0, sum = 0, any = false;
    for (const d of ds.definitions) {
      if (d.groupCode !== code) continue;
      const planned = plannedTodayOf(ds.baselines.get(d.id) ?? [], ds.now);
      if (planned === null) continue;
      any = true; const villas = ds.units.filter(u => u.modelCode === d.modelCode).reduce((t, u) => t + u.weight, 0);
      weight += d.weightPercent * villas; sum += d.weightPercent * villas * planned;
    }
    return any && weight > 0 ? r2(sum / weight) : null;
  };
  const zones = Array.from(new Set(ds.units.map(u => u.zoneCode))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const rowKind: "zone" | "block" = zones.length > 1 ? "zone" : "block";
  const rowKeys = rowKind === "zone" ? zones : Array.from(new Set(ds.units.map(u => u.blockCode))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return {
    sections: order.map(section => ({ ...section, actual: average(ds.units, section.code), planned: plannedOf(section.code) })),
    rowKind,
    rows: rowKeys.map(key => {
      const units = ds.units.filter(u => (rowKind === "zone" ? u.zoneCode : u.blockCode) === key);
      return { key, villas: units.length, actual: overallOf(units), cells: order.map(section => ({ code: section.code, actual: average(units, section.code) })) };
    }),
    // the items furthest behind their plan today (detailed programme only), and what the plan moves in the next 14 days
    hasItemPlan: itemRows.length > 0,
    itemsBehind: itemRows.filter(r => r.planned !== null && r.planned - r.actual > 0.005).sort((a, b) => (b.planned! - b.actual) - (a.planned! - a.actual) || a.code.localeCompare(b.code, undefined, { numeric: true })).slice(0, 8),
    nextTwoWeeks: itemRows.filter(r => r.planned !== null && r.plannedIn14Days !== null && r.plannedIn14Days - r.planned > 0.005)
      .map(r => ({ ...r, starting: (r.planned ?? 0) <= 0.005 })).sort((a, b) => (b.plannedIn14Days! - b.planned!) - (a.plannedIn14Days! - a.planned!) || a.code.localeCompare(b.code, undefined, { numeric: true })).slice(0, 8),
  };
}

/**
 * Owner's order 07-12 20:27: when the project finishes at its current pace, and how far behind its plan it is — from the board's own curve, nothing assumed.
 *   pace: the actual gained over the last three whole months before the data month, per day (the month points are month ends); null when there are
 *         not three months of actual yet, and a forecast of null with the reason «no progress» when the pace is not above zero.
 *   planFinish: the first month end where the plan reaches 100% (the P6 finish); null without a plan.
 *   slipDays: how many days ago the plan stood where the actual stands now (the plan line read backwards); null without a plan or before its start.
 *   neededPerMonth: what has to be gained each month from today to finish by the plan's finish; currentPerMonth: the pace in the same unit.
 */
export function forecastOf(curve: ReadonlyArray<{ month: string; planned: number | null; actual: number | null }>, actual: number, now: Date) {
  const DAY = 86_400_000;
  const monthEnd = (key: string) => { const d = new Date(`${key.slice(0, 7)}-01T00:00:00Z`); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - 1); };
  const nowKey = now.toISOString().slice(0, 7);
  const past = curve.filter(p => p.month.slice(0, 7) < nowKey && p.actual !== null);
  const base = past.length >= 3 ? past[past.length - 3] : null;
  const baseAt = base ? monthEnd(base.month) : null;
  const days = baseAt ? (now.getTime() - baseAt.getTime()) / DAY : 0;
  const pacePerDay = base && days > 0 ? (actual - (base.actual ?? 0)) / days : null;
  const planned = curve.filter(p => p.planned !== null) as Array<{ month: string; planned: number }>;
  const finishPoint = planned.find(p => p.planned >= 99.99) ?? null;
  const planFinish = finishPoint ? monthEnd(finishPoint.month) : null;
  let slipDays: number | null = null;
  if (planned.length) {
    // the moment the plan crossed today's actual, between two month ends (the plan is 0 before its first point's month start)
    let prevAt = new Date(`${planned[0].month.slice(0, 7)}-01T00:00:00Z`), prevValue = 0;
    for (const p of planned) {
      const at = monthEnd(p.month);
      if (p.planned >= actual) { const span = p.planned - prevValue; const share = span > 0 ? (actual - prevValue) / span : 0; const crossed = prevAt.getTime() + share * (at.getTime() - prevAt.getTime()); slipDays = Math.round((now.getTime() - crossed) / DAY); break; }
      prevAt = at; prevValue = p.planned;
    }
  }
  const remaining = Math.max(0, 100 - actual);
  const forecast = pacePerDay !== null && pacePerDay > 0 ? new Date(now.getTime() + (remaining / pacePerDay) * DAY) : null;
  const monthsToPlan = planFinish ? (planFinish.getTime() - now.getTime()) / (30.4375 * DAY) : null;
  return {
    pacePerMonth: pacePerDay === null ? null : r2(pacePerDay * 30.4375),
    forecastFinish: forecast ? forecast.toISOString().slice(0, 10) : null,
    reason: pacePerDay === null ? ("too-early" as const) : pacePerDay <= 0 ? ("no-progress" as const) : null,
    planFinish: planFinish ? planFinish.toISOString().slice(0, 10) : null,
    daysLate: forecast && planFinish ? Math.round((forecast.getTime() - planFinish.getTime()) / DAY) : null,
    slipDays,
    neededPerMonth: monthsToPlan !== null && monthsToPlan > 0 ? r2(remaining / monthsToPlan) : null,
  };
}

/**
 * Q-63 (2): this month's works, one row per item (activity) that the plan puts in this month or that the site moved this month.
 *   planned: where the baseline puts the item at the month's end; plannedInMonth: that minus where it stood at the month's start (the month's share).
 *   actual: the share of the item's villas complete now (as screen 11); completedThisMonth: villas the site marked complete this month.
 *   An item with no baseline has planned null («—»), never 0; it is listed only when the site moved it this month.
 */
export function monthWorks(ds: PmcDataset) {
  const monthStart = monthStartOf(ds.now);
  const monthEnd = new Date(Date.UTC(ds.now.getUTCFullYear(), ds.now.getUTCMonth() + 1, 1));
  const counts = new Map<string, { definition: PmcDefinition; included: number; complete: number }>();
  for (const { definition, status } of grid(ds)) {
    const c = counts.get(definition.id) ?? { definition, included: 0, complete: 0 };
    c.included += 1;
    if (status === "COMPLETE") c.complete += 1;
    counts.set(definition.id, c);
  }
  const completedNow = new Map<string, Set<string>>();
  for (const h of ds.history) if (h.to === "COMPLETE" && h.at >= monthStart && h.at < monthEnd) completedNow.set(h.definitionId, (completedNow.get(h.definitionId) ?? new Set()).add(h.unitId));
  const lastBefore = (definitionId: string, before: Date) => { const points = (ds.baselines.get(definitionId) ?? []).filter(p => p.at < before); return points.length ? points.reduce((a, b) => (b.at > a.at ? b : a)).percent : null; };
  const rows = Array.from(counts.values()).map(({ definition, included, complete }) => {
    const hasPlan = (ds.baselines.get(definition.id) ?? []).length > 0;
    const planned = hasPlan ? (lastBefore(definition.id, monthEnd) ?? 0) : null;
    const plannedStart = hasPlan ? (lastBefore(definition.id, monthStart) ?? 0) : null;
    const actual = included === 0 ? 0 : r2((complete / included) * 100);
    return {
      id: definition.id, code: definition.code, name: definition.name, model: definition.modelCode, villas: included, actual,
      planned, plannedInMonth: planned === null || plannedStart === null ? null : r2(planned - plannedStart),
      completedThisMonth: completedNow.get(definition.id)?.size ?? 0,
      behind: planned !== null && actual < planned - 0.0001,
    };
  });
  // an item is one activity of one model (the same code can stand in two models): sorted by code, then model
  return rows.filter(r => (r.plannedInMonth ?? 0) > 0 || r.completedThisMonth > 0).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }) || a.model.localeCompare(b.model, undefined, { numeric: true }));
}

/** A phase's plan today: its villas' plans by weight, over the villas with a plan; null without one. Late = actual under it (review B on #604). */
function plannedOf(list: Array<{ weight: number; progressPercent: number | null; plannedPercent?: number | null }>) {
  const withPlan = list.filter(u => u.plannedPercent !== null && u.plannedPercent !== undefined);
  const weight = withPlan.reduce((sum, u) => sum + u.weight, 0);
  const planned = weight > 0 ? r4(withPlan.reduce((sum, u) => sum + u.weight * (u.plannedPercent ?? 0), 0) / weight) : null;
  const known = withPlan.filter(u => u.progressPercent !== null);
  const knownWeight = known.reduce((sum, u) => sum + u.weight, 0);
  // compared over the same villas (with a plan and a known progress), so an unknown villa never makes a phase look late
  const actualOfPlanned = knownWeight > 0 ? known.reduce((sum, u) => sum + u.weight * (u.progressPercent ?? 0), 0) / knownWeight : null;
  const plannedOfKnown = knownWeight > 0 ? known.reduce((sum, u) => sum + u.weight * (u.plannedPercent ?? 0), 0) / knownWeight : null;
  return { planned, late: actualOfPlanned !== null && plannedOfKnown !== null && actualOfPlanned < plannedOfKnown - 0.0001 };
}

/**
 * Q-63 (2): one card per construction phase (the villa register's PH1–PH4). A phase's actual is its villas' progress weighted by each villa's weight —
 * the same weighting as the project's — over the villas whose progress the PMC can say; a villa it cannot say is counted as unknown, never as 0.
 * Villas with no phase are one card of their own («no phase», key null) so the cards add up to the project's villas. A phase delivery date is not
 * stored yet, so the card carries none (the screen says so); it is not guessed from the project's plan.
 */
export function phaseCards(units: Array<{ phase: string | null; weight: number; progressPercent: number | null; thisMonthPercent: number | null; plannedPercent?: number | null }>) {
  const byPhase = new Map<string | null, typeof units>();
  for (const unit of units) byPhase.set(unit.phase, [...(byPhase.get(unit.phase) ?? []), unit]);
  const keys = Array.from(byPhase.keys()).sort((a, b) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b, undefined, { numeric: true })));
  return keys.map(phase => {
    const list = byPhase.get(phase)!;
    const known = list.filter(u => u.progressPercent !== null);
    const weight = known.reduce((sum, u) => sum + u.weight, 0);
    const weighted = (pick: (u: (typeof list)[number]) => number) => (weight > 0 ? r4(known.reduce((sum, u) => sum + u.weight * pick(u), 0) / weight) : null);
    return {
      phase,
      villas: list.length,
      done: known.filter(u => (u.progressPercent ?? 0) >= 100).length,
      inProgress: known.filter(u => (u.progressPercent ?? 0) > 0 && (u.progressPercent ?? 0) < 100).length,
      notStarted: known.filter(u => u.progressPercent === 0).length,
      unknown: list.length - known.length,
      actual: weighted(u => u.progressPercent ?? 0),
      thisMonth: weighted(u => u.thisMonthPercent ?? 0),
      ...plannedOf(list),
    };
  });
}
