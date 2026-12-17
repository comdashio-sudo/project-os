import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// Q-93 (batch 1): the BOQ on the master plan — planned, executed, approved and invoiced per villa, per block and for the project. On a real database,
// through the real router, as the restricted application role; synthetic data only (every name and number is built here).
//
// The project: block B1 (villas 1, 2 — model A), block B2 (villa 3 — model A, villa 4 — model B).
// BOQ: TILE at 85 SAR/m², PAINT at 20 SAR/m². Subcontract A links PLASTER (model A) → TILE, 10 m² per villa, and PAINT (model A) → PAINT, 50 m² per villa.
// Model B's activity has no link (a gap, counted, not guessed). So a model-A villa plans 10 × 85 + 50 × 20 = 1,850 SAR.
const SLUG = "q93-boq";
const SLUG_B = "q93-boq-b";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const KEYS = ["owner", "site", "finance", "ownerB"] as const;
type Key = (typeof KEYS)[number];
const ids = {} as Record<Key, number>;
const callerFor = (key: Key) => appRouter.createCaller({ user: { id: ids[key], openId: `q93b-${key}`, name: `Q93 ${key}`, email: `q93b-${key}@q93.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const P = "93aa0000-0000-4000-8000-000000000001";
const P2 = "93aa0000-0000-4000-8000-000000000002";
const U = ["93aa0000-0000-4000-8000-0000000000a1", "93aa0000-0000-4000-8000-0000000000a2", "93aa0000-0000-4000-8000-0000000000a3", "93aa0000-0000-4000-8000-0000000000a4"];
const PLASTER = "93aa0000-0000-4000-8000-0000000000b1";
const PAINT = "93aa0000-0000-4000-8000-0000000000b2";
const PLASTER_B = "93aa0000-0000-4000-8000-0000000000b3";
let connection: fixtureDb.Connection; let tenantId = ""; let subA = "";

async function clear() {
  for (const slug of [SLUG, SLUG_B]) {
    const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug = ?", [slug]);
    for (const { id } of companies) {
      for (const table of ["audit_logs", "subcontract_certificate_lines", "subcontract_activity_boq_links", "subcontract_work_confirmation_lines", "subcontract_work_confirmations", "subcontract_certificates", "subcontract_contracts", "boq_items", "pmc_unit_activity_progress", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "pmc_units", "pmc_blocks", "pmc_zones"]) {
        if (table === "subcontract_certificate_lines") await connection.query("DELETE FROM subcontract_certificate_lines WHERE certificateId IN (SELECT id FROM subcontract_certificates WHERE tenantId = ?)", [id]).catch(() => undefined);
        else await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
      }
      await connection.query("DELETE FROM membership_roles WHERE membershipId IN (SELECT id FROM memberships WHERE tenantId = ?)", [id]);
      await connection.query("DELETE FROM role_permissions WHERE roleId IN (SELECT id FROM roles WHERE tenantId = ?)", [id]);
      for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
      await connection.query("DELETE FROM companies WHERE id = ?", [id]);
    }
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'q93b-%'");
}
const scope = () => ({ tenantId, projectId: P });
const unitLine = (unit: number, activity: string, percent: number) => ({ kind: "unit" as const, pmcUnitId: U[unit], pmcActivityDefinitionId: activity, percent });
async function approvedConfirmation(number: string, lines: ReturnType<typeof unitLine>[]) {
  const { id } = await callerFor("site").workConfirmations.create({ ...scope(), subcontractId: subA, confirmationNumber: number, periodStart: "2026-11-01", periodEnd: "2026-11-15", lines });
  await callerFor("site").workConfirmations.transition({ ...scope(), confirmationId: id, nextStatus: "submitted" });
  await callerFor("finance").workConfirmations.transition({ ...scope(), confirmationId: id, nextStatus: "approved" });
  return id;
}
const rollup = (key: Key = "owner") => callerFor(key).masterPlans.boqByVilla(scope());
const measures = (row: { planned: number | null; executed: number | null; approved: number | null; invoiced: number | null }) => [row.planned, row.executed, row.approved, row.invoiced];

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-93: the BOQ per villa and block on the master plan", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${KEYS.map(() => "(?, ?, ?, 'user')").join(",")}`, KEYS.flatMap(key => [`q93b-${key}`, `Q93 ${key}`, `q93b-${key}@q93.example.test`]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'q93b-%'");
    for (const key of KEYS) ids[key] = rows.find(row => row.openId === `q93b-${key}`)!.id;
    ({ tenantId } = await callerFor("owner").tenant.create({ legalName: "Q93 BOQ Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    await callerFor("ownerB").tenant.create({ legalName: "Q93 BOQ Other Co.", slug: SLUG_B, packageCode: "ALL-IN-ONE" });
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'Q93-1', 'BOQ one', 'villas', 'SAR', 'active'), (?, ?, 'Q93-2', 'BOQ two', 'villas', 'SAR', 'active')", [P, tenantId, P2, tenantId]);
    await connection.query("INSERT INTO pmc_zones (id, tenantId, projectId, code, name) VALUES ('q93-z', ?, ?, 'Z1', 'Zone 1')", [tenantId, P]);
    await connection.query("INSERT INTO pmc_blocks (id, tenantId, projectId, zoneId, code, name) VALUES ('q93-b1', ?, ?, 'q93-z', 'B1', 'Block 1'), ('q93-b2', ?, ?, 'q93-z', 'B2', 'Block 2')", [tenantId, P, tenantId, P]);
    const villas: [string, string, number, string][] = [[U[0], "q93-b1", 1, "MDL-A"], [U[1], "q93-b1", 2, "MDL-A"], [U[2], "q93-b2", 3, "MDL-A"], [U[3], "q93-b2", 4, "MDL-B"]];
    for (const [id, block, number, model] of villas) await connection.query("INSERT INTO pmc_units (id, tenantId, projectId, blockId, unitNumber, modelCode, saleStatus, unitWeight) VALUES (?, ?, ?, ?, ?, ?, 'available', 1)", [id, tenantId, P, block, number, model]);
    await connection.query("INSERT INTO pmc_activity_groups (id, tenantId, projectId, code, name) VALUES ('q93-g', ?, ?, 'G01', 'Finishes')", [tenantId, P]);
    await connection.query("INSERT INTO pmc_activity_stages (id, tenantId, projectId, groupId, code, name) VALUES ('q93-s', ?, ?, 'q93-g', 'S01', 'Finishes')", [tenantId, P]);
    await connection.query("INSERT INTO pmc_activity_definitions (id, tenantId, projectId, groupId, stageId, modelCode, code, name, weightPercent) VALUES (?, ?, ?, 'q93-g', 'q93-s', 'MDL-A', 'PLASTER', 'Plaster', 50), (?, ?, ?, 'q93-g', 'q93-s', 'MDL-A', 'PAINT', 'Paint', 50), (?, ?, ?, 'q93-g', 'q93-s', 'MDL-B', 'PLASTER', 'Plaster', 100)", [PLASTER, tenantId, P, PAINT, tenantId, P, PLASTER_B, tenantId, P]);
    // the site's progress: villa 1 plaster done and paint done waiting for review; villa 2 plaster in progress (no percent: adds nothing); villa 3 plaster done
    const progress: [string, string, string][] = [[U[0], PLASTER, "COMPLETE"], [U[0], PAINT, "UNDER_REVIEW"], [U[1], PLASTER, "IN_PROGRESS"], [U[2], PLASTER, "COMPLETE"], [U[3], PLASTER_B, "COMPLETE"]];
    for (const [index, [unit, activity, status]] of progress.entries()) await connection.query("INSERT INTO pmc_unit_activity_progress (id, tenantId, projectId, unitId, activityDefinitionId, status) VALUES (?, ?, ?, ?, ?, ?)", [`q93-p${index}`, tenantId, P, unit, activity, status]);
    const owner = callerFor("owner");
    const { id: tile } = await owner.boq.create({ ...scope(), code: "Q93-TILE", description: "Synthetic plaster backing", unitOfMeasure: "m2", quantity: 1000, unitRate: 85 });
    const { id: paint } = await owner.boq.create({ ...scope(), code: "Q93-PAINT", description: "Synthetic paint", unitOfMeasure: "m2", quantity: 5000, unitRate: 20 });
    await owner.subcontracts.create({ ...scope(), code: "Q93-A", title: "Synthetic finishes A", subcontractorName: "Synthetic Finishers A", contractValue: 500000 });
    subA = (await owner.subcontracts.list(scope())).find(item => item.code === "Q93-A")!.id;
    await owner.workConfirmations.setActivityBoqLinks({ ...scope(), subcontractId: subA, links: [{ pmcActivityDefinitionId: PLASTER, boqItemId: tile, quantityPerUnit: 10 }, { pmcActivityDefinitionId: PAINT, boqItemId: paint, quantityPerUnit: 50 }] });
    const templateRole = async (roleCode: string) => (await connection.query<{ id: string }[]>("SELECT id FROM roles WHERE tenantId = ? AND code = ?", [tenantId, roleCode]))[0][0]!.id;
    for (const [key, roleCode] of [["site", "SITE_ENGINEER"], ["finance", "FINANCE_MANAGER"]] as const) await owner.tenant.assignMember({ tenantId, targetUserId: ids[key], roleId: await templateRole(roleCode), scopeType: "project", scopeId: P });
    await connection.query("UPDATE memberships SET status = 'active' WHERE tenantId = ?", [tenantId]);

    // approved and invoiced: WC-1 (villa 1 plaster 100%, villa 2 plaster 50%) pulled into an approved certificate; WC-2 (villa 3 paint 30%) approved, not
    // invoiced; WC-3 (villa 3 plaster 100%) only sent — not approved, counts nowhere
    const first = await approvedConfirmation("Q93-WC1", [unitLine(0, PLASTER, 100), unitLine(1, PLASTER, 50)]);
    await approvedConfirmation("Q93-WC2", [unitLine(2, PAINT, 30)]);
    const { id: sent } = await callerFor("site").workConfirmations.create({ ...scope(), subcontractId: subA, confirmationNumber: "Q93-WC3", periodStart: "2026-11-16", periodEnd: "2026-11-30", lines: [unitLine(2, PLASTER, 100)] });
    await callerFor("site").workConfirmations.transition({ ...scope(), confirmationId: sent, nextStatus: "submitted" });
    await callerFor("finance").subcontracts.createCertificate({ ...scope(), subcontractId: subA, certificateNumber: "Q93-C1", periodStart: new Date("2026-11-01"), periodEnd: new Date("2026-11-15"), lines: [], confirmationIds: [first] });
    const [certificate] = await owner.subcontracts.listCertificates({ ...scope(), subcontractId: subA });
    await callerFor("finance").subcontracts.transitionCertificate({ ...scope(), certificateId: certificate.id, nextStatus: "submitted" });
    await owner.subcontracts.transitionCertificate({ ...scope(), certificateId: certificate.id, nextStatus: "approved" }); // whoever prepared it does not approve it
  });
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } });

  it("POSITIVE: each villa's planned, executed, approved and invoiced money; villas sum to their block and blocks to the project, exactly", async () => {
    const result = await rollup();
    expect(result.moneyVisible).toBe(true);
    const villas = result.blocks.flatMap(block => block.villas.map(villa => [block.code, villa.unitNumber, ...measures(villa)]));
    expect(villas).toEqual([
      ["B1", 1, 1850, 1850, 850, 850], // plaster + paint planned; both executed (paint under review); plaster 100% approved and invoiced
      ["B1", 2, 1850, 0, 425, 425], // in progress adds nothing to executed; plaster 50% approved and invoiced
      ["B2", 3, 1850, 850, 300, 0], // plaster done; paint 30% approved, not yet in a certificate; the sent-only confirmation counts nowhere
      ["B2", 4, 0, 0, 0, 0], // model B: its activity has no BOQ link — nothing guessed
    ]);
    expect(result.blocks.map(block => [block.code, ...measures(block)])).toEqual([["B1", 3700, 1850, 1275, 1275], ["B2", 1850, 850, 300, 0]]);
    expect(measures(result)).toEqual([5550, 2700, 1575, 1275]);
    for (const block of result.blocks) for (const key of ["planned", "executed", "approved", "invoiced"] as const) expect(block.villas.reduce((sum, villa) => sum + villa[key]!, 0)).toBe(block[key]);
    for (const key of ["planned", "executed", "approved", "invoiced"] as const) expect(result.blocks.reduce((sum, block) => sum + block[key]!, 0)).toBe(result[key]);
    expect(result.gaps).toEqual({ activitiesWithoutLink: 1, unpricedApprovedLines: 0 });
  });

  it("NEGATIVE: whoever may not see BOQ money gets the same villas and blocks with no amount at all", async () => {
    const result = await rollup("site");
    expect(result.moneyVisible).toBe(false);
    expect(result.blocks.map(block => [block.code, block.villas.map(villa => villa.unitNumber)])).toEqual([["B1", [1, 2]], ["B2", [3, 4]]]);
    expect([measures(result), ...result.blocks.map(measures), ...result.blocks.flatMap(block => block.villas.map(measures))].flat().every(value => value === null)).toBe(true);
  });

  it("ISOLATION: another company is refused; another project of the same company shows none of this project's villas or money", async () => {
    expect(await code(callerFor("ownerB").masterPlans.boqByVilla(scope()))).toBe("PROJECT_OS_TENANT_ACCESS_DENIED");
    const other = await callerFor("owner").masterPlans.boqByVilla({ tenantId, projectId: P2 });
    expect([other.blocks, measures(other)]).toEqual([[], [0, 0, 0, 0]]);
  });
});
