import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { siteToday } from "./wo22Shared";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// The progress save log («سجل الحفظ» in «تحديث الإنجاز»): who saved, when, the execution date, the item code and name,
// the villas chosen and the villas that actually changed. Synthetic data only.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("progress save log (pmc.recentProgressSaves)", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client;

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "savelog" });
    b = await createRoleFixture({ label: "savelogb" });
    const zone = randomUUID(); const block = randomUUID(); const group = randomUUID(); const stage = randomUUID();
    await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'ZN01', 'Zone 1 (synthetic)')", [zone, a.tenantId, a.projectId]);
    await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, 'BLK 1', 'BLK 1')", [block, a.tenantId, a.projectId, zone]);
    for (let n = 1; n <= 5; n++) await client.query("INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code) VALUES ($1, $2, $3, $4, $5, 'C')", [randomUUID(), a.tenantId, a.projectId, block, n]);
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'Q01', 'Group 1')", [group, a.tenantId, a.projectId]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, 'S1', 'Stage 1')", [stage, a.tenantId, a.projectId, group]);
    await client.query("INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, weight_percent) VALUES ($1, $2, $3, $4, $5, 'C', 'ACT01', 'Excavation', 100)", [randomUUID(), a.tenantId, a.projectId, group, stage]);
  });
  afterAll(async () => {
    for (const f of [a, b]) if (f) {
      await deleteTenantData({ db: (await getDb())!, tenantId: f.tenantId, actorUserId: f.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [f.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("POSITIVE: each save shows who, when, the execution date, code and name, villas chosen and villas changed — newest first", async () => {
    const site = a.callerFor(a.people.site);
    const date = siteToday();
    const before = Date.now();
    await site.pmc.updateProgress({ tenantId: a.tenantId, projectId: a.projectId, activityCode: "ACT01", status: "COMPLETE", date, range: "1-3" });
    await site.pmc.updateProgress({ tenantId: a.tenantId, projectId: a.projectId, activityCode: "ACT01", status: "COMPLETE", date, range: "1-5" });
    const log = await site.pmc.recentProgressSaves({ tenantId: a.tenantId, projectId: a.projectId });
    expect(log).toHaveLength(2);
    expect(log.map(row => [row.villas, row.changed])).toEqual([[5, 2], [3, 3]]);
    for (const row of log) {
      expect(row).toMatchObject({ activity: "ACT01", activityName: "Excavation", date, actor: expect.stringContaining("site") });
      expect(new Date(row.at).getTime()).toBeGreaterThanOrEqual(before - 1000);
    }
    expect(await site.pmc.recentProgressSaves({ tenantId: a.tenantId, projectId: a.projectId, limit: 1 })).toHaveLength(1);
  });

  it("NEGATIVE: another company cannot read the log, and an out-of-range limit is refused", async () => {
    await expect(b.asOwner.pmc.recentProgressSaves({ tenantId: a.tenantId, projectId: a.projectId })).rejects.toThrow();
    await expect(b.asOwner.pmc.recentProgressSaves({ tenantId: b.tenantId, projectId: a.projectId })).rejects.toThrow();
    await expect(a.asOwner.pmc.recentProgressSaves({ tenantId: a.tenantId, projectId: a.projectId, limit: 201 })).rejects.toThrow();
    expect(await b.asOwner.pmc.recentProgressSaves({ tenantId: b.tenantId, projectId: b.projectId })).toEqual([]);
  });
});
