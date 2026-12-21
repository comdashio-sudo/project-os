// Q-4: the site engineer's progress update on the WEIGHTS table (the catalogue the progress is computed from): one activity (by its code, so one choice covers every
// model that has it), several villas (a list, a range «268-272», or a whole block), one status (not started / in progress / complete) and its date, saved once.
// Everything is checked before anything is written, and the whole entry is refused, villa by villa, when one villa is wrong (unknown, or its model has no such
// activity), the date is in the future, or a field is missing. The cells are written by applyCellStatuses — the single cell's write for many cells, with its history row
// (from, to, who, when) and its audit row — all in ONE transaction; the villa's and the project's progress are then read from the weights and returned.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { auditLogs, masterPlanDrawingLinks, masterPlanDrawingPolygons, masterPlanDrawings, pmcActivityDefinitions, pmcActivityGroups, pmcBlocks, pmcQcReceipts, pmcUnitActivityHistory, pmcUnitActivityProgress, pmcUnits, users } from "../drizzle/schema";
import { applyCellStatuses, authorize, getPmcProgress, mine, type Scope } from "./pmcService";
import { expandVillaRange } from "./pmcSiteService";
import { siteToday, villaKey } from "./wo22Shared";
import { matchBlock } from "./domain/blockMatch";

export const PROGRESS_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "COMPLETE"] as const;
export type ProgressStatus = (typeof PROGRESS_STATUSES)[number];
export type ProgressIssue = { code: string; villa?: string; detail?: string };
// Q-60 (the owner, 26-11): no artificial cap — the whole project may be updated at once (the bound is the project's villas). Above this many villas the
// server asks for a confirmation that names the count, and writes only when the save carries that same count.
export const CONFIRM_ABOVE_VILLAS = 100;
const refuse = (issues: ProgressIssue[]) => new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_SITE_UPDATE_INVALID", cause: { issues } });

/** The activities of the weights table, once per code: its CSI section (code and name) and its weight (the same code may weigh differently per model: the
 * range is given), and the models that have it (Q-67: the screen names the chosen villas whose model has no such activity before the save). */
export async function listProgressActivities(input: Scope) {
  const db = await authorize(input, "project.pmc.read");
  const rows = await db.select({ code: pmcActivityDefinitions.code, wirCode: pmcActivityDefinitions.wirCode, name: pmcActivityDefinitions.name, nameEn: pmcActivityDefinitions.nameEn, weightPercent: pmcActivityDefinitions.weightPercent, modelCode: pmcActivityDefinitions.modelCode, sectionCode: pmcActivityGroups.code, section: pmcActivityGroups.name, sectionEn: pmcActivityGroups.nameEn })
    .from(pmcActivityDefinitions).innerJoin(pmcActivityGroups, eq(pmcActivityGroups.id, pmcActivityDefinitions.groupId)).where(and(mine(pmcActivityDefinitions, input), eq(pmcActivityGroups.tenantId, input.tenantId), eq(pmcActivityGroups.projectId, input.projectId)));
  // Q-49: with the optional English names (null when there is none), for the screens' name switch
  const byCode = new Map<string, { code: string; wirCode: string | null; name: string; nameEn: string | null; sectionCode: string; section: string; sectionEn: string | null; minWeight: number; maxWeight: number; models: string[] }>();
  for (const row of rows) {
    const weight = Number(row.weightPercent); const known = byCode.get(row.code);
    if (!known) byCode.set(row.code, { code: row.code, wirCode: row.wirCode ?? null, name: row.name, nameEn: row.nameEn, sectionCode: row.sectionCode, section: row.section, sectionEn: row.sectionEn, minWeight: weight, maxWeight: weight, models: [row.modelCode] });
    else { if (!known.wirCode && row.wirCode) known.wirCode = row.wirCode; known.minWeight = Math.min(known.minWeight, weight); known.maxWeight = Math.max(known.maxWeight, weight); if (!known.models.includes(row.modelCode)) known.models.push(row.modelCode); }
  }
  return Array.from(byCode.values()).map(item => ({ ...item, models: item.models.sort() })).sort((a, b) => a.section.localeCompare(b.section) || a.name.localeCompare(b.name));
}

/**
 * Q-67 (2)(3): what the field screens choose villas from — the project's own villas with their block, phase and model, and (for the activity chosen) each
 * villa's current status, so the screen lists the phases, blocks and villas with their counts (never a typed code) and says, before the save, which chosen
 * villas the activity does not apply to and which would move back. Read with project.pmc.read; every table filtered by the company and the project.
 */
