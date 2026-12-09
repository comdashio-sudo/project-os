// Q-94 (owner's orders 09-12 and 10-12 01:48): materials reserved for a villa against its approved share and the warehouse's stock.
//
// The approved share comes from the BOQ only: a material is linked to the BOQ items it is used under (material_boq_links, with how much material one BOQ
// unit takes), and a villa's share is Σ over those ACTIVE items of the BOQ quantity per villa of the villa's model (subcontract_activity_boq_links) ×
// the factor. No link, or no BOQ quantity for the villa's model, is «no approved share»: the board says so and the server refuses to reserve.
// The arithmetic (open part, free stock, remaining share, which limit bites first) is shared/materialReservation.ts.
// Every reservation and release takes the warehouse row FOR UPDATE first, as issues do (server/db.ts createMaterialIssueForTenant), so two of them on the
// same stock run one after the other: the second reads the first and is refused if it no longer fits. The change and its audit row are one transaction.
// Read and reserve: project.inventory.manage. The BOQ link is a BOQ decision: project.wbs.manage (the permission that creates BOQ items).
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, asc, eq, sql } from "drizzle-orm";
import { auditLogs, boqItems, materialBoqLinks, materialMasters, materialReservations, pmcBlocks, pmcUnits, projectWarehouses } from "../drizzle/schema";
import { assertProjectWithinTenant, getDb, getTenantAccessSnapshot, stockPositionOf } from "./db";
import { assertTenantAccess } from "./domain/authorization";
import { freeStock, openQuantity, previewReserve, release, remainingShare, type Reservation } from "../shared/materialReservation";

type Scope = { userId: number; tenantId: string; projectId: string };
type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Reader = Pick<Db, "select" | "execute">;
const fail = (code: "BAD_REQUEST" | "NOT_FOUND" | "CONFLICT", message: string): never => { throw new TRPCError({ code, message }); };
const mine = <T extends { tenantId: unknown; projectId: unknown }>(table: T, scope: Scope) => and(eq(table.tenantId as never, scope.tenantId), eq(table.projectId as never, scope.projectId));

async function authorize(scope: Scope, permission: "project.inventory.manage" | "project.wbs.manage") {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const snapshot = await getTenantAccessSnapshot({ userId: scope.userId, tenantId: scope.tenantId });
  if (!snapshot) fail("NOT_FOUND", "PROJECT_OS_TENANT_ACCESS_DENIED");
  assertTenantAccess(snapshot!, { tenantId: scope.tenantId, product: "PROJECT", permission, scope: { type: "project", id: scope.projectId } });
  await assertProjectWithinTenant({ tenantId: scope.tenantId, projectId: scope.projectId });
  return db;
}

/** Each villa model's approved share of the material (material units per villa); a model absent from the map has none. */
export async function approvedSharesByModel(db: Reader, scope: Scope, materialId: string): Promise<Map<string, number>> {
  const result = await db.execute(sql`
    SELECT d.model_code AS "modelCode", SUM(l.quantity_per_unit * m.factor)::text AS share
    FROM material_boq_links m
    JOIN boq_items b ON b.id = m.boq_item_id AND b.tenant_id = m.tenant_id AND b.project_id = m.project_id AND b.status = 'active'
    JOIN subcontract_activity_boq_links l ON l.boq_item_id = b.id AND l.tenant_id = m.tenant_id AND l.project_id = m.project_id
    JOIN pmc_activity_definitions d ON d.id = l.pmc_activity_definition_id AND d.tenant_id = m.tenant_id AND d.project_id = m.project_id
    WHERE m.tenant_id = ${scope.tenantId} AND m.project_id = ${scope.projectId} AND m.material_id = ${materialId}
    GROUP BY d.model_code`);
  const rows = (result as unknown as { rows: Array<{ modelCode: string; share: string }> }).rows ?? [];
  return new Map(rows.map(row => [row.modelCode, Number(row.share)] as const).filter(([, share]) => share > 0));
}

