/**
 * Exact input instead of reading a page (coordinator 2026-12-24, after v5): a Saudi e-invoice's own structured data, the UBL 2.1 XML that ZATCA's
 * Phase 2 has the seller give the buyer (as an XML file, or embedded in a PDF/A-3), recomputed with exact decimals by the rules of ZATCA's XML
 * Implementation Standard (19 May 2023): each line's net amount, the lines' sum (BR-CO-10), allowances and charges (BR-CO-11/12), the amount before
 * VAT (BR-CO-13), the VAT of each category and rate (BR-CO-17, half-up to two decimals), the VAT total (BR-CO-14), the total with VAT (BR-CO-15),
 * the amount payable (BR-CO-16), each line's VAT and amount with VAT (BR-KSA-51), and the QR's totals against the XML's own. No page text is used for
 * any verdict. A file with no structured data is said to have none, with no verdict.
 */

// ---------- a small XML reader: elements by local name, attributes, text (UBL is plain, well-formed XML) ----------
import { ruleChecks, notCoveredFor } from "./zatcaRules";
export type XmlNode = { name: string; attrs: Record<string, string>; children: XmlNode[]; text: string };
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescape = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e] ?? m));
const local = (q: string) => q.slice(q.indexOf(":") + 1);
export function parseXml(xml: string): XmlNode | null {
  const root: XmlNode = { name: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  const re = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) top.text += m[1];
    else if (m[2] !== undefined) { if (stack.length < 2 || local(m[2]) !== top.name) return null; stack.pop(); }
    else if (m[3] !== undefined) {
      const attrs: Record<string, string> = {};
      for (const a of Array.from(m[4].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))) attrs[local(a[1])] = unescape(a[2] ?? a[3] ?? "");
      const node: XmlNode = { name: local(m[3]), attrs, children: [], text: "" };
      top.children.push(node);
      if (!m[5]) stack.push(node);
    } else if (m[6] !== undefined) top.text += unescape(m[6]);
  }
  return stack.length === 1 ? root.children.find(n => n.name !== "#text") ?? null : null;
}
const kids = (n: XmlNode | undefined, name: string) => (n ? n.children.filter(c => c.name === name) : []);
const kid = (n: XmlNode | undefined, ...path: string[]) => path.reduce<XmlNode | undefined>((at, name) => kids(at, name)[0], n);
const textOf = (n: XmlNode | undefined, ...path: string[]) => { const k = kid(n, ...path); return k ? k.text.trim() : null; };

// ---------- exact decimals: amounts as scaled integers (BigInt, 10^-8), rounded half up to two places where ZATCA rounds ----------
const SCALE = BigInt(100000000);
export type Dec = bigint;
export function dec(text: string | null): Dec | null {
  if (text === null) return null;
  const m = /^\s*(-)?(\d+)(?:\.(\d{1,8}))?\s*$/.exec(text);
  if (!m) return null;
  const v = BigInt(m[2]) * SCALE + BigInt((m[3] ?? "").padEnd(8, "0") || "0");
  return m[1] ? -v : v;
}
const mul = (a: Dec, b: Dec) => (a * b) / SCALE; // exact to 10^-8 for amounts with at most 8 decimals each... truncation below 10^-8 only
const div = (a: Dec, b: Dec) => (a * SCALE) / b;
/** half up to two decimals, as ZATCA's standard rounds (section 10) */
export const round2 = (a: Dec) => { const unit = SCALE / BigInt(100); const sign = a < BigInt(0) ? -BigInt(1) : BigInt(1); const abs = a < BigInt(0) ? -a : a; return sign * (((abs + unit / BigInt(2)) / unit) * unit); };
export const show = (a: Dec) => { const sign = a < BigInt(0) ? "-" : ""; const abs = a < BigInt(0) ? -a : a; const whole = abs / SCALE; const frac = (abs % SCALE).toString().padStart(8, "0").replace(/0+$/, ""); return `${sign}${whole}${frac.length ? "." + (frac.length < 2 ? frac.padEnd(2, "0") : frac) : ".00"}`; };
const sum = (xs: Dec[]) => xs.reduce((a, b) => a + b, BigInt(0));

// ---------- the QR's TLV (tags 1 to 9), base64 ----------
export function readQr(b64: string): Record<number, string> | null {
  let bytes: Buffer;
  try { bytes = Buffer.from(b64.replace(/\s+/g, ""), "base64"); } catch { return null; }
  const out: Record<number, string> = {};
  for (let i = 0; i + 1 < bytes.length;) {
    const tag = bytes[i]; const len = bytes[i + 1];
    if (i + 2 + len > bytes.length) return null;
    out[tag] = tag <= 5 ? bytes.subarray(i + 2, i + 2 + len).toString("utf8") : bytes.subarray(i + 2, i + 2 + len).toString("base64");
    i += 2 + len;
  }
  return out[1] !== undefined && out[4] !== undefined ? out : null;
}

/** level: a fault breaks a rule of the standard; a question is a rule we are not sure the standard holds that strictly (a one-halala difference where
 *  lines may be rounded one by one), said as a question and never as a fault (coordinator 2026-12-24). */
