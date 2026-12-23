import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { documentRows } from "./dailyReportDocument";
import { checkAgainstHistory, readConstructionDocument, recogniseKind } from "./constructionDocument";
import { buildReportDocx } from "./testing/dailyReportDocumentFixture";
import { buildLabelledDocx, CLAIM_AR, CLAIM_EN, INVOICE_AR, INVOICE_EN, WIR_AR, WIR_EN, type FixtureRow } from "./testing/constructionDocumentFixture";

// D126-ZERO: which construction document a file is, its fields by name, each with a confidence, and its own arithmetic. Every name and figure is made up.
const rowsOf = async (title: string, rows: FixtureRow[], rtl = false) => (await documentRows(await buildLabelledDocx(title, rows, { rtl }))).rows;
const field = (result: ReturnType<typeof readConstructionDocument>, key: string) => result.fields.find(f => f.key === key)!;
const swap = (rows: FixtureRow[], label: string, value: string) => rows.map(([l, v]) => [l, l === label ? value : v] as FixtureRow);

describe("recognising the kind of a construction document", () => {
  it("tells a daily report, an inspection request, an invoice and a payment claim apart, in English and Arabic", async () => {
    expect(recogniseKind((await documentRows(await buildReportDocx())).rows).kind).toBe("dailyReport");
    expect(recogniseKind((await documentRows(readFileSync(new URL("./testing/fixtures/daily-report-ar-libreoffice.pdf", import.meta.url)))).rows).kind).toBe("dailyReport");
    expect(recogniseKind(await rowsOf("Work Inspection Request (WIR)", WIR_EN)).kind).toBe("inspectionRequest");
    expect(recogniseKind(await rowsOf("طلب فحص أعمال", WIR_AR, true)).kind).toBe("inspectionRequest");
    expect(recogniseKind(await rowsOf("Tax Invoice", INVOICE_EN)).kind).toBe("invoice");
    expect(recogniseKind(await rowsOf("فاتورة ضريبية", INVOICE_AR, true)).kind).toBe("invoice");
    expect(recogniseKind(await rowsOf("Interim Payment Certificate", CLAIM_EN)).kind).toBe("paymentClaim");
    expect(recogniseKind(await rowsOf("مستخلص جاري", CLAIM_AR, true)).kind).toBe("paymentClaim");
  });

  it("says unknown for a document that is none of them", async () => {
    expect(recogniseKind(await rowsOf("Minutes of meeting", [["Attendees", "Example A, Example B"], ["Next meeting", "28/12/2026"]])).kind).toBe("unknown");
  });
});

