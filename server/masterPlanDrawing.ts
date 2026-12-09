// Saved Master Plan drawing (G-189): the polygons of a drawing, the links a person confirmed from a polygon to a unit, and the drawing file itself
// with its versions. Same discipline as the rest of the Master Plan: tenant, project, the licence feature and the named permission are checked before
// anything is read or written, every query filters on tenant AND project, and every write leaves an audit row in its own transaction.
// A link or an unlink is one audit row each. The automatic proposals of the matcher are never written here; only what a person confirmed.
import { createHash, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { auditLogs, masterPlans, masterPlanDrawingLinks, masterPlanDrawingPolygons, masterPlanDrawingVersions, masterPlanDrawings, masterPlanSpatialEntities, masterPlanVersions, pmcBlocks, pmcUnits } from "../drizzle/schema";
import { countPdfPages, detectDrawingKind, layoutProblem, type DrawingPolygonInput } from "./domain/masterPlanDrawing";
import { assertProjectWithinTenant, assertTenantFeatureAccess, getDb } from "./db";
import { safeUploadFileName, takeDirectUpload } from "./directUploadKeys";
import { storageDelete, storageGetSignedUrl, storagePut } from "./storage";
import { authorize as authorizePmc } from "./pmcService";
import { calibrationProblem, parseBackground, parseCalibration, type DrawingBackground, type DrawingCalibration } from "../shared/masterPlanCalibration";

type Scope = { userId: number; tenantId: string; projectId: string };
/** A stored outline's points as the same JSON a save would write, so an unchanged outline compares equal whatever the column handed back. */
function normalisedPoints(stored: unknown): string {
  try {
    const parsed = typeof stored === "string" ? JSON.parse(stored) : stored;
    return Array.isArray(parsed) ? JSON.stringify(parsed.map((point: { x: number; y: number }) => ({ x: point.x, y: point.y }))) : "";
  } catch { return ""; }
}
type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Permission = "project.read" | "project.write";

const refuse = (code: "BAD_REQUEST" | "NOT_FOUND" | "CONFLICT", message: string) => new TRPCError({ code, message });

/** The licence feature and the named permission, the tenant and the project. Returns the database to use. */
async function open(scope: Scope, permission: Permission): Promise<Db> {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  await assertTenantFeatureAccess({ userId: scope.userId, tenantId: scope.tenantId, product: "PROJECT", permission, featureCode: "MASTER_PLAN", scope: { type: "project", id: scope.projectId } });
  await assertProjectWithinTenant({ tenantId: scope.tenantId, projectId: scope.projectId });
  return db;
}

async function requireVersion(db: Db, scope: Scope, masterPlanVersionId: string) {
  const [version] = await db.select({ id: masterPlanVersions.id }).from(masterPlanVersions).where(and(eq(masterPlanVersions.id, masterPlanVersionId), eq(masterPlanVersions.tenantId, scope.tenantId), eq(masterPlanVersions.projectId, scope.projectId))).limit(1);
  if (!version) throw refuse("NOT_FOUND", "PROJECT_OS_MASTER_PLAN_VERSION_NOT_FOUND");
}

async function findDrawing(db: Db, scope: Scope, masterPlanVersionId: string) {
  const [drawing] = await db.select({ id: masterPlanDrawings.id, calibration: masterPlanDrawings.calibration, background: masterPlanDrawings.background }).from(masterPlanDrawings).where(and(eq(masterPlanDrawings.masterPlanVersionId, masterPlanVersionId), eq(masterPlanDrawings.tenantId, scope.tenantId), eq(masterPlanDrawings.projectId, scope.projectId))).limit(1);
  return drawing ?? null;
}

async function requireDrawing(db: Db, scope: Scope, masterPlanVersionId: string) {
  const drawing = await findDrawing(db, scope, masterPlanVersionId);
  if (!drawing) throw refuse("NOT_FOUND", "PROJECT_OS_MASTER_PLAN_DRAWING_NOT_FOUND");
  return drawing.id;
}

async function requirePolygon(db: Db, scope: Scope, drawingId: string, polygonId: string) {
  const [polygon] = await db.select({ id: masterPlanDrawingPolygons.id, ref: masterPlanDrawingPolygons.ref }).from(masterPlanDrawingPolygons).where(and(eq(masterPlanDrawingPolygons.id, polygonId), eq(masterPlanDrawingPolygons.drawingId, drawingId), eq(masterPlanDrawingPolygons.tenantId, scope.tenantId), eq(masterPlanDrawingPolygons.projectId, scope.projectId))).limit(1);
  if (!polygon) throw refuse("NOT_FOUND", "PROJECT_OS_MASTER_PLAN_DRAWING_POLYGON_NOT_FOUND");
  return polygon;
}

async function requireLink(db: Db, scope: Scope, drawingId: string, polygonId: string) {
  const [link] = await db.select({ id: masterPlanDrawingLinks.id, entityId: masterPlanDrawingLinks.entityId, pmcUnitId: masterPlanDrawingLinks.pmcUnitId }).from(masterPlanDrawingLinks).where(and(eq(masterPlanDrawingLinks.polygonId, polygonId), eq(masterPlanDrawingLinks.drawingId, drawingId), eq(masterPlanDrawingLinks.tenantId, scope.tenantId), eq(masterPlanDrawingLinks.projectId, scope.projectId))).limit(1);
  if (!link) throw refuse("NOT_FOUND", "PROJECT_OS_MASTER_PLAN_LINK_NOT_FOUND");
  return link;
}

/**
 * Q-62: the units a drawing of this version is linked to. A version that holds units of its own (entered on the plan, or a project from before the PMC
 * import) keeps them, so an existing drawing and its links are unchanged. A version with none takes the project's PMC villas — the ones the «villa list»
 * import writes and the site update, the colouring and the reports already use — so the villas are never entered a second time. One source per drawing.
 */
export type DrawingUnitSource = "plan" | "pmc";
async function unitSourceOf(db: Db, scope: Scope, masterPlanVersionId: string): Promise<DrawingUnitSource> {
  // a drawing already linked to PMC villas stays on them, even if units are added to the version later (its links would otherwise vanish from the screen)
  const drawing = await findDrawing(db, scope, masterPlanVersionId);
  if (drawing) {
    const [onVilla] = await db.select({ id: masterPlanDrawingLinks.id }).from(masterPlanDrawingLinks).where(and(eq(masterPlanDrawingLinks.drawingId, drawing.id), isNotNull(masterPlanDrawingLinks.pmcUnitId), eq(masterPlanDrawingLinks.tenantId, scope.tenantId), eq(masterPlanDrawingLinks.projectId, scope.projectId))).limit(1);
    if (onVilla) return "pmc";
  }
  const [own] = await db.select({ id: masterPlanSpatialEntities.id }).from(masterPlanSpatialEntities).where(and(eq(masterPlanSpatialEntities.masterPlanVersionId, masterPlanVersionId), eq(masterPlanSpatialEntities.entityType, "unit"), eq(masterPlanSpatialEntities.tenantId, scope.tenantId), eq(masterPlanSpatialEntities.projectId, scope.projectId))).limit(1);
  return own ? "plan" : "pmc";
}

/**
 * Review of #553 (D): the PMC villas are read everywhere else with project.pmc.read (and the PMC feature), so the master plan never shows or links them on
 * project.read alone — that would widen a permission. Refused here means: no villas, said so; any other failure is thrown as it is.
 */
async function mayReadVillas(scope: Scope): Promise<boolean> {
  try {
    await authorizePmc(scope, "project.pmc.read");
    return true;
  } catch (error) {
    if (error instanceof TRPCError && error.code === "FORBIDDEN") return false;
    throw error;
  }
}

/** The units the drawing screen matches shapes against, with where they come from. Read with the drawing's own permission (project.read). */
export async function listMasterPlanDrawingUnits(input: Scope & { masterPlanVersionId: string }) {
  const db = await open(input, "project.read");
  await requireVersion(db, input, input.masterPlanVersionId);
  const source = await unitSourceOf(db, input, input.masterPlanVersionId);
  if (source === "plan") {
    const rows = await db.select({ id: masterPlanSpatialEntities.id, code: masterPlanSpatialEntities.code, name: masterPlanSpatialEntities.name, status: masterPlanSpatialEntities.status, progressPercent: masterPlanSpatialEntities.progressPercent }).from(masterPlanSpatialEntities).where(and(eq(masterPlanSpatialEntities.masterPlanVersionId, input.masterPlanVersionId), eq(masterPlanSpatialEntities.entityType, "unit"), eq(masterPlanSpatialEntities.tenantId, input.tenantId), eq(masterPlanSpatialEntities.projectId, input.projectId))).orderBy(asc(masterPlanSpatialEntities.code));
    return { source, villasDenied: false, units: rows.map(row => ({ ...row, blockCode: null as string | null, modelCode: null as string | null })) };
  }
  if (!(await mayReadVillas(input))) return { source, villasDenied: true, units: [] as Array<{ id: string; code: string; name: string; status: string; progressPercent: string; blockCode: string | null; modelCode: string | null }> };
  const rows = await db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, modelCode: pmcUnits.modelCode, blockCode: pmcBlocks.code })
    .from(pmcUnits).innerJoin(pmcBlocks, and(eq(pmcBlocks.id, pmcUnits.blockId), eq(pmcBlocks.tenantId, pmcUnits.tenantId), eq(pmcBlocks.projectId, pmcUnits.projectId)))
    .where(and(eq(pmcUnits.tenantId, input.tenantId), eq(pmcUnits.projectId, input.projectId))).orderBy(asc(pmcUnits.unitNumber));
  // the villa's code on the drawing is its number (the colouring and the villa card read it the same way); its site status comes from the colouring
  return { source, villasDenied: false, units: rows.map(row => ({ id: row.id, code: String(row.unitNumber), name: String(row.unitNumber), status: "", progressPercent: "", blockCode: row.blockCode, modelCode: row.modelCode })) };
}

