// The owner's order 17-12: the P6 schedule follows the works. Each activity linked to weight items and a villa scope (Q-88's link,
// pmc_schedule_activity_links, saved with schedule.saveActivityLinks) takes its progress from the villas' cells (server/domain/scheduleFromWorks.ts), and
// «update the schedule from the works» writes that progress into the activities: a preview first (schedule.worksUpdatePreview: activity, current %,
// computed %, change; nothing written), then the confirm (schedule.applyWorksUpdate) of exactly what was previewed.
// Who: the schedule's managers (project.schedule.manage or project.manage) on the project, under the PMC feature of the subscription. Every query by
// company and project; the write, re-computed inside its transaction under a lock on the project, and refused whole when the works moved since the
// preview; one audit row per batch with each activity's before and after.
// The owner's decision of 18-12: (1) an actual start or finish is never written on the platform's own — the preview shows the evidence and the reviewer
// accepts the suggested date, enters another, or leaves it empty, per activity; the confirm writes only those dates, validated (not after today in Riyadh,
// not more than ACTUAL_DATE_TOLERANCE_DAYS before the project's planned start, finish not before start), and the audit row carries each decision. (2) An
// applied update can be restored once from its audit row (schedule.worksUpdates → schedule.revertWorksUpdatePreview → schedule.revertWorksUpdate): each
// activity goes back to its `before` only if it still holds the update's `after`; an activity changed since is refused by name and left as it is, the
// others are restored, with one audit row `schedule.works_update_reverted`. Same permission, same project lock.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, min, sql } from "drizzle-orm";
import { activities, auditLogs, pmcActivityDefinitions, projects, pmcBlocks, pmcStatusFactors, pmcUnitActivityProgress, pmcUnits, pmcZones } from "../drizzle/schema";
import { assertProjectWithinTenant, assertTenantFeatureAccess, ensureDefaultCommercialCatalog, getDb } from "./db";
import { effectiveStatusFactors, type PmcUnitActivityStatus } from "./domain/pmc";
import {
  ACTUAL_DATE_TOLERANCE_DAYS, computeLinkedProgress, dayOf, earliestActualDate, planRevertActivity, planWorksUpdate, resolveDateDecisions, riyadhToday,
  type DateDecision, type DateEvidence, type RecordedValues, type ScheduleActivityState, type WorksCell,
} from "./domain/scheduleFromWorks";
import { bulkUpdate } from "./bulkUpdate";
import { savedActivityLinks } from "./scheduleActivityPlan";
import type { Db, Scope } from "./wo22Shared";

const mine = <T extends { tenantId: unknown; projectId: unknown }>(table: T, scope: Scope) => and(eq(table.tenantId as never, scope.tenantId), eq(table.projectId as never, scope.projectId));
type Reader = Pick<Db, "select">;
export const SCHEDULE_WRITE_PERMISSIONS = ["project.schedule.manage", "project.manage"] as const;

async function scheduleWriteGate(input: Scope) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  await ensureDefaultCommercialCatalog(db);
  await assertTenantFeatureAccess({ userId: input.userId, tenantId: input.tenantId, product: "PROJECT", permission: SCHEDULE_WRITE_PERMISSIONS, featureCode: "PMC", scope: { type: "project", id: input.projectId } });
  await assertProjectWithinTenant({ tenantId: input.tenantId, projectId: input.projectId });
  return db;
}

