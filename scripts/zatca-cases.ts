/**
 * One right e-invoice per kind of supply, worked out here in whole halalas (independently of server/zatcaInvoice.ts), and one edit per business rule
 * that breaks only that rule: the test of the coverage table (server/zatcaRules.test.ts). Every name, number and amount is made up.
 */
export type Line = { name: string; qty: number; price: number; cat: "S" | "Z" | "E" | "O"; pct: number; allowPct?: number; base?: number; gross?: { price: number; off: number }; charge?: { pct: number; code: string; reason: string } };
export type Spec = {
  type: "388" | "381" | "383"; sub: string; currency: string; xrate?: number;
  buyer: { name?: string; vat?: string; country: string; ids?: Array<[string, string]>; address: boolean } | null;
  lines: Line[]; prepay?: Array<{ id: string; taxable: number; cat: "S" | "Z" | "E" | "O"; pct: number }>;
  docAllowPct?: number; docCharge?: { amount: number; code: string; reason: string };
  summary?: { start: string; end: string }; reasons: Partial<Record<"Z" | "E" | "O", [string, string]>>; payment?: boolean;
};
const r2 = (a: number, b: number) => (a >= 0 ? Math.floor((2 * a + b) / (2 * b)) : -Math.floor((-2 * a + b) / (2 * b))); // a / b, half up, in whole numbers
const money = (c: number) => `${c < 0 ? "-" : ""}${Math.floor(Math.abs(c) / 100)}.${String(Math.abs(c) % 100).padStart(2, "0")}`;
const tlv = (tags: Array<[number, string]>) => Buffer.concat(tags.flatMap(([t, v]) => { const b = Buffer.from(v, "utf8"); return [Buffer.from([t, b.length]), b]; })).toString("base64");
const SELLER_VAT = "311111111111113";

export function invoiceXml(spec: Spec): string {
  const cur = spec.currency;
  const A = (tag: string, c: number) => `<cbc:${tag} currencyID="${cur}">${money(c)}</cbc:${tag}>`;
  const cat = (tag: string, c: string, pct: number, withReason = false) => `<cac:${tag}><cbc:ID>${c}</cbc:ID><cbc:Percent>${pct.toFixed(2)}</cbc:Percent>${withReason && c !== "S" && spec.reasons[c as "Z"] ? `<cbc:TaxExemptionReasonCode>${spec.reasons[c as "Z"]![0]}</cbc:TaxExemptionReasonCode><cbc:TaxExemptionReason>${spec.reasons[c as "Z"]![1]}</cbc:TaxExemptionReason>` : ""}<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:${tag}>`;
  const standard = spec.sub.startsWith("01");
  // the lines: quantity (hundredths) × price (halalas) ÷ base quantity, half up, less the line's allowance (base × percentage)
  const lines = spec.lines.map(l => {
    const grossNet = r2(l.qty * l.price, 100 * (l.base ?? 1));
    const allow = l.allowPct ? r2(grossNet * l.allowPct, 100) : 0;
    const lineCharge = l.charge ? r2(grossNet * l.charge.pct, 100) : 0;
    const net = grossNet - allow + lineCharge;
    return { ...l, grossNet, allow, lineCharge, net, vat: r2(net * l.pct, 100) };
  });
  const groups = new Map<string, { cat: string; pct: number; taxable: number }>();
  for (const l of lines) { const k = `${l.cat}|${l.pct}`; const g = groups.get(k) ?? { cat: l.cat, pct: l.pct, taxable: 0 }; g.taxable += l.net; groups.set(k, g); }
  const sBase = lines.filter(l => l.cat === "S").reduce((a, l) => a + l.net, 0);
  const docAllow = spec.docAllowPct ? r2(sBase * spec.docAllowPct, 100) : 0;
  const charge = spec.docCharge?.amount ?? 0;
  const sGroup = groups.get("S|15");
  if (sGroup) sGroup.taxable += charge - docAllow;
  const subs = Array.from(groups.values()).map(g => ({ ...g, vat: r2(g.taxable * g.pct, 100) }));
  const linesSum = lines.reduce((a, l) => a + l.net, 0);
  const excl = linesSum - docAllow + charge;
  const vat = subs.reduce((a, s) => a + s.vat, 0);
  const incl = excl + vat;
  const prepays = (spec.prepay ?? []).map(p => ({ ...p, vat: r2(p.taxable * p.pct, 100) }));
  const prepaid = prepays.reduce((a, p) => a + p.taxable + p.vat, 0);
  const payable = incl - prepaid;
  const sarVat = spec.xrate ? r2(vat * Math.round(spec.xrate * 10000), 10000) : vat;
  const date = "2026-11-10";
  const qr = tlv([[1, "شركة المثال للتوريد"], [2, SELLER_VAT], [3, `${date}T10:15:00`], [4, money(incl)], [5, money(vat)]]);
  const addr = (street: string, bno: string, district: string, city: string, zip: string, country: string) => `<cac:PostalAddress><cbc:StreetName>${street}</cbc:StreetName><cbc:BuildingNumber>${bno}</cbc:BuildingNumber><cbc:CitySubdivisionName>${district}</cbc:CitySubdivisionName><cbc:CityName>${city}</cbc:CityName><cbc:PostalZone>${zip}</cbc:PostalZone><cac:Country><cbc:IdentificationCode>${country}</cbc:IdentificationCode></cac:Country></cac:PostalAddress>`;
  const b = spec.buyer;
  const buyer = b ? `<cac:AccountingCustomerParty><cac:Party>${(b.ids ?? []).map(([s, id]) => `<cac:PartyIdentification><cbc:ID schemeID="${s}">${id}</cbc:ID></cac:PartyIdentification>`).join("")}${b.address ? (b.country === "SA" ? addr("Prince Sultan Street", "4321", "Al Rawdah", "Jeddah", "23456", "SA") : `<cac:PostalAddress><cbc:StreetName>Main Street</cbc:StreetName><cbc:CityName>Boston</cbc:CityName><cbc:PostalZone>02101</cbc:PostalZone><cac:Country><cbc:IdentificationCode>${b.country}</cbc:IdentificationCode></cac:Country></cac:PostalAddress>`) : ""}${b.vat ? `<cac:PartyTaxScheme><cbc:CompanyID>${b.vat}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ""}${b.name ? `<cac:PartyLegalEntity><cbc:RegistrationName>${b.name}</cbc:RegistrationName></cac:PartyLegalEntity>` : ""}</cac:Party></cac:AccountingCustomerParty>` : "";
  const lineXml = lines.map((l, i) => `  <cac:InvoiceLine><cbc:ID>${i + 1}</cbc:ID><cbc:InvoicedQuantity unitCode="PCE">${(l.qty / 100).toFixed(2)}</cbc:InvoicedQuantity>${A("LineExtensionAmount", l.net)}${l.allowPct ? `<cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReason>discount</cbc:AllowanceChargeReason><cbc:MultiplierFactorNumeric>${l.allowPct}</cbc:MultiplierFactorNumeric>${A("Amount", l.allow)}${A("BaseAmount", l.grossNet)}</cac:AllowanceCharge>` : ""}${l.charge ? `<cac:AllowanceCharge><cbc:ChargeIndicator>true</cbc:ChargeIndicator><cbc:AllowanceChargeReasonCode>${l.charge.code}</cbc:AllowanceChargeReasonCode><cbc:AllowanceChargeReason>${l.charge.reason}</cbc:AllowanceChargeReason><cbc:MultiplierFactorNumeric>${l.charge.pct}</cbc:MultiplierFactorNumeric>${A("Amount", l.lineCharge)}${A("BaseAmount", l.grossNet)}</cac:AllowanceCharge>` : ""}<cac:TaxTotal>${A("TaxAmount", l.vat)}${A("RoundingAmount", l.net + l.vat)}</cac:TaxTotal><cac:Item><cbc:Name>${l.name}</cbc:Name>${cat("ClassifiedTaxCategory", l.cat, l.pct)}</cac:Item><cac:Price>${A("PriceAmount", l.price)}${l.base ? `<cbc:BaseQuantity unitCode="PCE">${l.base}</cbc:BaseQuantity>` : ""}${l.gross ? `<cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReason>discount</cbc:AllowanceChargeReason>${A("Amount", l.gross.off)}${A("BaseAmount", l.gross.price)}</cac:AllowanceCharge>` : ""}</cac:Price></cac:InvoiceLine>`).join("\n");
  const prepayXml = prepays.map((p, i) => `  <cac:InvoiceLine><cbc:ID>${lines.length + i + 1}</cbc:ID><cbc:InvoicedQuantity unitCode="PCE">0.00</cbc:InvoicedQuantity>${A("LineExtensionAmount", 0)}<cac:DocumentReference><cbc:ID>${p.id}</cbc:ID><cbc:IssueDate>2026-10-01</cbc:IssueDate><cbc:IssueTime>09:00:00</cbc:IssueTime><cbc:DocumentTypeCode>386</cbc:DocumentTypeCode></cac:DocumentReference><cac:TaxTotal>${A("TaxAmount", 0)}${A("RoundingAmount", 0)}<cac:TaxSubtotal>${A("TaxableAmount", p.taxable)}${A("TaxAmount", p.vat)}${cat("TaxCategory", p.cat, p.pct, true)}</cac:TaxSubtotal></cac:TaxTotal><cac:Item><cbc:Name>Prepayment adjustment</cbc:Name>${cat("ClassifiedTaxCategory", p.cat, p.pct)}</cac:Item><cac:Price>${A("PriceAmount", 0)}</cac:Price></cac:InvoiceLine>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" xmlns:sig="urn:oasis:names:specification:ubl:schema:xsd:CommonSignatureComponents-2" xmlns:sac="urn:oasis:names:specification:ubl:schema:xsd:SignatureAggregateComponents-2" xmlns:sbc="urn:oasis:names:specification:ubl:schema:xsd:SignatureBasicComponents-2">
  <ext:UBLExtensions><ext:UBLExtension><ext:ExtensionURI>urn:oasis:names:specification:ubl:dsig:enveloped:xades</ext:ExtensionURI><ext:ExtensionContent><sig:UBLDocumentSignatures><sac:SignatureInformation><cbc:ID>urn:oasis:names:specification:ubl:signature:1</cbc:ID><sbc:ReferencedSignatureID>urn:oasis:names:specification:ubl:signature:Invoice</sbc:ReferencedSignatureID></sac:SignatureInformation></sig:UBLDocumentSignatures></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>
  <cbc:ProfileID>reporting:1.0</cbc:ProfileID>
  <cbc:ID>INV-7001</cbc:ID>
  <cbc:UUID>6f1a2b3c-0000-4000-8000-000000007001</cbc:UUID>
  <cbc:IssueDate>${date}</cbc:IssueDate>
  <cbc:IssueTime>10:15:00</cbc:IssueTime>
  <cbc:InvoiceTypeCode name="${spec.sub}">${spec.type}</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${cur}</cbc:DocumentCurrencyCode>
  <cbc:TaxCurrencyCode>SAR</cbc:TaxCurrencyCode>${spec.type !== "388" ? `
  <cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>INV-6990</cbc:ID></cac:InvoiceDocumentReference></cac:BillingReference>` : ""}
  <cac:AdditionalDocumentReference><cbc:ID>ICV</cbc:ID><cbc:UUID>7001</cbc:UUID></cac:AdditionalDocumentReference>
  <cac:AdditionalDocumentReference><cbc:ID>PIH</cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference>
  <cac:AdditionalDocumentReference><cbc:ID>QR</cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">${qr}</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference>
  <cac:Signature><cbc:ID>urn:oasis:names:specification:ubl:signature:Invoice</cbc:ID><cbc:SignatureMethod>urn:oasis:names:specification:ubl:dsig:enveloped:xades</cbc:SignatureMethod></cac:Signature>
  <cac:AccountingSupplierParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="CRN">1010101010</cbc:ID></cac:PartyIdentification>${addr("King Fahd Road", "1234", "Al Olaya", "Riyadh", "12345", "SA")}<cac:PartyTaxScheme><cbc:CompanyID>${SELLER_VAT}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme><cac:PartyLegalEntity><cbc:RegistrationName>شركة المثال للتوريد</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>
  ${buyer}
  <cac:Delivery><cbc:ActualDeliveryDate>${spec.summary?.start ?? date}</cbc:ActualDeliveryDate>${spec.summary ? `<cbc:LatestDeliveryDate>${spec.summary.end}</cbc:LatestDeliveryDate>` : ""}</cac:Delivery>${spec.type !== "388" || spec.payment ? `
  <cac:PaymentMeans><cbc:PaymentMeansCode>10</cbc:PaymentMeansCode>${spec.type !== "388" ? "<cbc:InstructionNote>Returned goods</cbc:InstructionNote>" : ""}</cac:PaymentMeans>` : ""}${docAllow ? `
  <cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReason>discount</cbc:AllowanceChargeReason><cbc:MultiplierFactorNumeric>${spec.docAllowPct}</cbc:MultiplierFactorNumeric>${A("Amount", docAllow)}${A("BaseAmount", sBase)}${cat("TaxCategory", "S", 15)}</cac:AllowanceCharge>` : ""}${spec.docCharge ? `
  <cac:AllowanceCharge><cbc:ChargeIndicator>true</cbc:ChargeIndicator><cbc:AllowanceChargeReasonCode>${spec.docCharge.code}</cbc:AllowanceChargeReasonCode><cbc:AllowanceChargeReason>${spec.docCharge.reason}</cbc:AllowanceChargeReason>${A("Amount", charge)}${cat("TaxCategory", "S", 15)}</cac:AllowanceCharge>` : ""}${spec.xrate ? `
  <cac:TaxExchangeRate><cbc:SourceCurrencyCode>${cur}</cbc:SourceCurrencyCode><cbc:TargetCurrencyCode>SAR</cbc:TargetCurrencyCode><cbc:CalculationRate>${spec.xrate}</cbc:CalculationRate></cac:TaxExchangeRate>` : ""}
  <cac:TaxTotal><cbc:TaxAmount currencyID="SAR">${money(sarVat)}</cbc:TaxAmount></cac:TaxTotal>
  <cac:TaxTotal>${A("TaxAmount", vat)}
