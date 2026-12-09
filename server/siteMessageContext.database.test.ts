import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";
import { draftFromSiteMessage } from "../shared/siteMessageDraft";

// Q-95: what a pasted site message is matched against comes from this project only (villas, weight items, inspection requests), read with
// project.pmc.read; another company's owner reads nothing. Synthetic company and project, test database.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-95: the site message context", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let other: Fixture; let client: pg.Client;
  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q95" });
    other = await createRoleFixture({ label: "q95-other" });
    const [t, p] = [a.tenantId, a.projectId];
    const zone = randomUUID(); const block = randomUUID(); const group = randomUUID(); const stage = randomUUID(); const defA = randomUUID();
    await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'Z1', 'Zone 1 (synthetic)')", [zone, t, p]);
    await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, 'B1', 'Block 1')", [block, t, p, zone]);
    for (const n of [1, 2, 12]) await client.query("INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code) VALUES ($1, $2, $3, $4, $5, 'A')", [randomUUID(), t, p, block, n]);
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'G1', 'Finishes')", [group, t, p]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, 'S1', 'Internal')", [stage, t, p, group]);
    await client.query("INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, name_en, weight_percent) VALUES ($1, $2, $3, $4, $5, 'A', 'A031', 'لياسة داخلية', 'Internal plaster', 100)", [defA, t, p, group, stage]);
    await client.query("INSERT INTO pmc_inspection_requests (id, tenant_id, project_id, request_code, activity_definition_id, requested_at) VALUES ($1, $2, $3, 'IR-121', $4, now())", [randomUUID(), t, p, defA]);
  });
  afterAll(async () => {
    for (const fixture of [a, other]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("returns this project's villas, items and requests, and a message drafts against them", async () => {
    const context = await a.asOwner.pmc.siteMessageContext({ tenantId: a.tenantId, projectId: a.projectId });
    expect(context.villas).toEqual([1, 2, 12]);
    expect(context.activities).toEqual([{ code: "A031", name: "لياسة داخلية", nameEn: "Internal plaster" }]);
    expect(context.requests).toEqual(["IR-121"]);
    expect(draftFromSiteMessage("فيلا 12 اللياسة الداخلية جاهز للاستلام IR 121", context)).toMatchObject({ villas: [12], activity: { code: "A031" }, status: "UNDER_REVIEW", requestCode: "IR-121", issues: [] });
  });

  it("ISOLATION: another company's owner reads nothing of this project — with its own company or with this one", async () => {
    await expect(other.asOwner.pmc.siteMessageContext({ tenantId: other.tenantId, projectId: a.projectId })).rejects.toThrow();
    await expect(other.asOwner.pmc.siteMessageContext({ tenantId: a.tenantId, projectId: a.projectId })).rejects.toThrow();
  });
});