/**
 * Owner's order 07-12 13:02 (speed): the board's map in one request — which plan version it shows (the newest plan's newest version, the rule the
 * map used on the plan list: `latestVersionId`), and that version's units and saved layout. It was three requests one after another (the list, then
 * the two); each part keeps its own access check (the master plan's project.read, the villas' project.pmc.read). No plan, or no version: nulls.
 */
export async function getSiteMapDrawing(input: Scope) {
  const db = await open(input, "project.read");
  const [plan] = await db.select({ id: masterPlans.id }).from(masterPlans).where(and(eq(masterPlans.tenantId, input.tenantId), eq(masterPlans.projectId, input.projectId))).orderBy(desc(masterPlans.createdAt)).limit(1);
  const [version] = plan ? await db.select({ id: masterPlanVersions.id }).from(masterPlanVersions).where(and(eq(masterPlanVersions.tenantId, input.tenantId), eq(masterPlanVersions.projectId, input.projectId), eq(masterPlanVersions.masterPlanId, plan.id))).orderBy(desc(masterPlanVersions.versionNumber)).limit(1) : [];
  if (!version) return { versionId: null, units: null, layout: null };
  const scope = { ...input, masterPlanVersionId: version.id };
  const [units, layout] = await Promise.all([listMasterPlanDrawingUnits(scope), getMasterPlanDrawingLayout(scope)]);
  return { versionId: version.id, units, layout };
}

/** A unique-key clash from the database, whether the driver reports it directly or wrapped in the ORM's error. */
function isUniqueViolation(error: unknown): boolean {
  const code = (error as { code?: string }).code ?? (error as { cause?: { code?: string } }).cause?.code;
  return code === "23505";
}

const polygonView = (row: { id: string; ref: string; label: string; points: string }) => ({ id: row.id, ref: row.ref, label: row.label, points: JSON.parse(row.points) as { x: number; y: number }[] });