async function reservationsOf(db: Reader, scope: Scope, warehouseId: string, materialId: string): Promise<Array<Reservation & { status: string; note: string | null; createdAt: Date }>> {
  const rows = await db.select({ id: materialReservations.id, unitId: materialReservations.pmcUnitId, reserved: materialReservations.reservedQuantity, issued: materialReservations.issuedQuantity, released: materialReservations.releasedQuantity, status: materialReservations.status, note: materialReservations.note, createdAt: materialReservations.createdAt })
    .from(materialReservations).where(and(mine(materialReservations, scope), eq(materialReservations.warehouseId, warehouseId), eq(materialReservations.materialId, materialId))).orderBy(asc(materialReservations.createdAt));
  return rows.map(row => ({ ...row, reserved: Number(row.reserved), issued: Number(row.issued), released: Number(row.released) }));
}

async function assertWarehouseAndMaterial(db: Reader, scope: Scope, warehouseId: string, materialId: string) {
  const [[warehouse], [material]] = await Promise.all([
    db.select({ id: projectWarehouses.id, active: projectWarehouses.active }).from(projectWarehouses).where(and(mine(projectWarehouses, scope), eq(projectWarehouses.id, warehouseId))).limit(1),
    db.select({ id: materialMasters.id, unitOfMeasure: materialMasters.unitOfMeasure }).from(materialMasters).where(and(eq(materialMasters.tenantId, scope.tenantId), eq(materialMasters.id, materialId))).limit(1),
  ]);
  if (!warehouse) fail("NOT_FOUND", "PROJECT_OS_WAREHOUSE_NOT_FOUND");
  if (!warehouse!.active) fail("BAD_REQUEST", "PROJECT_OS_WAREHOUSE_INACTIVE");
  if (!material) fail("NOT_FOUND", "PROJECT_OS_MATERIAL_NOT_FOUND");
  return { unitOfMeasure: material!.unitOfMeasure };
}

/** The board for one material in one warehouse: the stock, what is reserved, and every villa with its approved share (or none) and what it may still reserve. */
export async function getMaterialReservationBoard(input: Scope & { warehouseId: string; materialId: string }) {
  const db = await authorize(input, "project.inventory.manage");
  const { unitOfMeasure } = await assertWarehouseAndMaterial(db, input, input.warehouseId, input.materialId);
  const [position, reservations, shares, units] = await Promise.all([
    stockPositionOf(db, { tenantId: input.tenantId, projectId: input.projectId, warehouseId: input.warehouseId, materialId: input.materialId }),
    reservationsOf(db, input, input.warehouseId, input.materialId),
    approvedSharesByModel(db, input, input.materialId),
    db.select({ id: pmcUnits.id, unitNumber: pmcUnits.unitNumber, modelCode: pmcUnits.modelCode, blockCode: pmcBlocks.code }).from(pmcUnits)
      .innerJoin(pmcBlocks, and(eq(pmcBlocks.id, pmcUnits.blockId), eq(pmcBlocks.tenantId, pmcUnits.tenantId))).where(mine(pmcUnits, input)).orderBy(asc(pmcUnits.unitNumber)),
  ]);
  const onHand = position.quantity;
  const villas = units.map(unit => {
    const share = shares.get(unit.modelCode) ?? null;
    const own = reservations.filter(reservation => reservation.unitId === unit.id);
    const held = own.reduce((total, reservation) => total + reservation.issued + openQuantity(reservation), 0);
    return { unitId: unit.id, unitNumber: Number(unit.unitNumber), blockCode: unit.blockCode, modelCode: unit.modelCode, share, held: Math.round(held * 1000) / 1000, remaining: share === null ? null : Math.max(0, remainingShare(share, unit.id, reservations)) };
  });
  return {
    unitOfMeasure, onHand, reservedOpen: Math.round(reservations.reduce((total, reservation) => total + openQuantity(reservation), 0) * 1000) / 1000, free: freeStock(onHand, reservations),
    hasApprovedShare: shares.size > 0,
    villas,
    reservations: reservations.map(reservation => ({ id: reservation.id, unitId: reservation.unitId, unitNumber: villas.find(villa => villa.unitId === reservation.unitId)?.unitNumber ?? null, reserved: reservation.reserved, issued: reservation.issued, released: reservation.released, open: openQuantity(reservation), status: reservation.status, note: reservation.note, createdAt: reservation.createdAt })),
  };
}