${subs.map(s => `    <cac:TaxSubtotal>${A("TaxableAmount", s.taxable)}${A("TaxAmount", s.vat)}${cat("TaxCategory", s.cat, s.pct, true)}</cac:TaxSubtotal>`).join("\n")}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>${A("LineExtensionAmount", linesSum)}${A("TaxExclusiveAmount", excl)}${A("TaxInclusiveAmount", incl)}${docAllow ? A("AllowanceTotalAmount", docAllow) : ""}${charge ? A("ChargeTotalAmount", charge) : ""}${A("PrepaidAmount", prepaid)}${A("PayableAmount", payable)}</cac:LegalMonetaryTotal>
${lineXml}${prepayXml ? `\n${prepayXml}` : ""}
</Invoice>
`;
}

const saBuyer = { name: "Example Buyer Co.", vat: "300000000000003", country: "SA", address: true };
const S = (name: string, qty: number, price: number, extra: Partial<Line> = {}): Line => ({ name, qty, price, cat: "S", pct: 15, ...extra });
/** the kinds of invoice; each is right, and each carries its questions (a code we don't hold in full) or none */
export const VARIANTS: Record<string, { spec: Spec; questions: string[] }> = {
  standard: { spec: { type: "388", sub: "0100000", currency: "SAR", buyer: saBuyer, lines: [S("خرسانة جاهزة C40", 1250, 31575, { allowPct: 5 }), S("Pump hire", 300, 120000, { base: 10 })], docAllowPct: 10, reasons: {}, payment: true }, questions: [] },
  simplified: { spec: { type: "388", sub: "0200000", currency: "SAR", buyer: { name: "Walk-in", country: "SA", address: false }, lines: [S("Coffee", 300, 1500)], reasons: {} }, questions: [] },
  credit: { spec: { type: "381", sub: "0100000", currency: "SAR", buyer: saBuyer, lines: [S("Returned pipes", 500, 4999)], reasons: {} }, questions: [] },
  debit: { spec: { type: "383", sub: "0100000", currency: "SAR", buyer: saBuyer, lines: [S("Price adjustment", 100, 25000)], reasons: {} }, questions: [] },
  export: { spec: { type: "388", sub: "0100100", currency: "SAR", buyer: { name: "Example Importer Inc.", country: "US", ids: [["OTH", "US778899"]], address: true }, lines: [{ name: "Steel bars", qty: 2000, price: 41250, cat: "Z", pct: 0 }], reasons: { Z: ["VATEX-SA-32", "Export of goods"] } }, questions: [] },
  exempt: { spec: { type: "388", sub: "0100000", currency: "SAR", buyer: saBuyer, lines: [S("Advisory", 100, 500000), { name: "Loan arrangement", qty: 100, price: 75000, cat: "E", pct: 0 }], reasons: { E: ["VATEX-SA-29", "Financial services mentioned in Article 29 of the VAT Regulations"] } }, questions: [] },
  outOfScope: { spec: { type: "388", sub: "0100000", currency: "SAR", buyer: saBuyer, lines: [S("Service", 100, 100000), { name: "Damages paid", qty: 100, price: 20000, cat: "O", pct: 0 }], reasons: { O: ["VATEX-SA-OOS", "Compensation outside the scope of VAT"] } }, questions: [] },
  prepayment: { spec: { type: "388", sub: "0100000", currency: "SAR", buyer: saBuyer, lines: [S("Final supply", 100, 1000000)], prepay: [{ id: "PP-1", taxable: 200000, cat: "S", pct: 15 }], reasons: {} }, questions: [] },
  summary: { spec: { type: "388", sub: "0200010", currency: "SAR", buyer: { name: "Monthly customer", country: "SA", address: false }, lines: [S("Deliveries, November", 3100, 2500)], summary: { start: "2026-11-01", end: "2026-11-10" }, reasons: {} }, questions: [] },
  usd: { spec: { type: "388", sub: "0100000", currency: "USD", xrate: 3.75, buyer: saBuyer, lines: [S("Software licence", 100, 123457)], reasons: {} }, questions: [] },
  education: { spec: { type: "388", sub: "0200000", currency: "SAR", buyer: { name: "Example Parent", country: "SA", ids: [["NAT", "1048293756"]], address: false }, lines: [{ name: "School fees", qty: 100, price: 1500000, cat: "Z", pct: 0 }], reasons: { Z: ["VATEX-SA-EDU", "Private education to citizen"] } }, questions: [] },
  medicine: { spec: { type: "388", sub: "0100000", currency: "SAR", buyer: saBuyer, lines: [S("Clinic furniture", 100, 200000), { name: "Insulin pens", qty: 1000, price: 3000, cat: "Z", pct: 0 }], reasons: { Z: ["VATEX-SA-35", "Medicines and medical equipment"] } }, questions: [] },
  prepaymentZero: { spec: { type: "388", sub: "0100100", currency: "SAR", buyer: { name: "Example Importer Inc.", country: "US", ids: [["OTH", "US778899"]], address: true }, lines: [{ name: "Steel coils", qty: 100, price: 900000, cat: "Z", pct: 0 }], prepay: [{ id: "PP-7", taxable: 300000, cat: "Z", pct: 0 }], reasons: { Z: ["VATEX-SA-32", "Export of goods"] } }, questions: [] },
  charge: { spec: { type: "388", sub: "0100000", currency: "SAR", buyer: saBuyer, lines: [S("Cement", 1000, 2300), S("Blocks", 2000, 350, { charge: { pct: 10, code: "SAA", reason: "Packing" } })], docCharge: { amount: 15000, code: "FC", reason: "Freight" }, reasons: {} }, questions: [] },
  grossPrice: { spec: { type: "388", sub: "0100000", currency: "SAR", buyer: saBuyer, lines: [S("Tiles", 4000, 4500, { gross: { price: 5000, off: 500 } })], reasons: {} }, questions: [] },
};

const swap = (from: string | RegExp, to: string | ((m: string, ...g: string[]) => string)) => (x: string) => { const y = typeof to === "string" ? x.replace(from, to) : x.replace(from, to as (m: string, ...g: unknown[]) => string); if (y === x) throw new Error(`edit did not apply: ${from}`); return y; };
const drop = (re: RegExp) => swap(re, "");
const spec = (v: string, f: (s: Spec) => void) => { const s = structuredClone(VARIANTS[v].spec); f(s); return s; };
/** One edit per rule; each breaks that rule alone (gate: the file is named as breaking the standard). */
/** broken files whose fault UBL 2.1's layer refuses first (a required field missing, or a value in the wrong data type); COVERAGE.md lists them */
export const UBL_FIRST = ["BR-31", "BR-36", "BR-41", "BR-43", "BR-46", "BR-49", "BR-55", "BR-KSA-52", "BR-KSA-70", "BR-KSA-DEC-01", "BR-KSA-F-01", "BR-KSA-F-02", "BR-KSA-F-05"];
export type Case = { rule: string; variant: string; level: "fault" | "question" | "gate"; edit?: (xml: string) => string; spec?: Spec; note?: string };
export const CASES: Case[] = [
  // the first gate: what the arithmetic and the month rest on
  { rule: "BR-02", variant: "standard", level: "gate", edit: swap(/<cbc:ID>INV-7001<\/cbc:ID>/, "") },
  { rule: "BR-03", variant: "standard", level: "gate", edit: drop(/<cbc:IssueDate>[^<]+<\/cbc:IssueDate>/) },
  { rule: "BR-04", variant: "standard", level: "gate", edit: drop(/<cbc:InvoiceTypeCode[^>]*>[^<]+<\/cbc:InvoiceTypeCode>/) },
  { rule: "BR-KSA-05", variant: "standard", level: "gate", edit: swap(">388</cbc:InvoiceTypeCode>", ">380</cbc:InvoiceTypeCode>") },
  { rule: "BR-CL-01", variant: "standard", level: "gate", edit: swap(">388</cbc:InvoiceTypeCode>", ">999</cbc:InvoiceTypeCode>") },
  { rule: "BR-KSA-06", variant: "standard", level: "gate", edit: swap('name="0100000"', 'name="0300000"') },
  { rule: "BR-05", variant: "standard", level: "gate", edit: drop(/<cbc:DocumentCurrencyCode>[^<]+<\/cbc:DocumentCurrencyCode>/) },
  { rule: "BR-KSA-39", variant: "standard", level: "gate", edit: drop(/<cac:PartyTaxScheme><cbc:CompanyID>311111111111113<\/cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT<\/cbc:ID><\/cac:TaxScheme><\/cac:PartyTaxScheme>/) },
  { rule: "BR-16", variant: "simplified", level: "gate", edit: drop(/\s*<cac:InvoiceLine>[\s\S]*?<\/cac:InvoiceLine>/) },
  { rule: "BR-22", variant: "simplified", level: "gate", edit: drop(/<cbc:InvoicedQuantity[^>]*>[^<]+<\/cbc:InvoicedQuantity>/) },
  { rule: "BR-24", variant: "simplified", level: "gate", edit: drop(/(?<=<cbc:InvoicedQuantity[^>]*>[^<]+<\/cbc:InvoicedQuantity>)<cbc:LineExtensionAmount[^>]*>[^<]+<\/cbc:LineExtensionAmount>/) },
  { rule: "BR-26", variant: "simplified", level: "gate", edit: drop(/<cbc:PriceAmount[^>]*>[^<]+<\/cbc:PriceAmount>/) },
  { rule: "BR-CO-04", variant: "simplified", level: "gate", edit: drop(/<cac:ClassifiedTaxCategory>[\s\S]*?<\/cac:ClassifiedTaxCategory>/) },
  { rule: "BR-CO-18", variant: "simplified", level: "gate", edit: drop(/<cac:TaxSubtotal>[\s\S]*?<\/cac:TaxSubtotal>/) },
  { rule: "BR-13", variant: "simplified", level: "gate", edit: drop(/<cbc:TaxExclusiveAmount[^>]*>[^<]+<\/cbc:TaxExclusiveAmount>/) },
  { rule: "BR-14", variant: "simplified", level: "gate", edit: drop(/<cbc:TaxInclusiveAmount[^>]*>[^<]+<\/cbc:TaxInclusiveAmount>/) },
  { rule: "BR-15", variant: "simplified", level: "gate", edit: drop(/<cbc:PayableAmount[^>]*>[^<]+<\/cbc:PayableAmount>/) },
  // the arithmetic
  { rule: "BR-KSA-EN16931-11", variant: "standard", level: "fault", edit: swap(/(<cac:InvoiceLine><cbc:ID>2<\/cbc:ID><cbc:InvoicedQuantity[^>]*>[^<]+<\/cbc:InvoicedQuantity><cbc:LineExtensionAmount currencyID="SAR">)(\d+)/, "$1999") },
  { rule: "CALC-LINE-VAT", variant: "simplified", level: "fault", edit: x => swap(/6\.75(<\/cbc:TaxAmount><cbc:RoundingAmount currencyID="SAR">)51\.75/, "7.75$152.75")(x) },
  { rule: "BR-KSA-51", variant: "simplified", level: "fault", edit: swap(/(<cbc:RoundingAmount currencyID="SAR">)51\.75/, "$152.75") },
  { rule: "BR-CO-10", variant: "simplified", level: "fault", edit: swap(/(<cac:LegalMonetaryTotal><cbc:LineExtensionAmount currencyID="SAR">)45\.00/, "$146.00") },
  { rule: "BR-CO-11", variant: "standard", level: "fault", edit: swap(/(<cbc:AllowanceTotalAmount currencyID="SAR">)(\d+)/, "$11") },
  { rule: "BR-CO-12", variant: "charge", level: "fault", edit: swap(/(<cbc:ChargeTotalAmount currencyID="SAR">)150\.00/, "$1151.00") },
  { rule: "BR-KSA-EN16931-03", variant: "standard", level: "fault", edit: swap(/(<cbc:MultiplierFactorNumeric>)10(<\/cbc:MultiplierFactorNumeric>)/, "$111$2") },
  { rule: "BR-CO-13", variant: "simplified", level: "fault", edit: swap(/(<cbc:TaxExclusiveAmount currencyID="SAR">)45\.00/, "$146.00") },
  { rule: "BR-S-08", variant: "simplified", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">)45\.00/, "$146.00") },
  { rule: "BR-Z-08", variant: "export", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">)8250\.00/, "$18251.00") },
  { rule: "BR-E-08", variant: "exempt", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">)750\.00/, "$1751.00") },
  { rule: "BR-O-08", variant: "outOfScope", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">)200\.00/, "$1201.00") },
  { rule: "BR-CO-17", variant: "medicine", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">300\.00<\/cbc:TaxableAmount><cbc:TaxAmount currencyID="SAR">)0\.00/, "$10.50") },
  { rule: "BR-S-09", variant: "simplified", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">45\.00<\/cbc:TaxableAmount><cbc:TaxAmount currencyID="SAR">)6\.75/, "$16.85") },
  { rule: "BR-CO-14", variant: "simplified", level: "fault", edit: swap(/(<cac:TaxTotal><cbc:TaxAmount currencyID="SAR">6\.75<\/cbc:TaxAmount>\n)/, "<cac:TaxTotal><cbc:TaxAmount currencyID=\"SAR\">6.85</cbc:TaxAmount>\n") },
  { rule: "BR-CO-15", variant: "simplified", level: "fault", edit: swap(/(<cbc:TaxInclusiveAmount currencyID="SAR">)51\.75/, "$151.76") },
  { rule: "BR-CO-16", variant: "simplified", level: "fault", edit: swap(/(<cbc:PayableAmount currencyID="SAR">)51\.75/, "$152.75") },
  { rule: "BR-Z-01", variant: "medicine", level: "fault", edit: drop(/\s*<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">300\.00[\s\S]*?<\/cac:TaxSubtotal>/), note: "the zero-rated breakdown left out" },
  { rule: "BR-E-01", variant: "exempt", level: "fault", edit: drop(/\s*<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">750\.00[\s\S]*?<\/cac:TaxSubtotal>/) },
  { rule: "BR-O-01", variant: "outOfScope", level: "fault", edit: drop(/\s*<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">200\.00[\s\S]*?<\/cac:TaxSubtotal>/) },
  { rule: "QR-CONTENT", variant: "simplified", level: "fault", edit: x => x.replace(/(<cbc:ID>QR<\/cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject[^>]*>)[^<]+/, (_m, a: string) => a + tlv([[1, "شركة المثال للتوريد"], [2, SELLER_VAT], [3, "2026-11-10T10:15:00"], [4, "52.75"], [5, "6.75"]])) },
  { rule: "BR-KSA-40", variant: "simplified", level: "fault", edit: swap(/311111111111113<\/cbc:CompanyID>/, "31111111111111</cbc:CompanyID>"), note: "a short seller VAT number: the QR's no longer matches either" },
  // coordinator 2026-12-24, the four that got through: an exempt or zero-rated line above 0%, a standard line not at 15%, two VAT totals that disagree, the buyer's VAT number form
  { rule: "BR-E-05", variant: "exempt", level: "fault", spec: spec("exempt", s => { s.lines[1].pct = 15; }) },
  { rule: "BR-Z-05", variant: "export", level: "fault", spec: spec("export", s => { s.lines[0].pct = 5; }) },
  { rule: "VAT-LAW-15", variant: "simplified", level: "question", spec: spec("simplified", s => { s.lines[0].pct = 5; }), note: "5% on a standard-rated line: ZATCA's validator takes it, the VAT law only for 2020's transitional supplies" },
  { rule: "BR-KSA-84", variant: "simplified", level: "fault", spec: spec("simplified", s => { s.lines[0].pct = 10; }) },
  { rule: "BR-S-05", variant: "simplified", level: "fault", spec: spec("simplified", s => { s.lines[0].pct = 0; }) },
  { rule: "BR-53", variant: "simplified", level: "fault", edit: swap(/<cac:TaxTotal><cbc:TaxAmount currencyID="SAR">6\.75<\/cbc:TaxAmount><\/cac:TaxTotal>/, '<cac:TaxTotal><cbc:TaxAmount currencyID="SAR">7.75</cbc:TaxAmount></cac:TaxTotal>'), note: "the VAT total without a breakdown says 7.75, the one with it 6.75" },
  { rule: "BR-KSA-44", variant: "standard", level: "fault", edit: swap("<cbc:CompanyID>300000000000003</cbc:CompanyID>", "<cbc:CompanyID>30000000000003</cbc:CompanyID>") },
  // the rest of the rules, one by one
  { rule: "BR-KSA-EN16931-01", variant: "simplified", level: "fault", edit: swap("reporting:1.0", "reporting:2.0") },
  { rule: "BR-KSA-03", variant: "simplified", level: "fault", edit: swap("6f1a2b3c-0000", "6f1a2b3c_0000") },
  { rule: "BR-KSA-04", variant: "simplified", level: "fault", edit: x => x.replace(/<cbc:IssueDate>2026-11-10/, "<cbc:IssueDate>2027-01-10") },
  { rule: "BR-KSA-70", variant: "simplified", level: "fault", edit: swap("<cbc:IssueTime>10:15:00</cbc:IssueTime>", "<cbc:IssueTime>10:15</cbc:IssueTime>") },
  { rule: "BR-KSA-07", variant: "export", level: "fault", edit: swap('name="0100100"', 'name="0100101"') },
  { rule: "BR-KSA-31", variant: "simplified", level: "fault", edit: swap('name="0200000"', 'name="0200100"') },
  { rule: "BR-KSA-68", variant: "simplified", level: "fault", edit: drop(/\s*<cbc:TaxCurrencyCode>SAR<\/cbc:TaxCurrencyCode>/) },
  { rule: "BR-KSA-EN16931-02", variant: "simplified", level: "fault", edit: swap("<cbc:TaxCurrencyCode>SAR</cbc:TaxCurrencyCode>", "<cbc:TaxCurrencyCode>USD</cbc:TaxCurrencyCode>") },
  { rule: "BR-CL-04", variant: "simplified", level: "fault", edit: x => x.replace("<cbc:DocumentCurrencyCode>SAR", "<cbc:DocumentCurrencyCode>SRX").replace(/currencyID="SAR"/g, 'currencyID="SRX"'), note: "a currency that is no ISO 4217 code" },
  { rule: "BR-CL-03", variant: "simplified", level: "fault", edit: swap('<cbc:PriceAmount currencyID="SAR">', '<cbc:PriceAmount currencyID="XQZ">') },
  { rule: "BR-KSA-CL-02", variant: "simplified", level: "fault", edit: swap('<cbc:PriceAmount currencyID="SAR">', '<cbc:PriceAmount currencyID="USD">') },
  { rule: "BR-KSA-33", variant: "simplified", level: "fault", edit: drop(/\s*<cac:AdditionalDocumentReference><cbc:ID>ICV<\/cbc:ID>[\s\S]*?<\/cac:AdditionalDocumentReference>/) },
  { rule: "BR-KSA-34", variant: "simplified", level: "fault", edit: swap("<cbc:UUID>7001</cbc:UUID>", "<cbc:UUID>7O01</cbc:UUID>") },
  { rule: "BR-KSA-61", variant: "simplified", level: "fault", edit: drop(/\s*<cac:AdditionalDocumentReference><cbc:ID>PIH<\/cbc:ID>[\s\S]*?<\/cac:AdditionalDocumentReference>/) },
  { rule: "BR-KSA-26", variant: "simplified", level: "fault", edit: swap(/(<cbc:ID>PIH<\/cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject[^>]*>)[^<]+/, "$1not base64!") },
  { rule: "BR-KSA-27", variant: "simplified", level: "fault", edit: drop(/\s*<cac:AdditionalDocumentReference><cbc:ID>QR<\/cbc:ID>[\s\S]*?<\/cac:AdditionalDocumentReference>/) },
  { rule: "BR-KSA-60", variant: "simplified", level: "fault", edit: x => drop(/\s*<cac:Signature>[\s\S]*?<\/cac:Signature>/)(drop(/\s*<ext:UBLExtensions>[\s\S]*?<\/ext:UBLExtensions>/)(x)) },
  { rule: "BR-KSA-28", variant: "simplified", level: "fault", edit: swap("<cbc:ID>urn:oasis:names:specification:ubl:signature:1</cbc:ID>", "<cbc:ID>urn:example:signature</cbc:ID>") },
  { rule: "BR-KSA-29", variant: "simplified", level: "fault", edit: swap("<sbc:ReferencedSignatureID>urn:oasis:names:specification:ubl:signature:Invoice", "<sbc:ReferencedSignatureID>urn:example:Invoice") },
  { rule: "BR-KSA-30", variant: "simplified", level: "fault", edit: swap("<cbc:SignatureMethod>urn:oasis:names:specification:ubl:dsig:enveloped:xades", "<cbc:SignatureMethod>urn:example:rsa") },
  { rule: "BR-KSA-CL-03", variant: "simplified", level: "fault", edit: swap(/(<cbc:ID>PIH<\/cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode=")text\/plain/, "$1application/x-unknown") },
  { rule: "BR-06", variant: "simplified", level: "fault", edit: drop(/<cac:PartyLegalEntity><cbc:RegistrationName>شركة المثال للتوريد<\/cbc:RegistrationName><\/cac:PartyLegalEntity>/) },
  { rule: "BR-08", variant: "simplified", level: "fault", edit: drop(/<cac:PostalAddress><cbc:StreetName>King Fahd Road[\s\S]*?<\/cac:PostalAddress>/) },
  { rule: "BR-09", variant: "simplified", level: "fault", edit: swap("<cbc:PostalZone>12345</cbc:PostalZone><cac:Country><cbc:IdentificationCode>SA</cbc:IdentificationCode></cac:Country>", "<cbc:PostalZone>12345</cbc:PostalZone>") },
  { rule: "BR-CL-14", variant: "simplified", level: "fault", edit: swap("<cbc:PostalZone>12345</cbc:PostalZone><cac:Country><cbc:IdentificationCode>SA", "<cbc:PostalZone>12345</cbc:PostalZone><cac:Country><cbc:IdentificationCode>QQ") },
  { rule: "BR-KSA-09", variant: "simplified", level: "fault", edit: swap("<cbc:CitySubdivisionName>Al Olaya</cbc:CitySubdivisionName>", "") },
  { rule: "BR-KSA-37", variant: "simplified", level: "fault", edit: swap("<cbc:BuildingNumber>1234</cbc:BuildingNumber>", "<cbc:BuildingNumber>12345</cbc:BuildingNumber>") },
  { rule: "BR-KSA-66", variant: "simplified", level: "fault", edit: swap("<cbc:PostalZone>12345</cbc:PostalZone>", "<cbc:PostalZone>1234</cbc:PostalZone>") },
  { rule: "BR-KSA-08", variant: "simplified", level: "fault", edit: swap('<cbc:ID schemeID="CRN">1010101010</cbc:ID>', '<cbc:ID schemeID="CRN">1010-101010</cbc:ID>') },
  { rule: "BR-KSA-42", variant: "standard", level: "fault", edit: drop(/<cac:PartyLegalEntity><cbc:RegistrationName>Example Buyer Co\.<\/cbc:RegistrationName><\/cac:PartyLegalEntity>/) },
  { rule: "BR-KSA-71", variant: "summary", level: "fault", edit: drop(/<cac:PartyLegalEntity><cbc:RegistrationName>Monthly customer<\/cbc:RegistrationName><\/cac:PartyLegalEntity>/) },
  { rule: "BR-10", variant: "standard", level: "fault", edit: drop(/<cac:PostalAddress><cbc:StreetName>Prince Sultan Street[\s\S]*?<\/cac:PostalAddress>/) },
  { rule: "BR-KSA-10", variant: "export", level: "fault", edit: swap("<cbc:CityName>Boston</cbc:CityName>", "") },
  { rule: "BR-KSA-63", variant: "standard", level: "fault", edit: swap("<cbc:CitySubdivisionName>Al Rawdah</cbc:CitySubdivisionName>", "") },
  { rule: "BR-KSA-67", variant: "standard", level: "fault", edit: swap("<cbc:PostalZone>23456</cbc:PostalZone>", "<cbc:PostalZone>2345</cbc:PostalZone>") },
  { rule: "BR-KSA-46", variant: "export", level: "fault", spec: spec("export", s => { s.buyer!.vat = "300000000000003"; }) },
  { rule: "BR-KSA-81", variant: "export", level: "fault", spec: spec("export", s => { s.buyer!.ids = []; }) },
  { rule: "BR-KSA-14", variant: "export", level: "fault", spec: spec("export", s => { s.buyer!.ids = [["OTH", "US-778899"]]; }) },
  { rule: "BR-KSA-15", variant: "standard", level: "fault", edit: drop(/\s*<cac:Delivery>[\s\S]*?<\/cac:Delivery>/) },
  { rule: "BR-KSA-35", variant: "summary", level: "fault", edit: swap("<cbc:ActualDeliveryDate>2026-11-01</cbc:ActualDeliveryDate>", "") },
  { rule: "BR-KSA-36", variant: "summary", level: "fault", edit: swap("<cbc:LatestDeliveryDate>2026-11-10</cbc:LatestDeliveryDate>", "<cbc:LatestDeliveryDate>2026-10-20</cbc:LatestDeliveryDate>") },
  { rule: "BR-KSA-72", variant: "summary", level: "fault", edit: swap("<cbc:LatestDeliveryDate>2026-11-10</cbc:LatestDeliveryDate>", "") },
  { rule: "BR-KSA-F-01", variant: "standard", level: "fault", edit: swap("<cbc:ActualDeliveryDate>2026-11-10", "<cbc:ActualDeliveryDate>10/11/2026") },
  { rule: "BR-KSA-56", variant: "credit", level: "fault", edit: drop(/\s*<cac:BillingReference>[\s\S]*?<\/cac:BillingReference>/) },
  { rule: "BR-55", variant: "credit", level: "fault", edit: swap("<cac:InvoiceDocumentReference><cbc:ID>INV-6990</cbc:ID></cac:InvoiceDocumentReference>", "<cac:InvoiceDocumentReference></cac:InvoiceDocumentReference>") },
  { rule: "BR-KSA-17", variant: "debit", level: "fault", edit: swap("<cbc:InstructionNote>Returned goods</cbc:InstructionNote>", "") },
  { rule: "BR-49", variant: "standard", level: "fault", edit: swap("<cbc:PaymentMeansCode>10</cbc:PaymentMeansCode>", "") },
  { rule: "BR-KSA-16", variant: "standard", level: "fault", edit: swap("<cbc:PaymentMeansCode>10</cbc:PaymentMeansCode>", "<cbc:PaymentMeansCode>69</cbc:PaymentMeansCode>") },
  { rule: "BR-KSA-EN16931-08", variant: "simplified", level: "fault", edit: swap(/(\s*<cac:TaxTotal><cbc:TaxAmount currencyID="SAR">6\.75<\/cbc:TaxAmount>\n[\s\S]*?<\/cac:TaxTotal>)/, "$1$1") },
  { rule: "BR-KSA-EN16931-09", variant: "simplified", level: "fault", edit: swap(/(\s*<cac:TaxTotal><cbc:TaxAmount currencyID="SAR">6\.75<\/cbc:TaxAmount><\/cac:TaxTotal>)/, "$1$1") },
  { rule: "BR-DEC-09", variant: "simplified", level: "fault", edit: swap(/(<cac:LegalMonetaryTotal><cbc:LineExtensionAmount currencyID="SAR">)45\.00/, "$145.000") },
  { rule: "BR-DEC-12", variant: "simplified", level: "fault", edit: swap(/(<cbc:TaxExclusiveAmount currencyID="SAR">)45\.00/, "$145.000") },
  { rule: "BR-DEC-14", variant: "simplified", level: "fault", edit: swap(/(<cbc:TaxInclusiveAmount currencyID="SAR">)51\.75/, "$151.750") },
  { rule: "BR-DEC-16", variant: "simplified", level: "fault", edit: swap(/(<cbc:PrepaidAmount currencyID="SAR">)0\.00/, "$10.000") },
  { rule: "BR-DEC-18", variant: "simplified", level: "fault", edit: swap(/(<cbc:PayableAmount currencyID="SAR">)51\.75/, "$151.750") },
  { rule: "BR-DEC-19", variant: "simplified", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">)45\.00/, "$145.000") },
  { rule: "BR-DEC-20", variant: "simplified", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">45\.00<\/cbc:TaxableAmount><cbc:TaxAmount currencyID="SAR">)6\.75/, "$16.750") },
  { rule: "BR-DEC-13", variant: "simplified", level: "fault", edit: swap(/(<cac:TaxTotal><cbc:TaxAmount currencyID="SAR">)6\.75(<\/cbc:TaxAmount>\n)/, "$16.750$2") },
  { rule: "BR-DEC-15", variant: "simplified", level: "fault", edit: swap(/(<cac:TaxTotal><cbc:TaxAmount currencyID="SAR">)6\.75(<\/cbc:TaxAmount><\/cac:TaxTotal>)/, "$16.750$2") },
  { rule: "BR-DEC-23", variant: "simplified", level: "fault", edit: swap(/(<\/cbc:InvoicedQuantity><cbc:LineExtensionAmount currencyID="SAR">)45\.00/, "$145.000") },
  { rule: "BR-KSA-DEC-03", variant: "simplified", level: "fault", edit: swap(/6\.75(<\/cbc:TaxAmount><cbc:RoundingAmount)/, "6.750$1") },
  { rule: "BR-KSA-DEC-04", variant: "simplified", level: "fault", edit: swap(/(<cbc:RoundingAmount currencyID="SAR">)51\.75/, "$151.750") },
  { rule: "BR-DEC-01", variant: "standard", level: "fault", edit: swap(/(<\/cbc:MultiplierFactorNumeric><cbc:Amount currencyID="SAR">)(\d+)\.(\d\d)(<\/cbc:Amount><cbc:BaseAmount currencyID="SAR">\d+\.\d\d<\/cbc:BaseAmount><cac:TaxCategory>)/, "$1$2.$30$4") },
  { rule: "BR-DEC-02", variant: "standard", level: "fault", edit: swap(/(<cbc:BaseAmount currencyID="SAR">)(\d+)\.(\d\d)(<\/cbc:BaseAmount><cac:TaxCategory>)/, "$1$2.$30$4") },
  { rule: "BR-DEC-24", variant: "standard", level: "fault", edit: swap(/(<cac:InvoiceLine>[\s\S]*?<cbc:MultiplierFactorNumeric>5<\/cbc:MultiplierFactorNumeric><cbc:Amount currencyID="SAR">)(\d+)\.(\d\d)/, "$1$2.$30") },
  { rule: "BR-DEC-25", variant: "standard", level: "fault", edit: swap(/(<cac:InvoiceLine>[\s\S]*?<cbc:MultiplierFactorNumeric>5<\/cbc:MultiplierFactorNumeric><cbc:Amount currencyID="SAR">\d+\.\d\d<\/cbc:Amount><cbc:BaseAmount currencyID="SAR">)(\d+)\.(\d\d)/, "$1$2.$30") },
  { rule: "BR-DEC-10", variant: "standard", level: "fault", edit: swap(/(<cbc:AllowanceTotalAmount currencyID="SAR">)(\d+)\.(\d\d)/, "$1$2.$30") },
  { rule: "BR-DEC-11", variant: "charge", level: "fault", edit: swap(/(<cbc:ChargeTotalAmount currencyID="SAR">)150\.00/, "$1150.000") },
  { rule: "BR-DEC-05", variant: "charge", level: "fault", edit: swap(/(<cbc:AllowanceChargeReason>Freight<\/cbc:AllowanceChargeReason><cbc:Amount currencyID="SAR">)150\.00/, "$1150.000") },
  { rule: "BR-KSA-DEC-02", variant: "simplified", level: "fault", edit: swap("<cbc:Percent>15.00</cbc:Percent>", "<cbc:Percent>15.000</cbc:Percent>") },
  { rule: "BR-KSA-DEC-01", variant: "standard", level: "fault", edit: swap("<cbc:MultiplierFactorNumeric>10</cbc:MultiplierFactorNumeric>", "<cbc:MultiplierFactorNumeric>10%</cbc:MultiplierFactorNumeric>") },
  { rule: "BR-KSA-F-02", variant: "standard", level: "fault", edit: swap(/(<cac:AllowanceCharge><cbc:ChargeIndicator>)false(<\/cbc:ChargeIndicator><cbc:AllowanceChargeReason>discount<\/cbc:AllowanceChargeReason><cbc:MultiplierFactorNumeric>10)/, "$1FALSE$2") },
  { rule: "BR-KSA-18", variant: "simplified", level: "fault", edit: x => x.replace(/<cbc:ID>S<\/cbc:ID>/g, "<cbc:ID>AE</cbc:ID>") },
  { rule: "BR-S-06", variant: "standard", level: "fault", edit: swap(/(<cbc:BaseAmount currencyID="SAR">\d+\.\d\d<\/cbc:BaseAmount><cac:TaxCategory><cbc:ID>S<\/cbc:ID><cbc:Percent>)15\.00/, "$10.00") },
  { rule: "BR-S-07", variant: "charge", level: "fault", edit: swap(/(<cbc:AllowanceChargeReason>Freight<\/cbc:AllowanceChargeReason><cbc:Amount currencyID="SAR">150\.00<\/cbc:Amount><cac:TaxCategory><cbc:ID>S<\/cbc:ID><cbc:Percent>)15\.00/, "$10.00") },
  { rule: "BR-KSA-11", variant: "outOfScope", level: "fault", edit: swap(/(<cbc:Name>Damages paid<\/cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>O<\/cbc:ID><cbc:Percent>)0\.00/, "$115.00") },
  { rule: "BR-48", variant: "exempt", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">750\.00<\/cbc:TaxableAmount><cbc:TaxAmount currencyID="SAR">0\.00<\/cbc:TaxAmount><cac:TaxCategory><cbc:ID>E<\/cbc:ID>)<cbc:Percent>0\.00<\/cbc:Percent>/, "$1"), note: "an exempt breakdown with no rate (a line with none is held at the gate)" },
  { rule: "BR-KSA-EN16931-06", variant: "simplified", level: "fault", edit: swap(/(<cbc:PriceAmount currencyID="SAR">15\.00<\/cbc:PriceAmount>)/, '$1<cac:AllowanceCharge><cbc:ChargeIndicator>true</cbc:ChargeIndicator><cbc:AllowanceChargeReason>discount</cbc:AllowanceChargeReason><cbc:Amount currencyID="SAR">1.00</cbc:Amount><cbc:BaseAmount currencyID="SAR">16.00</cbc:BaseAmount></cac:AllowanceCharge>') },
  { rule: "BR-Z-09", variant: "export", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">8250\.00<\/cbc:TaxableAmount><cbc:TaxAmount currencyID="SAR">)0\.00/, "$11.00") },
  { rule: "BR-E-09", variant: "exempt", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">750\.00<\/cbc:TaxableAmount><cbc:TaxAmount currencyID="SAR">)0\.00/, "$11.00") },
  { rule: "BR-O-09", variant: "outOfScope", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">200\.00<\/cbc:TaxableAmount><cbc:TaxAmount currencyID="SAR">)0\.00/, "$11.00") },
  { rule: "BR-S-10", variant: "simplified", level: "fault", edit: swap(/(<cac:TaxSubtotal>(?:(?!<\/cac:TaxSubtotal>)[\s\S])*?<cbc:Percent>15\.00<\/cbc:Percent>)/, "$1<cbc:TaxExemptionReasonCode>VATEX-SA-29</cbc:TaxExemptionReasonCode>") },
  { rule: "BR-KSA-23", variant: "exempt", level: "fault", edit: swap("<cbc:TaxExemptionReasonCode>VATEX-SA-29</cbc:TaxExemptionReasonCode>", "") },
  { rule: "BR-KSA-24", variant: "outOfScope", level: "fault", edit: swap("<cbc:TaxExemptionReasonCode>VATEX-SA-OOS</cbc:TaxExemptionReasonCode>", "") },
  { rule: "BR-KSA-69", variant: "export", level: "fault", edit: swap("<cbc:TaxExemptionReasonCode>VATEX-SA-32</cbc:TaxExemptionReasonCode>", "") },
  { rule: "BR-KSA-CL-04", variant: "export", level: "fault", edit: swap("VATEX-SA-32</cbc:TaxExemptionReasonCode>", "VATEX-SA-30</cbc:TaxExemptionReasonCode>"), note: "a code of the exempt category on a zero-rated breakdown" },
  { rule: "BR-KSA-83", variant: "export", level: "fault", edit: swap("<cbc:TaxExemptionReason>Export of goods</cbc:TaxExemptionReason>", "") },
  // the published standard is stricter than ZATCA's validation file here (quality, 2026-12-25): asked, never passed over
  { rule: "BR-KSA-83", variant: "export", level: "question", edit: swap("<cbc:TaxExemptionReason>Export of goods</cbc:TaxExemptionReason>", "<cbc:TaxExemptionReason>Export of services</cbc:TaxExemptionReason>"), note: "another code's text" },
  { rule: "BR-KSA-83", variant: "export", level: "question", edit: swap("<cbc:TaxExemptionReason>Export of goods</cbc:TaxExemptionReason>", "<cbc:TaxExemptionReason>Zero rated</cbc:TaxExemptionReason>"), note: "a text not on the list" },
  { rule: "BR-KSA-26", variant: "simplified", level: "question", edit: swap(/(<cbc:ID>PIH<\/cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject[^>]*>)[^<]+/, "$1QUJDRA=="), note: "base64 of 4 bytes, not a SHA-256 hash" },
  { rule: "BR-KSA-25", variant: "education", level: "fault", edit: drop(/<cac:PartyLegalEntity><cbc:RegistrationName>Example Parent<\/cbc:RegistrationName><\/cac:PartyLegalEntity>/) },
  { rule: "BR-KSA-49", variant: "education", level: "fault", spec: spec("education", s => { s.buyer!.ids = [["PAS", "P1234567"]]; }) },
  { rule: "BR-O-13", variant: "outOfScope", level: "fault", spec: spec("outOfScope", s => { s.docAllowPct = 5; }) },
  { rule: "BR-21", variant: "simplified", level: "fault", edit: swap("<cac:InvoiceLine><cbc:ID>1</cbc:ID>", "<cac:InvoiceLine>") },
  { rule: "BR-25", variant: "simplified", level: "fault", edit: swap("<cbc:Name>Coffee</cbc:Name>", "") },
  { rule: "BR-KSA-52", variant: "standard", level: "fault", edit: swap(/(<cac:InvoiceLine><cbc:ID>1<\/cbc:ID>[\s\S]*?<cac:TaxTotal>)<cbc:TaxAmount currencyID="SAR">[^<]+<\/cbc:TaxAmount>/, "$1") },
  { rule: "BR-KSA-53", variant: "standard", level: "fault", edit: swap(/(<cac:InvoiceLine><cbc:ID>1<\/cbc:ID>[\s\S]*?)<cbc:RoundingAmount currencyID="SAR">[^<]+<\/cbc:RoundingAmount>/, "$1") },
  { rule: "BR-41", variant: "standard", level: "fault", edit: swap(/(<cbc:MultiplierFactorNumeric>5<\/cbc:MultiplierFactorNumeric>)<cbc:Amount currencyID="SAR">[^<]+<\/cbc:Amount>/, "$1") },
  { rule: "BR-KSA-EN16931-04", variant: "standard", level: "fault", edit: swap(/(<cbc:MultiplierFactorNumeric>5<\/cbc:MultiplierFactorNumeric><cbc:Amount currencyID="SAR">[^<]+<\/cbc:Amount>)<cbc:BaseAmount currencyID="SAR">[^<]+<\/cbc:BaseAmount>/, "$1") },
  { rule: "BR-KSA-EN16931-05", variant: "standard", level: "fault", edit: swap("<cbc:MultiplierFactorNumeric>5</cbc:MultiplierFactorNumeric>", "") },
  { rule: "BR-KSA-EN16931-12", variant: "standard", level: "fault", edit: swap('<cbc:BaseQuantity unitCode="PCE">10</cbc:BaseQuantity>', '<cbc:BaseQuantity unitCode="PCE">0</cbc:BaseQuantity>') },
  { rule: "BR-KSA-EN16931-07", variant: "grossPrice", level: "fault", edit: swap(/(<cbc:Amount currencyID="SAR">5\.00<\/cbc:Amount><cbc:BaseAmount currencyID="SAR">)50\.00/, "$151.00") },
  { rule: "BR-KSA-73", variant: "prepayment", level: "fault", edit: x => drop(/\s*<cac:InvoiceLine><cbc:ID>2<\/cbc:ID>[\s\S]*?<\/cac:InvoiceLine>/)(x) },
  { rule: "BR-KSA-74", variant: "prepayment", level: "fault", edit: swap("<cbc:DocumentTypeCode>386</cbc:DocumentTypeCode>", "<cbc:DocumentTypeCode>388</cbc:DocumentTypeCode>") },
  { rule: "BR-KSA-75", variant: "prepayment", level: "fault", edit: swap("<cbc:IssueTime>09:00:00</cbc:IssueTime>", "") },
  { rule: "BR-KSA-76", variant: "prepayment", level: "fault", spec: spec("prepayment", s => { s.prepay![0].cat = "Z"; s.prepay![0].pct = 15; }) },
  { rule: "BR-KSA-77", variant: "prepayment", level: "fault", spec: spec("prepayment", s => { s.prepay![0].cat = "E"; s.prepay![0].pct = 5; }) },
  { rule: "BR-KSA-78", variant: "prepayment", level: "fault", spec: spec("prepayment", s => { s.prepay![0].cat = "O"; s.prepay![0].pct = 5; }) },
  { rule: "BR-KSA-79", variant: "prepayment", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">2000\.00<\/cbc:TaxableAmount><cbc:TaxAmount currencyID="SAR">)300\.00/, "$1310.00") },
  { rule: "BR-KSA-80", variant: "prepayment", level: "fault", edit: x => x.replace(/(<cbc:PrepaidAmount currencyID="SAR">)2300\.00/, "$12400.00").replace(/(<cbc:PayableAmount currencyID="SAR">)(\d+)\.00/, (_m, a: string, n: string) => `${a}${Number(n) - 100}.00`) },
  { rule: "BR-KSA-82", variant: "prepayment", level: "fault", edit: swap(/(<cac:InvoiceLine><cbc:ID>2<\/cbc:ID>[\s\S]*?<cbc:PriceAmount currencyID="SAR">)0\.00/, "$15.00") },
  { rule: "BR-KSA-DEC-06", variant: "prepayment", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">)2000\.00/, "$12000.000") },
  { rule: "BR-31", variant: "standard", level: "fault", edit: swap(/(<cbc:MultiplierFactorNumeric>10<\/cbc:MultiplierFactorNumeric>)<cbc:Amount currencyID="SAR">[^<]+<\/cbc:Amount>/, "$1") },
  { rule: "BR-32", variant: "standard", level: "fault", edit: swap(/(<cbc:MultiplierFactorNumeric>10<\/cbc:MultiplierFactorNumeric>[\s\S]*?<\/cbc:BaseAmount>)<cac:TaxCategory>[\s\S]*?<\/cac:TaxCategory>/, "$1") },
  { rule: "BR-36", variant: "charge", level: "fault", edit: swap(/(<cbc:AllowanceChargeReason>Freight<\/cbc:AllowanceChargeReason>)<cbc:Amount currencyID="SAR">[^<]+<\/cbc:Amount>/, "$1") },
  { rule: "BR-37", variant: "charge", level: "fault", edit: swap(/(<cbc:AllowanceChargeReason>Freight<\/cbc:AllowanceChargeReason><cbc:Amount currencyID="SAR">[^<]+<\/cbc:Amount>)<cac:TaxCategory>[\s\S]*?<\/cac:TaxCategory>/, "$1") },
  { rule: "BR-KSA-19", variant: "charge", level: "fault", edit: swap("<cbc:AllowanceChargeReasonCode>FC</cbc:AllowanceChargeReasonCode>", "") },
  { rule: "BR-KSA-21", variant: "charge", level: "fault", edit: swap("<cbc:AllowanceChargeReason>Freight</cbc:AllowanceChargeReason>", "") },
  { rule: "BR-KSA-CL-06", variant: "charge", level: "fault", edit: swap("<cbc:AllowanceChargeReasonCode>FC</cbc:AllowanceChargeReasonCode>", "<cbc:AllowanceChargeReasonCode>freight 1</cbc:AllowanceChargeReasonCode>") },
  { rule: "BR-43", variant: "charge", level: "fault", edit: swap(/(<cbc:AllowanceChargeReason>Packing<\/cbc:AllowanceChargeReason><cbc:MultiplierFactorNumeric>10<\/cbc:MultiplierFactorNumeric>)<cbc:Amount currencyID="SAR">[^<]+<\/cbc:Amount>/, "$1") },
  { rule: "BR-KSA-20", variant: "charge", level: "fault", edit: swap("<cbc:AllowanceChargeReasonCode>SAA</cbc:AllowanceChargeReasonCode>", "") },
  { rule: "BR-KSA-22", variant: "charge", level: "fault", edit: swap("<cbc:AllowanceChargeReason>Packing</cbc:AllowanceChargeReason>", "") },
  { rule: "BR-DEC-27", variant: "charge", level: "fault", edit: swap(/(<cbc:AllowanceChargeReason>Packing<\/cbc:AllowanceChargeReason><cbc:MultiplierFactorNumeric>10<\/cbc:MultiplierFactorNumeric><cbc:Amount currencyID="SAR">)(\d+)\.(\d\d)/, "$1$2.$30") },
  { rule: "BR-DEC-28", variant: "charge", level: "fault", edit: swap(/(<cbc:AllowanceChargeReason>Packing<\/cbc:AllowanceChargeReason><cbc:MultiplierFactorNumeric>10<\/cbc:MultiplierFactorNumeric><cbc:Amount currencyID="SAR">\d+\.\d\d<\/cbc:Amount><cbc:BaseAmount currencyID="SAR">)(\d+)\.(\d\d)/, "$1$2.$30") },
  { rule: "BR-DEC-06", variant: "charge", level: "fault", edit: swap(/(<cbc:AllowanceChargeReason>Freight<\/cbc:AllowanceChargeReason>)/, "$1<cbc:MultiplierFactorNumeric>10</cbc:MultiplierFactorNumeric><cbc:BaseAmount currencyID=\"SAR\">1500.000</cbc:BaseAmount>") },
  { rule: "BR-DEC-17", variant: "simplified", level: "fault", edit: swap(/(<cbc:PrepaidAmount currencyID="SAR">0\.00<\/cbc:PrepaidAmount>)/, '$1<cbc:PayableRoundingAmount currencyID="SAR">0.000</cbc:PayableRoundingAmount>') },
  { rule: "BR-45", variant: "simplified", level: "fault", edit: swap(/(<cac:TaxSubtotal>)<cbc:TaxableAmount currencyID="SAR">45\.00<\/cbc:TaxableAmount>/, "$1") },
  { rule: "BR-46", variant: "simplified", level: "fault", edit: swap(/(<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">45\.00<\/cbc:TaxableAmount>)<cbc:TaxAmount currencyID="SAR">6\.75<\/cbc:TaxAmount>/, "$1") },
  { rule: "BR-47", variant: "simplified", level: "fault", edit: swap(/(<cac:TaxSubtotal>(?:(?!<\/cac:TaxSubtotal>)[\s\S])*?<cac:TaxCategory>)<cbc:ID>S<\/cbc:ID>/, "$1") },
  // an allowance or charge on the whole invoice in a category other than standard, at a rate above 0
  ...(["Z", "E", "O"] as const).flatMap(cat => (["false", "true"] as const).map(ind => ({ rule: cat === "Z" ? (ind === "false" ? "BR-Z-06" : "BR-Z-07") : cat === "E" ? (ind === "false" ? "BR-E-06" : "BR-E-07") : ind === "false" ? "BR-KSA-12" : "BR-KSA-13", variant: cat === "Z" ? "medicine" : cat === "E" ? "exempt" : "outOfScope", level: "fault" as const, edit: swap(/(\n  <cac:TaxTotal><cbc:TaxAmount currencyID="SAR">)/, `\n  <cac:AllowanceCharge><cbc:ChargeIndicator>${ind}</cbc:ChargeIndicator>${ind === "true" ? "<cbc:AllowanceChargeReasonCode>SAA</cbc:AllowanceChargeReasonCode>" : ""}<cbc:AllowanceChargeReason>adjustment</cbc:AllowanceChargeReason><cbc:Amount currencyID="SAR">10.00</cbc:Amount><cac:TaxCategory><cbc:ID>${cat}</cbc:ID><cbc:Percent>15.00</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:AllowanceCharge>$1`) }))),
  { rule: "BR-CL-05", variant: "simplified", level: "fault", edit: swap("<cbc:TaxCurrencyCode>SAR</cbc:TaxCurrencyCode>", "<cbc:TaxCurrencyCode>XQZ</cbc:TaxCurrencyCode>") },
  { rule: "BR-KSA-CL-01", variant: "simplified", level: "fault", edit: x => x.replace("<cbc:DocumentCurrencyCode>SAR", "<cbc:DocumentCurrencyCode>SRX").replace(/currencyID="SAR"/g, 'currencyID="SRX"') },
  { rule: "BR-CL-16", variant: "standard", level: "fault", edit: swap("<cbc:PaymentMeansCode>10</cbc:PaymentMeansCode>", "<cbc:PaymentMeansCode>CASH</cbc:PaymentMeansCode>") },
  { rule: "BR-CL-18", variant: "simplified", level: "fault", edit: x => x.replace(/<cbc:ID>S<\/cbc:ID>/g, "<cbc:ID>Q</cbc:ID>") },
  // the VAT total in SAR of an invoice in another currency: against the rate the file states, and asked where it states none
  { rule: "BR-53", variant: "usd", level: "fault", edit: swap(/(<cac:TaxTotal><cbc:TaxAmount currencyID="SAR">)(\d+)\.(\d\d)/, (_m, a, n, c) => `${a}${Number(n) + 5}.${c}`), note: "the SAR VAT total 5 riyals off the USD VAT × 3.75" },
  { rule: "BR-53", variant: "usd", level: "question", edit: drop(/\s*<cac:TaxExchangeRate>[\s\S]*?<\/cac:TaxExchangeRate>/), note: "no rate in the file" },
  // what we hold only in part: asked, never judged
  { rule: "BR-KSA-CL-04", variant: "export", level: "fault", edit: swap("VATEX-SA-32</cbc:TaxExemptionReasonCode>", "VATEX-SA-99</cbc:TaxExemptionReasonCode>"), note: "a code not in ZATCA's list" },
  { rule: "BR-KSA-08", variant: "simplified", level: "fault", edit: swap('schemeID="CRN"', 'schemeID="XYZ"'), note: "an ID type ZATCA doesn't allow" },
  { rule: "BR-KSA-26", variant: "simplified", level: "fault", edit: swap(/(<cbc:ID>PIH<\/cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode=")text\/plain/, "$1image/png"), note: "the hash not given as text/plain" },
  // read in ZATCA's validation schematron (SDK 3.4.8)
  { rule: "BR-S-01", variant: "medicine", level: "fault", edit: drop(/\s*<cac:TaxSubtotal><cbc:TaxableAmount currencyID="SAR">2000\.00[\s\S]*?<\/cac:TaxSubtotal>/) },
  { rule: "BR-KSA-F-04", variant: "simplified", level: "fault", edit: swap(/(<cbc:InvoicedQuantity unitCode="PCE">)3\.00/, "$1-3.00") },
  { rule: "BR-KSA-F-05", variant: "prepayment", level: "fault", edit: swap("<cbc:IssueTime>09:00:00</cbc:IssueTime>", "<cbc:IssueTime>9 am</cbc:IssueTime>") },
  { rule: "BR-KSA-F-06", variant: "simplified", level: "fault", edit: x => x.replace(/<cac:InvoiceLine><cbc:ID>1<\/cbc:ID>/, "<cac:InvoiceLine><cbc:ID>1000001</cbc:ID>"), note: "a line ID of 7 characters (C17)" },
  { rule: "BR-KSA-F-07", variant: "export", level: "question", spec: spec("export", s => { s.buyer!.ids = [["TIN", "4123456789"]]; }) },
  { rule: "BR-KSA-F-08", variant: "simplified", level: "question", edit: swap('<cbc:ID schemeID="CRN">1010101010</cbc:ID>', '<cbc:ID schemeID="CRN">101010101</cbc:ID>') },
  { rule: "BR-KSA-F-09", variant: "simplified", level: "question", edit: swap('<cbc:ID schemeID="CRN">1010101010</cbc:ID>', '<cbc:ID schemeID="700">1010101010</cbc:ID>') },
  { rule: "BR-KSA-F-10", variant: "education", level: "question", spec: spec("education", s => { s.buyer!.ids = [["NAT", "2012345678"]]; }) },
  { rule: "BR-KSA-F-11", variant: "export", level: "question", spec: spec("export", s => { s.buyer!.ids = [["IQA", "1012345678"]]; }) },
  { rule: "BR-KSA-F-12", variant: "simplified", level: "question", edit: swap('schemeID="CRN"', 'schemeID="CRN "') },
  { rule: "BR-KSA-F-13", variant: "simplified", level: "question", edit: swap('<cbc:ID schemeID="CRN">1010101010</cbc:ID>', '<cbc:ID schemeID="CRN">1234567890</cbc:ID>') },
  { rule: "BR-KSA-F-C-01", variant: "simplified", level: "question", edit: swap("<cbc:Name>Coffee</cbc:Name>", "<cbc:Name>12345</cbc:Name>") },
  { rule: "BR-52", variant: "simplified", level: "fault", edit: swap(/(\n  <cac:Signature>)/, "\n  <cac:AdditionalDocumentReference><cbc:ID></cbc:ID></cac:AdditionalDocumentReference>$1") },
  { rule: "BR-54", variant: "simplified", level: "fault", edit: swap(/(<cbc:Name>Coffee<\/cbc:Name><cac:ClassifiedTaxCategory>[\s\S]*?<\/cac:ClassifiedTaxCategory>)/, "$1<cac:AdditionalItemProperty><cbc:Name>size</cbc:Name></cac:AdditionalItemProperty>") },
  { rule: "BR-CL-KSA-14", variant: "simplified", level: "fault", edit: swap(/(<cbc:ID>QR<\/cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject[^>]*>)([^<]+)/, (_m, a, q) => `${a}${q}${"A".repeat(1004 - q.length - (q.length % 4))}`), note: "a QR past 1,000 characters (its content no longer read)" },
  { rule: "BR-CUSTOM-VALIDATION-01", variant: "standard", level: "fault", edit: swap("<cbc:CompanyID>300000000000003</cbc:CompanyID>", "<cbc:CompanyID>311111111111113</cbc:CompanyID>") },
  { rule: "BR-KSA-85", variant: "standard", level: "fault", edit: swap("<cbc:RegistrationName>Example Buyer Co.</cbc:RegistrationName></cac:PartyLegalEntity>", "<cbc:RegistrationName>Example Buyer Co.</cbc:RegistrationName></cac:PartyLegalEntity><cac:Contact><cbc:Telephone>055-12</cbc:Telephone></cac:Contact>") },
  { rule: "BR-KSA-86", variant: "standard", level: "fault", edit: swap("<cbc:RegistrationName>Example Buyer Co.</cbc:RegistrationName></cac:PartyLegalEntity>", "<cbc:RegistrationName>Example Buyer Co.</cbc:RegistrationName></cac:PartyLegalEntity><cac:Contact><cbc:ElectronicMail>buyer.example.test</cbc:ElectronicMail></cac:Contact>") },
  { rule: "BR-KSA-87", variant: "usd", level: "fault", edit: swap(/<cbc:CalculationRate>[^<]+<\/cbc:CalculationRate>/, "") },
  { rule: "BR-KSA-88", variant: "usd", level: "fault", edit: swap("<cbc:SourceCurrencyCode>USD</cbc:SourceCurrencyCode>", "<cbc:SourceCurrencyCode>EUR</cbc:SourceCurrencyCode>") },
  { rule: "BR-KSA-89", variant: "usd", level: "fault", edit: swap("<cbc:TargetCurrencyCode>SAR</cbc:TargetCurrencyCode>", "<cbc:TargetCurrencyCode>AED</cbc:TargetCurrencyCode>") },
  { rule: "BR-KSA-90", variant: "usd", level: "fault", edit: swap("<cbc:CalculationRate>3.75</cbc:CalculationRate>", "<cbc:CalculationRate>3.7500000000000</cbc:CalculationRate>") },
  { rule: "BR-KSA-91", variant: "standard", level: "fault", edit: swap("<cac:PartyLegalEntity><cbc:RegistrationName>Example Buyer Co.</cbc:RegistrationName>", "<cac:PartyLegalEntity><cbc:RegistrationName>Example Buyer Co.</cbc:RegistrationName><cbc:CompanyLegalForm>LLC</cbc:CompanyLegalForm>") },
  { rule: "BR-KSA-92", variant: "standard", level: "question", edit: swap('name="0100000"', 'name="010000001"') },
  { rule: "BR-KSA-93", variant: "prepaymentZero", level: "fault", edit: swap(/(<cac:InvoiceLine><cbc:ID>2<\/cbc:ID>[\s\S]*?)<cbc:TaxExemptionReasonCode>VATEX-SA-32<\/cbc:TaxExemptionReasonCode>/, "$1") },
  { rule: "BR-KSA-94", variant: "prepaymentZero", level: "fault", spec: spec("prepaymentZero", s => { s.prepay![0].cat = "E"; s.reasons = { Z: s.reasons.Z }; }) },
  { rule: "BR-KSA-95", variant: "prepaymentZero", level: "fault", spec: spec("prepaymentZero", s => { s.prepay![0].cat = "O"; s.reasons = { Z: s.reasons.Z }; }) },
  { rule: "BR-KSA-96", variant: "prepaymentZero", level: "fault", edit: swap(/(<cac:InvoiceLine><cbc:ID>2<\/cbc:ID>[\s\S]*?)<cbc:TaxExemptionReason>Export of goods<\/cbc:TaxExemptionReason>/, "$1") },
  { rule: "BR-KSA-CL-07", variant: "prepaymentZero", level: "fault", edit: swap(/(<cac:InvoiceLine><cbc:ID>2<\/cbc:ID>[\s\S]*?<cbc:TaxExemptionReasonCode>)VATEX-SA-32/, "$1VATEX-SA-29") },
  { rule: "BR-KSA-97", variant: "usd", level: "fault", edit: x => { const usd = /<cac:TaxTotal><cbc:TaxAmount currencyID="USD">([^<]+)</.exec(x)![1]; return swap(/(<cac:TaxTotal><cbc:TaxAmount currencyID="SAR">)[^<]+/, `$1${usd}`)(x); } },
  { rule: "BR-KSA-99", variant: "standard", level: "fault", edit: swap("<cbc:CompanyID>300000000000003</cbc:CompanyID>", "<cbc:CompanyID></cbc:CompanyID>") },
];
