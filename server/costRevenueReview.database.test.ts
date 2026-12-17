import pg from "pg";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 180_000, hookTimeout: 180_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { getDb } from "./db";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-97 on PostgreSQL with the restricted application role: the cost preview's review before anything is saved. A synthetic workbook of the owner's layout
// (a cost sheet of 47 items + the Precast single total; invented names and figures — the real file never enters the repository):
//   items 1–40   «Synthetic item 01…40», each a WBS item of the project by the same name → ready
//   item 41      «SYNTHETIC ITEM 41» against the WBS item «Synthetic item 41» → one WBS item, but only after the spelling was folded → needs confirmation
//   items 42–44  «Synthetic foundations» (WBS F), «Synthetic footings» (F.1, child of F), «Synthetic ground beams» (F.2, child of F) → the money would count twice → all three held back
//   item 45      «Unlisted works» (no WBS item) → needs an allocation decision
//   item 46      «Zero line» (amount 0) → zero amount
//   item 47      «Synthetic item 01» again → the same item twice in the file
// Amounts carry a third decimal, so the sum of the rounded items differs from the rounded sum: that residual is shown in halalas, never hidden.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-97: cost preview review — totals in halalas, VAT entered, per-line status, parent/child, open items", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let other: Fixture; let client: pg.Client;
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const codeOf = async (promise: Promise<unknown>) => promise.then(() => null, (error: { message?: string }) => error.message ?? "error");
  const row = (cells: Record<string, unknown>) => { const out: unknown[] = Array(16).fill(null); for (const [letter, value] of Object.entries(cells)) out[letter.charCodeAt(0) - 65] = value; return out; };
  const PRECAST = 500000; // 5,000.00 SAR

  const items = (bump = 0) => {
    const list: Array<{ name: string; amount: number; revenue: number }> = [];
    for (let i = 1; i <= 40; i++) list.push({ name: `Synthetic item ${String(i).padStart(2, "0")}`, amount: i * 10 + 0.335 + (i === 7 ? bump : 0), revenue: i });
    list.push({ name: "SYNTHETIC ITEM 41", amount: 41.335, revenue: 0 });
    list.push({ name: "Synthetic foundations", amount: 300.5, revenue: 0 }, { name: "Synthetic footings", amount: 120.25, revenue: 0 }, { name: "Synthetic ground beams", amount: 80.25, revenue: 0 });
    list.push({ name: "Unlisted works", amount: 15.004, revenue: 0 }, { name: "Zero line", amount: 0, revenue: 0 }, { name: "Synthetic item 01", amount: 2.5, revenue: 0 });
    return list;
  };
  const built = new Map<number, Awaited<ReturnType<typeof buildOnce>>>();
  async function build(bump = 0) { if (!built.has(bump)) built.set(bump, await buildOnce(bump)); return { ...built.get(bump)! }; }
  async function buildOnce(bump: number) {
    const list = items(bump);
    const nonPrecast = list.reduce((total, item) => total + item.amount, 0);
    const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("Cost sheet");
    sheet.addRow(row({})); sheet.addRow(row({ D: "Synthetic works - NON PRECAST" }));
    sheet.addRow(row({ B: "SN", C: "DESCRIPTION", D: "QTY", E: "UNIT", F: "UNIT RATE", G: "AMOUNT", P: "Revenue" }));
    sheet.addRow(row({ B: "Works" }));
    for (const item of list) sheet.addRow(row({ C: item.name, D: 1, E: "ls", F: item.amount, G: item.amount, P: item.revenue }));
    sheet.addRow(row({ G: Math.round(nonPrecast * 1000) / 1000, P: list.reduce((total, item) => total + item.revenue, 0) }));
    sheet.addRow(row({})); sheet.addRow(row({ G: PRECAST / 100 })); sheet.addRow(row({ G: Math.round(nonPrecast * 100) / 100 + PRECAST / 100 }));
    const np = Math.round(nonPrecast * 100);
    return { contentBase64: Buffer.from(await workbook.xlsx.writeBuffer()).toString("base64"), fileName: "q97-synthetic.xlsx", approvedPrecastHalalas: PRECAST, approvedNonPrecastHalalas: np, approvedTotalHalalas: np + PRECAST };
  }
  const count = async (table: string) => Number((await client.query(`SELECT count(*)::int AS n FROM ${table} WHERE project_id = $1`, [a.projectId])).rows[0].n);

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q97" }); other = await createRoleFixture({ label: "q97-other" });
    const insert = (id: string, code: string, name: string, parentId: string | null) => client.query("INSERT INTO wbs_items (id, tenant_id, project_id, code, name, parent_id) VALUES ($1,$2,$3,$4,$5,$6)", [id, a.tenantId, a.projectId, code, name, parentId]);
    for (let i = 1; i <= 41; i++) await insert(randomUUID(), `Q97-${i}`, `Synthetic item ${String(i).padStart(2, "0")}`, null);
    const foundations = randomUUID();
    await insert(foundations, "Q97-F", "Synthetic foundations", null);
    await insert(randomUUID(), "Q97-F.1", "Synthetic footings", foundations);
    await insert(randomUUID(), "Q97-F.2", "Synthetic ground beams", foundations);
  });
  afterAll(async () => {
    for (const fixture of [a, other]) if (fixture) {
      await deleteTenantData({ db: (await getDb())!, tenantId: fixture.tenantId, actorUserId: fixture.owner.id, storageDelete: async () => undefined }).catch(() => undefined);
      await client.query("DELETE FROM companies WHERE id = $1", [fixture.tenantId]).catch(() => undefined);
    }
    await client?.end();
  });

  it("NEGATIVE (isolation): a site engineer and another company's owner may not preview; nothing is written", async () => {
    const input = { ...scope(), ...(await build()), vatRateBp: 1500 };
    expect(await codeOf(a.callerFor(a.people.site).costRevenue.preview(input))).not.toBeNull();
    expect(await codeOf(other.asOwner.costRevenue.preview(input))).not.toBeNull();
    expect(await count("cost_revenue_imports")).toBe(0);
  });

  it("TOTALS to the halala, VAT ENTERED: with no rate the VAT is not available and saving is refused with nothing written; with a rate it is shown apart", async () => {
    const file = await build();
    const bare = await a.asOwner.costRevenue.preview({ ...scope(), ...file });
    expect(bare.summary.items).toBe(47);
    expect(bare.check.ok).toBe(true); // the 47 items add up to the approved non-precast to the halala
    expect(bare.check).toMatchObject({ vatRateBp: null, vatHalalas: null, totalWithVatHalalas: null });
    expect(bare.canSave).toBe(false);
    // 41 items carry .335: each rounds to .34 (+0.5 halala each) while the sum rounds once — the residual is shown in halalas, not hidden
    expect(bare.check.roundingResidualHalalas).toBe(bare.check.itemsHalalas - bare.check.roundedItemsHalalas);
    expect(bare.check.roundingResidualHalalas).not.toBe(0);
    expect(await codeOf(a.asOwner.costRevenue.save({ ...scope(), ...file, previewHash: bare.previewHash }))).toBe("PROJECT_OS_COST_REVENUE_VAT_RATE_REQUIRED");
    expect(await count("cost_revenue_imports")).toBe(0);
    const withRate = await a.asOwner.costRevenue.preview({ ...scope(), ...file, vatRateBp: 1500 });
    expect(withRate.check.vatHalalas).toBe(Math.round(file.approvedTotalHalalas * 0.15));
    expect(withRate.check.totalWithVatHalalas).toBe(file.approvedTotalHalalas + withRate.check.vatHalalas!); // the approved figure itself is unchanged
    expect(withRate.canSave).toBe(true);
  });

  it("PER LINE: every line has one status and its reason; the parent and its children are held back (no WBS item applied) and name each other; the proposed WBS item stays visible", async () => {
    const preview = await a.asOwner.costRevenue.preview({ ...scope(), ...(await build()), vatRateBp: 1500 });
    const by = (name: string) => preview.lines.filter(line => line.originalItem === name);
    expect(by("Synthetic item 05")[0]).toMatchObject({ reviewStatus: "ready", reviewReason: "EXACT_NAME", state: "matched" });
    expect(by("SYNTHETIC ITEM 41")[0]).toMatchObject({ reviewStatus: "needs_confirmation", reviewReason: "NAME_FOLDED" });
    for (const name of ["Synthetic foundations", "Synthetic footings", "Synthetic ground beams"]) {
      const line = by(name)[0]!;
      expect(line, name).toMatchObject({ reviewStatus: "needs_allocation", reviewReason: "PARENT_CHILD", state: "imported", wbsItemId: null });
      expect(line.proposedWbs?.name, name).toBe(name);
    }
    expect(by("Synthetic foundations")[0]!.overlapsWith.sort()).toEqual([by("Synthetic footings")[0]!.rowKey, by("Synthetic ground beams")[0]!.rowKey].sort());
    expect(by("Synthetic footings")[0]!.overlapsWith).toEqual([by("Synthetic foundations")[0]!.rowKey]); // siblings do not overlap each other
    expect(by("Unlisted works")[0]).toMatchObject({ reviewStatus: "needs_allocation", reviewReason: "NO_WBS_ITEM", proposedWbs: null });
    expect(by("Zero line")[0]).toMatchObject({ reviewStatus: "zero_amount", amountHalalas: 0 });
    expect(by("Synthetic item 01").map(line => line.reviewReason)).toEqual(["CONTESTED", "CONTESTED"]); // two lines claim one WBS item: held for a person
    expect(preview.lines.find(line => line.kind === "precast")).toMatchObject({ reviewStatus: "pending", reviewReason: "PRECAST_MAPPING_OPEN", amountHalalas: PRECAST });
    expect(preview.summary.review).toEqual({ ready: 39, needs_confirmation: 1, needs_allocation: 6, zero_amount: 1, pending: 1 });
    expect(preview.summary.parentChild).toBe(3);
    // the cumulative revenue is shown for reference, apart from the cost figures
    expect(preview.summary.cumulativeRevenueHalalas).toBe(82000); // 1 + 2 + … + 40 = 820 SAR
    expect(preview.openItems.map(item => [item.code, item.open])).toEqual([["PRECAST_WBS_MAPPING", true], ["REVENUE_CONFIRMATION", true]]);
  });

  it("RE-UPLOAD: the same file again is 0 new and cannot be saved twice; one item's amount changed = exactly one modified line; approving the cost does not close the two open items", async () => {
    const file = { ...scope(), ...(await build()), vatRateBp: 1500 };
    const first = await a.asOwner.costRevenue.preview(file);
    const saved = await a.asOwner.costRevenue.save({ ...file, previewHash: first.previewHash });
    expect(saved.lines).toBe(48); // 47 items + the Precast total
    // the parent/child lines were saved as exceptions with no WBS item: nothing counts twice in the matched tier
    expect(Number((await client.query("SELECT count(*)::int AS n FROM cost_revenue_lines WHERE project_id = $1 AND original_item IN ('Synthetic foundations','Synthetic footings','Synthetic ground beams') AND state = 'imported' AND wbs_item_id IS NULL", [a.projectId])).rows[0].n)).toBe(3);
    const again = await a.asOwner.costRevenue.preview(file);
    expect(again.sameFileSaved).toBe(true); expect(again.summary.new).toBe(0); expect(again.canSave).toBe(false);
    expect(await codeOf(a.asOwner.costRevenue.save({ ...file, previewHash: again.previewHash }))).toBe("PROJECT_OS_COST_REVENUE_DUPLICATE_FILE");
    expect(await count("cost_revenue_imports")).toBe(1);

    const changed = await build(1); // item 07 up by 1.00 SAR; the approved figures follow the file
    const modified = await a.asOwner.costRevenue.preview({ ...scope(), ...changed, vatRateBp: 1500 });
    expect(modified.summary).toMatchObject({ new: 0, modified: 1, duplicate: 47 });
    expect(modified.lines.filter(line => line.change === "modified").map(line => line.originalItem)).toEqual(["Synthetic item 07"]);

    const summaryBefore = await a.asOwner.costRevenue.summary(scope());
    await a.asOwner.costRevenue.approve({ ...scope(), importId: summaryBefore.available ? summaryBefore.source.importId : "", allMatched: true });
    const after = await a.asOwner.costRevenue.summary(scope());
    expect(after.available && after.tiers.approved.count).toBe(40); // the 39 ready + the one needing confirmation were matched; approving cost touched nothing else
    expect(after.available && after.openItems.every(item => item.open)).toBe(true);
  });
});