export async function listProgressPicker(input: Scope & { activityCode?: string }) {
  const db = await authorize(input, "project.pmc.read");
  const [units, blocks] = await Promise.all([
    db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, villaLabel: pmcUnits.villaLabel, modelCode: pmcUnits.modelCode, blockId: pmcUnits.blockId, phase: pmcUnits.phase }).from(pmcUnits).where(mine(pmcUnits, input)),
    db.select({ id: pmcBlocks.id, code: pmcBlocks.code }).from(pmcBlocks).where(mine(pmcBlocks, input)),
  ]);
  const blockCode = new Map(blocks.map(block => [block.id, block.code]));
  const statusOf = new Map<string, string>();
  if (input.activityCode?.trim()) {
    const cells = await db.select({ unitId: pmcUnitActivityProgress.unitId, status: pmcUnitActivityProgress.status })
      .from(pmcUnitActivityProgress).innerJoin(pmcActivityDefinitions, eq(pmcActivityDefinitions.id, pmcUnitActivityProgress.activityDefinitionId))
      .where(and(mine(pmcUnitActivityProgress, input), eq(pmcActivityDefinitions.tenantId, input.tenantId), eq(pmcActivityDefinitions.projectId, input.projectId), eq(pmcActivityDefinitions.code, input.activityCode.trim())));
    for (const cell of cells) statusOf.set(cell.unitId, cell.status);
  }
  const villas = units.map(unit => ({ villa: villaKey(unit.villaLabel ?? unit.unitNumber), number: unit.unitNumber, block: blockCode.get(unit.blockId) ?? "", phase: unit.phase?.trim() || null, model: unit.modelCode, status: input.activityCode?.trim() ? statusOf.get(unit.id) ?? "NOT_STARTED" : null }))
    .sort((a, b) => a.number - b.number || a.villa.localeCompare(b.villa, "en", { numeric: true }));
  const count = (key: (villa: (typeof villas)[number]) => string | null) => {
    const counts = new Map<string, number>();
    for (const villa of villas) { const value = key(villa); if (value) counts.set(value, (counts.get(value) ?? 0) + 1); }
    return Array.from(counts.entries()).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })).map(([code, villas]) => ({ code, villas }));
  };
  return { villas, blocks: count(villa => villa.block || null), phases: count(villa => villa.phase), models: count(villa => villa.model) };
}

/**
 * Q-67 (6): the project's master plan as the field screens choose villas on it — the shapes of the saved drawing (#567) that are linked to a PMC villa, each
 * with its villa key; nothing when the project has no linked drawing (the screen then offers the list only). When several drawings carry links, the one with
 * the most linked villas is shown. Read with project.pmc.read; every table filtered by the company and the project. Read only.
 */
export async function listProgressMapShapes(input: Scope) {
  const db = await authorize(input, "project.pmc.read");
  const scoped = <T extends { tenantId: unknown; projectId: unknown }>(table: T) => and(eq(table.tenantId as never, input.tenantId), eq(table.projectId as never, input.projectId));
  const links = await db.select({ drawingId: masterPlanDrawingLinks.drawingId, polygonId: masterPlanDrawingLinks.polygonId, unitId: masterPlanDrawingLinks.pmcUnitId })
    .from(masterPlanDrawingLinks).innerJoin(masterPlanDrawings, and(eq(masterPlanDrawings.id, masterPlanDrawingLinks.drawingId), scoped(masterPlanDrawings)))
    .where(and(scoped(masterPlanDrawingLinks), isNotNull(masterPlanDrawingLinks.pmcUnitId)));
  if (!links.length) return { shapes: [] as Array<{ villa: string; points: Array<{ x: number; y: number }> }>, yUp: false };
  const perDrawing = new Map<string, number>();
  for (const link of links) perDrawing.set(link.drawingId, (perDrawing.get(link.drawingId) ?? 0) + 1);
  const drawingId = Array.from(perDrawing.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
  const chosen = links.filter(link => link.drawingId === drawingId);
  const [polygons, units, [drawing]] = await Promise.all([
    db.select({ id: masterPlanDrawingPolygons.id, points: masterPlanDrawingPolygons.points }).from(masterPlanDrawingPolygons).where(and(scoped(masterPlanDrawingPolygons), eq(masterPlanDrawingPolygons.drawingId, drawingId))),
    db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, villaLabel: pmcUnits.villaLabel }).from(pmcUnits).where(mine(pmcUnits, input)),
    db.select({ background: masterPlanDrawings.background }).from(masterPlanDrawings).where(and(scoped(masterPlanDrawings), eq(masterPlanDrawings.id, drawingId))).limit(1),
  ]);
  const pointsOf = new Map(polygons.map(polygon => [polygon.id, polygon.points]));
  const villaOf = new Map(units.map(unit => [unit.id, villaKey(unit.villaLabel ?? unit.unitNumber)]));
  const shapes: Array<{ villa: string; points: Array<{ x: number; y: number }> }> = [];
  for (const link of chosen) {
    const villa = villaOf.get(link.unitId!); const points = pointsOf.get(link.polygonId);
    if (!villa || !points) continue;
    try { const parsed = JSON.parse(points) as Array<{ x: number; y: number }>; if (Array.isArray(parsed) && parsed.length >= 3) shapes.push({ villa, points: parsed.map(point => ({ x: Number(point.x), y: Number(point.y) })) }); }
    catch { /* a shape that cannot be read is left off the map, never guessed */ }
  }
  // a drawing read from a picture (an image or a PDF page) has its y downwards like the screen; a DXF has it upwards (the drawing screen flips it the same way)
  return { shapes, yUp: !drawing?.background };
}

