// The launch offers (owner, 2026-12-28 20:54 Riyadh, order in the project's launch-offers-2026-12-28.md): a service costs less for its first paid orders, then its own price
// comes back by itself. Every figure is the total the buyer pays, VAT included. The price after the launch is the service's own (FLAT_PRICES in storeServices.ts).
// The count is the server's: only a paid order takes a place, and a refunded one gives it back. The store's price list says for each service whether its launch price
// still stands (`launch`); the pages follow it, and no page shows a number of places left. An order keeps the price it was agreed at.
export type LaunchOffer = { id: string; launchHalalas: number; first: number; /** the launch price is for a buyer's first order alone; the next one takes the service's own price (coordinator, 2026-12-31) */ oneEach?: true };
export const LAUNCH_OFFERS: readonly LaunchOffer[] = [
  { id: "AD_TEMPLATE", launchHalalas: 2900, first: 50 },
  { id: "VIDEO_AD_ONE", launchHalalas: 7900, first: 10, oneEach: true },
  { id: "PRODUCT_PICTURE_ONE", launchHalalas: 3900, first: 50 },
  { id: "INVOICES_TO_EXCEL_30", launchHalalas: 4900, first: 50 },
  { id: "READY_SALES_DASHBOARD", launchHalalas: 4900, first: 200 },
  { id: "READY_REPORT_TEMPLATE", launchHalalas: 3900, first: 200 },
  { id: "SALES_FILE_ANALYSIS", launchHalalas: 19900, first: 10 },
  { id: "APPS_SCRIPT_TASK", launchHalalas: 19900, first: 10 },
  { id: "CLAIM_REVIEW_SMALL", launchHalalas: 14900, first: 10 },
  // 2026-12-30: work made to a buyer's own request (owner, 13:38 and 13:40 UTC). The CV has no launch price: 49 for everyone (owner, 14:03 UTC)
  { id: "VIDEO_MINUTE", launchHalalas: 9900, first: 10 },
  { id: "DECK_SMALL", launchHalalas: 4900, first: 10 },
  // owner, 2026-12-30 20:35 UTC («نعم، أضف الثلاثة»)
  { id: "SHOP_REPLY_AGENT", launchHalalas: 19900, first: 10 },
  { id: "AI_READABLE_SITE", launchHalalas: 19900, first: 10 },
  { id: "SHOP_SITE_ONE", launchHalalas: 39900, first: 10 }, // coordinator, 2026-12-31
];
/** The offers whose launch price a page may show, once the service itself is open (flatOpen.ts). Held back: the ready-design ad until one design refills from a single photo, the two ready files until they have opened in real Excel, and the one-task automation until it has run once inside Google. */
const LAUNCH_HELD: readonly string[] = ["AD_TEMPLATE", "READY_SALES_DASHBOARD", "READY_REPORT_TEMPLATE", "APPS_SCRIPT_TASK"];
export const LAUNCH_OPEN: readonly string[] = LAUNCH_OFFERS.map(offer => offer.id).filter(id => !LAUNCH_HELD.includes(id));

/** Whether an item's launch price is for a buyer's first order alone. */
export const oneLaunchEach = (id: string) => Boolean(LAUNCH_OFFERS.find(offer => offer.id === id)?.oneEach);

/** What the store's price list says of an item's launch: null once its places are gone (server). Missing while the page still loads, when the offer stands. */
export type LaunchRow = { sku: string; launch?: { totalHalalas: number; seats: number; seatsLeft: number } | null };
/** The launch offer that stands for a service now, or null. */
export function launchOf(id: string, rows: readonly LaunchRow[] = []): LaunchOffer | null {
  if (!LAUNCH_OPEN.includes(id)) return null;
  const said = rows.find(row => row.sku === id)?.launch;
  return said === null || (said && said.seatsLeft <= 0) ? null : LAUNCH_OFFERS.find(offer => offer.id === id) ?? null;
}
/** What a service at one price costs now, VAT included: its launch price while that stands, else its own. */
export const totalNow = (service: { id: string; totalHalalas: number }, rows: readonly LaunchRow[] = []) => launchOf(service.id, rows)?.launchHalalas ?? service.totalHalalas;