export type ZatcaCheck = { code: string; ok: boolean; detail: string; computed?: string; stated?: string; line?: string; level?: "fault" | "question"; rule?: string };
export type ZatcaResult =
  | { structured: false; reason: "NOT_XML" | "NO_EMBEDDED_XML" | "NOT_AN_INVOICE" | "UNREADABLE" | "DTD_REFUSED" | "TOO_BIG" | "BREAKS_STANDARD" | "BREAKS_UBL"; missing?: string[]; problems?: UblProblem[]; invoiceId?: string }
  | {
    structured: true; source: "xml" | "pdfa3";
    invoice: { id: string | null; uuid: string | null; icv: string | null; billingRef: string | null; buyerVatRead?: string | null; issueDate: string | null; issueTime: string | null; type: "standard" | "simplified" | "other"; document: "invoice" | "credit" | "debit" | "prepayment" | "other"; currency: string | null; sellerName: string | null; sellerVat: string | null; buyerName: string | null; buyerVat: string | null; taxExclusive: string | null; vat: string | null; total: string | null; payable: string | null; linesTotal: string | null; allowances: string; charges: string; prepaid: string; rounding: string };
    lines: Array<{ id: string; name: string; quantity: string; net: string; category: string; rate: string }>;
    vatByRate: Array<{ category: string; rate: string; taxable: string; vat: string }>;
    checks: ZatcaCheck[];
    /** every business rule that ran on this file, and those of the standard that could not (named, so the file is never called fully checked past them) */
    rulesRan: string[]; notCovered: string[];
    verdict: "ok" | "bad" | "question";
  };

const TYPE: Record<string, "invoice" | "credit" | "debit" | "prepayment"> = { "388": "invoice", "381": "credit", "383": "debit", "386": "prepayment" };

/** UBL 2.1's own layer, under ZATCA's rules: the data types every field has (an amount carries its currency, an attached file its type, a number is
 *  a number, a date a date) and the fields that appear once. Element order and the full schema are not checked here (the schema files are not
 *  in hand yet): the result says so, and never that ZATCA would accept the file. */
