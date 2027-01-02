/** The services sold at one price with the VAT in it (FLAT_PRICES in storeServices.ts) that a buyer can order today, by their AI service's id: AI_ADS (a video ad),
 *  COMPANY_PROFILES (a company profile), PRODUCT_PICTURES (pictures of a product), CV_WRITING (a CV). Empty is closed: such a service shows as «in development» with no price, its page is not
 *  drawn, not in the site map and sends a visitor to the list, and its order is not offered. Writing an id here opens that service alone; nothing
 *  else changes. The owner's order of 2026-12-26: each opens only after its cost sheet, its comparison on equal terms and his final yes. */
// 2026-12-27: the video ad, after three independent assessments and the owner's yes («نعم، افتح البيع»: 99 for one, 249 for three, VAT included).
// 2026-12-27, the evening: product pictures, after three blind assessments out of three and the owner's yes to 79 for one product and 249 for four, VAT included.
// The same evening: the assistant for a customer's shop (AI_SUPPORT) and the booking app or small website (AI_APPS; closed it goes back to a written quote), each after an independent
// check passed and the owner's yes to its price.
// 2026-12-28 («أوافق على اعتماد الأسعار التسعة»): the small services of the launch (OFFER_SERVICES): the 30-row table, the sales analysis and the 30-item claim check. The two
// ready files (SALES_FILE, REPORT_FILE) open here once they have opened in real Excel.
// 2026-12-31: SHOP_SITE, a one-page website at 399 then 599, after both samples passed quality (coordinator). The page takes requests before its price row is live.
// 2026-12-31: INVITATIONS, an invitation, a one-page digital brochure or a short ad as a moving design with its picture, at 39 (owner), after both samples passed and the owner liked the graduation one («أعجبتني، جهّزها للبيع»). Requests come in before its price row is live.
// 2026-12-31: MOTION_VIDEO takes the video of up to a minute from MADE_FOR_YOU, which keeps the small deck: same price rows, one page each (coordinator).
// 2026-12-30: MADE_FOR_YOU, a video of up to a minute and a presentation of 5 to 7 slides to the buyer's own request (owner: «نزل وانشر اعلان ليصلنا عمل»).
// The same day: the CV in one language at 49 for everyone, after its last hidden check passed (owner: «خليها ٤٩ ... اجعلها بهذا سعر فقط»). Its price row goes live with this list.
// The same day: a month of content for one shop at 319, 799 and 1,179 (owner: «نعم، أضف الباقات»), after its still designs passed quality. Its three rows go live with this list.
// The same evening, each after quality's hidden checks: the agent that writes a shop's replies with its own prices (AI_REPLIES, 199), the deck from the buyer's own files
// (PRESENTATIONS, 344) and the website put right for AI and customers (AI_VISIBILITY, 199). Their price rows go live with this list.
// 2027-01-01: MARKETING_STAFF, three monthly packages at the prices the owner approved on 2026-12-31 and already in our posts; this opens its page. His orders of 2027-01-01 evening: close every note of the critic (64 is this page), and yes to its three price rows.
// 2027-01-02: SINNARA, one month at 99 with an extra week (owner: «افتح البيع … يمكننا بيعها عن طريق متجرنا»). He said yes to 99 and its row on 2027-01-02, 02:19 Riyadh. Since that morning it takes registrations only (FLAT_WAITING).
export const FLAT_OPEN: readonly string[] = ["AI_ADS", "COMPANY_PROFILES", "PRODUCT_PICTURES", "AI_SUPPORT", "AI_APPS", "SMALL_TABLE", "SALES_ANSWER", "SMALL_CLAIM", "SHOP_SITE", "MONTH_PLAN", "MARKETING_STAFF", "SINNARA", "MOTION_VIDEO", "MADE_FOR_YOU", "INVITATIONS", "MENU_DESIGN", "CV_WRITING", "MONTHLY_CONTENT", "AI_REPLIES", "PRESENTATIONS", "AI_VISIBILITY"];
/** Priced but held back inside an open service: the ad on a ready design, until one design can be refilled from a single photo and has been timed; the CV in two languages, until its price is written again (2026-12-30). */
/** Since 2026-12-30 also the brochure and the three posts, until their samples pass quality (the menu passed that evening and has a page of its own, MENU_DESIGN), and the 9 SAR video, until its row and its limit of 20 paid orders are live. */
export const FLAT_HELD: readonly string[] = ["AD_TEMPLATE", "CV_TWO_LANGUAGES", "BROCHURE_THREE_FOLD", "POSTS_THREE", "VIDEO_LUXURY"];
/** Open to registration only: the page stands, and its form takes an address to write to when it opens. No price box, no order and no payment. 2027-01-02: SINNARA, since the source it was
 *  to read does not allow an automated tool, and no other source of requests is confirmed. Out of this list, it is sold again at its approved price. */
export const FLAT_WAITING: readonly string[] = ["SINNARA"];
