// Made-up files for the advice the e-invoice month screen gives where no riyals can be put on a difference (critic 2026-12-26):
//   - the same invoice uploaded twice: one copy to keep, nothing to ask the supplier;
//   - one invoice number on two invoices with other amounts: the amount is open until the supplier says which stands;
//   - an invoice in US dollars whose VAT total in SAR is its dollar figure, with no exchange rate in the file: the amount is open;
//   - the same, with the rate 3.75 in the file: the riyals the SAR total is short by;
//   - an invoice in dollars whose SAR VAT is right but whose lines don't add up: its difference in dollars, with «USD», never «ريال»;
//   - standard-rated invoices whose lines, breakdown and totals all add up at 10% (R-730) and at 0% (R-731): the rate needs checking, with the VAT at
//     15% beside it, never «المبلغ صحيح» (quality 2026-12-26);
//   - an invoice that deducts a prepaid amount with no prepayment details (P-740): the amount is open.
// Writes scripts/zde-xml-screen/advice-files.json, which client/src/lib/zatcaMonthScreen.advice.test.tsx and scripts/zde-xml-screen/check.mjs read.
//   npx tsx scripts/zatca-advice-sample.mts
import { writeFileSync } from "node:fs";
import { zatcaInvoice, zatcaSet } from "./zatca-generate";

const S = { seller: "مؤسسة الاختبار", sellerVat: "310000000000003", buyerVat: "300000000000003" };
const inv = (seed: number, icv: number, id: string) => { zatcaSet(0, seed); return zatcaInvoice(null, icv, { ...S, icv, id }).xml; };
const lines = (seed: number, icv: number, id: string) => { zatcaSet(0, seed); return zatcaInvoice("linesSum", icv, { ...S, icv, id }).xml; };
const rated = (seed: number, icv: number, id: string, rateS: number) => { zatcaSet(0, seed); return zatcaInvoice(null, icv, { ...S, icv, id, rateS }).xml; };
const prepaid = (seed: number, icv: number, id: string) => { zatcaSet(0, seed); return zatcaInvoice(null, icv, { ...S, icv, id, prepaid: 50000 }).xml; };
/** the invoice in US dollars, its VAT total without a breakdown in SAR but written as the dollar figure; with the rate 3.75 in the file if asked */
export function inDollars(xml: string, rate: boolean, sarRight = false) {
  let x = xml.replace("<cbc:DocumentCurrencyCode>SAR</cbc:DocumentCurrencyCode>", "<cbc:DocumentCurrencyCode>USD</cbc:DocumentCurrencyCode>").replace(/currencyID="SAR"/g, 'currencyID="USD"');
  x = x.replace(/<cac:TaxTotal><cbc:TaxAmount currencyID="USD">([^<]+)<\/cbc:TaxAmount><\/cac:TaxTotal>/, (_m, v) => `<cac:TaxTotal><cbc:TaxAmount currencyID="SAR">${sarRight ? (Math.round(Number(v) * 375) / 100).toFixed(2) : v}</cbc:TaxAmount></cac:TaxTotal>`);
  if (rate) x = x.replace("<cac:AccountingSupplierParty>", "<cac:TaxExchangeRate><cbc:SourceCurrencyCode>USD</cbc:SourceCurrencyCode><cbc:TargetCurrencyCode>SAR</cbc:TargetCurrencyCode><cbc:CalculationRate>3.75</cbc:CalculationRate></cac:TaxExchangeRate>\n  <cac:AccountingSupplierParty>");
  return x;
}
export function adviceFiles() {
  // one seller's counter running on (501 to 505), so no jump in it is asked about and a sound invoice counts as fine
  const twice = inv(1, 501, "D-501");
  return [
    { name: "D-501.xml", xml: twice }, { name: "D-501 (2).xml", xml: twice },
    { name: "N-610 أ.xml", xml: inv(3, 502, "N-610") }, { name: "N-610 ب.xml", xml: inv(4, 503, "N-610") },
    { name: "U-720.xml", xml: inDollars(inv(2, 504, "U-720"), false) },
    { name: "U-721.xml", xml: inDollars(inv(5, 505, "U-721"), true) },
    { name: "U-722.xml", xml: inDollars(lines(6, 506, "U-722"), true, true) },
    { name: "R-730.xml", xml: rated(7, 507, "R-730", 10) }, { name: "R-731.xml", xml: rated(8, 508, "R-731", 0) },
    { name: "P-740.xml", xml: prepaid(9, 509, "P-740") },
  ];
}
if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync(new URL("./zde-xml-screen/advice-files.json", import.meta.url), JSON.stringify(adviceFiles().map(f => ({ name: f.name, base64: Buffer.from(f.xml).toString("base64") }))));
  console.log("written");
}
