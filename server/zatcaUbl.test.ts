/** UBL 2.1's own layer under ZATCA's rules (coordinator 2026-12-24): every required element and attribute removed or broken in turn, on every kind of right
 *  invoice; none may end as fine. What may be left out and still be fine is listed below, by kind of invoice, each one optional in UBL 2.1 and in ZATCA's standard. */
import { describe, expect, it } from "vitest";
import { checkZatcaXml } from "./zatcaInvoice";
import { refusalAr } from "./zatcaMonth";
import { VARIANTS, invoiceXml } from "../scripts/zatca-cases";

const NOW = new Date("2026-12-24T12:00:00Z");
const check = (xml: string) => checkZatcaXml(xml, "xml", { now: NOW });
type El = { tag: string; path: string; start: number; end: number; openEnd: number; inExt: boolean };
function elements(xml: string): El[] {
  const tok = /<(\/?)((?:cbc|cac|ext|sig|sac|sbc|ds|xades):\w+)(\s[^>]*?)?(\/?)>/g; let m: RegExpExecArray | null;
  const stack: { tag: string; start: number; openEnd: number }[] = []; const out: El[] = [];
  while ((m = tok.exec(xml))) {
    if (m[1]) { const o = stack.pop()!; const inExt = stack.some(s => s.tag.startsWith("ext:"));
      out.push({ tag: o.tag, start: o.start, openEnd: o.openEnd, end: m.index + m[0].length, inExt, path: [...stack.map(s => s.tag), o.tag].filter(t => /^ca?c:|^cbc:/.test(t)).map(t => t.slice(4)).join("/") });
    } else if (!m[4]) stack.push({ tag: m[2], start: m.index, openEnd: m.index + m[0].length });
  }
  return out.filter(e => !e.inExt && /^cb?c:|^cac:/.test(e.tag));
}
/** optional in UBL 2.1 and in ZATCA's standard for that kind of invoice: leaving it out is fine */
const OPTIONAL: Record<string, string[]> = {
  "*": ["LegalMonetaryTotal/PrepaidAmount"],
  standard: ["PaymentMeans", "AllowanceCharge/AllowanceChargeReason", "InvoiceLine/AllowanceCharge/AllowanceChargeReason"],
  simplified: ["AccountingCustomerParty/Party", "AccountingCustomerParty/Party/PartyLegalEntity", "AccountingCustomerParty/Party/PartyLegalEntity/RegistrationName", "Delivery", "Delivery/ActualDeliveryDate", "InvoiceLine/TaxTotal", "InvoiceLine/TaxTotal/RoundingAmount"],
  credit: ["Delivery", "Delivery/ActualDeliveryDate"], debit: ["Delivery", "Delivery/ActualDeliveryDate"],
  education: ["Delivery", "Delivery/ActualDeliveryDate", "InvoiceLine/TaxTotal", "InvoiceLine/TaxTotal/RoundingAmount"],
  summary: ["InvoiceLine/TaxTotal", "InvoiceLine/TaxTotal/RoundingAmount"],
  prepayment: ["InvoiceLine/TaxTotal/RoundingAmount"], prepaymentZero: ["InvoiceLine/TaxTotal/RoundingAmount", "AccountingCustomerParty/Party/PostalAddress/PostalZone"],
  export: ["AccountingCustomerParty/Party/PostalAddress/PostalZone"],
  outOfScope: ["TaxTotal/TaxSubtotal/TaxCategory/Percent", "InvoiceLine/Item/ClassifiedTaxCategory/Percent"],
  grossPrice: ["InvoiceLine/Price/AllowanceCharge", "InvoiceLine/Price/AllowanceCharge/BaseAmount", "InvoiceLine/Price/AllowanceCharge/AllowanceChargeReason"],
};
// cac:Signature is optional in UBL 2.1; ZATCA requires the stamp only on simplified invoices and their notes (BR-KSA-60)
const optional = (variant: string, path: string) => [...OPTIONAL["*"], ...(OPTIONAL[variant] ?? []), ...(variant === "simplified" ? [] : ["Signature"])].includes(path);

