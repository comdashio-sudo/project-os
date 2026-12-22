import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { extractStudy } from "./investExtract";
import { buildInvestReportModel } from "./investReport";
import { renderInvestReportPdf } from "./reportExport/investReportPdf";
import { defaultCashflowOptions } from "../shared/investCashflow";
import { sampleInvestInput } from "../shared/investFeasibility";

// DASHIO Invest, step 6: a study the buyer already has, as a real Excel, CSV and PDF file, read in memory. Synthetic figures only.
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const b64 = (bytes: Buffer | ArrayBuffer) => Buffer.from(bytes as ArrayBuffer).toString("base64");

describe("reading an existing study from a file (Invest analyst, step 6)", () => {
  it("Excel: Arabic labels, numbers in cells, a 50% kept as 0.5 with a % format, a formula's value, a total next to a per-m² row", async () => {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet("الافتراضات");
    sheet.addRow(["البند", "القيمة"]);
    sheet.addRow(["مساحة الأرض (م²)", 10000]);
    sheet.addRow(["مسطح البناء", 18000]);
    sheet.addRow(["المساحة القابلة للبيع", 15300]);
    sheet.addRow(["سعر البيع للمتر", 5200]);
    sheet.addRow(["إجمالي تكلفة البناء", 37800000]);
    sheet.addRow(["تكلفة البناء للمتر", { formula: "B6/B3", result: 2100 }]);
    sheet.addRow(["ثمن الأرض", "22 مليون ريال"]);
    const debt = sheet.addRow(["نسبة التمويل البنكي", 0.5]);
    debt.getCell(2).numFmt = "0%";
    sheet.addRow(["معدل الفائدة السنوي", 0.07]);
    const out = await extractStudy({ fileName: "دراسة.xlsx", fileBase64: b64(await book.xlsx.writeBuffer()) });
    const by = Object.fromEntries(out.proposals.map(p => [p.field, p]));
    expect(out.kind).toBe("xlsx");
    expect(by.constructionCostPerM2).toMatchObject({ value: 2100, source: "الافتراضات!B7" }); // not the 37.8m total
    expect(by.landPrice.value).toBe(22_000_000);
    expect(by.debtPercent).toMatchObject({ value: 50, check: "ok" }); // shown as 50% in Excel
    expect(by.annualRatePercent).toMatchObject({ value: 7, check: "converted" });
    expect(by.sellableArea.value).toBe(15_300);
  });

  it("CSV in English with quoted thousands", async () => {
    const csv = '\uFEFFItem,Value\nLand area,"10,000"\nGFA,"18,000"\nNet sellable area,"15,300"\nSale price per sqm,"5,200"\nLand cost,"22,000,000"\nProject duration,30\n';
    const out = await extractStudy({ fileName: "study.csv", fileBase64: b64(Buffer.from(csv, "utf8")) });
    expect(Object.fromEntries(out.proposals.map(p => [p.field, p.value]))).toEqual({ landArea: 10_000, builtArea: 18_000, sellableArea: 15_300, salePricePerM2: 5_200, landPrice: 22_000_000, durationMonths: 30 });
  });

  it.each(["ar", "en"] as const)("PDF: our own %s report read back gives the 11 figures it was made from; the target margin is not in it and is said missing", async language => {
    const pdf = await renderInvestReportPdf(buildInvestReportModel(sampleInvestInput(), defaultCashflowOptions(), language, new Date("2026-12-22T09:00:00Z")));
    const out = await extractStudy({ fileName: "report.pdf", fileBase64: b64(pdf) });
    const by = Object.fromEntries(out.proposals.map(p => [p.field, p.value]));
    expect(by).toEqual({ landArea: 10_000, builtArea: 18_000, sellableArea: 15_300, salePricePerM2: 5_200, constructionCostPerM2: 2_100, softCostPercent: 12, landPrice: 22_000_000, durationMonths: 30, debtPercent: 50, annualRatePercent: 7, financingFeePercent: 1 });
    expect(out.missing).toEqual(["targetMarginPercent"]);
  });

  it("refuses an empty, oversized, unknown or unreadable file with a reason, before reading it", async () => {
    expect(await code(extractStudy({ fileName: "a.xlsx", fileBase64: "" }))).toBe("PROJECT_OS_INVEST_FILE_EMPTY");
    expect(await code(extractStudy({ fileName: "a.xlsx", fileBase64: b64(Buffer.alloc(3 * 1024 * 1024 + 1)) }))).toBe("PROJECT_OS_INVEST_FILE_TOO_LARGE");
    expect(await code(extractStudy({ fileName: "a.docx", fileBase64: b64(Buffer.from("x")) }))).toBe("PROJECT_OS_INVEST_FILE_UNSUPPORTED");
    expect(await code(extractStudy({ fileName: "a.xlsx", fileBase64: b64(Buffer.from("not a workbook")) }))).toBe("PROJECT_OS_INVEST_FILE_UNREADABLE");
  });
});
