// Owner, 2026-12-24 («علي بكل المنتجات اللذي رشحها تكون بالمتجر»): the products of his list of thirty that are neither a server tool (shared/storeCatalog.ts
// DASHIO_TOOLS) nor a platform. Each is a page that runs in the visitor's browser on made-up data (client/public/tools/<slug>). None is on sale: no price
// row, no server tool code, no migration; each opens to a buyer's own data and gets a price only after its quality card and the owner's word.
//
// Size rule (coordinator, 2026-12-24): this file is in the store's first load, so an entry holds only what its card shows. The page's own words (problem,
// solution, steps, questions) are in shared/storeTryoutPages.ts, which only the product page loads.
import type { Words, StoreNeed, StoreRole, StoreSector } from "./storeMarketing";

export type Tryout = {
  id: string;
  need: StoreNeed;
  roles: readonly StoreRole[];
  sectors: readonly StoreSector[];
  name: { ar: string; en: string };
  /** the one line of its card: what the buyer gets */
  outcome: Words;
  outputs: readonly Words[];
};

const w = (ar: string, en: string): Words => ({ ar, en });

export const TRYOUTS: readonly Tryout[] = [
  {
    id: "FEASIBILITY_BUILDER", need: "education", roles: ["owner", "finance"], sectors: ["small_business", "restaurants", "retail"],
    name: { ar: "Feasibility Builder — دراسة جدوى لمشروعك", en: "Feasibility Builder" },
    outcome: w("اعرف قبل أن تفتح مشروعك: كم تحتاج، ومتى تتعادل، ومتى تسترد مالك", "Know before you open: what you need, when you break even and when you get your money back"),
    outputs: [w("رأس المال ونقطة التعادل وشهر الاسترداد", "Capital, break-even and payback month"), w("تدفق نقدي 36 شهراً وأصعب شهر فيه", "A 36-month cash flow and its hardest month"), w("ماذا لو قلّ السعر أو المبيعات", "What if the price or the sales drop")],
  },
];
export const TRYOUT_IDS: readonly string[] = TRYOUTS.map(item => item.id);
export const isTryout = (id: string) => TRYOUT_IDS.includes(id);