export type ProgressUpdateInput = Scope & { activityCode: string; villas?: string[]; range?: string; blockCode?: string; modelCode?: string; phase?: string; status: ProgressStatus; date: string; queuedAt?: string; confirmCount?: number };

/**
 * Q-24 (P-120): a save kept on the phone while offline carries `queuedAt` — when it was kept. When it is finally sent, any target cell written AFTER that
 * moment (by anyone) is a conflict: the save is refused whole, the villas named (SITE_CHANGED_SINCE), and nothing is written — the phone shows it and the
 * person decides, instead of an old entry silently overwriting newer work. `updated_at` is the row's write time (kept by a trigger), never the date the
 * engineer chose for the change. A save sent online carries no `queuedAt`.
 */
export async function assertCellsNotChangedSince(tx: Parameters<Parameters<Awaited<ReturnType<typeof authorize>>["transaction"]>[0]>[0], input: Scope & { queuedAt?: string },
  table: typeof pmcUnitActivityProgress | typeof pmcQcReceipts, targets: Array<{ unitId: string; villa: string; activityDefinitionId: string }>) {
  if (!input.queuedAt) return;
  const kept = new Date(input.queuedAt);
  if (Number.isNaN(kept.getTime())) throw refuse([{ code: "SITE_FIELD_MISSING", detail: "queuedAt" }]);
  // a phone clock ahead (or a made-up value) must not switch the check off (review of #407): more than five minutes in the future is refused, said as such
  if (kept.getTime() > Date.now() + 5 * 60_000) throw refuse([{ code: "SITE_CLOCK_AHEAD" }]);
  const since = kept;
  // the target cells are locked while checked and written, so a save landing between the check and the write waits (review of #407)
  const rows = await tx.select({ unitId: table.unitId, activityDefinitionId: table.activityDefinitionId, updatedAt: table.updatedAt }).from(table)
    .where(and(eq(table.tenantId, input.tenantId), eq(table.projectId, input.projectId), inArray(table.unitId, targets.map(target => target.unitId)))).for("update")
    .then(found => found.filter(row => row.updatedAt.getTime() > since.getTime()));
  const changed = new Set(rows.map(row => `${row.unitId}/${row.activityDefinitionId}`));
  const villas = targets.filter(target => changed.has(`${target.unitId}/${target.activityDefinitionId}`)).map(target => target.villa);
  if (villas.length) throw refuse(villas.map(villa => ({ code: "SITE_CHANGED_SINCE", villa })));
}

/** The checks every villa-batch shares (Q-4 progress, Q-5 QC): the fields, the date (not in the future, Riyadh's day), then the villas (a list, a range or a
 * block, never two at once) resolved against the project and the activity's models. Refused whole, villa by villa, before anything is written. */
