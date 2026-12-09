import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

// Q-92: billing eligibility per villa × item — what is approved, what a certificate holds, and remaining = approved − billed — on a real database, through
// the real router, as the restricted application role; synthetic data only. Proven: the same villa × item is never billed twice, even by two certificates
// at once; a cancelled certificate lets go of its confirmations (before, they could never be billed again); the warning before the same cell is billed
// again; no money in the reply; scope and isolation.
const SLUG = "q92-be";
const SLUG_B = "q92-be-b";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const KEYS = ["owner", "site", "site2", "finance", "pm", "siteOther", "ownerB"] as const;
type Key = (typeof KEYS)[number];
const ids = {} as Record<Key, number>;
const callerFor = (key: Key) => appRouter.createCaller({ user: { id: ids[key], openId: `q92b-${key}`, name: `Q92 ${key}`, email: `q92b-${key}@q92.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const P = crypto.randomUUID(); // never reused: the certificates of an earlier run stay
const P2 = crypto.randomUUID();
const U = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
const ACT = [crypto.randomUUID(), crypto.randomUUID()];
let connection: fixtureDb.Connection; let tenantId = ""; let subA = ""; let subB = ""; let subOther = ""; let boqId = "";

async function clear() {
  for (const slug of [SLUG, SLUG_B]) {
    const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug = ?", [slug]);
    for (const { id } of companies) {
      // a certificate is a financial record and is never deleted: the confirmations let go of it, and each run uses a project id of its own
      await connection.query("UPDATE subcontract_work_confirmations SET certificate_id = NULL WHERE tenantId = ?", [id]).catch(() => undefined);
      for (const table of ["subcontract_activity_boq_links", "subcontract_work_confirmation_lines", "subcontract_work_confirmations", "subcontract_contracts", "boq_items", "pmc_qc_receipts", "pmc_unit_activity_progress", "pmc_activity_definitions", "pmc_activity_stages", "pmc_activity_groups", "pmc_units", "pmc_blocks", "pmc_zones"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
      await connection.query("DELETE FROM membership_roles WHERE membershipId IN (SELECT id FROM memberships WHERE tenantId = ?)", [id]);
      await connection.query("DELETE FROM role_permissions WHERE roleId IN (SELECT id FROM roles WHERE tenantId = ?)", [id]);
      for (const table of ["role_template_removals", "roles", "memberships", "tenant_entitlements", "tenant_licenses", "subscriptions", "projects"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]).catch(() => undefined);
      await connection.query("DELETE FROM companies WHERE id = ?", [id]);
    }
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'q92b-%'");
}
const scope = () => ({ tenantId, projectId: P });
type Line = ({ kind: "unit"; pmcUnitId: string; pmcActivityDefinitionId: string; percent: number } | { kind: "quantity"; boqItemId: string; quantity: number }) & { correctsLineId?: string; historical?: boolean };
const unit = (u: number, a: number, percent: number): Line => ({ kind: "unit", pmcUnitId: U[u], pmcActivityDefinitionId: ACT[a], percent });
const create = (key: Key, number: string, subcontractId: string, lines: Line[]) => callerFor(key).workConfirmations.create({ ...scope(), subcontractId, confirmationNumber: number, periodStart: "2026-11-01", periodEnd: "2026-11-15", lines });
const move = (key: Key, confirmationId: string, nextStatus: "submitted" | "approved" | "rejected" | "cancelled", reason?: string) => callerFor(key).workConfirmations.transition({ ...scope(), confirmationId, nextStatus, reason });
const list = async (key: Key = "owner") => callerFor(key).workConfirmations.list(scope());
const statusOf = async (number: string) => (await list()).find(item => item.number === number)?.status;

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Q-92: billing eligibility per villa × item", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${KEYS.map(() => "(?, ?, ?, 'user')").join(",")}`, KEYS.flatMap(key => [`q92b-${key}`, `Q92 ${key}`, `q92b-${key}@q92.example.test`]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'q92b-%'");
    for (const key of KEYS) ids[key] = rows.find(row => row.openId === `q92b-${key}`)!.id;
    ({ tenantId } = await callerFor("owner").tenant.create({ legalName: "Q92 BE Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    await callerFor("ownerB").tenant.create({ legalName: "Q92 BE Other Co.", slug: SLUG_B, packageCode: "ALL-IN-ONE" });
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'Q92-1', 'WC one', 'villas', 'SAR', 'active'), (?, ?, 'Q92-2', 'WC two', 'villas', 'SAR', 'active')", [P, tenantId, P2, tenantId]);
    await connection.query("INSERT INTO pmc_zones (id, tenantId, projectId, code, name) VALUES ('q92-z', ?, ?, 'Z1', 'Zone 1')", [tenantId, P]);
    await connection.query("INSERT INTO pmc_blocks (id, tenantId, projectId, zoneId, code, name) VALUES ('q92-b', ?, ?, 'q92-z', 'B1', 'Block 1')", [tenantId, P]);
    for (const [index, id] of U.entries()) await connection.query("INSERT INTO pmc_units (id, tenantId, projectId, blockId, unitNumber, modelCode, saleStatus, unitWeight) VALUES (?, ?, ?, 'q92-b', ?, 'MDL-A', 'available', 1)", [id, tenantId, P, index + 1]);
    await connection.query("INSERT INTO pmc_activity_groups (id, tenantId, projectId, code, name) VALUES ('q92-g', ?, ?, 'G01', 'Finishes')", [tenantId, P]);
    await connection.query("INSERT INTO pmc_activity_stages (id, tenantId, projectId, groupId, code, name) VALUES ('q92-s', ?, ?, 'q92-g', 'S01', 'Finishes')", [tenantId, P]);
    await connection.query("INSERT INTO pmc_activity_definitions (id, tenantId, projectId, groupId, stageId, modelCode, code, name, weightPercent) VALUES (?, ?, ?, 'q92-g', 'q92-s', 'MDL-A', 'PLASTER', 'Plaster', 50), (?, ?, ?, 'q92-g', 'q92-s', 'MDL-A', 'PAINT', 'Paint', 50)", [ACT[0], tenantId, P, ACT[1], tenantId, P]);
    const owner = callerFor("owner");
    ({ id: boqId } = await owner.boq.create({ ...scope(), code: "Q92-TILE", description: "Synthetic floor tiles", unitOfMeasure: "m2", quantity: 100, unitRate: 85 }));
    await owner.subcontracts.create({ ...scope(), code: "Q92-A", title: "Synthetic finishes A", subcontractorName: "Synthetic Finishers A", contractValue: 500000 });
    await owner.subcontracts.create({ ...scope(), code: "Q92-B", title: "Synthetic finishes B", subcontractorName: "Synthetic Finishers B", contractValue: 400000 });
    await owner.subcontracts.create({ tenantId, projectId: P2, code: "Q92-O", title: "Other project", subcontractorName: "Synthetic Other", contractValue: 1000 });
    const contracts = await owner.subcontracts.list(scope());
    subA = contracts.find(item => item.code === "Q92-A")!.id; subB = contracts.find(item => item.code === "Q92-B")!.id;
    subOther = (await owner.subcontracts.list({ tenantId, projectId: P2 }))[0].id;
    const templateRole = async (roleCode: string) => (await connection.query<{ id: string }[]>("SELECT id FROM roles WHERE tenantId = ? AND code = ?", [tenantId, roleCode]))[0][0]!.id;
    for (const [key, roleCode, project] of [["site", "SITE_ENGINEER", P], ["site2", "SITE_ENGINEER", P], ["finance", "FINANCE_MANAGER", P], ["pm", "PROJECT_MANAGER", P], ["siteOther", "SITE_ENGINEER", P2]] as const) await owner.tenant.assignMember({ tenantId, targetUserId: ids[key], roleId: await templateRole(roleCode), scopeType: "project", scopeId: project });
    await connection.query("UPDATE memberships SET status = 'active' WHERE tenantId = ?", [tenantId]);
  });
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } });

  const approve = async (id: string) => { await move("site", id, "submitted"); return move("finance", id, "approved"); };
  const eligibility = (key: Key = "finance", subcontractId = subA) => callerFor(key).workConfirmations.billingEligibility({ ...scope(), subcontractId });
  const certify = (key: Key, number: string, confirmationIds: string[]) => code(callerFor(key).subcontracts.createCertificate({ ...scope(), subcontractId: subA, certificateNumber: number, periodStart: new Date("2026-11-01"), periodEnd: new Date("2026-11-15"), lines: [], confirmationIds }));
  const certificates = async () => callerFor("owner").subcontracts.listCertificates({ ...scope(), subcontractId: subA });
  const villa = async (unitNumber: number) => (await eligibility()).villas.find(row => row.unitNumber === unitNumber && row.activityCode === "PLASTER")!;
  const billedQuantity = async () => { const [[row]] = await connection.query<{ q: string }[]>("SELECT COALESCE(SUM(l.current_quantity), 0)::text AS q FROM subcontract_certificate_lines l JOIN subcontract_certificates c ON c.id = l.certificate_id WHERE c.subcontract_id = ? AND c.status <> 'cancelled'", [subA]); return Number(row.q); };
  let wc1 = ""; let wc2 = "";

  it("approved, billed and remaining per villa × activity; the warning before a villa billed once is billed again; no money anywhere", async () => {
    // plaster is paid under the tiles item: 10 m2 per villa (the subcontract's link), so 100% of a villa = 10 m2
    await callerFor("finance").workConfirmations.setActivityBoqLinks({ ...scope(), subcontractId: subA, links: [{ pmcActivityDefinitionId: ACT[0], boqItemId: boqId, quantityPerUnit: 10 }] });
    wc1 = (await create("site", "WC-1", subA, [unit(0, 0, 60)])).id; await approve(wc1);
    wc2 = (await create("site", "WC-2", subA, [unit(0, 0, 40), unit(1, 0, 100)])).id; await approve(wc2);
    await create("site", "WC-3", subA, [unit(2, 0, 30)]); // a draft: pending, never billable
    expect(await villa(1)).toMatchObject({ approved: 100, billed: 0, remaining: 100, awaiting: ["WC-1", "WC-2"], repeat: false });
    expect(await villa(3)).toMatchObject({ approved: 0, pending: 30, remaining: 0, awaiting: [] });
    expect(await certify("finance", "SC-1", [wc1])).toBe("no error");
    const one = await villa(1);
    expect(one).toMatchObject({ approved: 100, billed: 60, remaining: 40, billedIn: ["SC-1"], awaiting: ["WC-2"], repeat: true });
    expect(await villa(2)).toMatchObject({ approved: 100, billed: 0, remaining: 100, repeat: false });
    expect((await eligibility()).repeats).toBe(1);
    // the site engineer reads it too (no money permission): no key names a rate, amount, price or value
    const read = JSON.stringify(await eligibility("site"));
    expect(read).not.toMatch(/rate|amount|price|value/i);
  });

  it("CONCURRENCY: two certificates at once pulling the same approved work — exactly one passes; the villa is billed once and remaining = approved − billed", async () => {
    const [c1] = await certificates();
    await callerFor("finance").subcontracts.transitionCertificate({ ...scope(), certificateId: c1.id, nextStatus: "submitted" });
    await callerFor("pm").subcontracts.transitionCertificate({ ...scope(), certificateId: c1.id, nextStatus: "approved" });
    const results = await Promise.all([certify("finance", "SC-2", [wc2]), certify("pm", "SC-3", [wc2])]);
    expect(results.filter(result => result === "no error")).toHaveLength(1);
    expect(results.find(result => result !== "no error")).toMatch(/PROJECT_OS_(CERTIFICATE_OPEN_EXISTS|WORK_CONFIRMATION_ALREADY_PULLED)/);
    expect((await certificates()).filter(row => ["SC-2", "SC-3"].includes(row.certificateNumber))).toHaveLength(1);
    expect(await villa(1)).toMatchObject({ approved: 100, billed: 100, remaining: 0, awaiting: [], repeat: false });
    expect(await villa(2)).toMatchObject({ approved: 100, billed: 100, remaining: 0 });
    // in m2: two villas × 100% × 10 m2 = 20 approved, and 20 billed — never more
    expect(await billedQuantity()).toBe(20);
    // NEGATIVE: the same work again, into another certificate, is refused with nothing written
    const winner = (await certificates()).find(row => ["SC-2", "SC-3"].includes(row.certificateNumber))!;
    await callerFor(winner.createdByUserId === ids.finance ? "finance" : "pm").subcontracts.transitionCertificate({ ...scope(), certificateId: winner.id, nextStatus: "submitted" });
    expect(await certify("finance", "SC-4", [wc2])).toBe("PROJECT_OS_WORK_CONFIRMATION_ALREADY_PULLED");
    expect(await billedQuantity()).toBe(20);
  });

  it("a cancelled certificate bills nothing and lets go of its confirmations, audited — they are billed again exactly once (failed before: ALREADY_PULLED forever)", async () => {
    const winner = (await certificates()).find(row => ["SC-2", "SC-3"].includes(row.certificateNumber))!;
    await callerFor("finance").subcontracts.transitionCertificate({ ...scope(), certificateId: winner.id, nextStatus: "cancelled" });
    expect(await villa(1)).toMatchObject({ billed: 60, remaining: 40, awaiting: ["WC-2"], repeat: true });
    expect(await villa(2)).toMatchObject({ billed: 0, remaining: 100 });
    expect(await billedQuantity()).toBe(6);
    const [[audit]] = await connection.query<{ metadata: string }[]>("SELECT metadata FROM audit_logs WHERE tenantId = ? AND action = 'project.subcontract_certificate_transitioned' AND entityId = ? ORDER BY createdAt DESC LIMIT 1", [tenantId, winner.id]);
    expect(JSON.parse(audit.metadata)).toMatchObject({ nextStatus: "cancelled", releasedConfirmationIds: [wc2] });
    expect(await certify("finance", "SC-5", [wc2])).toBe("no error");
    expect(await villa(1)).toMatchObject({ billed: 100, remaining: 0, billedIn: ["SC-1", "SC-5"] });
    expect(await billedQuantity()).toBe(20);
  });

  it("SCOPE and ISOLATION: another project's subcontract is not found; another project's engineer and another company read nothing", async () => {
    expect(await code(eligibility("finance", subOther))).toBe("PROJECT_OS_SUBCONTRACT_NOT_FOUND");
    expect(await code(eligibility("siteOther"))).not.toBe("no error");
    expect(await code(callerFor("ownerB").workConfirmations.billingEligibility({ ...scope(), subcontractId: subA }))).not.toBe("no error");
  });
});
