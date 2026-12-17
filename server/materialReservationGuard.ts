// Q-94: what an issue does to the reservations of its warehouse and material, inside the issue's own transaction (after it has locked the warehouse row).
//  - an issue made AGAINST a reservation: the reservation must be this warehouse's, this material's and (when the issue names a villa) this villa's, still
//    open, with an open part at least the quantity; its issued part rises by the same amount the shelf goes down — the stock is counted once;
//  - an issue made WITHOUT a reservation may not take stock held for villas: it is refused above the free stock (on hand − every open part).
//    With no open reservation this is exactly the shelf check issues always had.
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { auditLogs, materialReservations } from "../drizzle/schema";
import { openQuantity, type Reservation } from "../shared/materialReservation";

type Tx = { select: any; update: any; insert: any };
type IssueKey = { userId: number; tenantId: string; projectId: string; warehouseId: string; materialId: string; pmcUnitId?: string; issuedQuantity: number; reservationId?: string };
const milli = (value: number) => Math.round(value * 1000);

export async function applyReservationToIssue(tx: Tx, input: IssueKey, onHandBefore: number, issueId: string) {
  const scope = and(eq(materialReservations.tenantId, input.tenantId), eq(materialReservations.projectId, input.projectId));
  if (input.reservationId) {
    const [row] = await tx.select().from(materialReservations).where(and(scope, eq(materialReservations.id, input.reservationId))).for("update");
    if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_RESERVATION_NOT_FOUND" });
    if (row.warehouseId !== input.warehouseId || row.materialId !== input.materialId || (input.pmcUnitId && row.pmcUnitId !== input.pmcUnitId)) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_ISSUE_RESERVATION_MISMATCH" });
    const current: Reservation = { id: row.id, unitId: row.pmcUnitId, reserved: Number(row.reservedQuantity), issued: Number(row.issuedQuantity), released: Number(row.releasedQuantity) };
    if (row.status !== "open" || openQuantity(current) <= 0) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_RESERVATION_CLOSED" });
    if (milli(input.issuedQuantity) > milli(openQuantity(current))) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_ISSUE_OVER_RESERVATION" });
    const issued = (milli(current.issued) + milli(input.issuedQuantity)) / 1000;
    const status = milli(current.reserved) - milli(issued) - milli(current.released) > 0 ? "open" : "closed";
    await tx.update(materialReservations).set({ issuedQuantity: String(issued), status, updatedAt: new Date() }).where(and(scope, eq(materialReservations.id, row.id)));
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: "warehouse.material_reservation_issued", entityType: "material_reservation", entityId: row.id,
      metadata: JSON.stringify({ projectId: input.projectId, materialIssueId: issueId, quantity: input.issuedQuantity, issuedBefore: current.issued, issuedAfter: issued, status }) });
    return;
  }
  const open = await tx.select({ reserved: materialReservations.reservedQuantity, issued: materialReservations.issuedQuantity, released: materialReservations.releasedQuantity }).from(materialReservations)
    .where(and(scope, eq(materialReservations.warehouseId, input.warehouseId), eq(materialReservations.materialId, input.materialId), eq(materialReservations.status, "open")));
  const held = open.reduce((total: number, row: { reserved: string; issued: string; released: string }) => total + milli(openQuantity({ id: "", unitId: "", reserved: Number(row.reserved), issued: Number(row.issued), released: Number(row.released) })), 0);
  if (held > 0 && milli(input.issuedQuantity) > milli(onHandBefore) - held) throw new TRPCError({ code: "CONFLICT", message: "PROJECT_OS_ISSUE_RESERVED_STOCK" });
}
