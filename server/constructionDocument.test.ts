import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { documentRows } from "./dailyReportDocument";
import { readConstructionDocument, recogniseKind } from "./constructionDocument";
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

  it("an inspection request in Arabic and English: number, date, location, activity; a date that is not a date is low", async () => {
    const ar = readConstructionDocument(await rowsOf("طلب فحص أعمال", WIR_AR, true), "inspectionRequest");
    expect(Object.fromEntries(ar.fields.map(f => [f.key, f.value]))).toMatchObject({ requestNo: "WIR-AR-0232", date: "21/12/2026", location: "فيلا 15، الدور الأرضي", activity: "حديد تسليح السقف قبل الصب", result: "قيد الانتظار" });
    expect(ar.needsReview).toBe(0);
    const en = readConstructionDocument(await rowsOf("Work Inspection Request", swap(WIR_EN, "Inspection date", "next week")), "inspectionRequest");
    expect(field(en, "inspectionDate")).toMatchObject({ confidence: "low", review: ["NOT_A_DATE"] });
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
