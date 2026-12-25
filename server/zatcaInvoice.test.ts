// A Saudi e-invoice's own XML recomputed with exact decimals (server/zatcaInvoice.ts): every right invoice of the generator agrees with itself, every
// fault is named by the check it breaks, the XML is found inside a PDF/A-3 with no page text read, and a file with no structured data gets no verdict.
// Every name, VAT number and amount is made up (scripts/zatca-generate.ts).
import { describe, expect, it } from "vitest";
import { FAULTS, pdfWithXml, zatcaSet } from "../scripts/zatca-generate";
import { checkZatcaFile, checkZatcaXml, dec, readQr, round2, show } from "./zatcaInvoice";

// the check each planted fault must break
const BREAKS: Record<(typeof FAULTS)[number], string> = {
  lineNet: "LINE_NET", linesSum: "LINES_SUM", lineLeftOut: "LINES_SUM", allowanceTotal: "ALLOWANCES_SUM", beforeVat: "BEFORE_VAT", vatAmount: "VAT_AMOUNT", vatRate: "VAT_AMOUNT",
  taxable: "VAT_TAXABLE", vatTotal: "VAT_TOTAL", total: "TOTAL_WITH_VAT", payable: "PAYABLE", qrTotal: "QR_TOTAL", qrVat: "QR_VAT", lineVat: "LINE_VAT", noBreakdown: "VAT_CATEGORY_MISSING",
  sellerVat: "SELLER_VAT_FORM", allowanceBase: "ALLOWANCE_AMOUNT",
};

describe("ZATCA XML recomputed", () => {
  for (const seed of [1, 2, 3]) it(`seed ${seed}: every right invoice agrees with itself, every fault is named by the check it breaks`, () => {
    const set = zatcaSet(400, seed);
    const wrong: string[] = []; const missed: string[] = []; const kinds = new Set<string>();
    for (const d of set) {
      const r = checkZatcaXml(d.xml);
      if (!r.structured) { wrong.push(`${d.id}: not read`); continue; }
      if (d.fault === null) { if (r.verdict !== "ok") wrong.push(`${d.id}: ${r.checks.filter(c => !c.ok).map(c => `${c.code} ${c.computed}/${c.stated}`).join("; ")}`); continue; }
      kinds.add(d.fault);
      if (!r.checks.some(c => !c.ok && c.code === BREAKS[d.fault as keyof typeof BREAKS])) missed.push(`${d.id} ${d.fault}: ${r.checks.filter(c => !c.ok).map(c => c.code).join("+") || "ok"}`);
    }
    expect(wrong).toEqual([]);
    expect(missed).toEqual([]);
    expect(kinds.size).toBe(FAULTS.length);
  });
  it("exact decimals, half up to the halala, where floating point would drift", () => {
    expect(show(dec("0.1")! + dec("0.2")!)).toBe("0.30");
    expect(show(round2(dec("1.005")!))).toBe("1.01");
    expect(show(round2(dec("-1.005")!))).toBe("-1.01");
    expect(show(round2(dec("2.344999")!))).toBe("2.34");
  });
  it("the QR's tags as stamped in the file", () => {
    const d = zatcaSet(1, 5)[0];
    const qr = readQr(/<cbc:ID>QR<\/cbc:ID>[\s\S]*?<cbc:EmbeddedDocumentBinaryObject[^>]*>([^<]+)</.exec(d.xml)![1])!;
    expect(qr[1]).toBe(d.seller); expect(qr[2]).toBe(d.sellerVat);
  });
});

describe("where the structured data is, and where there is none", () => {
  it("the XML embedded in a PDF/A-3 is read; the page itself is never read", async () => {
    const d = zatcaSet(2, 7)[0];
    const r = await checkZatcaFile(pdfWithXml(d.xml), "invoice.pdf");
    expect(r.structured && r.source).toBe("pdfa3");
    expect(r.structured && r.verdict).toBe("ok");
    expect(r.structured && r.invoice.id).toBe(d.id);
  });
  it("a fault inside an embedded XML is found as in a file of its own", async () => {
    const d = zatcaSet(2, 7)[1];
    const r = await checkZatcaFile(pdfWithXml(d.xml), "invoice.pdf");
    expect(r.structured && r.verdict).toBe("bad");
  });
  it("a PDF with no embedded XML, a Word file or a picture: no structured data, and no verdict", async () => {
    const plain = pdfWithXml("", "notes.txt");
    expect(await checkZatcaFile(plain, "invoice.pdf")).toEqual({ structured: false, reason: "NO_EMBEDDED_XML" });
    expect(await checkZatcaFile(Buffer.from("PK\u0003\u0004 word"), "invoice.docx")).toEqual({ structured: false, reason: "NOT_XML" });
    expect(await checkZatcaFile(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "invoice.jpg")).toEqual({ structured: false, reason: "NOT_XML" });
  });
  it("XML that is not an invoice, or not well formed, is said so", () => {
    expect(checkZatcaXml("<Order><ID>1</ID></Order>")).toEqual({ structured: false, reason: "NOT_AN_INVOICE" });
    expect(checkZatcaXml("<Invoice><ID>1</Invoice>")).toEqual({ structured: false, reason: "UNREADABLE" });
  });
});
