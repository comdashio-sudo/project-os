import pg from "pg";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 300_000, hookTimeout: 300_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { buildExportLayout } from "../client/src/lib/excelExport";
import { completionExportColumns, completionFigureLines, type CompletionExportText, type CompletionFigureText } from "../client/src/lib/completionExport";
import { getDb } from "./db";
import { analyzePmcImport, confirmPmcImport } from "./pmcImportService";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// I3 04-12 15:55 ب and 15:45 (5) ب — «the dashboard's number = the completion report = its Excel export, for the same filters and the same data date», on
// data with the structure of the first acceptance project: 491 villas, 136 activities, 17 zones, 8 sections (synthetic: numbers and codes only, no names).
// After a status file is imported: one sample is followed from the file's row to the imported cell, the report's row and the export's row; three villas that
// share an activity are saved in one batch, the second is corrected from its report row, and in a separate trial its update is taken back; after each, the
// page is read again (a fresh query), the first and the third are unchanged, and the dashboard, the report and the export agree. Isolated test database only.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("I3 (5): dashboard = completion report = Excel export on a 491-villa project", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let client: pg.Client;
  const VILLAS = 491; const ZONES = 17; const SECTIONS = 8; const ACTIVITIES = 136;
  const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const code = (n: number) => `A${String(n).padStart(3, "0")}`;
  const text: CompletionExportText = { villa: "Villa", block: "Block", phase: "Phase", model: "Model", activity: "Activity", weight: "Weight", status: "Status", started: "Started", completed: "Completed", qc: "QC", lastBy: "Last by",
    statuses: { NOT_STARTED: "Not started", IN_PROGRESS: "In progress", UNDER_REVIEW: "Under review", COMPLETE: "Complete" }, received: "Received", notReceived: "Not received", unknown: "—", noReceipt: "No quality receipt" };
  const figureText: CompletionFigureText = { dataAsOf: "Data as of", progress: "Project progress", villas: n => `${n} villas`, activity: c => `Activity ${c}: complete`, of: "of", byStatus: "Rows by status", unavailable: "n/a", notForFilter: "no weighted figure", noData: "none" };
  const STATUS_OF_LABEL = Object.fromEntries(Object.entries(text.statuses).map(([key, label]) => [label, key]));
  const log: Array<Record<string, unknown>> = [];

  type Filter = { blockCode?: string; phase?: string; activityCode?: string };
  /** The three, read exactly as the screens read them: «ملخص البنود» (pmc.activitySummary), «تقرير الإنجاز» (every page, its figure from page 1), and the
   * Excel file the report screen builds from those pages (the same columns and title lines — client/src/lib/completionExport.ts). */
  async function readAll(filter: Filter) {
    const dashboard = await a.asOwner.pmc.activitySummary({ ...scope(), ...(filter.blockCode ? { blockCode: filter.blockCode } : {}), ...(filter.phase ? { phase: filter.phase } : {}) });
    const rows = []; let next: number | null = 0; let summary = null; let total = 0;
    while (next !== null) {
      const page = await a.asOwner.pmc.completionReport({ ...scope(), ...filter, offset: next, limit: 5000 });
      if (next === 0) summary = page.summary; total = page.total; rows.push(...page.rows); next = page.nextOffset;
    }
    const file = buildExportLayout(completionExportColumns(text), rows, { title: "Completion report", exportedAt: new Date(), locale: "en", extra: completionFigureLines(summary!, figureText, text, "en") });
    return { dashboard, summary: summary!, total, rows, file };
  }
  /** Compares them and returns the result as a line for the record (the counts it compared, and whether each matched). */
  async function match(label: string, filter: Filter) {
    const { dashboard, summary, total, rows, file } = await readAll(filter);
    const statusColumn = file.headerRow.indexOf(text.status); const activityColumn = file.headerRow.indexOf(text.activity);
    const fileCounts: Record<string, number> = { NOT_STARTED: 0, IN_PROGRESS: 0, UNDER_REVIEW: 0, COMPLETE: 0 };
    const perActivity = new Map<string, Record<string, number>>();
    for (const cells of file.rows) {
      const status = STATUS_OF_LABEL[String(cells[statusColumn].value)]; fileCounts[status] += 1;
      const activity = String(cells[activityColumn].value).split(" — ")[0];
      const tally = perActivity.get(activity) ?? { NOT_STARTED: 0, IN_PROGRESS: 0, UNDER_REVIEW: 0, COMPLETE: 0 }; tally[status] += 1; perActivity.set(activity, tally);
    }
    const metaValue = (name: string) => file.metaRows.find(row => row[0] === name)?.[1];
    // the dashboard's activities against the file's rows, one activity at a time (complete, in progress, under review, not started)
    const activities = filter.activityCode ? dashboard.activities.filter(item => item.code === filter.activityCode) : dashboard.activities;
    const activityMismatches = activities.filter(item => { const tally = perActivity.get(item.code); return !tally || tally.COMPLETE !== item.complete || tally.IN_PROGRESS !== item.inProgress || tally.UNDER_REVIEW !== item.underReview || tally.NOT_STARTED !== item.notStarted; }).map(item => item.code);
    const result = {
      label, filter,
      dataAsOf: { dashboard: dashboard.dataAsOf, report: summary.dataAsOf, same: dashboard.dataAsOf === summary.dataAsOf },
      progress: { dashboard: dashboard.project.progressPercent, report: summary.progressPercent, file: metaValue(figureText.progress) ?? null },
      rows: { report: total, read: rows.length, file: file.rows.length, fileTitleCount: Number(metaValue("Rows")) },
      byStatus: { report: summary.byStatus, file: fileCounts },
      activitiesCompared: activities.length, activityMismatches,
    };
    log.push(result);
    expect(result.dataAsOf.same).toBe(true);
    if (!filter.activityCode) expect(summary.progressPercent).toBe(dashboard.project.progressPercent);
    if (!filter.activityCode) expect(summary.villas).toBe(dashboard.project.villas);
    expect(result.progress.file).toBe(completionFigureLines(summary, figureText, text, "en")[1][1]);
    expect(new Set([total, rows.length, file.rows.length, result.rows.fileTitleCount]).size).toBe(1);
    expect(fileCounts).toEqual(summary.byStatus);
    expect(activityMismatches).toEqual([]);
    return { dashboard, summary, rows, file };
  }
  const reportRow = async (villa: number, activity: string) => (await a.asOwner.pmc.completionReport({ ...scope(), villa: String(villa), activityCode: activity })).rows[0];
  const fileRow = (file: Awaited<ReturnType<typeof readAll>>["file"], villa: number, activity: string) => {
    const villaColumn = file.headerRow.indexOf(text.villa); const activityColumn = file.headerRow.indexOf(text.activity); const statusColumn = file.headerRow.indexOf(text.status);
    const cells = file.rows.find(row => row[villaColumn].value === villa && String(row[activityColumn].value).startsWith(`${activity} — `));
    return cells ? STATUS_OF_LABEL[String(cells[statusColumn].value)] : undefined;
  };

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "asala-match" });
    const [t, p] = [a.tenantId, a.projectId];
    // 17 zones, one block each; 491 villas spread over them, four phases; 8 sections of 17 activities (136), weights total 100.00 (64 × 0.73 + 72 × 0.74)
    const zones = Array.from({ length: ZONES }, () => randomUUID()); const blocks = Array.from({ length: ZONES }, () => randomUUID());
    for (let z = 0; z < ZONES; z += 1) {
      const n = String(z + 1).padStart(2, "0");
      await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, $4, $5)", [zones[z], t, p, `Z${n}`, `Zone ${n} (synthetic)`]);
      await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, $5, $6)", [blocks[z], t, p, zones[z], `BLK ${n}`, `Block ${n}`]);
    }
    await client.query(`INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code, phase)
      SELECT gen_random_uuid(), $1, $2, ($3::uuid[])[((n - 1) % ${ZONES}) + 1], n, 'C', 'P' || (((n - 1) % 4) + 1) FROM generate_series(1, ${VILLAS}) AS n`, [t, p, blocks]);
    for (let s = 0; s < SECTIONS; s += 1) {
      const group = randomUUID(); const stage = randomUUID(); const n = String(s + 1).padStart(2, "0");
      await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, $4, $5)", [group, t, p, `G${n}`, `Section ${n}`]);
      await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, $5, $6)", [stage, t, p, group, `S${n}`, `Stage ${n}`]);
      await client.query(`INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, weight_percent)
        SELECT gen_random_uuid(), $1, $2, $3, $4, 'C', 'A' || lpad(k::text, 3, '0'), 'Activity ' || lpad(k::text, 3, '0'), CASE WHEN k <= 64 THEN 0.73 ELSE 0.74 END
        FROM generate_series(${s * 17 + 1}, ${s * 17 + 17}) AS k`, [t, p, group, stage]);
    }
    const counts = (await client.query("SELECT (SELECT count(*) FROM pmc_units WHERE project_id = $1)::int AS villas, (SELECT count(*) FROM pmc_activity_definitions WHERE project_id = $1)::int AS activities, (SELECT count(*) FROM pmc_zones WHERE project_id = $1)::int AS zones, (SELECT count(DISTINCT group_id) FROM pmc_activity_definitions WHERE project_id = $1)::int AS sections, (SELECT sum(weight_percent) FROM pmc_activity_definitions WHERE project_id = $1)::numeric AS weights", [p])).rows[0];
    expect({ ...counts, weights: Number(counts.weights) }).toEqual({ villas: VILLAS, activities: ACTIVITIES, zones: ZONES, sections: SECTIONS, weights: 100 });
  });
  afterAll(async () => {
    // the record: what was compared, before and after each change (printed for the run's evidence; nothing written anywhere else)
    console.log(`REPORT-MATCH ${JSON.stringify(log)}`);
    if (a) {
      await deleteTenantData({ db: (await getDb())!, tenantId: a.tenantId, actorUserId: a.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [a.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("the file → the imported cell → the report's row → the export's row; then dashboard = report = export, for the whole project, a block and a phase", async () => {
    // a status file: 20 villas × 3 activities, some complete, some in progress (a «file of the site»: numbers and codes only)
    const sheetRows: Array<[number, string, string]> = [];
    for (let villa = 1; villa <= 20; villa += 1) for (const [index, activity] of ["A001", "A002", "A070"].entries()) sheetRows.push([villa, activity, (villa + index) % 3 === 0 ? "In Progress" : "Complete"]);
    const book = new ExcelJS.Workbook(); const sheet = book.addWorksheet("status"); sheet.addRow(["Unit", "Activity", "Status"]); for (const row of sheetRows) sheet.addRow(row);
    const base64 = Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
    const analysis = await analyzePmcImport({ userId: a.owner.id, ...scope(), kind: "status", format: "xlsx", base64 });
    expect(analysis.errors).toEqual([]);
    await confirmPmcImport({ userId: a.owner.id, ...scope(), kind: "status", format: "xlsx", base64, approvedHash: analysis.fileHash });

    // the sample: villa 7, A002 — the file says «Complete» ((7 + 1) % 3 ≠ 0)
    const sample = sheetRows.find(([villa, activity]) => villa === 7 && activity === "A002")!;
    expect(sample[2]).toBe("Complete");
    const cell = (await client.query("SELECT c.status FROM pmc_unit_activity_progress c JOIN pmc_units u ON u.id = c.unit_id JOIN pmc_activity_definitions d ON d.id = c.activity_definition_id WHERE c.tenant_id = $1 AND c.project_id = $2 AND u.unit_number = 7 AND d.code = 'A002'", [a.tenantId, a.projectId])).rows[0]?.status;
    expect(cell).toBe("COMPLETE");
    expect((await reportRow(7, "A002")).status).toBe("COMPLETE");
    const whole = await match("after import — whole project", {});
    expect(fileRow(whole.file, 7, "A002")).toBe("COMPLETE");
    log.push({ label: "sample villa 7 / A002", file: sample[2], imported: cell, report: (await reportRow(7, "A002")).status, export: fileRow(whole.file, 7, "A002"), dataAsOf: whole.summary.dataAsOf });
    expect(whole.rows.length).toBe(VILLAS * ACTIVITIES);
    expect(whole.summary.byStatus.COMPLETE + whole.summary.byStatus.IN_PROGRESS).toBe(sheetRows.length);
    // villa 1 is in BLK 01 and P1: the same comparison with each filter, and with an activity
    await match("after import — block BLK 01", { blockCode: "BLK 01" });
    await match("after import — phase P1", { phase: "P1" });
    await match("after import — activity A002", { activityCode: "A002" });
  });

  it("three villas share an activity in one save; the second is corrected from its row — first and third unchanged, and the three still agree", async () => {
    const saved = await a.asOwner.pmc.updateProgress({ ...scope(), activityCode: "A100", villas: ["30", "31", "32"], status: "IN_PROGRESS", date: today });
    expect(saved.batchId).toBeTruthy();
    const before = await match("batch A100 saved — before the correction", { activityCode: "A100" });
    expect(before.summary.activity).toMatchObject({ code: "A100", complete: 0 });
    expect(before.summary.byStatus.IN_PROGRESS).toBe(3);
    const second = await reportRow(31, "A100");
    const first = await reportRow(30, "A100"); const third = await reportRow(32, "A100");
    // the correction, as the row's dialog sends it: the new status with the time the screen read the row
    await a.asOwner.pmc.setUnitActivityStatus({ ...scope(), unitId: second.unitId, activityDefinitionId: second.activityId, status: "COMPLETE", expectedLastChangedAt: second.lastAt });
    // the page opened again
    const [firstAfter, secondAfter, thirdAfter] = [await reportRow(30, "A100"), await reportRow(31, "A100"), await reportRow(32, "A100")];
    expect(secondAfter.status).toBe("COMPLETE");
    for (const [was, now] of [[first, firstAfter], [third, thirdAfter]] as const) expect({ status: now.status, lastAt: now.lastAt, manualUpdate: now.manualUpdate }).toEqual({ status: was.status, lastAt: was.lastAt, manualUpdate: was.manualUpdate });
    const after = await match("batch A100 — after correcting villa 31 from its row", { activityCode: "A100" });
    expect(after.summary.activity).toMatchObject({ code: "A100", complete: 1 });
    expect([fileRow(after.file, 30, "A100"), fileRow(after.file, 31, "A100"), fileRow(after.file, 32, "A100")]).toEqual(["IN_PROGRESS", "COMPLETE", "IN_PROGRESS"]);
    await match("batch A100 — after the correction, whole project", {});
    // NEGATIVE: the screen read the row before that correction — a second edit from the stale screen is refused, and nothing changes
    await expect(a.asOwner.pmc.setUnitActivityStatus({ ...scope(), unitId: second.unitId, activityDefinitionId: second.activityId, status: "NOT_STARTED", expectedLastChangedAt: second.lastAt })).rejects.toThrow("PROJECT_OS_PMC_CELL_CHANGED_SINCE_OPENED");
    expect((await reportRow(31, "A100")).status).toBe("COMPLETE");
  });

  it("a separate trial: the second villa's update is taken back — first and third unchanged, and the three still agree", async () => {
    const saved = await a.asOwner.pmc.updateProgress({ ...scope(), activityCode: "A101", villas: ["30", "31", "32"], status: "IN_PROGRESS", date: today });
    await match("batch A101 saved — before taking back villa 31", { activityCode: "A101" });
    const first = await reportRow(30, "A101"); const third = await reportRow(32, "A101"); const second = await reportRow(31, "A101");
    expect(second.manualUpdate).toMatchObject({ batchId: saved.batchId, batchVillas: 3 });
    await a.asOwner.pmc.undoProgressRow({ ...scope(), historyId: second.manualUpdate!.historyId });
    const [firstAfter, secondAfter, thirdAfter] = [await reportRow(30, "A101"), await reportRow(31, "A101"), await reportRow(32, "A101")];
    expect(secondAfter).toMatchObject({ status: "NOT_STARTED", startedOn: null, manualUpdate: null });
    for (const [was, now] of [[first, firstAfter], [third, thirdAfter]] as const) expect({ status: now.status, lastAt: now.lastAt, manualUpdate: now.manualUpdate }).toEqual({ status: was.status, lastAt: was.lastAt, manualUpdate: was.manualUpdate });
    const after = await match("batch A101 — after taking back villa 31", { activityCode: "A101" });
    expect([fileRow(after.file, 30, "A101"), fileRow(after.file, 31, "A101"), fileRow(after.file, 32, "A101")]).toEqual(["IN_PROGRESS", "NOT_STARTED", "IN_PROGRESS"]);
    expect(after.summary.byStatus).toMatchObject({ IN_PROGRESS: 2, NOT_STARTED: VILLAS - 2 });
    await match("batch A101 — after taking back, whole project", {});
    await match("batch A101 — after taking back, block of villa 31", { blockCode: "BLK 14" });
  });
});
