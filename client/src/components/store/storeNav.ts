import { STORE_PITCHES, type StoreNeed } from "@shared/storeMarketing";

// Owner 2026-12-23 («لماذا كل المنتجات نفس اللون… لا مانع من التغير حسب الخدمة»): the shared navy frame stays, and each family of services gets its own
// accent (storeOffers.css, [data-family]): engineering and project management keep the turquoise, business and trade green, AI and automation sky blue.
export type StoreFamily = "engineering" | "business" | "automation";
export const needOf = (id: string): StoreNeed | null => STORE_PITCHES.find(pitch => pitch.id === id)?.needs[0] ?? null;
const FAMILY: Record<StoreNeed, StoreFamily> = { automation: "automation", agents: "automation", business: "business", careers: "business", education: "business", engineering: "engineering" };
export const familyOf = (id: string): StoreFamily => { const need = needOf(id); return need ? FAMILY[need] : "engineering"; };

// Owner 2026-12-23 («لا يوجد رجوع للقائمة بشكل جميل… لم اعرف كيف اعود للقائمة الرئيسية او الى الاقسام»): the list remembers where the buyer was. Its section
// goes in the address (?need=), and the page and the scroll position stay in this tab's session, so «كل الحلول» on an offer page lands where he left.
const KEY = "dashio.store.return";
type Place = { path: string; need: string; y: number; next?: string };
export function rememberPlace(place: Place) { try { sessionStorage.setItem(KEY, JSON.stringify(place)); } catch { /* private mode: nothing kept */ } }
export function readPlace(): Place | null { try { const raw = sessionStorage.getItem(KEY); return raw ? JSON.parse(raw) as Place : null; } catch { return null; } }
/** The address «كل الحلول» goes back to: the page and section the buyer left, or the store's list. */
/** The place «كل الحلول» returns to: the list where the buyer left it, but only when he came to this page from it (the press he made there led here).
 *  Arrived any other way (a link, a search, the next offer of the section), the way back is this offer's own section (the coordinator's review,
 *  2026-12-23: the bar named «الأتمتة» on a business offer because an earlier visit had left that filter). */
export function placeFor(here: string): Place | null { const place = readPlace(); return place && place.next === here ? place : null; }
export function backHref(here?: string, own?: StoreNeed | null) {
  const place = here === undefined ? readPlace() : placeFor(here);
  if (place) return place.need && place.need !== "ALL" ? `${place.path}?need=${place.need}` : place.path;
  return own ? `/products?need=${own}` : "/products";
}
export const RESTORE_FLAG = "dashio.store.restore";
