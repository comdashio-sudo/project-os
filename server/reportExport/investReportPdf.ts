// DASHIO Invest, step 5 of the feasibility analyst: the study as a PDF a bank or an investor can read, in Arabic or English (A4 portrait, pdfkit, the same
// Noto Naskh Arabic font and right-to-left layout as the daily report: rtlText.ts). Built only from the figures the server computed; opened only after a
// payment the server verified (server/investSimulatorService.ts). DASHIO's colours: indigo headings and table heads, white text on indigo.
import PDFDocument from "pdfkit";
import { reportFont } from "./dailyReportPdf";
import { layoutLine, wrapLine } from "./rtlText";
import { DASHIO_MARK_PNG } from "./dashioMark";

export type ReportTable = { title: string; columns: string[]; rows: string[][]; note?: string; widths?: number[] };
export type InvestReportModel = {
  rtl: boolean;
  title: string;
  subtitle: string;
  verdict: { headline: string; lines: string[]; tone: "go" | "review" | "no" };
  tables: ReportTable[];
  closing: string[];
  footer: string;
  pageWord: string;
  ofWord: string;
};

const PAGE = { width: 595.28, height: 841.89, margin: 40, footer: 30 };
const INDIGO = "#4338CA", INDIGO_TINT = "#EEF0FD", LINE = "#C7C8F2", TEAL = "#137A72", AMBER = "#B45309", RED = "#B91C1C", INK = "#1E1B4B";
const OFF = Object.fromEntries(["ccmp", "isol", "fina", "fin2", "fin3", "medi", "med2", "init", "rlig", "calt", "liga", "dlig", "mset", "locl", "rclt", "stch"].map(tag => [tag, false]));
const DRAW = { lineBreak: false, features: OFF } as unknown as PDFKit.Mixins.TextOptions;

export async function renderInvestReportPdf(model: InvestReportModel): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: PAGE.margin, bufferPages: true, font: reportFont() as unknown as string, info: { Title: model.title, Author: "Dashio Invest" } });
  const chunks: Buffer[] = []; doc.on("data", chunk => chunks.push(chunk)); const ended = new Promise(resolve => doc.on("end", resolve));
  const left = PAGE.margin, width = PAGE.width - 2 * PAGE.margin, bottom = PAGE.height - PAGE.margin - PAGE.footer;
  const direction = model.rtl ? "rtl" : "ltr";
  const measure = (value: string) => doc.widthOfString(value, { features: OFF } as never);
  // a figure with its sign and unit («−3.2%», «0.93×») reads as one left-to-right run inside Arabic, as a reader expects; rtlText isolates the digits only
  const isolate = (text: string) => (model.rtl ? text.replace(/[-−+]?\d[\d,.]*\s?[%×]/g, figure => `\u2066${figure}\u2069`) : text);
  const line = (text: string, x: number, y: number, boxWidth: number, align: "start" | "end" = "start") => {
    const laid = layoutLine(isolate(text), measure, direction);
    const atStart = (align === "start") === model.rtl; // start in Arabic = right edge
    const start = atStart ? x + boxWidth - laid.width : x;
    for (const token of laid.tokens) doc.text(token.text, start + token.x, y, DRAW);
  };
  const paragraph = (text: string, size: number, color = INK, gap = 4) => {
    doc.fontSize(size).fillColor(color);
    for (const piece of wrapLine(text, width, measure, direction)) { room(size * 1.6); line(piece, left, y, width); y += size * 1.6; }
    y += gap; doc.fillColor(INK);
  };
  let y = PAGE.margin;
  const room = (height: number) => { if (y + height > bottom) { doc.addPage(); y = PAGE.margin; } };

  // title band
  doc.save().rect(left, y, width, 56).fill(INDIGO).restore();
  const mark = 40, markX = model.rtl ? left + width - 8 - mark : left + 8;
  doc.image(DASHIO_MARK_PNG, markX, y + 8, { width: mark, height: mark });
  const textX = model.rtl ? left + 14 : left + 16 + mark, textW = width - 30 - mark;
  doc.fillColor("#FFFFFF").fontSize(16); line(model.title, textX, y + 10, textW);
  doc.fontSize(9); line(model.subtitle, textX, y + 36, textW);
  doc.fillColor(INK); y += 70;

  // the first reading
  const tone = model.verdict.tone === "go" ? TEAL : model.verdict.tone === "review" ? AMBER : RED;
  const verdictLines = model.verdict.lines.flatMap(text => wrapLine(text, width - 28, measure, direction));
  const boxHeight = 30 + verdictLines.length * 15;
  room(boxHeight + 10);
  doc.save().rect(left, y, width, boxHeight).lineWidth(1.2).stroke(tone).restore();
  doc.fillColor(tone).fontSize(12); line(model.verdict.headline, left + 14, y + 8, width - 28);
  doc.fillColor(INK).fontSize(9); verdictLines.forEach((text, i) => line(text, left + 14, y + 26 + i * 15, width - 28));
  y += boxHeight + 16;

  const table = (t: ReportTable) => {
    const weights = t.widths ?? t.columns.map((_c, i) => (i === 0 ? 2 : 1));
    const total = weights.reduce((a, b) => a + b, 0);
    const cols = weights.map(w => (w / total) * width);
    const size = 8, lineHeight = size * 1.5;
    room(34 + lineHeight * 3);
    doc.fontSize(10.5).fillColor(INDIGO); line(t.title, left, y, width); y += 17; doc.fillColor(INK);
    const row = (cells: string[], header: boolean, stripe: boolean) => {
      doc.fontSize(size);
      const wrapped = cells.map((value, i) => wrapLine(value, cols[i] - 8, measure, direction));
      const height = Math.max(1, ...wrapped.map(lines => lines.length)) * lineHeight + 5;
      if (y + height > bottom) { doc.addPage(); y = PAGE.margin; if (!header) row(t.columns, true, false); }
      let offset = 0;
      cells.forEach((_v, i) => {
        const x = model.rtl ? left + width - offset - cols[i] : left + offset;
        offset += cols[i];
        if (header) doc.save().rect(x, y, cols[i], height).fill(INDIGO).restore();
        else if (stripe) doc.save().rect(x, y, cols[i], height).fill(INDIGO_TINT).restore();
        doc.rect(x, y, cols[i], height).lineWidth(0.4).stroke(LINE);
        doc.fillColor(header ? "#FFFFFF" : INK);
        wrapped[i].forEach((text, k) => line(text, x + 4, y + 3 + k * lineHeight, cols[i] - 8, i === 0 ? "start" : "end"));
      });
      doc.fillColor(INK);
      y += height;
    };
    row(t.columns, true, false);
    t.rows.forEach((values, i) => row(values, false, i % 2 === 1));
    y += 6;
    if (t.note) paragraph(t.note, 7.5, "#4B4A6B", 2);
    y += 6;
  };
  for (const t of model.tables) table(t);
  for (const text of model.closing) paragraph(text, 7.5, "#4B4A6B", 2);

  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i); doc.page.margins.bottom = 0; doc.fontSize(7.5).fillColor("#4B4A6B");
    line(`${model.footer} | ${model.pageWord} ${i + 1} ${model.ofWord} ${range.count}`, left, PAGE.height - PAGE.margin - 10, width);
  }
  doc.end(); await ended;
  return Buffer.concat(chunks);
}
