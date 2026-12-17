// The owner's order 17-12: the P6 schedule follows the works. Each activity linked to weight items and a villa scope (Q-88's link,
// pmc_schedule_activity_links, saved with schedule.saveActivityLinks) takes its progress from the villas' cells (server/domain/scheduleFromWorks.ts), and
// «update the schedule from the works» writes that progress into the activities: a preview first (schedule.worksUpdatePreview: activity, current %,
// computed %, change; nothing written), then the confirm (schedule.applyWorksUpdate) of exactly what was previewed.
// Who: the schedule's managers (project.schedule.manage or project.manage) on the project, under the PMC feature of the subscription. Every query by
// company and project; the write, re-computed inside its transaction under a lock on the project, and refused whole when the works moved since the
// preview; one audit row per batch with each activity's before and after.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { activities, auditLogs, pmcActivityDefinitions, pmcBlocks, pmcStatusFactors, pmcUnitActivityProgress, pmcUnits, pmcZones } from "../drizzle/schema";
import { assertProjectWithinTenant, assertTenantFeatureAccess, ensureDefaultCommercialCatalog, getDb } from "./db";
import { effectiveStatusFactors, type PmcUnitActivityStatus } from "./domain/pmc";
import { computeLinkedProgress, planWorksUpdate, type ScheduleActivityState, type WorksCell } from "./domain/scheduleFromWorks";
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
    db.select({ id: pmcActivityDefinitions.id, code: pmcActivityDefinitions.code, modelCode: pmcActivityDefinitions.modelCode, weightPercent: pmcActivityDefinitions.weightPercent, groupId: pmcActivityDefinitions.groupId })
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

const day = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : null);

/** The preview: what «update the schedule from the works» would write, activity by activity. Writes nothing. */
export async function previewScheduleWorksUpdate(input: Scope) {
  const db = await scheduleWriteGate(input);
  const { changes, summary, linkedActivities } = await plan(db, input);
  return { linkedActivities, summary, changes: changes.map(change => ({ ...change, actualStartTo: day(change.actualStartTo), actualFinishTo: day(change.actualFinishTo) })) };
}

/**
 * The confirm: writes the previewed percent, status and (where the rule gives one) the actual dates of the activities named. Re-computed inside the
 * transaction: when an activity named is no longer to be updated, or its computed percent is not the one previewed (the works changed since), the whole
 * update is refused and nothing is written.
 */
export async function applyScheduleWorksUpdate(input: Scope & { expected: Array<{ activityId: string; to: number }> }) {
  const db = await scheduleWriteGate(input);
  return db.transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`schedule-works-update:${input.projectId}`}))`);
    const current = await plan(tx as unknown as Reader, input, true);
    const applicable = new Map(current.changes.filter(change => change.skip === null).map(change => [change.activityId, change]));
    const expected = Array.from(new Map(input.expected.map(item => [item.activityId, item])).values());
    const stale = expected.filter(item => { const change = applicable.get(item.activityId); return !change || Math.abs(change.to - item.to) >= 0.005; });
    if (stale.length) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_SCHEDULE_WORKS_CHANGED", cause: { activityIds: stale.map(item => item.activityId).slice(0, 50) } });
    const storedOf = new Map(current.stored.map(row => [row.id, row]));
    const now = new Date();
    const writes = expected.map(item => {
      const change = applicable.get(item.activityId)!; const was = storedOf.get(item.activityId)!;
      return {
        change, was,
        after: {
          percentComplete: String(change.to), status: change.statusTo,
          actualStartAt: change.actualStartTo ?? was.actualStartAt, actualFinishAt: change.actualFinishTo ?? was.actualFinishAt,
          remainingHours: change.statusTo === "completed" ? "0" : was.remainingHours, updatedAt: now,
        },
      };
    });
    const written = await bulkUpdate(tx as unknown as Parameters<typeof bulkUpdate>[0], {
      table: activities, scope: { tenantId: input.tenantId, projectId: input.projectId },
      columns: { percentComplete: activities.percentComplete, status: activities.status, actualStartAt: activities.actualStartAt, actualFinishAt: activities.actualFinishAt, remainingHours: activities.remainingHours, updatedAt: activities.updatedAt },
      rows: writes.map(write => ({ id: write.change.activityId, values: write.after })),
    });
    await tx.insert(auditLogs).values({
      id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "schedule.works_update_applied", entityType: "project", entityId: input.projectId,
      metadata: JSON.stringify({
        updated: written,
        changes: writes.map(({ change, was, after }) => ({
          activityId: change.activityId, code: change.code,
          before: { percentComplete: was.percentComplete, status: was.status, actualStart: day(was.actualStartAt), actualFinish: day(was.actualFinishAt) },
          after: { percentComplete: change.to, status: after.status, actualStart: day(after.actualStartAt), actualFinish: day(after.actualFinishAt) },
        })),
      }),
    });
    return { updated: written };
  });
}
