// Q-88: the live P6 schedule's activities linked to the weights file — their weight items (and so the sections) and the villas they cover — and, at the data
// date, each linked activity's planned, actual and variance, rolled up by section and by villa (server/domain/scheduleActivityPlan.ts decides). Read with
// project.pmc.read and saved with project.pmc.manage (pmcGate: the PMC feature, the subscription and the project scope); every query by tenant and project;
// the save and its audit row (before and after for each activity) in one transaction, under a lock on the project.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import {
  activities, auditLogs, pmcActivityDefinitions, pmcActivityGroups, pmcBlocks, pmcScheduleActivityLinks, pmcStatusFactors, pmcUnitActivityProgress, pmcUnits, pmcZones,
  scheduleSnapshotActivities, scheduleSnapshots, wbsItems,
} from "../drizzle/schema";
import {
  computeActivityPlan, suggestActivityLinks, validateActivityLinks,
  type ActivityLink, type LinkScope, type PlanActivity, type PlanDefinition, type PlanUnit,
} from "./domain/scheduleActivityPlan";
import { effectiveStatusFactors, type PmcUnitActivityStatus } from "./domain/pmc";
import { pmcGate, type Db, type Scope } from "./wo22Shared";
import { loadWorkingCalendars } from "./scheduleCalendarLoad";
import { scheduleClockOf } from "./domain/plannedValue";

const mine = <T extends { tenantId: unknown; projectId: unknown }>(table: T, scope: Scope) => and(eq(table.tenantId as never, scope.tenantId), eq(table.projectId as never, scope.projectId));

type Reader = Pick<Db, "select">;

export async function savedActivityLinks(db: Reader, scope: Scope): Promise<ActivityLink[]> {
  const rows = await db.select({ activityId: pmcScheduleActivityLinks.activityId, itemCodesJson: pmcScheduleActivityLinks.itemCodesJson, scope: pmcScheduleActivityLinks.scope, scopeValuesJson: pmcScheduleActivityLinks.scopeValuesJson, suggestedScore: pmcScheduleActivityLinks.suggestedScore })
    .from(pmcScheduleActivityLinks).where(mine(pmcScheduleActivityLinks, scope));
  return rows.map(row => ({ activityId: row.activityId, itemCodes: JSON.parse(row.itemCodesJson) as string[], scope: row.scope as LinkScope, scopeValues: JSON.parse(row.scopeValuesJson) as string[], suggestedScore: row.suggestedScore === null ? null : Number(row.suggestedScore) }));
}