export type UblProblem = { field: string; problem: "NO_CURRENCY" | "NO_MIME" | "NOT_NUMBER" | "NOT_DATE" | "NOT_TIME" | "NOT_BOOLEAN" | "REPEATED" | "MISSING" | "NOT_VAT"; got?: string; line?: string };
/** Children each aggregate must have: UBL 2.1's own minimum of one (U), or ZATCA's standard where UBL leaves it optional (Z). */
const REQUIRED_IN: Record<string, string[]> = {
  "": ["ID", "IssueDate", "AccountingSupplierParty", "AccountingCustomerParty", "LegalMonetaryTotal"], // U; the lines are counted by the standard's own gate
  TaxTotal: ["TaxAmount"], TaxSubtotal: ["TaxAmount", "TaxCategory"], TaxCategory: ["TaxScheme"], ClassifiedTaxCategory: ["TaxScheme"], PartyTaxScheme: ["TaxScheme"], // U
  TaxScheme: ["ID"], // Z: ZATCA's standard fixes the tax scheme as VAT
  AllowanceCharge: ["ChargeIndicator", "Amount"], LegalMonetaryTotal: ["PayableAmount"], Price: ["PriceAmount"], TaxExchangeRate: ["SourceCurrencyCode", "TargetCurrencyCode"], // U
  PaymentMeans: ["PaymentMeansCode"], PartyIdentification: ["ID"], AdditionalDocumentReference: ["ID"], InvoiceDocumentReference: ["ID"], Signature: ["ID"], // U
};
const ONCE_IN_DOC = ["UBLExtensions", "ProfileID", "ID", "UUID", "IssueDate", "IssueTime", "InvoiceTypeCode", "DocumentCurrencyCode", "TaxCurrencyCode", "AccountingSupplierParty", "AccountingCustomerParty", "LegalMonetaryTotal"];
const ONCE_IN: Record<string, string[]> = {
  LegalMonetaryTotal: ["LineExtensionAmount", "TaxExclusiveAmount", "TaxInclusiveAmount", "AllowanceTotalAmount", "ChargeTotalAmount", "PrepaidAmount", "PayableRoundingAmount", "PayableAmount"],
  InvoiceLine: ["ID", "InvoicedQuantity", "LineExtensionAmount", "Item", "Price"], CreditNoteLine: ["ID", "CreditedQuantity", "LineExtensionAmount", "Item", "Price"], DebitNoteLine: ["ID", "DebitedQuantity", "LineExtensionAmount", "Item", "Price"],
  TaxCategory: ["ID", "Percent", "TaxExemptionReasonCode", "TaxExemptionReason", "TaxScheme"], ClassifiedTaxCategory: ["ID", "Percent", "TaxScheme"], TaxSubtotal: ["TaxableAmount", "TaxAmount", "TaxCategory"],
  TaxTotal: ["TaxAmount", "RoundingAmount"], AllowanceCharge: ["ChargeIndicator", "AllowanceChargeReasonCode", "MultiplierFactorNumeric", "Amount", "BaseAmount"], Price: ["PriceAmount", "BaseQuantity"],
  PostalAddress: ["StreetName", "AdditionalStreetName", "BuildingNumber", "CitySubdivisionName", "CityName", "PostalZone", "CountrySubentity", "Country"], Item: ["Name"], TaxExchangeRate: ["SourceCurrencyCode", "TargetCurrencyCode", "CalculationRate"],
};
const DECIMAL = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
const XSD_DATE = /^-?\d{4,}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(Z|[+-]\d\d:\d\d)?$/;
const XSD_TIME = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?(Z|[+-]\d\d:\d\d)?$/;
export function ublProblems(doc: XmlNode): UblProblem[] {
  const out: UblProblem[] = [];
  const LINES = new Set(["InvoiceLine", "CreditNoteLine", "DebitNoteLine"]);
  const walk = (n: XmlNode, path: string[], line?: string) => {
    const field = [...path, n.name].slice(1).join("/"); const t = n.text.trim();
    const ln = LINES.has(n.name) ? (textOf(n, "ID") ?? undefined) : line;
    if (n.children.length === 0 && !path.includes("ExtensionContent")) {
      if (/Amount$/.test(n.name)) { if (!(n.attrs.currencyID ?? "").trim()) out.push({ field, problem: "NO_CURRENCY", line: ln }); if (!DECIMAL.test(t)) out.push({ field, problem: "NOT_NUMBER", got: t, line: ln }); }
      else if (/(Quantity|Percent|Numeric|Rate)$/.test(n.name) && !DECIMAL.test(t)) out.push({ field, problem: "NOT_NUMBER", got: t, line: ln });
      else if (/Date$/.test(n.name) && !XSD_DATE.test(t)) out.push({ field, problem: "NOT_DATE", got: t, line: ln });
      else if (/Time$/.test(n.name) && !XSD_TIME.test(t)) out.push({ field, problem: "NOT_TIME", got: t, line: ln });
      else if (/Indicator$/.test(n.name) && !/^(true|false|1|0)$/.test(t)) out.push({ field, problem: "NOT_BOOLEAN", got: t, line: ln });
      if (n.name === "EmbeddedDocumentBinaryObject" && !(n.attrs.mimeCode ?? "").trim()) out.push({ field, problem: "NO_MIME", line: ln });
    }
    if (n.name !== "ExtensionContent") {
      const req = path.length === 0 ? REQUIRED_IN[""] : REQUIRED_IN[n.name] ?? [];
      for (const k of req) if (!n.children.some(x => x.name === k)) out.push({ field: `${field ? `${field}/` : ""}${k}`, problem: "MISSING", line: ln });
      if (n.name === "TaxScheme") { const id = textOf(n, "ID"); if (id && id.trim() !== "VAT") out.push({ field: `${field}/ID`, problem: "NOT_VAT", got: id, line: ln }); }
      const once = path.length === 0 ? ONCE_IN_DOC : ONCE_IN[n.name] ?? [];
      for (const k of once) { const c = n.children.filter(x => x.name === k).length; if (c > 1) out.push({ field: `${field ? `${field}/` : ""}${k}`, problem: "REPEATED", got: String(c), line: ln }); }
      for (const c of n.children) walk(c, [...path, n.name], ln);
    }
  };
  walk(doc, []);
  return out;
}

/** What the standard requires for the arithmetic and the month to rest on (XML Implementation Standard, 2023): missing any of it, the file is named, not read. */
function requiredMissing(doc: XmlNode): string[] {
  const need: Array<[string, boolean]> = [];
  const num = (t: string | null) => t !== null && dec(t) !== null;
  need.push(["ID (BT-1)", Boolean(textOf(doc, "ID"))], ["UUID (KSA-1)", Boolean(textOf(doc, "UUID"))], ["IssueDate (BT-2)", Boolean(textOf(doc, "IssueDate"))]);
  // present but not in the form ZATCA uses (slashes, a time zone): said as a wrong form, not as missing (quality, 2026-12-24)
  const issued = textOf(doc, "IssueDate");
  if (issued && !/^\d{4}-\d{2}-\d{2}$/.test(issued)) need.push(["IssueDate (BT-2) not in the form YYYY-MM-DD", false]);
  const type = kid(doc, "InvoiceTypeCode");
  need.push(["InvoiceTypeCode with its subtype (BT-3, KSA-2)", Boolean(type && /^(381|383|386|388)$/.test(type.text.trim()) && /^0[12][01]{5}(\d{2})?$/.test(type.attrs.name ?? ""))]);
  need.push(["DocumentCurrencyCode (BT-5)", /^[A-Z]{3}$/.test(textOf(doc, "DocumentCurrencyCode") ?? "")]);
  need.push(["the seller's VAT number (BT-31)", Boolean(textOf(kid(doc, "AccountingSupplierParty", "Party"), "PartyTaxScheme", "CompanyID"))]);
  const lineName = doc.name === "Invoice" ? "InvoiceLine" : doc.name === "CreditNote" ? "CreditNoteLine" : "DebitNoteLine";
  const lines = kids(doc, lineName);
  need.push(["at least one line (BG-25)", lines.length > 0 && lines.length <= 10000]);
  lines.forEach((ln, i) => {
    const q = textOf(ln, "InvoicedQuantity") ?? textOf(ln, "CreditedQuantity") ?? textOf(ln, "DebitedQuantity");
    if (!num(q) || !num(textOf(ln, "LineExtensionAmount")) || !num(textOf(ln, "Price", "PriceAmount")) || !textOf(ln, "Item", "ClassifiedTaxCategory", "ID") || (textOf(ln, "Item", "ClassifiedTaxCategory", "ID") !== "O" && !num(textOf(ln, "Item", "ClassifiedTaxCategory", "Percent"))))
      need.push([`line ${textOf(ln, "ID") ?? i + 1}: quantity, price, net amount and VAT category with its rate`, false]);
  });
  need.push(["a VAT breakdown (BG-23)", kids(doc, "TaxTotal").some(t => kids(t, "TaxSubtotal").length > 0)]);
  const lmt = kid(doc, "LegalMonetaryTotal");
  for (const [k, label] of [["LineExtensionAmount", "BT-106"], ["TaxExclusiveAmount", "BT-109"], ["TaxInclusiveAmount", "BT-112"], ["PayableAmount", "BT-115"]]) need.push([`${k} (${label})`, num(textOf(lmt, k))]);
  return need.filter(([, ok]) => !ok).map(([what]) => what);
}

