// Made-up months whose suppliers' invoice counters jump, as real ones do: a supplier's counter (ICV) numbers every invoice its device issues, to every
// customer, so a buyer sees gaps (critic 2026-12-26: six sound invoices from two suppliers read «0 لم نجد فيها خطأ»). Three months:
//   - few: two suppliers, three sound invoices each, numbers far apart;
//   - many: nine suppliers, one to four invoices each, numbers jumping, one with a line's VAT wrong (sent back) and one note without its invoice (a question);
//   - single: one supplier with a single invoice, beside two suppliers whose numbers jump.
// Every name, VAT number and amount is made up. Writes scripts/zde-xml-screen/gap-months.json (name → files, and the figures the page must show).
//   npx tsx scripts/zatca-gap-months.mts
import { writeFileSync } from "node:fs";
import { zatcaInvoice, zatcaSet } from "./zatca-generate";

type Spec = { seller: string; sellerVat: string; icvs: number[]; fault?: { at: number; kind: string }; credit?: { at: number; of: string } };
let seed = 40;
function month(prefix: string, specs: Spec[]) {
  const files: { name: string; xml: string }[] = [];
  for (const [k, s] of specs.entries()) for (const [i, icv] of s.icvs.entries()) {
    // a supplier's dates run with its counter through November, as on real invoices
    const date = `2026-11-${String(Math.min(28, 2 + Math.round(((icv - s.icvs[0]) / Math.max(1, s.icvs[s.icvs.length - 1] - s.icvs[0])) * 24))).padStart(2, "0")}`;
    zatcaSet(0, seed++);
    const id = `${prefix}${k + 1}-${icv}`;
    const credit = s.credit && s.credit.at === i ? s.credit.of : undefined;
    const doc = zatcaInvoice(s.fault && s.fault.at === i ? s.fault.kind : null, icv, { seller: s.seller, sellerVat: s.sellerVat, buyerVat: "300000000000003", icv, id, date, standard: true, ...(credit ? { credit } : {}) });
    files.push({ name: `${s.sellerVat}_${id}.xml`, xml: doc.xml });
  }
  return files;
}
const v = (n: number) => `3${String(n).padStart(13, "0")}3`;
export function gapMonths() {
  return {
    few: { files: month("F", [
      { seller: "مؤسسة الندى للتوريدات", sellerVat: v(101), icvs: [1203, 1217, 1290] },
      { seller: "شركة الأفق للمقاولات", sellerVat: v(102), icvs: [88, 140, 141] },
    ]), expect: { fine: 6, back: 0, ask: 0 } },
    many: { files: month("M", [
      { seller: "شركة الريان للحديد", sellerVat: v(201), icvs: [5, 19, 44, 45] },
      { seller: "مؤسسة البيان للخرسانة", sellerVat: v(202), icvs: [310, 377] },
      { seller: "Sample Pipes Co.", sellerVat: v(203), icvs: [9001], fault: { at: 0, kind: "lineVat" } },
      { seller: "Example Steel Trading", sellerVat: v(204), icvs: [72, 90, 133] },
      { seller: "مؤسسة الوادي للنقل", sellerVat: v(205), icvs: [2, 3, 12] },
      { seller: "شركة السهم للأنابيب", sellerVat: v(206), icvs: [640, 702] },
      { seller: "مؤسسة المدار للعزل", sellerVat: v(207), icvs: [1500, 1544], credit: { at: 1, of: "INV-NOT-HERE" } },
      { seller: "شركة النخبة للمعدات", sellerVat: v(208), icvs: [31] },
      { seller: "مؤسسة الضياء للكهرباء", sellerVat: v(209), icvs: [400, 401, 455, 460] },
    ]), expect: { fine: 20, back: 1, ask: 1 } },
    single: { files: month("S", [
      { seller: "مؤسسة الواحة للتوريدات", sellerVat: v(301), icvs: [7781] },
      { seller: "شركة القمة للمقاولات", sellerVat: v(302), icvs: [12, 57, 58, 99] },
      { seller: "مؤسسة الرمال للنقل", sellerVat: v(303), icvs: [300, 340] },
    ]), expect: { fine: 7, back: 0, ask: 0 } },
  };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const m = gapMonths();
  writeFileSync(new URL("./zde-xml-screen/gap-months.json", import.meta.url), JSON.stringify(Object.fromEntries(Object.entries(m).map(([k, x]) => [k, { expect: x.expect, files: x.files.map(f => ({ name: f.name, base64: Buffer.from(f.xml).toString("base64") })) }]))));
  console.log("written", Object.entries(m).map(([k, x]) => `${k}:${x.files.length}`).join(" "));
}
