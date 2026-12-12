import pg from "pg";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 180_000, hookTimeout: 180_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Owner's order 12-12 on PostgreSQL with the restricted application role: the cost-and-revenue file of a project — preview (writes nothing), save, re-upload, undo, approval.
// A synthetic company, project, WBS and workbook of the owner's layout (invented names and figures; the real files never enter the repository).
//   items: «Excavation Works» (a WBS item of the project, so «matched»), «Plaster» and «Misc» (no WBS item, so exceptions). Non-precast 1,250.50, precast 2,000.00, total 3,250.50.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("cost-and-revenue file: preview, save, re-upload, undo, approval", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let other: Fixture; let client: pg.Client; let wbsId = "";
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const codeOf = async (promise: Promise<unknown>) => promise.then(() => null, (error: { message?: string }) => error.message ?? "error");
  const row = (cells: Record<string, unknown>) => { const out: unknown[] = Array(16).fill(null); for (const [letter, value] of Object.entries(cells)) out[letter.charCodeAt(0) - 65] = value; return out; };

  // the same options give the same bytes: an .xlsx carries the time it was written (zip entry times, 2-second steps), so a file rebuilt for the
  // re-upload test could hash differently from the one saved earlier and the duplicate check would (rightly) not see it — the test flaked on main
  const built = new Map<string, Awaited<ReturnType<typeof buildOnce>>>();
  async function build(options: { plaster?: number; misc?: boolean } = {}) {
    const key = JSON.stringify([options.plaster ?? 200, options.misc ?? true]);
    if (!built.has(key)) built.set(key, await buildOnce(options));
    return { ...built.get(key)! };
  }
  async function buildOnce(options: { plaster?: number; misc?: boolean } = {}) {
    const plaster = options.plaster ?? 200; const misc = options.misc ?? true;
    const nonPrecast = 1000.5 + plaster + (misc ? 50 : 0);
    const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("Cost sheet");
    const rows = [
      row({}), row({}), row({}), row({ D: "Sample works - NON PRECAST", O: "Cummulative" }),
      row({ B: "SN", C: "DESCRIPTION", D: "QTY", E: "UNIT", F: "UNIT RATE", G: "AMOUNT", P: "Revenue" }),
      row({ B: "Earth Works" }),
      row({ C: "Excavation Works", D: 100, E: "m3", F: 10.005, G: 1000.5, P: 500 }),
      row({ C: "Plaster", D: 10, E: "m2", F: plaster / 10, G: plaster, P: 0 }),
      ...(misc ? [row({ C: "Misc", D: 1, E: "nos", F: 50, G: 50, P: 0 })] : []),
      row({ G: nonPrecast, P: 500 }),
      row({}), row({ F: "This should be the value for non-precast :", G: 1300 }), row({ G: 1300 - nonPrecast }),
      row({ G: 2000 }), row({ G: Math.round((nonPrecast + 2000) * 100) / 100 }),
    ];
    for (const cells of rows) sheet.addRow(cells);
    const bytes = Buffer.from(await workbook.xlsx.writeBuffer());
    const np = Math.round(nonPrecast * 100);
    return { contentBase64: bytes.toString("base64"), fileName: "cost-synthetic.xlsx", approvedPrecastHalalas: 200000, approvedNonPrecastHalalas: np, approvedTotalHalalas: np + 200000, vatRateBp: 1500 }; // Q-97: the rate is entered, never assumed
  }
  const count = async (table: string, extra = "") => Number((await client.query(`SELECT count(*)::int AS n FROM ${table} WHERE project_id = $1 ${extra}`, [a.projectId])).rows[0].n);

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "cr" });
    other = await createRoleFixture({ label: "cr-other" });
    wbsId = randomUUID();
    await client.query("INSERT INTO wbs_items (id, tenant_id, project_id, code, name) VALUES ($1, $2, $3, 'CR-1', 'Excavation Works')", [wbsId, a.tenantId, a.projectId]);
  });
  afterAll(async () => {
    for (const fixture of [a, other]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("NEGATIVE: a site engineer may not preview or save, and another company's owner cannot reach this project", async () => {
    const input = { ...scope(), ...(await build()) };
    expect(await codeOf(a.callerFor(a.people.site).costRevenue.preview(input))).not.toBeNull();
    expect(await codeOf(other.asOwner.costRevenue.preview(input))).not.toBeNull();
    expect(await codeOf(other.asOwner.costRevenue.summary(scope()))).not.toBeNull();
    expect(await count("cost_revenue_imports")).toBe(0);
  });

  it("NEGATIVE: figures that do not match the file are refused with nothing written, and the preview says exactly which check failed", async () => {
    const file = await build();
    const wrong = { ...scope(), ...file, approvedNonPrecastHalalas: file.approvedNonPrecastHalalas + 5, approvedTotalHalalas: file.approvedTotalHalalas + 5 };
    const preview = await a.asOwner.costRevenue.preview(wrong);
    expect(preview.check.ok).toBe(false); expect(preview.canSave).toBe(false);
    expect(preview.check.problems.length).toBeGreaterThan(0);
    expect(await codeOf(a.asOwner.costRevenue.save({ ...wrong, previewHash: preview.previewHash }))).toBe("PROJECT_OS_COST_REVENUE_TOTALS_MISMATCH");
    expect(await count("cost_revenue_imports")).toBe(0); expect(await count("cost_revenue_lines")).toBe(0);
  });

  it("POSITIVE: the preview shows every row (file, sheet, row, item, matched WBS, amount, kind, status) and writes nothing; save writes the lines and an audit row; the summary keeps imported / matched / approved apart", async () => {
    const input = { ...scope(), ...(await build()) };
    const preview = await a.asOwner.costRevenue.preview(input);
    expect(preview.check.ok).toBe(true); expect(preview.canSave).toBe(true);
    expect(await count("cost_revenue_imports")).toBe(0);
    const byName = Object.fromEntries(preview.lines.map(line => [line.originalItem, line]));
    expect(byName["Excavation Works"]).toMatchObject({ sheet: "Cost sheet", row: 7, kind: "non_precast", amountHalalas: 100050, wbsItemId: wbsId, state: "matched", change: "new" });
    expect(byName["Plaster"]).toMatchObject({ state: "imported", wbsItemId: null, matchStatus: "unmatched" });
    expect(byName["Precast (single total)"]).toMatchObject({ kind: "precast", amountHalalas: 200000, state: "imported" });
    expect(preview.summary).toMatchObject({ items: 3, matched: 1, exceptions: 3, new: 4 });
    // the sheet's own stated expectation and its difference are explained, never added to the approved figures
    expect(preview.check.statedExpectationDifferenceHalalas).not.toBeNull();

    const saved = await a.asOwner.costRevenue.save({ ...input, previewHash: preview.previewHash });
    expect(saved.lines).toBe(4);
    expect(await count("cost_revenue_lines")).toBe(4);
    expect(await count("cost_revenue_imports", "AND status = 'active'")).toBe(1);
    const audit = await client.query("SELECT count(*)::int AS n FROM audit_logs WHERE tenant_id = $1 AND action = 'cost_revenue.imported'", [a.tenantId]);
    expect(audit.rows[0].n).toBe(1);
    const summary = await a.asOwner.costRevenue.summary(scope());
    if (!summary.available) throw new Error("expected an import");
    expect(summary.tiers.imported).toMatchObject({ nonPrecast: 125050, precast: 200000, total: 325050, count: 4 });
    expect(summary.tiers.matched.total).toBe(100050); expect(summary.tiers.approved.total).toBe(0);
    expect(summary.allApproved).toBe(false); expect(summary.exceptions).toBe(3);
    expect(summary.source.fileName).toBe("cost-synthetic.xlsx");
    expect(summary.vatRateBp).toBe(1500); expect(summary.vatOnFigures).toBe(Math.round(325050 * 0.15));
  });

  it("re-uploading the SAME file: the preview says so, save is refused, and nothing is duplicated", async () => {
    const input = { ...scope(), ...(await build()) };
    const preview = await a.asOwner.costRevenue.preview(input);
    expect(preview.sameFileSaved).toBe(true); expect(preview.canSave).toBe(false);
    expect(preview.summary).toMatchObject({ duplicate: 4, modified: 0, new: 0 });
    expect(await codeOf(a.asOwner.costRevenue.save({ ...input, previewHash: preview.previewHash }))).toBe("PROJECT_OS_COST_REVENUE_DUPLICATE_FILE");
    expect(await count("cost_revenue_imports")).toBe(1); expect(await count("cost_revenue_lines")).toBe(4);
  });

  it("approval: matched lines in bulk; an exception needs a note and a WBS item of THIS project (or none, with the note); only approved money counts as approved", async () => {
    const current = await a.asOwner.costRevenue.summary(scope()); if (!current.available) throw new Error("expected an import");
    const importId = current.source.importId;
    expect((await a.asOwner.costRevenue.approve({ ...scope(), importId, allMatched: true })).approved).toBe(1);
    const plaster = current.lines.find(line => line.originalItem === "Plaster")!;
    expect(await codeOf(a.asOwner.costRevenue.approve({ ...scope(), importId, decisions: [{ lineId: plaster.id, wbsItemId: null }] }))).toBe("PROJECT_OS_COST_REVENUE_EXCEPTION_NEEDS_NOTE");
    expect(await codeOf(a.asOwner.costRevenue.approve({ ...scope(), importId, decisions: [{ lineId: plaster.id, wbsItemId: randomUUID(), note: "not in project" }] }))).toBe("PROJECT_OS_COST_REVENUE_WBS_NOT_IN_PROJECT");
    expect(await codeOf(a.callerFor(a.people.site).costRevenue.approve({ ...scope(), importId, allMatched: true }))).not.toBeNull();
    const after = await a.asOwner.costRevenue.summary(scope()); if (!after.available) throw new Error("expected an import");
    expect(after.tiers.approved.total).toBe(100050); expect(after.exceptions).toBe(3);
    expect(after.lines.find(line => line.originalItem === "Excavation Works")).toMatchObject({ state: "approved", wbs: { code: "CR-1" } });
  });

  it("EDIT one row: the preview marks exactly that line «modified», the rest «duplicate»; the approval of an unchanged line survives, the changed line starts again; the old import is kept as «replaced»", async () => {
    const input = { ...scope(), ...(await build({ plaster: 210 })) };
    const preview = await a.asOwner.costRevenue.preview(input);
    expect(preview.sameFileSaved).toBe(false);
    expect(preview.lines.filter(line => line.change === "modified").map(line => line.originalItem)).toEqual(["Plaster"]);
    expect(preview.summary).toMatchObject({ modified: 1, duplicate: 3, new: 0 });
    await a.asOwner.costRevenue.save({ ...input, previewHash: preview.previewHash });
    expect(await count("cost_revenue_imports", "AND status = 'active'")).toBe(1); expect(await count("cost_revenue_imports", "AND status = 'replaced'")).toBe(1);
    const summary = await a.asOwner.costRevenue.summary(scope()); if (!summary.available) throw new Error("expected an import");
    expect(summary.lines.find(line => line.originalItem === "Excavation Works")!.state).toBe("approved");
    expect(summary.lines.find(line => line.originalItem === "Plaster")).toMatchObject({ amountHalalas: 21000, state: "imported", change: "modified" });
    expect(summary.tiers.imported.nonPrecast).toBe(126050);
  });

  it("a MISSING row is listed in the preview and nothing is silently deleted; a stale preview (the figures changed) is refused", async () => {
    const input = { ...scope(), ...(await build({ plaster: 210, misc: false })) };
    const preview = await a.asOwner.costRevenue.preview(input);
    expect(preview.summary.missing.map(line => line.rowKey)).toEqual(["misc#1"]);
    expect(preview.check.ok).toBe(true);
    expect(await codeOf(a.asOwner.costRevenue.save({ ...input, previewHash: "0".repeat(64) }))).toBe("PROJECT_OS_COST_REVENUE_PREVIEW_STALE");
    await a.asOwner.costRevenue.save({ ...input, previewHash: preview.previewHash });
    const summary = await a.asOwner.costRevenue.summary(scope()); if (!summary.available) throw new Error("expected an import");
    expect(summary.lines.some(line => line.originalItem === "Misc")).toBe(false); // the current import follows the file…
    expect(await count("cost_revenue_lines", "AND original_item = 'Misc'")).toBeGreaterThan(0); // …the earlier imports keep their lines as history
  });

  it("UNDO: only the current import can be undone; it stays as history and the one it replaced is current again; a second undo of the same one is refused", async () => {
    const current = await a.asOwner.costRevenue.summary(scope()); if (!current.available) throw new Error("expected an import");
    await a.asOwner.costRevenue.undo({ ...scope(), importId: current.source.importId });
    const restored = await a.asOwner.costRevenue.summary(scope()); if (!restored.available) throw new Error("expected an import");
    expect(restored.source.importId).not.toBe(current.source.importId);
    expect(restored.lines.some(line => line.originalItem === "Misc")).toBe(true);
    expect(await count("cost_revenue_imports", "AND status = 'undone'")).toBe(1);
    expect(await codeOf(a.asOwner.costRevenue.undo({ ...scope(), importId: current.source.importId }))).toBe("PROJECT_OS_COST_REVENUE_UNDO_NOT_CURRENT");
    expect(await codeOf(a.asOwner.costRevenue.undo({ ...scope(), importId: randomUUID() }))).toBe("PROJECT_OS_COST_REVENUE_IMPORT_NOT_FOUND");
    const audit = await client.query("SELECT count(*)::int AS n FROM audit_logs WHERE tenant_id = $1 AND action = 'cost_revenue.import_undone'", [a.tenantId]);
    expect(audit.rows[0].n).toBe(1);
  });

  it("a project with no import reports «no import» (never a zero that looks like a figure)", async () => {
    expect(await other.asOwner.costRevenue.summary({ tenantId: other.tenantId, projectId: other.projectId })).toEqual({ available: false, reason: "NO_IMPORT" });
  });
});