/** Reserve: under the warehouse row lock, refuse without an approved share, over the villa's remaining share, or over the free stock; then write it with its audit row. */
export async function reserveMaterialForUnit(input: Scope & { warehouseId: string; materialId: string; pmcUnitId: string; quantity: number; note?: string }) {
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) fail("BAD_REQUEST", "PROJECT_OS_RESERVATION_QUANTITY_INVALID");
  const db = await authorize(input, "project.inventory.manage");
  await assertWarehouseAndMaterial(db, input, input.warehouseId, input.materialId);
  const [unit] = await db.select({ id: pmcUnits.id, modelCode: pmcUnits.modelCode, unitNumber: pmcUnits.unitNumber }).from(pmcUnits).where(and(mine(pmcUnits, input), eq(pmcUnits.id, input.pmcUnitId))).limit(1);
  if (!unit) fail("NOT_FOUND", "PROJECT_OS_PMC_UNIT_NOT_FOUND");
  const id = randomUUID();
  await db.transaction(async tx => {
    await tx.execute(sql`SELECT id FROM project_warehouses WHERE id = ${input.warehouseId} AND tenant_id = ${input.tenantId} FOR UPDATE`);
    const share = (await approvedSharesByModel(tx, input, input.materialId)).get(unit!.modelCode);
    if (share === undefined) fail("CONFLICT", "PROJECT_OS_RESERVATION_NO_APPROVED_SHARE");
    const [position, reservations] = await Promise.all([
      stockPositionOf(tx, { tenantId: input.tenantId, projectId: input.projectId, warehouseId: input.warehouseId, materialId: input.materialId }),
      reservationsOf(tx, input, input.warehouseId, input.materialId),
    ]);
    const short = previewReserve({ onHand: position.quantity, share: share!, unitId: unit!.id, quantity: input.quantity, reservations });
    if (short) fail("CONFLICT", `PROJECT_OS_RESERVATION_${short.code}`);
    await tx.insert(materialReservations).values({ id, tenantId: input.tenantId, projectId: input.projectId, warehouseId: input.warehouseId, materialId: input.materialId, pmcUnitId: unit!.id, reservedQuantity: String(input.quantity), note: input.note?.trim() || null, createdByUserId: input.userId });
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "warehouse.material_reserved", entityType: "material_reservation", entityId: id,
      metadata: JSON.stringify({ projectId: input.projectId, warehouseId: input.warehouseId, materialId: input.materialId, pmcUnitId: unit!.id, unitNumber: Number(unit!.unitNumber), quantity: input.quantity, share, onHand: position.quantity, freeBefore: freeStock(position.quantity, reservations) }) });
  });
  return { id };
}

/** Release the unused open part of a reservation (all of it, or `quantity`): the stock becomes free again; nothing leaves the shelf. */
export async function releaseMaterialReservation(input: Scope & { reservationId: string; quantity?: number }) {
  const db = await authorize(input, "project.inventory.manage");
  const [found] = await db.select({ warehouseId: materialReservations.warehouseId }).from(materialReservations).where(and(mine(materialReservations, input), eq(materialReservations.id, input.reservationId))).limit(1);
  if (!found) fail("NOT_FOUND", "PROJECT_OS_RESERVATION_NOT_FOUND");
  await db.transaction(async tx => {
    await tx.execute(sql`SELECT id FROM project_warehouses WHERE id = ${found!.warehouseId} AND tenant_id = ${input.tenantId} FOR UPDATE`);
    const [row] = await tx.select().from(materialReservations).where(and(mine(materialReservations, input), eq(materialReservations.id, input.reservationId))).for("update");
    if (!row) fail("NOT_FOUND", "PROJECT_OS_RESERVATION_NOT_FOUND");
    const current: Reservation = { id: row!.id, unitId: row!.pmcUnitId, reserved: Number(row!.reservedQuantity), issued: Number(row!.issuedQuantity), released: Number(row!.releasedQuantity) };
    if (row!.status !== "open" || openQuantity(current) <= 0) fail("CONFLICT", "PROJECT_OS_RESERVATION_CLOSED");
    let next: Reservation;
    try { next = release({ reservations: [current], id: current.id, quantity: input.quantity })[0]; } catch { return fail("BAD_REQUEST", "PROJECT_OS_RELEASE_QUANTITY_INVALID"); }
    const status = openQuantity(next) > 0 ? "open" : "closed";
    await tx.update(materialReservations).set({ releasedQuantity: String(next.released), status, updatedAt: new Date() }).where(and(mine(materialReservations, input), eq(materialReservations.id, current.id)));
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "warehouse.material_reservation_released", entityType: "material_reservation", entityId: current.id,
      metadata: JSON.stringify({ projectId: input.projectId, before: current, after: next, status }) });
  });
  return { ok: true as const };
}