async function versionsOf(db: Db, scope: Scope, drawingId: string) {
  return db.select({ id: masterPlanDrawingVersions.id, versionNumber: masterPlanDrawingVersions.versionNumber, fileName: masterPlanDrawingVersions.fileName, mimeType: masterPlanDrawingVersions.mimeType, sizeBytes: masterPlanDrawingVersions.sizeBytes, pageCount: masterPlanDrawingVersions.pageCount, checksumSha256: masterPlanDrawingVersions.checksumSha256, uploadedByUserId: masterPlanDrawingVersions.uploadedByUserId, createdAt: masterPlanDrawingVersions.createdAt }).from(masterPlanDrawingVersions).where(and(eq(masterPlanDrawingVersions.drawingId, drawingId), eq(masterPlanDrawingVersions.tenantId, scope.tenantId), eq(masterPlanDrawingVersions.projectId, scope.projectId))).orderBy(desc(masterPlanDrawingVersions.versionNumber));
}

/** The saved layout of one version's drawing: its latest file version, every version, the polygons and the confirmed links. */
export async function getMasterPlanDrawingLayout(input: Scope & { masterPlanVersionId: string }) {
  const db = await open(input, "project.read");
  await requireVersion(db, input, input.masterPlanVersionId);
  const drawing = await findDrawing(db, input, input.masterPlanVersionId);
  if (!drawing) return { drawingId: null, latestVersion: null, versions: [], polygons: [], links: [], calibration: null, background: null, backgroundUrl: null };
  const [versions, polygons, links] = await Promise.all([
    versionsOf(db, input, drawing.id),
    db.select({ id: masterPlanDrawingPolygons.id, ref: masterPlanDrawingPolygons.ref, label: masterPlanDrawingPolygons.label, points: masterPlanDrawingPolygons.points }).from(masterPlanDrawingPolygons).where(and(eq(masterPlanDrawingPolygons.drawingId, drawing.id), eq(masterPlanDrawingPolygons.tenantId, input.tenantId), eq(masterPlanDrawingPolygons.projectId, input.projectId))).orderBy(asc(masterPlanDrawingPolygons.ref)),
    db.select({ polygonId: masterPlanDrawingLinks.polygonId, entityId: masterPlanDrawingLinks.entityId, pmcUnitId: masterPlanDrawingLinks.pmcUnitId, confirmedByUserId: masterPlanDrawingLinks.confirmedByUserId, confirmedAt: masterPlanDrawingLinks.confirmedAt }).from(masterPlanDrawingLinks).where(and(eq(masterPlanDrawingLinks.drawingId, drawing.id), eq(masterPlanDrawingLinks.tenantId, input.tenantId), eq(masterPlanDrawingLinks.projectId, input.projectId))),
  ]);
  const background = parseBackground(drawing.background);
  // The picture under the shapes: a short-lived link to the newest file, only for a raster drawing (a DXF is drawn from its shapes).
  const backgroundUrl = background && versions[0] ? await latestFileUrl(db, input, versions[0].id) : null;
  // unitId: the linked unit whichever its source (Q-62), the id the drawing screen holds its units by
  return { drawingId: drawing.id, latestVersion: versions[0] ?? null, versions, polygons: polygons.map(polygonView), links: links.map(link => ({ ...link, unitId: (link.entityId ?? link.pmcUnitId)! })), calibration: parseCalibration(drawing.calibration), background, backgroundUrl };
}

async function latestFileUrl(db: Db, scope: Scope, versionId: string) {
  const [row] = await db.select({ storageKey: masterPlanDrawingVersions.storageKey }).from(masterPlanDrawingVersions).where(and(eq(masterPlanDrawingVersions.id, versionId), eq(masterPlanDrawingVersions.tenantId, scope.tenantId), eq(masterPlanDrawingVersions.projectId, scope.projectId))).limit(1);
  return row ? storageGetSignedUrl(row.storageKey) : null;
}

/** Store the two-point calibration of the drawing (Q-7). Points that coincide or a distance that is not a positive number of metres are refused. */
export async function saveMasterPlanDrawingCalibration(input: Scope & { masterPlanVersionId: string; calibration: DrawingCalibration }) {
  const db = await open(input, "project.write");
  await requireVersion(db, input, input.masterPlanVersionId);
  const drawingId = await requireDrawing(db, input, input.masterPlanVersionId);
  const problem = calibrationProblem(input.calibration);
  if (problem) throw refuse("BAD_REQUEST", `PROJECT_OS_MASTER_PLAN_CALIBRATION_${problem}`);
  const calibration = { a: input.calibration.a, b: input.calibration.b, meters: input.calibration.meters };
  await db.transaction(async tx => {
    const updated = await tx.update(masterPlanDrawings).set({ calibration: JSON.stringify(calibration), updatedAt: new Date() }).where(and(eq(masterPlanDrawings.id, drawingId), eq(masterPlanDrawings.tenantId, input.tenantId), eq(masterPlanDrawings.projectId, input.projectId))).returning({ id: masterPlanDrawings.id });
    if (updated.length !== 1) throw refuse("NOT_FOUND", "PROJECT_OS_MASTER_PLAN_DRAWING_NOT_FOUND");
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "master_plans.drawing_calibrated", entityType: "master_plan_drawing", entityId: drawingId, metadata: JSON.stringify({ projectId: input.projectId, masterPlanVersionId: input.masterPlanVersionId, ...calibration }) });
  });
  return { drawingId, calibration };
}

/** Every stored version of the drawing, newest first. Nothing is ever removed. */
export async function listMasterPlanDrawingVersions(input: Scope & { masterPlanVersionId: string }) {
  const db = await open(input, "project.read");
  await requireVersion(db, input, input.masterPlanVersionId);
  const drawing = await findDrawing(db, input, input.masterPlanVersionId);
  return { drawingId: drawing?.id ?? null, versions: drawing ? await versionsOf(db, input, drawing.id) : [] };
}

/**
 * Replace the drawing's polygons with the given set. A polygon with an `id` is updated; one without is added; one that is left out is removed,
 * and a polygon that still carries a confirmed link cannot be removed (the link is unlinked first, with its own audit row).
 */
