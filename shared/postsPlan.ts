// The calculator of مغناطيس (owner, 2027-01-02: «يختار هو العدد اليومي وبذلك يزيد السعر», «لو عنده اكثر من منصة كل منصة حسابها لحال»): each platform has its own counter and its own price, and
// the month's price is their sum, or the offer's where both have the same number (TOGETHER). It starts at the basic package itself (3 posts a week at 299). The numbers stand here alone; the page, the form and both mails work the total out
// from them, and nothing the visitor's browser sends is taken as a price.
import type { PublishApp } from "./publishApps";
import { flatById, type ServiceWords } from "./storeServices";

export const PLAN_SKU = "MARKETING_BASIC";
// His yes of 2027-01-02, 02:29 Riyadh («موافق حتى يمكنك تقليل السعر قليلاً لجلب اول المشتركين»): the daily prices are for the first subscribers (PLAN_FIRST), who keep them while they renew.
// No older price is shown beside them, since nobody ever paid one.
export const PLAN_FIRST = 10;
const LEVELS = [
  { id: "W3", posts: 12, halalas: 29900, words: { ar: "3 منشورات في الأسبوع", en: "3 posts a week", ur: "ہفتے میں 3 پوسٹس" } },
  { id: "D1", posts: 30, halalas: 59900, words: { ar: "منشور واحد كل يوم", en: "1 post a day", ur: "روزانہ 1 پوسٹ" } },
  { id: "D2", posts: 60, halalas: 109900, words: { ar: "منشوران كل يوم", en: "2 posts a day", ur: "روزانہ 2 پوسٹس" } },
  { id: "D3", posts: 90, halalas: 149900, words: { ar: "3 منشورات كل يوم", en: "3 posts a day", ur: "روزانہ 3 پوسٹس" } },
] as const;
export type LevelId = (typeof LEVELS)[number]["id"];
/** The one switch. Two and three posts a day wait until it is known that so many can be made well: add "D2" and "D3" here, and the page, the form and both mails follow. */
export const PLAN_ON: readonly [LevelId, ...LevelId[]] = ["W3", "D1"];
export const levelsNow = (on: readonly LevelId[] = PLAN_ON) => LEVELS.filter(level => on.includes(level.id));
export const PLAN_LEVELS = levelsNow();
export const PLAN_PLATFORMS = [
  { id: "tiktok", name: { ar: "تيك توك", en: "TikTok", ur: "TikTok" } },
  { id: "instagram", name: { ar: "إنستغرام", en: "Instagram", ur: "Instagram" } },
] as const;
export type PlatformId = (typeof PLAN_PLATFORMS)[number]["id"];
/** Which platforms, and how many posts on each. */
export type PostsPlan = Partial<Record<PlatformId, LevelId>>;

/** The offer on two platforms (owner, 2027-01-02, 04:25 Riyadh: «موافق» to 499 and 999): Instagram and TikTok together at the same number of posts. Each still gets its own posts, and
 *  different numbers on the two keep their two single prices. A level with no amount here has no offer, so "D2" and "D3" need one before they are switched on together. */
const TOGETHER: Partial<Record<LevelId, number>> = { W3: 49900, D1: 99900 };
export const levelOf = (id: LevelId) => PLAN_LEVELS.find(level => level.id === id)!;
const rows = (plan: PostsPlan) => PLAN_PLATFORMS.flatMap(platform => { const level = PLAN_LEVELS.find(item => item.id === plan[platform.id]); return level ? [{ platform, level }] : []; });
/** The two single prices added up: what the offer stands in place of. */
export const planSingles = (plan: PostsPlan) => rows(plan).reduce((sum, { level }) => sum + level.halalas, 0);
const offerOf = (plan: PostsPlan) => { const of = rows(plan); return of.length === PLAN_PLATFORMS.length && of.every(({ level }) => level.id === of[0].level.id) ? TOGETHER[of[0].level.id] : undefined; };
export const planOffer = (plan: PostsPlan) => offerOf(plan) !== undefined;
/** The month's total with the VAT in it. */
export const planHalalas = (plan: PostsPlan) => offerOf(plan) ?? planSingles(plan);
/** The offer for each number of posts that is on: both platforms, their price together and the two single prices. */
export const bothPlan = (id: LevelId): PostsPlan => ({ tiktok: id, instagram: id });
export const PLAN_OFFERS = PLAN_LEVELS.filter(level => TOGETHER[level.id] !== undefined).map(level => ({ level, halalas: planHalalas(bothPlan(level.id)), singles: planSingles(bothPlan(level.id)) }));
export const planPosts = (plan: PostsPlan) => rows(plan).reduce((sum, { level }) => sum + level.posts, 0);
/** What one paid post comes to; the free week's posts are not counted in it. */
export const perPost = (plan: PostsPlan) => Math.round(planHalalas(plan) / planPosts(plan));
/** The plan of a request, where it is one: only for the package the calculator starts from, and with one platform at least. Anything else is an order of the package as it stands. */
export const planOf = (product: string | null | undefined, plan: PostsPlan | null | undefined): PostsPlan | null => (plan && product === PLAN_SKU && flatById(product) && rows(plan).length ? plan : null);
/** The orders the owner fixes for it in the store's admin, each with its apps (shared/publishApps.ts): one for the offer, or one for each app. Their prices add up to planHalalas. */
export function planOrders(plan: PostsPlan): { sku: string; apps: PublishApp[] }[] {
  const of = rows(plan);
  if (planOffer(plan)) return [{ sku: `MARKETING_BOTH_${of[0].level.id}`, apps: of.map(({ platform }) => platform.id) }];
  return of.map(({ platform, level }) => ({ sku: level.id === "W3" ? PLAN_SKU : `MARKETING_ONE_${level.id}`, apps: [platform.id] }));
}
/** «تيك توك: منشور واحد كل يوم. إنستغرام: 3 منشورات في الأسبوع»: the same words in the form and in both mails. */
export function planWords(plan: PostsPlan): ServiceWords {
  const say = (language: keyof ServiceWords, stop: string) => rows(plan).map(({ platform, level }) => `${platform.name[language]}: ${level.words[language]}`).join(stop);
  return { ar: say("ar", "، و"), en: say("en", ", "), ur: say("ur", "، ") };
}
/** A post a day needs more photos than the package (its cost check, 2027-01-02): the calculator and the form say so before the order, and our mail reminds us before the payment. */
export const planDaily = (plan: PostsPlan) => rows(plan).some(({ level }) => level.id !== "W3");
export const PLAN_PHOTOS: ServiceWords = {
  ar: "لمنشور كل يوم نحتاج منك قبل الدفع 10 صور على الأقل لكل منصة، من منتجات أو زوايا مختلفة.",
  en: "For a post every day we need from you, before you pay, at least 10 photos for each platform, of different products or angles.",
  ur: "روزانہ پوسٹ کے لیے ادائیگی سے پہلے ہمیں ہر پلیٹ فارم کی کم از کم 10 تصاویر چاہییں، مختلف پروڈکٹس یا زاویوں کی۔",
};