/** The BOQ link that makes a share: which active BOQ item of this project a material is used under, and the material per BOQ unit. */
export async function saveMaterialBoqLink(input: Scope & { materialId: string; boqItemId: string; factor: number }) {
  if (!Number.isFinite(input.factor) || input.factor <= 0) fail("BAD_REQUEST", "PROJECT_OS_MATERIAL_BOQ_LINK_INVALID");
  const db = await authorize(input, "project.wbs.manage");
  const [[material], [item]] = await Promise.all([
    db.select({ id: materialMasters.id }).from(materialMasters).where(and(eq(materialMasters.tenantId, input.tenantId), eq(materialMasters.id, input.materialId))).limit(1),
    db.select({ id: boqItems.id, status: boqItems.status }).from(boqItems).where(and(mine(boqItems, input), eq(boqItems.id, input.boqItemId))).limit(1),
  ]);
  if (!material || !item || item.status !== "active") fail("BAD_REQUEST", "PROJECT_OS_MATERIAL_BOQ_LINK_INVALID");
  const id = randomUUID();
  await db.transaction(async tx => {
    const [existing] = await tx.select({ id: materialBoqLinks.id, factor: materialBoqLinks.factor }).from(materialBoqLinks).where(and(mine(materialBoqLinks, input), eq(materialBoqLinks.materialId, input.materialId), eq(materialBoqLinks.boqItemId, input.boqItemId))).limit(1);
    if (existing) await tx.update(materialBoqLinks).set({ factor: String(input.factor), updatedByUserId: input.userId, updatedAt: new Date() }).where(and(mine(materialBoqLinks, input), eq(materialBoqLinks.id, existing.id)));
    else await tx.insert(materialBoqLinks).values({ id, tenantId: input.tenantId, projectId: input.projectId, materialId: input.materialId, boqItemId: input.boqItemId, factor: String(input.factor), updatedByUserId: input.userId });
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "materials.boq_link_saved", entityType: "material_boq_link", entityId: existing?.id ?? id,
      metadata: JSON.stringify({ projectId: input.projectId, materialId: input.materialId, boqItemId: input.boqItemId, factorBefore: existing ? Number(existing.factor) : null, factor: input.factor }) });
  });
  return { id: id };
}

/** What the reservation screen picks from: the project's warehouses, the company's active materials, and the BOQ links already made. */
export async function getMaterialReservationOptions(input: Scope) {
  const db = await authorize(input, "project.inventory.manage");
  const [warehouses, materials, links, boq] = await Promise.all([
    db.select({ id: projectWarehouses.id, code: projectWarehouses.code, name: projectWarehouses.name }).from(projectWarehouses).where(and(mine(projectWarehouses, input), eq(projectWarehouses.active, true))).orderBy(asc(projectWarehouses.code)),
    db.select({ id: materialMasters.id, code: materialMasters.code, description: materialMasters.description, unitOfMeasure: materialMasters.unitOfMeasure }).from(materialMasters).where(and(eq(materialMasters.tenantId, input.tenantId), eq(materialMasters.active, true))).orderBy(asc(materialMasters.code)),
    db.select({ materialId: materialBoqLinks.materialId, boqCode: boqItems.code, factor: materialBoqLinks.factor }).from(materialBoqLinks)
      .innerJoin(boqItems, and(eq(boqItems.id, materialBoqLinks.boqItemId), eq(boqItems.tenantId, materialBoqLinks.tenantId))).where(mine(materialBoqLinks, input)),
    db.select({ id: boqItems.id, code: boqItems.code, description: boqItems.description, unitOfMeasure: boqItems.unitOfMeasure }).from(boqItems).where(and(mine(boqItems, input), eq(boqItems.status, "active"))).orderBy(asc(boqItems.code)),
  ]);
  return { warehouses, boqItems: boq, materials: materials.map(material => ({ ...material, boqLinks: links.filter(link => link.materialId === material.id).map(link => ({ boqCode: link.boqCode, factor: Number(link.factor) })) })) };
}
