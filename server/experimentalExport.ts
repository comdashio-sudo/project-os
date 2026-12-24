// A tool still closed to buyers' own files (OWN_FILE_CLOSED) opens for the store owner alone, by his own code (server/storeAccessCodes.ts ownerPreviewOpen).
// Its figures can still be wrong, so every file the server hands him says so inside the file and in its name, and cannot pass for a checked result.
import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { EXPERIMENTAL_WORDS } from "@shared/storeCatalog";
import { renderInvestReportPdf } from "./reportExport/investReportPdf";

const PREFIX = "EXPERIMENTAL-";

async function markXlsx(bytes: Buffer): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(bytes as unknown as ArrayBuffer);
  for (const sheet of book.worksheets) {
    // a file with no header of its own loads with none at all
    sheet.headerFooter = { ...((sheet.headerFooter as typeof sheet.headerFooter | null) ?? {}), oddHeader: `&C${EXPERIMENTAL_WORDS.ar} | ${EXPERIMENTAL_WORDS.en}` };
  }
  const note = book.addWorksheet(EXPERIMENTAL_WORDS.sheet, { views: [{ rightToLeft: true }], properties: { tabColor: { argb: "FFB45309" } } });
  // the notice is the first sheet a person sees when the file opens
  const sheets = book.worksheets.filter(sheet => sheet !== note);
  (note as unknown as { orderNo: number }).orderNo = 0;
  sheets.forEach((sheet, index) => { (sheet as unknown as { orderNo: number }).orderNo = index + 1; });
  book.views = [{ x: 0, y: 0, width: 12000, height: 8000, firstSheet: 0, activeTab: 0, visibility: "visible" }];
  note.getColumn(1).width = 70;
  for (const text of [EXPERIMENTAL_WORDS.ar, EXPERIMENTAL_WORDS.en]) { const row = note.addRow([text]); row.font = { bold: true, size: 16, color: { argb: "FFB45309" } }; }
  return Buffer.from(await book.xlsx.writeBuffer());
}

async function markPdf(bytes: Buffer): Promise<Buffer> {
  const target = await PDFDocument.load(bytes);
  // the Arabic words need the report's own shaping, so they stand on a page of their own in front; each page carries the English line
  const cover = await PDFDocument.load(await renderInvestReportPdf({ rtl: true, title: EXPERIMENTAL_WORDS.ar, subtitle: EXPERIMENTAL_WORDS.en, verdict: { headline: EXPERIMENTAL_WORDS.ar, lines: [], tone: "review" }, tables: [], closing: [], footer: EXPERIMENTAL_WORDS.ar, pageWord: "", ofWord: "" }));
  const font = await target.embedFont(StandardFonts.HelveticaBold);
  for (const page of target.getPages()) page.drawText(EXPERIMENTAL_WORDS.en, { x: 40, y: page.getHeight() - 22, size: 11, font, color: rgb(0.7, 0.32, 0.04) });
  const [first] = await target.copyPages(cover, [0]);
  target.insertPage(0, first);
  return Buffer.from(await target.save());
}

/** The same file, marked. A kind it does not know is refused rather than handed out unmarked. */
export async function markExperimentalFile(fileName: string, bytes: Buffer): Promise<{ fileName: string; bytes: Buffer }> {
  const kind = fileName.toLowerCase().split(".").pop();
  const marked = kind === "xlsx" ? await markXlsx(bytes) : kind === "pdf" ? await markPdf(bytes)
    : kind === "csv" ? Buffer.from(`\ufeff"${EXPERIMENTAL_WORDS.ar} | ${EXPERIMENTAL_WORDS.en}"\r\n${bytes.toString("utf8").replace(/^\ufeff/, "")}`, "utf8") : null;
  if (!marked) throw new Error("PROJECT_OS_EXPERIMENTAL_KIND_UNKNOWN");
  return { fileName: `${PREFIX}${fileName}`, bytes: marked };
}

/** A procedure's answer: a file in it is marked, anything else passes unchanged (the screen carries its own notice). */
export async function markExperimentalResult<T>(data: T): Promise<T> {
  const file = data as { fileName?: unknown; fileBase64?: unknown; base64?: unknown } | null;
  if (!file || typeof file !== "object" || typeof file.fileName !== "string") return data;
  const key = typeof file.fileBase64 === "string" ? "fileBase64" : typeof file.base64 === "string" ? "base64" : null;
  if (!key) return data;
  const marked = await markExperimentalFile(file.fileName, Buffer.from(file[key] as string, "base64"));
  return { ...data, fileName: marked.fileName, [key]: marked.bytes.toString("base64") };
}
