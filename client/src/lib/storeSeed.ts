import superjson from "superjson";
import { forBuyers } from "@shared/storeCatalog";

// The store's prices and payment mode as the live server gave them when the site was built (scripts/build-vercel.mjs writes them into the store's drawn
// pages), so the prices are on screen at once instead of an empty placeholder while the app asks the server (owner 2026-12-23, «the store is slow»). They
// are marked old at once, so the app still asks the server and quietly shows its answer; nothing is decided from them (prices are checked by the server).
export const SEED_ID = "store-seed";

export type StoreSeed = { storefront?: unknown; paymentMode?: unknown };

/** The seed written into this page, or null when there is none or it cannot be read. */
export function readStoreSeed(doc: Pick<Document, "getElementById"> = document): StoreSeed | null {
  const element = doc.getElementById(SEED_ID);
  if (!element?.textContent) return null;
  try {
    const raw = JSON.parse(element.textContent) as { storefront?: Parameters<typeof superjson.deserialize>[0]; paymentMode?: Parameters<typeof superjson.deserialize>[0] };
    return { storefront: raw.storefront ? superjson.deserialize(raw.storefront) : undefined, paymentMode: raw.paymentMode ? superjson.deserialize(raw.paymentMode) : undefined };
  } catch {
    return null;
  }
}

type Utils = { storeCommerce: { storefront: { setData: (input: undefined, data: never, options?: { updatedAt?: number }) => unknown }; paymentMode: { setData: (input: undefined, data: never, options?: { updatedAt?: number }) => unknown } } };

/** Puts the seed in the query cache, marked as old (updatedAt 1), so it shows now and is refreshed in the background. */
export function applyStoreSeed(utils: Utils, seed: StoreSeed | null) {
  if (!seed) return;
  // the seed is the live server's answer when the site was built, which can be the release before this one: what is off sale now is taken out first
  if (seed.storefront !== undefined) utils.storeCommerce.storefront.setData(undefined, forBuyers(seed.storefront as { items?: [] }) as never, { updatedAt: 1 });
  if (seed.paymentMode !== undefined) utils.storeCommerce.paymentMode.setData(undefined, seed.paymentMode as never, { updatedAt: 1 });
}