/** The schedule (with each activity's baseline dates and WBS path), the weight items, the villas with their block and zone, the groups — by tenant and project. */
async function loadPlanInputs(db: Reader, scope: Scope) {
  const [current, wbs, definitions, units, groups, snapshots, baseline] = await Promise.all([
    db.select({ id: activities.id, code: activities.code, name: activities.name, wbsItemId: activities.wbsItemId, plannedStartAt: activities.plannedStartAt, plannedFinishAt: activities.plannedFinishAt, calendarId: activities.calendarId })
      .from(activities).where(mine(activities, scope)).orderBy(asc(activities.plannedStartAt), asc(activities.code)),
    db.select({ id: wbsItems.id, parentId: wbsItems.parentId, name: wbsItems.name }).from(wbsItems).where(mine(wbsItems, scope)),
    db.select({ id: pmcActivityDefinitions.id, code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name, nameEn: pmcActivityDefinitions.nameEn, groupId: pmcActivityDefinitions.groupId, modelCode: pmcActivityDefinitions.modelCode, weightPercent: pmcActivityDefinitions.weightPercent })
      .from(pmcActivityDefinitions).where(mine(pmcActivityDefinitions, scope)),
    db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, modelCode: pmcUnits.modelCode, blockCode: pmcBlocks.code, zoneCode: pmcZones.code })
      .from(pmcUnits)
      .innerJoin(pmcBlocks, and(eq(pmcBlocks.id, pmcUnits.blockId), eq(pmcBlocks.tenantId, pmcUnits.tenantId)))
      .innerJoin(pmcZones, and(eq(pmcZones.id, pmcBlocks.zoneId), eq(pmcZones.tenantId, pmcBlocks.tenantId)))
      .where(mine(pmcUnits, scope)),
    db.select({ id: pmcActivityGroups.id, code: pmcActivityGroups.code, name: pmcActivityGroups.name }).from(pmcActivityGroups).where(mine(pmcActivityGroups, scope)),
    db.select({ dataDate: scheduleSnapshots.dataDate }).from(scheduleSnapshots).where(and(mine(scheduleSnapshots, scope), ne(scheduleSnapshots.source, "p6_update_before"))).orderBy(desc(scheduleSnapshots.createdAt)).limit(1),
    db.select({ id: scheduleSnapshots.id }).from(scheduleSnapshots).where(and(mine(scheduleSnapshots, scope), eq(scheduleSnapshots.isBaseline, true))).limit(1),
  ]);
  const base = baseline[0]
    ? new Map((await db.select({ activityId: scheduleSnapshotActivities.activityId, plannedStartAt: scheduleSnapshotActivities.plannedStartAt, plannedFinishAt: scheduleSnapshotActivities.plannedFinishAt })
        .from(scheduleSnapshotActivities).where(and(mine(scheduleSnapshotActivities, scope), eq(scheduleSnapshotActivities.snapshotId, baseline[0].id)))).map(row => [row.activityId, row]))
    : new Map<string, { plannedStartAt: Date | null; plannedFinishAt: Date | null }>();
  // owner's order 16-12: the planned share at the data date over the working time of each activity's P6 calendar (server/domain/plannedValue.ts)
  const calendars = await loadWorkingCalendars(db, scope.tenantId, [scope.projectId]);
  const wbsById = new Map(wbs.map(item => [item.id, item]));
  const pathOf = (id: string | null) => { const names: string[] = []; let at = id ? wbsById.get(id) : undefined; for (let guard = 0; at && guard < 30; guard += 1) { names.unshift(at.name); at = at.parentId ? wbsById.get(at.parentId) : undefined; } return names.join(" / "); };
  const planActivities: PlanActivity[] = current.map(row => {
    const was = base.get(row.id);
    return { id: row.id, code: row.code, name: row.name, wbsPath: pathOf(row.wbsItemId), baselineStart: was?.plannedStartAt ?? null, baselineFinish: was?.plannedFinishAt ?? null, plannedStart: row.plannedStartAt, plannedFinish: row.plannedFinishAt, calendar: row.calendarId ? calendars.get(row.calendarId) ?? null : null };
  });
  const planDefinitions: PlanDefinition[] = definitions.map(row => ({ ...row, weightPercent: Number(row.weightPercent) }));
  const planUnits: PlanUnit[] = units.map(row => ({ ...row, unitNumber: Number(row.unitNumber) }));
  return { activities: planActivities, definitions: planDefinitions, units: planUnits, groups, dataDate: snapshots[0]?.dataDate ?? null, hasBaseline: Boolean(baseline[0]) };
}

