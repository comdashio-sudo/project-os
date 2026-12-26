// @vitest-environment node
// Where no riyals can be put on a difference, the screen never says «المبلغ صحيح», and a file uploaded twice asks nothing of the supplier (critic
// 2026-12-26, reproduced with made-up files: scripts/zatca-advice-sample.mts).
import { describe, expect, it } from "vitest";
import files from "../../../scripts/zde-xml-screen/advice-files.json";
import { checkMonth, monthView } from "../../../server/zatcaMonth";
import { duplicatesOf, invoiceRows, sar } from "./zatcaMonthScreen";

const month = async () => {
  const { report, workbook } = await checkMonth((files as { name: string; base64: string }[]).map(f => ({ name: f.name, bytes: Buffer.from(f.base64, "base64") })));
  return monthView(report, workbook, "x.xlsx");
};

describe("advice the data supports", () => {
  it("the same invoice uploaded twice: one copy to keep, no row to send back and no message to the supplier", async () => {
    const view = await month();
    expect(duplicatesOf(view.faults as never)).toEqual([{ invoice: "D-501", seller: "مؤسسة الاختبار", files: ["D-501.xml", "D-501 (2).xml"] }]);
    const rows = invoiceRows(view.faults as never);
    expect(rows.some(r => r.invoice === "D-501" || r.files.includes("D-501.xml"))).toBe(false);
    expect(rows.every(r => !/مكررة/.test(r.message))).toBe(true);
  });
  it("one number on two invoices with other amounts: the amount is open, and the message asks which one stands", async () => {
    const row = invoiceRows((await month()).faults as never).find(r => r.invoice === "N-610")!;
    expect(row.amount).toBe(0);
    expect(row.amountKnown).toBe(false);
    expect(row.message).toMatch(/فاتورتان برقم N-610 بمبلغين مختلفين \([\d,.]+ و[\d,.]+\)/);
    expect(row.message).toContain("تأكيد الصحيحة منهما");
  });
  it("a dollar invoice whose SAR VAT is its dollar figure, with no rate in the file: the amount is open, never «right»", async () => {
    const view = await month();
    const row = invoiceRows(view.faults as never).find(r => r.invoice === "U-720")!;
    expect(row.causes.map(c => c.lead.code)).toEqual(["VAT_TOTALS_SAME"]);
    expect(row.amountKnown).toBe(false);
    expect(view.questions.some(q => q.code === "VAT_TOTAL_NO_RATE" && q.files.includes("U-720.xml"))).toBe(true);
  });
  it("the same with the rate 3.75 in the file: the riyals the SAR total is short by", async () => {
    const row = invoiceRows((await month()).faults as never).find(r => r.invoice === "U-721")!;
    const lead = row.causes.find(c => c.lead.code === "VAT_TOTAL_TAX_CURRENCY")!.lead;
    expect(Number(lead.should)).toBeCloseTo(Number(lead.says) * 3.75, 2);
    expect(row.amountKnown).toBe(true);
    expect(sar(row.amount)).toBe(sar(Math.round((Number(lead.should) - Number(lead.says)) * 100)));
  });
  it("a dollar invoice whose lines don't add up: the difference in dollars with its code, never as riyals, in the row and the supplier message", async () => {
    const view = await month();
    expect(view.faults.filter(f => f.files.includes("U-722.xml")).every(f => f.currency === "USD")).toBe(true);
    const row = invoiceRows(view.faults as never).find(r => r.invoice === "U-722")!;
    expect(row.amount).toBe(0);
    expect(row.foreign).toEqual({ amount: 100, currency: "USD" });
    expect(row.vat).toBe(0);
    expect(row.message).toMatch(/في الفاتورة [\d,.]+ USD والصحيح [\d,.]+ USD/);
    expect(row.message).not.toMatch(/ريال/);
  });
  it("the VAT total in SAR of a dollar invoice is in riyals, and is the only figure counted as riyals", async () => {
    const view = await month();
    const sarVat = view.faults.find(f => f.code === "VAT_TOTAL_TAX_CURRENCY")!;
    expect(sarVat.currency).toBeUndefined();
    expect(view.faults.filter(f => f.files.includes("U-721.xml") && f.code !== "VAT_TOTAL_TAX_CURRENCY" && f.says !== undefined).every(f => f.currency === "USD")).toBe(true);
  });
  it("no row whose rate is in question says «المبلغ صحيح», in the try-out month or these files", async () => {
    const view = (await import("../../../scripts/zde-xml-screen/view.json")).default as unknown as { faults: never };
    for (const rows of [invoiceRows(view.faults), invoiceRows((await month()).faults as never)]) expect(rows.filter(r => r.rateOpen && !r.amount && r.amountKnown)).toEqual([]);
  });
  // quality 2026-12-26: a standard invoice whose only fault is its rate said «المبلغ صحيح», though at 15% its VAT and payable both change
  it("lines, breakdown and totals that all add up at 10%: the rate needs checking, with the VAT at 15% as a comparison", async () => {
    const row = invoiceRows((await month()).faults as never).find(r => r.invoice === "R-730")!;
    expect(row.amount).toBe(0); expect(row.amountKnown).toBe(false); expect(row.rateOpen).toBe(true);
    // 15% of the breakdown's taxable 28,784.35 is 4,317.65; the invoice states 2,878.44
    expect(row.rateCheck).toEqual({ rate: "15", change: 143921 });
    expect(row.message).toContain("مكتوبة 10%، وفئتها تكون بنسبة 15%");
    expect(row.message).toContain("إشعاراً مديناً بفرق الضريبة (1,439.21 ريال)");
    expect(row.message).not.toMatch(/والصحيح/);
  });
  it("the same at 0%: never «right», since some supplies are zero-rated; the comparison at 15%", async () => {
    const row = invoiceRows((await month()).faults as never).find(r => r.invoice === "R-731")!;
    expect(row.amountKnown).toBe(false); expect(row.rateOpen).toBe(true);
    expect(row.rateCheck).toEqual({ rate: "15", change: 10884 });
    expect(row.message).toContain("فاتورة مصححة بفئة الضريبة المناسبة");
  });
  it("a breakdown whose rate is written 10% while its VAT is 15% of its taxable: the rate needs checking, with no difference", async () => {
    const view = (await import("../../../scripts/zde-xml-screen/view.json")).default as unknown as { faults: never };
    const md = invoiceRows(view.faults).find(r => r.invoice === "MD-1181")!;
    expect(md.rateOpen).toBe(true); expect(md.amountKnown).toBe(false); expect(md.rateCheck).toEqual({ rate: "15", change: 0 });
  });
  it("a prepaid amount deducted with no prepayment details: the amount is open", async () => {
    const row = invoiceRows((await month()).faults as never).find(r => r.invoice === "P-740")!;
    expect(row.causes.map(c => c.lead.code)).toEqual(["MISSING_FIELD"]);
    expect(row.amountKnown).toBe(false); expect(row.rateOpen).toBe(false);
  });
});