export async function saveMasterPlanDrawingLayout(input: Scope & { masterPlanVersionId: string; polygons: DrawingPolygonInput[]; background?: DrawingBackground | null }) {
  const db = await open(input, "project.write");
  await requireVersion(db, input, input.masterPlanVersionId);
  const drawingId = await requireDrawing(db, input, input.masterPlanVersionId);
  if (layoutProblem(input.polygons)) throw refuse("BAD_REQUEST", "PROJECT_OS_MASTER_PLAN_DRAWING_LAYOUT_INVALID");
  const givenIds = input.polygons.flatMap(polygon => (polygon.id === undefined ? [] : [polygon.id]));
  if (new Set(givenIds).size !== givenIds.length) throw refuse("BAD_REQUEST", "PROJECT_OS_MASTER_PLAN_DRAWING_LAYOUT_INVALID");
  const existing = await db.select({ id: masterPlanDrawingPolygons.id, ref: masterPlanDrawingPolygons.ref, points: masterPlanDrawingPolygons.points }).from(masterPlanDrawingPolygons).where(and(eq(masterPlanDrawingPolygons.drawingId, drawingId), eq(masterPlanDrawingPolygons.tenantId, input.tenantId), eq(masterPlanDrawingPolygons.projectId, input.projectId)));
  const existingIds = new Set(existing.map(row => row.id));
  for (const polygon of input.polygons) if (polygon.id !== undefined && !existingIds.has(polygon.id)) throw refuse("NOT_FOUND", "PROJECT_OS_MASTER_PLAN_DRAWING_POLYGON_NOT_FOUND");
  const keptIds = new Set(givenIds);
  const removedIds = existing.map(row => row.id).filter(id => !keptIds.has(id));
  if (removedIds.length > 0) {
    const [linked] = await db.select({ id: masterPlanDrawingLinks.id }).from(masterPlanDrawingLinks).where(and(eq(masterPlanDrawingLinks.drawingId, drawingId), eq(masterPlanDrawingLinks.tenantId, input.tenantId), eq(masterPlanDrawingLinks.projectId, input.projectId), inArray(masterPlanDrawingLinks.polygonId, removedIds))).limit(1);
    if (linked) throw refuse("CONFLICT", "PROJECT_OS_MASTER_PLAN_DRAWING_POLYGON_LINKED");
  }
  const added = input.polygons.filter(polygon => polygon.id === undefined).length;
  // Q-83 (1): which kept outlines moved (a corner, the whole outline, or a block shifted or scaled by hand), named in the save's audit row (the first 50)
  const pointsBefore = new Map(existing.map(row => [row.id, normalisedPoints(row.points)]));
  const movedRefs = input.polygons.filter(polygon => polygon.id !== undefined && pointsBefore.get(polygon.id) !== JSON.stringify(polygon.points.map(point => ({ x: point.x, y: point.y })))).map(polygon => polygon.ref);
  const updated = input.polygons.length - added;
  // Q-83 (5): a merge leaves a shape out and a split adds one: the audit row names them too (the first 50 of each)
  const addedRefs = input.polygons.filter(polygon => polygon.id === undefined).map(polygon => polygon.ref);
  const refById = new Map(existing.map(row => [row.id, row.ref]));
  const removedRefs = removedIds.map(id => refById.get(id) ?? id);
  try {
    await db.transaction(async tx => {
      // A DXF clears the raster background (null); leaving it out keeps what is stored.
      if (input.background !== undefined) await tx.update(masterPlanDrawings).set({ background: input.background ? JSON.stringify(input.background) : null, updatedAt: new Date() }).where(and(eq(masterPlanDrawings.id, drawingId), eq(masterPlanDrawings.tenantId, input.tenantId), eq(masterPlanDrawings.projectId, input.projectId)));
      if (removedIds.length > 0) await tx.delete(masterPlanDrawingPolygons).where(and(inArray(masterPlanDrawingPolygons.id, removedIds), eq(masterPlanDrawingPolygons.drawingId, drawingId), eq(masterPlanDrawingPolygons.tenantId, input.tenantId), eq(masterPlanDrawingPolygons.projectId, input.projectId)));
      for (const polygon of input.polygons) {
        if (polygon.id === undefined) continue;
        await tx.update(masterPlanDrawingPolygons).set({ ref: polygon.ref, label: polygon.label, points: JSON.stringify(polygon.points), updatedAt: new Date() }).where(and(eq(masterPlanDrawingPolygons.id, polygon.id), eq(masterPlanDrawingPolygons.drawingId, drawingId), eq(masterPlanDrawingPolygons.tenantId, input.tenantId), eq(masterPlanDrawingPolygons.projectId, input.projectId)));
      }
      for (const polygon of input.polygons) {
        if (polygon.id !== undefined) continue;
        await tx.insert(masterPlanDrawingPolygons).values({ id: randomUUID(), tenantId: input.tenantId, projectId: input.projectId, drawingId, ref: polygon.ref, label: polygon.label, points: JSON.stringify(polygon.points) });
      }
      await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "master_plans.drawing_layout_saved", entityType: "master_plan_drawing", entityId: drawingId, metadata: JSON.stringify({ projectId: input.projectId, masterPlanVersionId: input.masterPlanVersionId, polygonCount: input.polygons.length, added, updated, removed: removedIds.length, moved: movedRefs.length, movedRefs: movedRefs.slice(0, 50), addedRefs: addedRefs.slice(0, 50), removedRefs: removedRefs.slice(0, 50) }) });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw refuse("BAD_REQUEST", "PROJECT_OS_MASTER_PLAN_DRAWING_LAYOUT_INVALID");
    throw error;
  }
  const saved = await db.select({ id: masterPlanDrawingPolygons.id, ref: masterPlanDrawingPolygons.ref, label: masterPlanDrawingPolygons.label, points: masterPlanDrawingPolygons.points }).from(masterPlanDrawingPolygons).where(and(eq(masterPlanDrawingPolygons.drawingId, drawingId), eq(masterPlanDrawingPolygons.tenantId, input.tenantId), eq(masterPlanDrawingPolygons.projectId, input.projectId))).orderBy(asc(masterPlanDrawingPolygons.ref));
  return { drawingId, polygons: saved.map(polygonView) };
}

