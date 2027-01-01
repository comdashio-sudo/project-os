// The calculator of مغناطيس (owner, 2027-01-02: «يختار هو العدد اليومي وبذلك يزيد السعر», «لو عنده اكثر من منصة كل منصة حسابها لحال»): each platform has its own counter and its own price, and
// the month's price is their sum. It starts at the basic package itself (3 posts a week at 299). The numbers stand here alone; the page, the form and both mails work the total out
// from them, and nothing the visitor's browser sends is taken as a price.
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

export const levelOf = (id: LevelId) => PLAN_LEVELS.find(level => level.id === id)!;
const rows = (plan: PostsPlan) => PLAN_PLATFORMS.flatMap(platform => { const level = PLAN_LEVELS.find(item => item.id === plan[platform.id]); return level ? [{ platform, level }] : []; });
/** The month's total with the VAT in it. */
export const planHalalas = (plan: PostsPlan) => rows(plan).reduce((sum, { level }) => sum + level.halalas, 0);
export const planPosts = (plan: PostsPlan) => rows(plan).reduce((sum, { level }) => sum + level.posts, 0);
/** What one paid post comes to; the free week's posts are not counted in it. */
export const perPost = (plan: PostsPlan) => Math.round(planHalalas(plan) / planPosts(plan));
/** The plan of a request, where it is one: only for the package the calculator starts from, and with one platform at least. Anything else is an order of the package as it stands. */
export const planOf = (product: string | null | undefined, plan: PostsPlan | null | undefined): PostsPlan | null => (plan && product === PLAN_SKU && flatById(product) && rows(plan).length ? plan : null);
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