export async function getScheduleActivityPlan(input: Scope) {
  const db = await pmcGate(input, "project.pmc.read");
  const loaded = await loadPlanInputs(db, input);
  const links = await savedActivityLinks(db, input);
  const at = loaded.dataDate ?? scheduleClockOf(new Date()); // a data date is on the schedule's clock; the real now is moved to it
  // only the cells of the linked items are read, in batches of 500 — not every cell of the project
  const linkedCodes = new Set(links.flatMap(link => link.itemCodes.map(code => code.trim().toUpperCase())));
  const neededIds = loaded.definitions.filter(definition => linkedCodes.has(definition.code.trim().toUpperCase())).map(definition => definition.id);
  const cells: Array<{ unitId: string; activityDefinitionId: string; status: string }> = [];
  for (let index = 0; index < neededIds.length; index += 500) {
    cells.push(...await db.select({ unitId: pmcUnitActivityProgress.unitId, activityDefinitionId: pmcUnitActivityProgress.activityDefinitionId, status: pmcUnitActivityProgress.status }).from(pmcUnitActivityProgress)
      .where(and(mine(pmcUnitActivityProgress, input), inArray(pmcUnitActivityProgress.activityDefinitionId, neededIds.slice(index, index + 500)))));
  }
  const factorRows = await db.select({ status: pmcStatusFactors.status, factor: pmcStatusFactors.factor }).from(pmcStatusFactors).where(mine(pmcStatusFactors, input));
  const plan = computeActivityPlan({
    activities: loaded.activities, links, definitions: loaded.definitions, units: loaded.units,
    statusOf: new Map(cells.map(cell => [`${cell.unitId}:${cell.activityDefinitionId}`, cell.status])),
    factors: effectiveStatusFactors(factorRows as Array<{ status: PmcUnitActivityStatus; factor: string }>), at,
  });
  const linkOf = new Map(links.map(link => [link.activityId, link]));
  const suggestions = new Map(suggestActivityLinks(loaded.activities.filter(activity => !linkOf.has(activity.id)), loaded.definitions, loaded.units).map(item => [item.activityId, item]));
  const rowOf = new Map(plan.rows.map(row => [row.activityId, row]));
  const groupOf = new Map(loaded.groups.map(group => [group.id, group]));
  const items = new Map<string, { code: string; name: string; groupCode: string }>();
  for (const definition of loaded.definitions) if (!items.has(definition.code)) items.set(definition.code, { code: definition.code, name: definition.name, groupCode: groupOf.get(definition.groupId)?.code ?? "" });
  return {
    dataDate: loaded.dataDate, hasBaseline: loaded.hasBaseline,
    activities: loaded.activities.map(activity => {
      const row = rowOf.get(activity.id)!;
      return {
        id: activity.id, code: activity.code, name: activity.name,
        link: linkOf.get(activity.id) ?? null, suggestion: suggestions.get(activity.id) ?? null,
        planned: row.planned, actual: row.actual, variance: row.variance, reason: row.reason, dateSource: row.dateSource, units: row.units, weight: row.weight,
        sectionCodes: row.groupIds.map(id => groupOf.get(id)?.code ?? id).sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
      };
    }),
    sections: plan.sections.map(row => ({ ...row, code: groupOf.get(row.key)?.code ?? row.key, name: groupOf.get(row.key)?.name ?? "" })).sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true })),
    villas: plan.villas,
    overlaps: plan.overlaps,
    coverage: { ...plan.coverage, overlapPairs: plan.coverage.overlapPairs.map(pair => ({ ...pair, codes: pair.activityIds.map(id => loaded.activities.find(activity => activity.id === id)?.code ?? id) })) },
    // the planned-against-actual figure of the LINKED scope only — never the project's (coverage.percent says how much of the project it is)
    linkedScope: plan.linkedScope,
    // the planned figure is a linear estimate between the baseline dates (no time-phased baseline is imported); said on the screen in these words
    plannedMethod: loaded.hasBaseline ? "baseline_linear" as const : "current_linear" as const,
    readiness: plan.readiness,
    items: Array.from(items.values()).sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true })),
    zones: Array.from(new Set(loaded.units.map(unit => unit.zoneCode))).sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
    blocks: Array.from(new Set(loaded.units.map(unit => unit.blockCode))).sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
  };
}

/**
 * A person's links for some activities: each replaces that activity's link (no item codes removes it). Refused whole, before anything is written, when an
 * activity is not this project's, an item is not in its weights file, or a zone, block or villa does not exist. Whether a link is the platform's
 * suggestion is decided here, not taken from the request. Two saves of one project wait for each other, and «before» is read inside the transaction.
 */
export async function saveScheduleActivityLinks(input: Scope & { links: Array<{ activityId: string; itemCodes: string[]; scope: LinkScope; scopeValues: string[] }> }) {
  const db = await pmcGate(input, "project.pmc.manage");
  const loaded = await loadPlanInputs(db, input);
  return writeActivityLinks(db, input, loaded, input.links);
}

/**
 * «Accept every suggestion» (owner's order 18-12): the server takes the suggestions itself, for the activities not linked yet, and saves only those
 * whose block scope was verified against the register. A suggestion carrying a review reason (BLOCK_NOT_IN_REGISTER, BLOCK_SCOPE_AMBIGUOUS) is
 * skipped and returned by name; a person may still save it one by one after review (saveScheduleActivityLinks).
 */