/**
 * Confirm that a polygon of the drawing is this unit. One polygon holds one unit and one unit sits on one polygon. The unit is a unit of the version
 * (`entityId`) or, for a version with none, one of the project's PMC villas (`pmcUnitId`) — whichever source the drawing uses (Q-62); the other is refused.
 */
export async function linkMasterPlanDrawingUnit(input: Scope & { masterPlanVersionId: string; polygonId: string; entityId?: string; pmcUnitId?: string }) {
  const db = await open(input, "project.write");
  await requireVersion(db, input, input.masterPlanVersionId);
  const drawingId = await requireDrawing(db, input, input.masterPlanVersionId);
  const polygon = await requirePolygon(db, input, drawingId, input.polygonId);
  if ((input.entityId === undefined) === (input.pmcUnitId === undefined)) throw refuse("BAD_REQUEST", "PROJECT_OS_MASTER_PLAN_UNIT_NOT_FOUND");
  const source = await unitSourceOf(db, input, input.masterPlanVersionId);
  let unit: { id: string; code: string } | undefined;
  if (input.entityId !== undefined && source === "plan") {
    [unit] = await db.select({ id: masterPlanSpatialEntities.id, code: masterPlanSpatialEntities.code }).from(masterPlanSpatialEntities).where(and(eq(masterPlanSpatialEntities.id, input.entityId), eq(masterPlanSpatialEntities.masterPlanVersionId, input.masterPlanVersionId), eq(masterPlanSpatialEntities.entityType, "unit"), eq(masterPlanSpatialEntities.tenantId, input.tenantId), eq(masterPlanSpatialEntities.projectId, input.projectId))).limit(1);
  } else if (input.pmcUnitId !== undefined && source === "pmc") {
    if (!(await mayReadVillas(input))) throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_PERMISSION_DENIED" });
    const [villa] = await db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber }).from(pmcUnits).where(and(eq(pmcUnits.id, input.pmcUnitId), eq(pmcUnits.tenantId, input.tenantId), eq(pmcUnits.projectId, input.projectId))).limit(1);
    unit = villa ? { id: villa.id, code: String(villa.unitNumber) } : undefined;
  }
  if (!unit) throw refuse("NOT_FOUND", "PROJECT_OS_MASTER_PLAN_UNIT_NOT_FOUND");
  const target = source === "plan" ? { entityId: unit.id } : { pmcUnitId: unit.id };
  const [onShape] = await db.select({ id: masterPlanDrawingLinks.id }).from(masterPlanDrawingLinks).where(and(eq(masterPlanDrawingLinks.polygonId, polygon.id), eq(masterPlanDrawingLinks.tenantId, input.tenantId), eq(masterPlanDrawingLinks.projectId, input.projectId))).limit(1);
  if (onShape) throw refuse("CONFLICT", "PROJECT_OS_MASTER_PLAN_LINK_EXISTS");
  const sameUnit = source === "plan" ? eq(masterPlanDrawingLinks.entityId, unit.id) : eq(masterPlanDrawingLinks.pmcUnitId, unit.id);
  const [onUnit] = await db.select({ id: masterPlanDrawingLinks.id }).from(masterPlanDrawingLinks).where(and(eq(masterPlanDrawingLinks.drawingId, drawingId), sameUnit, eq(masterPlanDrawingLinks.tenantId, input.tenantId), eq(masterPlanDrawingLinks.projectId, input.projectId))).limit(1);
  if (onUnit) throw refuse("CONFLICT", "PROJECT_OS_MASTER_PLAN_UNIT_ALREADY_LINKED");
  const id = randomUUID();
  try {
    await db.transaction(async tx => {
      await tx.insert(masterPlanDrawingLinks).values({ id, tenantId: input.tenantId, projectId: input.projectId, drawingId, polygonId: polygon.id, ...target, confirmedByUserId: input.userId });
      await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "master_plans.drawing_unit_linked", entityType: "master_plan_drawing_link", entityId: id, metadata: JSON.stringify({ projectId: input.projectId, masterPlanVersionId: input.masterPlanVersionId, drawingId, polygonId: polygon.id, polygonRef: polygon.ref, ...target, unitSource: source, unitCode: unit!.code }) });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw refuse("CONFLICT", "PROJECT_OS_MASTER_PLAN_LINK_EXISTS");
    throw error;
  }
  return { id, polygonId: polygon.id, unitId: unit.id, unitSource: source, ...target };
}

/** Take a confirmed link away. The link row is deleted; its audit row says which polygon and which unit it had. */
export async function unlinkMasterPlanDrawingUnit(input: Scope & { masterPlanVersionId: string; polygonId: string }) {
  const db = await open(input, "project.write");
  await requireVersion(db, input, input.masterPlanVersionId);
  const drawingId = await requireDrawing(db, input, input.masterPlanVersionId);
  const polygon = await requirePolygon(db, input, drawingId, input.polygonId);
  const link = await requireLink(db, input, drawingId, polygon.id);
  await db.transaction(async tx => {
    await tx.delete(masterPlanDrawingLinks).where(and(eq(masterPlanDrawingLinks.id, link.id), eq(masterPlanDrawingLinks.tenantId, input.tenantId), eq(masterPlanDrawingLinks.projectId, input.projectId)));
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "master_plans.drawing_unit_unlinked", entityType: "master_plan_drawing_link", entityId: link.id, metadata: JSON.stringify({ projectId: input.projectId, masterPlanVersionId: input.masterPlanVersionId, drawingId, polygonId: polygon.id, polygonRef: polygon.ref, entityId: link.entityId, pmcUnitId: link.pmcUnitId }) });
  });
  return { polygonId: polygon.id, entityId: link.entityId, pmcUnitId: link.pmcUnitId };
}

