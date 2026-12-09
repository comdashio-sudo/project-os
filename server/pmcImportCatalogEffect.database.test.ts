import pg from "pg";
import ExcelJS from "exceljs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { analyzePmcImport, confirmPmcImport } from "./pmcImportService";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-96 part 3 (owner's orders 09-12 22:13 and 22:59): the weights file's preview says what each row will do, with the sheet and row, before anything is
// saved. Acceptance: the same file again adds nothing and offers nothing to confirm; one changed row is one modified record. Synthetic project, test database.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-96 part 3: the weights file's row-by-row preview", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  type Effects = { sheet: string | null; counts: Record<string, number>; rows: Array<{ row: number; effect: string; key: string; detail?: string }> };
  let a: Fixture; let client: pg.Client;
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const file = async (lines: Array<[string, string, number]>) => {
    const book = new ExcelJS.Workbook(); const sheet = book.addWorksheet("Weights (synthetic)");
    sheet.addRow(["Model", "Group", "Stage", "Activity", "Activity name", "Weight"]);
    for (const [code, name, weight] of lines) sheet.addRow(["C", "G01", "S01", code, name, weight]);
    return Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
  };
  const analyze = (base64: string) => analyzePmcImport({ userId: a.owner.id, ...scope(), kind: "catalog", format: "xlsx", base64 });
  const effectsOf = (report: Awaited<ReturnType<typeof analyze>>) => (report.details as { effects: Effects }).effects;
  const stored = async () => (await client.query<{ code: string; name: string; weight: string }>("SELECT code, name, weight_percent::text AS weight FROM pmc_activity_definitions WHERE project_id = $1 ORDER BY code", [a.projectId])).rows;
  const original: Array<[string, string, number]> = [["A001", "Excavation", 25], ["A002", "Blockwork", 25], ["A003", "Plaster", 25], ["A004", "Paint", 25]];

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q96-weights" });
  });
  afterAll(async () => {
    if (a) {
      await deleteTenantData({ db: (await getDb())!, tenantId: a.tenantId, actorUserId: a.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [a.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("the first file: four new rows, named by sheet and row; saved", async () => {
    const base64 = await file(original);
    const first = await analyze(base64);
    const effects = effectsOf(first);
    expect(effects.sheet).toBe("Weights (synthetic)");
    expect(effects.counts).toEqual({ new: 4, modified: 0, unchanged: 0, duplicate: 0, unmatched: 0, invalid: 0 });
    expect(effects.rows[0]).toEqual({ row: 2, effect: "new", key: "C/A001", detail: "weightPercent: 25" });
    await confirmPmcImport({ userId: a.owner.id, ...scope(), kind: "catalog", format: "xlsx", base64, approvedHash: first.fileHash });
    expect((await stored()).map(row => row.code)).toEqual(["A001", "A002", "A003", "A004"]);
  });

  it("NEGATIVE: the same file again — four unchanged rows, nothing to confirm, nothing written", async () => {
    const again = await analyze(await file(original));
    expect(effectsOf(again).counts).toEqual({ new: 0, modified: 0, unchanged: 4, duplicate: 0, unmatched: 0, invalid: 0 });
    expect(again.canConfirm).toBe(false);
    expect(await stored()).toHaveLength(4);
  });

  it("one renamed activity: exactly one modified row (from → to); confirming changes that activity only", async () => {
    const before = await stored();
    const lines: Array<[string, string, number]> = original.map(([code, name, weight]) => [code, code === "A003" ? "Gypsum plaster" : name, weight]);
    const base64 = await file(lines);
    const one = await analyze(base64);
    const effects = effectsOf(one);
    expect(effects.counts).toMatchObject({ new: 0, modified: 1, unchanged: 3, invalid: 0 });
    expect(effects.rows.find(item => item.effect === "modified")).toEqual({ row: 4, effect: "modified", key: "C/A003", detail: "name: Plaster → Gypsum plaster" });
    await confirmPmcImport({ userId: a.owner.id, ...scope(), kind: "catalog", format: "xlsx", base64, approvedHash: one.fileHash });
    const after = await stored();
    expect(after.filter((row, index) => JSON.stringify(row) !== JSON.stringify(before[index]))).toEqual([{ code: "A003", name: "Gypsum plaster", weight: before[2].weight }]);
  });

  it("NEGATIVE: one weight changed alone (the model now totals 105) — all four rows say why they are refused, and nothing is written", async () => {
    const before = await stored();
    const lines: Array<[string, string, number]> = [["A001", "Excavation", 30], ["A002", "Blockwork", 25], ["A003", "Gypsum plaster", 25], ["A004", "Paint", 25]];
    const refused = await analyze(await file(lines));
    const effects = effectsOf(refused);
    expect(effects.counts).toEqual({ new: 0, modified: 0, unchanged: 0, duplicate: 0, unmatched: 0, invalid: 4 });
    expect(effects.rows[0].detail).toBe("PMC_MODEL_WEIGHTS_NOT_100: C totals 105 (over by 5)");
    expect(refused.canConfirm).toBe(false);
    expect(await stored()).toEqual(before);
  });

  it("the monthly plan file: the same file again is all unchanged with nothing to confirm; one changed month is the one modified row", async () => {
    const plan = async (a003: number) => {
      const book = new ExcelJS.Workbook(); const sheet = book.addWorksheet("Plan (synthetic)");
      sheet.addRow(["Model", "Activity", "Month", "Planned"]);
      for (const code of ["A001", "A002", "A003"]) { sheet.addRow(["C", code, "2026-09-01", code === "A003" ? a003 : 40]); sheet.addRow(["C", code, "2026-10-01", 100]); }
      return Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
    };
    const analyzePlan = (base64: string) => analyzePmcImport({ userId: a.owner.id, ...scope(), kind: "baseline", format: "xlsx", base64 });
    const points = async () => (await client.query<{ n: number }>("SELECT count(*)::int AS n FROM pmc_baselines WHERE project_id = $1", [a.projectId])).rows[0].n;
    const first = await plan(40);
    const report = await analyzePlan(first);
    expect(effectsOf(report).counts).toMatchObject({ new: 6, modified: 0, unchanged: 0, invalid: 0 });
    expect(effectsOf(report).sheet).toBe("Plan (synthetic)");
    await confirmPmcImport({ userId: a.owner.id, ...scope(), kind: "baseline", format: "xlsx", base64: first, approvedHash: report.fileHash });
    expect(await points()).toBe(6);
    const again = await analyzePlan(first);
    expect(effectsOf(again).counts).toMatchObject({ new: 0, modified: 0, unchanged: 6 });
    expect(again.canConfirm).toBe(false);
    const changed = await analyzePlan(await plan(55));
    expect(effectsOf(changed).counts).toMatchObject({ new: 0, modified: 1, unchanged: 5 });
    expect(effectsOf(changed).rows.find(item => item.effect === "modified")).toEqual({ row: 6, effect: "modified", key: "C/A003 2026-09", detail: "planned: 40% → 55%" });
    expect(await points()).toBe(6);
  });
});
