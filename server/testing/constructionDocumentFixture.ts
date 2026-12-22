// D126-ZERO: made-up construction documents as Word files, for recognising their kind and reading their fields (server/constructionDocument.ts).
// Every company, number, VAT number and amount is invented. Each builder takes the label/value rows so a test can change one figure or one label.
import { AlignmentType, Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";

export type FixtureRow = [string, string];

const cell = (text: string, bold = false) => new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text, bold })] })] });

export async function buildLabelledDocx(title: string, rows: FixtureRow[], options: { rtl?: boolean } = {}) {
  const children = [
    new Paragraph({ alignment: AlignmentType.CENTER, bidirectional: options.rtl, children: [new TextRun({ text: title, bold: true, rightToLeft: options.rtl })] }),
    new Table({ visuallyRightToLeft: options.rtl, rows: rows.map(([label, value]) => new TableRow({ children: [cell(label, true), cell(value)] })) }),
  ];
  return Packer.toBuffer(new Document({ sections: [{ children }] }));
}

export const INVOICE_EN: FixtureRow[] = [["Invoice No.", "INV-2026-0417"], ["Invoice Date", "20/12/2026"], ["Seller", "Example Ready Mix Co."], ["VAT Number", "310123456700003"], ["Subtotal", "12,000.00"], ["VAT (15%)", "1,800.00"], ["Total", "13,800.00"]];
export const INVOICE_AR: FixtureRow[] = [["رقم الفاتورة", "INV-2026-0418"], ["تاريخ الفاتورة", "20/12/2026"], ["المورد", "شركة المثال للخرسانة"], ["الرقم الضريبي", "310123456700003"], ["المبلغ قبل الضريبة", "10,000.00"], ["ضريبة القيمة المضافة", "1,500.00"], ["الإجمالي شامل الضريبة", "11,500.00"]];
export const CLAIM_EN: FixtureRow[] = [["Interim Payment No.", "07"], ["Period ending", "30/11/2026"], ["Contract Value", "5,000,000"], ["Work done to date", "1,850,000"], ["Previously certified", "1,500,000"], ["This period", "350,000"], ["Retention %", "10%"], ["Retention amount", "35,000"], ["Net payable", "315,000"]];
export const CLAIM_AR: FixtureRow[] = [["رقم المستخلص", "08"], ["نهاية الفترة", "31/12/2026"], ["قيمة العقد", "5,000,000"], ["الأعمال المنفذة حتى تاريخه", "2,250,000"], ["المستخلصات السابقة", "1,850,000"], ["قيمة المستخلص الحالي", "400,000"], ["نسبة المحتجزات", "10%"], ["مبلغ المحتجزات", "40,000"], ["صافي المستحق", "360,000"]];
export const WIR_EN: FixtureRow[] = [["WIR No.", "WIR-ST-0231"], ["Date", "21/12/2026"], ["Project", "Example Villas Phase 2"], ["Contractor", "Example Contracting Co."], ["Location", "Villa 14, ground floor"], ["Activity", "Slab reinforcement before casting"], ["Inspection date", "22/12/2026"], ["Result", "Pending"]];
export const WIR_AR: FixtureRow[] = [["رقم الطلب", "WIR-AR-0232"], ["التاريخ", "21/12/2026"], ["المشروع", "مشروع فلل المثال"], ["المقاول", "شركة المثال للمقاولات"], ["الموقع", "فيلا 15، الدور الأرضي"], ["الأعمال المطلوب فحصها", "حديد تسليح السقف قبل الصب"], ["موعد الفحص", "22/12/2026"], ["النتيجة", "قيد الانتظار"]];

// A payment claim with its item table (made up): the label rows, then a table whose first row names the columns.
export async function buildClaimWithLinesDocx(title: string, rows: FixtureRow[], header: string[], lines: string[][], options: { rtl?: boolean } = {}) {
  const wide = (text: string, bold = false) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text, bold })] })] });
  const children = [
    new Paragraph({ alignment: AlignmentType.CENTER, bidirectional: options.rtl, children: [new TextRun({ text: title, bold: true, rightToLeft: options.rtl })] }),
    new Table({ visuallyRightToLeft: options.rtl, rows: rows.map(([label, value]) => new TableRow({ children: [cell(label, true), cell(value)] })) }),
    new Paragraph({ children: [] }),
    new Table({ visuallyRightToLeft: options.rtl, rows: [header, ...lines].map((line, i) => new TableRow({ children: line.map(text => wide(text, i === 0)) })) }),
  ];
  return Packer.toBuffer(new Document({ sections: [{ children }] }));
}
export const CLAIM_LINES_AR_HEADER = ["رقم البند", "الوصف", "الوحدة", "الموقع", "كمية العقد", "الكمية السابقة", "الكمية الحالية", "الكمية حتى تاريخه", "سعر الوحدة", "المبلغ"];
// 400,000 this period = 250 × 1,000 + 100 × 1,500
export const CLAIM_LINES_AR: string[][] = [
  ["A100", "خرسانة مسلحة للأسقف", "م3", "فيلا 14", "1,200", "600", "250", "850", "1,000", "250,000"],
  ["B200", "حديد تسليح", "طن", "فيلا 14", "300", "100", "100", "200", "1,500", "150,000"],
  ["", "الإجمالي", "", "", "", "", "", "", "", "400,000"],
];
export const CLAIM_LINES_EN_HEADER = ["Item No", "Description", "Unit", "Location", "Qty this period", "Rate", "Amount"];