/** QC receipts (Q-5) still write villa by villa, so they keep their cap; the progress update (Q-60) passes none. */
export const MAX_QC_VILLAS_PER_SAVE = 500;
export async function resolveVillaBatch(db: Awaited<ReturnType<typeof authorize>>, input: Scope & { activityCode: string; villas?: string[]; range?: string; blockCode?: string; modelCode?: string; phase?: string; date: string }, extra: ProgressIssue[] = [], maxVillas: number | null = MAX_QC_VILLAS_PER_SAVE) {
  const issues: ProgressIssue[] = [...extra];
  if (!input.activityCode?.trim()) issues.push({ code: "SITE_FIELD_MISSING", detail: "activity" });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? "") || Number.isNaN(Date.parse(`${input.date}T00:00:00Z`))) issues.push({ code: "SITE_FIELD_MISSING", detail: "date" });
  else if (input.date > siteToday()) issues.push({ code: "SITE_DATE_IN_FUTURE", detail: input.date });
  const chosen = [input.villas?.length ? 1 : 0, input.range ? 1 : 0, input.blockCode ? 1 : 0, input.modelCode ? 1 : 0, input.phase ? 1 : 0].reduce((a, b) => a + b, 0);
  if (chosen === 0) issues.push({ code: "SITE_FIELD_MISSING", detail: "villas" });
  else if (chosen > 1) issues.push({ code: "SITE_TARGET_AMBIGUOUS" });
  if (issues.length) throw refuse(issues);

  const [definitions, units] = await Promise.all([
    db.select({ id: pmcActivityDefinitions.id, modelCode: pmcActivityDefinitions.modelCode }).from(pmcActivityDefinitions).where(and(mine(pmcActivityDefinitions, input), eq(pmcActivityDefinitions.code, input.activityCode.trim()))),
    db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, villaLabel: pmcUnits.villaLabel, modelCode: pmcUnits.modelCode, blockId: pmcUnits.blockId, phase: pmcUnits.phase }).from(pmcUnits).where(mine(pmcUnits, input)),
  ]);
  if (!definitions.length) throw refuse([{ code: "SITE_ACTIVITY_UNKNOWN", detail: input.activityCode }]);
  const definitionByModel = new Map(definitions.map(definition => [definition.modelCode, definition.id]));
  const byVilla = new Map(units.map(unit => [villaKey(unit.villaLabel ?? unit.unitNumber), unit]));
  let wanted: string[] = [];
  if (input.villas?.length) wanted = Array.from(new Set(input.villas.flatMap(item => item.split(/[,،;\s]+/)).filter(Boolean).map(villaKey)));
  if (input.range) { const expanded = expandVillaRange(input.range, Array.from(byVilla.keys())); if (!expanded) issues.push({ code: "SITE_RANGE_INVALID", detail: input.range }); else if (!expanded.length) issues.push({ code: "SITE_RANGE_EMPTY", detail: input.range }); else wanted = expanded; }
  if (input.blockCode) {
    const blocks = await db.select({ id: pmcBlocks.id, code: pmcBlocks.code, name: pmcBlocks.name }).from(pmcBlocks).where(mine(pmcBlocks, input));
    // Q-67 (a): «33» means «BLK 33» (domain/blockMatch.ts); two blocks for one number are refused with both, never guessed
    const found = matchBlock(blocks, input.blockCode);
    if (found.ok) wanted = units.filter(unit => unit.blockId === found.block.id).map(unit => villaKey(unit.villaLabel ?? unit.unitNumber));
    else if (found.reason === "ambiguous") issues.push({ code: "SITE_BLOCK_AMBIGUOUS", detail: found.options.join(" / ") });
    else { issues.push({ code: "SITE_BLOCK_UNKNOWN", detail: input.blockCode }); if (found.suggestion) issues.push({ code: "SITE_BLOCK_DID_YOU_MEAN", detail: found.suggestion }); }
  }
  // Q-60: every villa of one model (the owner chooses «all of model C»); an unknown model is said by name
  // Q-60 batch 2c: every villa of one construction phase (PH1–PH4, from the villa register); an unknown phase is said by name
  if (input.phase) {
    const wantedPhase = input.phase.trim().toLowerCase();
    const ofPhase = units.filter(unit => (unit.phase ?? "").trim().toLowerCase() === wantedPhase);
    if (!ofPhase.length) issues.push({ code: "SITE_PHASE_UNKNOWN", detail: input.phase });
    else wanted = ofPhase.map(unit => villaKey(unit.villaLabel ?? unit.unitNumber));
  }
  if (input.modelCode) {
    const ofModel = units.filter(unit => unit.modelCode === input.modelCode!.trim());
    if (!ofModel.length) issues.push({ code: "SITE_MODEL_UNKNOWN", detail: input.modelCode });
    else wanted = ofModel.map(unit => villaKey(unit.villaLabel ?? unit.unitNumber));
  }
  if (maxVillas !== null && wanted.length > maxVillas) issues.push({ code: "SITE_TOO_MANY_VILLAS", detail: String(maxVillas) });
  const targets: Array<{ unitId: string; villa: string; activityDefinitionId: string }> = [];
  for (const villa of wanted) {
    const unit = byVilla.get(villa);
    if (!unit) { issues.push({ code: "SITE_VILLA_UNKNOWN", villa }); continue; }
    const activityDefinitionId = definitionByModel.get(unit.modelCode);
    if (!activityDefinitionId) { issues.push({ code: "SITE_ACTIVITY_NOT_FOR_TYPE", villa, detail: unit.modelCode }); continue; }
    targets.push({ unitId: unit.id, villa, activityDefinitionId });
  }
  if (issues.length || !targets.length) throw refuse(issues.length ? issues : [{ code: "SITE_FIELD_MISSING", detail: "villas" }]);
  return targets;
}

