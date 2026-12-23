// DASHIO Invest, step 6 on the server: a study the buyer already has (Excel, CSV or PDF) read in memory and turned into rows for the shared matcher
// (shared/investExtract.ts). Nothing is stored: the file lives for this request only, and the screen gets back proposals with where each was found.
// A spreadsheet's numeric cells are read as numbers (a % format noted); text cells and PDF lines are read for the numbers written in them.
import ExcelJS from "exceljs";
import { assertSafeZip } from "./domain/zipGuard";
import { TRPCError } from "@trpc/server";
import { extractInvestFields, numbersIn, type ExtractNumber, type ExtractRow } from "../shared/investExtract";
import { readPdfLines } from "./dailyReportDocument";

export const INVEST_FILE_MAX_BYTES = 3 * 1024 * 1024; // the in-request cap of every screen that sends a file inside the request
const refuse = (message: string) => new TRPCError({ code: "BAD_REQUEST", message });

const cellNumber = (value: ExcelJS.CellValue): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value && typeof value === "object" && "result" in value && typeof value.result === "number") return value.result; // a formula's last value
  return null;
};
const cellText = (value: ExcelJS.CellValue): string => {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "richText" in value) return value.richText.map(part => part.text).join("");
  if (value && typeof value === "object" && "result" in value && typeof value.result === "string") return value.result;
  return "";
};

async function xlsxRows(bytes: Buffer): Promise<ExtractRow[]> {
  const book = new ExcelJS.Workbook();
  assertSafeZip(bytes);
  await book.xlsx.load(bytes as unknown as ArrayBuffer);
  const rows: ExtractRow[] = [];
  book.eachSheet(sheet => {
    sheet.eachRow({ includeEmpty: false }, row => {
      const labels: string[] = [], numbers: ExtractNumber[] = [], later: ExtractNumber[] = [];
      row.eachCell({ includeEmpty: false }, cell => {
        const ref = `${sheet.name}!${cell.address}`;
        const n = cellNumber(cell.value);
        // a cell formatted as % holds the fraction (0.5 shows as 50%): read it as the person sees it
        if (n !== null) { const percent = /%/.test(cell.numFmt ?? ""); numbers.push({ value: percent ? Math.round(n * 1e8) / 1e6 : n, percent, million: false, ref }); return; }
        const text = cellText(cell.value).trim();
        if (!text) return;
        labels.push(text);
        later.push(...numbersIn(text, ref)); // «22 مليون» typed as text
      });
      rows.push({ label: labels.join(" "), numbers: [...numbers, ...later], source: `${sheet.name}!${row.number}` });
    });
  });
  return rows;
}

function csvRows(bytes: Buffer): ExtractRow[] {
  const text = bytes.toString("utf8").replace(/^\uFEFF/, "");
  return text.split(/\r?\n/).map((line, i) => {
    const cells = line.split(/[,;\t](?=(?:[^"]*"[^"]*")*[^"]*$)/).map(cell => cell.replace(/^"|"$/g, "").replace(/""/g, '"').trim());
    const labels = cells.filter(cell => !/^[-\d٠-٩.,٫٬%٪\s]+$/.test(cell) && cell);
    const numbers = cells.flatMap((cell, j) => numbersIn(cell, `${i + 1}:${j + 1}`));
    return { label: labels.join(" "), numbers, source: `${i + 1}` };
  }).filter(row => row.label || row.numbers.length);
}

async function pdfRows(bytes: Buffer): Promise<ExtractRow[]> {
  const lines = await readPdfLines(bytes);
  return lines.map(line => {
    const text = line.text || line.items.map(item => item.text).join(" ");
    const source = `p${line.page}`;
    return { label: text, numbers: numbersIn(text, source), source };
  });
}

export async function extractStudy(input: { fileName: string; fileBase64: string }) {
  const bytes = Buffer.from(input.fileBase64, "base64");
  if (!bytes.length) throw refuse("PROJECT_OS_INVEST_FILE_EMPTY");
  if (bytes.length > INVEST_FILE_MAX_BYTES) throw refuse("PROJECT_OS_INVEST_FILE_TOO_LARGE");
  const name = input.fileName.toLowerCase();
  const kind = name.endsWith(".xlsx") ? "xlsx" : name.endsWith(".csv") ? "csv" : name.endsWith(".pdf") ? "pdf" : null;
  if (!kind) throw refuse("PROJECT_OS_INVEST_FILE_UNSUPPORTED");
  let rows: ExtractRow[];
  try {
    rows = kind === "xlsx" ? await xlsxRows(bytes) : kind === "csv" ? csvRows(bytes) : await pdfRows(bytes);
  } catch {
    throw refuse("PROJECT_OS_INVEST_FILE_UNREADABLE");
  }
  return { kind, ...extractInvestFields(rows) };
}