describe("reading the fields with a confidence for each", () => {
  it("an English invoice: every field high, 12,000 + 1,800 = 13,800 and VAT is 15%", async () => {
    const result = readConstructionDocument(await rowsOf("Tax Invoice", INVOICE_EN), "invoice");
    expect(result.fields.map(f => [f.key, f.value, f.confidence])).toEqual([
      ["invoiceNo", "INV-2026-0417", "high"], ["date", "20/12/2026", "high"], ["seller", "Example Ready Mix Co.", "high"], ["vatNumber", "310123456700003", "high"],
      ["subtotal", "12,000.00", "high"], ["vat", "1,800.00", "high"], ["total", "13,800.00", "high"],
    ]);
    expect(result.checks.every(check => check.ok)).toBe(true);
    expect(result.needsReview).toBe(0);
  });

  it("an Arabic invoice with a wrong total and a VAT number of the wrong form: the total and its parts marked for review, with the reason", async () => {
    const rows = swap(swap(INVOICE_AR, "الإجمالي شامل الضريبة", "11,600.00"), "الرقم الضريبي", "31012345");
    const result = readConstructionDocument(await rowsOf("فاتورة ضريبية", rows, true), "invoice");
    expect(field(result, "subtotal").number).toBe(10000);
    expect(result.checks.find(c => c.code === "INVOICE_TOTAL")).toMatchObject({ ok: false, detail: "10000 + 1500 = 11500 / 11600" });
    expect(field(result, "total")).toMatchObject({ confidence: "medium", review: ["CHECK_FAILED"] });
    expect(field(result, "vatNumber")).toMatchObject({ confidence: "medium", review: ["BAD_VAT_NUMBER"] });
    expect(field(result, "invoiceNo").confidence).toBe("high");
  });

  it("a payment claim: 1,850,000 − 1,500,000 = 350,000, retention 10% = 35,000, net 315,000; a missing field is low", async () => {
    const result = readConstructionDocument(await rowsOf("Interim Payment Certificate", CLAIM_EN), "paymentClaim");
    expect(result.checks.map(c => [c.code, c.ok])).toEqual([["CLAIM_THIS_PERIOD", true], ["CLAIM_RETENTION", true], ["CLAIM_NET", true]]);
    expect(field(result, "retentionPct").number).toBe(10);
    const short = readConstructionDocument(await rowsOf("Interim Payment Certificate", CLAIM_EN.filter(([label]) => label !== "Net payable")), "paymentClaim");
    expect(field(short, "net")).toMatchObject({ value: null, confidence: "low", review: ["MISSING"], required: true });
  });

  it("an Arabic payment claim whose current amount does not follow from the cumulative and the previous", async () => {
    const result = readConstructionDocument(await rowsOf("مستخلص جاري", swap(CLAIM_AR, "قيمة المستخلص الحالي", "450,000"), true), "paymentClaim");
    expect(result.checks.find(c => c.code === "CLAIM_THIS_PERIOD")).toMatchObject({ ok: false, detail: "2250000 − 1850000 = 400000 / 450000" });
    expect(field(result, "thisPeriod").review).toContain("CHECK_FAILED");
  });

  it("an inspection request in Arabic and English: number, date, location, activity; a date that is not a date is asked for, never shown as one", async () => {
    const ar = readConstructionDocument(await rowsOf("طلب فحص أعمال", WIR_AR, true), "inspectionRequest");
    expect(Object.fromEntries(ar.fields.map(f => [f.key, f.value]))).toMatchObject({ requestNo: "WIR-AR-0232", date: "21/12/2026", location: "فيلا 15، الدور الأرضي", activity: "حديد تسليح السقف قبل الصب", result: "قيد الانتظار" });
    expect(ar.needsReview).toBe(0);
    const en = readConstructionDocument(await rowsOf("Work Inspection Request", swap(WIR_EN, "Inspection date", "next week")), "inspectionRequest");
    expect(field(en, "inspectionDate")).toMatchObject({ confidence: "low", review: ["UNREADABLE"], value: null, labelFound: true });
  });

  it("the same documents as PDFs (saved by LibreOffice): an Arabic invoice and an English payment claim are recognised and read", async () => {
    const pdf = async (name: string) => (await documentRows(readFileSync(new URL(`./testing/fixtures/${name}`, import.meta.url)))).rows;
    const invoiceRows = await pdf("invoice-ar-libreoffice.pdf");
    expect(recogniseKind(invoiceRows).kind).toBe("invoice");
    const invoice = readConstructionDocument(invoiceRows, "invoice");
    expect(Object.fromEntries(invoice.fields.map(f => [f.key, f.number ?? f.value]))).toMatchObject({ invoiceNo: "INV-2026-0418", vatNumber: "310123456700003", subtotal: 10000, vat: 1500, total: 11500 });
    expect(invoice.checks.every(c => c.ok)).toBe(true);
    const claimRows = await pdf("claim-en-libreoffice.pdf");
    expect(recogniseKind(claimRows).kind).toBe("paymentClaim");
    const claim = readConstructionDocument(claimRows, "paymentClaim");
    expect(claim.checks.map(c => c.ok)).toEqual([true, true, true]);
    expect(claim.needsReview).toBe(0);
  });

  it("a label an Arabic PDF scrambled («اإلجمالي») is still found, at medium confidence", async () => {
    const result = readConstructionDocument([["اإلجمالي شامل الضريبة", "11,500.00"]], "invoice");
    expect(field(result, "total")).toMatchObject({ number: 11500, confidence: "medium", review: ["LABEL_LOOSE"] });
  });
});

