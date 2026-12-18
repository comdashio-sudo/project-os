import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 180_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { confirmP6Import } from "./p6Import";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// The owner's order 18-12 on a real database (project_os_integration_test, the app's restricted role), with invented data: the block register of the
// project (zone Z-ONE = B10, B11, B12 with 3 villas each; zone Z-THREE = B1 with 2), and a summary P6 schedule whose WBS writes its blocks as «B10,B11& 12»
// — the third block a bare number. The suggestion reads it against the register; «accept every suggestion» on the server saves only the verified ones
// and returns the others by name; a person may still save a flagged one after review.
const XER = () => {
  const wbs = [["100", "", "SYN", "Synthetic"], ["101", "100", "Z1", "Zone Z-ONE"], ["102", "101", "Z1A", "B10,B11& 12 ( 9 UNIT )"], ["103", "101", "Z1B", "B10,B11& 19"], ["104", "100", "Z3", "Zone Z-THREE"], ["105", "104", "Z3A", "B1"]];
  const tasks = [["R-Z1", "Raft work", "102"], ["R-Z1X", "Raft work", "103"], ["R-Z3", "Raft work", "105"], ["M-ALL", "Mobilisation", "100"]];
  return [
    "ERMHDR\t25.12\t2026-03-31\tProject\tadmin\tadmin\tdb\tProject Management\tSAR",
    "%T\tPROJECT", "%F\tproj_id\tproj_short_name\tplan_start_date\tscd_end_date\tlast_recalc_date", "%R\t900\tSYN\t2026-01-01 00:00\t2026-12-31 00:00\t2026-03-31 00:00",
    "%T\tPROJWBS", "%F\twbs_id\tproj_id\tproj_node_flag\tseq_num\twbs_short_name\twbs_name\tparent_wbs_id",
    ...wbs.map(([id, parent, code, name], index) => `%R\t${id}\t900\t${parent ? "N" : "Y"}\t${index}\t${code}\t${name}\t${parent}`),
    "%T\tTASK", "%F\ttask_id\tproj_id\twbs_id\ttask_type\tstatus_code\ttask_code\ttask_name\ttarget_start_date\ttarget_end_date",
    ...tasks.map(([code, name, wbsId], index) => `%R\t${3001 + index}\t900\t${wbsId}\tTT_Task\tTK_NotStart\t${code}\t${name}\t2026-01-01 00:00\t2026-06-30 00:00`), "%E",
  ].join("\r\n");
};

describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-88 suggestions: the block scope read against the register; «accept every suggestion» skips what must be reviewed", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client;
  const id: Record<string, string> = {};
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const links = async () => (await client.query("SELECT a.code, l.scope, l.scope_values_json AS v, l.suggested_score AS s FROM pmc_schedule_activity_links l JOIN activities a ON a.id = l.activity_id WHERE l.tenant_id = $1 ORDER BY a.code", [a.tenantId])).rows.map(row => ({ code: row.code, scope: row.scope, values: JSON.parse(row.v), suggested: row.s !== null }));

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "sugg-a" }); b = await createRoleFixture({ label: "sugg-b" });
    const [t, p] = [a.tenantId, a.projectId];
    let n = 0;
    for (const [zoneCode, blocks] of [["Z-ONE", [["B10", 3], ["B11", 3], ["B12", 3]]], ["Z-THREE", [["B1", 2]]]] as Array<[string, Array<[string, number]>]>) {
      const zone = randomUUID();
      await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, $4, $4)", [zone, t, p, zoneCode]);
      for (const [blockCode, count] of blocks) {
        const block = randomUUID();
        await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, $5, $5)", [block, t, p, zone, blockCode]);
        for (let i = 0; i < count; i += 1) { n += 1; await client.query("INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code, unit_weight) VALUES (gen_random_uuid(), $1, $2, $3, $4, 'C', 1)", [t, p, block, n]); }
      }
    }
    const group = randomUUID(); const stage = randomUUID();
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'G01', 'Section G01')", [group, t, p]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, 'S01', 'Stage S01')", [stage, t, p, group]);
    await client.query("INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, name_en, weight_percent) VALUES ($1, $2, $3, $4, $5, 'C', 'A001', 'أعمال اللبشة', 'Raft work', 100)", [randomUUID(), t, p, group, stage]);
    await confirmP6Import({ userId: a.owner.id, tenantId: t, projectId: p, bytes: new Uint8Array(Buffer.from(XER(), "utf8")), source: { key: "sugg/summary.xer", name: "summary.xer" } });
    for (const row of (await client.query("SELECT id, code FROM activities WHERE tenant_id = $1 AND project_id = $2", [t, p])).rows) id[row.code] = row.id;
  });
  afterAll(async () => {
    for (const fixture of [a, b].filter(Boolean)) {
      await client.query("DELETE FROM pmc_schedule_activity_links WHERE tenant_id = $1", [fixture.tenantId]).catch(() => undefined);
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("the suggestions: «B10,B11& 12» reads B10, B11 and B12; «… & 19» is flagged BLOCK_NOT_IN_REGISTER; «B1» stays B1", async () => {
    const plan = await a.callerFor(a.people.planner).schedule.activityPlan(scope());
    const of = (code: string) => plan.activities.find(row => row.code === code)!.suggestion;
    expect(of("R-Z1")).toMatchObject({ itemCodes: ["A001"], scope: "blocks", scopeValues: ["B10", "B11", "B12"], review: null });
    expect(of("R-Z1X")).toMatchObject({ scope: "blocks", scopeValues: ["B10", "B11"], review: { reason: "BLOCK_NOT_IN_REGISTER", values: ["19"] } });
    expect(of("R-Z3")).toMatchObject({ scope: "blocks", scopeValues: ["B1"], review: null });
    expect(of("M-ALL")).toBeNull();
  });

  it("NEGATIVE: the bulk accept is refused to someone without the PMC management permission and to another company — nothing written", async () => {
    await expect(a.callerFor(a.people.site).schedule.acceptActivitySuggestions(scope())).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(b.callerFor(b.owner).schedule.acceptActivitySuggestions(scope())).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await links()).toEqual([]);
  });

  it("«accept every suggestion» saves the verified ones on the server and returns the flagged one by name; the villa scope is the register's", async () => {
    const done = await a.callerFor(a.people.planner).schedule.acceptActivitySuggestions(scope());
    expect(done).toEqual({ saved: 2, removed: 0, skipped: [{ activityId: id["R-Z1X"], code: "R-Z1X", reason: "BLOCK_NOT_IN_REGISTER", values: ["19"] }] });
    expect(await links()).toEqual([
      { code: "R-Z1", scope: "blocks", values: ["B10", "B11", "B12"], suggested: true },
      { code: "R-Z3", scope: "blocks", values: ["B1"], suggested: true },
    ]);
    const computed = await a.callerFor(a.people.planner).schedule.computedProgress(scope());
    expect(computed.activities.find(row => row.activityId === id["R-Z1"])).toMatchObject({ units: 9 }); // every villa of the zone, not 6 of 9
    expect(computed.activities.find(row => row.activityId === id["R-Z3"])).toMatchObject({ units: 2 });
    const audit = (await client.query("SELECT count(*)::int AS n FROM audit_logs WHERE tenant_id = $1 AND action = 'pmc.schedule_activity_links_saved'", [a.tenantId])).rows[0].n;
    expect(audit).toBe(1);
    // again: nothing left to accept, the flagged one still skipped (and never saved by the bulk)
    expect(await a.callerFor(a.people.planner).schedule.acceptActivitySuggestions(scope())).toEqual({ saved: 0, removed: 0, skipped: [expect.objectContaining({ code: "R-Z1X" })] });
    expect((await links()).map(row => row.code)).toEqual(["R-Z1", "R-Z3"]);
  });

  it("after review a person saves the flagged one by hand (the scope they choose)", async () => {
    expect(await a.callerFor(a.people.planner).schedule.saveActivityLinks({ ...scope(), links: [{ activityId: id["R-Z1X"], itemCodes: ["A001"], scope: "blocks", scopeValues: ["B10", "B11"] }] })).toEqual({ saved: 1, removed: 0 });
    expect((await links()).find(row => row.code === "R-Z1X")).toEqual({ code: "R-Z1X", scope: "blocks", values: ["B10", "B11"], suggested: true });
    expect((await a.callerFor(a.people.planner).schedule.acceptActivitySuggestions(scope())).skipped).toEqual([]);
  });
});
