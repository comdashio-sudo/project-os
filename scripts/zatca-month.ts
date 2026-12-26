/**
 * A folder of a month's e-invoices checked at once (server/zatcaMonth.ts): the counts first, then the differences and questions, then the files with a
 * QR only and those with no data (each with a message to its supplier), and one workbook.
 *   npx tsx scripts/zatca-month.ts <folder> [workbook.xlsx]
 *   npx tsx scripts/zatca-month.ts --make <folder> [seed]   (writes a made-up month to try it on)
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { monthSet } from "./zatca-generate";
import { checkMonth, qrVatTooHigh, refusalAr, supplierAsk } from "../server/zatcaMonth";

const walk = (dir: string): string[] => readdirSync(dir).flatMap(n => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
void (async () => {
  const [a, b, c] = process.argv.slice(2);
  if (a === "--make") {
    mkdirSync(b, { recursive: true });
    const { files } = await monthSet(Number(c ?? 11));
    for (const f of files) writeFileSync(join(b, f.name), f.bytes);
    console.log(`${files.length} files written to ${b}`); return;
  }
  if (!a) { console.log("usage: npx tsx scripts/zatca-month.ts <folder> [workbook.xlsx]"); return; }
  const inputs = walk(a).map(p => ({ name: relative(a, p), bytes: readFileSync(p) }));
  const { report, workbook } = await checkMonth(inputs);
  console.log(report.countsLine.ar);
  console.log("");
  for (const f of report.findings.sort((x, y) => (x.level === y.level ? 0 : x.level === "fault" ? -1 : 1))) console.log(`${f.level === "fault" ? "فرق" : "سؤال"} | ${f.seller ?? ""} ${f.invoice ?? ""} | ${f.ar} | ${f.files.join("، ")}`);
  for (const f of report.files) {
    if (f.group === "qr") console.log(`رمز فقط | ${f.name} | ${f.qr.seller} ${f.qr.vatNumber} ${f.qr.time} الإجمالي ${f.qr.total} الضريبة ${f.qr.vat} | ${qrVatTooHigh(f.qr) ? "الضريبة في الرمز أكبر مما تحمله نسبة 15% من إجماليه: اسأل المورد. " : ""}قارن الإجمالي بالمطبوع`);
    if (f.group === "none") console.log(`لا بيانات | ${f.name} | ${refusalAr(f)} | ${supplierAsk(f.name)}`);
  }
  const out = b ?? join(a, "month.xlsx");
  writeFileSync(out, workbook);
  console.log(`\nworkbook: ${out}`);
})();
