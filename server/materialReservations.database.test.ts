import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 180_000, hookTimeout: 180_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-94 (owner's orders 09-12 and 10-12 01:48) on PostgreSQL with the restricted application role: a material reserved for a villa against its APPROVED
// BOQ share and the warehouse's stock. Synthetic company, project, villas, BOQ and stock, created and removed here.
//   villas 1–2 are model A, villa 3 model B; the BOQ item «PLASTER» carries 50 m² per model-A villa (none for B); the material «GYPSUM-BAG» takes 0.4 bag per m²,
//   so a model-A villa's approved share is 50 × 0.4 = 20 bags and model B has none. The warehouse holds 30 bags.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-94: material reservations against the approved share and the stock", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let other: Fixture; let client: pg.Client;
  const ids = { warehouse: randomUUID(), material: randomUUID(), unlinked: randomUUID(), boq: randomUUID(), subcontract: randomUUID(), defA: randomUUID(), defB: randomUUID(), v1: randomUUID(), v2: randomUUID(), v3: randomUUID(), wbs: "" };
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const board = (materialId = ids.material) => a.asOwner.warehouses.reservationBoard({ ...scope(), warehouseId: ids.warehouse, materialId });
  const reserve = (caller: Fixture["asOwner"], pmcUnitId: string, quantity: number) => caller.warehouses.reserveForUnit({ ...scope(), warehouseId: ids.warehouse, materialId: ids.material, pmcUnitId, quantity });
  const codeOf = async (promise: Promise<unknown>) => promise.then(() => null, (error: { message?: string }) => error.message ?? "error");
  const stock = async () => Number((await client.query("SELECT COALESCE(SUM(quantity_delta), 0)::text AS q FROM warehouse_inventory_transactions WHERE warehouse_id = $1 AND material_id = $2", [ids.warehouse, ids.material])).rows[0].q);

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q94" });
    other = await createRoleFixture({ label: "q94-other" });
    const [t, p, o] = [a.tenantId, a.projectId, a.owner.id];
    ids.wbs = (await client.query("SELECT id FROM wbs_items WHERE project_id = $1 ORDER BY code LIMIT 1", [p])).rows[0].id;
    const zone = randomUUID(); const block = randomUUID(); const group = randomUUID(); const stage = randomUUID();
    await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'Z1', 'Zone 1 (synthetic)')", [zone, t, p]);
    await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, 'B1', 'Block 1')", [block, t, p, zone]);
    for (const [id, n, model] of [[ids.v1, 1, "A"], [ids.v2, 2, "A"], [ids.v3, 3, "B"]] as const) await client.query("INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code) VALUES ($1, $2, $3, $4, $5, $6)", [id, t, p, block, n, model]);
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'G1', 'Finishes')", [group, t, p]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, 'S1', 'Internal')", [stage, t, p, group]);
    for (const [id, model] of [[ids.defA, "A"], [ids.defB, "B"]] as const) await client.query("INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, weight_percent, wbs_item_id) VALUES ($1, $2, $3, $4, $5, $6, 'PLASTER', 'Plaster', 100, $7)", [id, t, p, group, stage, model, ids.wbs]);
    await client.query("INSERT INTO boq_items (id, tenant_id, project_id, code, description, unit_of_measure, quantity, unit_rate, total_amount, created_by_user_id) VALUES ($1, $2, $3, 'BOQ-PL', 'Internal plaster (synthetic)', 'm2', 100, 30, 3000, $4)", [ids.boq, t, p, o]);
    await client.query("INSERT INTO subcontract_contracts (id, tenant_id, project_id, code, title, subcontractor_name, contract_value, created_by_user_id) VALUES ($1, $2, $3, 'SC-1', 'Plaster works', 'Plaster Co. (synthetic)', 3000, $4)", [ids.subcontract, t, p, o]);
    await client.query("INSERT INTO subcontract_activity_boq_links (id, tenant_id, project_id, subcontract_id, pmc_activity_definition_id, boq_item_id, quantity_per_unit, created_by_user_id) VALUES ($1, $2, $3, $4, $5, $6, 50, $7)", [randomUUID(), t, p, ids.subcontract, ids.defA, ids.boq, o]);
    for (const [id, code] of [[ids.material, "GYPSUM-BAG"], [ids.unlinked, "SAND-M3"]] as const) await client.query("INSERT INTO material_masters (id, tenant_id, code, description, unit_of_measure, category, created_by_user_id) VALUES ($1, $2, $3, $3, 'bag', 'finishes', $4)", [id, t, code, o]);
    await client.query("INSERT INTO project_warehouses (id, tenant_id, project_id, code, name, created_by_user_id) VALUES ($1, $2, $3, 'WH-1', 'Main store (synthetic)', $4)", [ids.warehouse, t, p, o]);
    for (const material of [ids.material, ids.unlinked]) await client.query("INSERT INTO warehouse_inventory_transactions (id, tenant_id, project_id, warehouse_id, material_id, transaction_type, quantity_delta, unit_cost, value_delta, occurred_at, created_by_user_id) VALUES ($1, $2, $3, $4, $5, 'receipt', 30, 10, 300, now(), $6)", [randomUUID(), t, p, ids.warehouse, material, o]);
  });
  afterAll(async () => {
    for (const fixture of [a, other]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("NEGATIVE: with no BOQ link the material has no approved share — the board says so for every villa, and the server refuses to reserve", async () => {
    const before = await board();
    expect(before.hasApprovedShare).toBe(false);
    expect(before.villas.map(villa => villa.share)).toEqual([null, null, null]);
    expect(await codeOf(reserve(a.asOwner, ids.v1, 1))).toBe("PROJECT_OS_RESERVATION_NO_APPROVED_SHARE");
    expect((await board()).reservations).toEqual([]);
  });

  it("a BOQ link (project.wbs.manage) makes the share: model A 50 m² × 0.4 = 20 bags a villa, model B none; the site engineer may not make the link", async () => {
    expect(await codeOf(a.callerFor(a.people.site).warehouses.saveMaterialBoqLink({ ...scope(), materialId: ids.material, boqItemId: ids.boq, factor: 0.4 }))).not.toBeNull();
    await a.asOwner.warehouses.saveMaterialBoqLink({ ...scope(), materialId: ids.material, boqItemId: ids.boq, factor: 0.4 });
    const now = await board();
    expect(now.villas.map(villa => [villa.unitNumber, villa.share, villa.remaining])).toEqual([[1, 20, 20], [2, 20, 20], [3, null, null]]);
    expect(now).toMatchObject({ onHand: 30, reservedOpen: 0, free: 30 });
    // the options the screen picks from: the warehouse, the active BOQ item, and the link just made (with its factor); the site engineer reads none of it
    const options = await a.asOwner.warehouses.reservationOptions(scope());
    expect(options.warehouses.map(warehouse => warehouse.id)).toContain(ids.warehouse);
    expect(options.materials.find(material => material.id === ids.material)?.boqLinks).toEqual([{ boqCode: expect.any(String), factor: 0.4 }]);
    expect(options.materials.find(material => material.id === ids.unlinked)?.boqLinks).toEqual([]);
    expect(await codeOf(a.callerFor(a.people.site).warehouses.reservationOptions(scope()))).not.toBeNull();
    expect(await codeOf(reserve(a.asOwner, ids.v3, 1))).toBe("PROJECT_OS_RESERVATION_NO_APPROVED_SHARE"); // model B: no share
    expect(await codeOf(a.asOwner.warehouses.reserveForUnit({ ...scope(), warehouseId: ids.warehouse, materialId: ids.unlinked, pmcUnitId: ids.v1, quantity: 1 }))).toBe("PROJECT_OS_RESERVATION_NO_APPROVED_SHARE");
  });

  it("reserves within the share; refuses over the villa's share and over the free stock; the site engineer may not reserve", async () => {
    expect(await codeOf(reserve(a.callerFor(a.people.site), ids.v1, 1))).not.toBeNull();
    expect(await codeOf(reserve(a.asOwner, ids.v1, 21))).toBe("PROJECT_OS_RESERVATION_OVER_SHARE");
    await reserve(a.asOwner, ids.v1, 15);
    expect(await codeOf(reserve(a.asOwner, ids.v1, 6))).toBe("PROJECT_OS_RESERVATION_OVER_SHARE"); // 15 + 6 > 20
    expect(await codeOf(reserve(a.asOwner, ids.v2, 16))).toBe("PROJECT_OS_RESERVATION_OVER_STOCK"); // 30 − 15 = 15 free
    const now = await board();
    expect(now).toMatchObject({ onHand: 30, reservedOpen: 15, free: 15 });
    expect(now.villas.find(villa => villa.unitNumber === 1)).toMatchObject({ held: 15, remaining: 5 });
    const audit = await client.query("SELECT count(*)::int AS n FROM audit_logs WHERE tenant_id = $1 AND action = 'warehouse.material_reserved'", [a.tenantId]);
    expect(audit.rows[0].n).toBe(1);
  });

  it("two reservations at the same moment for villa 2, 10 bags each, when 15 are free: exactly one is written, the stock is never over-reserved", async () => {
    const results = await Promise.allSettled([reserve(a.asOwner, ids.v2, 10), reserve(a.asOwner, ids.v2, 10)]);
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    const refused = results.find(result => result.status === "rejected") as PromiseRejectedResult;
    expect(String(refused.reason?.message)).toMatch(/PROJECT_OS_RESERVATION_OVER_(STOCK|SHARE)/);
    const now = await board();
    expect(now).toMatchObject({ onHand: 30, reservedOpen: 25, free: 5 });
    expect(now.reservedOpen).toBeLessThanOrEqual(now.onHand);
  });

  it("a partial issue against villa 1's reservation lowers the shelf and the reservation's open part together (no double count); an issue without a reservation may not take reserved stock", async () => {
    const reservation = (await board()).reservations.find(item => item.unitNumber === 1)!;
    const issue = (quantity: number, reservationId?: string) => a.asOwner.warehouses.issueToCell({ ...scope(), warehouseId: ids.warehouse, materialId: ids.material, pmcUnitId: ids.v1, pmcActivityDefinitionId: ids.defA, issuedQuantity: quantity, issuedAt: new Date(), ...(reservationId ? { reservationId } : {}) });
    await issue(6, reservation.id);
    expect(await stock()).toBe(24);
    const after = await board();
    expect(after).toMatchObject({ onHand: 24, reservedOpen: 19, free: 5 }); // free is unchanged: the 6 came out of villa 1's reservation
    expect(after.reservations.find(item => item.id === reservation.id)).toMatchObject({ issued: 6, open: 9, status: "open" });
    expect(after.villas.find(villa => villa.unitNumber === 1)).toMatchObject({ held: 15, remaining: 5 }); // issued + open still count against the share
    expect(await codeOf(issue(10, reservation.id))).toBe("PROJECT_OS_ISSUE_OVER_RESERVATION");
    expect(await codeOf(issue(6))).toBe("PROJECT_OS_ISSUE_RESERVED_STOCK"); // only 5 are free
    await issue(5); // the free part may still be issued without a reservation
    expect(await stock()).toBe(19);
    expect(await codeOf(issue(1, (await board()).reservations.find(item => item.unitNumber === 2)!.id))).toBe("PROJECT_OS_ISSUE_RESERVATION_MISMATCH"); // villa 2's reservation, villa 1's cell
  });

  it("a release frees the open part again and closes the reservation; a closed reservation cannot be released twice", async () => {
    const reservation = (await board()).reservations.find(item => item.unitNumber === 2)!;
    expect(await codeOf(a.asOwner.warehouses.releaseReservation({ ...scope(), reservationId: reservation.id, quantity: 11 }))).toBe("PROJECT_OS_RELEASE_QUANTITY_INVALID");
    await a.asOwner.warehouses.releaseReservation({ ...scope(), reservationId: reservation.id, quantity: 4 });
    expect((await board()).reservations.find(item => item.id === reservation.id)).toMatchObject({ released: 4, open: 6, status: "open" });
    await a.asOwner.warehouses.releaseReservation({ ...scope(), reservationId: reservation.id });
    const now = await board();
    expect(now.reservations.find(item => item.id === reservation.id)).toMatchObject({ released: 10, open: 0, status: "closed" });
    expect(now).toMatchObject({ onHand: 19, reservedOpen: 9, free: 10 });
    expect(await codeOf(a.asOwner.warehouses.releaseReservation({ ...scope(), reservationId: reservation.id }))).toBe("PROJECT_OS_RESERVATION_CLOSED");
  });

  it("ISOLATION: another company's owner can neither read this board nor reserve or release here — with its own company or with this one", async () => {
    const reservation = (await board()).reservations[0];
    expect(await codeOf(other.asOwner.warehouses.reservationBoard({ tenantId: other.tenantId, projectId: a.projectId, warehouseId: ids.warehouse, materialId: ids.material }))).not.toBeNull();
    expect(await codeOf(other.asOwner.warehouses.reservationBoard({ ...scope(), warehouseId: ids.warehouse, materialId: ids.material }))).not.toBeNull();
    expect(await codeOf(other.asOwner.warehouses.reserveForUnit({ tenantId: other.tenantId, projectId: other.projectId, warehouseId: ids.warehouse, materialId: ids.material, pmcUnitId: ids.v1, quantity: 1 }))).not.toBeNull();
    expect(await codeOf(other.asOwner.warehouses.releaseReservation({ tenantId: other.tenantId, projectId: other.projectId, reservationId: reservation.id }))).not.toBeNull();
    expect((await board()).reservations.find(item => item.id === reservation.id)?.status).toBe(reservation.status);
  });
});
