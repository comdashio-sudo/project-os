/** The services sold at one price with the VAT in it (FLAT_PRICES in storeServices.ts) that a buyer can order today, by their AI service's id: AI_ADS (a video ad),
 *  COMPANY_PROFILES (a company profile), CV_WRITING (a CV). Empty is closed: such a service shows as «in development» with no price, its page is not
 *  drawn, not in the site map and sends a visitor to the list, and its order is not offered. Writing an id here opens that service alone; nothing
 *  else changes. The owner's order of 2026-12-26: each opens only after its cost sheet, its comparison on equal terms and his final yes. */
// 2026-12-27: the video ad, after three independent assessments and the owner's yes («نعم، افتح البيع»: 99 for one, 249 for three, VAT included).
export const FLAT_OPEN: readonly string[] = ["AI_ADS"];