describe("checking a document against the project's earlier documents", () => {
  const fieldsOf = (result: ReturnType<typeof readConstructionDocument>) => Object.fromEntries(result.fields.map(f => [f.key, f.number ?? f.value]));
  it("an invoice already received from the same seller is a duplicate; a new number is not", async () => {
    const invoice = fieldsOf(readConstructionDocument(await rowsOf("Tax Invoice", INVOICE_EN), "invoice"));
    const history = [{ kind: "invoice" as const, ref: "INV-2026-0417 (received 18 Dec)", fields: { invoiceNo: "INV-2026-0417", seller: "Example Ready Mix Co." } }];
    expect(checkAgainstHistory("invoice", invoice, history)).toEqual([{ code: "DUPLICATE_INVOICE", detail: "INV-2026-0417", earlier: "INV-2026-0417 (received 18 Dec)", fields: ["invoiceNo", "seller"] }]);
    expect(checkAgainstHistory("invoice", { ...invoice, invoiceNo: "INV-2026-0499" }, history)).toEqual([]);
  });

  it("claim 8 must start from claim 7's total to date; a gap in numbers and a changed contract value are named", async () => {
    const claim8 = fieldsOf(readConstructionDocument(await rowsOf("مستخلص جاري", CLAIM_AR, true), "paymentClaim"));
    const seven = { kind: "paymentClaim" as const, ref: "IPC 07", fields: { claimNo: "07", toDate: 1_850_000, contractValue: 5_000_000 } };
    expect(checkAgainstHistory("paymentClaim", claim8, [seven])).toEqual([]);
    const wrongStart = { ...seven, fields: { ...seven.fields, toDate: 1_800_000 } };
    expect(checkAgainstHistory("paymentClaim", claim8, [wrongStart]).map(f => [f.code, f.detail])).toEqual([["CLAIM_PREVIOUS_DIFFERS", "1850000 / 1800000"]]);
    const six = { kind: "paymentClaim" as const, ref: "IPC 06", fields: { claimNo: "06", toDate: 1_850_000, contractValue: 4_800_000 } };
    expect(checkAgainstHistory("paymentClaim", claim8, [six]).map(f => f.code)).toEqual(["CLAIM_NUMBER_GAP", "CLAIM_CONTRACT_VALUE_CHANGED"]);
  });

  it("an inspection request number used before, and a second daily report for the same day", () => {
    expect(checkAgainstHistory("inspectionRequest", { requestNo: "WIR-ST-0231" }, [{ kind: "inspectionRequest", ref: "WIR-ST-0231", fields: { requestNo: "wir-st-0231" } }]).map(f => f.code)).toEqual(["DUPLICATE_REQUEST_NO"]);
    expect(checkAgainstHistory("dailyReport", { date: "2026-12-20" }, [{ kind: "dailyReport", fields: { date: "2026-12-20" } }, { kind: "invoice", fields: { date: "2026-12-20" } }]).map(f => f.code)).toEqual(["DUPLICATE_REPORT_DATE"]);
  });
});

describe("the reading the Autopilot files from (no trial, nothing written)", () => {
  it("gives the kind, the fields by key and what the file repeats from the register", async () => {
    const { readConstructionFile } = await import("./zeroDataEntry");
    const bytes = Buffer.from(await buildLabelledDocx("Tax Invoice", INVOICE_EN));
    const first = await readConstructionFile(bytes, "invoice.docx");
    expect([first.kind, first.read, first.fields.invoiceNo, first.history]).toEqual(["invoice", true, "INV-2026-0417", []]);
    const again = await readConstructionFile(bytes, "invoice.docx", [{ kind: "invoice", ref: "register row 3", fields: first.fields }]);
    expect(again.history.map(f => [f.code, f.earlier])).toEqual([["DUPLICATE_INVOICE", "register row 3"]]);
    const daily = await readConstructionFile(Buffer.from(await buildReportDocx()), "daily.docx", [{ kind: "dailyReport", fields: { date: "x" } }]);
    expect([daily.kind, daily.read, typeof daily.fields.date]).toEqual(["dailyReport", true, "string"]);
  });
});

