// @vitest-environment node
// Every invoice is in exactly one group by its own state, and the groups add up to the files checked. A jump in a supplier's invoice counter takes no
// invoice out of the clean count and is no question (critic 2026-12-26: six sound invoices from two suppliers read «0 لم نجد فيها خطأ»).
import { describe, expect, it } from "vitest";
import advice from "../../../scripts/zde-xml-screen/advice-files.json";
import gaps from "../../../scripts/zde-xml-screen/gap-months.json";
import means from "../../../scripts/zde-xml-screen/means-month.json";
import sample from "../../../server/fixtures/zatca/sample-month.json";
import { checkMonth, monthView } from "../../../server/zatcaMonth";
import { monthGroups } from "./zatcaMonthScreen";

type File64 = { name: string; base64: string };
const run = async (files: { name: string; bytes: Buffer }[]) => {
  const { report, workbook } = await checkMonth(files);
  const view = monthView(report, workbook, "x.xlsx");
  return { report, view, g: monthGroups(view as never) };
};
const of64 = (files: File64[]) => files.map(f => ({ name: f.name, bytes: Buffer.from(f.base64, "base64") }));
const months: Record<string, { expect: { fine: number; back: number; ask: number }; files: File64[] }> = gaps as never;

async function groupsAddUp(files: { name: string; bytes: Buffer }[]) {
  const { report, view, g } = await run(files);
  const exact = report.files.filter(f => f.group === "exact").map(f => f.name);
  // each checked invoice is in one group: its state, or fine when it has none
  const states = exact.map(n => g.state.get(n) ?? "fine");
  expect(Array.from(g.state.keys()).every(n => exact.includes(n))).toBe(true);
  expect(states.filter(s => s === "fine").length).toBe(g.fine);
  expect(g.fine + g.back + g.rounding + g.ask + g.copies).toBe(exact.length);
  expect(exact.length + view.qr.length + view.none.length).toBe(files.length);
  return { view, g };
}

describe("the groups a month's invoices fall in", () => {
  for (const [name, m] of Object.entries(months)) it(`${name}: suppliers' numbers jump, and the figures are each invoice's own state`, async () => {
    const { view, g } = await groupsAddUp(of64(m.files));
    expect({ fine: g.fine, back: g.back, ask: g.ask }).toEqual(m.expect);
    expect(view.questions.some(q => q.code === "COUNTER_GAP")).toBe(true); // the engine still sees the jumps; the page leaves them out
    expect(g.questions.some(q => q.code === "COUNTER_GAP")).toBe(false);
  });
  it("few: six sound invoices from two suppliers are six fine", async () => {
    const { g } = await groupsAddUp(of64(months.few.files));
    expect(g.fine).toBe(6); expect(g.questions).toEqual([]); expect(g.rows).toEqual([]);
  });
  it("many: a question about an invoice already sent back goes with its row, not to the questions for you", async () => {
    const { g } = await groupsAddUp(of64(months.many.files));
    const row = g.rows.find(r => r.causes.some(c => c.lead.code === "LINE_VAT"))!;
    expect(g.rowAsks.get(row.key)?.map(q => q.code)).toEqual(["LINE_WITH_VAT"]);
    expect(g.questions.map(q => q.code)).toEqual(["NOTE_ORIGINAL_NOT_HERE"]);
  });
  it("the made-up advice files and the try-out month add up too", async () => {
    const a = await groupsAddUp(of64(advice as File64[]));
    expect({ fine: a.g.fine, back: a.g.back, copies: a.g.copies }).toEqual({ fine: 1, back: 8, copies: 1 });
    const s = await groupsAddUp(of64(sample as File64[]));
    expect({ fine: s.g.fine, back: s.g.back, ask: s.g.ask }).toEqual({ fine: 30, back: 4, ask: 1 }); expect(s.g.rounding).toBe(1); // the offer page's scene: 30, 4, 1, and a halala of rounding among the other five
  });
  // the payment means code (BT-81): ZATCA's subset of UNTDID 4461 (BR-KSA-16, BR-CL-16), and the code where a payment means is given (BR-49)
  it("a month with right, wrong and missing payment means codes: no sound invoice leaves the clean count", async () => {
    const files = means as Array<File64 & { code: string | null; want: "fine" | "wrong" | "missing" }>;
    const { view, g } = await groupsAddUp(of64(files));
    for (const f of files.filter(x => x.want === "fine")) expect([f.code, g.state.get(f.name) ?? "fine"]).toEqual([f.code, "fine"]);
    expect(g.fine).toBe(8); expect(g.back).toBe(3); expect(g.ask).toBe(0);
    for (const f of files.filter(x => x.want === "wrong")) {
      const row = g.rows.find(r => r.files.includes(f.name))!;
      expect(row.amountKnown).toBe(true);
      expect(row.message).toContain(`رمز طريقة الدفع (${f.code}) ليس من رموز الهيئة`);
      expect(row.message).toContain("المبلغ لا يتغير");
      expect(row.message).not.toMatch(/إشعار دائن|إشعار مدين/);
    }
    // a payment means with no code breaks the UBL structure: the file is not checked, and the page says which field is missing
    const missing = files.find(x => x.want === "missing")!;
    expect(view.none.find(n => n.name === missing.name)?.why).toMatch(/PaymentMeansCode/);
  });
});
