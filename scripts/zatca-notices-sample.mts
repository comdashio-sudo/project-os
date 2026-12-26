/**
 * A made-up month that raises the three notices (coordinator 2026-12-25), for the screen's local pictures only: one supplier's batch of seven standard
 * invoices with one date that runs against its counter, one invoice from another supplier among them, and one simplified invoice over 1,000 riyals made
 * out to a buyer with a VAT number. Every name, number and amount is made up. Written as scripts/zde-xml-screen/view-notices.json.
 *   ./node_modules/.bin/tsx scripts/zatca-notices-sample.ts
 */
import { writeFileSync } from "node:fs";
import { zatcaInvoice } from "./zatca-generate";
import { checkMonth } from "../server/zatcaMonth";

const main = { seller: "مصنع النخبة للخرسانة الجاهزة", sellerVat: "310245781600003", buyerVat: "300000000000003" };
const other = { seller: "شركة الأفق لتجارة الحديد", sellerVat: "300918273400003", buyerVat: "300000000000003" };
const invoice = (s: typeof main, icv: number, date: string, type: "0100000" | "0200000" = "0100000") => {
  const xml = zatcaInvoice(null, icv, { ...s, icv, id: `INV-${icv}` }).xml
    .replace(/InvoiceTypeCode name="\d+"/, `InvoiceTypeCode name="${type}"`)
    .replace(/<cbc:IssueDate>[^<]+<\/cbc:IssueDate>/, `<cbc:IssueDate>${date}</cbc:IssueDate>`);
  return { name: `${s.sellerVat}_${date.replaceAll("-", "")}T101500_INV-${icv}.xml`, bytes: Buffer.from(xml) };
};
const files = [
  invoice(main, 1180, "2026-11-02"), invoice(main, 1181, "2026-11-05"), invoice(main, 1182, "2026-11-03"), invoice(main, 1183, "2026-11-09"),
  invoice(main, 1184, "2026-11-04"), invoice(main, 1185, "2026-11-16", "0200000"), invoice(main, 1186, "2026-11-20"), invoice(other, 410, "2026-11-11"),
];
const { report } = await checkMonth(files);
// the files themselves: the screen check uploads them to the page, whose own engine raises the notices on the visitor's device
writeFileSync(new URL("./zde-xml-screen/notices-files.json", import.meta.url), JSON.stringify(files.map(f => ({ name: f.name, base64: f.bytes.toString("base64") }))));
console.log(report.findings.filter(f => f.notice).map(f => f.code).join(", "));
