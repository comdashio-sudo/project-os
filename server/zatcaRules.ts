/**
 * ZATCA's business rules for an e-invoice, one by one (XML Implementation Standard, 19 May 2023, section 13; the copy readable from here ends at
 * page 68 of 72, inside BR-KSA-F-02), beyond the arithmetic in server/zatcaInvoice.ts. Coordinator 2026-12-24: every rule on an amount, rate,
 * category, reason for exemption, VAT number, date, currency or required field is built or asked; a rule held as a question is one whose exact
 * wording or code list we could not read in full here. RULES is the coverage table (scripts/zatca-coverage.ts prints it); every built rule has a
 * right file and a broken one in server/zatcaRules.test.ts.
 */
import type { XmlNode } from "./zatcaInvoice";

export type RuleStatus = "built" | "question" | "not-covered";
export type Rule = { id: string; what: string; status: RuleStatus; how: string; codes: string[] };
export type RuleCheck = { code: string; rule: string; ok: false; level: "fault" | "question"; detail: string; stated?: string; computed?: string; line?: string };

const kids = (n: XmlNode | undefined, name: string) => (n ? n.children.filter(c => c.name === name) : []);
const kid = (n: XmlNode | undefined, ...path: string[]) => path.reduce<XmlNode | undefined>((at, name) => kids(at, name)[0], n);
const textOf = (n: XmlNode | undefined, ...path: string[]) => { const k = kid(n, ...path); return k ? k.text.trim() : null; };
const has = (n: XmlNode | undefined, ...path: string[]) => Boolean(textOf(n, ...path));

// ---------- code lists we hold ----------
/** VATEX codes of ZATCA's exemption list, the category each belongs to, and words its English or Arabic reason text carries (BR-KSA-CL-04, BR-KSA-83) */
export const VATEX: Record<string, { category: "E" | "Z" | "O"; words: string[][] }> = {
  "VATEX-SA-29": { category: "E", words: [["financial"], ["مالي"]] },
  "VATEX-SA-29-7": { category: "E", words: [["life insurance"], ["تأمين", "حياة"]] },
  "VATEX-SA-30": { category: "E", words: [["real estate"], ["عقار"]] },
  "VATEX-SA-32": { category: "Z", words: [["export", "goods"], ["صادرات", "سلع"], ["تصدير", "سلع"], ["صادرات", "بضائع"], ["تصدير", "بضائع"]] },
  "VATEX-SA-33": { category: "Z", words: [["export", "services"], ["صادرات", "خدمات"], ["تصدير", "خدمات"]] },
  "VATEX-SA-34-1": { category: "Z", words: [["international transport", "goods"], ["نقل", "دولي", "سلع"], ["نقل", "دولي", "بضائع"]] },
  "VATEX-SA-34-2": { category: "Z", words: [["international transport", "passenger"], ["نقل", "دولي", "ركاب"]] },
  "VATEX-SA-34-3": { category: "Z", words: [["passenger transport"], ["ركاب"]] },
  "VATEX-SA-34-4": { category: "Z", words: [["means of transport"], ["وسائل", "نقل"], ["وسيلة", "نقل"], ["وسائط", "نقل"]] },
  "VATEX-SA-34-5": { category: "Z", words: [["transport"], ["نقل"]] },
  "VATEX-SA-35": { category: "Z", words: [["medic"], ["أدوية"], ["طبي"]] },
  "VATEX-SA-36": { category: "Z", words: [["metal"], ["معادن"]] },
  "VATEX-SA-EDU": { category: "Z", words: [["education"], ["تعليم"]] },
  "VATEX-SA-HEA": { category: "Z", words: [["health"], ["صحي"]] },
  "VATEX-SA-MLTRY": { category: "Z", words: [["military"], ["عسكري"]] },
  "VATEX-SA-DIPLOMAT": { category: "Z", words: [] }, "VATEX-SA-DUTYFREE": { category: "Z", words: [] }, "VATEX-SA-ROYALDECREE": { category: "Z", words: [] }, "VATEX-SA-32(bis)": { category: "Z", words: [] },
  "VATEX-SA-OOS": { category: "O", words: [] }, // free text, given by the taxpayer case by case
};
const SELLER_SCHEMES = ["CRN", "MOM", "MLS", "700", "SAG", "OTH"];
const BUYER_SCHEMES = ["TIN", "CRN", "MOM", "MLS", "700", "SAG", "NAT", "GCC", "IQA", "PAS", "OTH"];
// the code lists of ZATCA's own validation schematron (SDK 3.4.8, 20210819_ZATCA_E-invoice_Validation_Rules.xsl)
const PAYMENT_MEANS = "1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 70 74 75 76 77 78 91 92 93 94 95 96 97 ZZZ".split(" ");
const MIME = ["text/csv", "text/plain", "application/pdf", "image/png", "image/jpeg", "image/tiff", "application/acad", "application/dwg", "drawing/dwg", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.oasis.opendocument.spreadsheet"];
/** UNTDID 7161 as ZATCA's schematron lists it (its «CAPCAQ» read as CAP and CAQ) */
const CHARGE_CODES = new Set("AA AAA AAC AAD AAE AAF AAH AAI AAS AAT AAV AAY AAZ AB ABA ABB ABC ABD ABF ABK ABL ABN ABR ABS ABT ABU AC ACF ACG ACH ACI ACJ ACK ACL ACM ACS ADC ADE ADJ ADK ADL ADM ADN ADO ADP ADQ ADR ADT ADW ADY ADZ AEA AEB AEC AED AEF AEH AEI AEJ AEK AEL AEM AEN AEO AEP AES AET AEU AEV AEW AEX AEY AEZ AJ AU CA CAB CAD CAE CAF CAI CAJ CAK CAL CAM CAN CAO CAP CAQ CAR CAS CAT CAU CAV CAW CD CG CS CT DAB DAD DL EG EP ER FAA FAB FAC FC FH FI GAA HAA HD HH IAA ID IF IR IS KO L1 LA LAA LAB LF MAE MI ML NAA OA PA PAA PC PL RAB RAC RAD RAF RE RF RH RV SA SAA SAD SAE SAI SG SH SM SU TAB TT TV V1 V2 WH XAA YY ZZZ".split(" "));
const SIGNATURE = { info: "urn:oasis:names:specification:ubl:signature:1", referenced: "urn:oasis:names:specification:ubl:signature:Invoice", method: "urn:oasis:names:specification:ubl:dsig:enveloped:xades" };
let currencies: Set<string> | null = null;
const isCurrency = (c: string) => (currencies ??= new Set(Intl.supportedValuesOf("currency"))).has(c);
let regions: Intl.DisplayNames | null = null;
const isCountry = (c: string) => /^[A-Z]{2}$/.test(c) && (regions ??= new Intl.DisplayNames(["en"], { type: "region" })).of(c) !== c;

const AMOUNT = /^-?\d+(\.\d+)?$/;
const decimals = (t: string) => (t.split(".")[1] ?? "").length;
const percentOk = (t: string) => /^\d{1,3}(\.\d{1,2})?$/.test(t) && Number(t) >= 0 && Number(t) <= 100;
const isDate = (t: string) => /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(`${t}T00:00:00Z`)) && new Date(`${t}T00:00:00Z`).toISOString().slice(0, 10) === t;

export type RuleContext = { now: Date };

