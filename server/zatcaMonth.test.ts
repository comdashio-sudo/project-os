// A month of e-invoices at once (server/zatcaMonth.ts), on a made-up folder (scripts/zatca-generate.ts monthSet): every file in its group and never a
// group up, the month's own findings, the QR-only and no-data files said as such with no verdict, and one workbook with live formulas. Made-up data.
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { monthSet } from "../scripts/zatca-generate";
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
