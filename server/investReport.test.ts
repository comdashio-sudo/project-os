import { describe, expect, it } from "vitest";
import { buildInvestReportModel } from "./investReport";
import { renderInvestReportPdf } from "./reportExport/investReportPdf";
import { buildCashflow, defaultCashflowOptions } from "../shared/investCashflow";
import { sampleInvestInput } from "../shared/investFeasibility";

// DASHIO Invest, step 5: the study as a PDF for a bank or an investor, in Arabic and in English. The file is opened and its text read back
// (pdfjs, as the meeting minutes' test does), so what a reader extracts is what was meant. Synthetic figures only.
async function pdfText(bytes: Buffer) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: false }).promise;
  let text = "";
  for (let p = 1; p <= pdf.numPages; p++) for (const item of (await (await pdf.getPage(p)).getTextContent()).items as Array<{ str: string; hasEOL: boolean }>) text += item.str.normalize("NFKC") + (item.hasEOL ? "\n" : " ");
  return { text: text.replace(/\s+/g, " "), pages: pdf.numPages };
}
const input = sampleInvestInput(), cash = defaultCashflowOptions();
const issued = new Date("2026-12-22T09:00:00.000Z");
const fmt = (v: number) => new Intl.NumberFormat("en-US").format(Math.round(v));

describe("DASHIO Invest feasibility report (step 5)", () => {
  it("the model carries the computed figures, not typed ones", () => {
    const model = buildInvestReportModel(input, cash, "en", issued);
    const cf = buildCashflow(input, cash);
    const key = model.tables[0].rows;
    expect(key.find(r => r[0] === "Equity NPV")![1]).toBe(fmt(cf.equityNpv));
    expect(key.find(r => r[0] === "Net profit")![1]).toBe(fmt(cf.totals.netProfit));
    expect(key.find(r => r[0] === "Equity IRR")![1]).toBe(`${cf.equityIrrPercent!.toFixed(1)}%`);
    expect(model.verdict.tone).toBe("review"); // the sample loses under its own stress case
    expect(model.tables.map(t => t.rows.length)).toEqual([15, 13, 3, 4, 6, 4]);
  });

  it("English PDF: opens, reads back in order, numbers intact, page numbers on every page", async () => {
    const bytes = await renderInvestReportPdf(buildInvestReportModel(input, cash, "en", issued));
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    const { text, pages } = await pdfText(bytes);
    expect(pages).toBeGreaterThanOrEqual(2);
    expect(text).toContain("Dashio Invest");
    expect(text).toContain("First reading: needs a review before showing it");
    expect(text).toContain(fmt(buildCashflow(input, cash).equityNpv));
    expect(text).toContain("Issued 2026-12-22");
    for (let p = 1; p <= pages; p++) expect(text).toContain(`Page ${p} of ${pages}`);
  });

  it("Arabic PDF: the Arabic words come back in reading order and the figures as written", async () => {
    const bytes = await renderInvestReportPdf(buildInvestReportModel(input, cash, "ar", issued));
    const { text, pages } = await pdfText(bytes);
    expect(pages).toBeGreaterThanOrEqual(2);
    for (const phrase of ["دراسة", "جدوى", "القراءة", "المبدئية", "الربح", "الصافي", "معدل", "العائد"]) expect(text).toContain(phrase);
    expect(text).toContain(fmt(buildCashflow(input, cash).equityNpv));
    expect(text).toContain("2026-12-22");
  });
});