/** The rules the first gate (requiredMissing) and the arithmetic stand for: run on every file that gets past the gate. */
const REQUIRED_RULES = ["BR-02", "BR-03", "BR-04", "BR-05", "BR-13", "BR-14", "BR-15", "BR-16", "BR-22", "BR-24", "BR-26", "BR-CO-04", "BR-CO-18", "BR-KSA-05", "BR-KSA-06", "BR-KSA-39", "BR-CL-01"];
const ARITHMETIC_RULES = ["BR-KSA-EN16931-11", "CALC-LINE-VAT", "BR-KSA-51", "BR-CO-10", "BR-CO-11", "BR-CO-12", "BR-KSA-EN16931-03", "BR-CO-13", "BR-CO-17", "BR-S-09", "BR-CO-14", "BR-CO-15", "BR-CO-16", "QR-CONTENT", "BR-KSA-40", "BR-S-08", "BR-Z-08", "BR-E-08", "BR-O-08", "BR-S-01", "BR-Z-01", "BR-E-01", "BR-O-01"];

/** One UBL invoice, recomputed. */
export const XML_LIMIT = 5 * 1024 * 1024; // a real invoice is a few hundred KB at most
export function checkZatcaXml(xml: string, source: "xml" | "pdfa3" = "xml", options: { now?: Date } = {}): ZatcaResult {
  if (xml.length > XML_LIMIT) return { structured: false, reason: "TOO_BIG" };
  // no document type, no entities: nothing outside the file is ever fetched or expanded (an invoice has neither)
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) return { structured: false, reason: "DTD_REFUSED" };
  const doc = parseXml(xml.replace(/^\uFEFF/, ""));
  if (!doc) return { structured: false, reason: "UNREADABLE" };
  if (!["Invoice", "CreditNote", "DebitNote"].includes(doc.name)) return { structured: false, reason: "NOT_AN_INVOICE" };
  // UBL 2.1's data types first: a file that breaks them is refused before any of ZATCA's rules runs (coordinator 2026-12-24)
  const problems = ublProblems(doc);
  const invoiceId = textOf(doc, "ID") ?? undefined;
  if (problems.length) return { structured: false, reason: "BREAKS_UBL", problems, ...(invoiceId ? { invoiceId } : {}) };
  const missing = requiredMissing(doc);
  // a file that breaks the standard is named with what it lacks, never half-read
  if (missing.length) return { structured: false, reason: "BREAKS_STANDARD", missing, ...(invoiceId ? { invoiceId } : {}) };
  const checks: ZatcaCheck[] = [];
  const eq = (code: string, computed: Dec | null, stated: Dec | null, detail: string, line?: string) => {
    if (computed === null || stated === null) { checks.push({ code, ok: false, level: "fault", detail: `${detail}: a figure is missing or not a number`, line }); return; }
    const gap = computed > stated ? computed - stated : stated - computed;
    // VAT worked out on each line and added up can stand a halala from the VAT on the category's total: a question, never a fault
    const question = gap > BigInt(0) && gap <= SCALE / BigInt(100) && (code === "VAT_AMOUNT" || code === "LINE_VAT");
    checks.push({ code, ok: computed === stated, detail, computed: show(computed), stated: show(stated), line, ...(computed === stated ? {} : { level: question ? "question" as const : "fault" as const }) });
  };
  const abs = (a: Dec) => (a < BigInt(0) ? -a : a);
  /** a total held against what it should be; where it differs only by the halalas the VAT's line-by-line rounding gives and follows the file's own figures, a question */
  const eqFollowing = (code: string, should: Dec | null, stated: Dec | null, fromFile: Dec | null, halalas: Dec, detail: string, line?: string) => {
    eq(code, should, stated, detail, line);
    const c = checks[checks.length - 1];
    if (!c.ok && should !== null && stated !== null && fromFile !== null && stated === fromFile && halalas > BigInt(0) && abs(stated - should) <= halalas) c.level = "question";
  };
  const typeNode = kid(doc, "InvoiceTypeCode");
  const sub = typeNode?.attrs.name ?? "";
  const catRule = (c: string, kind: "08" | "01") => (["S", "Z", "E", "O"].includes(c) ? `BR-${c}-${kind}` : "BR-KSA-18");
  const currency = textOf(doc, "DocumentCurrencyCode");
  const docRef = (id: string) => kids(doc, "AdditionalDocumentReference").find(r => textOf(r, "ID") === id);
  const party = (role: string) => kid(doc, role, "Party");
  const vatOf = (p: XmlNode | undefined) => textOf(p, "PartyTaxScheme", "CompanyID");
  const nameOf = (p: XmlNode | undefined) => textOf(p, "PartyLegalEntity", "RegistrationName");
  const lmt = kid(doc, "LegalMonetaryTotal");
  const amount = (n: XmlNode | undefined, name: string) => dec(textOf(n, name));

  // Every figure is held against what it should be, worked out from the deepest level the file gives (each line's quantity, price and allowances),
  // never from the file's other totals, so one wrong total can't hide another (coordinator 2026-12-24). Where the file's VAT follows its own
  // figures line by line and stands within the halalas that line-by-line rounding gives, it is a question, never a fault.
  // each line: (price ÷ base quantity) × quantity, rounded to two decimals, less its allowances and plus its charges (section 9.3)
  const lineNodes = kids(doc, doc.name === "Invoice" ? "InvoiceLine" : doc.name === "CreditNote" ? "CreditNoteLine" : "DebitNoteLine");
  const lines: Extract<ZatcaResult, { structured: true }>["lines"] = [];
  const lineNets: Array<{ net: Dec; category: string; rate: Dec }> = [];
  for (const ln of lineNodes) {
    const id = textOf(ln, "ID") ?? String(lines.length + 1);
    const qty = dec(textOf(ln, "InvoicedQuantity") ?? textOf(ln, "CreditedQuantity") ?? textOf(ln, "DebitedQuantity"));
    const price = amount(kid(ln, "Price"), "PriceAmount");
    const base = dec(textOf(ln, "Price", "BaseQuantity")) ?? SCALE;
    const allowCharge = kids(ln, "AllowanceCharge").map(ac => ({ charge: textOf(ac, "ChargeIndicator") === "true", amount: round2(amount(ac, "Amount") ?? BigInt(0)) }));
    const stated = amount(ln, "LineExtensionAmount");
    const net = qty !== null && price !== null && base > BigInt(0) ? round2(mul(div(price, base), qty)) - sum(allowCharge.filter(a => !a.charge).map(a => a.amount)) + sum(allowCharge.filter(a => a.charge).map(a => a.amount)) : null;
    eq("LINE_NET", net, stated, `line ${id}: quantity × price${allowCharge.length ? " ± its allowances and charges" : ""} = its net amount`, id);
    const cat = kid(ln, "Item", "ClassifiedTaxCategory");
    const category = textOf(cat, "ID") ?? "";
    const rate = dec(textOf(cat, "Percent")) ?? BigInt(0);
    // what the line's net should be; where it can't be worked out (a base quantity of zero, named by its own rule), the file's
    const lineNet = net ?? stated ?? BigInt(0);
    lineNets.push({ net: lineNet, category, rate });
    // the line's own VAT and amount with VAT (KSA-11, KSA-12; BR-KSA-51), where printed
    const lineTax = kid(ln, "TaxTotal");
    const lv = amount(lineTax, "TaxAmount"); const lr = amount(lineTax, "RoundingAmount");
    const lineVat = round2(mul(lineNet, rate) / BigInt(100));
    if (lv !== null) eq("LINE_VAT", lineVat, lv, `line ${id}: its net × ${show(rate).replace(/\.00$/, "")}% = its VAT`, id);
    if (lr !== null) eqFollowing("LINE_WITH_VAT", lineNet + lineVat, lr, lv !== null ? lineNet + lv : null, lv !== null ? abs(lv - lineVat) : BigInt(0), `line ${id}: its net + its VAT = its amount with VAT`, id);
    lines.push({ id, name: textOf(ln, "Item", "Name") ?? "", quantity: qty !== null ? show(qty) : "", net: show(stated ?? lineNet), category, rate: show(rate) });
  }
  // the document's allowances and charges (BT-92/99), each base × percentage where both are given (section 9.4)
  const docAC = kids(doc, "AllowanceCharge").map(ac => {
    const stated = round2(amount(ac, "Amount") ?? BigInt(0)); const base = amount(ac, "BaseAmount"); const factor = dec(textOf(ac, "MultiplierFactorNumeric"));
    if (base !== null && factor !== null) eq(textOf(ac, "ChargeIndicator") === "true" ? "CHARGE_AMOUNT" : "ALLOWANCE_AMOUNT", round2(mul(base, factor) / BigInt(100)), stated, `${textOf(ac, "AllowanceChargeReason") ?? "allowance or charge"}: its base × its percentage = its amount`);
    return { charge: textOf(ac, "ChargeIndicator") === "true", amount: stated, category: textOf(ac, "TaxCategory", "ID") ?? "", rate: dec(textOf(ac, "TaxCategory", "Percent")) ?? BigInt(0), reason: textOf(ac, "AllowanceChargeReason") ?? "" };
  });
  const allowances = sum(docAC.filter(a => !a.charge).map(a => a.amount));
  const charges = sum(docAC.filter(a => a.charge).map(a => a.amount));
  const linesSum = sum(lineNets.map(l => l.net));
  eq("LINES_SUM", linesSum, amount(lmt, "LineExtensionAmount"), "the lines' net amounts add up to the items' total (BR-CO-10)");
  const statedAllow = amount(lmt, "AllowanceTotalAmount"); const statedCharge = amount(lmt, "ChargeTotalAmount");
  if (statedAllow !== null || docAC.some(a => !a.charge)) eq("ALLOWANCES_SUM", allowances, statedAllow ?? BigInt(0), "the allowances add up to the allowances' total (BR-CO-11)");
  if (statedCharge !== null || docAC.some(a => a.charge)) eq("CHARGES_SUM", charges, statedCharge ?? BigInt(0), "the charges add up to the charges' total (BR-CO-12)");
  const taxExclusive = linesSum - allowances + charges;
  eq("BEFORE_VAT", taxExclusive, amount(lmt, "TaxExclusiveAmount"), "items' total − allowances + charges = the amount before VAT (BR-CO-13)");
  // the VAT of each category and rate: its lines' net amounts and its allowances and charges, × the rate, half up (section 9.6, BR-CO-17)
  const taxTotals = kids(doc, "TaxTotal");
  const withSubs = taxTotals.find(t => kids(t, "TaxSubtotal").length) ?? taxTotals[0];
  const subs = kids(withSubs, "TaxSubtotal");
  const vatByRate: Extract<ZatcaResult, { structured: true }>["vatByRate"] = [];
  const keyOf = (c: string, r: Dec) => `${c}|${r}`;
  const groups = new Map<string, Dec>();
  for (const l of lineNets) groups.set(keyOf(l.category, l.rate), (groups.get(keyOf(l.category, l.rate)) ?? BigInt(0)) + l.net);
  for (const a of docAC) groups.set(keyOf(a.category, a.rate), (groups.get(keyOf(a.category, a.rate)) ?? BigInt(0)) + (a.charge ? a.amount : -a.amount));
  const seen = new Set<string>();
  let vatShould = BigInt(0); let vatHalalas = BigInt(0);
  for (const s of subs) {
    const category = textOf(s, "TaxCategory", "ID") ?? ""; const rate = dec(textOf(s, "TaxCategory", "Percent")) ?? BigInt(0); const k = keyOf(category, rate); seen.add(k);
    const taxable = groups.get(k) ?? BigInt(0); const statedTaxable = amount(s, "TaxableAmount"); const statedVat = amount(s, "TaxAmount");
    eq("VAT_TAXABLE", taxable, statedTaxable, `the lines and allowances of category ${category} at ${show(rate).replace(/\.00$/, "")}% = its taxable amount`); checks[checks.length - 1].rule = catRule(category, "08");
    const vat = round2(mul(taxable, rate) / BigInt(100)); vatShould += vat;
    eq("VAT_AMOUNT", vat, statedVat, `the taxable amount of category ${category} × ${show(rate).replace(/\.00$/, "")}% = its VAT (BR-CO-17)`); checks[checks.length - 1].rule = category === "S" ? "BR-S-09" : "BR-CO-17";
    if (statedVat !== null && abs(statedVat - vat) <= SCALE / BigInt(100)) vatHalalas += abs(statedVat - vat);
    vatByRate.push({ category, rate: show(rate), taxable: show(statedTaxable ?? taxable), vat: statedVat !== null ? show(statedVat) : "" });
  }
  for (const [k, taxable] of Array.from(groups.entries())) if (!seen.has(k) && taxable !== BigInt(0)) { const [c, r] = k.split("|"); const v = round2(mul(taxable, BigInt(r)) / BigInt(100)); vatShould += v; checks.push({ code: "VAT_CATEGORY_MISSING", ok: false, level: "fault", rule: catRule(k.split("|")[0], "01"), detail: `lines of category ${c} at ${show(BigInt(r)).replace(/\.00$/, "")}% have no VAT breakdown`, computed: show(taxable) }); }
  // the VAT total in the currency of the document (BR-CO-14); with a second total in SAR for an invoice in another currency, each stands on its own
  const subsVat = sum(subs.map(s => amount(s, "TaxAmount") ?? BigInt(0)));
  const vatTotal = kid(withSubs, "TaxAmount") ?? taxTotals.map(t => kid(t, "TaxAmount")).find(n => n?.attrs.currencyID === currency || !currency);
  const vatStated = dec(vatTotal?.text.trim() ?? null);
  eqFollowing("VAT_TOTAL", vatShould, vatStated, subsVat, vatHalalas, "the VAT of each category adds up to the VAT total (BR-CO-14)");
  // every other VAT total in the invoice's currency says the same (coordinator 2026-12-24: two totals in one file that disagree)
  for (const t of taxTotals) {
    const n = kid(t, "TaxAmount"); if (!n || n === vatTotal) continue;
    const cur = n.attrs.currencyID ?? currency;
    if (cur === currency) { eqFollowing("VAT_TOTALS_AGREE", vatShould, dec(n.text.trim()), vatStated, vatHalalas, `the file's VAT totals in ${currency} agree (BR-CO-14, BR-53)`); checks[checks.length - 1].rule = "BR-53"; continue; }
    // in SAR for an invoice in another currency: the VAT total × the rate the file states, half up; with no rate in the file, a question
    const xr = kids(doc, "TaxExchangeRate").find(x => textOf(x, "SourceCurrencyCode") === currency && textOf(x, "TargetCurrencyCode") === cur);
    const rate = dec(textOf(xr, "CalculationRate"));
    const inTax = dec(n.text.trim());
    if (rate === null || inTax === null || vatStated === null) checks.push({ code: "VAT_TOTAL_NO_RATE", ok: false, level: "question", rule: "BR-53", detail: `the VAT total in ${cur} can't be checked: the file states no ${currency} to ${cur} rate`, stated: n.text.trim() });
    else {
      const want = round2(mul(vatStated, rate)); const gap = abs(want - inTax);
      checks.push({ code: "VAT_TOTAL_TAX_CURRENCY", ok: gap === BigInt(0), rule: "BR-53", detail: `the VAT total × the rate the file states (${show(rate)}) = the VAT total in ${cur}`, computed: show(want), stated: show(inTax), ...(gap === BigInt(0) ? {} : { level: gap <= SCALE / BigInt(100) ? "question" as const : "fault" as const }) });
    }
  }
  const statedTE = amount(lmt, "TaxExclusiveAmount"); const statedTI = amount(lmt, "TaxInclusiveAmount");
  const totalShould = taxExclusive + vatShould;
  eqFollowing("TOTAL_WITH_VAT", totalShould, statedTI, statedTE !== null && vatStated !== null ? statedTE + vatStated : null, vatHalalas, "the amount before VAT + the VAT = the total with VAT (BR-CO-15)");
  const prepaid = amount(lmt, "PrepaidAmount") ?? BigInt(0); const rounding = amount(lmt, "PayableRoundingAmount") ?? BigInt(0);
  eqFollowing("PAYABLE", totalShould - prepaid + rounding, amount(lmt, "PayableAmount"), statedTI !== null ? statedTI - prepaid + rounding : null, vatHalalas, "the total with VAT − prepaid + rounding = the amount payable (BR-CO-16)");
  // the QR stamped in the file: its seller, VAT number and totals against the XML's own (tags 1, 2, 4, 5)
  const qrText = textOf(docRef("QR"), "Attachment", "EmbeddedDocumentBinaryObject");
  if (qrText) {
    const qr = readQr(qrText);
    if (!qr) checks.push({ code: "QR_READ", ok: false, level: "fault", detail: "the QR in the file could not be read" });
    else {
      eq("QR_TOTAL", dec(qr[4] ?? null), statedTI, "the QR's total with VAT = the file's");
      eq("QR_VAT", dec(qr[5] ?? null), vatStated, "the QR's VAT = the file's");
      const same = (qr[2] ?? "") === (vatOf(party("AccountingSupplierParty")) ?? "");
      checks.push({ code: "QR_SELLER_VAT", ok: same, ...(same ? {} : { level: "fault" as const }), detail: "the QR's VAT number = the seller's in the file", computed: qr[2], stated: vatOf(party("AccountingSupplierParty")) ?? "" });
    }
  }
  const sellerVat = vatOf(party("AccountingSupplierParty"));
  if (sellerVat !== null) checks.push({ code: "SELLER_VAT_FORM", ok: /^3\d{13}3$/.test(sellerVat), ...(/^3\d{13}3$/.test(sellerVat) ? {} : { level: "fault" as const }), detail: "the seller's VAT number is 15 digits from 3 to 3", stated: sellerVat });
  const RULE_OF: Record<string, string> = { LINE_NET: "BR-KSA-EN16931-11", LINE_VAT: "CALC-LINE-VAT", LINE_WITH_VAT: "BR-KSA-51", LINES_SUM: "BR-CO-10", ALLOWANCES_SUM: "BR-CO-11", CHARGES_SUM: "BR-CO-12", ALLOWANCE_AMOUNT: "BR-KSA-EN16931-03", CHARGE_AMOUNT: "BR-KSA-EN16931-03", BEFORE_VAT: "BR-CO-13", VAT_AMOUNT: "BR-CO-17", VAT_TOTAL: "BR-CO-14", TOTAL_WITH_VAT: "BR-CO-15", PAYABLE: "BR-CO-16", QR_TOTAL: "QR-CONTENT", QR_VAT: "QR-CONTENT", QR_SELLER_VAT: "QR-CONTENT", QR_READ: "QR-CONTENT", SELLER_VAT_FORM: "BR-KSA-40" };
  for (const c of checks) c.rule ??= RULE_OF[c.code];
  // line allowances and charges: base × percentage where both are given (BR-KSA-EN16931-03), as for the document's
  for (const ln of lineNodes) for (const ac of kids(ln, "AllowanceCharge")) {
    const base = amount(ac, "BaseAmount"); const factor = dec(textOf(ac, "MultiplierFactorNumeric"));
    if (base !== null && factor !== null) { eq(textOf(ac, "ChargeIndicator") === "true" ? "CHARGE_AMOUNT" : "ALLOWANCE_AMOUNT", round2(mul(base, factor) / BigInt(100)), round2(amount(ac, "Amount") ?? BigInt(0)), `line ${textOf(ln, "ID") ?? ""}: its ${textOf(ac, "ChargeIndicator") === "true" ? "charge" : "allowance"}'s base × its percentage = its amount`, textOf(ln, "ID") ?? undefined); checks[checks.length - 1].rule = "BR-KSA-EN16931-03"; }
  }
  const rc = ruleChecks(doc, { now: options.now ?? new Date() });
  checks.push(...rc.checks);
  const rulesRan = Array.from(new Set([...REQUIRED_RULES, ...checks.map(c => c.rule).filter((r): r is string => Boolean(r)), ...rc.ran, ...ARITHMETIC_RULES])).sort();
  return {
    structured: true, source, rulesRan, notCovered: notCoveredFor(sub.startsWith("02")),
    invoice: {
      id: textOf(doc, "ID"), uuid: textOf(doc, "UUID"), icv: textOf(docRef("ICV"), "UUID"), billingRef: textOf(doc, "BillingReference", "InvoiceDocumentReference", "ID"), issueDate: textOf(doc, "IssueDate"), issueTime: textOf(doc, "IssueTime"),
      type: sub.startsWith("01") ? "standard" : sub.startsWith("02") ? "simplified" : "other", document: TYPE[typeNode?.text.trim() ?? ""] ?? (doc.name === "CreditNote" ? "credit" : "other"),
      currency, sellerName: nameOf(party("AccountingSupplierParty")), sellerVat, buyerName: nameOf(party("AccountingCustomerParty")), buyerVat: vatOf(party("AccountingCustomerParty")),
      taxExclusive: statedTE !== null ? show(statedTE) : null, vat: vatStated !== null ? show(vatStated) : null, total: statedTI !== null ? show(statedTI) : null, payable: amount(lmt, "PayableAmount") !== null ? show(amount(lmt, "PayableAmount")!) : null,
      linesTotal: amount(lmt, "LineExtensionAmount") !== null ? show(amount(lmt, "LineExtensionAmount")!) : null, allowances: show(statedAllow ?? allowances), charges: show(statedCharge ?? charges), prepaid: show(prepaid), rounding: show(rounding),
    },
    lines, vatByRate, checks, verdict: checks.some(c => !c.ok && c.level !== "question") ? "bad" : checks.some(c => !c.ok) ? "question" : "ok",
  };
}

