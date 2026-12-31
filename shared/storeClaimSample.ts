// The worked sample of «a contractor's bill checked before you pay» (/services/contractor-bill): claim no. 4 of a made-up project, twelve items, as in
// client/public/store/samples/delivery/claim-review-{ar,en}.xlsx. The checks are the file's own formulas: the claimed value is the claimed quantity × the claimed
// rate, the right value is the smallest of the claimed, approved and contract quantities × the contract rate, and the reasons are the file's three.
// shared/storeClaimSample.test.ts reads both files and fails if a figure here moves away from them.

type Words = { ar: string; en: string; ur: string };
export type ClaimItem = { code: string; name: Words; unit: "m3" | "m2" | "t" | "point"; boq: number; rate: number; claimed: number; approved: number; claimedRate: number };
const w = (ar: string, en: string, ur: string): Words => ({ ar, en, ur });
export const CLAIM_ITEMS: readonly ClaimItem[] = [
  { code: "2.1", name: w("حفر", "Excavation", "کھدائی"), unit: "m3", boq: 1850, rate: 22, claimed: 1850, approved: 1850, claimedRate: 22 },
  { code: "2.2", name: w("ردم ودمك", "Backfill, compacted", "بھرائی اور کمپیکشن"), unit: "m3", boq: 920, rate: 34, claimed: 920, approved: 920, claimedRate: 34 },
  { code: "3.1", name: w("خرسانة عادية", "Blinding concrete", "سادہ کنکریٹ"), unit: "m3", boq: 68, rate: 285, claimed: 68, approved: 68, claimedRate: 285 },
  { code: "3.2", name: w("خرسانة القواعد", "Concrete, footings", "بنیادوں کا کنکریٹ"), unit: "m3", boq: 214, rate: 410, claimed: 214, approved: 214, claimedRate: 410 },
  { code: "3.3", name: w("خرسانة الأعمدة", "Concrete, columns", "ستونوں کا کنکریٹ"), unit: "m3", boq: 96, rate: 465, claimed: 64, approved: 48, claimedRate: 465 },
  { code: "3.4", name: w("خرسانة الأسقف", "Concrete, slabs", "چھتوں کا کنکریٹ"), unit: "m3", boq: 318, rate: 430, claimed: 212, approved: 212, claimedRate: 430 },
  { code: "3.5", name: w("حديد التسليح", "Rebar", "سریا"), unit: "t", boq: 74, rate: 3350, claimed: 52, approved: 52, claimedRate: 3480 },
  { code: "4.1", name: w("عزل القواعد", "Footing waterproofing", "بنیادوں کی واٹر پروفنگ"), unit: "m2", boq: 560, rate: 28, claimed: 612, approved: 560, claimedRate: 28 },
  { code: "4.2", name: w("مباني بلوك 20 سم", "Block walls, 20 cm", "20 سینٹی میٹر بلاک دیوار"), unit: "m2", boq: 1420, rate: 62, claimed: 380, approved: 380, claimedRate: 62 },
  { code: "4.3", name: w("مباني بلوك 10 سم", "Block walls, 10 cm", "10 سینٹی میٹر بلاک دیوار"), unit: "m2", boq: 760, rate: 48, claimed: 150, approved: 0, claimedRate: 48 },
  { code: "5.1", name: w("تمديدات كهرباء مخفية", "Concealed conduits", "چھپی ہوئی بجلی کی وائرنگ"), unit: "point", boq: 310, rate: 55, claimed: 96, approved: 96, claimedRate: 55 },
  { code: "5.2", name: w("تمديدات سباكة", "Plumbing first fix", "پلمبنگ کی تنصیب"), unit: "point", boq: 84, rate: 190, claimed: 20, approved: 20, claimedRate: 190 },
];

/** Why an item's value is cut, in the file's order: a rate above the contract, then a quantity past the bill of quantities, else one past the inspections. */
export type ClaimCut = { rate: boolean; overBoq: boolean; uninspected: boolean };
export type ClaimLine = ClaimItem & { claimValue: number; rightValue: number; gap: number; rightQty: number; cut: ClaimCut | null };
export function claimLine(item: ClaimItem): ClaimLine {
  const claimValue = item.claimed * item.claimedRate, rightQty = Math.min(item.claimed, item.approved, item.boq), rightValue = rightQty * item.rate;
  const cut = { rate: item.claimedRate !== item.rate, overBoq: item.claimed > item.boq, uninspected: item.claimed <= item.boq && item.claimed > item.approved };
  return { ...item, claimValue, rightValue, gap: claimValue - rightValue, rightQty, cut: cut.rate || cut.overBoq || cut.uninspected ? cut : null };
}
export const CLAIM_LINES: readonly ClaimLine[] = CLAIM_ITEMS.map(claimLine);
export const claimTotals = () => CLAIM_LINES.reduce((sum, line) => ({ claimed: sum.claimed + line.claimValue, right: sum.right + line.rightValue, gap: sum.gap + line.gap, cut: sum.cut + (line.cut ? 1 : 0) }), { claimed: 0, right: 0, gap: 0, cut: 0 });