export async function acceptScheduleActivitySuggestions(input: Scope) {
  const db = await pmcGate(input, "project.pmc.manage");
  const loaded = await loadPlanInputs(db, input);
  const linked = new Set((await savedActivityLinks(db, input)).map(link => link.activityId));
  const suggestions = suggestActivityLinks(loaded.activities.filter(activity => !linked.has(activity.id)), loaded.definitions, loaded.units);
  const codeOf = new Map(loaded.activities.map(activity => [activity.id, activity.code]));
  const skipped = suggestions.filter(item => item.review).map(item => ({ activityId: item.activityId, code: codeOf.get(item.activityId) ?? "", reason: item.review!.reason, values: item.review!.values }));
  const accepted = suggestions.filter(item => !item.review);
  if (!accepted.length) return { saved: 0, removed: 0, skipped };
  const result = await writeActivityLinks(db, input, loaded, accepted.map(item => ({ activityId: item.activityId, itemCodes: item.itemCodes, scope: item.scope, scopeValues: item.scopeValues })));
  return { ...result, skipped };
}

async function writeActivityLinks(db: Db, input: Scope, loaded: Awaited<ReturnType<typeof loadPlanInputs>>, requested: Array<{ activityId: string; itemCodes: string[]; scope: LinkScope; scopeValues: string[] }>) {
  const clean = (list: string[]) => Array.from(new Set(list.map(value => value.trim()).filter(Boolean)));
  const offered = new Map(suggestActivityLinks(loaded.activities, loaded.definitions, loaded.units).map(item => [item.activityId, item]));
  const links: ActivityLink[] = requested.map(link => {
    const itemCodes = clean(link.itemCodes); const scopeValues = link.scope === "all" ? [] : clean(link.scopeValues);
    const suggestion = offered.get(link.activityId);
    const same = (a: string[], b: string[]) => a.length === b.length && a.every((value, index) => value === b[index]);
    const isSuggestion = Boolean(suggestion) && link.scope === suggestion!.scope && same(itemCodes, suggestion!.itemCodes) && same(scopeValues, suggestion!.scopeValues);
    return { activityId: link.activityId, itemCodes, scope: link.scope, scopeValues, suggestedScore: isSuggestion ? suggestion!.score : null };
  });
  const issues = validateActivityLinks(links, { activityIds: new Set(loaded.activities.map(activity => activity.id)), definitions: loaded.definitions, units: loaded.units });
  if (issues.length) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_PMC_ACTIVITY_LINK_INVALID", cause: { issues } });
  let saved = 0; let removed = 0;
  await db.transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`pmc-activity-links:${input.projectId}`}))`);
    const before = new Map((await savedActivityLinks(tx, input)).map(link => [link.activityId, link]));
    for (const link of links) {
      await tx.delete(pmcScheduleActivityLinks).where(and(mine(pmcScheduleActivityLinks, input), eq(pmcScheduleActivityLinks.activityId, link.activityId)));
      if (!link.itemCodes.length) { if (before.has(link.activityId)) removed += 1; continue; }
      await tx.insert(pmcScheduleActivityLinks).values({
        id: randomUUID(), tenantId: input.tenantId, projectId: input.projectId, activityId: link.activityId, itemCodesJson: JSON.stringify(link.itemCodes), scope: link.scope,
        scopeValuesJson: JSON.stringify(link.scopeValues), suggestedScore: link.suggestedScore === null ? null : String(link.suggestedScore), updatedByUserId: input.userId,
      });
      saved += 1;
    }
    await tx.insert(auditLogs).values({
      id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "pmc.schedule_activity_links_saved", entityType: "project", entityId: input.projectId,
      metadata: JSON.stringify({ saved, removed, changes: links.map(link => { const old = before.get(link.activityId); return { activityId: link.activityId, before: old ? { itemCodes: old.itemCodes, scope: old.scope, scopeValues: old.scopeValues } : null, after: link.itemCodes.length ? { itemCodes: link.itemCodes, scope: link.scope, scopeValues: link.scopeValues, suggested: link.suggestedScore !== null } : null }; }) }),
    });
  });
  return { saved, removed };
}