/** Each linked activity's progress from the works, by company and project. Only the cells of the linked items are read, in batches of 500. */
export async function linkedProgressFor(db: Reader, scope: Scope, activityIds: string[]) {
  const links = await savedActivityLinks(db, scope);
  if (!links.length) return { links, rows: [], groupIdsOf: new Map<string, string[]>() };
  const [units, definitions, factorRows] = await Promise.all([
    db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, modelCode: pmcUnits.modelCode, unitWeight: pmcUnits.unitWeight, blockCode: pmcBlocks.code, zoneCode: pmcZones.code })
      .from(pmcUnits)
      .innerJoin(pmcBlocks, and(eq(pmcBlocks.id, pmcUnits.blockId), eq(pmcBlocks.tenantId, pmcUnits.tenantId)))
      .innerJoin(pmcZones, and(eq(pmcZones.id, pmcBlocks.zoneId), eq(pmcZones.tenantId, pmcBlocks.tenantId)))
      .where(mine(pmcUnits, scope)),
    db.select({ id: pmcActivityDefinitions.id, code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name, modelCode: pmcActivityDefinitions.modelCode, weightPercent: pmcActivityDefinitions.weightPercent, groupId: pmcActivityDefinitions.groupId })
      .from(pmcActivityDefinitions).where(mine(pmcActivityDefinitions, scope)),
    db.select({ status: pmcStatusFactors.status, factor: pmcStatusFactors.factor }).from(pmcStatusFactors).where(mine(pmcStatusFactors, scope)),
  ]);
  const key = (code: string) => code.normalize("NFKC").toUpperCase().replace(/[\s\-_.]+/g, "");
  const linkedCodes = new Set(links.flatMap(link => link.itemCodes.map(key)));
  const neededIds = definitions.filter(definition => linkedCodes.has(key(definition.code))).map(definition => definition.id);
  const cellOf = new Map<string, WorksCell>();
  for (let index = 0; index < neededIds.length; index += 500) {
    const part = await db.select({ unitId: pmcUnitActivityProgress.unitId, activityDefinitionId: pmcUnitActivityProgress.activityDefinitionId, status: pmcUnitActivityProgress.status, lastChangedAt: pmcUnitActivityProgress.lastChangedAt, dateUnknown: pmcUnitActivityProgress.dateUnknown })
      .from(pmcUnitActivityProgress).where(and(mine(pmcUnitActivityProgress, scope), inArray(pmcUnitActivityProgress.activityDefinitionId, neededIds.slice(index, index + 500))));
    // a cell imported without an execution date gives no date (its last_changed_at is the import's moment)
    for (const cell of part) cellOf.set(`${cell.unitId}:${cell.activityDefinitionId}`, { status: cell.status, changedAt: cell.dateUnknown ? null : cell.lastChangedAt });
  }
  const rows = computeLinkedProgress({
    activityIds, links,
    units: units.map(unit => ({ ...unit, unitNumber: Number(unit.unitNumber), unitWeight: Number(unit.unitWeight) })),
    definitions: definitions.map(definition => ({ ...definition, weightPercent: Number(definition.weightPercent) })),
    cellOf, factors: effectiveStatusFactors(factorRows as Array<{ status: PmcUnitActivityStatus; factor: string }>),
  });
  const groupsOfCode = new Map<string, Set<string>>();
  for (const definition of definitions) if (definition.groupId) (groupsOfCode.get(key(definition.code)) ?? groupsOfCode.set(key(definition.code), new Set()).get(key(definition.code))!).add(definition.groupId);
  const groupIdsOf = new Map(links.map(link => [link.activityId, Array.from(new Set(link.itemCodes.flatMap(code => Array.from(groupsOfCode.get(key(code)) ?? []))))]));
  return { links, rows, groupIdsOf };
}

type StoredActivity = ScheduleActivityState & { remainingHours: string | null; actualStartAt: Date | null; actualFinishAt: Date | null };
async function scheduleActivities(db: Reader, scope: Scope, forUpdate = false): Promise<StoredActivity[]> {
  const query = db.select({ id: activities.id, code: activities.code, name: activities.name, percentComplete: activities.percentComplete, status: activities.status, actualStartAt: activities.actualStartAt, actualFinishAt: activities.actualFinishAt, remainingHours: activities.remainingHours })
    .from(activities).where(mine(activities, scope)).orderBy(asc(activities.plannedStartAt), asc(activities.code));
  const rows = forUpdate ? await query.for("update") : await query;
  return rows.map(row => ({ ...row, percentComplete: row.percentComplete === null ? null : Number(row.percentComplete), actualStart: row.actualStartAt, actualFinish: row.actualFinishAt }));
}

