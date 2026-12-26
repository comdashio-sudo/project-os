/**
 * The try-out month the screen opens in one tap (coordinator 2026-12-24): a month as an accountant would receive it, made up here from
 * scripts/zatca-generate.ts's invoices: five suppliers with Arabic names, files named the way ZATCA names them (VAT number_date_invoice number),
 * mostly right invoices, a few wrong ones of different sizes, one that needs a question, two QR-only receipts, an unread photo and a PDF with no XML.
 * Every name, VAT number and amount is made up. Written as server/fixtures/zatca/sample-month.json, and the screen's answer for the local preview.
 *   npx tsx scripts/zatca-sample.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pdfWithXml, qrTlv, zatcaInvoice } from "./zatca-generate";
import { checkMonth, monthView } from "../server/zatcaMonth";

const SUPPLIERS = [
  { seller: "مصنع النخبة للخرسانة الجاهزة", sellerVat: "310245781600003", prefix: "INV" },
  { seller: "شركة الأفق لتجارة الحديد", sellerVat: "300918273400003", prefix: "AF" },
  { seller: "مؤسسة سواعد للتوريدات الكهربائية", sellerVat: "302264917500003", prefix: "SW" },
  { seller: "شركة مدار للأنابيب والمواسير", sellerVat: "311847305200003", prefix: "MD" },
  { seller: "مؤسسة الريان لتأجير المعدات", sellerVat: "310573920100003", prefix: "RY" },
];
const buyerVat = "300000000000003";
// which invoices carry a fault (supplier index, invoice index): a whole line left out of the totals, the wrong VAT rate, the VAT of one category, a
// total off by a riyal, and a halala of rounding; the rest are right
const PLANTED: Record<string, string> = { "1:2": "lineLeftOut", "3:1": "vatRate", "0:4": "vatAmount", "2:3": "total", "4:1": "lineNet" };
type Out = { name: string; bytes: Buffer };
// A month as it really comes (coordinator, 2026-12-25: the example raised 12 notices, from dates and types drawn at random): each supplier's dates follow
// its counter, and a simplified invoice carries no buyer VAT number, as one made out to a person, but one: a simplified invoice over 1,000
// riyals to the company, the one notice the example plants. The engine reads none of this to grade: a date or a type changes no figure.
let simplifiedKept = false;
const tidy = (xml: string, icv: number) => {
  const old = /<cbc:IssueDate>([^<]+)</.exec(xml)![1], day = String(2 + (icv - 1180) * 4).padStart(2, "0");
  let out = xml.split(`>${old}<`).join(`>2026-11-${day}<`);
  // a simplified invoice is for a person not registered for VAT: no buyer VAT number on it (ZATCA, Guideline for Tax Invoicing 4.3.1)
  if (/name="0200000"/.test(out)) { if (simplifiedKept) out = out.replace(/(<cac:AccountingCustomerParty><cac:Party>[\s\S]*?)<cac:PartyTaxScheme>[\s\S]*?<\/cac:PartyTaxScheme>/, "$1"); else simplifiedKept = true; }
  return out;
};
const nameOf = (vat: string, xml: string, id: string) => {
  const d = /<cbc:IssueDate>([^<]+)</.exec(xml)![1].replace(/-/g, ""), t = (/<cbc:IssueTime>([^<]+)</.exec(xml)?.[1] ?? "000000").replace(/:/g, "");
  return `${vat}_${d}T${t}_${id}.xml`;
};
void (async () => {
  const QRCode = (await import("qrcode")).default;
  const files: Out[] = []; let seq = 700;
  for (const [k, s] of SUPPLIERS.entries()) for (let i = 0; i < 7; i++) {
    const fault = PLANTED[`${k}:${i}`] ?? null; const icv = 1180 + i; const id = `${s.prefix}-${icv}`;
    // draw again until the fault changes the file (it needs a second line, an allowance or a standard-rated category)
    let d = zatcaInvoice(fault, ++seq, { ...s, buyerVat, icv, id });
    for (let tries = 0; fault && tries < 40 && d.xml === zatcaInvoice(null, seq, { ...s, buyerVat, icv, id }).xml; tries++) d = zatcaInvoice(fault, ++seq, { ...s, buyerVat, icv, id });
    d = { ...d, xml: tidy(d.xml, icv) };
    const name = nameOf(s.sellerVat, d.xml, id);
    files.push(i === 3 ? { name: name.replace(/\.xml$/, ".pdf"), bytes: pdfWithXml(d.xml, name) } : { name, bytes: Buffer.from(d.xml) });
  }
  // a question: one invoice made out to another VAT number of the buyer's
  const drawn = zatcaInvoice(null, ++seq, { ...SUPPLIERS[2], buyerVat: "301111111111113", icv: 1187, id: "SW-1187" });
  const other = { ...drawn, xml: tidy(drawn.xml, 1187) };
  files.push({ name: nameOf(SUPPLIERS[2].sellerVat, other.xml, "SW-1187"), bytes: Buffer.from(other.xml) });
  // QR-only receipts: a restaurant's PNG and a fuel station's phone photo; a photo whose QR can't be read; a PDF with no XML inside
  files.push({ name: "إيصال مطعم 12-11.png", bytes: await QRCode.toBuffer(qrTlv("مطعم بيت الضيافة", "310662418900003", "2026-11-12T13:40:00", "287.50", "37.50"), { type: "png", margin: 4, scale: 4 }) });
  files.push({ name: "إيصال وقود.jpg", bytes: readFileSync(join(import.meta.dirname, "..", "server", "fixtures", "zatca", "qr-photo.jpg")) });
  files.push({ name: "صورة فاتورة الصيانة.jpg", bytes: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]) });
  files.push({ name: "عرض سعر مدار.pdf", bytes: pdfWithXml("x", "notes.txt") });
  const sample = files.map(f => ({ name: f.name, base64: f.bytes.toString("base64") }));
  writeFileSync(join(import.meta.dirname, "..", "server", "fixtures", "zatca", "sample-month.json"), JSON.stringify(sample));
  const { report, workbook } = await checkMonth(files);
  const dir = join(import.meta.dirname, "zde-xml-screen"); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "view.json"), JSON.stringify(monthView(report, workbook, "zero-data-entry-sample-month.xlsx")));
  console.log(report.countsLine.ar, `${sample.length} files`);
  for (const f of report.findings) console.log(f.level, f.invoice, f.code, f.says, f.should, f.files.join(","));
})();