/** The rules that read the file as a whole: required fields, codes, VAT numbers, dates, currencies, decimals, categories and their rates, exemption reasons, prepayments. */
export function ruleChecks(doc: XmlNode, ctx: RuleContext): { checks: RuleCheck[]; ran: string[] } {
  const out: RuleCheck[] = [];
  const ran = new Set<string>();
  const fault = (code: string, rule: string, detail: string, extra: Partial<RuleCheck> = {}) => out.push({ code, rule, ok: false, level: "fault", detail, ...extra });
  const question = (code: string, rule: string, detail: string, extra: Partial<RuleCheck> = {}) => out.push({ code, rule, ok: false, level: "question", detail, ...extra });
  const rule = (id: string) => { ran.add(id); return id; };

  const typeNode = kid(doc, "InvoiceTypeCode");
  const typeCode = typeNode?.text.trim() ?? "";
  const sub = typeNode?.attrs.name ?? "";
  const standard = sub.startsWith("01"); const simplified = sub.startsWith("02");
  const flag = (i: number) => sub[i] === "1"; // positions: 3 third party, 4 nominal, 5 export, 6 summary, 7 self-billed
  const exportInv = flag(4); const summary = flag(5); const selfBilled = flag(6);
  const note = typeCode === "381" || typeCode === "383";
  const currency = textOf(doc, "DocumentCurrencyCode") ?? "";
  const taxCurrency = textOf(doc, "TaxCurrencyCode");
  const seller = kid(doc, "AccountingSupplierParty", "Party");
  const buyer = kid(doc, "AccountingCustomerParty", "Party");
  const lineName = doc.name === "Invoice" ? "InvoiceLine" : doc.name === "CreditNote" ? "CreditNoteLine" : "DebitNoteLine";
  const lines = kids(doc, lineName);
  const docAC = kids(doc, "AllowanceCharge");
  const taxTotals = kids(doc, "TaxTotal");
  const withSubs = taxTotals.filter(t => kids(t, "TaxSubtotal").length > 0);
  const subs = withSubs.flatMap(t => kids(t, "TaxSubtotal"));
  const lmt = kid(doc, "LegalMonetaryTotal");
  const docRef = (id: string) => kids(doc, "AdditionalDocumentReference").find(r => textOf(r, "ID") === id);

  // ----- the document -----
  if (textOf(doc, "ProfileID") !== "reporting:1.0") fault("PROFILE", rule("BR-KSA-EN16931-01"), "the business process (ProfileID) is reporting:1.0", { stated: textOf(doc, "ProfileID") ?? "" });
  else rule("BR-KSA-EN16931-01");
  const uuid = textOf(doc, "UUID") ?? "";
  if (!/^[A-Za-z0-9-]+$/.test(uuid)) fault("UUID_FORM", rule("BR-KSA-03"), "the UUID has only letters, digits and dashes", { stated: uuid }); else rule("BR-KSA-03");
  const issueDate = textOf(doc, "IssueDate") ?? "";
  rule("BR-KSA-04");
  if (isDate(issueDate)) {
    const today = new Date(ctx.now.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10); // Riyadh's date
    if (issueDate > today) fault("ISSUE_DATE_FUTURE", "BR-KSA-04", "the issue date is not later than today", { stated: issueDate, computed: today });
  }
  const time = textOf(doc, "IssueTime");
  rule("BR-KSA-70");
  if (!time) fault("MISSING_FIELD", "BR-KSA-70", "the issue time (KSA-25)");
  else if (!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\dZ?$/.test(time)) fault("TIME_FORM", "BR-KSA-70", "the issue time is hh:mm:ss, or hh:mm:ssZ in UTC", { stated: time });
  if (exportInv && selfBilled) fault("EXPORT_SELF_BILLED", rule("BR-KSA-07"), "an export invoice is not self-billed", { stated: sub }); else rule("BR-KSA-07");
  if (simplified && (exportInv || selfBilled)) fault("SIMPLIFIED_FLAGS", rule("BR-KSA-31"), "a simplified invoice carries only the third-party, nominal or summary flags", { stated: sub }); else rule("BR-KSA-31");
  rule("BR-KSA-68"); rule("BR-KSA-EN16931-02"); rule("BR-KSA-CL-01"); rule("BR-CL-04"); rule("BR-CL-05");
  if (!taxCurrency) fault("MISSING_FIELD", "BR-KSA-68", "the tax currency code (BT-6)");
  else if (!isCurrency(taxCurrency)) fault("CURRENCY_CODE", "BR-CL-05", "the tax currency is an ISO 4217 code", { stated: taxCurrency });
  else if (taxCurrency !== "SAR") fault("TAX_CURRENCY", "BR-KSA-EN16931-02", "the tax currency is SAR", { stated: taxCurrency });
  if (currency && !isCurrency(currency)) { fault("CURRENCY_CODE", "BR-CL-04", "the invoice currency is an ISO 4217 code", { stated: currency }); fault("CURRENCY_CODE", "BR-KSA-CL-01", "the invoice currency is in ISO 4217:2015", { stated: currency }); }
  // ----- counter, previous hash, QR, stamp -----
  const icv = textOf(docRef("ICV"), "UUID");
  rule("BR-KSA-33"); rule("BR-KSA-34");
  if (!icv) fault("MISSING_FIELD", "BR-KSA-33", "the invoice counter (KSA-16)");
  else if (!/^\d+$/.test(icv)) fault("ICV_FORM", "BR-KSA-34", "the invoice counter has digits only", { stated: icv });
  const pih = textOf(docRef("PIH"), "Attachment", "EmbeddedDocumentBinaryObject");
  rule("BR-KSA-61"); rule("BR-KSA-26");
  if (!pih) { if (!note || doc.name === "Invoice") fault("MISSING_FIELD", "BR-KSA-61", "the previous invoice's hash (KSA-13)"); }
  else {
    const clean = pih.replace(/\s+/g, "");
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean) || clean.length % 4) fault("PIH_FORM", "BR-KSA-26", "the previous invoice's hash is base64");
    else {
      // the published standard asks for a base64 SHA-256 hash; ZATCA's validation file checks only base64. A SHA-256 hash is 32 bytes, or its 64 hex
      // characters, once decoded: anything else is asked, never passed over (quality, 2026-12-25)
      const raw = Buffer.from(clean, "base64"); const hex = raw.toString("latin1");
      if (raw.length !== 32 && !(raw.length === 64 && /^[0-9a-f]{64}$/i.test(hex))) question("PIH_LENGTH", "BR-KSA-26", "the previous invoice's hash is a SHA-256 hash (32 bytes, or 64 hexadecimal characters, in base64)", { stated: `${raw.length} bytes` });
    }
    if ((kid(docRef("PIH"), "Attachment", "EmbeddedDocumentBinaryObject")?.attrs.mimeCode ?? "") !== "text/plain") fault("PIH_FORM", "BR-KSA-26", "the previous invoice's hash is given as text/plain", { stated: kid(docRef("PIH"), "Attachment", "EmbeddedDocumentBinaryObject")?.attrs.mimeCode ?? "" });
  }
  rule("BR-KSA-27");
  if (!has(docRef("QR"), "Attachment", "EmbeddedDocumentBinaryObject")) fault("MISSING_FIELD", "BR-KSA-27", "the QR code (KSA-14)");
  const sigInfo = kid(doc, "UBLExtensions", "UBLExtension", "ExtensionContent", "UBLDocumentSignatures", "SignatureInformation");
  const sigCac = kid(doc, "Signature");
  rule("BR-KSA-60"); rule("BR-KSA-28"); rule("BR-KSA-29"); rule("BR-KSA-30");
  // the stamp has two parts in ZATCA's standard: the signature in UBLExtensions and the cac:Signature block that points to it; a simplified invoice needs both
  if (simplified && (!sigInfo || !sigCac)) fault("MISSING_FIELD", "BR-KSA-60", `the cryptographic stamp of a simplified invoice (KSA-15)${sigInfo || sigCac ? `: its ${sigInfo ? "cac:Signature block" : "signature in UBLExtensions"} is missing` : ""}`);
  if (sigInfo && textOf(sigInfo, "ID") !== SIGNATURE.info) fault("SIGNATURE_IDS", "BR-KSA-28", "the stamp's signature information ID", { stated: textOf(sigInfo, "ID") ?? "", computed: SIGNATURE.info });
  if (sigInfo && textOf(sigInfo, "ReferencedSignatureID") !== SIGNATURE.referenced) fault("SIGNATURE_IDS", "BR-KSA-29", "the stamp's referenced signature ID", { stated: textOf(sigInfo, "ReferencedSignatureID") ?? "", computed: SIGNATURE.referenced });
  if (sigCac && textOf(sigCac, "ID") !== SIGNATURE.referenced) fault("SIGNATURE_IDS", "BR-KSA-29", "the signature ID", { stated: textOf(sigCac, "ID") ?? "", computed: SIGNATURE.referenced });
  if (sigCac && textOf(sigCac, "SignatureMethod") !== SIGNATURE.method) fault("SIGNATURE_METHOD", "BR-KSA-30", "the signature method", { stated: textOf(sigCac, "SignatureMethod") ?? "", computed: SIGNATURE.method });
  rule("BR-KSA-CL-03");
  for (const r of kids(doc, "AdditionalDocumentReference")) {
    const obj = kid(r, "Attachment", "EmbeddedDocumentBinaryObject");
    if (obj && !MIME.includes(obj.attrs.mimeCode ?? "")) fault("MIME_CODE", "BR-KSA-CL-03", `the attachment ${textOf(r, "ID") ?? ""}'s type is one of the IANA subset ZATCA allows`, { stated: obj.attrs.mimeCode ?? "" });
    if (!textOf(r, "ID")) fault("MISSING_FIELD", rule("BR-52"), "a supporting document's reference (BT-122)");
  }
  // ----- seller -----
  rule("BR-06"); rule("BR-08"); rule("BR-09"); rule("BR-KSA-09"); rule("BR-KSA-37"); rule("BR-KSA-66"); rule("BR-CL-14"); rule("BR-KSA-08"); rule("BR-KSA-40");
  if (!has(seller, "PartyLegalEntity", "RegistrationName")) fault("MISSING_FIELD", "BR-06", "the seller's name (BT-27)");
  const sAddr = kid(seller, "PostalAddress");
  if (!sAddr) fault("MISSING_FIELD", "BR-08", "the seller's address (BG-5)");
  else {
    const sCountry = textOf(sAddr, "Country", "IdentificationCode");
    if (!sCountry) fault("MISSING_FIELD", "BR-09", "the seller's country code (BT-40)");
    else if (!isCountry(sCountry)) fault("COUNTRY_CODE", "BR-CL-14", "the seller's country is an ISO 3166 code", { stated: sCountry });
    const parts: Array<[string, string]> = [["StreetName", "street (BT-35)"], ["BuildingNumber", "building number (KSA-17)"], ["PostalZone", "postal code (BT-38)"], ["CityName", "city (BT-37)"], ["CitySubdivisionName", "district (KSA-3)"]];
    const missingParts = parts.filter(([k]) => !has(sAddr, k)).map(([, w]) => w);
    if (missingParts.length) fault("MISSING_FIELD", "BR-KSA-09", `the seller's address: ${missingParts.join(", ")}`);
    const bno = textOf(sAddr, "BuildingNumber"); if (bno && !/^\d{4}$/.test(bno)) fault("ADDRESS_FORM", "BR-KSA-37", "the seller's building number is four digits", { stated: bno });
    const pz = textOf(sAddr, "PostalZone"); if (pz && !/^\d{5}$/.test(pz)) fault("ADDRESS_FORM", "BR-KSA-66", "the seller's postal code is five digits", { stated: pz });
  }
  const sIds = kids(seller, "PartyIdentification").map(p => kid(p, "ID")).filter((n): n is XmlNode => Boolean(n));
  if (sIds.length === 0) fault("SELLER_ID", "BR-KSA-08", "the seller's other ID (commercial registration or similar, BT-29)");
  else if (sIds.length > 1) fault("SELLER_ID", "BR-KSA-08", "the seller's other ID appears once", { stated: String(sIds.length) });
  else if (!/^[A-Za-z0-9]+$/.test(sIds[0].text.trim())) fault("SELLER_ID", "BR-KSA-08", "the seller's other ID has letters and digits only", { stated: sIds[0].text.trim() });
  else if (!SELLER_SCHEMES.includes((sIds[0].attrs.schemeID ?? "").trim())) fault("SELLER_ID", "BR-KSA-08", "the seller's other ID is of a type ZATCA allows (CRN, MOM, MLS, SAG, OTH, 700)", { stated: sIds[0].attrs.schemeID ?? "" });
  // ----- buyer -----
  rule("BR-KSA-42"); rule("BR-10"); rule("BR-KSA-10"); rule("BR-KSA-63"); rule("BR-KSA-67"); rule("BR-KSA-44"); rule("BR-KSA-46"); rule("BR-KSA-14"); rule("BR-KSA-81"); rule("BR-KSA-71"); rule("BR-KSA-25"); rule("BR-KSA-49");
  const buyerVat = textOf(buyer, "PartyTaxScheme", "CompanyID");
  const buyerName = textOf(buyer, "PartyLegalEntity", "RegistrationName");
  if (standard && !buyerName) fault("MISSING_FIELD", "BR-KSA-42", "the buyer's name (BT-44)");
  if (simplified && summary && !buyerName) fault("MISSING_FIELD", "BR-KSA-71", "the buyer's name on a summary invoice (BT-44)");
  const bAddr = kid(buyer, "PostalAddress");
  if (standard) {
    if (!bAddr) fault("MISSING_FIELD", "BR-10", "the buyer's address (BG-8)");
    else {
      const bc = textOf(bAddr, "Country", "IdentificationCode");
      const need: Array<[string, string]> = [["StreetName", "street (BT-50)"], ["CityName", "city (BT-52)"]];
      const miss = need.filter(([k]) => !has(bAddr, k)).map(([, w]) => w);
      if (!bc) miss.push("country (BT-55)");
      if (miss.length) fault("MISSING_FIELD", "BR-KSA-10", `the buyer's address: ${miss.join(", ")}`);
      if (bc && !isCountry(bc)) fault("COUNTRY_CODE", "BR-CL-14", "the buyer's country is an ISO 3166 code", { stated: bc });
      if (bc === "SA") {
        const saNeed: Array<[string, string]> = [["BuildingNumber", "building number (KSA-18)"], ["PostalZone", "postal code (BT-53)"], ["CitySubdivisionName", "district (KSA-4)"]];
        const saMiss = saNeed.filter(([k]) => !has(bAddr, k)).map(([, w]) => w);
        if (saMiss.length) fault("MISSING_FIELD", "BR-KSA-63", `the Saudi buyer's address: ${saMiss.join(", ")}`);
        const bpz = textOf(bAddr, "PostalZone"); if (bpz && !/^\d{5}$/.test(bpz)) fault("ADDRESS_FORM", "BR-KSA-67", "the Saudi buyer's postal code is five digits", { stated: bpz });
      }
    }
  }
  if (buyerVat !== null && buyerVat !== "") {
    if (exportInv) fault("EXPORT_BUYER_VAT", "BR-KSA-46", "an export invoice carries no buyer VAT number", { stated: buyerVat });
    else if (!/^3\d{13}3$/.test(buyerVat)) fault("BUYER_VAT_FORM", "BR-KSA-44", "the buyer's VAT number is 15 digits from 3 to 3", { stated: buyerVat });
  }
  const bIds = kids(buyer, "PartyIdentification").map(p => kid(p, "ID")).filter((n): n is XmlNode => Boolean(n));
  if (standard && !buyerVat && bIds.length === 0) fault("MISSING_FIELD", "BR-KSA-81", "the buyer's other ID, as the buyer has no VAT number in the file (BT-46)");
  for (const b of bIds) {
    if (!BUYER_SCHEMES.includes((b.attrs.schemeID ?? "").trim())) fault("BUYER_ID", "BR-KSA-14", "the buyer's other ID is of a type ZATCA allows", { stated: b.attrs.schemeID ?? "" });
    else if (!/^[A-Za-z0-9]+$/.test(b.text.trim())) fault("BUYER_ID", "BR-KSA-14", "the buyer's other ID has letters and digits only", { stated: b.text.trim() });
  }
  // ----- supply dates, notes, payment means -----
  rule("BR-KSA-15"); rule("BR-KSA-35"); rule("BR-KSA-36"); rule("BR-KSA-72"); rule("BR-KSA-F-01");
  const supply = textOf(doc, "Delivery", "ActualDeliveryDate"); const supplyEnd = textOf(doc, "Delivery", "LatestDeliveryDate");
  if (standard && typeCode === "388" && !supply) fault("MISSING_FIELD", "BR-KSA-15", "the supply date of a tax invoice (KSA-5)");
  if (supplyEnd && !supply) fault("MISSING_FIELD", "BR-KSA-35", "a supply date, as a supply end date is given (KSA-5)");
  if (supply && supplyEnd && isDate(supply) && isDate(supplyEnd) && supplyEnd < supply) fault("SUPPLY_DATES", "BR-KSA-36", "the supply end date is not before the supply date", { stated: supplyEnd, computed: supply });
  if (simplified && summary && (!supply || !supplyEnd)) fault("MISSING_FIELD", "BR-KSA-72", "the supply date and supply end date of a summary invoice (KSA-5, KSA-24)");
  const dates: Array<[string, string | null]> = [["issue date", issueDate], ["supply date", supply], ["supply end date", supplyEnd], ["billing reference date", textOf(doc, "BillingReference", "InvoiceDocumentReference", "IssueDate")]];
  for (const l of lines) dates.push([`line ${textOf(l, "ID") ?? ""} prepayment date`, textOf(l, "DocumentReference", "IssueDate")]);
  for (const [w, d] of dates) if (d !== null && !isDate(d)) fault("DATE_FORM", "BR-KSA-F-01", `the ${w} is YYYY-MM-DD`, { stated: d });
  rule("BR-KSA-56"); rule("BR-55"); rule("BR-KSA-17"); rule("BR-49"); rule("BR-KSA-16"); rule("BR-CL-16");
  const refs = kids(doc, "BillingReference");
  if (note && refs.length === 0) fault("MISSING_FIELD", "BR-KSA-56", "the invoice a credit or debit note is for (BT-25)");
  for (const r of refs) if (!has(r, "InvoiceDocumentReference", "ID")) fault("MISSING_FIELD", "BR-55", "the ID of the invoice referred to (BT-25)");
  const means = kids(doc, "PaymentMeans");
  if (note && !means.some(m => has(m, "InstructionNote"))) fault("MISSING_FIELD", "BR-KSA-17", "the reason a credit or debit note was issued (KSA-10)");
  for (const m of means) {
    const code = textOf(m, "PaymentMeansCode");
    if (!code) fault("MISSING_FIELD", "BR-49", "the payment means code (BT-81)");
    else if (!/^(\d{1,2}|ZZZ)$/.test(code)) fault("PAYMENT_MEANS", "BR-CL-16", "the payment means code is an UNCL4461 code", { stated: code });
    else if (!PAYMENT_MEANS.includes(code)) fault("PAYMENT_MEANS", "BR-KSA-16", "the payment means code is one of the KSA subset of UNTDID 4461", { stated: code });
  }
  // ----- currencies on every amount, decimals, percentages -----
  rule("BR-KSA-CL-02"); rule("BR-CL-03"); rule("BR-53"); rule("BR-KSA-EN16931-08"); rule("BR-KSA-EN16931-09");
  const withoutSubs = taxTotals.filter(t => kids(t, "TaxSubtotal").length === 0);
  if (withSubs.length > 1) fault("TAX_TOTALS", "BR-KSA-EN16931-08", "only one VAT total with a breakdown", { stated: String(withSubs.length) });
  if (taxCurrency && withoutSubs.length > 1) fault("TAX_TOTALS", "BR-KSA-EN16931-09", "only one VAT total without a breakdown", { stated: String(withoutSubs.length) });
  if (taxCurrency && !taxTotals.some(t => kid(t, "TaxAmount")?.attrs.currencyID === taxCurrency && (taxCurrency !== currency ? true : withoutSubs.includes(t))))
    fault("MISSING_FIELD", "BR-53", `the VAT total in the tax currency ${taxCurrency} (BT-111)`);
  const LINES = new Set(["InvoiceLine", "CreditNoteLine", "DebitNoteLine"]);
  const decRule = (n: XmlNode, up: XmlNode[]): string => {
    const names = up.map(u => u.name); const parent = up[up.length - 1];
    const inLine = names.some(x => LINES.has(x));
    if (parent.name === "AllowanceCharge") {
      const charge = textOf(parent, "ChargeIndicator") === "true";
      if (n.name === "BaseAmount") return inLine ? (charge ? "BR-DEC-28" : "BR-DEC-25") : charge ? "BR-DEC-06" : "BR-DEC-02";
      return inLine ? (charge ? "BR-DEC-27" : "BR-DEC-24") : charge ? "BR-DEC-05" : "BR-DEC-01";
    }
    if (parent.name === "LegalMonetaryTotal") return ({ LineExtensionAmount: "BR-DEC-09", AllowanceTotalAmount: "BR-DEC-10", ChargeTotalAmount: "BR-DEC-11", TaxExclusiveAmount: "BR-DEC-12", TaxInclusiveAmount: "BR-DEC-14", PrepaidAmount: "BR-DEC-16", PayableRoundingAmount: "BR-DEC-17", PayableAmount: "BR-DEC-18" } as Record<string, string>)[n.name] ?? "BR-DEC-12";
    if (inLine) {
      if (parent.name === "TaxSubtotal") return "BR-KSA-DEC-06";
      if (n.name === "RoundingAmount") return "BR-KSA-DEC-04";
      if (n.name === "TaxAmount") return "BR-KSA-DEC-03";
      return "BR-DEC-23";
    }
    if (parent.name === "TaxSubtotal") return n.name === "TaxableAmount" ? "BR-DEC-19" : "BR-DEC-20";
    if (parent.name === "TaxTotal") return kids(parent, "TaxSubtotal").length ? "BR-DEC-13" : "BR-DEC-15";
    return "BR-DEC-12";
  };
  const walk = (n: XmlNode, up: XmlNode[]) => {
    const parent = up[up.length - 1];
    const at = [...up.slice(1), n].map(u => u.name).join("/");
    const inPrice = up.some(u => u.name === "Price");
    if (n.attrs.currencyID !== undefined) {
      // the one amount that may be in the tax currency: the VAT total without a breakdown (BR-KSA-CL-02)
      const inTaxCur = n.name === "TaxAmount" && parent.name === "TaxTotal" && up.length === 2 && kids(parent, "TaxSubtotal").length === 0;
      if (!isCurrency(n.attrs.currencyID)) fault("CURRENCY_CODE", "BR-CL-03", `the currency of ${at} is an ISO 4217 code`, { stated: n.attrs.currencyID });
      else if (inTaxCur ? n.attrs.currencyID !== (taxCurrency ?? currency) && n.attrs.currencyID !== currency : n.attrs.currencyID !== currency) fault("CURRENCY_ID", "BR-KSA-CL-02", `the currency of ${at} is the invoice's ${currency}`, { stated: n.attrs.currencyID });
      const t = n.text.trim();
      if (!inPrice && AMOUNT.test(t) && decimals(t) > 2) fault("DECIMALS", decRule(n, up), `${at} has at most two decimals`, { stated: t });
    }
    const inCategory = parent.name === "TaxCategory" || parent.name === "ClassifiedTaxCategory";
    if (n.name === "Percent" && inCategory && !percentOk(n.text.trim())) fault("PERCENT_FORM", "BR-KSA-DEC-02", `the VAT rate at ${at} is 0 to 100 with at most two decimals and no % sign`, { stated: n.text.trim() });
    if (n.name === "MultiplierFactorNumeric" && !percentOk(n.text.trim())) fault("PERCENT_FORM", "BR-KSA-DEC-01", `the allowance percentage at ${at} is 0 to 100 with at most two decimals and no % sign`, { stated: n.text.trim() });
    if (n.name === "ChargeIndicator" && !["true", "false"].includes(n.text.trim())) fault("INDICATOR_FORM", "BR-KSA-F-02", `the allowance or charge indicator at ${at} is false or true`, { stated: n.text.trim() });
    for (const c of n.children) walk(c, [...up, n]);
  };
  for (const c of doc.children) walk(c, [doc]);
  ["BR-DEC-01", "BR-DEC-02", "BR-DEC-05", "BR-DEC-06", "BR-DEC-09", "BR-DEC-10", "BR-DEC-11", "BR-DEC-12", "BR-DEC-13", "BR-DEC-14", "BR-DEC-15", "BR-DEC-16", "BR-DEC-17", "BR-DEC-18", "BR-DEC-19", "BR-DEC-20", "BR-DEC-23", "BR-DEC-24", "BR-DEC-25", "BR-DEC-27", "BR-DEC-28", "BR-KSA-DEC-01", "BR-KSA-DEC-02", "BR-KSA-DEC-03", "BR-KSA-DEC-04", "BR-KSA-DEC-06", "BR-KSA-F-02"].forEach(rule);

  // ----- categories, their rates and their reasons -----
  rule("BR-KSA-18"); rule("BR-CL-18"); rule("BR-S-05"); rule("BR-S-06"); rule("BR-S-07"); rule("BR-Z-05"); rule("BR-Z-06"); rule("BR-Z-07"); rule("BR-E-05"); rule("BR-E-06"); rule("BR-E-07");
  rule("BR-KSA-11"); rule("BR-KSA-12"); rule("BR-KSA-13"); rule("BR-48"); rule("BR-Z-09"); rule("BR-E-09"); rule("BR-O-09"); rule("VAT-LAW-15");
  const rateRule = (cat: string, where: "line" | "allowance" | "charge" | "breakdown") =>
    cat === "S" ? (where === "allowance" ? "BR-S-06" : where === "charge" ? "BR-S-07" : "VAT-LAW-15")
      : cat === "Z" ? (where === "allowance" ? "BR-Z-06" : where === "charge" ? "BR-Z-07" : "BR-Z-05")
        : cat === "E" ? (where === "allowance" ? "BR-E-06" : where === "charge" ? "BR-E-07" : "BR-E-05")
          : where === "allowance" ? "BR-KSA-12" : where === "charge" ? "BR-KSA-13" : "BR-KSA-11";
  const checkCategory = (node: XmlNode | undefined, where: "line" | "allowance" | "charge" | "breakdown", label: string, lineId?: string) => {
    if (!node) return;
    const cat = textOf(node, "ID") ?? ""; const pct = textOf(node, "Percent");
    if (!["S", "Z", "E", "O"].includes(cat)) { fault("CATEGORY_CODE", ["AE", "G", "K", "L", "M", "B"].includes(cat) ? "BR-KSA-18" : "BR-CL-18", ["AE", "G", "K", "L", "M", "B"].includes(cat) ? `${label}: the VAT category is S, Z, E or O` : `${label}: the VAT category is an UNCL5305 code`, { stated: cat, line: lineId }); return; }
    if (pct === null) { if (cat !== "O") fault("MISSING_FIELD", "BR-48", `${label}: the VAT rate of category ${cat}`, { line: lineId }); return; }
    const p = Number(pct);
    if (!Number.isFinite(p)) return; // the percentage's own form is checked above
    // the standard rate in the Kingdom is 15% (VAT law, since 1 July 2020); zero-rated, exempt and out-of-scope supplies carry 0%
    // ZATCA's validator takes 15% or 5% for a standard-rated supply (BR-KSA-84); the VAT law's rate is 15%, 5% only for a supply under the
    // transitional rules of 2020, so 5% is asked, and anything else is a fault (a rate of 0 or below is BR-S-05 for a line)
    if (cat === "S" && p !== 15 && p !== 5) fault("CATEGORY_RATE", where === "line" && p <= 0 ? "BR-S-05" : where === "allowance" && p <= 0 ? "BR-S-06" : where === "charge" && p <= 0 ? "BR-S-07" : "BR-KSA-84", `${label}: a standard-rated (S) ${where} is at 15% (or 5%)`, { stated: pct, computed: "15.00", line: lineId });
    if (cat === "S" && p === 5) question("RATE_FIVE", "VAT-LAW-15", `${label}: a standard-rated (S) ${where} at 5%: right only for a supply under the 2020 transitional rules`, { stated: pct, computed: "15.00", line: lineId });
    if (cat !== "S" && p !== 0) fault("CATEGORY_RATE", rateRule(cat, where), `${label}: a ${cat === "Z" ? "zero-rated (Z)" : cat === "E" ? "exempt (E)" : "not subject to VAT (O)"} ${where} is at 0%`, { stated: pct, computed: "0.00", line: lineId });
  };
  for (const l of lines) checkCategory(kid(l, "Item", "ClassifiedTaxCategory"), "line", `line ${textOf(l, "ID") ?? ""}`, textOf(l, "ID") ?? undefined);
  for (const a of docAC) checkCategory(kid(a, "TaxCategory"), textOf(a, "ChargeIndicator") === "true" ? "charge" : "allowance", `the ${textOf(a, "ChargeIndicator") === "true" ? "charge" : "allowance"} «${textOf(a, "AllowanceChargeReason") ?? ""}»`);
  rule("BR-S-10"); rule("BR-KSA-23"); rule("BR-KSA-24"); rule("BR-KSA-69"); rule("BR-KSA-CL-04"); rule("BR-KSA-83"); rule("BR-45"); rule("BR-46"); rule("BR-47");
  for (const s of subs) {
    const tc = kid(s, "TaxCategory"); const cat = textOf(tc, "ID") ?? "";
    if (!has(s, "TaxableAmount")) fault("MISSING_FIELD", "BR-45", `the taxable amount of category ${cat} (BT-116)`);
    if (!has(s, "TaxAmount")) fault("MISSING_FIELD", "BR-46", `the VAT of category ${cat} (BT-117)`);
    if (!cat) { fault("MISSING_FIELD", "BR-47", "the category of a VAT breakdown (BT-118)"); continue; }
    checkCategory(tc, "breakdown", `the VAT breakdown of category ${cat}`);
    const tax = textOf(s, "TaxAmount");
    if (cat !== "S" && tax !== null && AMOUNT.test(tax) && Number(tax) !== 0) fault("ZERO_VAT", cat === "Z" ? "BR-Z-09" : cat === "E" ? "BR-E-09" : "BR-O-09", `the VAT of category ${cat} is zero`, { stated: tax, computed: "0.00" });
    const code = textOf(tc, "TaxExemptionReasonCode"); const reason = textOf(tc, "TaxExemptionReason");
    if (cat === "S") { if (code || reason) fault("S_WITH_REASON", "BR-S-10", "a standard-rated breakdown carries no exemption reason", { stated: code ?? reason ?? "" }); continue; }
    if (!code) fault("MISSING_FIELD", cat === "E" ? "BR-KSA-23" : cat === "O" ? "BR-KSA-24" : "BR-KSA-69", `the exemption reason code of category ${cat} (BT-121)`);
    else if (!VATEX[code]) fault("EXEMPTION_CODE", "BR-KSA-CL-04", `the exemption reason code of category ${cat} is one of ZATCA's list`, { stated: code });
    else if (VATEX[code].category !== cat) fault("EXEMPTION_CODE", "BR-KSA-CL-04", `the exemption reason code ${code} belongs to category ${VATEX[code].category}, not ${cat}`, { stated: code });
    if (!reason) fault("MISSING_FIELD", "BR-KSA-83", `the exemption reason text of category ${cat} (BT-120)`);
    // the published standard asks for the text that goes with the code (paragraph 11.2.4); ZATCA's validation file checks only that it is there. A text
    // that doesn't carry its code's words, or carries another code's, is asked, never passed over (quality, 2026-12-25)
    if (reason && code && VATEX[code]?.words.length) {
      const t = reason.toLowerCase(); const fits = (c: string) => VATEX[c].words.some(ws => ws.every(w => t.includes(w)));
      if (!fits(code)) { const own = code; const other = Object.keys(VATEX).find(c => c !== own && VATEX[c].words.length && fits(c)); question("EXEMPTION_TEXT", "BR-KSA-83", `the exemption reason text doesn't read as the text of ${code}${other ? ` (it reads as ${other}'s)` : ""}`, { stated: reason }); }
    }
    if ((code === "VATEX-SA-EDU" || code === "VATEX-SA-HEA")) {
      if (simplified && !buyerName) fault("MISSING_FIELD", "BR-KSA-25", `the buyer's name, as ${code} applies (BT-44)`);
      if (!bIds.some(b => b.attrs.schemeID === "NAT")) fault("BUYER_ID", "BR-KSA-49", `the buyer's national ID (NAT), as ${code} applies`);
    }
  }
  rule("BR-O-13");
  if (subs.some(s => textOf(s, "TaxCategory", "ID") === "O") && docAC.some(a => textOf(a, "ChargeIndicator") !== "true" && textOf(a, "TaxCategory", "ID") !== "O"))
    fault("O_WITH_OTHER_ALLOWANCE", "BR-O-13", "an invoice with an out-of-scope (O) breakdown has no document allowance in another category");

  // ----- lines -----
  rule("BR-21"); rule("BR-25"); rule("BR-KSA-52"); rule("BR-KSA-53"); rule("BR-41"); rule("BR-43"); rule("BR-KSA-20"); rule("BR-KSA-22"); rule("BR-KSA-CL-06"); rule("BR-KSA-EN16931-04"); rule("BR-KSA-EN16931-05"); rule("BR-KSA-EN16931-06"); rule("BR-KSA-EN16931-07"); rule("BR-KSA-EN16931-12");
  rule("BR-KSA-73"); rule("BR-KSA-74"); rule("BR-KSA-75"); rule("BR-KSA-76"); rule("BR-KSA-77"); rule("BR-KSA-78"); rule("BR-KSA-79"); rule("BR-KSA-80"); rule("BR-KSA-82");
  let prepaidSeen = BigInt(0); let prepayLines = 0;
  const cents = (t: string | null) => (t !== null && AMOUNT.test(t) ? BigInt(Math.round(Number(t) * 100)) : null);
  for (const l of lines) {
    const id = textOf(l, "ID"); const at = `line ${id ?? ""}`;
    if (!id) fault("MISSING_FIELD", "BR-21", "a line's ID (BT-126)");
    if (!has(l, "Item", "Name")) fault("MISSING_FIELD", "BR-25", `${at}: the item's name (BT-153)`, { line: id ?? undefined });
    const lt = kid(l, "TaxTotal");
    const ref = kid(l, "DocumentReference");
    const prepay = Boolean(ref);
    if (standard && !prepay) {
      if (!has(lt, "TaxAmount")) fault("MISSING_FIELD", "BR-KSA-52", `${at}: its VAT amount (KSA-11)`, { line: id ?? undefined });
      if (!has(lt, "RoundingAmount")) fault("MISSING_FIELD", "BR-KSA-53", `${at}: its amount with VAT (KSA-12)`, { line: id ?? undefined });
    }
    for (const ac of kids(l, "AllowanceCharge")) {
      const charge = textOf(ac, "ChargeIndicator") === "true";
      if (!has(ac, "Amount")) fault("MISSING_FIELD", charge ? "BR-43" : "BR-41", `${at}: the ${charge ? "charge" : "allowance"}'s amount`, { line: id ?? undefined });
      acRules(ac, at, charge, true, id ?? undefined);
    }
    const bq = textOf(l, "Price", "BaseQuantity");
    if (bq !== null && !(AMOUNT.test(bq) && Number(bq) > 0)) fault("BASE_QUANTITY", "BR-KSA-EN16931-12", `${at}: the price's base quantity is above zero`, { stated: bq, line: id ?? undefined });
    const pac = kid(l, "Price", "AllowanceCharge");
    if (pac) {
      // only an allowance on the price itself: its indicator is false (BR-KSA-EN16931-06, as ZATCA's schematron words it)
      if (textOf(pac, "ChargeIndicator") === "true") fault("PRICE_ALLOWANCE", "BR-KSA-EN16931-06", `${at}: a charge on the price itself is not allowed, only an allowance`, { stated: "true", line: id ?? undefined });
      const gross = cents(textOf(pac, "BaseAmount")); const off = cents(textOf(pac, "Amount")); const net = cents(textOf(l, "Price", "PriceAmount"));
      if (gross !== null && off !== null && net !== null && gross - off !== net) fault("NET_PRICE", "BR-KSA-EN16931-07", `${at}: the gross price − the price allowance = the net price`, { stated: textOf(l, "Price", "PriceAmount") ?? "", computed: ((Number(gross - off)) / 100).toFixed(2), line: id ?? undefined });
    }
    if (prepay) {
      prepayLines++;
      const type = textOf(ref, "DocumentTypeCode");
      if (type !== "386") fault("PREPAY_TYPE", "BR-KSA-74", `${at}: the prepayment's document type is 386`, { stated: type ?? "", line: id ?? undefined });
      const ps = kid(lt, "TaxSubtotal");
      const need: Array<[boolean, string]> = [[has(ref, "ID"), "its ID (KSA-26)"], [has(ref, "IssueDate"), "its issue date (KSA-28)"], [has(ref, "IssueTime"), "its issue time (KSA-29)"], [has(ps, "TaxableAmount"), "its taxable amount (KSA-31)"], [has(ps, "TaxAmount"), "its VAT (KSA-32)"], [has(ps, "TaxCategory", "ID"), "its VAT category (KSA-33)"], [has(ps, "TaxCategory", "Percent"), "its VAT rate (KSA-34)"]];
      const miss = need.filter(([ok]) => !ok).map(([, w]) => w);
      if (miss.length) fault("MISSING_FIELD", "BR-KSA-75", `${at}: the prepayment's ${miss.join(", ")}`, { line: id ?? undefined });
      const cat = textOf(ps, "TaxCategory", "ID"); const pct = textOf(ps, "TaxCategory", "Percent");
      if (cat && cat !== "S" && pct !== null && Number(pct) !== 0) fault("CATEGORY_RATE", cat === "Z" ? "BR-KSA-76" : cat === "E" ? "BR-KSA-77" : "BR-KSA-78", `${at}: a prepayment of category ${cat} is at 0%`, { stated: pct, computed: "0.00", line: id ?? undefined });
      if (cat === "S" && pct !== null && Number(pct) !== 15 && Number(pct) !== 5) fault("CATEGORY_RATE", "BR-KSA-84", `${at}: a standard-rated prepayment is at 15% (or 5%)`, { stated: pct, computed: "15.00", line: id ?? undefined });
      if (cat === "S" && pct !== null && Number(pct) === 5) question("RATE_FIVE", "VAT-LAW-15", `${at}: a standard-rated prepayment at 5%: right only for a supply under the 2020 transitional rules`, { stated: pct, computed: "15.00", line: id ?? undefined });
      // the prepayment's exemption reason (BR-KSA-93 to 96, BR-KSA-CL-07), as for a breakdown
      if (cat && cat !== "S") {
        const pcode = textOf(ps, "TaxCategory", "TaxExemptionReasonCode"); const ptext = textOf(ps, "TaxCategory", "TaxExemptionReason");
        if (!pcode) fault("MISSING_FIELD", cat === "Z" ? "BR-KSA-93" : cat === "E" ? "BR-KSA-94" : "BR-KSA-95", `${at}: the prepayment's exemption reason code (KSA-41)`, { line: id ?? undefined });
        else if (!VATEX[pcode] || VATEX[pcode].category !== cat) fault("EXEMPTION_CODE", "BR-KSA-CL-07", `${at}: the prepayment's exemption reason code is one of ZATCA's for category ${cat}`, { stated: pcode, line: id ?? undefined });
        if (!ptext) fault("MISSING_FIELD", "BR-KSA-96", `${at}: the prepayment's exemption reason text (KSA-42)`, { line: id ?? undefined });
      }
      const ptime = textOf(ref, "IssueTime");
      if (ptime && !/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?(Z|[+-]\d\d:\d\d)?$/.test(ptime)) fault("TIME_FORM", "BR-KSA-F-05", `${at}: the prepayment's issue time is hh:mm:ss`, { stated: ptime, line: id ?? undefined });
      const taxable = cents(textOf(ps, "TaxableAmount")); const tax = cents(textOf(ps, "TaxAmount"));
      if (taxable !== null && tax !== null && pct !== null && Number.isFinite(Number(pct))) {
        const expect = BigInt(Math.round((Number(taxable) * Number(pct)) / 100));
        const gap = expect > tax ? expect - tax : tax - expect;
        if (gap > BigInt(0)) (gap === BigInt(1) ? question : fault)("PREPAY_VAT", "BR-KSA-79", `${at}: the prepayment's taxable amount × its rate = its VAT`, { stated: textOf(ps, "TaxAmount") ?? "", computed: (Number(expect) / 100).toFixed(2), line: id ?? undefined });
        prepaidSeen += taxable + tax;
      }
      const zeros: Array<[string | null, string]> = [[textOf(l, "Price", "PriceAmount"), "its price"], [textOf(l, "LineExtensionAmount"), "its net amount"], [textOf(lt, "TaxAmount"), "its VAT"], [textOf(lt, "RoundingAmount"), "its amount with VAT"], ...kids(l, "AllowanceCharge").map(ac => [textOf(ac, "Amount"), "its allowance or charge"] as [string | null, string])];
      const nonZero = zeros.filter(([v]) => v !== null && AMOUNT.test(v) && Number(v) !== 0).map(([, w]) => w);
      if (nonZero.length) fault("PREPAY_LINE_NOT_ZERO", "BR-KSA-82", `${at}: a prepayment line shows zero for ${nonZero.join(", ")}`, { line: id ?? undefined });
    }
  }
  const prepaid = cents(textOf(lmt, "PrepaidAmount"));
  if (prepaid !== null && prepaid > BigInt(0)) {
    if (prepayLines === 0) fault("MISSING_FIELD", "BR-KSA-73", "the prepayment's details, as a prepaid amount is given (KSA-26 to KSA-34)");
    else if (prepaidSeen !== prepaid) fault("PREPAID_SUM", "BR-KSA-80", "the prepayments' taxable amounts + their VAT = the prepaid amount", { stated: textOf(lmt, "PrepaidAmount") ?? "", computed: (Number(prepaidSeen) / 100).toFixed(2) });
  }
  // ----- the document's allowances and charges -----
  rule("BR-31"); rule("BR-32"); rule("BR-36"); rule("BR-37"); rule("BR-KSA-19"); rule("BR-KSA-21");
  function acRules(ac: XmlNode, at: string, charge: boolean, line: boolean, lineId?: string) {
    const base = textOf(ac, "BaseAmount"); const factor = textOf(ac, "MultiplierFactorNumeric");
    if (factor !== null && base === null) fault("MISSING_FIELD", "BR-KSA-EN16931-04", `${at}: the base amount, as a percentage is given`, { line: lineId });
    if (base !== null && factor === null) fault("MISSING_FIELD", "BR-KSA-EN16931-05", `${at}: the percentage, as a base amount is given`, { line: lineId });
    if (charge) {
      const code = textOf(ac, "AllowanceChargeReasonCode"); const reason = textOf(ac, "AllowanceChargeReason");
      if (!code) fault("MISSING_FIELD", line ? "BR-KSA-20" : "BR-KSA-19", `${at}: the charge's reason code`, { line: lineId });
      if (!reason) fault("MISSING_FIELD", line ? "BR-KSA-22" : "BR-KSA-21", `${at}: the charge's reason`, { line: lineId });
      if (code && !CHARGE_CODES.has(code)) fault("CHARGE_CODE", "BR-KSA-CL-06", `${at}: the charge's reason code is an UNTDID 7161 code`, { stated: code, line: lineId });
    }
  }
  for (const a of docAC) {
    const charge = textOf(a, "ChargeIndicator") === "true";
    const at = `the ${charge ? "charge" : "allowance"} «${textOf(a, "AllowanceChargeReason") ?? ""}»`;
    if (!has(a, "Amount")) fault("MISSING_FIELD", charge ? "BR-36" : "BR-31", `${at}: its amount`);
    if (!has(a, "TaxCategory", "ID")) fault("MISSING_FIELD", charge ? "BR-37" : "BR-32", `${at}: its VAT category`);
    acRules(a, at, charge, false);
  }
  // ----- the rules of ZATCA's validation schematron beyond the readable copy of the standard -----
  ["BR-KSA-F-04", "BR-KSA-F-06", "BR-KSA-F-07", "BR-KSA-F-08", "BR-KSA-F-09", "BR-KSA-F-10", "BR-KSA-F-11", "BR-KSA-F-12", "BR-KSA-F-13", "BR-KSA-F-C-01", "BR-54", "BR-CL-KSA-14", "BR-CUSTOM-VALIDATION-01", "BR-KSA-85", "BR-KSA-86", "BR-KSA-87", "BR-KSA-88", "BR-KSA-89", "BR-KSA-90", "BR-KSA-91", "BR-KSA-92", "BR-KSA-97", "BR-KSA-99", "BR-KSA-84", "BR-S-05", "BR-KSA-93", "BR-KSA-94", "BR-KSA-95", "BR-KSA-96", "BR-KSA-CL-07", "BR-KSA-F-05", "BR-52"].forEach(rule);
  // F-04: amounts and quantities are not negative, where the schematron names them (a credit note's amounts are positive too)
  const nonNegative: Array<[XmlNode | undefined, string]> = [];
  for (const t of taxTotals) { nonNegative.push([kid(t, "TaxAmount"), "the VAT total"]); for (const st of kids(t, "TaxSubtotal")) { if (textOf(st, "TaxCategory", "ID") !== "O") nonNegative.push([kid(st, "TaxableAmount"), "a taxable amount"]); nonNegative.push([kid(st, "TaxAmount"), "a category's VAT"]); } }
  for (const a of docAC) nonNegative.push([kid(a, "Amount"), "an allowance or charge"], [kid(a, "BaseAmount"), "an allowance or charge's base"]);
  for (const k of ["LineExtensionAmount", "TaxExclusiveAmount", "TaxInclusiveAmount", "AllowanceTotalAmount", "ChargeTotalAmount", "PrepaidAmount"]) nonNegative.push([kid(lmt, k), k]);
  for (const l of lines) {
    nonNegative.push([kid(l, "InvoicedQuantity") ?? kid(l, "CreditedQuantity") ?? kid(l, "DebitedQuantity"), `line ${textOf(l, "ID") ?? ""}: its quantity`], [kid(l, "TaxTotal", "TaxAmount"), `line ${textOf(l, "ID") ?? ""}: its VAT`], [kid(l, "Price", "PriceAmount"), `line ${textOf(l, "ID") ?? ""}: its price`]);
    for (const ac of [...kids(l, "AllowanceCharge"), ...kids(kid(l, "Price"), "AllowanceCharge")]) nonNegative.push([kid(ac, "Amount"), `line ${textOf(l, "ID") ?? ""}: an allowance or charge`], [kid(ac, "BaseAmount"), `line ${textOf(l, "ID") ?? ""}: an allowance or charge's base`]);
    for (const st of kids(kid(l, "TaxTotal"), "TaxSubtotal")) nonNegative.push([kid(st, "TaxableAmount"), `line ${textOf(l, "ID") ?? ""}: a prepayment's taxable amount`], [kid(st, "TaxAmount"), `line ${textOf(l, "ID") ?? ""}: a prepayment's VAT`]);
  }
  nonNegative.push([kid(doc, "TaxExchangeRate", "CalculationRate"), "the exchange rate"]);
  for (const [n, w] of nonNegative) if (n && AMOUNT.test(n.text.trim()) && Number(n.text.trim()) < 0) fault("NEGATIVE", "BR-KSA-F-04", `${w} is not negative`, { stated: n.text.trim() });
  // F-06: field lengths (min, max) as the schematron sets them
  const lengths: Array<[string, XmlNode | undefined, number, number]> = [
    ["C1", kid(doc, "ID"), 1, 127], ["C3", kid(doc, "OrderReference", "ID"), 0, 127], ["C5", kid(doc, "ContractDocumentReference", "ID"), 0, 127], ["C4", kid(sAddr, "StreetName"), 1, 127], ["C6", kid(sAddr, "AdditionalStreetName"), 0, 127],
    ["C7", kid(sAddr, "CityName"), 1, 127], ["C8", kid(sAddr, "CountrySubentity"), 0, 127], ["C9", kid(sAddr, "CitySubdivisionName"), 1, 127], ["C10", kid(seller, "PartyLegalEntity", "RegistrationName"), 1, 1000],
    ["C11", kid(bAddr, "AdditionalStreetName"), 0, 127], [standard ? "C12" : "C32", kid(buyer, "PartyLegalEntity", "RegistrationName"), standard ? 1 : 0, 1000], [standard ? "C23" : "C24", kid(bAddr, "StreetName"), standard ? 1 : 0, 1000],
    [standard ? "C25" : "C26", kid(bAddr, "CityName"), standard ? 1 : 0, 127], ["C27", kid(bAddr, "CountrySubentity"), 0, 127], ["C28", kid(bAddr, "CitySubdivisionName"), 1, 127],
    ["C14", kid(doc, "PaymentMeans", "PayeeFinancialAccount", "PaymentNote"), 0, 127], ["C15", kid(doc, "PaymentMeans", "PayeeFinancialAccount", "ID"), 0, 127], ["C37", kid(buyer, "Contact", "Name"), 0, 1000], ["C38", kid(buyer, "Contact", "Note"), 0, 1000],
  ];
  for (const n of kids(doc, "Note")) lengths.push(["C2", n, 0, 1000]);
  for (const m of means) lengths.push(["C13", kid(m, "InstructionNote"), 1, 1000]);
  for (const r of refs) lengths.push(["C22", kid(r, "InvoiceDocumentReference", "ID"), 1, 5000]);
  for (const st of subs) lengths.push(["C16", kid(st, "TaxCategory", "TaxExemptionReason"), 1, 1000]);
  for (const a of docAC) lengths.push([textOf(a, "ChargeIndicator") === "true" ? "C33" : "C35", kid(a, "AllowanceChargeReason"), 1, 1000]);
  for (const l of lines) {
    lengths.push(["C17", kid(l, "ID"), 1, 6], ["C19", kid(l, "Item", "Name"), 3, 1000], ["C20", kid(l, "Item", "StandardItemIdentification", "ID"), 0, 127], ["C30", kid(l, "Item", "BuyersItemIdentification", "ID"), 0, 127], ["C31", kid(l, "Item", "SellersItemIdentification", "ID"), 0, 127]);
    for (const ac of kids(l, "AllowanceCharge")) lengths.push([textOf(ac, "ChargeIndicator") === "true" ? "C34" : "C36", kid(ac, "AllowanceChargeReason"), 1, 1000]);
    for (const st of kids(kid(l, "TaxTotal"), "TaxSubtotal")) lengths.push(["C39", kid(st, "TaxCategory", "TaxExemptionReason"), 1, 1000]);
  }
  for (const [c, n, min, max] of lengths) { if (!n) continue; const len = Array.from(n.text.trim()).length; if (len < min || len > max) fault("FIELD_LENGTH", "BR-KSA-F-06", `${n.name} is ${min ? `${min} to ` : "at most "}${max} characters (${c})`, { stated: String(len) }); }
  const unit = [...lines.map(l => (kid(l, "InvoicedQuantity") ?? kid(l, "CreditedQuantity"))?.attrs.unitCode ?? ""), ...lines.map(l => kid(l, "Price", "BaseQuantity")?.attrs.unitCode ?? "")].find(u => u.length > 127);
  if (unit) fault("FIELD_LENGTH", "BR-KSA-F-06", "a unit code is at most 127 characters (C18, C21)", { stated: String(unit.length) });
  if (sub && (sub.length < 7 || sub.length > 9)) fault("FIELD_LENGTH", "BR-KSA-F-06", "the transaction code is 7 to 9 characters (C40)", { stated: sub });
  // F-07 to F-13: the other IDs' forms, and the item's name, which ZATCA asks to recheck (its warnings): asked
  for (const [party, ids] of [["seller", sIds], ["buyer", bIds]] as const) for (const n of ids) {
    const v = n.text.trim(); const scheme = n.attrs.schemeID ?? "";
    if (scheme !== scheme.trim()) question("ID_FORM", "BR-KSA-F-12", `the ${party}'s ID type has spaces`, { stated: JSON.stringify(scheme) });
    const sch = scheme.trim();
    if (party === "buyer" && sch === "TIN" && !/^3\d{9}$/.test(v)) question("ID_FORM", "BR-KSA-F-07", "the buyer's TIN looks wrong (10 digits from 3)", { stated: v });
    if (sch === "CRN" && !/^\d{10}$/.test(v)) question("ID_FORM", "BR-KSA-F-08", `the ${party}'s commercial registration looks wrong (10 digits)`, { stated: v });
    if (sch === "700" && !/^7\d{9}$/.test(v)) question("ID_FORM", "BR-KSA-F-09", `the ${party}'s 700 number looks wrong (10 digits from 7)`, { stated: v });
    if (party === "buyer" && sch === "NAT" && !/^1\d{9}$/.test(v)) question("ID_FORM", "BR-KSA-F-10", "the buyer's national ID looks wrong (10 digits from 1)", { stated: v });
    if (party === "buyer" && sch === "IQA" && !/^2\d{9}$/.test(v)) question("ID_FORM", "BR-KSA-F-11", "the buyer's iqama looks wrong (10 digits from 2)", { stated: v });
    if (/^\d+$/.test(v) && /(01234567|12345678|23456789|76543210|87654321|98765432|(\d)\2{7})/.test(v)) question("ID_FORM", "BR-KSA-F-13", `the ${party}'s ID looks made up (a run of digits)`, { stated: v });
  }
  for (const l of lines) { const nm = textOf(l, "Item", "Name") ?? ""; if (/^\d+$/.test(nm)) question("ITEM_NAME", "BR-KSA-F-C-01", `line ${textOf(l, "ID") ?? ""}: the item's name is only digits, where VAT regulations (article 53) ask for a clear description`, { stated: nm, line: textOf(l, "ID") ?? undefined }); }
  for (const l of lines) for (const p of kids(kid(l, "Item"), "AdditionalItemProperty")) if (!has(p, "Name") || !has(p, "Value")) fault("MISSING_FIELD", "BR-54", `line ${textOf(l, "ID") ?? ""}: an item attribute's name and value (BT-160, BT-161)`);
  const qrText = textOf(docRef("QR"), "Attachment", "EmbeddedDocumentBinaryObject");
  if (qrText !== null && qrText.length > 1000) fault("FIELD_LENGTH", "BR-CL-KSA-14", "the QR code is at most 1,000 characters", { stated: String(qrText.length) });
  const sellerVat = textOf(seller, "PartyTaxScheme", "CompanyID");
  if (sellerVat && buyerVat && sellerVat === buyerVat) fault("SELLER_IS_BUYER", "BR-CUSTOM-VALIDATION-01", "the seller's VAT number is not the buyer's", { stated: buyerVat });
  const phone = textOf(buyer, "Contact", "Telephone"); if (phone && !/^(?:0|\+)[0-9]{4,15}$/.test(phone)) fault("CONTACT_FORM", "BR-KSA-85", "the buyer's phone starts with 0 or + and has 4 to 15 digits", { stated: phone });
  const mail = textOf(buyer, "Contact", "ElectronicMail"); if (mail && !/^(?:[a-zA-Z0-9](?:[_a-zA-Z0-9.-]*[a-zA-Z0-9_])?@(?:[a-zA-Z0-9]([-.\w]*[a-zA-Z0-9])+\.)+[a-zA-Z]{2,3}(?:;|$))+$/.test(mail)) fault("CONTACT_FORM", "BR-KSA-86", "the buyer's email has the form ZATCA sets", { stated: mail });
  const xr = kid(doc, "TaxExchangeRate");
  if (xr) {
    if (!has(xr, "SourceCurrencyCode") || !has(xr, "TargetCurrencyCode") || !has(xr, "CalculationRate")) fault("MISSING_FIELD", "BR-KSA-87", "the exchange rate's source currency, target currency and rate (KSA-37 to KSA-39)");
    if (has(xr, "SourceCurrencyCode") && textOf(xr, "SourceCurrencyCode") !== currency) fault("EXCHANGE_RATE", "BR-KSA-88", "the exchange rate's source currency is the invoice's", { stated: textOf(xr, "SourceCurrencyCode") ?? "" });
    if (has(xr, "TargetCurrencyCode") && textOf(xr, "TargetCurrencyCode") !== taxCurrency) fault("EXCHANGE_RATE", "BR-KSA-89", "the exchange rate's target currency is the tax currency", { stated: textOf(xr, "TargetCurrencyCode") ?? "" });
    const rateText = textOf(xr, "CalculationRate"); if (rateText && rateText.length >= 15) fault("EXCHANGE_RATE", "BR-KSA-90", "the exchange rate has at most 14 digits", { stated: rateText });
  }
  const legal = textOf(buyer, "PartyLegalEntity", "CompanyLegalForm"); if (legal !== null && legal !== "GOV") fault("B2G", "BR-KSA-91", "the buyer's legal form, where given, is GOV (a supply to government)", { stated: legal });
  // a supply to government (the transaction code's ninth position): the contract ID; the positions' meaning is read from the schematron's wording alone, so asked
  if (sub.length === 9 && sub.slice(7) === "01" && !has(doc, "ContractDocumentReference", "ID")) question("B2G", "BR-KSA-92", "a supply to government (transaction code ending 01) has no contract ID (BT-12)", { stated: sub });
  if (currency && currency !== "SAR") {
    const a = textOf(withSubs[0], "TaxAmount"); const b = textOf(withoutSubs[0], "TaxAmount");
    if (a && b && AMOUNT.test(a) && AMOUNT.test(b) && Number(a) > 0 && Math.round(Number(a) * 100) === Math.round(Number(b) * 100)) fault("VAT_TOTALS_SAME", "BR-KSA-97", `an invoice in ${currency} shows the same VAT total in ${currency} and in SAR`, { stated: a });
  }
  const bv = kid(buyer, "PartyTaxScheme", "CompanyID"); if (standard && bv && !bv.text.trim()) fault("MISSING_FIELD", "BR-KSA-99", "the buyer's VAT number is given empty (BT-48)");
  return { checks: out, ran: Array.from(ran) };
}


/** The coverage table: every business rule of the readable copy of the standard (section 13), plus the VAT law's 15% and the QR's content. */
const B = (id: string, what: string, how: string, codes: string[] = []): Rule => ({ id, what, status: "built", how, codes });
const Q = (id: string, what: string, how: string, codes: string[] = []): Rule => ({ id, what, status: "question", how, codes });
const GATE = "the file is named as breaking the standard, with what it lacks, and never half-read";
export const RULES: Rule[] = [
  B("BR-02", "invoice number", GATE), B("BR-03", "issue date", GATE), B("BR-04", "invoice type code", GATE), B("BR-05", "invoice currency code", GATE),
  B("BR-06", "seller's name", "fault when missing", ["MISSING_FIELD"]), B("BR-08", "seller's address", "fault when missing", ["MISSING_FIELD"]), B("BR-09", "seller's country code", "fault when missing", ["MISSING_FIELD"]),
  B("BR-10", "buyer's address (tax invoices)", "fault when missing on a tax invoice", ["MISSING_FIELD"]),
  B("BR-13", "total without VAT", GATE), B("BR-14", "total with VAT", GATE), B("BR-15", "amount payable", GATE), B("BR-16", "at least one line", GATE),
  B("BR-21", "line ID", "fault when missing", ["MISSING_FIELD"]), B("BR-22", "line quantity", GATE), B("BR-24", "line net amount", GATE), B("BR-25", "item name", "fault when missing", ["MISSING_FIELD"]), B("BR-26", "item net price", GATE),
  B("BR-31", "document allowance amount", "fault when missing", ["MISSING_FIELD"]), B("BR-32", "document allowance VAT category", "fault when missing", ["MISSING_FIELD"]),
  B("BR-36", "document charge amount", "fault when missing", ["MISSING_FIELD"]), B("BR-37", "document charge VAT category", "fault when missing", ["MISSING_FIELD"]),
  B("BR-41", "line allowance amount", "fault when missing", ["MISSING_FIELD"]), B("BR-43", "line charge amount", "fault when missing", ["MISSING_FIELD"]),
  B("BR-45", "breakdown taxable amount", "fault when missing", ["MISSING_FIELD"]), B("BR-46", "breakdown VAT amount", "fault when missing", ["MISSING_FIELD"]), B("BR-47", "breakdown VAT category", "fault when missing", ["MISSING_FIELD"]), B("BR-48", "breakdown and line VAT rate (except O)", "fault when missing", ["MISSING_FIELD"]),
  B("BR-49", "payment means code", "fault when a payment means has none", ["MISSING_FIELD"]), B("BR-53", "VAT total in the tax currency", "fault when missing; every VAT total in the invoice's currency must agree with the breakdown's; the SAR total of an invoice in another currency is checked against the rate the file states (a halala off: a question), and asked where the file states no rate", ["MISSING_FIELD", "VAT_TOTALS_AGREE", "VAT_TOTAL_TAX_CURRENCY", "VAT_TOTAL_NO_RATE"]),
  B("BR-55", "ID of the invoice referred to", "fault when missing", ["MISSING_FIELD"]),
  B("BR-CO-04", "line VAT category", GATE), B("BR-CO-10", "lines add up to the items' total", "exact decimals", ["LINES_SUM"]), B("BR-CO-11", "allowances add up", "exact decimals", ["ALLOWANCES_SUM"]), B("BR-CO-12", "charges add up", "exact decimals", ["CHARGES_SUM"]),
  B("BR-CO-13", "items − allowances + charges = before VAT", "exact decimals", ["BEFORE_VAT"]), B("BR-CO-14", "breakdown VAT adds up to the VAT total", "exact decimals", ["VAT_TOTAL"]), B("BR-CO-15", "before VAT + VAT = with VAT", "exact decimals", ["TOTAL_WITH_VAT"]),
  B("BR-CO-16", "with VAT − prepaid + rounding = payable", "exact decimals", ["PAYABLE"]), B("BR-CO-17", "taxable × rate = VAT, half up", "exact decimals; one halala off is a question (VAT worked out line by line)", ["VAT_AMOUNT"]), B("BR-CO-18", "at least one VAT breakdown", GATE),
  B("BR-S-06", "standard-rated document allowance rate above 0", "fault; with the VAT law, at 15%", ["CATEGORY_RATE"]), B("BR-S-07", "standard-rated document charge rate above 0", "fault; with the VAT law, at 15%", ["CATEGORY_RATE"]),
  B("BR-S-08", "standard-rated taxable amount", "exact decimals per category and rate", ["VAT_TAXABLE"]), B("BR-S-09", "standard-rated VAT", "exact decimals", ["VAT_AMOUNT"]), B("BR-S-10", "no exemption reason on a standard-rated breakdown", "fault", ["S_WITH_REASON"]),
  B("BR-KSA-84", "a standard-rated rate is 15 or 5 (schematron)", "fault at any other rate", ["CATEGORY_RATE"]),
  B("BR-S-05", "a standard-rated line's rate above 0 (schematron)", "fault", ["CATEGORY_RATE"]), B("BR-S-01", "a standard-rated breakdown where standard-rated lines are (schematron)", "fault", ["VAT_CATEGORY_MISSING"]),
  Q("VAT-LAW-15", "15% is the VAT law's rate since 1 July 2020; 5% stands only for supplies under the 2020 transitional rules (not a rule of the XML standard)", "asked at 5%, which ZATCA's validator accepts (BR-KSA-84): 5% was the rate before 1 July 2020 and stands only for a supply from before then", ["RATE_FIVE"]),
  B("BR-Z-01", "a zero-rated breakdown where zero-rated lines are", "fault", ["VAT_CATEGORY_MISSING"]), B("BR-Z-05", "zero-rated line at 0%", "fault", ["CATEGORY_RATE"]), B("BR-Z-06", "zero-rated document allowance at 0%", "fault", ["CATEGORY_RATE"]), B("BR-Z-07", "zero-rated document charge at 0%", "fault", ["CATEGORY_RATE"]),
  B("BR-Z-08", "zero-rated taxable amount", "exact decimals", ["VAT_TAXABLE"]), B("BR-Z-09", "zero-rated VAT is zero", "fault", ["ZERO_VAT"]),
  B("BR-E-01", "an exempt breakdown where exempt lines are", "fault", ["VAT_CATEGORY_MISSING"]), B("BR-E-05", "exempt line at 0%", "fault", ["CATEGORY_RATE"]), B("BR-E-06", "exempt document allowance at 0%", "fault", ["CATEGORY_RATE"]), B("BR-E-07", "exempt document charge at 0%", "fault", ["CATEGORY_RATE"]),
  B("BR-E-08", "exempt taxable amount", "exact decimals", ["VAT_TAXABLE"]), B("BR-E-09", "exempt VAT is zero", "fault", ["ZERO_VAT"]),
  B("BR-O-01", "an out-of-scope breakdown where out-of-scope lines are", "fault", ["VAT_CATEGORY_MISSING"]), B("BR-O-08", "out-of-scope taxable amount", "exact decimals", ["VAT_TAXABLE"]), B("BR-O-09", "out-of-scope VAT is zero", "fault", ["ZERO_VAT"]),
  B("BR-O-13", "no document allowance of another category beside an out-of-scope breakdown", "fault", ["O_WITH_OTHER_ALLOWANCE"]),
  ...["01", "02", "05", "06", "09", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "23", "24", "25", "27", "28"].map(n => B(`BR-DEC-${n}`, "at most two decimals", "fault at three or more", ["DECIMALS"])),
  B("BR-CL-01", "document type code (UNTDID 1001)", GATE), B("BR-CL-03", "currency codes (ISO 4217)", "fault for a code not in ISO 4217 (the list of Node's Intl)", ["CURRENCY_CODE"]), B("BR-CL-04", "invoice currency (ISO 4217)", "fault; the file is also held at the first gate when no amount is in a currency", ["CURRENCY_CODE"]), B("BR-CL-05", "tax currency (ISO 4217)", "fault for a code not in ISO 4217; any other than SAR is BR-KSA-EN16931-02", ["CURRENCY_CODE"]),
  B("BR-CL-14", "country codes (ISO 3166-1)", "fault for a code Intl does not know", ["COUNTRY_CODE"]), B("BR-CL-16", "payment means codes (UNCL4461)", "fault for a code of another form (UNCL4461 codes are 1 to 97, or ZZZ); a code of that form outside the KSA subset is asked (BR-KSA-16)", ["PAYMENT_MEANS"]), B("BR-CL-18", "VAT categories (UNCL5305)", "fault for a code not in UNCL5305; one of its codes other than S, Z, E, O is BR-KSA-18", ["CATEGORY_CODE"]),
  B("BR-KSA-03", "UUID of letters, digits, dashes", "fault", ["UUID_FORM"]), B("BR-KSA-04", "issue date not later than today", "fault, by Riyadh's date", ["ISSUE_DATE_FUTURE"]), B("BR-KSA-05", "type code 388, 381, 383 or 386", GATE), B("BR-KSA-06", "the seven-position subtype", GATE),
  B("BR-KSA-07", "no self-billing on an export invoice", "fault", ["EXPORT_SELF_BILLED"]), B("BR-KSA-08", "seller's other ID once, of an allowed type, letters and digits", "fault when absent, twice, of another type or with other characters", ["SELLER_ID"]),
  B("BR-KSA-09", "seller's street, building number, postal code, city, district, country", "fault for each missing", ["MISSING_FIELD"]), B("BR-KSA-10", "buyer's street, city, country (tax invoices)", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-11", "out-of-scope line at 0% where a rate is given", "fault", ["CATEGORY_RATE"]), B("BR-KSA-12", "out-of-scope document allowance at 0%", "fault", ["CATEGORY_RATE"]), B("BR-KSA-13", "out-of-scope document charge at 0%", "fault", ["CATEGORY_RATE"]),
  B("BR-KSA-14", "buyer's other ID of an allowed type, letters and digits", "fault for another type or other characters", ["BUYER_ID"]), B("BR-KSA-15", "supply date on a tax invoice", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-16", "payment means code from the KSA subset of UNTDID 4461", "fault for a code outside the schematron's list", ["PAYMENT_MEANS"]), B("BR-KSA-17", "the reason for a credit or debit note", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-18", "VAT category S, Z, E or O", "fault", ["CATEGORY_CODE"]), B("BR-KSA-19", "document charge reason code", "fault", ["MISSING_FIELD"]), B("BR-KSA-20", "line charge reason code", "fault", ["MISSING_FIELD"]), B("BR-KSA-21", "document charge reason", "fault", ["MISSING_FIELD"]), B("BR-KSA-22", "line charge reason", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-23", "exemption reason code on an exempt breakdown", "fault", ["MISSING_FIELD"]), B("BR-KSA-24", "exemption reason code on an out-of-scope breakdown", "fault", ["MISSING_FIELD"]), B("BR-KSA-25", "buyer's name on a simplified invoice with an education or health exemption", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-26", "previous invoice hash is base64 SHA-256", "fault when not base64 or not given as text/plain (what the schematron checks); asked when it doesn't decode to a SHA-256 hash, which the published standard asks and the schematron doesn't check; its value against the previous invoice is not recomputed (see SIGNATURE-VALUE)", ["PIH_FORM", "PIH_LENGTH"]),
  B("BR-KSA-27", "QR code present", "fault", ["MISSING_FIELD"]), B("BR-KSA-28", "stamp's signature information ID", "fault for another value", ["SIGNATURE_IDS"]), B("BR-KSA-29", "stamp's referenced and signature IDs", "fault for another value", ["SIGNATURE_IDS"]), B("BR-KSA-30", "stamp's signature method", "fault for another value", ["SIGNATURE_METHOD"]),
  B("BR-KSA-31", "simplified invoices: third-party, nominal or summary flags only", "fault", ["SIMPLIFIED_FLAGS"]), B("BR-KSA-33", "invoice counter present", "fault", ["MISSING_FIELD"]), B("BR-KSA-34", "invoice counter digits only", "fault", ["ICV_FORM"]),
  B("BR-KSA-35", "supply date where a supply end date is", "fault", ["MISSING_FIELD"]), B("BR-KSA-36", "supply end date not before the supply date", "fault", ["SUPPLY_DATES"]), B("BR-KSA-37", "seller's building number four digits", "fault", ["ADDRESS_FORM"]),
  B("BR-KSA-39", "seller's VAT number present", GATE), B("BR-KSA-40", "seller's VAT number 15 digits from 3 to 3", "fault", ["SELLER_VAT_FORM"]), B("BR-KSA-42", "buyer's name on a tax invoice", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-44", "buyer's VAT number 15 digits from 3 to 3 (not export)", "fault", ["BUYER_VAT_FORM"]), B("BR-KSA-46", "no buyer VAT number on an export invoice", "fault", ["EXPORT_BUYER_VAT"]), B("BR-KSA-49", "buyer's national ID with an education or health exemption", "fault", ["BUYER_ID"]),
  B("BR-KSA-51", "line net + line VAT = line amount with VAT", "exact decimals", ["LINE_WITH_VAT"]), B("BR-KSA-52", "line VAT on a tax invoice", "fault", ["MISSING_FIELD"]), B("BR-KSA-53", "line amount with VAT on a tax invoice", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-56", "billing reference on a credit or debit note", "fault", ["MISSING_FIELD"]), B("BR-KSA-60", "stamp on a simplified invoice", "fault", ["MISSING_FIELD"]), B("BR-KSA-61", "previous invoice hash present", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-63", "Saudi buyer's full address (tax invoices)", "fault", ["MISSING_FIELD"]), B("BR-KSA-66", "seller's postal code five digits", "fault", ["ADDRESS_FORM"]), B("BR-KSA-67", "Saudi buyer's postal code five digits", "fault", ["ADDRESS_FORM"]),
  B("BR-KSA-68", "tax currency code present", "fault", ["MISSING_FIELD"]), B("BR-KSA-69", "exemption reason code on a zero-rated breakdown", "fault", ["MISSING_FIELD"]), B("BR-KSA-70", "issue time hh:mm:ss or hh:mm:ssZ", "fault", ["MISSING_FIELD", "TIME_FORM"]),
  B("BR-KSA-71", "buyer's name on a summary invoice", "fault", ["MISSING_FIELD"]), B("BR-KSA-72", "supply date and end date on a summary invoice", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-73", "prepayment details where a prepaid amount is", "fault", ["MISSING_FIELD"]), B("BR-KSA-74", "prepayment document type 386", "fault", ["PREPAY_TYPE"]), B("BR-KSA-75", "prepayment's ID, dates, taxable amount, VAT, category, rate", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-76", "zero-rated prepayment at 0%", "fault", ["CATEGORY_RATE"]), B("BR-KSA-77", "exempt prepayment at 0%", "fault", ["CATEGORY_RATE"]), B("BR-KSA-78", "out-of-scope prepayment at 0%", "fault", ["CATEGORY_RATE"]),
  B("BR-KSA-79", "prepayment taxable × rate = its VAT", "fault; a halala off is a question", ["PREPAY_VAT"]), B("BR-KSA-80", "prepayments' taxable + VAT = prepaid amount", "fault", ["PREPAID_SUM"]),
  B("BR-KSA-81", "buyer's other ID where no buyer VAT number (tax invoices)", "fault", ["MISSING_FIELD"]), B("BR-KSA-82", "a prepayment line shows zeros", "fault", ["PREPAY_LINE_NOT_ZERO"]),
  B("BR-KSA-83", "exemption reason text from ZATCA's list", "fault when missing; asked when the text doesn't read as its code's (paragraph 11.2.4 of the published standard), which ZATCA's validator doesn't check (its exact-text check is commented out in the schematron)", ["MISSING_FIELD", "EXEMPTION_TEXT"]),
  ...["01", "02", "03", "04", "06"].map(n => B(`BR-KSA-DEC-${n}`, n === "01" ? "allowance percentage 0–100, two decimals, no %" : n === "02" ? "VAT rate 0–100, two decimals, no %" : "at most two decimals", "fault", [n === "01" || n === "02" ? "PERCENT_FORM" : "DECIMALS"])),
  B("BR-KSA-CL-01", "currency codes ISO 4217:2015", "fault, with BR-CL-04 (the list of Node's Intl, ISO 4217's current codes)", ["CURRENCY_CODE"]), B("BR-KSA-CL-02", "every amount in the invoice's currency (but the tax-currency VAT total)", "fault", ["CURRENCY_ID"]),
  B("BR-KSA-CL-03", "attachment MIME codes from the IANA subset", "fault for a type outside the schematron's list of 11", ["MIME_CODE"]),
  B("BR-KSA-CL-04", "exemption reason code from ZATCA's list", "fault for a code not in the schematron's list or of another category (20 VATEX codes)", ["EXEMPTION_CODE"]),
  B("BR-KSA-CL-06", "charge reason codes from UNTDID 7161", "fault for a code outside the schematron's list of UNTDID 7161", ["CHARGE_CODE"]),
  B("BR-KSA-EN16931-01", "business process reporting:1.0", "fault", ["PROFILE"]), B("BR-KSA-EN16931-02", "tax currency SAR", "fault", ["TAX_CURRENCY"]), B("BR-KSA-EN16931-03", "allowance or charge = base × percentage", "exact decimals, on the document and on each line", ["ALLOWANCE_AMOUNT", "CHARGE_AMOUNT"]),
  B("BR-KSA-EN16931-04", "base amount where a percentage is", "fault", ["MISSING_FIELD"]), B("BR-KSA-EN16931-05", "percentage where a base amount is", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-EN16931-06", "no charge on the price itself, only an allowance (indicator false)", "fault for a charge on the price", ["PRICE_ALLOWANCE"]), B("BR-KSA-EN16931-07", "net price = gross price − price allowance", "fault", ["NET_PRICE"]),
  B("BR-KSA-EN16931-08", "one VAT total with a breakdown", "fault", ["TAX_TOTALS"]), B("BR-KSA-EN16931-09", "one VAT total without a breakdown", "fault", ["TAX_TOTALS"]),
  B("BR-KSA-EN16931-11", "line net = quantity × price ÷ base quantity ± its allowances and charges", "exact decimals", ["LINE_NET"]), B("BR-KSA-EN16931-12", "base quantity above zero", "fault", ["BASE_QUANTITY"]),
  B("BR-KSA-F-01", "dates YYYY-MM-DD", "fault for every date in the file", ["DATE_FORM"]), B("BR-KSA-F-02", "allowance or charge indicator false or true", "fault for any other spelling", ["INDICATOR_FORM"]),
  B("CALC-LINE-VAT", "line net × rate = line VAT (KSA-11, section on line VAT)", "exact decimals; a halala off is a question", ["LINE_VAT"]),
  B("QR-CONTENT", "the QR's seller VAT number, total with VAT and VAT = the file's (KSA-14)", "fault", ["QR_TOTAL", "QR_VAT", "QR_SELLER_VAT", "QR_READ"]),
  // read in ZATCA's validation schematron (SDK 3.4.8), past the readable pages of the standard
  B("BR-KSA-F-04", "amounts and quantities not negative", "fault, on the fields the schematron names", ["NEGATIVE"]), B("BR-KSA-F-05", "prepayment issue time hh:mm:ss", "fault", ["TIME_FORM"]),
  B("BR-KSA-F-06", "field lengths (C1 to C40)", "fault for each field outside its limits", ["FIELD_LENGTH"]),
  Q("BR-KSA-F-07", "buyer TIN: 10 digits from 3", "asked (ZATCA: «appears to be incorrect»)", ["ID_FORM"]), Q("BR-KSA-F-08", "CRN: 10 digits", "asked", ["ID_FORM"]), Q("BR-KSA-F-09", "700 number: 10 digits from 7", "asked", ["ID_FORM"]),
  Q("BR-KSA-F-10", "buyer national ID: 10 digits from 1", "asked", ["ID_FORM"]), Q("BR-KSA-F-11", "buyer iqama: 10 digits from 2", "asked", ["ID_FORM"]), Q("BR-KSA-F-12", "an ID type with spaces", "asked", ["ID_FORM"]),
  Q("BR-KSA-F-13", "an ID that is a run of digits", "asked", ["ID_FORM"]), Q("BR-KSA-F-C-01", "an item name that is only digits (VAT regulations, article 53)", "asked", ["ITEM_NAME"]),
  B("BR-52", "a supporting document has its reference", "fault", ["MISSING_FIELD"]), B("BR-54", "an item attribute has its name and value", "fault", ["MISSING_FIELD"]), B("BR-CL-KSA-14", "QR at most 1,000 characters", "fault", ["FIELD_LENGTH"]),
  B("BR-CUSTOM-VALIDATION-01", "the seller's VAT number is not the buyer's", "fault", ["SELLER_IS_BUYER"]), B("BR-KSA-85", "buyer's phone form", "fault", ["CONTACT_FORM"]), B("BR-KSA-86", "buyer's email form", "fault", ["CONTACT_FORM"]),
  B("BR-KSA-87", "an exchange rate with its source, target and rate", "fault", ["MISSING_FIELD"]), B("BR-KSA-88", "exchange rate source = invoice currency", "fault", ["EXCHANGE_RATE"]), B("BR-KSA-89", "exchange rate target = tax currency", "fault", ["EXCHANGE_RATE"]),
  B("BR-KSA-90", "exchange rate at most 14 digits", "fault", ["EXCHANGE_RATE"]), B("BR-KSA-91", "buyer's legal form GOV where given (supplies to government)", "fault", ["B2G"]),
  Q("BR-KSA-92", "a supply to government carries its contract ID", "asked: which positions of the transaction code mark it is read from the schematron's wording alone", ["B2G"]),
  B("BR-KSA-93", "zero-rated prepayment's reason code", "fault", ["MISSING_FIELD"]), B("BR-KSA-94", "exempt prepayment's reason code", "fault", ["MISSING_FIELD"]), B("BR-KSA-95", "out-of-scope prepayment's reason code", "fault", ["MISSING_FIELD"]),
  B("BR-KSA-96", "prepayment's exemption reason text", "fault", ["MISSING_FIELD"]), B("BR-KSA-CL-07", "prepayment's reason code from ZATCA's list for its category", "fault", ["EXEMPTION_CODE"]),
  B("BR-KSA-97", "an invoice in another currency doesn't show the same VAT total in it and in SAR", "fault", ["VAT_TOTALS_SAME"]), B("BR-KSA-99", "the buyer's VAT number, where its field is given, not empty", "fault", ["MISSING_FIELD"]),
  { id: "BR-KSA-98", what: "a simplified invoice reported to ZATCA within 24 hours of its issue", status: "not-covered", how: "when ZATCA received it is not in the file; a simplified invoice is therefore never called fully checked", codes: [] },
  { id: "SIGNATURE-VALUE", what: "the stamp's signature and the hash chain's values", status: "not-covered", how: "verifying them needs ZATCA's certificates and the canonical form of the XML; ZATCA checks them when the invoice is cleared or reported. We check that the stamp and hash are present and of the right form", codes: [] },
];
/** what a file is not checked against: the stamp's values on every file, the 24-hour reporting on a simplified one */
export const notCoveredFor = (simplified: boolean) => RULES.filter(r => r.status === "not-covered" && (r.id !== "BR-KSA-98" || simplified)).map(r => `${r.id}: ${r.how}`);
