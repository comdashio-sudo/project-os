// Synthetic daily progress reports for the document import's tests (owner's order 2026-12-20): a Word file written with the `docx` package and a PDF written
// with pdfkit, both in the shape of a site's daily report (a title, an «Item / Details» header, ten numbered sections, photos with captions, the approval
// names). Every company, machine, activity, figure and name here is made up; nothing comes from any real report.
import { AlignmentType, Document, ImageRun, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import PDFDocument from "pdfkit";
import { deflateSync } from "node:zlib";

/** A small valid PNG of one colour (written here: no image file in the repository). */
export function fixturePng(width: number, height: number, rgb: [number, number, number]) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (bytes: Buffer) => { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => { const length = Buffer.alloc(4); length.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type, "latin1"), data]); const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([length, body, sum]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.concat(Array.from({ length: height }, () => Buffer.from([0, ...Array.from({ length: width }, () => rgb).flat()])));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
export const FIXTURE_PNG = fixturePng(4, 3, [200, 40, 40]);
export const FIXTURE_PNG_2 = fixturePng(3, 4, [40, 160, 60]);
export const FIXTURE_LOGO = fixturePng(6, 2, [20, 20, 120]);

type Row = string[];
export type FixtureOptions = {
  arabic?: boolean; date?: string; omit?: string[]; extraRow?: boolean; badTotal?: boolean; photos?: Buffer[];
  companies?: Array<[string, number, number]>; equipment?: Array<[string, string, number]>;
};
const EN = {
  title: "Daily Progress Report No.12", item: "Item", details: "Details",
  header: (date: string): Row[] => [["Project Name", "Example Villas Project (synthetic)"], ["Report No.", "12"], ["Date", date], ["Day", "Wednesday"], ["Weather", "Foggy"], ["Temperature (°C)", "12 - 19 °C"], ["Wind Speed", "Moderate - 11 km/h"], ["Working Hours", "6:30 AM to 4:30 PM"]],
  manpower: "1. Manpower", manpowerHead: ["Company", "Direct Manpower", "Indirect Manpower", "Total"], total: "Total",
  equipment: "2. Equipment Used", equipmentHead: ["Equipment", "Capacity / Size", "Quantity"],
  work: "3. Daily Work Progress", workHead: ["Area / Villa", "Activity", "Unit", "Planned", "Actually (Today)", "Variance", "Cumulative to Date", "Remarks"],
  inspections: "4. Inspections (Work Inspection Requests / Requests for Information)", inspectionsHead: ["Type", "Submitted", "Approved", "Rejected", "Pending", "Total", "Reference Nos. / Remarks"],
  materials: "5. Materials Received Today", materialsHead: ["Material", "Quantity", "Supplier", "Approval Request No. / Status", "Remarks"],
  hse: "6. Health, Safety & Environment", hseHead: ["Item", "Count / Details"],
  constraints: "7. Constraints", constraintsHead: ["Issue", "Impact on Execution", "Responsible", "Required Action / Target Date"],
  tomorrow: "8. Next Day Planned activities", tomorrowHead: ["Area / Villa", "Activity", "Planned Quantity", "Resources (Manpower / Equipment)"],
  photos: "9. Photos", approval: "10. Approval", approvalHead: ["", "Name", "Signature"],
};
const AR: typeof EN = {
  ...EN,
  title: "التقرير اليومي رقم 12", item: "البند", details: "التفاصيل",
  header: (date: string) => [["اسم المشروع", "مشروع فلل تجريبي"], ["رقم التقرير", "12"], ["التاريخ", date], ["اليوم", "الأربعاء"], ["الطقس", "صافٍ"], ["درجة الحرارة", "22 °C"], ["الرياح", "خفيفة"], ["ساعات العمل", "9"]],
  manpower: "١. القوى العاملة", manpowerHead: ["الشركة", "العمالة المباشرة", "العمالة غير المباشرة", "الإجمالي"], total: "الإجمالي",
  equipment: "٢. المعدات المستخدمة", equipmentHead: ["المعدة", "السعة", "العدد"],
  work: "٣. الإنجاز اليومي", workHead: ["المنطقة", "النشاط", "الوحدة", "المخطط", "الفعلي", "الفرق", "التراكمي", "ملاحظات"],
  inspections: "٤. الفحوصات", inspectionsHead: ["النوع", "المقدمة", "المعتمدة", "المرفوضة", "المعلقة", "الإجمالي", "ملاحظات"],
  materials: "٥. المواد المستلمة", materialsHead: ["المادة", "الكمية", "المورد", "طلب الاعتماد", "ملاحظات"],
  hse: "٦. السلامة والصحة المهنية", hseHead: ["البند", "التفاصيل"],
  constraints: "٧. المعوقات", constraintsHead: ["المشكلة", "التأثير", "المسؤول", "الإجراء"],
  tomorrow: "٨. خطة الغد", tomorrowHead: ["المنطقة", "النشاط", "الكمية", "الموارد"],
  photos: "٩. الصور", approval: "١٠. الاعتماد", approvalHead: ["", "الاسم", "التوقيع"],
};

/** The report's content as rows, the same for the Word file and the PDF. */
export function fixtureContent(options: FixtureOptions = {}) {
  const t = options.arabic ? AR : EN;
  const companies = options.companies ?? [["Main Builder (example)", 12, 5], ["Sub Beta (example)", 6, 1]];
  const equipment = options.equipment ?? [["Mobile crane (example)", "50 t", 1], ["Wheel loader (example)", "---", 2]];
  const sum = (index: 1 | 2) => companies.reduce((s, row) => s + row[index], 0);
  const manpower: Row[] = [...companies.map(([name, d, i]) => [name, String(d), String(i), String(d + i)]), [t.total, String(sum(1)), String(sum(2)), String(sum(1) + sum(2) + (options.badTotal ? 3 : 0))]];
  const equipmentRows: Row[] = [...equipment.map(([name, size, q]) => [name, size, String(q)]), ["", t.total, String(equipment.reduce((s, row) => s + row[2], 0) + (options.badTotal ? 1 : 0))]];
  const work: Row[] = [
    ["Villa 7", "Blockwork (example)", "m2", "40", "35", "-5", "300", "Slow delivery"],
    ["Boundary wall", "Install concrete barriers (example)", "LM", "36", "36", "0", "1750", "---"],
    ["Boundary wall", "Soil sampling (example)", "-", "", "", "", "", ""],
    ...(options.extraRow ? [["Design office", "Shop drawings for villas (example)", "", "", "", "", "", "ongoing"]] : []),
  ];
  const inspections: Row[] = [["Work Inspection Requests", "2", "1", "---", "1", "2", "WIR-EX-1, WIR-EX-2"], ["Requests for Information", "---", "---", "---", "---", "---", "---"], ["Other Inspections", "---", "---", "---", "---", "---", "---"]];
  const materials: Row[] = [["Concrete barriers (example)", "36 (Lm)", "Supplier Delta (example)", "MAR-EX-7 / approved", "---"], ["Plywood sheets (example)", "44 (Lm)", "---", "---", "---"], ["Sealant (example)", "---", "---", "---", "awaiting"]];
  const hse: Row[] = [["Pre-work safety meetings (topic / attendance)", "Working at height / 25"], ["Incidents / Near misses", "---"], ["Recorded violations", "1 — missing harness (example)"], ["Corrective actions", "---"]];
  const constraints: Row[] = [["Late steel delivery (example)", "Slab works held", "Procurement", "Expedite by 2026-12-20"], ["No constraints", "---", "---", "---"]];
  const tomorrow: Row[] = [["Boundary wall", "Install concrete barriers (example)", "36", "6 workers / crane"], ["Villa 7", "Blockwork (example)", "40 m2", "---"]];
  const approval: Row[] = [["(Prepared by)", "Engineer Alpha (example)", ""], ["(Reviewed by)", "Engineer Beta (example)", ""], ["(Approved by)", "Engineer Gamma (example)", ""]];
  const captions = ["Blockwork at villa 7 (example)", "Barriers along the boundary (example)"];
  const sections: Array<{ key: string; heading: string; head?: Row; rows?: Row[] }> = [
    { key: "manpower", heading: t.manpower, head: t.manpowerHead, rows: manpower },
    { key: "equipment", heading: t.equipment, head: t.equipmentHead, rows: equipmentRows },
    { key: "work", heading: t.work, head: t.workHead, rows: work },
    { key: "inspections", heading: t.inspections, head: t.inspectionsHead, rows: inspections },
    { key: "materials", heading: t.materials, head: t.materialsHead, rows: materials },
    { key: "hse", heading: t.hse, head: t.hseHead, rows: hse },
    { key: "constraints", heading: t.constraints, head: t.constraintsHead, rows: constraints },
    { key: "tomorrow", heading: t.tomorrow, head: t.tomorrowHead, rows: tomorrow },
    { key: "photos", heading: t.photos },
    { key: "approval", heading: t.approval, head: t.approvalHead, rows: approval },
  ].filter(section => !(options.omit ?? []).includes(section.key));
  return { t, header: t.header(options.date ?? "16/Dec/2026"), sections, captions };
}

const cell = (text: string, bold = false) => new TableCell({ width: { size: 1, type: WidthType.AUTO }, children: text.split("\n").map(line => new Paragraph({ children: [new TextRun({ text: line, bold })] })) });
const table = (head: Row | null, rows: Row[]) => new Table({ rows: [...(head ? [new TableRow({ children: head.map(text => cell(text, true)) })] : []), ...rows.map(row => new TableRow({ children: row.map(text => cell(text)) }))] });

/** A daily report as a Word file. */
export async function buildReportDocx(options: FixtureOptions = {}) {
  const { t, header, sections, captions } = fixtureContent(options);
  const photos = options.photos ?? [FIXTURE_PNG, FIXTURE_PNG_2];
  const children: Array<Paragraph | Table> = [
    // a logo above the title is not a photo of the report
    new Paragraph({ children: [new ImageRun({ type: "png", data: FIXTURE_LOGO, transformation: { width: 40, height: 20 } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: t.title, bold: true })] }),
    table([t.item, t.details], header),
  ];
  for (const section of sections) {
    children.push(new Paragraph({ children: [new TextRun({ text: section.heading, bold: true })] }));
    if (section.key === "photos") {
      children.push(new Table({ rows: [new TableRow({ children: photos.map((bytes, i) => new TableCell({ children: [new Paragraph({ children: [new ImageRun({ type: "png", data: bytes, transformation: { width: 120, height: 80 } })] }), new Paragraph(captions[i] ?? "")] })) })] }));
    } else children.push(table(section.head ?? null, section.rows ?? []));
  }
  return Packer.toBuffer(new Document({ sections: [{ children }] }));
}

/** The same report as a PDF: each table drawn as text in columns (no borders), a long cell wrapped over two lines around its row's middle, as a word processor's PDF does. */
export async function buildReportPdf(options: FixtureOptions = {}) {
  const { t, header, sections } = fixtureContent(options);
  const pdf = new PDFDocument({ size: "A4", margin: 40 });
  const chunks: Buffer[] = [];
  pdf.on("data", chunk => chunks.push(chunk as Buffer));
  const done = new Promise<Buffer>(resolve => pdf.on("end", () => resolve(Buffer.concat(chunks))));
  pdf.font("Helvetica").fontSize(9);
  let y = 50;
  const line = 12;
  const ensure = (needed: number) => { if (y + needed > 780) { pdf.text("Page 1 / 2", 260, 800, { lineBreak: false }); pdf.addPage(); y = 50; } };
  const drawTable = (head: Row, rows: Row[]) => {
    const width = 515 / head.length;
    const x = (c: number) => 40 + c * width + 4;
    // each row as tall as its longest cell plus the cell padding; every cell centred in its row, as a word processor's PDF draws a table
    const drawRow = (row: Row, bold: boolean) => {
      pdf.font(bold ? "Helvetica-Bold" : "Helvetica");
      const heights = row.map(text => (text ? pdf.heightOfString(text, { width: width - 8 }) : 0));
      const rowHeight = Math.max(line, ...heights) + 10;
      ensure(rowHeight);
      row.forEach((text, c) => { if (text) pdf.text(text, x(c), y + (rowHeight - heights[c]) / 2, { width: width - 8 }); });
      y += rowHeight;
    };
    drawRow(head, true);
    for (const row of rows) drawRow(row, false);
    pdf.font("Helvetica");
    y += line * 1.5;
  };
  pdf.font("Helvetica-Bold").fontSize(14).text(t.title, 180, y, { lineBreak: false }); pdf.fontSize(9); y += 30;
  drawTable([t.item, t.details], header);
  for (const section of sections) {
    ensure(line * 5);
    pdf.font("Helvetica-Bold").fontSize(11).text(section.heading, 40, y, { lineBreak: false }); pdf.fontSize(9).font("Helvetica"); y += line * 2;
    if (section.key === "photos") { pdf.text("Blockwork at villa 7 (example)", 60, y, { lineBreak: false }); y += line * 2; continue; }
    drawTable(section.head!, section.rows!);
  }
  pdf.end();
  return done;
}
