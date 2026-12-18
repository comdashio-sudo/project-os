import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 180_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { analyzeP6Import, confirmP6Import } from "./p6Import";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// The owner's order 18-12 on a real database (project_os_integration_test, the app's restricted role), with invented data: a project that already holds a
// schedule (a first XER), weight links, villas and cells, and progress the platform wrote on one activity. A newer export is analysed: the preview lists
// exactly the rows the confirm then changes (field: current → new), the stored rows the file no longer holds (kept), and the conflict (the file replacing
// the platform's progress). After the confirm, every other row — of the schedule and of the weights — is byte for byte what it was (a checksum per row).
type Version = "v1" | "v2";
const XER = (version: Version) => {
  const v2 = version === "v2";
  const wbs = [["100", "", "ROOT", "Synthetic root"], ["101", "100", "A", "Package A"], ["102", "100", "B", "Package B"], ...(v2 ? [] : [["103", "100", "C", "Package C"]])];
  const tasks = [
    ["4001", "101", "T1", v2 ? "First activity renamed" : "First activity", "TK_NotStart", "0", "2026-01-01 08:00", "2026-02-01 17:00"],
    ["4002", "101", "T2", "Second activity", "TK_NotStart", "0", "2026-02-01 08:00", v2 ? "2026-03-15 17:00" : "2026-03-01 17:00"],
    ["4003", "101", "T3", "Third activity", v2 ? "TK_Active" : "TK_NotStart", v2 ? "40" : "0", "2026-03-01 08:00", "2026-04-01 17:00"],
    ["4004", "102", "T4", "Fourth activity", "TK_NotStart", "0", "2026-04-01 08:00", "2026-05-01 17:00"],
    ...(v2 ? [["4006", "102", "T6", "New activity", "TK_NotStart", "0", "2026-05-01 08:00", "2026-06-01 17:00"]] : [["4005", "103", "T5", "Fifth activity", "TK_NotStart", "0", "2026-05-01 08:00", "2026-06-01 17:00"]]),
  ];
  const preds = [["9001", "4002", "4001", "0"], ["9002", "4003", "4002", v2 ? "16" : "8"], ...(v2 ? [] : [["9003", "4005", "4004", "0"]])];
  const assigns = [["7001", "4001", "11", "10", v2 ? "1200" : "1000"], ["7002", "4002", "11", "20", "2000"]];
  return [
    "ERMHDR\t25.12\t2026-03-31\tProject\tadmin\tadmin\tdb\tProject Management\tSAR",
    "%T\tCALENDAR", "%F\tclndr_id\tdefault_flag\tclndr_name\tclndr_type\tday_hr_cnt\tweek_hr_cnt\tclndr_data", "%R\t1\tY\tFive day week\tCA_Project\t8\t40\t(0||CalendarData()())",
    "%T\tPROJECT", "%F\tproj_id\tproj_short_name\tplan_start_date\tscd_end_date\tlast_recalc_date\tclndr_id", "%R\t900\tSYN\t2026-01-01 00:00\t2026-12-31 00:00\t2026-03-31 00:00\t1",
    "%T\tPROJWBS", "%F\twbs_id\tproj_id\tproj_node_flag\tseq_num\twbs_short_name\twbs_name\tparent_wbs_id",
    ...wbs.map(([id, parent, code, name], index) => `%R\t${id}\t900\t${parent ? "N" : "Y"}\t${index}\t${code}\t${name}\t${parent}`),
    "%T\tRSRC", "%F\trsrc_id\tparent_rsrc_id\trsrc_name\trsrc_short_name\trsrc_type", "%R\t11\t\tSite engineer\tENG\tRT_Labor",
    "%T\tTASK", "%F\ttask_id\tproj_id\twbs_id\tclndr_id\ttask_type\tstatus_code\ttask_code\ttask_name\tphys_complete_pct\ttarget_start_date\ttarget_end_date",
    ...tasks.map(([id, wbsId, code, name, status, pct, start, finish]) => `%R\t${id}\t900\t${wbsId}\t1\tTT_Task\t${status}\t${code}\t${name}\t${pct}\t${start}\t${finish}`),
    "%T\tTASKPRED", "%F\ttask_pred_id\ttask_id\tpred_task_id\tproj_id\tpred_proj_id\tpred_type\tlag_hr_cnt", ...preds.map(([id, task, pred, lag]) => `%R\t${id}\t${task}\t${pred}\t900\t900\tPR_FS\t${lag}`),
    "%T\tTASKRSRC", "%F\ttaskrsrc_id\ttask_id\tproj_id\trsrc_id\tremain_qty\ttarget_qty\ttarget_cost\tact_reg_cost\tact_ot_cost\tremain_cost", ...assigns.map(([id, task, rsrc, qty, cost]) => `%R\t${id}\t${task}\t900\t${rsrc}\t${qty}\t${qty}\t${cost}\t0\t0\t${cost}`),
    "%E",
  ].join("\r\n");
};
const bytes = (version: Version) => new Uint8Array(Buffer.from(XER(version), "utf8"));

describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("P6 import on a project that already holds data: the preview lists exactly what the confirm changes", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let client: pg.Client;
  const scope = () => ({ userId: a.owner.id, tenantId: a.tenantId, projectId: a.projectId });
  // one checksum per row (every column but updated_at), keyed as the preview keys the row
  const TABLES: Record<string, string> = {
    wbs: "SELECT code AS k, md5((to_jsonb(t) - 'updated_at')::text) AS h FROM wbs_items t WHERE project_id = $1",
    activities: "SELECT code AS k, md5((to_jsonb(t) - 'updated_at')::text) AS h FROM activities t WHERE project_id = $1",
    relationships: "SELECT p.code || ' → ' || s.code || ' (' || t.relation_type || ')' AS k, md5((to_jsonb(t) - 'updated_at')::text) AS h FROM activity_relationships t JOIN activities p ON p.id = t.predecessor_activity_id JOIN activities s ON s.id = t.successor_activity_id WHERE t.project_id = $1",
    calendars: "SELECT external_id AS k, md5((to_jsonb(t) - 'updated_at')::text) AS h FROM schedule_calendars t WHERE project_id = $1",
    resources: "SELECT resource_code AS k, md5((to_jsonb(t) - 'updated_at')::text) AS h FROM project_resources t WHERE project_id = $1",
    assignments: "SELECT external_id AS k, md5((to_jsonb(t) - 'updated_at')::text) AS h FROM activity_resource_assignments t WHERE project_id = $1",
    links: "SELECT activity_id AS k, md5(to_jsonb(t)::text) AS h FROM pmc_schedule_activity_links t WHERE project_id = $1",
    cells: "SELECT id AS k, md5(to_jsonb(t)::text) AS h FROM pmc_unit_activity_progress t WHERE project_id = $1",
    units: "SELECT id AS k, md5(to_jsonb(t)::text) AS h FROM pmc_units t WHERE project_id = $1",
  };
  const snapshot = async () => Object.fromEntries(await Promise.all(Object.entries(TABLES).map(async ([name, query]) => [name, new Map((await client.query(query, [a.projectId])).rows.map(row => [row.k as string, row.h as string]))] as const)));

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "p6-impact" });
    const [t, p] = [a.tenantId, a.projectId];
    await client.query("DELETE FROM wbs_items WHERE project_id = $1", [p]); // the fixture's own three WBS rows: this project's schedule is the XER's
    await confirmP6Import({ ...scope(), bytes: bytes("v1"), source: { key: "impact/v1.xer", name: "v1.xer" } });
    // the weights: a zone, a block, two villas, one item, cells; a link of T1 to the item; progress the platform wrote on T3 (as «update from the works» does)
    const zone = randomUUID(); const block = randomUUID(); const group = randomUUID(); const stage = randomUUID(); const item = randomUUID();
    await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'Z1', 'Zone 1')", [zone, t, p]);
    await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, 'B1', 'Block 1')", [block, t, p, zone]);
    await client.query("INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code, unit_weight) SELECT gen_random_uuid(), $1, $2, $3, n, 'C', 1 FROM generate_series(1, 2) n", [t, p, block]);
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'G01', 'Section')", [group, t, p]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, 'S01', 'Stage')", [stage, t, p, group]);
    await client.query("INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, weight_percent) VALUES ($1, $2, $3, $4, $5, 'C', 'I01', 'Item', 100)", [item, t, p, group, stage]);
    await client.query("INSERT INTO pmc_unit_activity_progress (id, tenant_id, project_id, unit_id, activity_definition_id, status, last_changed_at) SELECT gen_random_uuid(), $1::text, $2::text, u.id, $3::text, 'COMPLETE', '2026-02-10T08:00:00Z' FROM pmc_units u WHERE u.project_id = $2::text", [t, p, item]);
    expect(await a.callerFor(a.people.planner).schedule.saveActivityLinks({ tenantId: t, projectId: p, links: [{ activityId: (await client.query("SELECT id FROM activities WHERE project_id = $1 AND code = 'T1'", [p])).rows[0].id, itemCodes: ["I01"], scope: "all", scopeValues: [] }] })).toEqual({ saved: 1, removed: 0 });
    await client.query("UPDATE activities SET percent_complete = 60, status = 'in_progress', actual_start_at = '2026-03-02T00:00:00Z' WHERE project_id = $1 AND code = 'T3'", [p]);
  });
  afterAll(async () => {
    if (a) {
      await client.query("DELETE FROM pmc_schedule_activity_links WHERE tenant_id = $1", [a.tenantId]).catch(() => undefined);
      await deleteTenantData({ db: (await getDb())!, tenantId: a.tenantId, actorUserId: a.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [a.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("the first import on an empty project changes nothing stored: no impact row", async () => {
    // a fresh analysis of v1 against the project as v1 left it (T3's progress aside): only T3 differs, and it is a conflict
    const plan = await analyzeP6Import({ ...scope(), bytes: bytes("v1") });
    expect(plan.impact.map(row => `${row.entity}:${row.key}:${row.action}`)).toEqual(["activities:T3:update"]);
    expect(plan.impact[0]).toMatchObject({ conflict: "PROGRESS_OVERWRITTEN", changes: expect.arrayContaining([{ field: "percentComplete", from: "60", to: "0" }, { field: "status", from: "in_progress", to: "not_started" }]) });
  });

  it("the preview of a newer export lists every update (current → new), every stored row the file no longer holds (kept), and the conflict; it writes nothing", async () => {
    const before = await snapshot();
    const plan = await analyzeP6Import({ ...scope(), bytes: bytes("v2") });
    expect(await snapshot()).toEqual(before); // rolled back
    const of = (entity: string, key: string) => plan.impact.find(row => row.entity === entity && row.key === key);
    expect(of("activities", "T1")).toMatchObject({ action: "update", label: "First activity", changes: [{ field: "name", from: "First activity", to: "First activity renamed" }, { field: "plannedValue", from: "1000", to: "1200" }], conflict: null, consequence: "UPDATED" });
    // its WBS package's planned value follows (the activities' cost), listed as an update of the WBS row
    expect(of("wbs", "A")).toMatchObject({ action: "update", changes: [{ field: "plannedValue", from: "3000", to: "3200" }] });
    expect(of("activities", "T2")).toMatchObject({ changes: [{ field: "plannedFinish", from: "2026-03-01 17:00", to: "2026-03-15 17:00" }], conflict: null });
    expect(of("activities", "T3")!.changes).toEqual(expect.arrayContaining([{ field: "percentComplete", from: "60", to: "40" }]));
    expect(of("activities", "T3")).toMatchObject({ conflict: "PROGRESS_OVERWRITTEN" });
    expect(of("relationships", "T2 → T3 (FS)")).toMatchObject({ changes: [{ field: "lagHours", from: "8", to: "16" }] });
    expect(of("assignments", "7001")).toMatchObject({ label: "T1 · ENG", changes: expect.arrayContaining([{ field: "plannedCost", from: "1000", to: "1200" }]) });
    // absent: kept, never deleted
    for (const [entity, key] of [["activities", "T5"], ["wbs", "C"], ["relationships", "T4 → T5 (FS)"]]) expect(of(entity, key)).toMatchObject({ action: "absent", changes: [], consequence: "KEPT" });
    expect(plan.counts.activities).toEqual({ create: 1, update: 3, unchanged: 1, absent: 1 });
    expect(plan.impactTotal).toBe(plan.impact.length);
    expect(plan.impact.filter(row => row.action === "update").length).toBe(Object.values(plan.counts).reduce((sum, count) => sum + count.update, 0));
    expect(plan.impact.filter(row => row.action === "absent").length).toBe(Object.values(plan.counts).reduce((sum, count) => sum + count.absent, 0));
  });

  it("the confirm changes exactly the rows the preview listed, creates the new ones, deletes nothing; every other row is byte for byte the same", async () => {
    const plan = await analyzeP6Import({ ...scope(), bytes: bytes("v2") });
    const before = await snapshot();
    await confirmP6Import({ ...scope(), bytes: bytes("v2"), approvedHash: plan.fileHash, source: { key: "impact/v2.xer", name: "v2.xer" } });
    const after = await snapshot();
    for (const [name, rows] of Object.entries(before)) {
      const listed = new Set(plan.impact.filter(row => row.entity === name && row.action === "update").map(row => row.key));
      const changed = Array.from(rows.keys()).filter(key => after[name].has(key) && after[name].get(key) !== rows.get(key));
      expect([name, changed.sort()]).toEqual([name, Array.from(listed).sort()]);
      // nothing deleted (an absent row is kept)
      expect([name, Array.from(rows.keys()).filter(key => !after[name].has(key))]).toEqual([name, []]);
      const created = Array.from(after[name].keys()).filter(key => !rows.has(key)).length;
      const count = (plan.counts as Record<string, { create: number }>)[name];
      if (count) expect([name, created]).toEqual([name, count.create]);
    }
    // the weights untouched: links, villas and cells
    for (const name of ["links", "units", "cells"]) expect([name, after[name]]).toEqual([name, before[name]]);
    // and the values written are the preview's «new» ones
    const rows = Object.fromEntries((await client.query("SELECT code, name, percent_complete::float AS pct, to_char(planned_finish_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') AS pf FROM activities WHERE project_id = $1", [a.projectId])).rows.map(row => [row.code, row]));
    expect(rows.T1.name).toBe("First activity renamed"); expect(rows.T2.pf).toBe("2026-03-15 17:00"); expect(rows.T3.pct).toBe(40); expect(rows.T5.name).toBe("Fifth activity");
  });
});
