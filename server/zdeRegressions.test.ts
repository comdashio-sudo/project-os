// The two faults the live check found on 2026-12-23, each with its exact cause, so neither comes back (owner's Master Order V7.0, section 5).
// Files: the quality thread's «broke-your-tool» set (made-up data).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readConstructionFile } from "./zeroDataEntry";
import { verdictOf } from "../shared/documentChecks";

const file = (name: string) => readFileSync(new URL(`./testing/fixtures/zde-ci/${name}`, import.meta.url));

describe("the 100,000 riyal overclaim said «يطابق» (claim-ar.docx)", () => {
  // Cause: the claim's figures sit in a summary table (البند | حتى تاريخه | السابق | هذه الفترة). The reader knew only «label: value» lines and
  // quantity × rate tables, so to date, previous and this period were never read; the check that needed them was dropped without a word instead of
  // being reported as not done; the electrical line (1,150,000 − 900,000 = 250,000, written 350,000) was never checked; and the net check
  // (950,000 − 95,000 = 855,000) passed on the wrong figure, so the headline said «يطابق».
  it("reads the summary table, finds the electrical line 100,000 over, and never says matches", async () => {
    const out = await readConstructionFile(file("claim-ar.docx"), "claim-ar.docx");
    const doc = out.document!;
    expect(out.kind).toBe("paymentClaim");
    const n = (k: string) => doc.fields.find(f => f.key === k)?.number;
    expect([n("toDate"), n("previous"), n("thisPeriod")]).toEqual([5350000, 4500000, 950000]);
    expect(doc.checks.find(c => c.code === "CLAIM_LINE_PERIOD")).toMatchObject({ ok: false, item: "أعمال كهربائية", stated: 350000, computed: 250000 });
    expect(doc.checks.find(c => c.code === "CLAIM_THIS_PERIOD")).toMatchObject({ ok: false, stated: 950000, computed: 850000 });
    expect(verdictOf(doc)).toBe("bad");
  });
  it("a check whose figure was not read is reported as not done, never left out", async () => {
    const out = await readConstructionFile(file("claim-ar.docx"), "claim-ar.docx");
    const doc = out.document!;
    // every claim check is either done or listed as not done
    for (const code of ["CLAIM_THIS_PERIOD", "CLAIM_NET"]) expect(doc.checks.some(c => c.code === code) || doc.unchecked.some(u => u.code === code)).toBe(true);
  });
});

describe("a printed VAT number was called «not in the file» (invoice-en.pdf)", () => {
  // Cause: the seller's VAT number was printed as «Seller VAT No: 30000000000003». «seller vat no» was not among the field's labels, so the field
  // came out as MISSING, which the screen says as «غير موجود في الملف»; and because it was not read, its form (14 digits, where 15 are due) was
  // never checked. Now the label is known, a VAT-like number on a tax line is found even under a label we do not know, and a wrong one is a finding.
  it("reads the 14-digit VAT number, calls it the wrong form, and never says matches", async () => {
    const out = await readConstructionFile(file("invoice-en.pdf"), "invoice-en.pdf");
    const doc = out.document!;
    const vat = doc.fields.find(f => f.key === "vatNumber")!;
    expect(vat.value?.replace(/\s/g, "")).toBe("30000000000003");
    expect(vat.review).toContain("BAD_VAT_NUMBER");
    expect(vat.review).not.toContain("MISSING");
    expect(doc.checks.find(c => c.code === "VAT_NUMBER")).toMatchObject({ ok: false });
    expect(verdictOf(doc)).toBe("bad");
    // the amounts still read: SAR 12,500.00 + SAR 1,875.00 = SAR 14,375.00
    expect(doc.fields.filter(f => ["subtotal", "vat", "total"].includes(f.key)).map(f => f.number)).toEqual([12500, 1875, 14375]);
  });
});

describe("the hidden check's two kinds of wrong figure end in a question, never a figure", () => {
  const rowsDoc = async (rows: string[][]) => (await import("./constructionDocument")).readConstructionDocument(rows, "invoice");
  it("«1.234» alone is not read as 1.234 (nor as 1,234): it is asked for", async () => {
    const doc = await rowsDoc([["Tax Invoice"], ["Invoice No: X-1"], ["Seller VAT No: 300000000000003"], ["Subtotal", "1.000"], ["VAT 15%", "150"], ["Total", "1.150"]]);
    const sub = doc.fields.find(f => f.key === "subtotal")!;
    expect([sub.value, sub.number, sub.review]).toEqual([null, null, ["UNREADABLE"]]);
    expect(verdictOf(doc)).toBe("unverified");
  });
  it("European style is read whole: «4.000,00» is 4,000, never 4", async () => {
    const doc = await rowsDoc([["Tax Invoice"], ["Invoice No: X-2"], ["Seller VAT No: 300000000000003"], ["Subtotal", "4.000,00"], ["VAT 15%", "600,00"], ["Total incl. VAT", "4.600,00"]]);
    expect(doc.fields.filter(f => ["subtotal", "vat", "total"].includes(f.key)).map(f => f.number)).toEqual([4000, 600, 4600]);
  });
  it("a word of a long Arabic label is never taken as the total, the VAT number or a date", async () => {
    const doc = await rowsDoc([["فاتورة ضريبية"], ["رقم الفاتورة: X-3"], ["التاريخ: شامل الضريبة"], ["الرقم الضريبي للمورد: المسجل لدى الهيئة"], ["المجموع قبل الضريبة", "1,000"], ["ضريبة القيمة المضافة 15%", "150"], ["الإجمالي", "شامل ضريبة القيمة المضافة"]]);
    for (const k of ["date", "vatNumber", "total"]) expect(doc.fields.find(f => f.key === k)).toMatchObject({ value: null, number: null });
    expect(verdictOf(doc)).toBe("unverified");
  });
});
