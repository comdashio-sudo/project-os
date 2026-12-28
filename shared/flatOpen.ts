/** The services sold at one price with the VAT in it (FLAT_PRICES in storeServices.ts) that a buyer can order today, by their AI service's id: AI_ADS (a video ad),
 *  COMPANY_PROFILES (a company profile), PRODUCT_PICTURES (pictures of a product), CV_WRITING (a CV). Empty is closed: such a service shows as «in development» with no price, its page is not
 *  drawn, not in the site map and sends a visitor to the list, and its order is not offered. Writing an id here opens that service alone; nothing
 *  else changes. The owner's order of 2026-12-26: each opens only after its cost sheet, its comparison on equal terms and his final yes. */
// 2026-12-27: the video ad, after three independent assessments and the owner's yes («نعم، افتح البيع»: 99 for one, 249 for three, VAT included).
// 2026-12-27, the evening: product pictures, after three blind assessments out of three and the owner's yes to 79 for one product and 249 for four, VAT included.
// The same evening: the assistant for a customer's shop (AI_SUPPORT) and the booking app or small website (AI_APPS; closed it goes back to a written quote), each after an independent
// check passed and the owner's yes to its price.
// 2026-12-28: the company profile, after it won two hidden comparisons (two judges of three in each), quality passed the last file, and the owner's yes («اوافق على بيع الملف التعريفي
// بالسعر المقترح»: 344, VAT included). Its price row (drizzle/0094) goes into the live database before this list is released with it.
export const FLAT_OPEN: readonly string[] = ["AI_ADS", "COMPANY_PROFILES", "PRODUCT_PICTURES", "AI_SUPPORT", "AI_APPS"];
