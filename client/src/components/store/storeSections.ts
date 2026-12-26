import { STORE_CATEGORIES, type StoreCategory } from "@shared/storeCategories";
import { AI_SERVICES, STORE_SERVICES } from "@shared/storeServices";
import { buildOffers, shownInStore, stateOf } from "./offers";

// Coordinator's review of the live front, 2026-12-26: the product pages' top bar named the old six sections while the front shows nine. Both now read the
// sections from here: STORE_CATEGORIES, in their order and with their names, keeping only those that hold something the store lists today.
type Entry = { id: string; state: string };
let cached: readonly Entry[] | null = null;
/** What the store lists, by id and state: the offers shown in the store, the done-for-you services and the AI services (the front's frontItems, by id). */
export function listedEntries(): readonly Entry[] {
  cached ??= [
    ...buildOffers().filter(shownInStore).map(offer => ({ id: offer.id, state: stateOf(offer) as string })),
    ...STORE_SERVICES.map(service => ({ id: service.id, state: "request" })),
    ...AI_SERVICES.map(service => ({ id: service.id, state: service.state as string })),
  ];
  return cached;
}
/** The sections the store shows: a section with nothing in it but what is still to come is not shown. */
export function shownSections(entries: readonly Entry[] = listedEntries()) {
  return STORE_CATEGORIES.filter(category => entries.some(entry => entry.state !== "soon" && category.items.includes(entry.id)));
}
/** An item's own section on its page: the first shown section that holds it. */
export const sectionOf = (id: string): StoreCategory | null => shownSections().find(category => category.items.includes(id))?.id ?? null;