// Accountant buyer check 2026-12-23: an Arabic PDF stores some labels with letters out of order or without word spaces; a right figure must not look wrong.
describe("loose labels on an invoice from a PDF (made-up figures)", () => {
  const rows = (vat: string): string[][] => [["فاتورة ضريبية"], ["الفاتورةرقم", "INV-TEST-2001"], ["تاريخ الفاتورة", "23/12/2026"], ["البائع مكتب المثال للمحاسبة"], ["الرقم الضرييب", "300000000000003"], ["المبلغ قبل الضريبة", "5,000.00"], ["ضريبة القيمة المضافة", vat], ["اإلجمالي شامل الضريبة", "5,750.00"]];
  const field = (doc: ReturnType<typeof readConstructionDocument>, k: string) => doc.fields.find(f => f.key === k)!;
  it("a total whose label came out scrambled is not flagged when the arithmetic confirms it, and a VAT number in its own shape is not either", () => {
    const doc = readConstructionDocument(rows("750.00"), "invoice");
    expect(field(doc, "total")).toMatchObject({ number: 5750, review: [], confidence: "high" });
    expect(field(doc, "vatNumber")).toMatchObject({ value: "300000000000003", review: [] });
    expect(doc.checks.map(c => [c.code, c.ok, c.computed, c.stated])).toEqual([["INVOICE_TOTAL", true, 5750, 5750], ["VAT_15", true, 750, 750], ["VAT_NUMBER", true, undefined, undefined]]);
  });
  it("a label written without its word spaces, and a label sharing its value's cell, are read and stay flagged (text that no check confirms)", () => {
    const doc = readConstructionDocument(rows("750.00"), "invoice");
    expect(field(doc, "invoiceNo")).toMatchObject({ value: "INV-TEST-2001", review: ["LABEL_LOOSE"] });
    expect(field(doc, "seller")).toMatchObject({ value: "مكتب المثال للمحاسبة", review: ["LABEL_LOOSE"] });
  });
  it("when the arithmetic fails, the scrambled total keeps its flag beside the failed check", () => {
    const doc = readConstructionDocument(rows("700.00"), "invoice");
    expect(field(doc, "total").review).toEqual(["LABEL_LOOSE", "CHECK_FAILED"]);
    expect(doc.checks.find(c => c.code === "VAT_15")).toMatchObject({ ok: false, computed: 750, stated: 700 });
  });
});

// Filming on the live tool 2026-12-23: «الرقم الضريبي للبائع: 300000000000003» read as missing, and 1,200 and 180 doubted though 15% of 1,200 is 180.
describe("an invoice's VAT number written the ways accountants write it, and which figure a failed check blames (made-up figures)", () => {
  const base = (vatRow: string[]): string[][] => [["فاتورة ضريبية"], ["رقم الفاتورة: INV-2291"], ["تاريخ الفاتورة: 2026-12-14"], ["البائع: مؤسسة مثال للتجارة"], vatRow, ["المبلغ قبل الضريبة: 1,200.00 ريال"], ["ضريبة القيمة المضافة 15%: 180.00 ريال"], ["الإجمالي شامل الضريبة: 1,400.00 ريال"]];
  const vatOf = (row: string[]) => readConstructionDocument(base(row), "invoice").fields.find(f => f.key === "vatNumber")!;
  it.each([
    [["الرقم الضريبي للبائع: 300000000000003"]], [["الرقم الضريبي للبائع", "300000000000003"]], [["رقم التسجيل الضريبي 300000000000003"]],
    [["VAT No.: 300000000000003"]], [["TRN", "300 0000 0000 0003"]], [["Tax registration number:", "300000000000003"]],
  ])("reads %j", row => {
    expect(vatOf(row)).toMatchObject({ value: expect.stringMatching(/^300\s?0000\s?0000\s?0003$|^300000000000003$/), review: [] });
  });
  it("never says missing when a VAT-shaped number sits beside a tax word, but asks for a look since no label names it", () => {
    expect(vatOf(["الرقم الضريبي الخاص بالمنشأة البائعة: 300000000000003"])).toMatchObject({ value: "300000000000003", review: ["VAT_NUMBER_UNSURE"], confidence: "medium" });
  });
  it("prefers the seller's number to the buyer's, and asks for a look when the file holds two", () => {
    const rows = base(["رقم ضريبي للمشتري: 311111111111113"]); rows.splice(4, 0, ["ضريبة: رقم المنشأة 300000000000003"]);
    expect(readConstructionDocument(rows, "invoice").fields.find(f => f.key === "vatNumber")).toMatchObject({ value: "300000000000003", review: ["VAT_NUMBER_UNSURE"] });
    const labelled = base(["الرقم الضريبي للبائع: 300000000000003"]); labelled.splice(5, 0, ["الرقم الضريبي للمشتري: 311111111111113"]);
    expect(readConstructionDocument(labelled, "invoice").fields.find(f => f.key === "vatNumber")).toMatchObject({ value: "300000000000003", review: ["VAT_NUMBER_UNSURE"] });
  });
  it("blames only the total when 15% of the amount is the VAT", () => {
    const doc = readConstructionDocument(base(["الرقم الضريبي: 300000000000003"]), "invoice");
    expect(doc.fields.filter(f => f.review.includes("CHECK_FAILED")).map(f => f.key)).toEqual(["total"]);
    expect(doc.checks.map(c => [c.code, c.ok])).toEqual([["INVOICE_TOTAL", false], ["VAT_15", true], ["VAT_NUMBER", true]]);
  });
});