describe("UBL 2.1's layer, before ZATCA's rules", () => {
  it("every kind of right invoice passes it", () => {
    for (const [name, v] of Object.entries(VARIANTS)) { const r = check(invoiceXml(v.spec)); expect([name, r.structured ? "read" : `${r.reason} ${JSON.stringify(r.problems ?? r.missing)}`]).toEqual([name, "read"]); }
  });
  it("removing any element in turn never ends as fine, unless it is optional for that kind", () => {
    const wrong: string[] = []; let tried = 0;
    for (const [name, v] of Object.entries(VARIANTS)) {
      const xml = invoiceXml(v.spec);
      for (const e of elements(xml)) {
        tried++; const r = check(xml.slice(0, e.start) + xml.slice(e.end));
        const fine = r.structured && r.verdict === "ok";
        if (fine && !optional(name, e.path)) wrong.push(`${name}: without ${e.path} it reads as fine`);
      }
    }
    expect(wrong).toEqual([]); expect(tried).toBeGreaterThan(1500);
  });
  it("every amount without its currency and every attached file without its type is refused, naming the field", () => {
    const wrong: string[] = []; let tried = 0;
    for (const [name, v] of Object.entries(VARIANTS)) {
      const xml = invoiceXml(v.spec);
      for (const e of elements(xml)) {
        const open = xml.slice(e.start, e.openEnd); const attr = /currencyID=/.test(open) ? "currencyID" : /mimeCode=/.test(open) ? "mimeCode" : null;
        if (!attr) continue; tried++;
        for (const broken of [open.replace(new RegExp(`\\s${attr}="[^"]*"`), ""), open.replace(new RegExp(`${attr}="[^"]*"`), `${attr}=""`)]) {
          const r = check(xml.slice(0, e.start) + broken + xml.slice(e.openEnd));
          const named = !r.structured && r.reason === "BREAKS_UBL" && (r.problems ?? []).some(p => p.field.endsWith(e.path.split("/").pop()!) && p.problem === (attr === "currencyID" ? "NO_CURRENCY" : "NO_MIME"));
          if (!named) wrong.push(`${name}: ${e.path} without ${attr}: ${r.structured ? r.verdict : r.reason}`);
        }
      }
    }
    expect(wrong).toEqual([]); expect(tried).toBeGreaterThan(250);
  });
  it("every value in the wrong data type is refused (amounts, quantities, rates, dates, times, yes-or-no fields)", () => {
    const BAD: Array<[RegExp, string]> = [[/Amount$/, "12,50"], [/(Quantity|Percent|Numeric|Rate)$/, "two"], [/Date$/, "10/11/2026"], [/Time$/, "9 am"], [/Indicator$/, "yes"]];
    const wrong: string[] = []; let tried = 0;
    for (const [name, v] of Object.entries(VARIANTS)) {
      const xml = invoiceXml(v.spec);
      for (const e of elements(xml)) {
        const local = e.tag.slice(4); const bad = BAD.find(([re]) => re.test(local)); if (!bad || !e.tag.startsWith("cbc:")) continue;
        tried++; const r = check(xml.slice(0, e.openEnd) + bad[1] + xml.slice(xml.lastIndexOf("</", e.end - 1)));
        if (r.structured && r.verdict === "ok") wrong.push(`${name}: ${e.path} = ${bad[1]} reads as fine`);
        else if (r.structured || r.reason !== "BREAKS_UBL") wrong.push(`${name}: ${e.path} = ${bad[1]}: ${r.structured ? r.verdict : r.reason}, not held by UBL's types`);
      }
    }
    expect(wrong).toEqual([]); expect(tried).toBeGreaterThan(350);
  });
  it("a field the standard allows once, given twice, is refused", () => {
    const wrong: string[] = [];
    const xml = invoiceXml(VARIANTS.standard.spec);
    for (const tag of ["cbc:IssueDate", "cbc:DocumentCurrencyCode", "cbc:PayableAmount", "cbc:InvoicedQuantity", "cbc:PriceAmount", "cac:LegalMonetaryTotal", "cac:AccountingCustomerParty"]) {
      const e = elements(xml).find(x => x.tag === tag)!; const r = check(xml.slice(0, e.end) + xml.slice(e.start, e.end) + xml.slice(e.end));
      if (r.structured || r.reason !== "BREAKS_UBL") wrong.push(`${tag} twice: ${r.structured ? r.verdict : r.reason}`);
    }
    expect(wrong).toEqual([]);
  });
  it("the refusal says which invoice, which field and what is wrong, in Arabic", () => {
    const xml = invoiceXml(VARIANTS.standard.spec).replace(/(<cbc:PayableAmount) currencyID="SAR"/, "$1");
    const r = check(xml); expect(r.structured).toBe(false); if (r.structured) return;
    const ar = refusalAr(r);
    expect(ar).toContain("بنية UBL 2.1"); expect(ar).toContain(`الفاتورة ${r.invoiceId}`); expect(ar).toContain("PayableAmount"); expect(ar).toContain("بلا رمز عملة");
    expect(ar).not.toMatch(/مقبول|تقبله الهيئة/);
  });
});
