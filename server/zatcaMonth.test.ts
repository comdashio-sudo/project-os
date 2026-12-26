// A month of e-invoices at once (server/zatcaMonth.ts), on a made-up folder (scripts/zatca-generate.ts monthSet): every file in its group and never a
// group up, the month's own findings, the QR-only and no-data files said as such with no verdict, and one workbook with live formulas. Made-up data.
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { monthSet, zatcaInvoice } from "../scripts/zatca-generate";
import { checkMonth } from "./zatcaMonth";

describe("a month of e-invoices at once", () => {
  it("each file in its group, the month's findings, and the workbook", async () => {
    const { files, expect: want } = await monthSet(11);
    const { report, workbook } = await checkMonth(files.map(f => ({ name: f.name, bytes: f.bytes })));
    // every file lands where it belongs, and a file with a fault inside the standard is still checked exactly
    const placed = Object.fromEntries(report.files.map(f => [f.name, f.group]));
    for (const f of files) expect([f.name, placed[f.name]]).toEqual([f.name, f.group]);
    expect(report.countsLine.ar).toBe(`${files.filter(f => f.group === "exact").length} فُحصت بكل قواعد الهيئة عدا صحة التوقيع الرقمي وترتيب العناصر، 3 لها رمز فقط، 2 لا بيانات فيها، 4 ملفات XML لم نفحص أرقامها، 1 صورة لم نقرأ رمزها`);
    // a phone photo (JPEG) of a receipt: its QR read, turned and all
    const photo = report.files.find(f => f.name === "receipt-photo.jpg");
    expect(photo?.group === "qr" && photo.qr).toEqual({ seller: "مقهى المثال", vatNumber: "360000000000003", time: "2026-12-11T09:05:00", total: "57.50", vat: "7.50" });
    // a right invoice is never called wrong; each planted fault is a finding on its own file
    const onFile = (name: string) => report.findings.filter(x => x.files.includes(name));
    for (const f of files.filter(x => x.group === "exact" && x.fault === null && !x.name.startsWith("330000000000003") && x.name !== "credit A-100.xml")) expect([f.name, onFile(f.name).filter(x => x.level === "fault" && !["DUPLICATE", "SAME_NUMBER_DIFFERENT", "CREDIT_OVER_INVOICE"].includes(x.code)).map(x => x.code)]).toEqual([f.name, []]);
    for (const f of files.filter(x => x.name.startsWith("fault-"))) expect([f.name, onFile(f.name).length > 0]).toEqual([f.name, true]);
    const codes = (code: string) => report.findings.filter(x => x.code === code);
    expect(codes("DUPLICATE").map(x => x.files.sort())).toEqual([want.duplicate.sort()]);
    expect(codes("SAME_NUMBER_DIFFERENT").map(x => x.invoice)).toEqual([want.sameNumber]);
    expect(codes("BUYER_VAT_DIFFERS")[0]).toMatchObject({ level: "question", files: [want.buyerVatFile] });
    // the third seller's counter skips 104 and 105: a question; the faults' seller skips the one invoice whose VAT number was planted wrong
    const gap = codes("COUNTER_GAP").find(x => x.seller === "مؤسسة العينة للتوريدات")!;
    expect(gap).toMatchObject({ level: "question" });
    expect(gap.detail).toContain("104–105");
    expect(codes("COUNTER_GAP").every(x => x.level === "question")).toBe(true);
    expect(codes("NOTE_ORIGINAL_NOT_HERE")[0]).toMatchObject({ level: "question", files: [want.noteMissing] });
    expect(codes("CREDIT_OVER_INVOICE")[0].files).toContain(want.creditOver);
    expect(report.findings.filter(x => x.files.includes("credit A-100.xml"))).toEqual([]);
    expect(codes("SAME_UUID")).toEqual([]);
    // the no-data files, each named with why; the file with entities refused unread, the one missing a total named with what it lacks
    const none = Object.fromEntries(report.files.filter(f => f.group === "none").map(f => [f.name, f.group === "none" ? f.reason : ""]));
    expect(none).toEqual({ "plain.pdf": "NO_DATA", "invoice.docx": "NOT_SUPPORTED", "photo.jpg": "PICTURE_NOT_READ", "entities.xml": "DTD_REFUSED", "cut-short.xml": "UNREADABLE", "no-payable.xml": "BREAKS_UBL", "huge.xml": "TOO_BIG" });
    const missing = report.files.find(f => f.name === "no-payable.xml");
    expect(missing?.group === "none" && missing.problems?.map(p => `${p.field} ${p.problem}`)).toEqual(["LegalMonetaryTotal/PayableAmount MISSING"]);
    const qr = report.files.find(f => f.name === "receipt-scan.pdf");
    expect(qr?.group === "qr" && qr.qr).toEqual({ seller: "مطعم المثال", vatNumber: "350000000000003", time: "2026-12-10T12:30:00", total: "115.00", vat: "15.00" });

    // the workbook: the differences first, then the invoices with live formulas, then what was not checked with a message for each supplier
    const book = new ExcelJS.Workbook(); await book.xlsx.load(workbook);
    expect(book.worksheets.map(w => w.name)).toEqual(["الفروق", "الفواتير", "لم يُفحص"]);
    const diff = book.getWorksheet("الفروق")!;
    expect(diff.getRow(2).getCell(1).value).toBe(`${report.countsLine.ar}. ${report.notCoveredLine.ar}`);
    const levels = diff.getColumn(1).values.slice(4).filter(Boolean);
    expect(levels.indexOf("سؤال")).toBeGreaterThan(levels.lastIndexOf("فرق"));
    const inv = book.getWorksheet("الفواتير")!;
    expect((inv.getRow(4).getCell(16).value as { formula: string }).formula).toBe("ROUND(G4-H4+I4,2)");
    expect((inv.getRow(4).getCell(19).value as { formula: string }).formula).toMatch(/^IF\(AND\(/);
    const left = book.getWorksheet("لم يُفحص")!;
    expect(left.rowCount).toBe(3 + 3 + 7);
    expect(left.getColumn(2).values).toContain("صورة، لم نقرأ رمزها");
    expect(String(inv.getRow(inv.rowCount).getCell(1).value)).toContain("المفحوصة بالكامل فقط");
    expect(String(left.getRow(4).getCell(9).value)).toContain("XML");
  }, 120_000);
});

describe("the counter question and files not checked (quality, 2026-12-25)", () => {
  it("a number whose file is in the folder but wasn't checked is not called a gap", async () => {
    const { zatcaInvoice } = await import("../scripts/zatca-generate");
    const s = { seller: "مؤسسة الاختبار", sellerVat: "310000000000003", buyerVat: "300000000000003" };
    const xml = (icv: number) => zatcaInvoice(null, icv, { ...s, icv, id: `T-${icv}` }).xml;
    const broken = xml(101).replace(/<cbc:PayableAmount[^>]*>[^<]*<\/cbc:PayableAmount>/, "");
    const { report } = await checkMonth([{ name: "a.xml", bytes: Buffer.from(xml(100)) }, { name: "b.xml", bytes: Buffer.from(broken) }, { name: "c.xml", bytes: Buffer.from(xml(102)) }]);
    expect(report.findings.filter(f => f.code === "COUNTER_GAP")).toEqual([]);
    expect(report.countsLine.ar).toContain("1 ملف XML لم نفحص أرقامه"); expect(report.countsLine.ar).toContain("0 لا بيانات فيها");
    const { report: gap } = await checkMonth([{ name: "a.xml", bytes: Buffer.from(xml(100)) }, { name: "c.xml", bytes: Buffer.from(xml(102)) }]);
    expect(gap.findings.find(f => f.code === "COUNTER_GAP")?.ar).toContain("101");
  });
});

// coordinator 2026-12-25: three things a strong general AI asked about that the tool didn't, each a question in its own group and never a fault
describe("the three notices", () => {
  const one = { seller: "مؤسسة الاختبار", sellerVat: "310000000000003", buyerVat: "300000000000003" };
  const other = { seller: "شركة أخرى للاختبار", sellerVat: "311111111111113", buyerVat: "300000000000003" };
  const xml = (s: typeof one, icv: number, edit: (x: string) => string = x => x) => ({ name: `${s.sellerVat}_T-${icv}.xml`, bytes: Buffer.from(edit(standard(zatcaInvoice(null, icv, { ...s, icv, id: `T-${icv}` }).xml))) });
  // the generator draws the invoice type at random: every invoice here is a standard tax invoice unless a test makes it simplified
  const standard = (x: string) => x.replace(/InvoiceTypeCode name="0200000"/, 'InvoiceTypeCode name="0100000"');
  const dated = (date: string) => (x: string) => x.replace(/<cbc:IssueDate>[^<]+<\/cbc:IssueDate>/, `<cbc:IssueDate>${date}</cbc:IssueDate>`);
  const notices = async (files: { name: string; bytes: Buffer }[]) => (await checkMonth(files)).report.findings.filter(f => f.notice);

  it("asks about another seller's invoice in one seller's batch, and not in a month of many sellers", async () => {
    const batch = [100, 101, 102, 103, 104].map((n, i) => xml(one, n, dated(`2026-11-1${i}`)));
    const found = await notices([...batch, xml(other, 900, dated("2026-11-15"))]);
    expect(found.map(f => f.code)).toEqual(["OTHER_SELLER"]);
    expect(found[0].level).toBe("question"); expect(found[0].files[0]).toContain("T-900");
    expect(found[0].ar).toContain("5 من 6 من مؤسسة الاختبار");
    // NEGATIVE: two sellers half and half is an ordinary month
    expect((await notices([xml(one, 1), xml(one, 2), xml(other, 3), xml(other, 4)])).filter(f => f.code === "OTHER_SELLER")).toEqual([]);
  });

  it("asks when a later counter number carries an earlier date", async () => {
    const found = await notices([xml(one, 10, dated("2026-11-20")), xml(one, 11, dated("2026-11-12")), xml(one, 12, dated("2026-11-21"))]);
    const ask = found.filter(f => f.code === "DATE_AGAINST_COUNTER");
    expect(ask).toHaveLength(1);
    expect(ask[0].ar).toContain("العدّاد 10"); expect(ask[0].ar).toContain("العدّاد 11"); expect(ask[0].ar).toMatch(/^تاريخ فاتورة يسبق فاتورة قبلها في عدّاد المورد/); expect(ask[0].more).toBeUndefined();
    // a shuffled batch: one line for the seller, with the count and the first pair; the rest under «show all». Counts, faults and the first line stay
    // the same as with one notice per pair (coordinator, 2026-12-25: wording only)
    const shuffled = [xml(one, 20, dated("2026-11-20")), xml(one, 21, dated("2026-11-12")), xml(one, 22, dated("2026-11-25")), xml(one, 23, dated("2026-11-14")), xml(one, 24, dated("2026-11-28")), xml(one, 25, dated("2026-11-02"))];
    const { report } = await checkMonth(shuffled);
    const dates = report.findings.filter(f => f.code === "DATE_AGAINST_COUNTER");
    expect(dates).toHaveLength(1);
    expect(dates[0].ar).toMatch(/^3 مرات يسبق فيها تاريخ فاتورة فاتورةً قبلها في عدّاد المورد: الفاتورة T-20 \(العدّاد 20\)/);
    expect(dates[0].more).toHaveLength(2);
    expect(dates[0].files.length).toBe(6);
    expect(report.counts).toEqual({ exact: 6, qr: 0, none: 0, pictures: 0, broken: 0 });
    expect(report.findings.filter(f => !f.notice)).toEqual((await checkMonth(shuffled)).report.findings.filter(f => !f.notice));
    // NEGATIVE: dates that follow the counter ask nothing
    expect((await notices([xml(one, 10, dated("2026-11-01")), xml(one, 11, dated("2026-11-02"))])).filter(f => f.code === "DATE_AGAINST_COUNTER")).toEqual([]);
  });

  it("asks about a simplified invoice over 1,000 riyals before VAT made out to a buyer with a VAT number, never as a fault or in the VAT difference", async () => {
    const simplified = (x: string) => x.replace(/InvoiceTypeCode name="0100000"/, 'InvoiceTypeCode name="0200000"');
    const { report } = await checkMonth([{ name: "s.xml", bytes: Buffer.from(simplified(standard(zatcaInvoice(null, 50, { ...one, icv: 50, id: "T-50" }).xml))) }]);
    const inv = (report.files[0] as { result: { invoice: { type: string; taxExclusive: string } } }).result.invoice;
    expect(inv.type).toBe("simplified");
    const ask = report.findings.filter(f => f.code === "SIMPLIFIED_LARGE_TO_COMPANY");
    expect(ask).toHaveLength(Number(inv.taxExclusive) > 1000 ? 1 : 0);
    if (ask.length) { expect(ask[0].level).toBe("question"); expect(ask[0].notice).toBe(true); expect(ask[0].ar).toContain("1,000 ريال"); expect(ask[0].ar).toMatch(/بمبلغ [\d,]+\.\d\d ريال/); }
    // NEGATIVE: the same invoice as a standard tax invoice asks nothing
    expect((await notices([xml(one, 51)])).filter(f => f.code === "SIMPLIFIED_LARGE_TO_COMPANY")).toEqual([]);
  });
});
