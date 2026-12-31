// «موظفك الرقمي» as a small team (coordinator, 2026-12-31, after a video the owner sent: a name, a face and one plain job each). Three services already sold, each at its own
// price and on its own page: nothing new is sold here, and the three together cost their sum, with no invented discount. The names and faces are ours and stand for services,
// not people; the page says so. The third is the menu's design: the menu profit calculator itself is free to use, and is not sold.
import { totalNow, type LaunchRow } from "./launchOffers";
import { flatById, type FlatService, type ServiceWords } from "./storeServices";

export type MemberKey = "replies" | "invoices" | "menu";
export type Member = { key: MemberKey; /** The service (FLAT_PAGES) and the price it is sold at. */ of: string; sku: string; name: ServiceWords; job: ServiceWords };
export const TEAM: readonly Member[] = [
  { key: "replies", of: "AI_REPLIES", sku: "SHOP_REPLY_AGENT", name: { ar: "ردّاد", en: "Raddad", ur: "ردّاد" }, job: { ar: "يكتب الردود", en: "Writes the replies", ur: "جواب لکھتا ہے" } },
  { key: "invoices", of: "SMALL_TABLE", sku: "INVOICES_TO_EXCEL_30", name: { ar: "جدول", en: "Jadwal", ur: "جدول" }, job: { ar: "يرتب الفواتير", en: "Sorts the invoices", ur: "انوائس ترتیب دیتا ہے" } },
  { key: "menu", of: "MENU_DESIGN", sku: "MENU_TWO_SIDES", name: { ar: "ذوّاق", en: "Thawwaq", ur: "ذوّاق" }, job: { ar: "يصمم المنيو", en: "Designs the menu", ur: "مینو ڈیزائن کرتا ہے" } },
];
/** The members whose service can be ordered today; the page and the front show the team only when all three can (storeServices.ts TEAM_OPEN). */
export const teamFlats = (): readonly FlatService[] => TEAM.flatMap(member => flatById(member.sku) ?? []);
/** What several services at one price cost together: the sum of today's prices as they are. */
export const sumNow = (flats: readonly FlatService[], rows: readonly LaunchRow[] = []) => flats.reduce((sum, flat) => sum + totalNow(flat, rows), 0);
/** The services at one price in one order, the first one first: only those sold today, each once; one service alone, or anything else, is an order as before. */
export function orderedTogether(first: string, also: readonly string[] = []): readonly FlatService[] {
  if (!flatById(first)) return [];
  return Array.from(new Set([first, ...also])).flatMap(id => flatById(id) ?? []);
}
