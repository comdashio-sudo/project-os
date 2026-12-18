import pg from "pg";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 180_000, hookTimeout: 180_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// The «Walls» ambiguity of the cost preview on PostgreSQL with the restricted application role: three cost lines named «Walls» under the headings «Painting
// Works», «Masonry Works» and «Electrical Works», against a WBS with «Walls» under «Painting» and under «Masonry». Synthetic names and figures only.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("cost preview: a name matching several WBS items is settled by the line's section, or stays held back", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let client: pg.Client;
  const ids: Record<string, string> = {};
  const row = (cells: Record<string, unknown>) => { const out: unknown[] = Array(16).fill(null); for (const [letter, value] of Object.entries(cells)) out[letter.charCodeAt(0) - 65] = value; return out; };

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "tiebreak" });
    const insert = async (key: string, code: string, name: string, parent: string | null) => { ids[key] = randomUUID(); await client.query("INSERT INTO wbs_items (id, tenant_id, project_id, code, name, parent_id) VALUES ($1,$2,$3,$4,$5,$6)", [ids[key], a.tenantId, a.projectId, code, name, parent ? ids[parent] : null]); };
    await insert("painting", "TB.09", "Painting", null); await insert("masonry", "TB.04", "Masonry", null);
    await insert("wallsP", "TB.09.1", "Walls", "painting"); await insert("wallsM", "TB.04.1", "Walls", "masonry");
  });
  afterAll(async () => {
    if (a) {
      await deleteTenantData({ db: (await getDb())!, tenantId: a.tenantId, actorUserId: a.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [a.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("«Painting Works» → Walls under Painting, «Masonry Works» → Walls under Masonry (both to confirm, never ready); «Electrical Works» stays needs_allocation", async () => {
    const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("Cost sheet");
    sheet.addRow(row({})); sheet.addRow(row({ D: "Synthetic works - NON PRECAST" }));
    sheet.addRow(row({ B: "SN", C: "DESCRIPTION", D: "QTY", E: "UNIT", F: "UNIT RATE", G: "AMOUNT", P: "Revenue" }));
    for (const [section, amount] of [["Painting Works", 100], ["Masonry Works", 60], ["Electrical Works", 40]] as const) {
      sheet.addRow(row({ B: section }));
      sheet.addRow(row({ C: "Walls", D: 1, E: "ls", F: amount, G: amount, P: 0 }));
    }
    sheet.addRow(row({ G: 200, P: 0 })); sheet.addRow(row({})); sheet.addRow(row({ G: 10 })); sheet.addRow(row({ G: 210 }));
    const file = { contentBase64: Buffer.from(await workbook.xlsx.writeBuffer()).toString("base64"), fileName: "tiebreak.xlsx", approvedPrecastHalalas: 1000, approvedNonPrecastHalalas: 20000, approvedTotalHalalas: 21000, vatRateBp: 1500 };
    const preview = await a.asOwner.costRevenue.preview({ tenantId: a.tenantId, projectId: a.projectId, ...file });
    const of = (section: string) => preview.lines.find(line => line.section === section)!;
    expect(of("Painting Works")).toMatchObject({ matchStatus: "unique", wbsItemId: ids.wallsP, reviewStatus: "needs_confirmation", reviewReason: "SECTION_TIE_BREAK" });
    expect(of("Masonry Works")).toMatchObject({ matchStatus: "unique", wbsItemId: ids.wallsM, reviewStatus: "needs_confirmation", reviewReason: "SECTION_TIE_BREAK" });
    expect(of("Electrical Works")).toMatchObject({ matchStatus: "ambiguous", wbsItemId: null, reviewStatus: "needs_allocation", reviewReason: "MORE_THAN_ONE_WBS_ITEM" });
    expect(of("Electrical Works").candidates.map(candidate => candidate.id).sort()).toEqual([ids.wallsP, ids.wallsM].sort());
    expect(preview.summary.review.ready).toBe(0); // nothing that was ambiguous is ready
  });
});
