// A made-up month for the payment means code (BT-81): right codes, wrong codes and a missing code, all else sound. ZATCA takes its codes from a subset of
// UNTDID 4461 (D.16B; BR-KSA-16, BR-CL-16), and BR-49 asks for the code where a payment means is given. Sound invoices with a right code, or with no
// payment means at all, stay in the clean count. Writes scripts/zde-xml-screen/means-month.json.
//   npx tsx scripts/zatca-means-month.mts
import { writeFileSync } from "node:fs";
import { zatcaInvoice, zatcaSet } from "./zatca-generate";

/** [code, what the page should say]: "" is a payment means with no code, undefined none at all */
export const MEANS: Array<[string | undefined, "fine" | "wrong" | "missing"]> = [
  ["10", "fine"], ["30", "fine"], ["42", "fine"], ["48", "fine"], ["1", "fine"], ["97", "fine"], ["ZZZ", "fine"], [undefined, "fine"],
  ["99", "wrong"], ["71", "wrong"], ["A1", "wrong"], ["", "missing"],
];
export function meansMonth() {
  return MEANS.map(([code, want], i) => {
    zatcaSet(0, 70 + i);
    const icv = 300 + i, id = `P-${icv}`;
    const xml = zatcaInvoice(null, icv, { seller: "مؤسسة الاختبار للتوريدات", sellerVat: "310000000000003", buyerVat: "300000000000003", icv, id, date: `2026-11-${String(3 + i).padStart(2, "0")}`, standard: true, ...(code !== undefined ? { paymentMeans: code } : {}) }).xml;
    return { name: `${id}.xml`, code: code ?? null, want, base64: Buffer.from(xml).toString("base64") };
  });
}
if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync(new URL("./zde-xml-screen/means-month.json", import.meta.url), JSON.stringify(meansMonth()));
  console.log("written", meansMonth().length);
}
