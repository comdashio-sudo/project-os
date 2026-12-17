import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 180_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { confirmP6Import } from "./p6Import";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-88 on a real database, with synthetic data shaped like the first acceptance project (numbers and codes only, no names): 491 villas over 17 zones
// (one block each), 8 sections of 17 weight items (136, 0.5 each), one model. The live schedule is a summary of 119 activities — 7 sections × 17 zones,
// «Section k works Zone n» — imported through the platform's own P6 importer: no activity belongs to one villa, so the Q-61 per-villa link computes nothing.
// A planning engineer links each activity to its section's 17 items and its zone; the read then gives planned / actual / variance per activity, per section
// and per villa, checked here against the hand computation in the comments.
const VILLAS = 491; const ZONES = 17; const SECTIONS = 8; const ITEMS = 17; const SCHEDULED = 7;
const z2 = (n: number) => String(n).padStart(2, "0");
const item = (k: number) => `A${String(k).padStart(3, "0")}`;
const itemsOf = (section: number) => Array.from({ length: ITEMS }, (_, i) => item((section - 1) * ITEMS + i + 1));
// section 1 ran Jan 1 → Feb 1 (finished at the data date: planned 100), section 2 runs Feb 1 → Mar 3 (30 days, half elapsed on Feb 16: planned 50),
// sections 3..7 start after the data date (planned 0). The data date is the file's last_recalc_date.
const DATES: Record<number, [string, string]> = { 1: ["2026-01-01 00:00", "2026-02-01 00:00"], 2: ["2026-02-01 00:00", "2026-03-03 00:00"] };
const datesOf = (section: number) => DATES[section] ?? ["2026-03-03 00:00", "2026-04-02 00:00"];
const XER = () => {
  const tasks: string[] = [];
  let id = 1000;
  for (let zone = 1; zone <= ZONES; zone += 1) for (let section = 1; section <= SCHEDULED; section += 1) {
    const [start, finish] = datesOf(section); id += 1;
    tasks.push(`%R\t${id}\t900\t${100 + zone}\tTT_Task\tTK_NotStart\tZ${z2(zone)}-S${z2(section)}\tSection ${z2(section)} works Zone ${z2(zone)}\t${start}\t${finish}`);
  }
  return [
    "ERMHDR\t25.12\t2026-02-16\tProject\tadmin\tadmin\tdb\tProject Management\tSAR",
    "%T\tPROJECT", "%F\tproj_id\tproj_short_name\tplan_start_date\tscd_end_date\tlast_recalc_date", "%R\t900\tQ88\t2026-01-01 00:00\t2026-12-31 00:00\t2026-02-16 00:00",
    "%T\tPROJWBS", "%F\twbs_id\tproj_id\tproj_node_flag\tseq_num\twbs_short_name\twbs_name\tparent_wbs_id",
    "%R\t100\t900\tY\t0\tQ88\tSynthetic summary schedule\t",
    ...Array.from({ length: ZONES }, (_, i) => `%R\t${101 + i}\t900\tN\t${i + 1}\tZ${z2(i + 1)}\tZone ${z2(i + 1)}\t100`),
    "%T\tTASK", "%F\ttask_id\tproj_id\twbs_id\ttask_type\tstatus_code\ttask_code\ttask_name\ttarget_start_date\ttarget_end_date",
    ...tasks, "%E",
  ].join("\r\n");
};

describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-88: P6 activities linked to weight items, sections and villas — planned against actual", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client;
  const activityId: Record<string, string> = {};
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const linkCount = async () => (await client.query("SELECT count(*)::int AS n FROM pmc_schedule_activity_links WHERE tenant_id = $1", [a.tenantId])).rows[0].n as number;

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q88a" }); b = await createRoleFixture({ label: "q88b" });
    const [t, p] = [a.tenantId, a.projectId];
    const zones = Array.from({ length: ZONES }, () => randomUUID()); const blocks = Array.from({ length: ZONES }, () => randomUUID());
    for (let z = 0; z < ZONES; z += 1) {
      await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, $4, $5)", [zones[z], t, p, `Z${z2(z + 1)}`, `Zone ${z2(z + 1)} (synthetic)`]);
      await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, $5, $6)", [blocks[z], t, p, zones[z], `BLK ${z2(z + 1)}`, `Block ${z2(z + 1)}`]);
    }
    // villa n is in zone ((n − 1) mod 17) + 1: zones 1..15 hold 29 villas, zones 16 and 17 hold 28
    await client.query(`INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code, phase)
      SELECT gen_random_uuid(), $1, $2, ($3::uuid[])[((n - 1) % ${ZONES}) + 1], n, 'C', 'P1' FROM generate_series(1, ${VILLAS}) AS n`, [t, p, blocks]);
    for (let s = 1; s <= SECTIONS; s += 1) {
      const group = randomUUID(); const stage = randomUUID();
      await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, $4, $5)", [group, t, p, `G${z2(s)}`, `Section ${z2(s)}`]);
      await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, $5, $6)", [stage, t, p, group, `S${z2(s)}`, `Stage ${z2(s)}`]);
      await client.query(`INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, weight_percent)
        SELECT gen_random_uuid(), $1, $2, $3, $4, 'C', 'A' || lpad(k::text, 3, '0'), 'Item ' || lpad(k::text, 3, '0'), 0.5 FROM generate_series(${(s - 1) * ITEMS + 1}, ${s * ITEMS}) AS k`, [t, p, group, stage]);
    }
    await client.query("INSERT INTO pmc_status_factors (id, tenant_id, project_id, status, factor) VALUES ($1, $2, $3, 'IN_PROGRESS', 0.5)", [randomUUID(), t, p]);
    // the site: zone 1 — section 1 complete, section 2 in progress; zone 2 — section 1's first 8 items complete; everything else not started
    const cells = async (zone: number, codes: string[], status: string) => client.query(`INSERT INTO pmc_unit_activity_progress (id, tenant_id, project_id, unit_id, activity_definition_id, status)
      SELECT gen_random_uuid(), $1::text, $2::text, u.id, d.id, $3::pmc_unit_activity_progress_status FROM pmc_units u JOIN pmc_activity_definitions d ON d.project_id = u.project_id AND d.model_code = u.model_code
      WHERE u.project_id = $2::text AND ((u.unit_number - 1) % ${ZONES}) + 1 = $4::int AND d.code = ANY($5::text[])`, [t, p, status, zone, codes]);
    await cells(1, itemsOf(1), "COMPLETE"); await cells(1, itemsOf(2), "IN_PROGRESS"); await cells(2, itemsOf(1).slice(0, 8), "COMPLETE");
    const counts = (await client.query("SELECT (SELECT count(*) FROM pmc_units WHERE project_id = $1)::int AS villas, (SELECT count(*) FROM pmc_activity_definitions WHERE project_id = $1)::int AS items, (SELECT count(*) FROM pmc_zones WHERE project_id = $1)::int AS zones, (SELECT count(*) FROM pmc_activity_groups WHERE project_id = $1)::int AS sections", [p])).rows[0];
    expect(counts).toEqual({ villas: VILLAS, items: SECTIONS * ITEMS, zones: ZONES, sections: SECTIONS });
    await confirmP6Import({ userId: a.owner.id, tenantId: t, projectId: p, bytes: new Uint8Array(Buffer.from(XER(), "utf8")), source: { key: "q88/summary.xer", name: "summary.xer" } });
    for (const row of (await client.query("SELECT id, code FROM activities WHERE tenant_id = $1 AND project_id = $2", [t, p])).rows) activityId[row.code] = row.id;
  });
  afterAll(async () => {
    for (const fixture of [a, b].filter(Boolean)) {
      await client.query("DELETE FROM pmc_schedule_activity_links WHERE tenant_id = $1", [fixture.tenantId]).catch(() => undefined);
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("before any link: 119 activities, none linked or computed, each named NOT_LINKED (no zero shown); the per-villa Q-61 link finds no villa activity", async () => {
    expect(Object.keys(activityId)).toHaveLength(SCHEDULED * ZONES);
    const view = await a.callerFor(a.people.site).schedule.activityPlan(scope());
    expect(view.readiness).toEqual({ activities: 119, linked: 0, computed: 0, byReason: { NOT_LINKED: 119, NO_DATES: 0, NO_UNITS: 0, NO_WEIGHT: 0 } });
    expect(view.activities.every(row => row.reason === "NOT_LINKED" && row.planned === null && row.actual === null)).toBe(true);
    expect(view.sections).toEqual([]); expect(view.villas).toEqual([]);
    expect(view.hasBaseline).toBe(true); // the first P6 import is the baseline
    expect(view.items).toHaveLength(136); expect(view.zones).toHaveLength(17); expect(view.blocks).toHaveLength(17);
    const perVilla = await a.callerFor(a.people.site).schedule.computedProgress(scope());
    expect(perVilla.linked).toBe(false);
  });

  it("refused whole and nothing written: an item not in the weights file, a zone that does not exist, a viewer without project.pmc.manage, another company", async () => {
    const one = { activityId: activityId["Z01-S01"], itemCodes: itemsOf(1), scope: "zones" as const, scopeValues: ["Z01"] };
    await expect(a.callerFor(a.people.planner).schedule.saveActivityLinks({ ...scope(), links: [one, { ...one, activityId: activityId["Z02-S01"], itemCodes: ["A999"] }] })).rejects.toMatchObject({ message: "PROJECT_OS_PMC_ACTIVITY_LINK_INVALID" });
    await expect(a.callerFor(a.people.planner).schedule.saveActivityLinks({ ...scope(), links: [{ ...one, scopeValues: ["Z99"] }] })).rejects.toMatchObject({ message: "PROJECT_OS_PMC_ACTIVITY_LINK_INVALID" });
    await expect(a.callerFor(a.people.site).schedule.saveActivityLinks({ ...scope(), links: [one] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(b.callerFor(b.owner).schedule.saveActivityLinks({ ...scope(), links: [one] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(b.callerFor(b.owner).schedule.activityPlan(scope())).rejects.toMatchObject({ code: "FORBIDDEN" });
    // an activity of another project is not this project's
    await expect(b.callerFor(b.owner).schedule.saveActivityLinks({ tenantId: b.tenantId, projectId: b.projectId, links: [one] })).rejects.toMatchObject({ message: "PROJECT_OS_PMC_ACTIVITY_LINK_INVALID" });
    expect(await linkCount()).toBe(0);
  });

  it("the planning engineer links 117 activities to their section's items and zone (two left unlinked); planned / actual / variance match the hand computation", async () => {
    const links = Object.entries(activityId).filter(([code]) => code !== "Z16-S07" && code !== "Z17-S07").map(([code, id]) => {
      const [, zone, section] = /^Z(\d+)-S(\d+)$/.exec(code)!;
      return { activityId: id, itemCodes: itemsOf(Number(section)), scope: "zones" as const, scopeValues: [`Z${zone}`] };
    });
    expect(await a.callerFor(a.people.planner).schedule.saveActivityLinks({ ...scope(), links })).toEqual({ saved: 117, removed: 0 });
    expect(await linkCount()).toBe(117);
    const audit = (await client.query("SELECT metadata FROM audit_logs WHERE tenant_id = $1 AND action = 'pmc.schedule_activity_links_saved'", [a.tenantId])).rows;
    expect(audit).toHaveLength(1);
    expect(JSON.parse(audit[0].metadata)).toMatchObject({ saved: 117, removed: 0 });

    const view = await a.callerFor(a.people.site).schedule.activityPlan(scope());
    expect(new Date(view.dataDate!).toISOString().slice(0, 10)).toBe("2026-02-16");
    expect(view.readiness).toEqual({ activities: 119, linked: 117, computed: 117, byReason: { NOT_LINKED: 2, NO_DATES: 0, NO_UNITS: 0, NO_WEIGHT: 0 } });
    expect(view.overlaps).toBe(0);
    const act = (code: string) => view.activities.find(row => row.code === code)!;
    // zone 1, section 1: 29 villas × 17 items all complete → 100; finished before the data date → planned 100; variance 0
    expect(act("Z01-S01")).toMatchObject({ planned: 100, actual: 100, variance: 0, units: 29, weight: 246.5, dateSource: "baseline", sectionCodes: ["G01"] });
    // zone 2, section 1: 8 of 17 items complete → 47.0588; planned 100 → −52.9412
    expect(act("Z02-S01")).toMatchObject({ planned: 100, actual: 47.0588, variance: -52.9412, units: 29 });
    // zone 1, section 2: all in progress at the project's factor 0.5 → 50; half the span elapsed → planned 50; variance 0
    expect(act("Z01-S02")).toMatchObject({ planned: 50, actual: 50, variance: 0 });
    // zone 17, section 2: nothing done → 0 against 50
    expect(act("Z17-S02")).toMatchObject({ planned: 50, actual: 0, variance: -50, units: 28 });
    expect(act("Z17-S07")).toMatchObject({ reason: "NOT_LINKED", planned: null, actual: null });

    // section G01: planned 100 everywhere; actual = (29 × 17 + 29 × 8) ÷ (491 × 17) = 725 ÷ 8347 = 8.6857%
    const sec = (code: string) => view.sections.find(row => row.code === code)!;
    expect(sec("G01")).toMatchObject({ planned: 100, activities: 17 });
    expect(sec("G01").actual).toBeCloseTo((725 / 8347) * 100, 3);
    // section G02: planned 50; actual = 29 × 17 × 0.5 ÷ (491 × 17) = 2.9532%
    expect(sec("G02").planned).toBe(50);
    expect(sec("G02").actual).toBeCloseTo((14.5 / 491) * 100, 3);
    // section G07: 15 zones linked; planned 0, actual 0. Section G08 is not in the schedule: no row (not a zero)
    expect(sec("G07")).toMatchObject({ planned: 0, actual: 0, variance: 0, activities: 15 });
    expect(view.sections.find(row => row.code === "G08")).toBeUndefined();

    // villa 1 (zone 1): seven activities of 8.5 each — planned (100 + 50 + 0 × 5) ÷ 7 = 21.4286, actual (1 + 0.5) ÷ 7 = 21.4286, variance 0
    const villa = (n: number) => view.villas.find(row => row.key === String(n))!;
    expect(villa(1)).toMatchObject({ planned: 21.4286, actual: 21.4286, variance: 0, weight: 59.5, activities: 7 });
    // villa 2 (zone 2): planned 21.4286, actual (8 ÷ 17) ÷ 7 = 6.7227, variance −14.7059
    expect(villa(2)).toMatchObject({ planned: 21.4286, actual: 6.7227, activities: 7 });
    expect(villa(2).variance).toBeCloseTo(-14.7059, 3);
    // villa 17 (zone 17): six activities (section 7 is unlinked there)
    expect(villa(17)).toMatchObject({ planned: 25, actual: 0, variance: -25, activities: 6 });
    expect(view.villas).toHaveLength(VILLAS);
  });

  it("owner's order 14-12 (الأصالة): ONE activity end to end — P6 code and WBS → items and villas → weights and the site's update → planned / actual / variance → the map and the completion report; coverage said", async () => {
    // 1. the P6 row as imported: its code, its WBS node (zone 02), its baseline dates
    const p6 = (await client.query(`SELECT a.code, w.code AS wbs, to_char(a.planned_start_at, 'YYYY-MM-DD') AS start, to_char(a.planned_finish_at, 'YYYY-MM-DD') AS finish FROM activities a JOIN wbs_items w ON w.id = a.wbs_item_id WHERE a.id = $1`, [activityId["Z02-S01"]])).rows[0];
    expect(p6).toEqual({ code: "Z02-S01", wbs: "Z02", start: "2026-01-01", finish: "2026-02-01" });
    // 2. its link: section 1's 17 items, zone Z02 = 29 villas (2, 19, 36 …), 17 × 0.5 = 8.5 each → 246.5
    const before = await a.callerFor(a.people.site).schedule.activityPlan(scope());
    const row = () => before.activities.find(item => item.code === "Z02-S01")!;
    expect(row()).toMatchObject({ link: { itemCodes: itemsOf(1), scope: "zones", scopeValues: ["Z02"] }, units: 29, weight: 246.5, planned: 100, actual: 47.0588, variance: -52.9412, dateSource: "baseline" });
    expect(before.plannedMethod).toBe("baseline_linear");
    // coverage: whole project 491 × 136 × 0.5 = 33,388; linked = sections 1–7 everywhere except section 7 in zones 16–17 (56 villas × 17 × 0.5 = 476) = 28,738.5 → 86.0746%; section 8's 17 items are left out
    expect(before.coverage).toMatchObject({ totalWeight: 33388, coveredWeight: 28738.5 });
    expect(before.coverage.percent).toBeCloseTo((28738.5 / 33388) * 100, 3);
    expect(before.coverage.excludedItems.map(item => item.code)).toEqual(expect.arrayContaining(itemsOf(8)));
    expect(before.linkedScope).not.toBeNull();
    // 3. the site engineer marks item A009 done on villa 2 (zone 2) — the same update screen as on site
    await a.callerFor(a.people.site).pmc.updateProgress({ ...scope(), activityCode: "A009", villas: ["2"], status: "COMPLETE", date: "2026-02-15" });
    const after = (await a.callerFor(a.people.site).schedule.activityPlan(scope())).activities.find(item => item.code === "Z02-S01")!;
    // (29 villas × 8 items + 1) ÷ (29 × 17) = 233 ÷ 493 = 47.2617%; planned unchanged (100), variance −52.7383
    expect(after.actual).toBeCloseTo((233 / 493) * 100, 3); expect(after.planned).toBe(100); expect(after.variance).toBeCloseTo((233 / 493) * 100 - 100, 3);
    // 4. the map with A009 chosen: villa 2 done, villa 19 (same zone) not started
    const map = await a.callerFor(a.people.site).pmc.siteMap({ ...scope(), activityCodes: ["A009"] });
    const unit = (n: number) => map.units.find(item => item.unitNumber === n)!;
    expect(unit(2).itemStatus).toEqual({ A009: "COMPLETE" }); expect(unit(19).itemStatus).toEqual({ A009: "NOT_STARTED" });
    // 5. the completion report (the management report's rows): villa 2 × A009 = COMPLETE
    const report = await a.callerFor(a.people.site).pmc.completionReport({ ...scope(), villa: "2", activityCode: "A009" });
    expect(report.rows).toHaveLength(1); expect(report.rows[0]).toMatchObject({ status: "COMPLETE" });
  });

  it("an empty item list removes a link (audited); a second activity on the same villas × items is reported as an overlap", async () => {
    expect(await a.callerFor(a.people.planner).schedule.saveActivityLinks({ ...scope(), links: [
      { activityId: activityId["Z01-S07"], itemCodes: [], scope: "all", scopeValues: [] },
      { activityId: activityId["Z16-S07"], itemCodes: itemsOf(1), scope: "units", scopeValues: ["1"] }, // villa 1 is in zone 1: already counted by Z01-S01
    ] })).toEqual({ saved: 1, removed: 1 });
    const view = await a.callerFor(a.people.site).schedule.activityPlan(scope());
    expect(view.activities.find(row => row.code === "Z01-S07")).toMatchObject({ reason: "NOT_LINKED" });
    expect(view.overlaps).toBe(17); // villa 1 × 17 items of section 1
    // owner's order 14-12: the shared cells carry their weight ONCE — section 1's total stays 491 × 17 × 0.5, and the pair is listed for review
    expect(view.sections.find(row => row.code === "G01")!.weight).toBe(4173.5);
    expect(view.coverage.overlapPairs[0]).toMatchObject({ cells: 17, codes: expect.arrayContaining(["Z01-S01", "Z16-S07"]) });
    expect((await client.query("SELECT count(*)::int AS n FROM audit_logs WHERE tenant_id = $1 AND action = 'pmc.schedule_activity_links_saved'", [a.tenantId])).rows[0].n).toBe(2);
  });
});
