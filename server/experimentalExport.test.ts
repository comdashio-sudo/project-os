import ExcelJS from "exceljs";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { EXPERIMENTAL_WORDS } from "@shared/storeCatalog";
import { markExperimentalFile, markExperimentalResult } from "./experimentalExport";

describe("a file of a tool that has not passed its accuracy check says so (owner's own account, 2026-12-24)", () => {
  it("an Excel file opens on the notice, prints it on every sheet, and keeps its figures", async () => {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet("Items"); sheet.addRow(["a", 12.5]); sheet.getCell("C1").value = { formula: "B1*2", result: 25 };
    book.addWorksheet("Checks").addRow(["ok"]);
    const marked = await markExperimentalFile("report.xlsx", Buffer.from(await book.xlsx.writeBuffer()));
    expect(marked.fileName).toBe("EXPERIMENTAL-report.xlsx");
    const read = new ExcelJS.Workbook(); await read.xlsx.load(marked.bytes as unknown as ArrayBuffer);
    expect(read.worksheets.map(one => one.name)).toEqual([EXPERIMENTAL_WORDS.sheet, "Items", "Checks"]);
    expect(read.worksheets[0].getCell("A1").value).toBe("تجريبي، لم يجتز فحص الدقة");
    expect(read.getWorksheet("Items")!.getCell("B1").value).toBe(12.5);
    expect(read.getWorksheet("Items")!.getCell("C1").value).toMatchObject({ formula: "B1*2" });
    expect(read.getWorksheet("Items")!.headerFooter.oddHeader).toContain("تجريبي");
  });

  it("a CSV starts with the notice and a PDF gets a page in front; an unknown kind is refused, never handed out unmarked", async () => {
    const csv = await markExperimentalFile("x.csv", Buffer.from("\ufeffa,b\r\n1,2", "utf8"));
    expect(csv.bytes.toString("utf8")).toBe(`\ufeff"${EXPERIMENTAL_WORDS.ar} | ${EXPERIMENTAL_WORDS.en}"\r\na,b\r\n1,2`);
    const pdf = await PDFDocument.create(); pdf.addPage(); pdf.addPage();
    const marked = await markExperimentalFile("x.pdf", Buffer.from(await pdf.save()));
    expect((await PDFDocument.load(marked.bytes)).getPageCount()).toBe(3);
    await expect(markExperimentalFile("x.docx", Buffer.from("x"))).rejects.toThrow("PROJECT_OS_EXPERIMENTAL_KIND_UNKNOWN");
  });

  it("an answer with no file passes unchanged", async () => {
    const answer = { preview: [1, 2], fileName: "seen.xlsx" };
    expect(await markExperimentalResult(answer)).toBe(answer);
    expect(await markExperimentalResult(null)).toBeNull();
  });
});