/** The XML a PDF/A-3 carries as an embedded file, or null: the page itself is never read. */
export async function embeddedXml(bytes: Buffer): Promise<string | null> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const g = globalThis as unknown as { pdfjsWorker?: unknown };
  // @ts-expect-error -- the worker module ships no type declarations; only its WorkerMessageHandler is read, by pdf.js itself
  if (!g.pdfjsWorker) g.pdfjsWorker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
  try {
    const files = (await pdf.getAttachments()) as Record<string, { filename: string; content: Uint8Array }> | null;
    const xml = Object.values(files ?? {}).find(f => /\.xml$/i.test(f.filename));
    return xml ? Buffer.from(xml.content).toString("utf8") : null;
  } finally { await pdf.destroy(); }
}

/** A file as the buyer hands it over: an XML invoice, or a PDF that may carry one. Anything else has no structured data, and gets no verdict. */
export async function checkZatcaFile(bytes: Buffer, name: string): Promise<ZatcaResult> {
  const head = bytes.subarray(0, 5).toString("latin1");
  if (head === "%PDF-") {
    const xml = await embeddedXml(bytes).catch(() => null);
    return xml ? checkZatcaXml(xml, "pdfa3") : { structured: false, reason: "NO_EMBEDDED_XML" };
  }
  const text = bytes.toString("utf8");
  if (/\.xml$/i.test(name) || /^\uFEFF?\s*<(\?xml|[\w:]*(Invoice|CreditNote|DebitNote)\b)/.test(text)) return checkZatcaXml(text, "xml");
  return { structured: false, reason: "NOT_XML" };
}
