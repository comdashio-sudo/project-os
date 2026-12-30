// Owner's order 2026-12-22 (P0): the store as the customer reads it. One list of offers, each an item of shared/storeCatalog.ts (or a done-for-you
// service sold by its price SKU) with its words from shared/storeMarketing.ts. Links and access stay where they were: this file only joins and filters.
import { toolSlug, tasleemUrl, TASLEEM_ORIGIN, STORE_ITEMS, type StoreItem, ownFileOpen, pageGate, saleOpen, storeListed } from "@shared/storeCatalog";
import { heldTrial } from "@shared/storeHeldTrial";
import { STORE_PITCHES, TASLEEM_PRODUCT_PAGES_LIVE, type StoreNeed, type StorePitch, type StoreRole, type StoreSector, type Words } from "@shared/storeMarketing";
import type { CatalogLanguage } from "@shared/productCatalog";
import { TRYOUTS } from "@shared/storeTryouts";

export type OfferKind = "tool" | "package" | "product" | "service" | "soon";
export type Offer = { id: string; brand: "DASHIO" | "TASLEEM"; kind: OfferKind; item: StoreItem | null; pitch: StorePitch; name: Words | null };

/** Service names when the server's price list has not loaded (it carries the same names, store_prices). */
const SERVICE_NAMES: Record<string, Words> = {
  P6_MONTHLY_UPDATE: { ar: "تحديث جدول P6 شهري", en: "Monthly P6 schedule update", ur: "ماہانہ P6 شیڈول اپ ڈیٹ" },
  P6_SMALL: { ar: "جدول P6 صغير حتى 300 نشاط", en: "Small P6 schedule, up to 300 activities", ur: "چھوٹا P6 شیڈول، 300 سرگرمیوں تک" },
  P6_MEDIUM: { ar: "جدول P6 متوسط حتى 1,000 نشاط", en: "Medium P6 schedule, up to 1,000 activities", ur: "درمیانہ P6 شیڈول، 1,000 سرگرمیوں تک" },
  POWER_BI: { ar: "لوحة Power BI", en: "Power BI dashboard", ur: "Power BI ڈیش بورڈ" },
  FEASIBILITY_STUDY: { ar: "دراسة جدوى عقارية منفذة", en: "Real-estate feasibility study, done for you", ur: "رئیل اسٹیٹ فزیبلٹی اسٹڈی، آپ کے لیے تیار" },
  SMALL_AUTOMATION: { ar: "أتمتة صغيرة (Apps Script أو Excel)", en: "Small automation (Apps Script or Excel)", ur: "چھوٹی آٹومیشن (Apps Script یا Excel)" },
  FOLLOW_UP_WHATSAPP: { ar: "مدير المتابعة على واتساب", en: "The WhatsApp follow-up manager", ur: "واٹس ایپ پر فالو اپ مینیجر" },
};

/**
 * Can a buyer try it or order it today? Not what is coming («soon»), not a preview (Autopilot), not a TASLEEM product closed to visitors (Money).
 * Owner, 2026-12-23: «لماذا تعطي اهمية لمنتج غير موجود والمنتج الموجود لا يظهر بشكل افضل» — what works comes first, what is coming is one line at the bottom.
 */
export const availableToday = (offer: Offer) =>
  storeListed(offer.id) && offer.kind !== "soon" && offer.pitch.readiness === "live" && !(offer.item?.platform === "TASLEEM" && offer.item.status !== "ready");
/** Every product the store shows (owner, 2026-12-24: his whole list), each with its honest state: what can be tried first, one still being built last in its section. */
export const shownInStore = (offer: Offer) => storeListed(offer.id) && offer.kind !== "soon";

/** The honest state on a card, in the words of the owner's list (جاهز / تجريبي / قيد الاختبار): a tool closed to the buyer's own data runs on its ready example only;
 *  one that passed its accuracy check and waits only for the sale (SALE_HELD) is «مفتوح للتجربة», never «check not finished» (live check, 2026-12-25). */
/** A try-out that works with choices written beforehand, because its real job (free words, a voice) needs a language model that is not approved yet. */
const READY_CHOICES = new Set(TRYOUTS.filter(item => item.choices).map(item => item.id));
/** Company platforms the quality check has not covered yet: they read «تجريبي» like every other product that waits for its check (coordinator, 2026-12-25). One leaves
 *  this list only with its quality result. The six the store does not list are here too: their own pages said «جاهز» beside «قيد الاختبار» (site check, 2026-12-25). */
export const PLATFORMS_UNCHECKED: ReadonlySet<string> = new Set(["TSL-DOCS", "TSL-CONTROL", "PMO", "TSL-VALUATIONS", "TSL-DAILY", "TSL-ITP", "TSL-CLOSEOUT", "PROJECT", "EXECUTIVE"]);
export type OfferState = "ready" | "open" | "trial" | "choices" | "testing" | "request" | "preview" | "soon";
export const stateOf = (offer: Offer): OfferState =>
  offer.kind === "soon" || offer.pitch.readiness === "soon" ? "soon"
    : offer.item?.platform === "TASLEEM" && offer.item.status !== "ready" ? "testing"
    : offer.kind === "service" ? "request"
    : offer.pitch.readiness === "preview" ? "preview"
    // by the gate the page's try runs under (pageGate): Zero Data Entry's page opens the e-invoice checker, so its badge is that checker's, not the closed reader's
    : offer.kind === "tool" && !saleOpen(pageGate(offer.id)) ? (READY_CHOICES.has(offer.id) ? "choices" : ownFileOpen(pageGate(offer.id)) ? "open" : "trial") : PLATFORMS_UNCHECKED.has(offer.id) ? "trial" : "ready";
