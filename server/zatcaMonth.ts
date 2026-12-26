/**
 * The month checker on the server (coordinator 2026-12-24): the engine's month layer (server/zatcaMonthCore.ts), with pngjs as its PNG reader and the
 * month's workbook (ExcelJS), which only the server makes. The browser's free check runs the same layer with the canvas as its PNG reader.
 */
import "./pdfjsNode"; // first: pdf.js needs a DOMMatrix when it loads, and the bundled server has no canvas package to take one from
import ExcelJS from "exceljs";
import { PNG } from "pngjs";
import { AR, checkMonthReport, monthViewOf, qrVatTooHigh, refusalAr, setPngReader, supplierAsk, XML_BROKEN, type Filed, type Finding, type MonthReport, type MonthView } from "./zatcaMonthCore";

export * from "./zatcaMonthCore";
setPngReader(async bytes => { const img = PNG.sync.read(bytes); return { data: img.data, width: img.width, height: img.height }; });

const LEVEL = { fault: "فرق", question: "سؤال" } as const;
/** One workbook: the differences first, then every exact invoice with its arithmetic as live formulas, then what was not checked. */
export async function monthBook(report: MonthReport): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const rtl = { views: [{ rightToLeft: true, state: "frozen" as const, ySplit: 3 }] };
  const head = (sheet: ExcelJS.Worksheet, title: string, columns: string[]) => {
    sheet.addRow([title]); sheet.addRow([`${report.countsLine.ar}. ${report.notCoveredLine.ar}`]);
    const h = sheet.addRow(columns); h.font = { bold: true };
    sheet.getRow(1).font = { bold: true, size: 14 };
  };
  const diff = book.addWorksheet("الفروق", rtl);
  head(diff, "الفروق والأسئلة", ["النوع", "المورد", "رقم الفاتورة", "ما وجدته", "الملفات"]);
  const rank = (f: Finding) => (f.level === "fault" ? 0 : f.notice ? 2 : 1); // differences, then questions, then the notices in their own group
  const order = [...report.findings].sort((a, b) => rank(a) - rank(b));
  for (const f of order) diff.addRow([f.notice ? "للسؤال" : LEVEL[f.level], f.seller ?? "", f.invoice ?? "", f.more?.length ? `${f.ar}\nوأيضاً: ${f.more.join("؛ ")}` : f.ar, f.files.join("، ")]);
  if (!order.length) diff.addRow(["", "", "", "لا فروق ولا أسئلة في الفواتير المفحوصة بالكامل"]);
  diff.columns.forEach((c, i) => { c.width = [10, 26, 16, 70, 40][i]; });

  const inv = book.addWorksheet("الفواتير", rtl);
  head(inv, "الفواتير المفحوصة بالكامل", ["الملف", "المورد", "الرقم الضريبي للمورد", "رقم الفاتورة", "التاريخ", "النوع", "مجموع البنود", "الخصومات", "الرسوم", "قبل الضريبة", "الضريبة", "الإجمالي شامل الضريبة", "المدفوع مقدماً", "التقريب", "المستحق", "قبل الضريبة محسوباً", "الإجمالي محسوباً", "المستحق محسوباً", "النتيجة"]);
  const exact = report.files.filter((f): f is Extract<Filed, { group: "exact" }> => f.group === "exact");
  const n = (t: string | null) => (t === null ? null : Number(t));
  for (const f of exact) {
    const i = f.result.invoice; const r = inv.rowCount + 1;
    const own = f.result.verdict;
    inv.addRow([f.name, i.sellerName ?? "", i.sellerVat ?? "", i.id ?? "", i.issueDate ?? "", i.document === "credit" ? "إشعار دائن" : i.document === "debit" ? "إشعار مدين" : i.type === "simplified" ? "مبسطة" : "ضريبية",
      n(i.linesTotal), n(i.allowances), n(i.charges), n(i.taxExclusive), n(i.vat), n(i.total), n(i.prepaid), n(i.rounding), n(i.payable),
      // each formula carries its worked value too, so a preview that doesn't calculate still shows the figure (Excel recalculates on opening)
      { formula: `ROUND(G${r}-H${r}+I${r},2)`, result: Number(i.taxExclusive !== null && i.linesTotal !== null ? (Math.round((Number(i.linesTotal) - Number(i.allowances) + Number(i.charges)) * 100) / 100).toFixed(2) : 0) },
      { formula: `ROUND(J${r}+K${r},2)`, result: Math.round((Number(i.taxExclusive ?? 0) + Number(i.vat ?? 0)) * 100) / 100 },
      { formula: `ROUND(L${r}-M${r}+N${r},2)`, result: Math.round((Number(i.total ?? 0) - Number(i.prepaid) + Number(i.rounding)) * 100) / 100 },
      // the totals again as formulas the accountant can follow, with the file's own line and VAT checks
      { result: own === "ok" ? "يطابق" : own === "question" ? "سؤال" : "فرق", formula: `IF(AND(ROUND(P${r}-J${r},2)=0,ROUND(Q${r}-L${r},2)=0,ROUND(R${r}-O${r},2)=0,"${own}"="ok"),"يطابق",IF(AND(ROUND(P${r}-J${r},2)=0,ROUND(Q${r}-L${r},2)=0,ROUND(R${r}-O${r},2)=0,"${own}"="question"),"سؤال","فرق"))` }]);
  }
  // the month's totals of the invoices checked exactly, less their credit notes, as formulas over the rows above: never the whole month, and never
  // said to be ready for a return (coordinator 2026-12-24)
  if (exact.length) {
    const first = 4, last = inv.rowCount;
    const net = (col: string) => ({ formula: `SUMIF(F${first}:F${last},"<>إشعار دائن",${col}${first}:${col}${last})-SUMIF(F${first}:F${last},"إشعار دائن",${col}${first}:${col}${last})`, result: Math.round(exact.reduce((a, f) => a + (f.result.invoice.document === "credit" ? -1 : 1) * Number((col === "J" ? f.result.invoice.taxExclusive : col === "K" ? f.result.invoice.vat : f.result.invoice.total) ?? 0), 0) * 100) / 100 });
    const total = inv.addRow(["مجموع الفواتير المفحوصة بالكامل فقط (ناقص إشعاراتها الدائنة)، لا يشمل ما في ورقة «لم يُفحص»", "", "", "", "", "", null, null, null, net("J"), net("K"), net("L")]);
    total.font = { bold: true };
  }
  for (const col of [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]) inv.getColumn(col).numFmt = "#,##0.00";
  inv.columns.forEach((c, i) => { c.width = i < 2 ? 26 : 15; });

  const left = book.addWorksheet("لم يُفحص", rtl);
  head(left, "ما لم يُفحص بالكامل", ["الملف", "الحالة", "المورد", "الرقم الضريبي", "الوقت", "الإجمالي في الرمز", "الضريبة في الرمز", "ما المطلوب منك", "رسالة للمورد"]);
  for (const f of report.files) {
    if (f.group === "qr") left.addRow([f.name, "رمز QR فقط", f.qr.seller, f.qr.vatNumber, f.qr.time, Number(f.qr.total), Number(f.qr.vat), `${qrVatTooHigh(f.qr) ? `${AR.QR_VAT_TOO_HIGH}. ` : ""}قارن إجمالي الرمز بالإجمالي المطبوع على الفاتورة: لم أفحص البنود ولا الحساب`, supplierAsk(f.name)]);
    if (f.group === "none") left.addRow([f.name, f.reason === "PICTURE_NOT_READ" ? "صورة، لم نقرأ رمزها" : XML_BROKEN.has(f.reason) || (f.reason === "TOO_BIG" && /\.xml$/i.test(f.name)) ? "لم نفحص أرقامه" : "لا بيانات", "", "", "", null, null, refusalAr(f), supplierAsk(f.name)]);
  }
  left.getColumn(6).numFmt = "#,##0.00"; left.getColumn(7).numFmt = "#,##0.00";
  left.columns.forEach((c, i) => { c.width = [30, 14, 24, 18, 22, 16, 16, 60, 90][i]; });
  return Buffer.from(await book.xlsx.writeBuffer());
}


/** The whole month: files in, the report and the workbook out. */
export async function checkMonth(inputs: Array<{ name: string; bytes: Buffer }>) {
  const report = await checkMonthReport(inputs);
  return { report, workbook: await monthBook(report) };
}
export function monthView(report: MonthReport, workbook: Buffer, fileName = "zero-data-entry-month.xlsx"): MonthView {
  return { ...monthViewOf(report), workbook: { fileName, base64: workbook.toString("base64") } };
}