export async function updatePmcProgress(input: ProgressUpdateInput) {
  const db = await authorize(input, "project.pmc.update");
  const targets = await resolveVillaBatch(db, input, PROGRESS_STATUSES.includes(input.status) ? [] : [{ code: "SITE_FIELD_MISSING", detail: "status" }], null);

  // the date the engineer chose is the moment of the change (noon of that day in Riyadh; today keeps the real time)
  const changedAt = input.date === siteToday() ? new Date() : new Date(`${input.date}T09:00:00Z`);
  // Q-60: above CONFIRM_ABOVE_VILLAS the save is written only when it carries the count the person confirmed — the screen shows «N villas» first
  if (targets.length > CONFIRM_ABOVE_VILLAS && input.confirmCount !== targets.length) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_SITE_UPDATE_CONFIRM_COUNT", cause: { issues: [{ code: "SITE_CONFIRM_COUNT", detail: String(targets.length) }] } });
  const batchId = randomUUID();
  const result = await db.transaction(async tx => {
    await assertCellsNotChangedSince(tx, input, pmcUnitActivityProgress, targets);
    const cells = await applyCellStatuses(tx, { ...input, status: input.status, note: `batch ${batchId}` }, targets, changedAt);
    const changed = cells.changed; const warnings = new Set<string>(cells.warnings.map(warning => warning.code));
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "pmc.progress_batch_updated", entityType: "project", entityId: input.projectId, metadata: JSON.stringify({ batchId, activityCode: input.activityCode, status: input.status, date: input.date, villas: targets.length, changed }) });
    return { changed, unchanged: targets.length - changed, warnings: Array.from(warnings) };
  });
  const progress = await getPmcProgress(input);
  const percentByUnit = new Map(progress.units.map(unit => [unit.unitId, unit.progressPercent]));
  return { ...result, batchId, projectProgressPercent: progress.projectProgressPercent, villas: targets.map(target => ({ villa: target.villa, progressPercent: percentByUnit.get(target.unitId) ?? null })) };
}

/** The latest changes (who, when, from → to), newest first; for one villa when asked. */
export async function listPmcProgressHistory(input: Scope & { villa?: string; limit?: number }) {
  const db = await authorize(input, "project.pmc.read");
  let unitIds: string[] | null = null;
  if (input.villa) {
    const units = await db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, villaLabel: pmcUnits.villaLabel }).from(pmcUnits).where(mine(pmcUnits, input));
    unitIds = units.filter(unit => villaKey(unit.villaLabel ?? unit.unitNumber) === villaKey(input.villa)).map(unit => unit.id);
    if (!unitIds.length) return [];
  }
  const where = and(mine(pmcUnitActivityHistory, input), unitIds ? inArray(pmcUnitActivityProgress.unitId, unitIds) : undefined);
  return db.select({ at: pmcUnitActivityHistory.changedAt, from: pmcUnitActivityHistory.fromStatus, to: pmcUnitActivityHistory.toStatus, by: users.name, unitNumber: pmcUnits.unitNumber, villaLabel: pmcUnits.villaLabel, activityCode: pmcActivityDefinitions.code, activityName: pmcActivityDefinitions.name })
    .from(pmcUnitActivityHistory)
    .innerJoin(pmcUnitActivityProgress, eq(pmcUnitActivityProgress.id, pmcUnitActivityHistory.unitActivityProgressId))
    .innerJoin(pmcUnits, eq(pmcUnits.id, pmcUnitActivityProgress.unitId))
    .innerJoin(pmcActivityDefinitions, eq(pmcActivityDefinitions.id, pmcUnitActivityProgress.activityDefinitionId))
    .leftJoin(users, eq(users.id, pmcUnitActivityHistory.changedByUserId))
    .where(where).orderBy(desc(pmcUnitActivityHistory.changedAt)).limit(Math.min(Math.max(input.limit ?? 30, 1), 100));
}