/**
 * Store a drawing file as the next version of this version's drawing. The browser has already put the bytes in Storage (direct upload, purpose
 * `masterPlanDrawing`); this reads them back, checks what they are, hashes them, counts the pages and keeps them under a tenant- and project-scoped key.
 * The earlier versions are never touched.
 */
export async function uploadMasterPlanDrawingVersion(input: Scope & { masterPlanVersionId: string; uploadKey: string; fileName: string }) {
  const db = await open(input, "project.write");
  await requireVersion(db, input, input.masterPlanVersionId);
  const upload = await takeDirectUpload({ tenantId: input.tenantId, projectId: input.projectId, purpose: "masterPlanDrawing", uploadKey: input.uploadKey });
  try {
    const bytes = upload.bytes;
    const kind = detectDrawingKind(bytes);
    if (!kind) throw refuse("BAD_REQUEST", "PROJECT_OS_MASTER_PLAN_DRAWING_FILE_INVALID");
    const pageCount = kind.kind === "pdf" ? await countPdfPages(bytes) : 1;
    if (pageCount < 1) throw refuse("BAD_REQUEST", "PROJECT_OS_MASTER_PLAN_DRAWING_FILE_INVALID");
    const checksumSha256 = createHash("sha256").update(bytes).digest("hex");
    const drawingId = await ensureDrawing(db, input, input.masterPlanVersionId);
    const [latest] = await db.select({ versionNumber: masterPlanDrawingVersions.versionNumber }).from(masterPlanDrawingVersions).where(and(eq(masterPlanDrawingVersions.drawingId, drawingId), eq(masterPlanDrawingVersions.tenantId, input.tenantId), eq(masterPlanDrawingVersions.projectId, input.projectId))).orderBy(desc(masterPlanDrawingVersions.versionNumber)).limit(1);
    const versionNumber = (latest?.versionNumber ?? 0) + 1;
    const id = randomUUID();
    const stored = await storagePut(`tenants/${input.tenantId}/projects/${input.projectId}/master-plan-drawings/${drawingId}/v${versionNumber}/${safeUploadFileName(input.fileName)}`, bytes, kind.mimeType);
    await db.transaction(async tx => {
      await tx.insert(masterPlanDrawingVersions).values({ id, tenantId: input.tenantId, projectId: input.projectId, drawingId, versionNumber, fileName: input.fileName, mimeType: kind.mimeType, sizeBytes: bytes.length, pageCount, checksumSha256, storageKey: stored.key, uploadedByUserId: input.userId });
      await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "master_plans.drawing_version_uploaded", entityType: "master_plan_drawing_version", entityId: id, metadata: JSON.stringify({ projectId: input.projectId, masterPlanVersionId: input.masterPlanVersionId, drawingId, versionNumber, pageCount, sizeBytes: bytes.length, checksumSha256 }) });
    });
    return { drawingId, id, versionNumber, mimeType: kind.mimeType, pageCount, checksumSha256 };
  } finally {
    await upload.discard();
  }
}

/** The drawing of a version, created by its first upload. A second upload at the same time finds the row the first one made. */
async function ensureDrawing(db: Db, scope: Scope, masterPlanVersionId: string): Promise<string> {
  await db.insert(masterPlanDrawings).values({ id: randomUUID(), tenantId: scope.tenantId, projectId: scope.projectId, masterPlanVersionId, createdByUserId: scope.userId }).onConflictDoNothing({ target: masterPlanDrawings.masterPlanVersionId });
  return requireDrawing(db, scope, masterPlanVersionId);
}

/**
 * 15:45 (3): save a drawing in ONE transaction — the new file (when there is one), the shapes, and the links to units — so a save that fails part way leaves
 * the drawing exactly as it was. Before, the screen sent these as separate requests (store the file, unlink the leaving shapes, save the shapes, link), each
 * committed on its own: a failure after the file left the new file as the drawing's latest version over the old shapes, with links already taken away, and
 * that is what reopening the page showed.
 * The shapes are matched to the stored ones by their reference; `links` is the whole set of confirmed links the screen holds (shape reference → unit), and
 * only the difference is written. Every link and every unlink keeps its own audit row, as in linkMasterPlanDrawingUnit / unlinkMasterPlanDrawingUnit, and the
 * rules are the same: a unit of the drawing's source, one unit per shape, one shape per unit.
 */
