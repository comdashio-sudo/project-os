import pg from "pg";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 300_000, hookTimeout: 300_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { formatPercent } from "../client/src/components/ds/format";
import { getDb } from "./db";
import { analyzePmcImport, confirmPmcImport } from "./pmcImportService";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// I3 04-12 17:38 ب (4): «22.7% stayed after importing three rows». On a synthetic project with the acceptance structure (491 villas, 136 activities,
// 17 zones, 8 sections) at 22.75%, three status rows are imported. The expected effect is computed before any rounding — three cells of one villa's
// activity weight each, over 491 villas — and compared with what the figures actually moved, unrounded and as the screen rounds them. Isolated test database.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("I3 (4): the effect of importing three rows on a 491-villa project", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let client: pg.Client;
  const VILLAS = 491;
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const effect: Record<string, unknown> = {};

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "asala-effect" });
    const [t, p] = [a.tenantId, a.projectId];
    const blocks: string[] = [];
    for (let z = 1; z <= 17; z += 1) {
      const n = String(z).padStart(2, "0"); const zone = randomUUID(); const block = randomUUID(); blocks.push(block);
      await client.query("INSERT INTO pmc_zones (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, $4, $5)", [zone, t, p, `Z${n}`, `Zone ${n} (synthetic)`]);
      await client.query("INSERT INTO pmc_blocks (id, tenant_id, project_id, zone_id, code, name) VALUES ($1, $2, $3, $4, $5, $6)", [block, t, p, zone, `BLK ${n}`, `Block ${n}`]);
    }
    await client.query(`INSERT INTO pmc_units (id, tenant_id, project_id, block_id, unit_number, model_code, phase)
      SELECT gen_random_uuid(), $1, $2, ($3::uuid[])[((n - 1) % 17) + 1], n, 'C', 'P' || (((n - 1) % 4) + 1) FROM generate_series(1, ${VILLAS}) AS n`, [t, p, blocks]);
    for (let s = 0; s < 8; s += 1) {
      const group = randomUUID(); const stage = randomUUID(); const n = String(s + 1).padStart(2, "0");
      await client.query("INSERT INTO pmc_activity_groups (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, $4, $5)", [group, t, p, `G${n}`, `Section ${n}`]);
      await client.query("INSERT INTO pmc_activity_stages (id, tenant_id, project_id, group_id, code, name) VALUES ($1, $2, $3, $4, $5, $6)", [stage, t, p, group, `S${n}`, `Stage ${n}`]);
      await client.query(`INSERT INTO pmc_activity_definitions (id, tenant_id, project_id, group_id, stage_id, model_code, code, name, weight_percent)
        SELECT gen_random_uuid(), $1, $2, $3, $4, 'C', 'A' || lpad(k::text, 3, '0'), 'Activity ' || lpad(k::text, 3, '0'), CASE WHEN k <= 64 THEN 0.73 ELSE 0.74 END
        FROM generate_series(${s * 17 + 1}, ${s * 17 + 17}) AS k`, [t, p, group, stage]);
    }
    // the starting point, 22.75%: A001–A031 complete on every villa (31 × 0.73 = 22.63), and A032 on 81 villas (+ 0.73 × 81 / 491 = 0.1204)
    await client.query(`INSERT INTO pmc_unit_activity_progress (id, tenant_id, project_id, unit_id, activity_definition_id, status)
      SELECT gen_random_uuid(), $1::text, $2::text, u.id, d.id, 'COMPLETE' FROM pmc_units u JOIN pmc_activity_definitions d ON d.project_id = u.project_id AND d.model_code = u.model_code
      WHERE u.project_id = $2::text AND (d.code <= 'A031' OR (d.code = 'A032' AND u.unit_number <= 81))`, [t, p]);
  });
  afterAll(async () => {
    console.log(`IMPORT-EFFECT ${JSON.stringify(effect)}`);
    if (a) {
      await deleteTenantData({ db: (await getDb())!, tenantId: a.tenantId, actorUserId: a.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [a.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("three rows move the project by 3 × 0.74 / 491 = 0.0045 points: exact before rounding, invisible at two decimals (22.75% stays 22.75%)", async () => {
    const figures = async () => {
      const sources = await a.asOwner.pmcSite.percentages(scope());
      const summary = await a.asOwner.pmc.activitySummary(scope());
      return { monthly: sources.project.monthly * 100, summary: summary.project.progressPercent as number };
    };
    const before = await figures();
    expect(before.monthly).toBeCloseTo(22.63 + (0.73 * 81) / VILLAS, 9);
    expect(formatPercent(before.monthly)).toBe("22.75%");

    // the three rows: villas 1, 2 and 3, activity A100 (weight 0.74), «Complete»
    const book = new ExcelJS.Workbook(); const sheet = book.addWorksheet("status"); sheet.addRow(["Unit", "Activity", "Status"]);
    for (const villa of [1, 2, 3]) sheet.addRow([villa, "A100", "Complete"]);
    const base64 = Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
    const analysis = await analyzePmcImport({ userId: a.owner.id, ...scope(), kind: "status", format: "xlsx", base64 });
    expect(analysis.errors).toEqual([]);
    await confirmPmcImport({ userId: a.owner.id, ...scope(), kind: "status", format: "xlsx", base64, approvedHash: analysis.fileHash });

    const after = await figures();
    const expected = (3 * 0.74) / VILLAS; // points: three cells, each a 0.74% share of one villa, averaged over 491 villas
    Object.assign(effect, { before, after, expectedPoints: expected, actualMonthlyPoints: after.monthly - before.monthly, actualSummaryPoints: after.summary - before.summary, shownBefore: formatPercent(before.monthly), shownAfter: formatPercent(after.monthly) });
    expect(after.monthly - before.monthly).toBeCloseTo(expected, 9);
    // «ملخص البنود» is rounded on the server to two decimals (server/domain/progressSummary.ts, round): it is the unrounded figure rounded, so a move
    // of 0.0045 of a point — less than half its last digit — leaves it at 22.75 exactly. That is the «it stayed» the owner saw: not a lost import.
    expect(before.summary).toBe(Math.round(before.monthly * 100) / 100);
    expect(after.summary).toBe(Math.round(after.monthly * 100) / 100);
    expect(after.summary - before.summary).toBe(0);
    // what the screen shows at two decimals did not move — the import worked, the change is 0.0045 of a point
    expect(formatPercent(after.monthly)).toBe("22.75%");
    // NEGATIVE: re-importing the same three rows changes nothing (no double count)
    const again = await analyzePmcImport({ userId: a.owner.id, ...scope(), kind: "status", format: "xlsx", base64 });
    if (again.canConfirm) await confirmPmcImport({ userId: a.owner.id, ...scope(), kind: "status", format: "xlsx", base64, approvedHash: again.fileHash }).catch(() => undefined);
    expect((await figures()).monthly).toBeCloseTo(after.monthly, 9);
  });

  it("Q-96: the preview says what each row will do — the same file again is three unchanged rows (no duplicate written), one changed row edits only that cell", async () => {
    const file = async (status2: string) => {
      const book = new ExcelJS.Workbook(); const sheet = book.addWorksheet("Progress (synthetic)"); sheet.addRow(["Unit", "Activity", "Status"]);
      for (const villa of [1, 2, 3]) sheet.addRow([villa, "A100", villa === 2 ? status2 : "Complete"]);
      return Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
    };
    type Effects = { sheet: string | null; counts: Record<string, number>; rows: Array<{ row: number; effect: string; key: string; detail?: string }> };
    const cells = async () => (await client.query<{ unit: number; status: string }>(`SELECT u.unit_number AS unit, p.status FROM pmc_unit_activity_progress p JOIN pmc_units u ON u.id = p.unit_id
      JOIN pmc_activity_definitions d ON d.id = p.activity_definition_id WHERE p.project_id = $1 AND d.code = 'A100' ORDER BY u.unit_number`, [a.projectId])).rows;
    expect(await cells()).toEqual([{ unit: 1, status: "COMPLETE" }, { unit: 2, status: "COMPLETE" }, { unit: 3, status: "COMPLETE" }]);
    const same = await file("Complete");
    const again = await analyzePmcImport({ userId: a.owner.id, ...scope(), kind: "status", format: "xlsx", base64: same });
    const againEffects = (again.details as { effects: Effects }).effects;
    expect(againEffects.counts).toEqual({ new: 0, modified: 0, unchanged: 3, duplicate: 0, unmatched: 0, invalid: 0 });
    expect(again.canConfirm).toBe(false); // NEGATIVE: nothing to write, nothing to confirm
    const changed = await file("In Progress");
    const one = await analyzePmcImport({ userId: a.owner.id, ...scope(), kind: "status", format: "xlsx", base64: changed });
    const oneEffects = (one.details as { effects: Effects }).effects;
    expect(oneEffects.counts).toMatchObject({ new: 0, modified: 1, unchanged: 2 });
    expect(oneEffects.sheet).toBe("Progress (synthetic)");
    expect(oneEffects.rows.find(item => item.effect === "modified")).toEqual({ row: 3, effect: "modified", key: "2 · A100", detail: "COMPLETE → IN_PROGRESS" });
    await confirmPmcImport({ userId: a.owner.id, ...scope(), kind: "status", format: "xlsx", base64: changed, approvedHash: one.fileHash });
    // only villa 2 moved; still one cell per villa (no duplicate row written)
    expect(await cells()).toEqual([{ unit: 1, status: "COMPLETE" }, { unit: 2, status: "IN_PROGRESS" }, { unit: 3, status: "COMPLETE" }]);
  });
});
