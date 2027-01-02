// The apps مغناطيس publishes on, and which of them an order pays for (owner, 2027-01-02, 12:03 Riyadh: «لازم اللي يطلع له انستغرام يكون مشترك بالانستغرام ودافع، واللي يطلع له تيك
// توك يكون مشترك بالتيك توك ودافع، وضيف الفيسبوك كمان», then «فيك تضيف حساب اليوتيوب»). An order names its apps when the owner fixes it (store_service_orders.apps, drizzle/0104),
// and the server opens those and no other. His prices («Ok», 12:09): one app 299 or 599, two 499 or 999, three 699 or 1,399; YouTube takes video only, so it comes with the video add-on.
import type { ServiceWords } from "./storeServices";

export const PUBLISH_APPS = ["instagram", "tiktok", "facebook", "youtube"] as const;
export type PublishApp = (typeof PUBLISH_APPS)[number];
/** Takes a finished picture with its text. */
export const PICTURE_APPS = ["instagram", "tiktok", "facebook"] as const satisfies readonly PublishApp[];
export type PictureApp = (typeof PICTURE_APPS)[number];
/** What a customer may order and use now. The one switch: "facebook" joins after a real post went out on a Page of ours and its three-app prices are in the store, "youtube" after a real video did. */
export const APPS_ON: readonly PublishApp[] = ["instagram", "tiktok"];
export const APP_NAMES: Record<PublishApp, ServiceWords> = {
  instagram: { ar: "إنستغرام", en: "Instagram", ur: "انسٹاگرام" }, tiktok: { ar: "تيك توك", en: "TikTok", ur: "ٹک ٹاک" },
  facebook: { ar: "فيسبوك", en: "Facebook", ur: "فیس بک" }, youtube: { ar: "يوتيوب", en: "YouTube", ur: "یوٹیوب" },
};

/** How many apps an order of this service pays for, and from which. Null: a service that opens no app. */
export function appsOf(sku: string): { min: number; max: number; from: readonly PublishApp[] } | null {
  const marketing = /^MARKETING_([A-Z]+)/.exec(sku)?.[1];
  const count = marketing === "BOTH" ? 2 : marketing === "THREE" ? 3 : marketing && ["BASIC", "GROWTH", "FULL", "ONE"].includes(marketing) ? 1 : 0;
  if (count) return { min: count, max: count, from: PICTURE_APPS };
  return sku === "MONTHLY_VIDEOS_START" ? { min: 0, max: 1, from: ["youtube"] } : null; // the four short videos: on the buyer's channel when the order says so
}
/** Whether these apps, each once, are what an order of this service may name today. */
export function appsFit(sku: string, apps: readonly PublishApp[], on: readonly PublishApp[] = APPS_ON): boolean {
  const need = appsOf(sku);
  if (!need) return !apps.length;
  return new Set(apps).size === apps.length && apps.length >= need.min && apps.length <= need.max && apps.every(app => need.from.includes(app) && on.includes(app));
}
