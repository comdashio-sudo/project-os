/**
 * Made-up Saudi e-invoices in ZATCA's UBL 2.1 form (XML Implementation Standard, 19 May 2023), right ones and ones with one fault, worked out here
 * with whole halalas and half-up rounding, independently of server/zatcaInvoice.ts, to test it. Also a PDF/A-3-style PDF with the XML embedded.
 * Every name, VAT number and amount is made up.
 *   npx tsx scripts/zatca-generate.ts [count, default 200] [seed, default 1]
 */
export type ZatcaDoc = { xml: string; fault: string | null; id: string; seller: string; sellerVat: string };

let state = 1;
const rnd = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
// halalas as whole numbers; a product of halalas and hundredths of a unit is in 10^-4 riyal, rounded half up to the halala
const hal = (h: number) => `${h < 0 ? "-" : ""}${Math.floor(Math.abs(h) / 100)}.${String(Math.abs(h) % 100).padStart(2, "0")}`;
const roundTo = (x: number, by: number) => Math.floor((x + by / 2) / by);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const FAULTS = ["lineNet", "linesSum", "lineLeftOut", "allowanceTotal", "beforeVat", "vatAmount", "vatRate", "taxable", "vatTotal", "total", "payable", "qrTotal", "qrVat", "lineVat", "noBreakdown", "sellerVat", "allowanceBase"] as const;

function tlv(tags: Array<[number, string]>) {
  const parts: Buffer[] = [];
  for (const [t, v] of tags) { const b = Buffer.from(v, "utf8"); parts.push(Buffer.from([t, b.length]), b); }
  return Buffer.concat(parts).toString("base64");
}
// what every invoice carries besides its figures (XML Implementation Standard 2023): the stamp's IDs, the previous invoice's hash, the addresses
const SIGNATURE_EXT = `  <ext:UBLExtensions><ext:UBLExtension><ext:ExtensionURI>urn:oasis:names:specification:ubl:dsig:enveloped:xades</ext:ExtensionURI><ext:ExtensionContent><sig:UBLDocumentSignatures><sac:SignatureInformation><cbc:ID>urn:oasis:names:specification:ubl:signature:1</cbc:ID><sbc:ReferencedSignatureID>urn:oasis:names:specification:ubl:signature:Invoice</sbc:ReferencedSignatureID></sac:SignatureInformation></sig:UBLDocumentSignatures></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>`;
const PIH = "NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==";
const SELLER_ADDRESS = "<cac:PostalAddress><cbc:StreetName>King Fahd Road</cbc:StreetName><cbc:BuildingNumber>1234</cbc:BuildingNumber><cbc:CitySubdivisionName>Al Olaya</cbc:CitySubdivisionName><cbc:CityName>Riyadh</cbc:CityName><cbc:PostalZone>12345</cbc:PostalZone><cac:Country><cbc:IdentificationCode>SA</cbc:IdentificationCode></cac:Country></cac:PostalAddress>";
const BUYER_ADDRESS = "<cac:PostalAddress><cbc:StreetName>Prince Sultan Street</cbc:StreetName><cbc:BuildingNumber>4321</cbc:BuildingNumber><cbc:CitySubdivisionName>Al Rawdah</cbc:CitySubdivisionName><cbc:CityName>Jeddah</cbc:CityName><cbc:PostalZone>23456</cbc:PostalZone><cac:Country><cbc:IdentificationCode>SA</cbc:IdentificationCode></cac:Country></cac:PostalAddress>";
const vatNo = () => `3${Array.from({ length: 13 }, () => int(0, 9)).join("")}3`;

/** For a month: the same seller over several invoices, its own counter, the buyer's VAT number, a credit note against an invoice. */
export type ZatcaOptions = { seller?: string; sellerVat?: string; buyerVat?: string; icv?: number; id?: string; credit?: string;
  /** every standard-rated line, its breakdown and the document allowance at this rate, all consistent (a rate off 15% with nothing else wrong) */
  rateS?: number;
  /** a prepaid amount in halalas deducted from the payable, with no prepayment lines (BR-KSA-73), at most half the total */
  prepaid?: number;
  /** the issue date (YYYY-MM-DD), so a supplier's dates can run with its counter; drawn in November 2026 otherwise */
  date?: string;
  /** a standard tax invoice, never a simplified one */
  standard?: boolean;
  /** a payment means with this code ("" for one with no code); none written otherwise, except a credit note's */
  paymentMeans?: string };