async function plan(db: Reader, scope: Scope, forUpdate = false) {
  const stored = await scheduleActivities(db, scope, forUpdate);
  const linked = await linkedProgressFor(db, scope, stored.map(row => row.id));
  return { stored, ...planWorksUpdate(stored, linked.rows), linkedActivities: linked.links.length };
}

const day = dayOf;
const APPLIED = "schedule.works_update_applied";
const REVERTED = "schedule.works_update_reverted";

/**
 * The bounds of an actual date the reviewer may enter: today in Riyadh, and the planned start minus the tolerance — the earlier of the project's planned
 * start and its schedule's first planned start (a project record set later than the imported schedule must not refuse the schedule's real dates).
 */
async function dateBounds(db: Reader, scope: Scope, now = new Date()) {
  const [[project], [first]] = await Promise.all([
    db.select({ plannedStartAt: projects.plannedStartAt }).from(projects).where(and(eq(projects.tenantId, scope.tenantId), eq(projects.id, scope.projectId))).limit(1),
    db.select({ at: min(activities.plannedStartAt) }).from(activities).where(mine(activities, scope)),
  ]);
  const candidates = [project?.plannedStartAt ?? null, first?.at ? new Date(first.at as unknown as string) : null].filter((value): value is Date => value !== null && Number.isFinite(value.getTime()));
  const plannedStart = candidates.length ? new Date(Math.min(...candidates.map(value => value.getTime()))) : null;
  return { today: riyadhToday(now), earliest: earliestActualDate(plannedStart), plannedProjectStart: day(plannedStart), toleranceDays: ACTUAL_DATE_TOLERANCE_DAYS };
}
const evidenceOut = (evidence: DateEvidence | null) => (evidence ? { ...evidence, suggested: day(evidence.suggested) } : null);

/** The preview: what «update the schedule from the works» would write, activity by activity, and the dates the reviewer is asked to decide. Writes nothing. */
export async function previewScheduleWorksUpdate(input: Scope) {
  const db = await scheduleWriteGate(input);
  const { changes, summary, linkedActivities } = await plan(db, input);
  return {
    linkedActivities, summary, bounds: await dateBounds(db, input),
    changes: changes.map(change => ({ ...change, actualStart: day(change.actualStart), actualFinish: day(change.actualFinish), start: evidenceOut(change.start), finish: evidenceOut(change.finish) })),
  };
}

const DATE_ERROR = {
  NOT_ALLOWED: "PROJECT_OS_SCHEDULE_WORKS_DATE_NOT_ALLOWED", INVALID: "PROJECT_OS_SCHEDULE_WORKS_DATE_NOT_ALLOWED", IN_FUTURE: "PROJECT_OS_SCHEDULE_WORKS_DATE_IN_FUTURE",
  BEFORE_PROJECT: "PROJECT_OS_SCHEDULE_WORKS_DATE_BEFORE_PROJECT", FINISH_BEFORE_START: "PROJECT_OS_SCHEDULE_WORKS_FINISH_BEFORE_START", SUGGESTION_CHANGED: "PROJECT_OS_SCHEDULE_WORKS_CHANGED",
} as const;
const atDay = (value: string) => new Date(`${value}T00:00:00.000Z`);
const iso = (value: Date | null) => (value ? value.toISOString() : null);
type Expected = { activityId: string; to: number; start?: DateDecision | null; finish?: DateDecision | null };

/**
 * The confirm: writes the previewed percent and status of the activities named, and only the actual dates the reviewer decided. Re-computed inside the
 * transaction: when an activity named is no longer to be updated, or its computed percent is not the one previewed (the works changed since), or an
 * accepted suggestion is no longer the suggestion, the whole update is refused and nothing is written; a date that breaks a rule refuses it as well, by name.
 */
