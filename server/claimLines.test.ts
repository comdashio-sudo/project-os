import ExcelJS from "exceljs";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { documentRows } from "./dailyReportDocument";
import { linesCheck, MONEY_TEMPLATE, moneyTemplateWorkbook, readClaimLines } from "./claimLines";
import { buildClaimWithLinesDocx, CLAIM_AR, CLAIM_EN, CLAIM_LINES_AR, CLAIM_LINES_AR_HEADER, CLAIM_LINES_EN_HEADER } from "./testing/constructionDocumentFixture";

const rowsOf = async (...args: Parameters<typeof buildClaimWithLinesDocx>) => (await documentRows(await buildClaimWithLinesDocx(...args))).rows;

describe("the payment claim's item lines", () => {
  it("reads an Arabic claim's lines, stops at the total, and the lines add up to the claim (Money's ARITHMETIC_VARIANCE)", async () => {
    const { lines, boqQuantities } = readClaimLines(await rowsOf("مستخلص جاري", CLAIM_AR, CLAIM_LINES_AR_HEADER, CLAIM_LINES_AR, { rtl: true }));
    expect(lines.map(l => [l.code, l.unit, l.location, l.boqQty, l.previousQty, l.qty, l.toDateQty, l.rate, l.amount, l.review])).toEqual([
      ["A100", "م3", "فيلا 14", 1200, 600, 250, 850, 1000, 250000, []],
      ["B200", "طن", "فيلا 14", 300, 100, 100, 200, 1500, 150000, []],
    ]);
    expect(boqQuantities).toBe(true);
    expect(linesCheck(lines, 400000)).toEqual({ code: "ARITHMETIC_VARIANCE", ok: true, detail: "400000 / 400000", computed: 400000, stated: 400000 });
    expect(linesCheck(lines, 350000)!.ok).toBe(false);
  });

  it("names a line whose amount is not quantity × rate, and one whose to-date is not previous + this period", async () => {
    const bad = [["A100", "خرسانة", "م3", "فيلا 14", "1,200", "600", "250", "800", "1,000", "260,000"]];
    const [line] = readClaimLines(await rowsOf("مستخلص جاري", CLAIM_AR, CLAIM_LINES_AR_HEADER, bad, { rtl: true })).lines;
    expect(line.review).toEqual(["LINE_AMOUNT", "LINE_TO_DATE"]);
  });

  it("reads an English claim without contract quantities, and a missing rate is named, not guessed", async () => {
    const lines = [["C-301", "Blockwork 200mm", "m2", "Villa 15", "420", "85", "35,700"], ["C-302", "Plaster", "m2", "Villa 15", "300", "", ""]];
    const read = readClaimLines(await rowsOf("Interim Payment Certificate", CLAIM_EN, CLAIM_LINES_EN_HEADER, lines));
    expect(read.lines.map(l => [l.code, l.qty, l.rate, l.amount, l.review])).toEqual([["C-301", 420, 85, 35700, []], ["C-302", 300, null, null, ["NO_RATE"]]]);
    expect(read.boqQuantities).toBe(false);
  });

  it("a claim with no item table has no lines", async () => {
    expect(readClaimLines([["رقم المستخلص", "08"], ["قيمة المستخلص الحالي", "400,000"]])).toEqual({ lines: [], boqQuantities: false });
  });

  it("fills TASLEEM Money's own template: its sheet names and headings word for word, the BOQ from the lines' contract quantities", async () => {
    const { lines } = readClaimLines(await rowsOf("مستخلص جاري", CLAIM_AR, CLAIM_LINES_AR_HEADER, CLAIM_LINES_AR, { rtl: true }));
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await moneyTemplateWorkbook({ claimNo: "08", period: "31/12/2026", retentionPct: 10, thisPeriod: 400000, lines }));
    expect(book.worksheets.map(ws => ws.name)).toEqual(["العقد", "البنود", "المستخلصات", "أسطر المستخلصات"]);
    const values = (name: string) => book.getWorksheet(name)!.getSheetValues().slice(1).map(row => (row as unknown[]).slice(1));
    expect(values(MONEY_TEMPLATE.boq.name)).toEqual([["رمز البند", "الوصف", "الوحدة", "سعر الوحدة (ر.س)", "الكمية"], ["A100", "خرسانة مسلحة للأسقف", "م3", 1000, 1200], ["B200", "حديد تسليح", "طن", 1500, 300]]);
    expect(values(MONEY_TEMPLATE.lines.name)).toEqual([["رقم المستخلص", "رقم السطر", "رمز البند", "الموقع", "الكمية", "سعر الوحدة (ر.س)", "أرقام الاعتمادات (بفاصلة)"], ["08", 1, "A100", "فيلا 14", 250, 1000, ""], ["08", 2, "B200", "فيلا 14", 100, 1500, ""]]);
    // the submission date and status are not in the claim: left empty for Money to ask, not invented
    expect(values(MONEY_TEMPLATE.claims.name)[1]).toEqual(["08", "31/12/2026", "", "", 400000]);
  });
});

describe("claim lines from a PDF (LibreOffice prints of the same made-up claims)", () => {
  const pdf = (name: string) => readFileSync(new URL(`./testing/fixtures/${name}`, import.meta.url));
  it("an Arabic PDF: the headings broken over three lines are joined, wrapped descriptions go to their line, the total ends the table", async () => {
    const { lines } = readClaimLines((await documentRows(pdf("claim-lines-ar-libreoffice.pdf"))).rows);
    expect(lines.map(l => [l.code, l.boqQty, l.previousQty, l.qty, l.toDateQty, l.rate, l.amount, l.review])).toEqual([["A100", 1200, 600, 250, 850, 1000, 250000, []], ["B200", 300, 100, 100, 200, 1500, 150000, []]]);
    expect(lines[0].description!.split(" ").length).toBe(3);
  });
  it("an English PDF: «Qty this» / «period» is one heading; «200mm» on its own line is the description's end, not a line", async () => {
    const { lines } = readClaimLines((await documentRows(pdf("claim-lines-en-libreoffice.pdf"))).rows);
    expect(lines.map(l => [l.code, l.description, l.qty, l.rate, l.amount])).toEqual([["C-301", "Blockwork 200mm", 420, 85, 35700], ["C-302", "Plaster", 300, 45, 13500]]);
  });
  it("the whole reading: an Arabic claim PDF is a payment claim with its lines, and the lines add up", async () => {
    const { readConstructionFile } = await import("./zeroDataEntry");
    const out = await readConstructionFile(pdf("claim-lines-ar-libreoffice.pdf"), "claim.pdf");
    expect([out.kind, out.document!.lines.length, out.document!.checks.find(c => c.code === "ARITHMETIC_VARIANCE")?.ok]).toEqual(["paymentClaim", 2, true]);
  });
});
