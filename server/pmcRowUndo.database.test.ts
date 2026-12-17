import pg from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// I3 04-12 15:45 (2) and 15:55 (ب) — the owner: from a row of «تقرير الإنجاز», take back the update of ONE villa (not the whole save), or edit it; the other
// villas of the same save stay as they are; the reversal is audited, never a delete. Three villas that share one activity are saved in one batch, the
// second is taken back on its own, and the first and third are proved unchanged — in the cells, the completion report and the progress figures. Then the
// cases the order names: another user's edit while the screen is open, a QC receipt and a financial claim on the cell, two accounts at once, a retry after
// a dropped connection (no second write), the permissions, another company. Synthetic data only (*.example.test).
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("I3 (2): take back one villa's update from its row", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client; let act01 = ""; let act02 = "";
  const units: Record<string, string> = {};
  const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const owner = () => a.asOwner;
  const pm = () => a.callerFor(a.people.pm);
  const statusOf = async (villa: string, activity = act01) => (await client.query("SELECT status FROM pmc_unit_activity_progress WHERE tenant_id = $1 AND unit_id = $2 AND activity_definition_id = $3", [a.tenantId, units[villa], activity])).rows[0]?.status ?? "NOT_STARTED";
  const writes = async () => Number((await client.query("SELECT (SELECT count(*) FROM pmc_unit_activity_history WHERE tenant_id = $1) + (SELECT count(*) FROM audit_logs WHERE tenant_id = $1) AS n", [a.tenantId])).rows[0].n);
  const lineOf = async (batchId: string, villa: string) => (await client.query("SELECT h.id FROM pmc_unit_activity_history h JOIN pmc_unit_activity_progress c ON c.id = h.unit_activity_progress_id WHERE h.tenant_id = $1 AND h.note = $2 AND c.unit_id = $3", [a.tenantId, `batch ${batchId}`, units[villa]])).rows[0].id as string;
  const reportRow = async (villa: string, activityCode = "ACT01") => (await owner().pmc.completionReport({ ...scope(), villa, activityCode })).rows[0];
  const code = async (promise: Promise<unknown>) => { try { await promise; return "OK"; } catch (error) { return (error as Error).message; } };

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "rowundo-a" });
    b = await createRoleFixture({ label: "rowundo-b" });
    const zone = randomUUID(); const block = randomUUID(); const group = randomUUID(); const stage = randomUUID(); act01 = randomUUID(); act02 = randomUUID();
    await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'Z01', 'Zone 01 (synthetic)')", [zone, a.tenantId, a.projectId]);
    await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, 'BLK 01', 'Block 01')", [block, a.tenantId, a.projectId, zone]);
    for (const villa of ["101", "102", "103", "104"]) { units[villa] = randomUUID(); await client.query("INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code) VALUES ($1, $2, $3, $4, $5, 'A')", [units[villa], a.tenantId, a.projectId, block, Number(villa)]); }
    await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'G01', 'Substructure')", [group, a.tenantId, a.projectId]);
    await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, 'S01', 'Stage 01')", [stage, a.tenantId, a.projectId, group]);
    await client.query("INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, weight_percent) VALUES ($1, $2, $3, $4, $5, 'A', 'ACT01', 'Excavation', 60), ($6, $2, $3, $4, $5, 'A', 'ACT02', 'Blinding concrete', 40)", [act01, a.tenantId, a.projectId, group, stage, act02]);
  });
  afterAll(async () => {
    for (const fixture of [a, b]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("POSITIVE (15:55 ب): three villas in one save; the second is taken back alone — the first and third, the report and the progress keep the save", async () => {
    const saved = await owner().pmc.updateProgress({ ...scope(), activityCode: "ACT01", villas: ["101", "102", "103"], status: "IN_PROGRESS", date: today });
    const row = await reportRow("102");
    // the row names the save it came from and how many villas it touched — what the screen shows before either undo is confirmed
    expect(row.manualUpdate).toMatchObject({ batchId: saved.batchId, from: "NOT_STARTED", to: "IN_PROGRESS", batchVillas: 3, byUserId: a.owner.id });
    const before = (await owner().pmc.progress(scope())).units;
    const result = await owner().pmc.undoProgressRow({ ...scope(), historyId: row.manualUpdate!.historyId });
    expect(result).toMatchObject({ batchId: saved.batchId, villa: "102", from: "IN_PROGRESS", to: "NOT_STARTED" });
    expect([await statusOf("101"), await statusOf("102"), await statusOf("103")]).toEqual(["IN_PROGRESS", "NOT_STARTED", "IN_PROGRESS"]);
    // reopened: the report reads the same, the second row no longer offers to take back a save, the others still do
    expect((await reportRow("101")).status).toBe("IN_PROGRESS"); expect((await reportRow("103")).status).toBe("IN_PROGRESS"); expect((await reportRow("102")).status).toBe("NOT_STARTED");
    expect((await reportRow("102")).manualUpdate).toBeNull();
    // and it no longer claims a start day (the first screenshot run showed the old start day on a villa back at «not started»)
    expect((await reportRow("102")).startedOn).toBeNull(); expect((await reportRow("101")).startedOn).toBe(today);
    expect((await reportRow("101")).manualUpdate?.batchId).toBe(saved.batchId);
    const after = (await owner().pmc.progress(scope())).units;
    const pct = (list: typeof before, n: number) => list.find(unit => unit.unitNumber === n)?.progressPercent;
    expect([pct(after, 101), pct(after, 103)]).toEqual([pct(before, 101), pct(before, 103)]);
    // never a delete: the save's three lines are all still there, plus one reverse line; one audit row says which line was taken back
    expect(Number((await client.query("SELECT count(*) AS n FROM pmc_unit_activity_history WHERE tenant_id = $1 AND note = $2", [a.tenantId, `batch ${saved.batchId}`])).rows[0].n)).toBe(3);
    const audit = (await client.query("SELECT metadata FROM audit_logs WHERE tenant_id = $1 AND action = 'pmc.progress_row_undone'", [a.tenantId])).rows.map(r => typeof r.metadata === "string" ? JSON.parse(r.metadata) : r.metadata);
    expect(audit).toEqual([expect.objectContaining({ batchId: saved.batchId, historyId: row.manualUpdate!.historyId, unitId: units["102"], from: "IN_PROGRESS", to: "NOT_STARTED" })]);

    // NEGATIVE (retry after a dropped connection, a double click): the same row again is refused and writes nothing
    const count = await writes();
    expect(await code(owner().pmc.undoProgressRow({ ...scope(), historyId: row.manualUpdate!.historyId }))).toBe("PROJECT_OS_UNDO_ALREADY_DONE");
    expect(await writes()).toBe(count);

    // the whole save, afterwards, takes back the other two only and says it skipped the one already back
    expect(await owner().pmc.undoProgressBatch({ ...scope(), batchId: saved.batchId, correctHistorical: true })).toMatchObject({ cells: 2, skipped: 1 });
    expect([await statusOf("101"), await statusOf("102"), await statusOf("103")]).toEqual(["NOT_STARTED", "NOT_STARTED", "NOT_STARTED"]);
    expect(await code(owner().pmc.undoProgressBatch({ ...scope(), batchId: saved.batchId, correctHistorical: true }))).toBe("PROJECT_OS_UNDO_ALREADY_DONE");
  });

  it("the same clientRequestId replays the first answer (a retry of the same click) and does not write twice", async () => {
    const saved = await owner().pmc.updateProgress({ ...scope(), activityCode: "ACT02", villas: ["101", "102"], status: "IN_PROGRESS", date: today });
    const historyId = await lineOf(saved.batchId, "101");
    const clientRequestId = randomUUID();
    const first = await owner().pmc.undoProgressRow({ ...scope(), historyId, clientRequestId });
    const count = await writes();
    expect(await owner().pmc.undoProgressRow({ ...scope(), historyId, clientRequestId })).toEqual(first);
    expect(await writes()).toBe(count);
    expect([await statusOf("101", act02), await statusOf("102", act02)]).toEqual(["NOT_STARTED", "IN_PROGRESS"]);
  });

  it("NEGATIVE (another user while the screen is open): a row taken back after someone else moved the cell is refused naming the villa; an edit with the stamp the screen showed is refused too, and goes through with the fresh one", async () => {
    const saved = await owner().pmc.updateProgress({ ...scope(), activityCode: "ACT01", villas: ["101", "102", "103"], status: "IN_PROGRESS", date: today });
    const shown = await reportRow("102"); // the owner's screen
    await pm().pmc.setUnitActivityStatus({ ...scope(), unitId: units["102"], activityDefinitionId: act01, status: "UNDER_REVIEW" }); // the project manager, meanwhile
    const count = await writes();
    const refused = await owner().pmc.undoProgressRow({ ...scope(), historyId: shown.manualUpdate!.historyId }).catch(error => error);
    expect(refused.message).toBe("PROJECT_OS_UNDO_CELLS_CHANGED");
    expect(refused.cause).toMatchObject({ villas: ["102"] });
    expect(await code(owner().pmc.setUnitActivityStatus({ ...scope(), unitId: units["102"], activityDefinitionId: act01, status: "COMPLETE", expectedLastChangedAt: shown.lastAt }))).toBe("PROJECT_OS_PMC_CELL_CHANGED_SINCE_OPENED");
    expect(await writes()).toBe(count);
    expect(await statusOf("102")).toBe("UNDER_REVIEW");
    const fresh = await reportRow("102");
    await owner().pmc.setUnitActivityStatus({ ...scope(), unitId: units["102"], activityDefinitionId: act01, status: "IN_PROGRESS", expectedLastChangedAt: fresh.lastAt });
    expect(await statusOf("102")).toBe("IN_PROGRESS");
    // a cell nobody ever moved: the screen sends null, and a stamp that is not null is refused
    expect(await code(owner().pmc.setUnitActivityStatus({ ...scope(), unitId: units["104"], activityDefinitionId: act02, status: "IN_PROGRESS", expectedLastChangedAt: fresh.lastAt }))).toBe("PROJECT_OS_PMC_CELL_CHANGED_SINCE_OPENED");
    await owner().pmc.setUnitActivityStatus({ ...scope(), unitId: units["104"], activityDefinitionId: act02, status: "IN_PROGRESS", expectedLastChangedAt: null });
    expect(await statusOf("104", act02)).toBe("IN_PROGRESS");
    // the first and third of that save are untouched by all of it
    expect([await statusOf("101"), await statusOf("103")]).toEqual(["IN_PROGRESS", "IN_PROGRESS"]);
    await owner().pmc.undoProgressRow({ ...scope(), historyId: await lineOf(saved.batchId, "101") });
    expect([await statusOf("101"), await statusOf("103")]).toEqual(["NOT_STARTED", "IN_PROGRESS"]);
  });

  it("two accounts / two tabs at once: the same row taken back twice in parallel is written once; a row and its whole save in parallel do not double either", async () => {
    const saved = await owner().pmc.updateProgress({ ...scope(), activityCode: "ACT02", villas: ["101", "102", "103"], status: "COMPLETE", date: today });
    const line = await lineOf(saved.batchId, "103");
    const results = await Promise.allSettled([owner().pmc.undoProgressRow({ ...scope(), historyId: line }), owner().pmc.undoProgressRow({ ...scope(), historyId: line })]);
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect((results.find(result => result.status === "rejected") as PromiseRejectedResult).reason.message).toBe("PROJECT_OS_UNDO_ALREADY_DONE");
    expect(Number((await client.query("SELECT count(*) AS n FROM pmc_unit_activity_history WHERE tenant_id = $1 AND note = $2", [a.tenantId, `undo ${saved.batchId} row ${line}`])).rows[0].n)).toBe(1);
    const line2 = await lineOf(saved.batchId, "102");
    const both = await Promise.allSettled([owner().pmc.undoProgressRow({ ...scope(), historyId: line2 }), owner().pmc.undoProgressBatch({ ...scope(), batchId: saved.batchId, correctHistorical: true })]);
    expect(both.filter(result => result.status === "fulfilled").length).toBeGreaterThanOrEqual(1);
    // whichever ran first, every villa of the save is back exactly once
    expect(Number((await client.query("SELECT count(*) AS n FROM pmc_unit_activity_history h JOIN pmc_unit_activity_progress c ON c.id = h.unit_activity_progress_id WHERE h.tenant_id = $1 AND h.note LIKE $2 AND c.unit_id = $3", [a.tenantId, `undo ${saved.batchId}%`, units["102"]])).rows[0].n)).toBe(1);
    // each back where it was before this save (101 had been taken back earlier, 102 was in progress, 103 never started)
    expect([await statusOf("101", act02), await statusOf("102", act02), await statusOf("103", act02)]).toEqual(["NOT_STARTED", "IN_PROGRESS", "NOT_STARTED"]);
  });

  it("NEGATIVE: a QC receipt recorded after the save, and a subcontractor's submitted work confirmation, each keep the villa's update (named, nothing written)", async () => {
    const saved = await owner().pmc.updateProgress({ ...scope(), activityCode: "ACT01", villas: ["101", "102", "103"], status: "COMPLETE", date: today });
    await owner().pmc.updateQcReceipts({ ...scope(), activityCode: "ACT01", villas: ["101"], received: true, date: today });
    const count = await writes();
    const qc = await owner().pmc.undoProgressRow({ ...scope(), historyId: await lineOf(saved.batchId, "101") }).catch(error => error);
    expect([qc.message, qc.cause?.villas]).toEqual(["PROJECT_OS_UNDO_CELLS_CHANGED", ["101"]]);
    const SUB = randomUUID(); const WC = randomUUID();
    await client.query("INSERT INTO subcontract_contracts (id, tenant_id, project_id, code, title, subcontractor_name, contract_value, created_by_user_id) VALUES ($1, $2, $3, 'SC-RU', 'Excavation (synthetic)', 'Subcontractor Co. (synthetic)', 1000, $4)", [SUB, a.tenantId, a.projectId, a.owner.id]);
    await client.query("INSERT INTO subcontract_work_confirmations (id, tenant_id, project_id, subcontract_id, confirmation_number, period_start, period_end, status, prepared_by_user_id) VALUES ($1, $2, $3, $4, 'WC-RU-1', '2026-11-01', '2026-11-30', 'submitted', $5)", [WC, a.tenantId, a.projectId, SUB, a.owner.id]);
    await client.query("INSERT INTO subcontract_work_confirmation_lines (id, tenant_id, project_id, confirmation_id, kind, pmc_unit_id, pmc_activity_definition_id, percent) VALUES ($1, $2, $3, $4, 'unit', $5, $6, 100)", [randomUUID(), a.tenantId, a.projectId, WC, units["102"], act01]);
    const claimed = await owner().pmc.undoProgressRow({ ...scope(), historyId: await lineOf(saved.batchId, "102") }).catch(error => error);
    expect([claimed.message, claimed.cause?.villas]).toEqual(["PROJECT_OS_UNDO_CELLS_CONFIRMED", ["102"]]);
    expect(await writes()).toBe(count);
    // the third villa of that save, with neither, is taken back
    await owner().pmc.undoProgressRow({ ...scope(), historyId: await lineOf(saved.batchId, "103") });
    expect([await statusOf("101"), await statusOf("102"), await statusOf("103")]).toEqual(["COMPLETE", "COMPLETE", "IN_PROGRESS"]);
  });

  it("NEGATIVE (permissions, isolation): another person's save, a role without the correction's permission, another company — refused, nothing written", async () => {
    const saved = await owner().pmc.updateProgress({ ...scope(), activityCode: "ACT02", villas: ["103", "104"], status: "COMPLETE", date: today });
    const line = await lineOf(saved.batchId, "103");
    const count = await writes();
    expect(await code(pm().pmc.undoProgressRow({ ...scope(), historyId: line }))).toBe("PROJECT_OS_UNDO_NOT_YOURS");
    expect(await code(a.callerFor(a.people.site).pmc.undoProgressRow({ ...scope(), historyId: line }))).not.toBe("OK");
    expect(await code(a.callerFor(a.people.planner).pmc.undoProgressRow({ ...scope(), historyId: line }))).not.toBe("OK");
    expect(await code(b.asOwner.pmc.undoProgressRow({ ...scope(), historyId: line }))).not.toBe("OK");
    expect(await code(b.asOwner.pmc.undoProgressRow({ tenantId: b.tenantId, projectId: b.projectId, historyId: line }))).toBe("PROJECT_OS_UNDO_BATCH_NOT_FOUND");
    // a line that is not a progress-update save (a single-cell edit) is not a row to take back
    const single = (await client.query("SELECT h.id FROM pmc_unit_activity_history h WHERE h.tenant_id = $1 AND h.note IS NULL LIMIT 1", [a.tenantId])).rows[0].id;
    expect(await code(owner().pmc.undoProgressRow({ ...scope(), historyId: single }))).toBe("PROJECT_OS_UNDO_BATCH_NOT_FOUND");
    expect(await writes()).toBe(count);
    expect([await statusOf("103", act02), await statusOf("104", act02)]).toEqual(["COMPLETE", "COMPLETE"]);
  });
});
