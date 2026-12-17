import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import * as storage from "./storage";

// 15:45 (3), on a real database and through the real router: replacing the Master Plan drawing (a new file, its shapes and its confirmed links) is ONE
// request written in ONE transaction. A replace that fails in the middle leaves the drawing exactly as it was — the old file is still the active version
// after reopening, the old shapes and links are there, no audit row of the failed save is kept and the stored copy of the new file is removed again.
// Before, the screen sent the file, the unlinks, the shapes and the links as separate requests, so the same failure left the new file over the old shapes.
// Synthetic data only.
vi.mock("./storage", async importOriginal => (await import("./testing/memoryStorage")).memoryStorageModule(await importOriginal<typeof import("./storage")>()));

const SLUG = "mp-drawing-save";
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number, openId: string) => appRouter.createCaller({ user: { id: userId, openId, name: openId, email: `${openId}@mps.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const DXF = (tag: string) => Buffer.from(`0\nSECTION\n2\nENTITIES\n999\n${tag}\n0\nENDSEC\n0\nEOF\n`, "latin1");
const square = (x: number, y: number, size = 10) => [{ x, y }, { x: x + size, y }, { x: x + size, y: y + size }, { x, y: y + size }];

let connection: fixtureDb.Connection;
let tenantId = ""; let projectId = ""; let otherProjectId = ""; let versionId = ""; let otherVersionId = "";
const ids: Record<string, number> = {};
const KEYS = ["owner", "reader", "otherOwner"] as const;
type Key = (typeof KEYS)[number];
const callers = {} as Record<Key, ReturnType<typeof callerFor>>;
const unit: Record<string, string> = {};
const plan = () => ({ tenantId, projectId, masterPlanVersionId: versionId });

async function clear() {
  await connection.query("DROP TRIGGER IF EXISTS mps_test_refuse ON master_plan_drawing_links");
  await connection.query("DROP FUNCTION IF EXISTS mps_test_refuse()");
  const [companies] = await connection.query<{ id: string }[]>("SELECT id FROM companies WHERE slug IN (?, ?)", [SLUG, `${SLUG}-other`]);
  for (const { id } of companies) {
    for (const table of ["master_plan_drawing_links", "master_plan_drawing_polygons", "master_plan_drawing_versions", "master_plan_drawings", "master_plan_snapshots", "master_plan_visualization_rules", "master_plan_spatial_entities", "master_plan_versions", "master_plans"]) await connection.query(`DELETE FROM ${table} WHERE tenantId = ?`, [id]);
    await connection.query("DELETE FROM audit_logs WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM membership_invitations WHERE tenantId = ?", [id]);
    await connection.query("DELETE mr FROM membership_roles mr INNER JOIN memberships m ON m.id = mr.membershipId WHERE m.tenantId = ?", [id]);
    await connection.query("DELETE rp FROM role_permissions rp INNER JOIN roles r ON r.id = rp.roleId WHERE r.tenantId = ?", [id]);
    await connection.query("DELETE FROM roles WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM memberships WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM tenant_entitlements WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM subscriptions WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM projects WHERE tenantId = ?", [id]);
    await connection.query("DELETE FROM companies WHERE id = ?", [id]);
  }
  await connection.query("DELETE FROM users WHERE openId LIKE 'mps-%'");
}

/** The browser's half of a file: ask for the URL and PUT the bytes; the key is what the save names. */
async function uploadKey(who: Key, bytes: Buffer, fileName: string, project = projectId) {
  const target = await callers[who].directUploads.create({ tenantId, projectId: project, purpose: "masterPlanDrawing", fileName, contentType: "application/octet-stream" });
  storage.simulateBrowserUpload(target.uploadKey, bytes, "application/octet-stream");
  return target.uploadKey;
}
const storedDrawingFiles = async () => (await (storage as unknown as { storageList: (prefix: string) => Promise<Array<{ key: string }>> }).storageList(`tenants/${tenantId}/projects/${projectId}/master-plan-drawings/`)).map(item => item.key);
const auditCount = async () => Number((await connection.query<{ n: number }[]>("SELECT COUNT(*) AS n FROM audit_logs WHERE tenantId = ? AND action LIKE 'master_plans.drawing%'", [tenantId]))[0][0].n);
const versionCount = async () => Number((await connection.query<{ n: number }[]>("SELECT COUNT(*) AS n FROM master_plan_drawing_versions WHERE tenantId = ?", [tenantId]))[0][0].n);
const shapesOf = (layout: { polygons: Array<{ id: string; ref: string; points: unknown }> }) => layout.polygons.map(item => ({ ref: item.ref, points: item.points })).sort((a, b) => a.ref.localeCompare(b.ref));
const linksOf = (layout: { polygons: Array<{ id: string; ref: string }>; links: Array<{ polygonId: string; entityId: string | null }> }) => layout.links.map(link => [layout.polygons.find(item => item.id === link.polygonId)?.ref, link.entityId]).sort();

const V1 = { polygons: [{ ref: "P1", label: "B1-U-0001", points: square(0, 0) }, { ref: "P2", label: "B1-U-0002", points: square(20, 0) }] };
const V2 = { polygons: [{ ref: "Q1", label: "B1-U-0001", points: square(100, 100) }, { ref: "Q2", label: "B1-U-0002", points: square(120, 100) }, { ref: "Q3", label: "B1-U-0003", points: square(140, 100) }] };

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Master Plan drawing replace is one transaction (15:45 (3))", () => {
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    await clear();
    await connection.query(`INSERT INTO users (openId, name, email, role) VALUES ${KEYS.map(() => "(?, ?, ?, 'user')").join(",")}`, KEYS.flatMap(key => [`mps-${key}`, `MPS ${key}`, `mps-${key}@mps.example.test`]));
    const [rows] = await connection.query<{ id: number; openId: string }[]>("SELECT id, openId FROM users WHERE openId LIKE 'mps-%'");
    for (const key of KEYS) { ids[key] = rows.find(row => row.openId === `mps-${key}`)!.id; callers[key] = callerFor(ids[key], `mps-${key}`); }
    ({ tenantId } = await callers.owner.tenant.create({ legalName: "Drawing Save Co.", slug: SLUG, packageCode: "ALL-IN-ONE" }));
    await callers.otherOwner.tenant.create({ legalName: "Other Drawing Save Co.", slug: `${SLUG}-other`, packageCode: "ALL-IN-ONE" });
    projectId = "ad000000-0000-4000-8000-000000000001"; otherProjectId = "ad000000-0000-4000-8000-000000000002";
    await connection.query("INSERT INTO projects (id, tenantId, code, name, projectType, currency, status) VALUES (?, ?, 'MPS-1', 'Save villas', 'villas', 'SAR', 'active'), (?, ?, 'MPS-2', 'Second', 'villas', 'SAR', 'active')", [projectId, tenantId, otherProjectId, tenantId]);
    const reader = await callers.owner.tenant.createRole({ tenantId, code: "MPS_READER", name: "Drawing reader", productCode: "PROJECT", permissionCodes: ["project.read"] });
    await callers.owner.tenant.assignMember({ tenantId, targetUserId: ids.reader, roleId: reader.id, scopeType: "company" });
    await connection.query("UPDATE memberships SET status = 'active' WHERE tenantId = ?", [tenantId]);
    versionId = (await callers.owner.masterPlans.create({ tenantId, projectId, code: "MPS-PLAN", title: "Save plan" })).versionId;
    otherVersionId = (await callers.owner.masterPlans.create({ tenantId, projectId: otherProjectId, code: "MPS-PLAN-2", title: "Second plan" })).versionId;
    for (const [key, code] of [["u1", "B1-U-0001"], ["u2", "B1-U-0002"], ["u3", "B1-U-0003"]] as const) {
      unit[key] = (await callers.owner.masterPlans.createSpatialEntity({ ...plan(), code, name: `Entity ${code}`, entityType: "unit", geometry: { x: 5, y: 5, width: 20, height: 20 }, status: "not_started", progressPercent: 0 })).id;
    }
  }, 120_000);
  afterAll(async () => { if (connection) { await clear(); await connection.end(); } });

  it("POSITIVE: the first save stores the file as version 1, its shapes and its confirmed links, in one call", async () => {
    const saved = await callers.owner.masterPlans.saveDrawing({ ...plan(), uploadKey: await uploadKey("owner", DXF("v1"), "plan-v1.dxf"), fileName: "plan-v1.dxf", ...V1, links: [{ ref: "P1", unitId: unit.u1 }] });
    expect(saved).toMatchObject({ versionNumber: 1, added: 2, updated: 0, removed: 0, linked: 1, unlinked: 0 });
    const layout = await callers.reader.masterPlans.drawingLayout(plan());
    expect(layout.latestVersion).toMatchObject({ versionNumber: 1, fileName: "plan-v1.dxf" });
    expect(shapesOf(layout)).toEqual([{ ref: "P1", points: square(0, 0) }, { ref: "P2", points: square(20, 0) }]);
    expect(linksOf(layout)).toEqual([["P1", unit.u1]]);
    expect(await storedDrawingFiles()).toHaveLength(1);
  });

  it("NEGATIVE: a replace that fails in the middle (the links step) leaves the drawing as it was — v1 still active after reopening, its shapes and link intact, no v2, no audit row, no stored file", async () => {
    const before = await callers.reader.masterPlans.drawingLayout(plan());
    const audits = await auditCount();
    await connection.query(`CREATE FUNCTION mps_test_refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.tenant_id = '${tenantId}' THEN RAISE EXCEPTION 'mps test: refused'; END IF; RETURN NEW; END $$`);
    await connection.query("CREATE TRIGGER mps_test_refuse BEFORE INSERT ON master_plan_drawing_links FOR EACH ROW EXECUTE FUNCTION mps_test_refuse()");
    try {
      // v2 drops P1/P2 (so v1's link is taken away first), writes three new shapes, then fails on the first new link
      await expect(callers.owner.masterPlans.saveDrawing({ ...plan(), uploadKey: await uploadKey("owner", DXF("v2"), "plan-v2.dxf"), fileName: "plan-v2.dxf", ...V2, links: [{ ref: "Q1", unitId: unit.u1 }, { ref: "Q2", unitId: unit.u2 }] })).rejects.toThrow();
    } finally {
      await connection.query("DROP TRIGGER IF EXISTS mps_test_refuse ON master_plan_drawing_links");
      await connection.query("DROP FUNCTION IF EXISTS mps_test_refuse()");
    }
    const reopened = await callers.reader.masterPlans.drawingLayout(plan());
    expect(reopened.latestVersion).toMatchObject({ id: before.latestVersion!.id, versionNumber: 1, fileName: "plan-v1.dxf" });
    expect(shapesOf(reopened)).toEqual(shapesOf(before));
    expect(reopened.polygons.map(item => item.id).sort()).toEqual(before.polygons.map(item => item.id).sort());
    expect(linksOf(reopened)).toEqual([["P1", unit.u1]]);
    expect(await versionCount()).toBe(1);
    expect(await auditCount()).toBe(audits);
    expect(await storedDrawingFiles()).toHaveLength(1); // the stored copy of the failed v2 was removed again
    expect((await callers.reader.masterPlans.drawingVersions(plan())).versions.map(item => item.versionNumber)).toEqual([1]);
  });

  it("POSITIVE: once the cause is gone, the same replace is written in full — v2 is the active version after reopening, with its shapes and links, and v1 is kept in the history", async () => {
    const audits = await auditCount();
    const saved = await callers.owner.masterPlans.saveDrawing({ ...plan(), uploadKey: await uploadKey("owner", DXF("v2"), "plan-v2.dxf"), fileName: "plan-v2.dxf", ...V2, links: [{ ref: "Q1", unitId: unit.u1 }, { ref: "Q2", unitId: unit.u2 }] });
    expect(saved).toMatchObject({ versionNumber: 2, added: 3, removed: 2, linked: 2, unlinked: 1 });
    const reopened = await callers.reader.masterPlans.drawingLayout(plan());
    expect(reopened.latestVersion).toMatchObject({ versionNumber: 2, fileName: "plan-v2.dxf" });
    expect(shapesOf(reopened)).toEqual(V2.polygons.map(({ ref, points }) => ({ ref, points })));
    expect(linksOf(reopened)).toEqual([["Q1", unit.u1], ["Q2", unit.u2]]);
    expect((await callers.reader.masterPlans.drawingVersions(plan())).versions.map(item => item.versionNumber)).toEqual([2, 1]);
    // one row per thing written: the version, one unlink, the layout, two links
    expect(await auditCount()).toBe(audits + 5);
    expect(await storedDrawingFiles()).toHaveLength(2);
  });

  it("POSITIVE: a save with no new file keeps the active file and only moves a link — Q3 takes u3, Q2 lets u2 go", async () => {
    const saved = await callers.owner.masterPlans.saveDrawing({ ...plan(), ...V2, links: [{ ref: "Q1", unitId: unit.u1 }, { ref: "Q3", unitId: unit.u2 }] });
    expect(saved).toMatchObject({ versionNumber: null, added: 0, removed: 0, linked: 1, unlinked: 1 });
    const reopened = await callers.reader.masterPlans.drawingLayout(plan());
    expect(reopened.latestVersion?.versionNumber).toBe(2);
    expect(linksOf(reopened)).toEqual([["Q1", unit.u1], ["Q3", unit.u2]]);
  });

  it("NEGATIVE: a link to a shape that is not on the drawing, two shapes for one unit, or an unknown unit is refused before anything is written", async () => {
    const before = await callers.reader.masterPlans.drawingLayout(plan());
    const audits = await auditCount();
    await expect(callers.owner.masterPlans.saveDrawing({ ...plan(), ...V2, links: [{ ref: "GONE", unitId: unit.u1 }] })).rejects.toThrow("PROJECT_OS_MASTER_PLAN_DRAWING_POLYGON_NOT_FOUND");
    await expect(callers.owner.masterPlans.saveDrawing({ ...plan(), ...V2, links: [{ ref: "Q1", unitId: unit.u1 }, { ref: "Q2", unitId: unit.u1 }] })).rejects.toThrow("PROJECT_OS_MASTER_PLAN_UNIT_ALREADY_LINKED");
    await expect(callers.owner.masterPlans.saveDrawing({ ...plan(), ...V2, links: [{ ref: "Q1", unitId: "ad000000-0000-4000-8000-0000000000ff" }] })).rejects.toThrow("PROJECT_OS_MASTER_PLAN_UNIT_NOT_FOUND");
    await expect(callers.owner.masterPlans.saveDrawing({ ...plan(), uploadKey: await uploadKey("owner", Buffer.from("just text"), "notes.dxf"), fileName: "notes.dxf", ...V2, links: [] })).rejects.toThrow("PROJECT_OS_MASTER_PLAN_DRAWING_FILE_INVALID");
    const after = await callers.reader.masterPlans.drawingLayout(plan());
    expect({ v: after.latestVersion?.id, shapes: shapesOf(after), links: linksOf(after) }).toEqual({ v: before.latestVersion?.id, shapes: shapesOf(before), links: linksOf(before) });
    expect(await auditCount()).toBe(audits);
    expect(await storedDrawingFiles()).toHaveLength(2);
  });

  it("ISOLATION: a read-only role, another tenant's owner and another project's scope cannot save, and nothing changes", async () => {
    const before = await callers.reader.masterPlans.drawingLayout(plan());
    const audits = await auditCount();
    await expect(callers.reader.masterPlans.saveDrawing({ ...plan(), ...V2, links: [] })).rejects.toThrow("PROJECT_OS_PERMISSION_DENIED");
    await expect(callers.otherOwner.masterPlans.saveDrawing({ ...plan(), ...V2, links: [] })).rejects.toThrow();
    await expect(callers.owner.masterPlans.saveDrawing({ tenantId, projectId: otherProjectId, masterPlanVersionId: versionId, ...V2, links: [] })).rejects.toThrow("PROJECT_OS_MASTER_PLAN_VERSION_NOT_FOUND");
    // a file uploaded for the other project cannot become this project's drawing
    const foreign = await uploadKey("owner", DXF("x"), "other.dxf", otherProjectId);
    await expect(callers.owner.masterPlans.saveDrawing({ ...plan(), uploadKey: foreign, fileName: "other.dxf", ...V2, links: [] })).rejects.toThrow("PROJECT_OS_IMPORT_UPLOAD_KEY_INVALID");
    // a plan version with no drawing and no file has nothing to save into
    await expect(callers.owner.masterPlans.saveDrawing({ tenantId, projectId: otherProjectId, masterPlanVersionId: otherVersionId, ...V2, links: [] })).rejects.toThrow("PROJECT_OS_MASTER_PLAN_DRAWING_NOT_FOUND");
    const after = await callers.reader.masterPlans.drawingLayout(plan());
    expect({ v: after.latestVersion?.id, shapes: shapesOf(after), links: linksOf(after) }).toEqual({ v: before.latestVersion?.id, shapes: shapesOf(before), links: linksOf(before) });
    expect(await auditCount()).toBe(audits);
  });

  it("the old way, for the record: file first, then a layout save that fails, leaves the NEW file active over the OLD shapes — the defect the one-call save removes", async () => {
    const before = await callers.reader.masterPlans.drawingLayout(plan());
    const key = await uploadKey("owner", DXF("v3"), "plan-v3.dxf");
    await callers.owner.masterPlans.uploadDrawingVersion({ ...plan(), uploadKey: key, fileName: "plan-v3.dxf" }); // step 1 of the old screen, saved on its own
    await expect(callers.owner.masterPlans.saveDrawingLayout({ ...plan(), polygons: [{ ref: "D", label: "", points: square(0, 0) }, { ref: "D", label: "", points: square(9, 9) }] })).rejects.toThrow(); // step 2 fails
    const reopened = await callers.reader.masterPlans.drawingLayout(plan());
    expect(reopened.latestVersion?.versionNumber).toBe(3); // the new file is active…
    expect(shapesOf(reopened)).toEqual(shapesOf(before)); // …over the old shapes
  });

  it("owner's order 07-12 13:02: the board's map reads the plan version, its units and its layout in one request — the same as the three reads it replaces; another company is refused; the other project reads its own plan", async () => {
    const one = await callers.reader.masterPlans.siteDrawing({ tenantId, projectId });
    expect(one.versionId).toBe(versionId);
    expect(one.layout).toEqual(await callers.reader.masterPlans.drawingLayout(plan()));
    expect(one.units).toEqual(await callers.reader.masterPlans.drawingUnits(plan()));
    await expect(callers.otherOwner.masterPlans.siteDrawing({ tenantId, projectId })).rejects.toThrow();
    // moving to the other project reads that project's own plan, never this one's
    const other = await callers.owner.masterPlans.siteDrawing({ tenantId, projectId: otherProjectId });
    expect(other.versionId).toBe(otherVersionId);
    expect(other.versionId).not.toBe(one.versionId);
  });
});
