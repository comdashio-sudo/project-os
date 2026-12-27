import ExcelJS from "exceljs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DOCS_SAMPLE, SAMPLE_PAGES } from "./storeDocsSample";
import { DOCS_MATCH, DOCS_MATCH_COPY, docsMatchTotals } from "./storeDocsMatch";

const FILE = path.resolve(__dirname, "../client/public/store/samples/documents-to-excel.xlsx");
// The gap column is a formula the file leaves to Excel; it must be the difference of the two sums beside it.
const gap = (row: ExcelJS.Row) => { const value = row.getCell(6).value; return value && typeof value === "object" && "formula" in value && !("result" in value && value.result !== undefined) ? (/^ROUND\(D(\d+)-E\1,2\)$/.test(value.formula) ? Math.round((cell(row.getCell(4).value) - cell(row.getCell(5).value)) * 100) / 100 : NaN) : cell(value); };
const cell = (value: ExcelJS.CellValue) => (value && typeof value === "object" && "result" in value ? value.result : value) as number;

describe("the before/after ledger of documents to Excel", () => {
  it("is the file's own «مطابقة السندات» sheet, note by note, and its «يحتاج قرارك» count", async () => {
    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(FILE);
    const sheet = book.getWorksheet("مطابقة السندات")!;
    const lines: number[][] = [];
    sheet.eachRow((row, at) => { const note = cell(row.getCell(1).value); if (at > 2 && typeof note === "number") lines.push([note, cell(row.getCell(3).value), cell(row.getCell(4).value), cell(row.getCell(5).value), gap(row)]); });
    expect(lines).toEqual(DOCS_MATCH.map(item => [item.note, item.rows, item.copied, item.printed, item.printed - item.copied]));
    const asked: Record<number, number> = {};
    book.getWorksheet("يحتاج قرارك")!.eachRow((row, at) => { const note = cell(row.getCell(1).value); if (at > 2 && typeof note === "number") asked[note] = (asked[note] ?? 0) + 1; });
    expect(Object.fromEntries(DOCS_MATCH.filter(item => item.questions).map(item => [item.note, item.questions]))).toEqual(asked);
  });
  it("adds up to the page's own figures, and the pages the hero shows add up to their notes", () => {
    const totals = docsMatchTotals();
    expect(totals).toEqual({ rows: DOCS_SAMPLE.rows, copied: 106476.5, printed: 106476.5, questions: DOCS_SAMPLE.questions });
    expect(DOCS_MATCH).toHaveLength(DOCS_SAMPLE.notes);
    for (const page of SAMPLE_PAGES.filter(item => item.rows.length)) {
      const match = DOCS_MATCH.find(item => item.note === page.note)!;
      expect(match.rows).toBe(page.rows.length);
      expect(Math.round(page.rows.reduce((sum, row) => sum + row[4], 0) * 100) / 100).toBe(match.copied);
      expect(page.printed).toBe(match.printed);
    }
    expect(SAMPLE_PAGES.find(item => item.page === DOCS_MATCH_COPY.page)?.note).toBe(DOCS_MATCH_COPY.note);
  });
});
