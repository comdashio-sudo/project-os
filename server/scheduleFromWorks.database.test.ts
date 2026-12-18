import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 180_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { confirmP6Import } from "./p6Import";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// The owner's order 17-12 on a real database (project_os_integration_test, the app's restricted role), with invented data: 20 villas in two zones (one block
// each), one model whose four items add up to 100 (A001 30, A002 20 in section G01; A003 25, A004 25 in section G02), villas 1 and 2 weigh 2. A summary P6
// schedule of four aggregate activities — none belongs to one villa — imported through the platform's P6 importer. The planning engineer links them to
// items and a villa scope (Q-88), previews the update from the works and confirms it: the activities' percent, status and actual dates are written, with
// one audit row. Hand computation in the comments.
const z2 = (n: number) => String(n).padStart(2, "0");
const XER = () => {
  const tasks = [
    ["W-Z01", "Structure works Zone 01"], ["W-Z02", "Structure works Zone 02"], ["F-ALL", "Finishes all villas"], ["P-ALL", "Whole project"], ["U-ALL", "Unlinked activity"],
  ].map(([code, name], index) => `%R\t${2001 + index}\t900\t101\tTT_Task\tTK_NotStart\t${code}\t${name}\t2026-01-01 00:00\t2026-06-30 00:00`);
  return [
    "ERMHDR\t25.12\t2026-03-31\tProject\tadmin\tadmin\tdb\tProject Management\tSAR",
    "%T\tPROJECT", "%F\tproj_id\tproj_short_name\tplan_start_date\tscd_end_date\tlast_recalc_date", "%R\t900\tWRK\t2026-01-01 00:00\t2026-12-31 00:00\t2026-03-31 00:00",
    "%T\tPROJWBS", "%F\twbs_id\tproj_id\tproj_node_flag\tseq_num\twbs_short_name\twbs_name\tparent_wbs_id",
    "%R\t100\t900\tY\t0\tWRK\tSynthetic summary schedule\t", "%R\t101\t900\tN\t1\tALL\tAll works\t100",
    "%T\tTASK", "%F\ttask_id\tproj_id\twbs_id\ttask_type\tstatus_code\ttask_code\ttask_name\ttarget_start_date\ttarget_end_date",
    ...tasks, "%E",
  ].join("\r\n");
};

describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("The schedule follows the works: aggregate activities computed over their villas and written into the schedule", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client;
  const id: Record<string, string> = {};
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const audits = async () => (await client.query("SELECT metadata FROM audit_logs WHERE tenant_id = $1 AND action = 'schedule.works_update_applied' ORDER BY created_at", [a.tenantId])).rows.map(row => JSON.parse(row.metadata));
  const exactRows = async () => Object.fromEntries((await client.query("SELECT code, percent_complete::text AS pct, status::text AS status, actual_start_at AS s, actual_finish_at AS f, remaining_hours::text AS r FROM activities WHERE tenant_id = $1 AND project_id = $2", [a.tenantId, a.projectId])).rows.map(row => [row.code, row]));
  const revertAudits = async () => (await client.query("SELECT metadata FROM audit_logs WHERE tenant_id = $1 AND action = 'schedule.works_update_reverted' ORDER BY created_at", [a.tenantId])).rows.map(row => JSON.parse(row.metadata));
  let appliedAuditId = ""; let beforeApply: Record<string, unknown> = {};
  const activityRows = async () => Object.fromEntries((await client.query("SELECT code, percent_complete::float AS pct, status::text AS status, to_char(actual_start_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS s, to_char(actual_finish_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS f FROM activities WHERE tenant_id = $1 AND project_id = $2", [a.tenantId, a.projectId])).rows.map(row => [row.code, row]));

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "works-a" }); b = await createRoleFixture({ label: "works-b" });
    const [t, p] = [a.tenantId, a.projectId];
    const blocks: string[] = [];
    for (let z = 1; z <= 2; z += 1) {
      const zone = randomUUID(); const block = randomUUID(); blocks.push(block);
      await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, $4, $5)", [zone, t, p, `Z${z2(z)}`, `Zone ${z2(z)}`]);
      await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, $5, $6)", [block, t, p, zone, `BLK ${z2(z)}`, `Block ${z2(z)}`]);
    }
    // villas 1..10 in zone 1, 11..20 in zone 2; villas 1 and 2 weigh 2
    await client.query(`INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code, unit_weight)
      SELECT gen_random_uuid(), $1, $2, ($3::text[])[CASE WHEN n <= 10 THEN 1 ELSE 2 END], n, 'C', CASE WHEN n <= 2 THEN 2 ELSE 1 END FROM generate_series(1, 20) AS n`, [t, p, blocks]);
    const items: Array<[string, string, number]> = [["G01", "A001", 30], ["G01", "A002", 20], ["G02", "A003", 25], ["G02", "A004", 25]];
    const groupId: Record<string, string> = {};
    for (const code of ["G01", "G02"]) {
      groupId[code] = randomUUID(); const stage = randomUUID();
      await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, $4, $5)", [groupId[code], t, p, code, `Section ${code}`]);
      await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, $5, $6)", [stage, t, p, groupId[code], `S${code}`, `Stage ${code}`]);
      for (const [group, item, weight] of items.filter(row => row[0] === code)) {
        await client.query("INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, weight_percent) VALUES ($1, $2, $3, $4, $5, 'C', $6, $7, $8)", [randomUUID(), t, p, groupId[group], stage, item, `Item ${item}`, weight]);
      }
    }
    await client.query("INSERT INTO pmc_status_factors (id, tenant_id, project_id, status, factor) VALUES ($1, $2, $3, 'IN_PROGRESS', 0.5)", [randomUUID(), t, p]);
    const cells = (villas: [number, number], codes: string[], status: string, changedAt: string, dateUnknown = false) => client.query(`INSERT INTO pmc_unit_activity_progress (id, tenant_id, project_id, unit_id, activity_definition_id, status, last_changed_at, date_unknown)
      SELECT gen_random_uuid(), $1::text, $2::text, u.id, d.id, $3::pmc_unit_activity_progress_status, $6::timestamptz, $7::boolean FROM pmc_units u JOIN pmc_activity_definitions d ON d.project_id = u.project_id AND d.model_code = u.model_code
      WHERE u.project_id = $2::text AND u.unit_number BETWEEN $4::int AND $5::int AND d.code = ANY($8::text[])`, [t, p, status, villas[0], villas[1], changedAt, dateUnknown, codes]);
    // zone 1: A001 and A002 complete on every villa (from 02-10 to 03-15); zone 2: A001 in progress on villas 11..15 (03-20), one of them undated; finishes nothing
    await cells([1, 5], ["A001", "A002"], "COMPLETE", "2026-02-10T08:00:00Z");
    await cells([6, 10], ["A001", "A002"], "COMPLETE", "2026-03-15T08:00:00Z");
    await cells([11, 14], ["A001"], "IN_PROGRESS", "2026-03-20T08:00:00Z");
    await cells([15, 15], ["A001"], "IN_PROGRESS", "2026-01-05T08:00:00Z", true);
    await confirmP6Import({ userId: a.owner.id, tenantId: t, projectId: p, bytes: new Uint8Array(Buffer.from(XER(), "utf8")), source: { key: "works/summary.xer", name: "summary.xer" } });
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

  it("before any link: nothing computed, every aggregate activity named NOT_LINKED (never 0), the preview proposes nothing", async () => {
    expect(Object.keys(id).sort()).toEqual(["F-ALL", "P-ALL", "U-ALL", "W-Z01", "W-Z02"]);
    const preview = await a.callerFor(a.people.planner).schedule.worksUpdatePreview(scope());
    expect(preview).toMatchObject({ linkedActivities: 0, changes: [], summary: { toUpdate: 0, notComputed: { NOT_LINKED: 5, NO_UNITS: 0, NO_WEIGHT: 0 } } });
    expect((await a.callerFor(a.people.planner).schedule.computedProgress(scope())).linked).toBe(false);
  });

  it("linked: each aggregate activity is computed over every villa of its scope; the link to everything equals the board's actual", async () => {
    const links = [
      { activityId: id["W-Z01"], itemCodes: ["A001", "A002"], scope: "zones" as const, scopeValues: ["Z01"] },
      { activityId: id["W-Z02"], itemCodes: ["A001", "A002"], scope: "blocks" as const, scopeValues: ["BLK 02"] },
      { activityId: id["F-ALL"], itemCodes: ["A003", "A004"], scope: "all" as const, scopeValues: [] },
      { activityId: id["P-ALL"], itemCodes: ["A001", "A002", "A003", "A004"], scope: "all" as const, scopeValues: [] },
    ];
    expect(await a.callerFor(a.people.planner).schedule.saveActivityLinks({ ...scope(), links })).toEqual({ saved: 4, removed: 0 });
    const computed = await a.callerFor(a.people.planner).schedule.computedProgress(scope());
    expect(computed.linked).toBe(true);
    const of = (code: string) => computed.activities.find(row => row.activityId === id[code])!;
    // W-Z01: every villa of zone 1 complete on A001 + A002 → 100%
    expect(of("W-Z01")).toMatchObject({ percent: 100, reason: null, source: "link", units: 10, cells: 20, groupCodes: ["G01"] });
    // W-Z02: villas 11..15 A001 in progress (30 × 0.5 = 15 of 50 each), 16..20 nothing → (5 × 15) ÷ (10 × 50) = 15%
    expect(of("W-Z02")).toMatchObject({ percent: 15, source: "link", units: 10 });
    // F-ALL: nothing started on A003/A004 → a real 0 (linked, weighted)
    expect(of("F-ALL")).toMatchObject({ percent: 0, reason: null, groupCodes: ["G02"] });
    expect(of("U-ALL")).toMatchObject({ percent: null, reason: "NOT_LINKED", source: "villa" });
    // the board: villas 1,2 = 50% (weight 2), 3..10 = 50%, 11..15 = 15%, 16..20 = 0 → (2×50×2 + 50×8 + 15×5) ÷ 22 = 675 ÷ 22 = 30.6818% (written into the schedule as 30.68)
    const board = await a.callerFor(a.people.planner).pmc.progress(scope());
    expect(board.projectProgressPercent).toBe(30.6818);
    expect(of("P-ALL").percent).toBe(board.projectProgressPercent);
  });

  it("NEGATIVE: the preview and the update are refused to someone who cannot manage the schedule and to another company — nothing written", async () => {
    const before = await activityRows();
    await expect(a.callerFor(a.people.site).schedule.worksUpdatePreview(scope())).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(a.callerFor(a.people.site).schedule.applyWorksUpdate({ ...scope(), expected: [{ activityId: id["W-Z01"], to: 100 }] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(b.callerFor(b.owner).schedule.worksUpdatePreview(scope())).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(b.callerFor(b.owner).schedule.applyWorksUpdate({ ...scope(), expected: [{ activityId: id["W-Z01"], to: 100 }] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    // another company naming this project's activity under its own project: not its activity, so nothing to update there
    await expect(b.callerFor(b.owner).schedule.applyWorksUpdate({ tenantId: b.tenantId, projectId: b.projectId, expected: [{ activityId: id["W-Z01"], to: 100 }] })).rejects.toMatchObject({ message: "PROJECT_OS_SCHEDULE_WORKS_CHANGED" });
    expect(await activityRows()).toEqual(before);
    expect(await audits()).toEqual([]);
  });

  it("the preview writes nothing; the confirm writes percent, status and the actual dates the works give, with one audit row", async () => {
    const before = await activityRows();
    const preview = await a.callerFor(a.people.planner).schedule.worksUpdatePreview(scope());
    expect(await activityRows()).toEqual(before); // dry run
    const change = (code: string) => preview.changes.find(row => row.code === code)!;
    // owner's decision 18-12: no date is written on the platform's own; the preview carries the evidence (suggested date, villa, item, cells)
    expect(change("W-Z01")).toMatchObject({ from: 0, to: 100, delta: 100, statusFrom: "not_started", statusTo: "completed", actualStart: null, skip: null,
      start: { suggested: "2026-02-10", at: { zoneCode: "Z01", blockCode: "BLK 01" }, cells: 20, startedCells: 20, undatedCells: 0 }, finish: { suggested: "2026-03-15", cells: 20 } });
    expect(change("W-Z01").start!.at!.unitNumber).toBeLessThanOrEqual(5); expect(["A001", "A002"]).toContain(change("W-Z01").start!.at!.itemCode);
    expect(change("W-Z01").finish!.at!.unitNumber).toBeGreaterThanOrEqual(6);
    // the undated cell (villa 15) gives no date: the earliest dated change is 03-20, not 01-05 — and it is counted as undated
    expect(change("W-Z02")).toMatchObject({ to: 15, statusTo: "in_progress", start: { suggested: "2026-03-20", startedCells: 5, undatedCells: 1 }, finish: null, skip: null });
    expect(change("F-ALL")).toMatchObject({ to: 0, skip: "UNCHANGED", start: null });
    expect(preview.summary).toMatchObject({ toUpdate: 3, completing: 1, starting: 3, datesToDecide: 3, notComputed: { NOT_LINKED: 1 } });
    // the bounds: the schedule's first planned start (2026-01-01) minus 90 days
    expect(preview.bounds).toMatchObject({ earliest: "2025-10-03", plannedProjectStart: "2026-01-01", toleranceDays: 90 });
    // the earlier of the project's planned start and the schedule's: a project record set later does not move the bound, an earlier one does
    const original = (await client.query("SELECT planned_start_at FROM projects WHERE id = $1", [a.projectId])).rows[0].planned_start_at;
    await client.query("UPDATE projects SET planned_start_at = '2026-06-01T00:00:00Z' WHERE id = $1", [a.projectId]);
    expect((await a.callerFor(a.people.planner).schedule.worksUpdatePreview(scope())).bounds.earliest).toBe("2025-10-03");
    await client.query("UPDATE projects SET planned_start_at = '2025-06-01T00:00:00Z' WHERE id = $1", [a.projectId]);
    expect((await a.callerFor(a.people.planner).schedule.worksUpdatePreview(scope())).bounds.earliest).toBe("2025-03-03");
    await client.query("UPDATE projects SET planned_start_at = $2 WHERE id = $1", [a.projectId, original]);

    // NEGATIVE: dates that break a rule — refused by name, nothing written
    const base = (over: Record<string, unknown>) => preview.changes.filter(row => row.skip === null).map(row => ({ activityId: row.activityId, to: row.to, ...(row.code === "W-Z02" ? over : {}) }));
    const planner = a.callerFor(a.people.planner);
    await expect(planner.schedule.applyWorksUpdate({ ...scope(), expected: base({ start: { decision: "entered", date: "2099-01-01" } }) })).rejects.toMatchObject({ code: "BAD_REQUEST", message: "PROJECT_OS_SCHEDULE_WORKS_DATE_IN_FUTURE" });
    await expect(planner.schedule.applyWorksUpdate({ ...scope(), expected: base({ start: { decision: "entered", date: "2025-10-02" } }) })).rejects.toMatchObject({ message: "PROJECT_OS_SCHEDULE_WORKS_DATE_BEFORE_PROJECT" });
    await expect(planner.schedule.applyWorksUpdate({ ...scope(), expected: base({ finish: { decision: "entered", date: "2026-03-21" } }) })).rejects.toMatchObject({ message: "PROJECT_OS_SCHEDULE_WORKS_DATE_NOT_ALLOWED" }); // 15%: no finish asked
    await expect(planner.schedule.applyWorksUpdate({ ...scope(), expected: base({ start: { decision: "suggested", date: "2026-03-19" } }) })).rejects.toMatchObject({ code: "CONFLICT", message: "PROJECT_OS_SCHEDULE_WORKS_CHANGED" });
    const w1 = preview.changes.find(row => row.code === "W-Z01")!;
    await expect(planner.schedule.applyWorksUpdate({ ...scope(), expected: [{ activityId: w1.activityId, to: 100, start: { decision: "entered", date: "2026-03-01" }, finish: { decision: "entered", date: "2026-02-28" } }] })).rejects.toMatchObject({ message: "PROJECT_OS_SCHEDULE_WORKS_FINISH_BEFORE_START" });
    await expect(planner.schedule.applyWorksUpdate({ ...scope(), expected: [{ activityId: w1.activityId, to: 100, finish: { decision: "suggested", date: "2026-03-15" } }] })).rejects.toMatchObject({ message: "PROJECT_OS_SCHEDULE_WORKS_FINISH_BEFORE_START" }); // a finish with no start
    expect(await activityRows()).toEqual(before);
    expect(await audits()).toEqual([]);

    // the reviewer: W-Z01 accepts both suggestions, W-Z02 enters another start, P-ALL leaves its start empty
    beforeApply = await exactRows();
    const expected = preview.changes.filter(row => row.skip === null).map(row => ({
      activityId: row.activityId, to: row.to,
      ...(row.code === "W-Z01" ? { start: { decision: "suggested" as const, date: "2026-02-10" }, finish: { decision: "suggested" as const, date: "2026-03-15" } } : {}),
      ...(row.code === "W-Z02" ? { start: { decision: "entered" as const, date: "2026-03-18" } } : {}),
    }));
    const done = await planner.schedule.applyWorksUpdate({ ...scope(), expected });
    expect(done).toMatchObject({ updated: 3 }); appliedAuditId = done.auditId!;
    const after = await activityRows();
    expect(after["W-Z01"]).toMatchObject({ pct: 100, status: "completed", s: "2026-02-10", f: "2026-03-15" });
    expect(after["W-Z02"]).toMatchObject({ pct: 15, status: "in_progress", s: "2026-03-18", f: null });
    // left empty: percent and status written, no date invented
    expect(after["P-ALL"]).toMatchObject({ pct: 30.68, status: "in_progress", s: null, f: null });
    expect(after["F-ALL"]).toEqual(before["F-ALL"]); expect(after["U-ALL"]).toEqual(before["U-ALL"]);
    const rows = await audits();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ version: 2, updated: 3 });
    const audited = (code: string) => rows[0].changes.find((row: { code: string }) => row.code === code);
    expect(audited("W-Z01")).toMatchObject({ before: { percentComplete: 0, status: "not_started", actualStart: null, actualStartAt: null }, after: { percentComplete: 100, status: "completed", actualStart: "2026-02-10", actualFinish: "2026-03-15", remainingHours: "0" },
      dates: { start: { decision: "suggested", date: "2026-02-10", suggested: "2026-02-10", cells: 20 }, finish: { decision: "suggested", date: "2026-03-15" } } });
    expect(audited("W-Z02").dates).toMatchObject({ start: { decision: "entered", date: "2026-03-18", suggested: "2026-03-20", undatedCells: 1 }, finish: null });
    expect(audited("P-ALL").dates).toMatchObject({ start: { decision: "empty", date: null, suggested: "2026-02-10" } });
    // the live schedule reads what was written
    const live = await a.callerFor(a.people.planner).schedule.live(scope());
    expect(live.rows.find(row => row.code === "W-Z01")).toMatchObject({ status: "completed", percentComplete: 100 });
    // a second preview: nothing left to update; P-ALL is offered for its missing start only; the dates written are kept (no start offered again)
    const second = await a.callerFor(a.people.planner).schedule.worksUpdatePreview(scope());
    expect(second.summary).toMatchObject({ toUpdate: 0, datesToDecide: 1 });
    expect(second.changes.find(row => row.code === "P-ALL")).toMatchObject({ datesOnly: true, skip: null, start: { suggested: "2026-02-10" } });
    expect(second.changes.find(row => row.code === "W-Z01")).toMatchObject({ skip: "UNCHANGED", actualStart: "2026-02-10", actualFinish: "2026-03-15", start: null, finish: null });
    // a dates-only row confirmed with no date decided writes nothing (no audit row)
    expect(await a.callerFor(a.people.planner).schedule.applyWorksUpdate({ ...scope(), expected: [{ activityId: id["P-ALL"], to: 30.68 }] })).toEqual({ updated: 0, auditId: null });
    expect(await audits()).toHaveLength(1);
  });

  it("NEGATIVE: the works moved since the preview → refused whole, nothing written; a finished activity is not reopened", async () => {
    const preview = await a.callerFor(a.people.planner).schedule.worksUpdatePreview(scope());
    expect(preview.summary.toUpdate).toBe(0);
    // the site completes A003 on villa 20 after the preview was read — the planner confirms a stale figure for F-ALL
    await client.query("INSERT INTO pmc_unit_activity_progress (id, tenant_id, project_id, unit_id, activity_definition_id, status, last_changed_at) SELECT gen_random_uuid(), u.tenant_id, u.project_id, u.id, d.id, 'COMPLETE', '2026-03-25T08:00:00Z' FROM pmc_units u JOIN pmc_activity_definitions d ON d.project_id = u.project_id WHERE u.project_id = $1 AND u.unit_number = 20 AND d.code = 'A003'", [a.projectId]);
    const before = await activityRows();
    await expect(a.callerFor(a.people.planner).schedule.applyWorksUpdate({ ...scope(), expected: [{ activityId: id["F-ALL"], to: 0 }, { activityId: id["W-Z02"], to: 15 }] })).rejects.toMatchObject({ code: "CONFLICT", message: "PROJECT_OS_SCHEDULE_WORKS_CHANGED" });
    expect(await activityRows()).toEqual(before);
    expect(await audits()).toHaveLength(1);
    // the site reopens a cell of zone 1: the works say W-Z01 is below 100 but the schedule has it finished — skipped, never reopened
    await client.query("UPDATE pmc_unit_activity_progress SET status = 'IN_PROGRESS' WHERE project_id = $1 AND unit_id = (SELECT id FROM pmc_units WHERE project_id = $1 AND unit_number = 1)", [a.projectId]);
    const again = await a.callerFor(a.people.planner).schedule.worksUpdatePreview(scope());
    expect(again.changes.find(row => row.code === "W-Z01")).toMatchObject({ skip: "FINISHED_IN_SCHEDULE" });
    // F-ALL now computes 25 × 1 ÷ (20 villas' 50, villas 1,2 count twice: 22 × 50) → 25 ÷ 1100 = 2.27%
    expect(again.changes.find(row => row.code === "F-ALL")).toMatchObject({ to: 2.27, statusTo: "in_progress", start: { suggested: "2026-03-25", at: { unitNumber: 20, itemCode: "A003" } }, skip: null });
    // W-Z02: the start entered by the reviewer is kept, never offered again
    expect(again.changes.find(row => row.code === "W-Z02")).toMatchObject({ actualStart: "2026-03-18", start: null });
    await expect(a.callerFor(a.people.planner).schedule.applyWorksUpdate({ ...scope(), expected: [{ activityId: id["W-Z01"], to: 90 }] })).rejects.toMatchObject({ message: "PROJECT_OS_SCHEDULE_WORKS_CHANGED" });
  });
  it("restore: the update is listed; the preview names what goes back and refuses an activity changed since; the restore puts back `before` exactly, once", async () => {
    const planner = a.callerFor(a.people.planner);
    const list = await planner.schedule.worksUpdates(scope());
    expect(list.updates).toHaveLength(1);
    expect(list.updates[0]).toMatchObject({ auditId: appliedAuditId, activities: 3, version: 2, mine: true, revertedAt: null });
    // someone edits P-ALL by hand after the update (its percent moves): it no longer holds what the update wrote
    await client.query("UPDATE activities SET percent_complete = 35 WHERE id = $1", [id["P-ALL"]]);
    const before = await exactRows();
    const preview = await planner.schedule.revertWorksUpdatePreview({ ...scope(), auditId: appliedAuditId });
    expect(await exactRows()).toEqual(before); // writes nothing
    expect(preview).toMatchObject({ alreadyReverted: false, restorable: 2, refused: 1 });
    const row = (code: string) => preview.activities.find(item => item.code === code)!;
    expect(row("W-Z01")).toMatchObject({ current: { percentComplete: 100, status: "completed", actualStart: "2026-02-10", actualFinish: "2026-03-15" }, restoreTo: { percentComplete: 0, status: "not_started", actualStart: null, actualFinish: null }, refused: null });
    expect(row("P-ALL")).toMatchObject({ restoreTo: null, refused: { reason: "CHANGED_SINCE", fields: ["percentComplete"] } });

    // NEGATIVE: no permission, another company, another company's project naming this update
    await expect(a.callerFor(a.people.site).schedule.worksUpdates(scope())).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(a.callerFor(a.people.site).schedule.revertWorksUpdatePreview({ ...scope(), auditId: appliedAuditId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(a.callerFor(a.people.site).schedule.revertWorksUpdate({ ...scope(), auditId: appliedAuditId, expected: [id["W-Z01"], id["W-Z02"]] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(b.callerFor(b.owner).schedule.revertWorksUpdate({ ...scope(), auditId: appliedAuditId, expected: [id["W-Z01"], id["W-Z02"]] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const other = { tenantId: b.tenantId, projectId: b.projectId };
    await expect(b.callerFor(b.owner).schedule.revertWorksUpdatePreview({ ...other, auditId: appliedAuditId })).rejects.toMatchObject({ code: "NOT_FOUND", message: "PROJECT_OS_SCHEDULE_WORKS_UPDATE_NOT_FOUND" });
    await expect(b.callerFor(b.owner).schedule.revertWorksUpdate({ ...other, auditId: appliedAuditId, expected: [id["W-Z01"]] })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await b.callerFor(b.owner).schedule.worksUpdates(other)).updates).toEqual([]);
    // NEGATIVE: the activities named are not the ones restorable (P-ALL changed since) → refused whole
    await expect(planner.schedule.revertWorksUpdate({ ...scope(), auditId: appliedAuditId, expected: [id["W-Z01"], id["W-Z02"], id["P-ALL"]] })).rejects.toMatchObject({ code: "CONFLICT", message: "PROJECT_OS_SCHEDULE_WORKS_REVERT_CHANGED" });
    expect(await exactRows()).toEqual(before);
    expect(await revertAudits()).toEqual([]);

    const done = await planner.schedule.revertWorksUpdate({ ...scope(), auditId: appliedAuditId, expected: [id["W-Z01"], id["W-Z02"]] });
    expect(done).toMatchObject({ restored: 2, refused: 1 });
    const now = await exactRows();
    // apply → restore: the two activities equal what they were before the update, column by column (percent, status, exact dates, remaining)
    expect(now["W-Z01"]).toEqual(beforeApply["W-Z01"]); expect(now["W-Z02"]).toEqual(beforeApply["W-Z02"]);
    // the refused one is left as it is (the hand edit kept)
    expect(now["P-ALL"]).toEqual(before["P-ALL"]);
    const reverts = await revertAudits();
    expect(reverts).toHaveLength(1);
    expect(reverts[0]).toMatchObject({ revertOf: appliedAuditId, restored: 2, refused: [{ code: "P-ALL", reason: "CHANGED_SINCE", fields: ["percentComplete"] }] });
    expect(reverts[0].changes.find((item: { code: string }) => item.code === "W-Z01")).toMatchObject({ from: { percentComplete: 100, status: "completed" }, to: { percentComplete: 0, status: "not_started", actualStart: null } });
    // NEGATIVE: once only
    await expect(planner.schedule.revertWorksUpdate({ ...scope(), auditId: appliedAuditId, expected: [id["W-Z01"], id["W-Z02"]] })).rejects.toMatchObject({ code: "CONFLICT", message: "PROJECT_OS_SCHEDULE_WORKS_ALREADY_REVERTED" });
    expect((await planner.schedule.revertWorksUpdatePreview({ ...scope(), auditId: appliedAuditId })).alreadyReverted).toBe(true);
    expect((await planner.schedule.worksUpdates(scope())).updates[0].revertedAt).not.toBeNull();
    expect(await revertAudits()).toHaveLength(1);
  });

  it("NEGATIVE: nothing restorable (every activity changed since) → refused, nothing written", async () => {
    const planner = a.callerFor(a.people.planner);
    const preview = await planner.schedule.worksUpdatePreview(scope());
    const f = preview.changes.find(row => row.code === "F-ALL")!;
    const applied = await planner.schedule.applyWorksUpdate({ ...scope(), expected: [{ activityId: f.activityId, to: f.to }] });
    expect(applied.updated).toBe(1);
    await client.query("UPDATE activities SET status = 'blocked' WHERE id = $1", [id["F-ALL"]]);
    const before = await exactRows();
    expect(await planner.schedule.revertWorksUpdatePreview({ ...scope(), auditId: applied.auditId! })).toMatchObject({ restorable: 0, refused: 1, activities: [{ code: "F-ALL", refused: { reason: "CHANGED_SINCE", fields: ["status"] } }] });
    await expect(planner.schedule.revertWorksUpdate({ ...scope(), auditId: applied.auditId!, expected: [id["F-ALL"]] })).rejects.toMatchObject({ code: "CONFLICT", message: "PROJECT_OS_SCHEDULE_WORKS_REVERT_NOTHING" });
    expect(await exactRows()).toEqual(before);
  });
});