export async function applyScheduleWorksUpdate(input: Scope & { expected: Expected[]; now?: Date }) {
  const db = await scheduleWriteGate(input);
  return db.transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`schedule-works-update:${input.projectId}`}))`);
    const current = await plan(tx as unknown as Reader, input, true);
    const bounds = await dateBounds(tx as unknown as Reader, input, input.now);
    const applicable = new Map(current.changes.filter(change => change.skip === null).map(change => [change.activityId, change]));
    const expected = Array.from(new Map(input.expected.map(item => [item.activityId, item])).values());
    const stale = expected.filter(item => { const change = applicable.get(item.activityId); return !change || Math.abs(change.to - item.to) >= 0.005; });
    if (stale.length) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_SCHEDULE_WORKS_CHANGED", cause: { activityIds: stale.map(item => item.activityId).slice(0, 50) } });
    const storedOf = new Map(current.stored.map(row => [row.id, row]));
    const now = new Date();
    const writes = expected.flatMap(item => {
      const change = applicable.get(item.activityId)!; const was = storedOf.get(item.activityId)!;
      const dates = resolveDateDecisions(change, { start: item.start, finish: item.finish }, bounds);
      if (!dates.ok) {
        throw new TRPCError({ code: dates.problem === "SUGGESTION_CHANGED" ? "CONFLICT" : "BAD_REQUEST", message: DATE_ERROR[dates.problem], cause: { activityId: change.activityId, code: change.code, field: dates.field, problem: dates.problem } });
      }
      // an activity offered for its dates only, with no date decided: nothing to write
      if (change.datesOnly && !dates.start && !dates.finish) return [];
      const after = {
        percentComplete: String(change.to), status: change.statusTo,
        actualStartAt: dates.start ? atDay(dates.start) : was.actualStartAt, actualFinishAt: dates.finish ? atDay(dates.finish) : was.actualFinishAt,
        remainingHours: change.statusTo === "completed" ? "0" : was.remainingHours, updatedAt: now,
      };
      const decisionOf = (field: "start" | "finish") => {
        const evidence = change[field]; const decided = item[field];
        if (!evidence) return null; // the schedule holds the date already (kept) or the rule asks for none
        return { decision: decided ? decided.decision : "empty", date: decided ? decided.date : null, suggested: day(evidence.suggested), at: evidence.at, cells: evidence.cells, startedCells: evidence.startedCells, undatedCells: evidence.undatedCells };
      };
      return [{ change, was, after, decisions: { start: decisionOf("start"), finish: decisionOf("finish") } }];
    });
    if (!writes.length) return { updated: 0, auditId: null };
    const written = await bulkUpdate(tx as unknown as Parameters<typeof bulkUpdate>[0], {
      table: activities, scope: { tenantId: input.tenantId, projectId: input.projectId },
      columns: { percentComplete: activities.percentComplete, status: activities.status, actualStartAt: activities.actualStartAt, actualFinishAt: activities.actualFinishAt, remainingHours: activities.remainingHours, updatedAt: activities.updatedAt },
      rows: writes.map(write => ({ id: write.change.activityId, values: write.after })),
    });
    const auditId = randomUUID();
    await tx.insert(auditLogs).values({
      id: auditId, tenantId: input.tenantId, actorUserId: input.userId, action: APPLIED, entityType: "project", entityId: input.projectId,
      metadata: JSON.stringify({
        version: 2, updated: written,
        changes: writes.map(({ change, was, after, decisions }) => ({
          activityId: change.activityId, code: change.code,
          before: { percentComplete: was.percentComplete, status: was.status, actualStart: day(was.actualStartAt), actualFinish: day(was.actualFinishAt), actualStartAt: iso(was.actualStartAt), actualFinishAt: iso(was.actualFinishAt), remainingHours: was.remainingHours },
          after: { percentComplete: change.to, status: after.status, actualStart: day(after.actualStartAt), actualFinish: day(after.actualFinishAt), actualStartAt: iso(after.actualStartAt), actualFinishAt: iso(after.actualFinishAt), remainingHours: after.remainingHours },
          dates: decisions,
        })),
      }),
    });
    return { updated: written, auditId };
  });
}

// ---- restoring an applied update ----
type AppliedChange = { activityId: string; code: string; before: RecordedValues; after: RecordedValues };
const parse = (metadata: string | null): { changes?: AppliedChange[]; version?: number; revertOf?: string } => { try { return JSON.parse(metadata ?? "{}"); } catch { return {}; } };

/** The applied updates of the project, newest first (at most 20), each with whether it was restored already. */
export async function listScheduleWorksUpdates(input: Scope) {
  const db = await scheduleWriteGate(input);
  const rows = await db.select({ id: auditLogs.id, action: auditLogs.action, createdAt: auditLogs.createdAt, metadata: auditLogs.metadata, actorUserId: auditLogs.actorUserId })
    .from(auditLogs).where(and(eq(auditLogs.tenantId, input.tenantId), eq(auditLogs.entityType, "project"), eq(auditLogs.entityId, input.projectId), inArray(auditLogs.action, [APPLIED, REVERTED])))
    .orderBy(desc(auditLogs.createdAt)).limit(200);
  const revertedBy = new Map<string, { id: string; at: Date }>();
  for (const row of rows) if (row.action === REVERTED) { const of = parse(row.metadata).revertOf; if (of) revertedBy.set(of, { id: row.id, at: row.createdAt }); }
  return {
    updates: rows.filter(row => row.action === APPLIED).slice(0, 20).map(row => {
      const meta = parse(row.metadata); const reverted = revertedBy.get(row.id);
      return { auditId: row.id, appliedAt: row.createdAt.toISOString(), activities: meta.changes?.length ?? 0, version: meta.version ?? 1, mine: row.actorUserId === input.userId, revertedAt: reverted ? reverted.at.toISOString() : null };
    }),
  };
}

async function revertPlan(db: Reader, input: Scope & { auditId: string }, forUpdate = false) {
  const [row] = await db.select({ id: auditLogs.id, metadata: auditLogs.metadata, createdAt: auditLogs.createdAt })
    .from(auditLogs).where(and(eq(auditLogs.id, input.auditId), eq(auditLogs.tenantId, input.tenantId), eq(auditLogs.entityType, "project"), eq(auditLogs.entityId, input.projectId), eq(auditLogs.action, APPLIED))).limit(1);
  if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_SCHEDULE_WORKS_UPDATE_NOT_FOUND" });
  // read in the app, not cast in SQL: another audit row's metadata need not be JSON
  const reverts = await db.select({ id: auditLogs.id, metadata: auditLogs.metadata }).from(auditLogs)
    .where(and(eq(auditLogs.tenantId, input.tenantId), eq(auditLogs.entityType, "project"), eq(auditLogs.entityId, input.projectId), eq(auditLogs.action, REVERTED)));
  const reverted = reverts.find(revert => parse(revert.metadata).revertOf === input.auditId);
  const recorded = parse(row.metadata).changes ?? [];
  const ids = recorded.map(change => change.activityId);
  const stored = ids.length ? await (forUpdate
    ? db.select({ id: activities.id, name: activities.name, percentComplete: activities.percentComplete, status: activities.status, actualStartAt: activities.actualStartAt, actualFinishAt: activities.actualFinishAt, remainingHours: activities.remainingHours }).from(activities).where(and(mine(activities, input), inArray(activities.id, ids))).for("update")
    : db.select({ id: activities.id, name: activities.name, percentComplete: activities.percentComplete, status: activities.status, actualStartAt: activities.actualStartAt, actualFinishAt: activities.actualFinishAt, remainingHours: activities.remainingHours }).from(activities).where(and(mine(activities, input), inArray(activities.id, ids)))) : [];
  const storedOf = new Map(stored.map(activity => [activity.id, { ...activity, percentComplete: activity.percentComplete === null ? null : Number(activity.percentComplete) }]));
  const rows = recorded.map(change => {
    const now = storedOf.get(change.activityId) ?? null;
    const verdict = planRevertActivity(now, change.before, change.after);
    return { activityId: change.activityId, code: change.code, name: now?.name ?? null, current: now, before: change.before, verdict };
  });
  return { appliedAt: row.createdAt, revertedAuditId: reverted?.id ?? null, rows };
}
const valuesOut = (values: { percentComplete: number | null; status: string; actualStartAt: Date | null; actualFinishAt: Date | null; remainingHours: string | null } | null) =>
  values ? { percentComplete: values.percentComplete, status: values.status, actualStart: day(values.actualStartAt), actualFinish: day(values.actualFinishAt), remainingHours: values.remainingHours === null ? null : Number(values.remainingHours) } : null;

/** What restoring an applied update would write, activity by activity: the current values, the values restored, or why an activity is refused. Writes nothing. */
export async function previewScheduleWorksRevert(input: Scope & { auditId: string }) {
  const db = await scheduleWriteGate(input);
  const plan = await revertPlan(db, input);
  return {
    auditId: input.auditId, appliedAt: plan.appliedAt.toISOString(), alreadyReverted: plan.revertedAuditId !== null,
    restorable: plan.rows.filter(row => row.verdict.ok).length, refused: plan.rows.filter(row => !row.verdict.ok).length,
    activities: plan.rows.map(row => ({
      activityId: row.activityId, code: row.code, name: row.name, current: valuesOut(row.current),
      restoreTo: row.verdict.ok ? valuesOut(row.verdict.values) : null,
      refused: row.verdict.ok ? null : { reason: row.verdict.reason, fields: row.verdict.fields ?? [] },
    })),
  };
}

/**
 * The restore: inside one transaction under the project's lock, the activities that still hold what the update wrote go back to their `before`; the others
 * are refused by name and left as they are. Refused whole when the update was restored already, when nothing can be restored, or when the activities to
 * restore are not the ones previewed (something changed since the preview). One audit row naming the update restored, each activity restored (from → to)
 * and each refused with its reason.
 */
export async function revertScheduleWorksUpdate(input: Scope & { auditId: string; expected: string[] }) {
  const db = await scheduleWriteGate(input);
  return db.transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`schedule-works-update:${input.projectId}`}))`);
    const plan = await revertPlan(tx as unknown as Reader, input, true);
    if (plan.revertedAuditId) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_SCHEDULE_WORKS_ALREADY_REVERTED" });
    const restorable = plan.rows.filter(row => row.verdict.ok);
    if (!restorable.length) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_SCHEDULE_WORKS_REVERT_NOTHING" });
    const want = new Set(input.expected);
    if (want.size !== restorable.length || restorable.some(row => !want.has(row.activityId))) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_SCHEDULE_WORKS_REVERT_CHANGED" });
    const now = new Date();
    const written = await bulkUpdate(tx as unknown as Parameters<typeof bulkUpdate>[0], {
      table: activities, scope: { tenantId: input.tenantId, projectId: input.projectId },
      columns: { percentComplete: activities.percentComplete, status: activities.status, actualStartAt: activities.actualStartAt, actualFinishAt: activities.actualFinishAt, remainingHours: activities.remainingHours, updatedAt: activities.updatedAt },
      rows: restorable.map(row => {
        const values = (row.verdict as { ok: true; values: { percentComplete: number | null; status: string; actualStartAt: Date | null; actualFinishAt: Date | null; remainingHours: string | null } }).values;
        return { id: row.activityId, values: { percentComplete: values.percentComplete === null ? null : String(values.percentComplete), status: values.status, actualStartAt: values.actualStartAt, actualFinishAt: values.actualFinishAt, remainingHours: values.remainingHours, updatedAt: now } };
      }),
    });
    const auditId = randomUUID();
    await tx.insert(auditLogs).values({
      id: auditId, tenantId: input.tenantId, actorUserId: input.userId, action: REVERTED, entityType: "project", entityId: input.projectId,
      metadata: JSON.stringify({
        revertOf: input.auditId, restored: written,
        changes: restorable.map(row => ({ activityId: row.activityId, code: row.code, from: valuesOut(row.current), to: valuesOut((row.verdict as { ok: true; values: Parameters<typeof valuesOut>[0] }).values) })),
        refused: plan.rows.filter(row => !row.verdict.ok).map(row => ({ activityId: row.activityId, code: row.code, ...(row.verdict as { ok: false; reason: string; fields?: string[] }) })),
      }),
    });
    return { restored: written, refused: plan.rows.length - restorable.length, auditId };
  });
}
