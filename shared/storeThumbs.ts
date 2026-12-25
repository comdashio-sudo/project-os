// The few figures each product's small picture in «كل المنتجات» draws (coordinator 2026-12-24: «a small live thumbnail for each product, drawn from
// its own scene, three at a time»). Copied from the product's scene file (shared/storeScenes/*), which a test keeps equal (storeThumbs.test.ts), so
// the list carries a handful of numbers and not the whole scene: the list is on the store's first page.
export type StoreThumb =
  | { kind: "invoice"; subtotal: number; vat: number; stated: number; computed: number }
  | { kind: "months"; values: readonly number[]; best: number; partialLast: boolean; growthPct: number }
  | { kind: "channels"; price: number; dine: number; app: number };

export const STORE_THUMBS: Readonly<Record<string, StoreThumb>> = {
  // the invoice whose total is wrong: 1,200 + 180 = 1,380, the invoice says 1,400
  ZERO_DATA_ENTRY: { kind: "invoice", subtotal: 1200, vat: 180, stated: 1400, computed: 1380 },
  // the café chain's months as the dashboard reads them, the best month marked, the month still running drawn as partial
  INSTANT_DASHBOARD: {
    kind: "months",
    values: [37234, 36759, 64752, 43679, 47519, 49623, 60274, 42645, 46994, 53488, 48981, 46941, 42838, 47596, 56559, 51649, 53039, 26710],
    best: 2,
    partialLast: true,
    growthPct: 3.4,
  },
  // one burger at its menu price: what it leaves in the shop, and what it leaves on the delivery app
  MENU_PROFIT: { kind: "channels", price: 29, dine: 11.87, app: -1.82 },
};