export async function saveMasterPlanDrawing(input: Scope & { masterPlanVersionId: string; uploadKey?: string; fileName?: string; polygons: Array<Omit<DrawingPolygonInput, "id">>; background?: DrawingBackground | null; links: Array<{ ref: string; unitId: string }> }) {
  const db = await open(input, "project.write");
  await requireVersion(db, input, input.masterPlanVersionId);
  if (layoutProblem(input.polygons)) throw refuse("BAD_REQUEST", "PROJECT_OS_MASTER_PLAN_DRAWING_LAYOUT_INVALID");
  const refs = new Set(input.polygons.map(polygon => polygon.ref));
  const wanted = new Map<string, string>(); const wantedUnits = new Set<string>();
  for (const link of input.links) {
    if (!refs.has(link.ref)) throw refuse("NOT_FOUND", "PROJECT_OS_MASTER_PLAN_DRAWING_POLYGON_NOT_FOUND");
    if (wanted.has(link.ref)) throw refuse("CONFLICT", "PROJECT_OS_MASTER_PLAN_LINK_EXISTS");
    if (wantedUnits.has(link.unitId)) throw refuse("CONFLICT", "PROJECT_OS_MASTER_PLAN_UNIT_ALREADY_LINKED");
    wanted.set(link.ref, link.unitId); wantedUnits.add(link.unitId);
  }
  const existingDrawing = await findDrawing(db, input, input.masterPlanVersionId);
  if (!existingDrawing && !input.uploadKey) throw refuse("NOT_FOUND", "PROJECT_OS_MASTER_PLAN_DRAWING_NOT_FOUND");

  // the units the links may name: the drawing's one source, read with its own permission (a PMC villa needs project.pmc.read, as for a single link)
  const source = await unitSourceOf(db, input, input.masterPlanVersionId);
  const unitCode = new Map<string, string>();
  if (wanted.size > 0) {
    if (source === "plan") {
      const rows = await db.select({ id: masterPlanSpatialEntities.id, code: masterPlanSpatialEntities.code }).from(masterPlanSpatialEntities).where(and(eq(masterPlanSpatialEntities.masterPlanVersionId, input.masterPlanVersionId), eq(masterPlanSpatialEntities.entityType, "unit"), eq(masterPlanSpatialEntities.tenantId, input.tenantId), eq(masterPlanSpatialEntities.projectId, input.projectId)));
      for (const row of rows) unitCode.set(row.id, row.code);
    } else {
      if (!(await mayReadVillas(input))) throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_PERMISSION_DENIED" });
      const rows = await db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber }).from(pmcUnits).where(and(eq(pmcUnits.tenantId, input.tenantId), eq(pmcUnits.projectId, input.projectId)));
      for (const row of rows) unitCode.set(row.id, String(row.unitNumber));
    }
    for (const unitId of Array.from(wantedUnits)) if (!unitCode.has(unitId)) throw refuse("NOT_FOUND", "PROJECT_OS_MASTER_PLAN_UNIT_NOT_FOUND");
  }

  // the new file: checked and stored before the transaction; if the transaction does not commit, the stored copy is removed again
  const upload = input.uploadKey ? await takeDirectUpload({ tenantId: input.tenantId, projectId: input.projectId, purpose: "masterPlanDrawing", uploadKey: input.uploadKey }) : null;
  let storedKey: string | null = null;
  try {
    let file: { mimeType: string; pageCount: number; checksumSha256: string; sizeBytes: number; fileName: string } | null = null;
    let drawingId = existingDrawing?.id ?? "";
    let versionNumber = 0;
    if (upload) {
      const kind = detectDrawingKind(upload.bytes);
      if (!kind) throw refuse("BAD_REQUEST", "PROJECT_OS_MASTER_PLAN_DRAWING_FILE_INVALID");
      const pageCount = kind.kind === "pdf" ? await countPdfPages(upload.bytes) : 1;
      if (pageCount < 1) throw refuse("BAD_REQUEST", "PROJECT_OS_MASTER_PLAN_DRAWING_FILE_INVALID");
      if (!existingDrawing) drawingId = randomUUID(); // created inside the transaction below, so a failed first save leaves no empty drawing behind
      const [latest] = await db.select({ versionNumber: masterPlanDrawingVersions.versionNumber }).from(masterPlanDrawingVersions).where(and(eq(masterPlanDrawingVersions.drawingId, drawingId), eq(masterPlanDrawingVersions.tenantId, input.tenantId), eq(masterPlanDrawingVersions.projectId, input.projectId))).orderBy(desc(masterPlanDrawingVersions.versionNumber)).limit(1);
      versionNumber = (latest?.versionNumber ?? 0) + 1;
      const fileName = input.fileName ?? "drawing";
      const stored = await storagePut(`tenants/${input.tenantId}/projects/${input.projectId}/master-plan-drawings/${drawingId}/v${versionNumber}-${randomUUID().slice(0, 8)}/${safeUploadFileName(fileName)}`, upload.bytes, kind.mimeType);
      storedKey = stored.key;
      file = { mimeType: kind.mimeType, pageCount, checksumSha256: createHash("sha256").update(upload.bytes).digest("hex"), sizeBytes: upload.bytes.length, fileName };
    }
    const audit = (action: string, entityType: string, entityId: string, metadata: Record<string, unknown>) => ({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action, entityType, entityId, metadata: JSON.stringify({ projectId: input.projectId, masterPlanVersionId: input.masterPlanVersionId, drawingId, ...metadata }) });
    const counts = { added: 0, updated: 0, removed: 0, linked: 0, unlinked: 0 };
    let versionId: string | null = null;
    await db.transaction(async tx => {
      if (!existingDrawing) {
        await tx.insert(masterPlanDrawings).values({ id: drawingId, tenantId: input.tenantId, projectId: input.projectId, masterPlanVersionId: input.masterPlanVersionId, createdByUserId: input.userId }).onConflictDoNothing({ target: masterPlanDrawings.masterPlanVersionId });
        const [row] = await tx.select({ id: masterPlanDrawings.id }).from(masterPlanDrawings).where(and(eq(masterPlanDrawings.masterPlanVersionId, input.masterPlanVersionId), eq(masterPlanDrawings.tenantId, input.tenantId), eq(masterPlanDrawings.projectId, input.projectId))).limit(1);
        if (!row) throw refuse("NOT_FOUND", "PROJECT_OS_MASTER_PLAN_DRAWING_NOT_FOUND");
        drawingId = row.id; // another save may have created it a moment earlier
      }
      if (file && storedKey) {
        versionId = randomUUID();
        await tx.insert(masterPlanDrawingVersions).values({ id: versionId, tenantId: input.tenantId, projectId: input.projectId, drawingId, versionNumber, fileName: file.fileName, mimeType: file.mimeType, sizeBytes: file.sizeBytes, pageCount: file.pageCount, checksumSha256: file.checksumSha256, storageKey: storedKey, uploadedByUserId: input.userId });
        await tx.insert(auditLogs).values(audit("master_plans.drawing_version_uploaded", "master_plan_drawing_version", versionId, { versionNumber, pageCount: file.pageCount, sizeBytes: file.sizeBytes, checksumSha256: file.checksumSha256 }));
      }
      const mine = <T extends { drawingId: unknown; tenantId: unknown; projectId: unknown }>(table: T) => and(eq(table.drawingId as never, drawingId), eq(table.tenantId as never, input.tenantId), eq(table.projectId as never, input.projectId));
      const existing = await tx.select({ id: masterPlanDrawingPolygons.id, ref: masterPlanDrawingPolygons.ref, points: masterPlanDrawingPolygons.points }).from(masterPlanDrawingPolygons).where(mine(masterPlanDrawingPolygons));
      const links = await tx.select({ id: masterPlanDrawingLinks.id, polygonId: masterPlanDrawingLinks.polygonId, entityId: masterPlanDrawingLinks.entityId, pmcUnitId: masterPlanDrawingLinks.pmcUnitId }).from(masterPlanDrawingLinks).where(mine(masterPlanDrawingLinks));
      const idByRef = new Map(existing.map(row => [row.ref, row.id])); const refById = new Map(existing.map(row => [row.id, row.ref]));
      // 1. unlinks: a link whose shape leaves, or whose shape now holds another unit (first, so a unit can move from one shape to another)
      const kept = new Map<string, string>();
      const leaving = links.filter(link => { const ref = refById.get(link.polygonId) ?? ""; const unit = (link.entityId ?? link.pmcUnitId)!; if (wanted.get(ref) === unit) { kept.set(ref, unit); return false; } return true; });
      if (leaving.length) {
        await tx.delete(masterPlanDrawingLinks).where(and(inArray(masterPlanDrawingLinks.id, leaving.map(link => link.id)), mine(masterPlanDrawingLinks)));
        for (const batch of chunked(leaving)) await tx.insert(auditLogs).values(batch.map(link => audit("master_plans.drawing_unit_unlinked", "master_plan_drawing_link", link.id, { polygonId: link.polygonId, polygonRef: refById.get(link.polygonId), entityId: link.entityId, pmcUnitId: link.pmcUnitId })));
        counts.unlinked = leaving.length;
      }
      // 2. shapes: a reference that is gone is removed, a kept one updated, a new one added
      const removedIds = existing.filter(row => !refs.has(row.ref)).map(row => row.id);
      if (removedIds.length) await tx.delete(masterPlanDrawingPolygons).where(and(inArray(masterPlanDrawingPolygons.id, removedIds), mine(masterPlanDrawingPolygons)));
      const pointsBefore = new Map(existing.map(row => [row.ref, normalisedPoints(row.points)]));
      const movedRefs: string[] = []; const addedRefs: string[] = [];
      const fresh: Array<typeof masterPlanDrawingPolygons.$inferInsert> = [];
      for (const polygon of input.polygons) {
        const id = idByRef.get(polygon.ref);
        if (id === undefined) { const newId = randomUUID(); idByRef.set(polygon.ref, newId); addedRefs.push(polygon.ref); fresh.push({ id: newId, tenantId: input.tenantId, projectId: input.projectId, drawingId, ref: polygon.ref, label: polygon.label, points: JSON.stringify(polygon.points) }); continue; }
        const points = JSON.stringify(polygon.points.map(point => ({ x: point.x, y: point.y })));
        if (pointsBefore.get(polygon.ref) !== points) movedRefs.push(polygon.ref);
        await tx.update(masterPlanDrawingPolygons).set({ label: polygon.label, points: JSON.stringify(polygon.points), updatedAt: new Date() }).where(and(eq(masterPlanDrawingPolygons.id, id), mine(masterPlanDrawingPolygons)));
      }
      for (const batch of chunked(fresh)) await tx.insert(masterPlanDrawingPolygons).values(batch);
      counts.added = fresh.length; counts.removed = removedIds.length; counts.updated = input.polygons.length - fresh.length;
      if (input.background !== undefined) await tx.update(masterPlanDrawings).set({ background: input.background ? JSON.stringify(input.background) : null, updatedAt: new Date() }).where(and(eq(masterPlanDrawings.id, drawingId), eq(masterPlanDrawings.tenantId, input.tenantId), eq(masterPlanDrawings.projectId, input.projectId)));
      const removedRefs = removedIds.map(id => refById.get(id) ?? id);
      await tx.insert(auditLogs).values(audit("master_plans.drawing_layout_saved", "master_plan_drawing", drawingId, { polygonCount: input.polygons.length, added: counts.added, updated: counts.updated, removed: counts.removed, moved: movedRefs.length, movedRefs: movedRefs.slice(0, 50), addedRefs: addedRefs.slice(0, 50), removedRefs: removedRefs.slice(0, 50), ...(versionId ? { drawingVersionId: versionId } : {}) }));
      // 3. links: what the screen confirmed and is not stored yet
      const toLink = Array.from(wanted.entries()).filter(([ref]) => !kept.has(ref)).map(([ref, unitId]) => ({ id: randomUUID(), ref, unitId, polygonId: idByRef.get(ref)! }));
      for (const batch of chunked(toLink)) {
        await tx.insert(masterPlanDrawingLinks).values(batch.map(link => ({ id: link.id, tenantId: input.tenantId, projectId: input.projectId, drawingId, polygonId: link.polygonId, ...(source === "plan" ? { entityId: link.unitId } : { pmcUnitId: link.unitId }), confirmedByUserId: input.userId })));
        await tx.insert(auditLogs).values(batch.map(link => audit("master_plans.drawing_unit_linked", "master_plan_drawing_link", link.id, { polygonId: link.polygonId, polygonRef: link.ref, ...(source === "plan" ? { entityId: link.unitId } : { pmcUnitId: link.unitId }), unitSource: source, unitCode: unitCode.get(link.unitId) })));
      }
      counts.linked = toLink.length;
    });
    storedKey = null; // committed: the file is the drawing's
    return { drawingId, versionId: versionId as string | null, versionNumber: file ? versionNumber : null, ...counts };
  } catch (error) {
    if (isUniqueViolation(error)) throw refuse("CONFLICT", "PROJECT_OS_MASTER_PLAN_DRAWING_SAVE_CONFLICT");
    throw error;
  } finally {
    if (storedKey) await storageDelete(storedKey).catch(() => undefined);
    if (upload) await upload.discard();
  }
}

const chunked = <T,>(items: T[], size = 500) => Array.from({ length: Math.ceil(items.length / size) }, (_unused, index) => items.slice(index * size, (index + 1) * size));
