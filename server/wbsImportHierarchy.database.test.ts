import pg from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 180_000, hookTimeout: 180_000 });
vi.mock("./storage", async importOriginal => (await import("./testing/memoryStorage")).memoryStorageModule(await importOriginal<typeof import("./storage")>()));
import ExcelJS from "exceljs";
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// The general WBS import (code, name, planned value, optional parent code) builds the tree from the codes' «.» levels (server/domain/wbsHierarchy.ts), on
// PostgreSQL with the restricted application role. Synthetic codes shaped like a P6 export (a dash inside a level) and invented names only.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("WBS import: dotted codes become a tree; re-import adds no node; the cost preview sees parent and child", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let other: Fixture; let client: pg.Client;
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const csv = (lines: string[]) => Buffer.from(lines.join("\n"), "utf8").toString("base64");
  const analyze = (lines: string[]) => a.asOwner.dataImports.analyze({ ...scope(), moduleCode: "wbs", fileName: `wbs-${Math.random().toString(36).slice(2)}.csv`, sourceFormat: "csv", base64: csv(lines), duplicateMode: "upsert" });
  const importWbs = async (lines: string[], duplicateMode: "upsert" | "create_only" = "upsert") => {
    const analysis = await a.asOwner.dataImports.analyze({ ...scope(), moduleCode: "wbs", fileName: `wbs-${Math.random().toString(36).slice(2)}.csv`, sourceFormat: "csv", base64: csv(lines), duplicateMode });
    if (analysis.status !== "validated") return { analysis, completion: null };
    return { analysis, completion: await a.asOwner.dataImports.confirm({ ...scope(), importId: analysis.id }) };
  };
  const tree = async () => Object.fromEntries((await client.query("SELECT w.code, p.code AS parent FROM wbs_items w LEFT JOIN wbs_items p ON p.id = w.parent_id WHERE w.tenant_id = $1 AND w.project_id = $2 AND (w.code LIKE 'PT%' OR w.code LIKE 'X-%' OR w.code LIKE 'NEW-%') ORDER BY w.code", [a.tenantId, a.projectId])).rows.map(row => [row.code, row.parent]));

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "wbstree" }); other = await createRoleFixture({ label: "wbstree-other" });
  });
  afterAll(async () => {
    for (const fixture of [a, other]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("POSITIVE: flat rows with dotted codes land as a tree (longest known «.» prefix); a missing middle level hangs on the next known one; audited", async () => {
    const { completion } = await importWbs(["Code,Name,Planned Value", "PT,Synthetic project,0", "PT.24014-9,Synthetic zone 9,0", "PT.24014-9.003,Synthetic walls,0", "PT.24014-9.003.01,Synthetic block walls,120", "PT.24014-9.003.02,Synthetic partitions,80", "PT.24014-9.007.01,Synthetic painting (level 007 absent),40"]);
    expect(completion).toMatchObject({ status: "completed", createdRows: 6 });
    expect(await tree()).toEqual({ PT: null, "PT.24014-9": "PT", "PT.24014-9.003": "PT.24014-9", "PT.24014-9.003.01": "PT.24014-9.003", "PT.24014-9.003.02": "PT.24014-9.003", "PT.24014-9.007.01": "PT.24014-9" });
    const audit = (await client.query("SELECT metadata FROM audit_logs WHERE tenant_id = $1 AND action = 'data_import_completed' ORDER BY created_at DESC LIMIT 1", [a.tenantId])).rows[0];
    expect(JSON.parse(audit.metadata)).toMatchObject({ moduleCode: "wbs", createdRows: 6, wbsParentsDerived: 5, wbsParentsExplicit: 0 });
  });

  it("re-import of the same codes creates no node; a later child hangs on a stored parent; an explicit parent is used as written and a stored parent is kept", async () => {
    await client.query("UPDATE wbs_items SET parent_id = (SELECT id FROM wbs_items WHERE tenant_id = $1 AND project_id = $2 AND code = 'PT') WHERE tenant_id = $1 AND project_id = $2 AND code = 'PT.24014-9.007.01'", [a.tenantId, a.projectId]); // a person moved it (the fixture's own WBS items 1, 2, 1.1 are left out of `tree`)
    const { completion } = await importWbs(["Code,Name,Planned Value,Parent Code", "PT.24014-9.003.01,Synthetic block walls,125,", "PT.24014-9.007.01,Synthetic painting,40,", "PT.24014-9.003.01.A,Synthetic block walls A,10,", "X-EXTRA,Synthetic extra,5,PT.24014-9.003"]);
    expect(completion).toMatchObject({ status: "completed", createdRows: 2, updatedRows: 2 });
    const now = await tree();
    expect(Object.keys(now)).toHaveLength(8); // 6 + 2 new, no duplicate
    expect(now["PT.24014-9.003.01.A"]).toBe("PT.24014-9.003.01");
    expect(now["X-EXTRA"]).toBe("PT.24014-9.003");
    expect(now["PT.24014-9.007.01"]).toBe("PT"); // the stored parent is kept, not re-derived
  });

  it("NEGATIVE: an unknown explicit parent, a row its own parent, or a cycle refuse the import — nothing written, the tree unchanged", async () => {
    const before = await tree();
    const unknown = await analyze(["Code,Name,Planned Value,Parent Code", "NEW-1,Synthetic new,1,NOT-A-CODE"]);
    expect(unknown.status).toBe("validated");
    await expect(a.asOwner.dataImports.confirm({ ...scope(), importId: unknown.id })).rejects.toThrow("PROJECT_OS_IMPORT_WBS_PARENT_UNRESOLVED");
    const self = await analyze(["Code,Name,Planned Value,Parent Code", "NEW-2,Synthetic new,1,NEW-2"]);
    expect(self.errors).toEqual(expect.arrayContaining([expect.objectContaining({ code: "IMPORT_WBS_PARENT_SELF" })]));
    // PT under its own grandchild
    const cycle = await analyze(["Code,Name,Planned Value,Parent Code", "PT,Synthetic project,0,PT.24014-9.003"]);
    await expect(a.asOwner.dataImports.confirm({ ...scope(), importId: cycle.id })).rejects.toThrow("PROJECT_OS_IMPORT_WBS_PARENT_CYCLE");
    expect(await tree()).toEqual(before);
  });

  it("NEGATIVE (isolation): another company's codes are never a parent — the same codes there stay its own roots", async () => {
    const analysis = await other.asOwner.dataImports.analyze({ tenantId: other.tenantId, projectId: other.projectId, moduleCode: "wbs", fileName: "other.csv", sourceFormat: "csv", base64: csv(["Code,Name,Planned Value", "PT.24014-9.003.09,Synthetic other,1"]) });
    await other.asOwner.dataImports.confirm({ tenantId: other.tenantId, projectId: other.projectId, importId: analysis.id });
    const rows = (await client.query("SELECT code, parent_id FROM wbs_items WHERE tenant_id = $1 AND code LIKE 'PT%'", [other.tenantId])).rows;
    expect(rows).toEqual([{ code: "PT.24014-9.003.09", parent_id: null }]);
  });

  it("the cost preview's parent/child check now works on an imported tree: «Synthetic walls» and its child line are held back", async () => {
    const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("Cost sheet");
    const row = (cells: Record<string, unknown>) => { const out: unknown[] = Array(16).fill(null); for (const [letter, value] of Object.entries(cells)) out[letter.charCodeAt(0) - 65] = value; return out; };
    sheet.addRow(row({})); sheet.addRow(row({ D: "Synthetic works - NON PRECAST" }));
    sheet.addRow(row({ B: "SN", C: "DESCRIPTION", D: "QTY", E: "UNIT", F: "UNIT RATE", G: "AMOUNT", P: "Revenue" }));
    sheet.addRow(row({ B: "Works" }));
    for (const [name, amount] of [["Synthetic walls", 200], ["Synthetic block walls", 125], ["Synthetic extra", 5]] as const) sheet.addRow(row({ C: name, D: 1, E: "ls", F: amount, G: amount, P: 0 }));
    sheet.addRow(row({ G: 330, P: 0 })); sheet.addRow(row({})); sheet.addRow(row({ G: 10 })); sheet.addRow(row({ G: 340 }));
    const file = { contentBase64: Buffer.from(await workbook.xlsx.writeBuffer()).toString("base64"), fileName: "tree.xlsx", approvedPrecastHalalas: 1000, approvedNonPrecastHalalas: 33000, approvedTotalHalalas: 34000, vatRateBp: 1500 };
    const preview = await a.asOwner.costRevenue.preview({ ...scope(), ...file });
    const by = (name: string) => preview.lines.find(line => line.originalItem === name)!;
    expect(by("Synthetic walls")).toMatchObject({ reviewStatus: "needs_allocation", reviewReason: "PARENT_CHILD", wbsItemId: null });
    expect(by("Synthetic block walls")).toMatchObject({ reviewStatus: "needs_allocation", reviewReason: "PARENT_CHILD", wbsItemId: null });
    expect(by("Synthetic walls").overlapsWith).toEqual(expect.arrayContaining([by("Synthetic block walls").rowKey, by("Synthetic extra").rowKey]));
    expect(preview.summary.parentChild).toBe(3);
  });
});