/** What sells first among what works today (coordinator's order for the owner, 2026-12-23); the rest follow in the store's own order. */
export const SALES_ORDER: readonly string[] = ["INSTANT_DASHBOARD", "PROFIT_LENS", "SHOP_STOCK", "QUOTE_BUILDER", "CASHFLOW_SIMULATOR", "ZERO_DATA_ENTRY"];
/** Open to try, and last among the tools that are: nobody has bought either (owner, 2026-12-28 17:46). */
export const SALES_LAST: readonly string[] = ["COLLECTIONS", "MENU_PROFIT"];
/** A tool's place among those that work: the best sellers, the rest, then the last two. */
export const salesPlace = (id: string) => (SALES_ORDER.includes(id) ? SALES_ORDER.indexOf(id) : SALES_LAST.includes(id) ? 40 + SALES_LAST.indexOf(id) : 30);

/** Every offer, in the order a buyer should meet them: what can be tried or ordered today first (SALES_ORDER leading, the ones on ready choices last), then companies' platforms,
 *  services, and last whatever is not available today. */
export function buildOffers(items: readonly StoreItem[] = STORE_ITEMS): Offer[] {
  const kindRank = (offer: Offer) => (offer.kind === "soon" ? 5 : offer.kind === "service" ? 4 : offer.kind === "package" ? 3 : offer.pitch.readiness === "preview" ? 2 : offer.kind === "tool" ? 0 : 1);
  const rank = (offer: Offer) => (availableToday(offer) ? 0 : 1000) + (READY_CHOICES.has(offer.id) ? 500 : 0) + salesPlace(offer.id) * 10 + kindRank(offer);
  return STORE_PITCHES.flatMap((pitch): Offer[] => {
    const item = items.find(candidate => candidate.id === pitch.id) ?? null;
    if (item) return [{ id: pitch.id, brand: item.platform, kind: pitch.readiness === "soon" ? "soon" : item.kind, item, pitch, name: item.name }];
    if (SERVICE_NAMES[pitch.id]) return [{ id: pitch.id, brand: "DASHIO", kind: pitch.readiness === "soon" ? "soon" : "service", item: null, pitch, name: SERVICE_NAMES[pitch.id] }];
    return []; // a pitch whose item is not in the catalogue yet (it arrives with its own pull request) is not shown
  }).sort((a, b) => rank(a) - rank(b));
}

export type OfferFilter = { need: StoreNeed | "ALL"; role: StoreRole | "ALL"; sector: StoreSector | "ALL" };
export const matches = (offer: Offer, filter: OfferFilter) =>
  (filter.need === "ALL" || offer.pitch.needs.includes(filter.need)) && (filter.role === "ALL" || offer.pitch.roles.includes(filter.role)) && (filter.sector === "ALL" || offer.pitch.sectors.includes(filter.sector));

/** The store's own page for an offer (every offer has one, TASLEEM's too: its words live in this store, its account on TASLEEM). */
export const offerPath = (offer: Pick<Offer, "id" | "kind" | "item">, language: CatalogLanguage) =>
  offer.item && offer.item.platform === "DASHIO" ? offer.item.pagePath(language) : `/products/${toolSlug(offer.id)}`;

/** Where a TASLEEM offer starts. Its public product pages are not live yet, so a visitor starts TASLEEM's free trial; a product not open to visitors
 * yet (Money: its /money screen led a visitor to TASLEEM's sign-in on 2026-12-22) opens TASLEEM's contact page, its pagePath (storeCatalog). */
export const tasleemStart = (offer: Offer, language: CatalogLanguage) => {
  if (!offer.item) return tasleemUrl("/trial", language);
  if (offer.item.status !== "ready") return offer.item.pagePath(language);
  return TASLEEM_PRODUCT_PAGES_LIVE ? offer.item.pagePath(language) : tasleemUrl("/trial", language);
};
export const tasleemPricing = (language: CatalogLanguage) => tasleemUrl("/pricing", language);

/** The offer behind a store page slug that is neither a DASHIO package nor a DASHIO tool (TASLEEM's products, services, what is coming). */
export const offerFromSlug = (slug: string | undefined) => buildOffers().find(offer => toolSlug(offer.id) === (slug ?? "").toLowerCase()) ?? null;

/** For sale in this store today (owner's order V6, 2026-12-23): live, not «قريباً», and with an approved store price SKU (a package on quote and a TASLEEM
 *  product priced on TASLEEM's site are not). Every such offer's page carries the seven blocks of client/src/pages/productChecklist.test.tsx. */
export const forSale = (offer: Offer) => availableToday(offer) && offer.pitch.priceSkus.length > 0 && !(offer.kind === "tool" && heldTrial(offer.id)); // only what the store lists today (STORE_LISTED)