export function zatcaInvoice(fault: string | null, seq: number, opts: ZatcaOptions = {}): ZatcaDoc {
  const drawnStandard = rnd() < 0.8; const standard = opts.standard ?? drawnStandard;
  const seller = opts.seller ?? pick(["شركة المثال للخرسانة", "Example Steel Trading", "مؤسسة العينة للتوريدات", "Sample Pipes Co."]);
  const drawnVat = vatNo(); const sellerVat = opts.sellerVat ?? drawnVat;
  const id = opts.id ?? `INV-${String(seq).padStart(5, "0")}`;
  const n = int(1, 6);
  type Line = { qtyC: number; priceH: number; base: number; allowH: number; netH: number; cat: "S" | "Z" | "E"; rate: number; name: string };
  const lines: Line[] = [];
  for (let i = 0; i < n; i++) {
    const fine = rnd() < 0.3;
    const qtyC = fine ? int(100, 4000) : int(1, 40) * 100; // hundredths of a unit
    const priceH = int(500, 90000);
    const base = rnd() < 0.1 ? pick([10, 100]) : 1; // a price per 10 or 100 units now and then (BT-149)
    const drawn = rnd() < 0.2 ? int(100, 5000) : 0;
    // (price ÷ base) × quantity, rounded to the halala, less the line's allowance (never more than half the line: no amount is negative, BR-KSA-F-04)
    const grossH = roundTo(priceH * qtyC, 100 * base);
    const allowH = Math.min(drawn, Math.floor(grossH / 2));
    let netH = grossH - allowH;
    if (fault === "lineNet" && i === 0) netH += pick([1, 100, 1000]);
    const cat = rnd() < 0.8 ? "S" : pick(["Z", "E"] as const);
    lines.push({ qtyC, priceH, base, allowH, netH, cat, rate: cat === "S" ? (opts.rateS ?? 15) : 0, name: pick(["خرسانة جاهزة C40", "حديد تسليح 16 مم", "Pipe 110 mm", "Pump hire", "نقل ومعدات"]) });
  }
  // a document allowance now and then (a discount on the standard-rated lines), as an amount or a base × percentage
  const allowKind = rnd() < 0.35 ? pick(["amount", "rate"]) : null;
  const sBase = lines.filter(l => l.cat === "S").reduce((a, l) => a + l.netH, 0);
  const pct = pick([5, 10]);
  const docAllowH = allowKind === "rate" && sBase > 0 ? roundTo(sBase * pct, 100) : allowKind === "amount" && sBase > 0 ? int(100, Math.max(101, Math.floor(sBase / 20))) : 0;
  let linesSumH = lines.reduce((a, l) => a + l.netH, 0);
  if (fault === "lineLeftOut" && lines.length > 1) linesSumH -= lines[lines.length - 1].netH;
  // per category and rate: its lines less the allowance (on S)
  const groups: Record<string, { cat: string; rate: number; taxableH: number }> = {};
  for (const l of lines) (groups[l.cat] ??= { cat: l.cat, rate: l.rate, taxableH: 0 }).taxableH += l.netH;
  if (docAllowH && groups.S) groups.S.taxableH -= docAllowH;
  if (fault === "lineLeftOut" && lines.length > 1) groups[lines[lines.length - 1].cat].taxableH -= lines[lines.length - 1].netH;
  const subs = Object.values(groups).map(g => ({ ...g, vatH: roundTo(g.taxableH * g.rate, 100) }));
  if (fault === "taxable" && subs[0]) subs[0].taxableH += 100;
  if (fault === "vatAmount" && subs[0]) subs[0].vatH += pick([1, 10, 100]);
  if (fault === "vatRate") { const s = subs.find(x => x.cat === "S"); if (s) s.rate = 10; } // 10%: no rate the law has ever set (5% is asked, BR-KSA-84)
  if (fault === "linesSum") linesSumH += pick([1, 100]);
  let allowTotalH = docAllowH; if (fault === "allowanceTotal") allowTotalH += 100;
  let beforeVatH = linesSumH - allowTotalH; if (fault === "beforeVat") beforeVatH += 100;
  if (fault === "lineLeftOut") beforeVatH = linesSumH - allowTotalH;
  let vatTotalH = subs.reduce((a, s) => a + s.vatH, 0); if (fault === "vatTotal") vatTotalH += 100;
  let totalH = beforeVatH + vatTotalH; if (fault === "total") totalH += pick([1, 100]);
  const prepaidH = opts.prepaid ? Math.min(opts.prepaid, Math.floor(totalH / 2)) : 0; let payableH = totalH - prepaidH; if (fault === "payable") payableH += 100;
  // November 2026: an issue date is never later than the day it is checked (BR-KSA-04)
  const drawnDate = `2026-11-${String(int(1, 28)).padStart(2, "0")}`; const date = opts.date ?? drawnDate;
  const qr = tlv([[1, seller], [2, sellerVat], [3, `${date}T10:${String(int(10, 59))}:00`], [4, hal(fault === "qrTotal" ? totalH + 100 : totalH)], [5, hal(fault === "qrVat" ? vatTotalH + 100 : vatTotalH)], [6, "aGFzaA=="]]);
  const shownVat = fault === "sellerVat" ? sellerVat.slice(0, 14) : sellerVat;
  const lineXml = lines.map((l, i) => {
    const lineVatH = roundTo(l.netH * l.rate, 100) + (fault === "lineVat" && i === 0 ? 100 : 0);
    return `  <cac:InvoiceLine>
    <cbc:ID>${i + 1}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="PCE">${(l.qtyC / 100).toFixed(2)}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="SAR">${hal(l.netH)}</cbc:LineExtensionAmount>${l.allowH ? `
    <cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReason>discount</cbc:AllowanceChargeReason><cbc:Amount currencyID="SAR">${hal(l.allowH)}</cbc:Amount></cac:AllowanceCharge>` : ""}${standard ? `
    <cac:TaxTotal><cbc:TaxAmount currencyID="SAR">${hal(lineVatH)}</cbc:TaxAmount><cbc:RoundingAmount currencyID="SAR">${hal(l.netH + lineVatH)}</cbc:RoundingAmount></cac:TaxTotal>` : ""}
    <cac:Item><cbc:Name>${esc(l.name)}</cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>${l.cat}</cbc:ID><cbc:Percent>${l.rate.toFixed(2)}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="SAR">${hal(l.priceH)}</cbc:PriceAmount>${l.base !== 1 ? `<cbc:BaseQuantity unitCode="PCE">${l.base}</cbc:BaseQuantity>` : ""}</cac:Price>
  </cac:InvoiceLine>`;
  }).join("\n");
  const allowXml = docAllowH ? `  <cac:AllowanceCharge>
    <cbc:ChargeIndicator>false</cbc:ChargeIndicator>
    <cbc:AllowanceChargeReason>discount</cbc:AllowanceChargeReason>${allowKind === "rate" ? `
    <cbc:MultiplierFactorNumeric>${pct}</cbc:MultiplierFactorNumeric>` : ""}
    <cbc:Amount currencyID="SAR">${hal(docAllowH)}</cbc:Amount>${allowKind === "rate" ? `
    <cbc:BaseAmount currencyID="SAR">${hal(fault === "allowanceBase" ? sBase + 10000 : sBase)}</cbc:BaseAmount>` : ""}
    <cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>${(opts.rateS ?? 15).toFixed(2)}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>
  </cac:AllowanceCharge>` : "";
  const subXml = fault === "noBreakdown" && subs.length > 1 ? subs.slice(1) : subs;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" xmlns:sig="urn:oasis:names:specification:ubl:schema:xsd:CommonSignatureComponents-2" xmlns:sac="urn:oasis:names:specification:ubl:schema:xsd:SignatureAggregateComponents-2" xmlns:sbc="urn:oasis:names:specification:ubl:schema:xsd:SignatureBasicComponents-2">
${SIGNATURE_EXT}
  <cbc:ProfileID>reporting:1.0</cbc:ProfileID>
  <cbc:ID>${id}</cbc:ID>
  <cbc:UUID>${Array.from({ length: 8 }, () => int(0, 15).toString(16)).join("")}-0000-4000-8000-${String(seq).padStart(12, "0")}</cbc:UUID>
  <cbc:IssueDate>${date}</cbc:IssueDate>
  <cbc:IssueTime>10:15:00</cbc:IssueTime>
  <cbc:InvoiceTypeCode name="${standard ? "0100000" : "0200000"}">${opts.credit ? "381" : "388"}</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>SAR</cbc:DocumentCurrencyCode>
  <cbc:TaxCurrencyCode>SAR</cbc:TaxCurrencyCode>${opts.credit ? `
  <cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${opts.credit}</cbc:ID></cac:InvoiceDocumentReference></cac:BillingReference>` : ""}
  <cac:AdditionalDocumentReference><cbc:ID>ICV</cbc:ID><cbc:UUID>${opts.icv ?? seq}</cbc:UUID></cac:AdditionalDocumentReference>
  <cac:AdditionalDocumentReference><cbc:ID>PIH</cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">${PIH}</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference>
  <cac:AdditionalDocumentReference><cbc:ID>QR</cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">${qr}</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference>
  <cac:Signature><cbc:ID>urn:oasis:names:specification:ubl:signature:Invoice</cbc:ID><cbc:SignatureMethod>urn:oasis:names:specification:ubl:dsig:enveloped:xades</cbc:SignatureMethod></cac:Signature>
  <cac:AccountingSupplierParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="CRN">10100${String(seq).padStart(5, "0")}</cbc:ID></cac:PartyIdentification>${SELLER_ADDRESS}<cac:PartyTaxScheme><cbc:CompanyID>${shownVat}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme><cac:PartyLegalEntity><cbc:RegistrationName>${esc(seller)}</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty><cac:Party>${BUYER_ADDRESS}<cac:PartyTaxScheme><cbc:CompanyID>${opts.buyerVat ?? "300000000000003"}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme><cac:PartyLegalEntity><cbc:RegistrationName>Example Buyer Co.</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty>
  <cac:Delivery><cbc:ActualDeliveryDate>${date}</cbc:ActualDeliveryDate></cac:Delivery>${opts.credit ? `
  <cac:PaymentMeans><cbc:PaymentMeansCode>10</cbc:PaymentMeansCode><cbc:InstructionNote>Returned goods</cbc:InstructionNote></cac:PaymentMeans>` : opts.paymentMeans !== undefined ? `
  <cac:PaymentMeans>${opts.paymentMeans ? `<cbc:PaymentMeansCode>${esc(opts.paymentMeans)}</cbc:PaymentMeansCode>` : ""}</cac:PaymentMeans>` : ""}
${allowXml}
  <cac:TaxTotal><cbc:TaxAmount currencyID="SAR">${hal(vatTotalH)}</cbc:TaxAmount></cac:TaxTotal>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="SAR">${hal(vatTotalH)}</cbc:TaxAmount>
${subXml.map(s => `    <cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">${hal(s.taxableH)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="SAR">${hal(s.vatH)}</cbc:TaxAmount><cac:TaxCategory><cbc:ID>${s.cat}</cbc:ID><cbc:Percent>${s.rate.toFixed(2)}</cbc:Percent>${s.cat === "E" ? "<cbc:TaxExemptionReasonCode>VATEX-SA-29</cbc:TaxExemptionReasonCode><cbc:TaxExemptionReason>Financial services mentioned in Article 29 of the VAT Regulations</cbc:TaxExemptionReason>" : s.cat === "Z" ? "<cbc:TaxExemptionReasonCode>VATEX-SA-32</cbc:TaxExemptionReasonCode><cbc:TaxExemptionReason>Export of goods</cbc:TaxExemptionReason>" : ""}<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>`).join("\n")}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="SAR">${hal(linesSumH)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="SAR">${hal(beforeVatH)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="SAR">${hal(totalH)}</cbc:TaxInclusiveAmount>
    <cbc:AllowanceTotalAmount currencyID="SAR">${hal(allowTotalH)}</cbc:AllowanceTotalAmount>
    <cbc:PrepaidAmount currencyID="SAR">${hal(prepaidH)}</cbc:PrepaidAmount>
    <cbc:PayableAmount currencyID="SAR">${hal(payableH)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${lineXml}
</Invoice>
`;
  return { xml, fault, id, seller, sellerVat };
}

/** A fault only makes sense where the invoice has what it changes (a second line, an allowance with its base, two categories). */
export function zatcaSet(count: number, seed: number): ZatcaDoc[] {
  state = seed;
  const out: ZatcaDoc[] = [];
  let k = 0;
  while (out.length < count) {
    const fault = out.length % 2 ? FAULTS[k % FAULTS.length] : null;
    const at = state;
    const doc = zatcaInvoice(fault, out.length + 1);
    // the fault left nothing to change on this invoice (one line only, no allowance, one category): another draw
    if (fault && (doc.xml === zatcaInvoiceAgain(at, out.length + 1))) continue;
    out.push(doc);
    if (fault) k += 1;
  }
  return out;
}
const zatcaInvoiceAgain = (at: number, seq: number) => { const keep = state; state = at; const right = zatcaInvoice(null, seq).xml; state = keep; return right; };

/** A PDF with one empty page and the XML embedded as an associated file (/AF, /AFRelationship /Source), as a PDF/A-3 invoice carries it. */
export function pdfWithXml(xml: string, name = "invoice.xml"): Buffer {
  const xmlBytes = Buffer.from(xml, "utf8");
  const objs: Buffer[] = [
    Buffer.from(`<< /Type /Catalog /Pages 2 0 R /Names << /EmbeddedFiles << /Names [(${name}) 5 0 R] >> >> /AF [5 0 R] >>`),
    Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
    Buffer.from("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R >>"),
    Buffer.from("<< /Length 0 >>\nstream\n\nendstream"),
    Buffer.from(`<< /Type /Filespec /F (${name}) /UF (${name}) /AFRelationship /Source /EF << /F 6 0 R >> >>`),
    Buffer.concat([Buffer.from(`<< /Type /EmbeddedFile /Subtype /text#2Fxml /Length ${xmlBytes.length} >>\nstream\n`), xmlBytes, Buffer.from("\nendstream")]),
  ];
  const parts: Buffer[] = [Buffer.from("%PDF-1.7\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  const offsets: number[] = [];
  let at = parts[0].length;
  objs.forEach((o, i) => { offsets.push(at); const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), o, Buffer.from("\nendobj\n")]); parts.push(b); at += b.length; });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF\n`;
  parts.push(Buffer.from(xref));
  return Buffer.concat(parts);
}

if (process.argv[1]?.endsWith("zatca-generate.ts")) {
  void (async () => {
    const { checkZatcaXml } = await import("../server/zatcaInvoice");
    const [count = 200, seed = 1] = process.argv.slice(2).map(Number);
    const tally: Record<string, number> = {}; const misses: string[] = [];
    for (const d of zatcaSet(count, seed)) {
      const r = checkZatcaXml(d.xml);
      const v = r.structured ? r.verdict : "none";
      const key = `${d.fault ? "fault" : "right"}:${v}`; tally[key] = (tally[key] ?? 0) + 1;
      if ((d.fault && v !== "bad") || (!d.fault && v !== "ok")) misses.push(`${d.id} ${d.fault ?? "right"}: ${v} ${r.structured ? r.checks.filter(c => !c.ok).map(c => `${c.code} ${c.computed}/${c.stated}`).join("; ") : ""}`);
    }
    console.log(JSON.stringify(tally)); console.log(misses.slice(0, 20).join("\n"));
  })();
}

// ---------- a month of files as a buyer's folder holds them (coordinator 2026-12-24) ----------
import zlib from "node:zlib";
/** A PDF with one page that shows a picture (raw RGB, Flate), as a scanned or printed simplified invoice carries its QR. */
export function pdfWithPicture(rgb: Buffer, width: number, height: number): Buffer {
  const z = zlib.deflateSync(rgb);
  const content = Buffer.from("q 200 0 0 200 100 500 cm /Im1 Do Q");
  const objs = [Buffer.from("<< /Type /Catalog /Pages 2 0 R >>"), Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
    Buffer.from("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im1 5 0 R >> >> /Contents 4 0 R >>"),
    Buffer.concat([Buffer.from(`<< /Length ${content.length} >>\nstream\n`), content, Buffer.from("\nendstream")]),
    Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${z.length} >>\nstream\n`), z, Buffer.from("\nendstream")])];
  const parts = [Buffer.from("%PDF-1.7\n")]; const off: number[] = []; let at = parts[0].length;
  objs.forEach((o, i) => { off.push(at); const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), o, Buffer.from("\nendobj\n")]); parts.push(b); at += b.length; });
  parts.push(Buffer.from(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map(o => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF\n`));
  return Buffer.concat(parts);
}
export const qrTlv = (seller: string, vat: string, time: string, total: string, tax: string) => tlv([[1, seller], [2, vat], [3, time], [4, total], [5, tax]]);

export type MonthFile = { name: string; bytes: Buffer; group: "exact" | "qr" | "none"; fault: string | null };
/** A month: three sellers with their own counters (one with a gap), faults of each kind, the same invoice twice, one number with other figures,
 *  another buyer VAT number on one invoice, credit notes (tied, original missing, more than the invoice), PDF/A-3 copies, QR-only pictures, and files
 *  with no data or that break the standard. `expect` lists what the month must find. */
export async function monthSet(seed: number) {
  const QRCode = (await import("qrcode")).default; const { PNG } = await import("pngjs");
  state = seed;
  const files: MonthFile[] = [];
  const sellers = [{ seller: "شركة المثال للخرسانة", sellerVat: "310000000000003" }, { seller: "Example Steel Trading", sellerVat: "320000000000003" }, { seller: "مؤسسة العينة للتوريدات", sellerVat: "330000000000003" }];
  const buyerVat = "300000000000003";
  let seq = 0;
  const add = (name: string, d: ZatcaDoc, group: MonthFile["group"] = "exact", bytes?: Buffer) => files.push({ name, bytes: bytes ?? Buffer.from(d.xml), group, fault: d.fault });
  // right invoices, each seller's counter running on; the third seller's skips 104 and 105
  for (const [k, s] of sellers.entries()) for (let i = 0; i < 6; i++) {
    const icv = 100 + i + (k === 2 && i >= 4 ? 2 : 0);
    const d = zatcaInvoice(null, ++seq, { ...s, buyerVat, icv, id: `${["A", "B", "C"][k]}-${icv}` });
    if (i === 1) add(`${s.sellerVat}-${icv}.pdf`, d, "exact", pdfWithXml(d.xml)); else add(`${s.sellerVat}-${icv}.xml`, d);
  }
  // one fault of each kind, from a fourth seller
  for (const [i, fault] of FAULTS.entries()) {
    const o = { seller: "Sample Pipes Co.", sellerVat: "340000000000003", buyerVat, icv: 500 + i, id: `D-${500 + i}` };
    // draw again until the invoice has what the fault changes (a second line, two categories, an allowance with its base)
    for (let tries = 0; ; tries++) { const at = state; const d = zatcaInvoice(fault, ++seq, o); const keep = state; state = at; const right = zatcaInvoice(null, seq, o).xml; state = keep; if (d.xml !== right || tries > 50) { add(`fault-${fault}.xml`, d); break; } }
  }
  // the same invoice twice, and one number with other figures
  const twice = files.find(f => f.name.startsWith("310000000000003-102"))!;
  files.push({ ...twice, name: "copy of 310000000000003-102.xml", fault: "duplicate" });
  files.push({ name: "B-103 again.xml", bytes: Buffer.from(zatcaInvoice(null, ++seq, { ...sellers[1], buyerVat, icv: 106, id: "B-103" }).xml), group: "exact", fault: "sameNumber" });
  // another buyer VAT number on one invoice
  add("other-buyer.xml", { ...zatcaInvoice(null, ++seq, { ...sellers[0], buyerVat: "301111111111113", icv: 106, id: "A-106" }), fault: "buyerVat" });
  // credit notes: against an invoice in the month, against one that is not here, and one larger than its invoice
  // a note made from an invoice of the month: its own number, the credit note's code, the invoice it is against
  const xmlOf = (name: string) => { const f = files.find(x => x.name === name)!; return f.bytes.toString(); };
  const totalOf = (xml: string) => Number(/<cbc:TaxInclusiveAmount[^>]*>([^<]+)</.exec(xml)![1]);
  const idOf = (xml: string) => /<\/cbc:ProfileID>\s*<cbc:ID>([^<]+)<\/cbc:ID>/.exec(xml)![1];
  const asCredit = (xml: string, id: string, against: string) => xml.replace(/(<\/cbc:ProfileID>\s*)<cbc:ID>[^<]+<\/cbc:ID>/, `$1<cbc:ID>${id}</cbc:ID>`).replace("</cac:Delivery>", "</cac:Delivery>\n  <cac:PaymentMeans><cbc:PaymentMeansCode>10</cbc:PaymentMeansCode><cbc:InstructionNote>Returned goods</cbc:InstructionNote></cac:PaymentMeans>").replace(/<cbc:UUID>[^<]+<\/cbc:UUID>/, `<cbc:UUID>${id}-0000-4000-8000-000000000001</cbc:UUID>`).replace(/>388</, ">381<").replace("<cbc:TaxCurrencyCode>SAR</cbc:TaxCurrencyCode>", `<cbc:TaxCurrencyCode>SAR</cbc:TaxCurrencyCode>\n  <cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${against}</cbc:ID></cac:InvoiceDocumentReference></cac:BillingReference>`);
  const a100 = xmlOf("310000000000003-100.xml");
  files.push({ name: "credit A-100.xml", bytes: Buffer.from(asCredit(a100, "CN-1", "A-100")), group: "exact", fault: null });
  const seller0 = ["310000000000003-100.xml", "310000000000003-102.xml", "310000000000003-103.xml", "310000000000003-104.xml", "310000000000003-105.xml"].map(n => ({ n, t: totalOf(xmlOf(n)) })).sort((x, y) => x.t - y.t);
  const small = seller0[0], big = seller0[seller0.length - 1];
  files.push({ name: "credit over.xml", bytes: Buffer.from(asCredit(xmlOf(big.n), "CN-3", idOf(xmlOf(small.n)))), group: "exact", fault: "creditOver" });
  add("credit A-999.xml", { ...zatcaInvoice(null, ++seq, { ...sellers[0], buyerVat, icv: 107, id: "CN-2", credit: "A-999" }), fault: "noteOriginalMissing" });
  // QR only: a PNG and a PDF picture of a simplified invoice's QR
  const qr = qrTlv("مطعم المثال", "350000000000003", "2026-12-10T12:30:00", "115.00", "15.00");
  const png = await QRCode.toBuffer(qr, { type: "png", margin: 4, scale: 4 });
  files.push({ name: "receipt.png", bytes: png, group: "qr", fault: null });
  const img = PNG.sync.read(png); const rgb = Buffer.alloc(img.width * img.height * 3);
  for (let i = 0; i < img.width * img.height; i++) { rgb[i * 3] = img.data[i * 4]; rgb[i * 3 + 1] = img.data[i * 4 + 1]; rgb[i * 3 + 2] = img.data[i * 4 + 2]; }
  files.push({ name: "receipt-scan.pdf", bytes: pdfWithPicture(rgb, img.width, img.height), group: "qr", fault: null });
  // nothing to check: a plain PDF, a Word file, a JPEG, XML with entities, XML cut short, XML missing a required total, a file too big
  files.push({ name: "plain.pdf", bytes: pdfWithXml("x", "notes.txt"), group: "none", fault: null });
  files.push({ name: "invoice.docx", bytes: Buffer.from("PK\u0003\u0004word/document.xml"), group: "none", fault: null });
  files.push({ name: "photo.jpg", bytes: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]), group: "none", fault: null });
  // a phone photo of a receipt, its QR turned a little (made with a browser's canvas; server/fixtures/zatca)
  const { readFileSync } = await import("node:fs"); const { join } = await import("node:path");
  files.push({ name: "receipt-photo.jpg", bytes: readFileSync(join(import.meta.dirname, "..", "server", "fixtures", "zatca", "qr-photo.jpg")), group: "qr", fault: null });
  files.push({ name: "entities.xml", bytes: Buffer.from('<?xml version="1.0"?><!DOCTYPE Invoice [<!ENTITY x SYSTEM "file:///etc/passwd">]><Invoice><cbc:ID>&x;</cbc:ID></Invoice>'), group: "none", fault: "xxe" });
  const right = zatcaInvoice(null, ++seq, { ...sellers[1], buyerVat, icv: 300, id: "B-300" }).xml;
  files.push({ name: "cut-short.xml", bytes: Buffer.from(right.slice(0, Math.floor(right.length / 2))), group: "none", fault: "cut" });
  files.push({ name: "no-payable.xml", bytes: Buffer.from(right.replace(/<cbc:PayableAmount[^>]*>[^<]*<\/cbc:PayableAmount>/, "")), group: "none", fault: "missing" });
  files.push({ name: "huge.xml", bytes: Buffer.concat([Buffer.from("<Invoice>"), Buffer.alloc(6 * 1024 * 1024, 32), Buffer.from("</Invoice>")]), group: "none", fault: "huge" });
  return { files, expect: { creditOver: "credit over.xml", duplicate: ["310000000000003-102.xml", "copy of 310000000000003-102.xml"], sameNumber: "B-103", buyerVatFile: "other-buyer.xml", gapSeller: "330000000000003", noteMissing: "credit A-999.xml" } };
}
