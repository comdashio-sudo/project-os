import { describe, expect, it } from "vitest";
import { DRAWN_PAGES } from "../scripts/lib/storePages.mjs";
import { SEO_LANGUAGES } from "./storeSeo";
import { SERVICE_PAGE_SEO } from "./storeServiceSeo";
import { AI_PAGES, GROUP_PAGES, SERVICE_PAGES } from "./storeServicePages";
import { AI_SERVICES, aiServicePath, FLAT_PAGES, FLAT_PRICES, FLAT_SERVICES, flatBefore, flatById, flatsNow, flatsOf, LEAD_SERVICES, LEAD_SOON, OFFER_SERVICES, SAMPLE_PAGE_PATHS, SAMPLE_PATHS, SERVICE_GROUPS, serviceAnchor, serviceById, serviceGroupPath, serviceHalalas, servicePath, SERVICES_PATH, servicesOf, speedDays, speedHalalas, STORE_SERVICES, UNDER_CHECK, urgentHalalas, flatDays, workingDays } from "./storeServices";
import { FLAT_HELD, FLAT_OPEN, FLAT_WAITING } from "./flatOpen";
import { LAUNCH_OFFERS, LAUNCH_OPEN, launchOf, totalNow } from "./launchOffers";
import { OFFER_PAGES } from "./storeServicePages";

// the owner's approved table (2026-12-21 «اعتمد الأسعار» and «559 موافق», 2026-12-22 «اعتمدها كلها»): riyals before VAT and working days. A change here is his word.
const APPROVED: Record<string, [number, number]> = {
  SCHEDULE_CHECK: [419, 2], P6_MONTHLY_UPDATE: [419, 3], P6_SMALL: [1119, 5], P6_MEDIUM: [2779, 10], TENDER_PROGRAMME: [1669, 5], EARNED_VALUE: [839, 3],
  POWER_BI: [1669, 5], POWER_BI_ONE_PAGE: [559, 2], EXCEL_DASHBOARD: [839, 3], REPORT_TEMPLATE: [839, 3],
  SMALL_AUTOMATION: [1119, 5], APPS_SCRIPT_TASK: [419, 2], APPSHEET_APP: [2229, 10], DIGITAL_FORMS: [559, 3],
  DOCS_TO_EXCEL_100: [199, 2], DOCS_TO_EXCEL: [559, 3], DATA_CLEANUP: [559, 2], TECHNICAL_TRANSLATION: [559, 3],
  CLAIM_REVIEW: [599, 3], PROJECT_CASHFLOW: [839, 3], RISK_REGISTER: [699, 3], FEASIBILITY_STUDY: [1389, 5],
};
const words = (value: unknown): string[] => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(words) : []);

describe("the done-for-you services (owner, 2026-12-24)", () => {
  it("holds the approved price and days of every service, and no other service", () => {
    expect(Object.fromEntries(STORE_SERVICES.map(item => [item.id, [item.halalas / 100, item.days]]))).toEqual(APPROVED);
  });

  it("urgent: the owner's five approved prices exactly, the four others as listed to him, each ending in 9 and never less than 80 SAR more (2026-12-24 «اعتمدها»)", () => {
    expect([419, 559, 839, 1119, 2779].map(price => urgentHalalas(price * 100) / 100)).toEqual([499, 669, 999, 1339, 3329]);
    expect(urgentHalalas(19900)).toBe(27900); // owner, 2026-12-25 «نعم، بالسعرين»
    expect(urgentHalalas(59900)).toBe(70900); // the claim review's, by the rule (2026-12-27)
    expect([699, 1389, 1669, 2229].map(price => urgentHalalas(price * 100) / 100)).toEqual([839, 1669, 1999, 2669]);
    for (const service of STORE_SERVICES) {
      const more = speedHalalas(service, "urgent") - speedHalalas(service, "normal");
      expect(more, service.id).toBeGreaterThanOrEqual(8000); expect(more === 8000 || more / service.halalas < 0.205, service.id).toBe(true);
      expect((speedHalalas(service, "urgent") / 100) % 10).toBe(9);
      // two or three days become one, five become three, ten become five; the usual time never changes
      expect(speedDays(service, "urgent")).toBe({ 2: 1, 3: 1, 5: 3, 10: 5 }[service.days]); expect(speedDays(service, "normal")).toBe(service.days);
    }
    // a price the owner changes in the store's admin carries its urgent price with it
    const small = serviceById("P6_SMALL")!;
    expect(speedHalalas(small, "urgent", [{ sku: "P6_SMALL", amountHalalas: 120000 }])).toBe(143900);
    expect(speedHalalas(small, "urgent", [{ sku: "P6_SMALL", amountHalalas: 20000 }])).toBe(28000);
  });

  it("the planning services, earned value among them, and Power BI stay under their final check, and nothing else, until the quality verdict (owner, 2026-12-26)", () => {
    expect([...UNDER_CHECK].sort()).toEqual(STORE_SERVICES.filter(item => item.id.startsWith("POWER_BI") || item.group === "planning").map(item => item.id).sort());
  });

  it("the AI services: all eight the owner asked for, the branch closing and the three he added on 2026-12-26, each in its true state, with a price only through a service that has an approved one", () => {
    // the three at one price open by shared/flatOpen.ts alone, each by itself, after the owner's final yes
    const flat = (id: string) => (FLAT_OPEN.includes(id) && !FLAT_WAITING.includes(id) ? "open" : "soon"), flats = FLAT_PAGES.map(page => page.of as string);
    expect(FLAT_OPEN.filter(id => !flats.includes(id))).toEqual([]);
    expect(Object.fromEntries(AI_SERVICES.map(item => [item.id, item.state]))).toEqual({ AI_EMPLOYEE: "open", AI_DOCUMENTS: "open", AI_APPS: FLAT_OPEN.includes("AI_APPS") ? "open" : "quote", AI_APP_REPAIR: "quote", AI_SITE_TEST: "quote", BRANCH_CLOSING: "open", AI_ADS: flat("AI_ADS"), COMPANY_PROFILES: flat("COMPANY_PROFILES"), PRESENTATIONS: flat("PRESENTATIONS"), PRODUCT_PICTURES: flat("PRODUCT_PICTURES"), SHOP_SITE: flat("SHOP_SITE"), MONTH_PLAN: flat("MONTH_PLAN"), MARKETING_STAFF: flat("MARKETING_STAFF"), SINNARA: flat("SINNARA"), MOTION_VIDEO: flat("MOTION_VIDEO"), MADE_FOR_YOU: flat("MADE_FOR_YOU"), INVITATIONS: flat("INVITATIONS"), MENU_DESIGN: flat("MENU_DESIGN"), MONTHLY_CONTENT: flat("MONTHLY_CONTENT"), CV_WRITING: flat("CV_WRITING"), AI_SUPPORT: flat("AI_SUPPORT"), AI_REPLIES: flat("AI_REPLIES"), AI_VISIBILITY: flat("AI_VISIBILITY") });
    expect(Object.keys(AI_PAGES).sort()).toEqual(AI_SERVICES.map(item => item.id).sort());
    for (const item of AI_SERVICES) {
      const page = AI_PAGES[item.id];
      expect(item.by?.length ?? 0, item.id).toBe(item.state === "open" && !flatsOf(item.id).length ? item.by!.length : 0);
      // an open service is ordered through priced ones or at a price of its own, never neither
      expect(Boolean(item.by?.length || flatsOf(item.id).length), item.id).toBe(item.state === "open");
      for (const id of item.by ?? []) expect(APPROVED[id], id).toBeTruthy();
      expect(Boolean(page.gets && page.needs && page.outside), item.id).toBe(item.state === "quote" || flats.includes(item.id)); expect(Boolean(page.waits), item.id).toBe(item.state === "soon" || (flats.includes(item.id) && item.id !== "AI_APPS")); // closed, the booking app goes back to a written quote
      expect(serviceById(item.id)).toBeNull();
      for (const text of [item.name, page.purpose, page.outside, page.waits, ...(page.gets ?? []), ...(page.needs ?? [])]) if (text) { for (const lang of ["ar", "en", "ur"] as const) expect(text[lang].trim().length).toBeGreaterThan(3); expect(text.en).not.toMatch(/[\u0600-\u06FF]/); }
    }
    // no amount anywhere: the pasted order's prices were never approved
    expect(words(AI_PAGES).join(" ")).not.toMatch(/ريال|SAR|\d{3,}/);
  });

  it("the video ad, the company profile and the CV cost what the owner approved with the VAT in it, and nothing adds to it (2026-12-26: 99, 249, 344, 79 and 129)", () => {
    expect(FLAT_PRICES.map(item => [item.id, item.of, item.totalHalalas, item.days])).toEqual([["AD_TEMPLATE", "AI_ADS", 4900, 1], ["VIDEO_AD_ONE", "AI_ADS", 9900, 2], ["VIDEO_AD_THREE", "AI_ADS", 24900, 3], ["COMPANY_PROFILE", "COMPANY_PROFILES", 34400, 4], ["DECK_FROM_FILES", "PRESENTATIONS", 34400, 3], ["CV_ONE_LANGUAGE", "CV_WRITING", 4900, 1], ["CV_TWO_LANGUAGES", "CV_WRITING", 12900, 2], ["PRODUCT_PICTURE_ONE", "PRODUCT_PICTURES", 7900, 2], ["PRODUCT_PICTURES_FOUR", "PRODUCT_PICTURES", 24900, 3], ["SHOP_ASSISTANT", "AI_SUPPORT", 128685, 5], ["SHOP_ASSISTANT_URGENT", "AI_SUPPORT", 153985, 3], ["SHOP_REPLY_AGENT", "AI_REPLIES", 34900, 3], ["AI_READABLE_SITE", "AI_VISIBILITY", 34900, 3], ["BOOKING_APP", "AI_APPS", 256335, 10], ["SHOP_SITE_ONE", "SHOP_SITE", 59900, 3], ["MONTH_PLAN_ONE", "MONTH_PLAN", 4900, 2], ["INVITATION_ONE", "INVITATIONS", 3900, 2], ["SINNARA_MONTH", "SINNARA", 9900, 1], ["VIDEO_MINUTE", "MOTION_VIDEO", 19900, 2], ["DECK_SMALL", "MADE_FOR_YOU", 7900, 2], ["MENU_TWO_SIDES", "MENU_DESIGN", 9900, 2], ["BROCHURE_THREE_FOLD", "MADE_FOR_YOU", 14900, 2], ["POSTS_THREE", "MADE_FOR_YOU", 7900, 2], ["VIDEO_LUXURY", "MADE_FOR_YOU", 900, 2], ["MONTHLY_VIDEOS_GROWTH", "MONTHLY_CONTENT", 79900, 3], ["MONTHLY_VIDEOS_START", "MONTHLY_CONTENT", 31900, 3], ["MONTHLY_VIDEOS_PRO", "MONTHLY_CONTENT", 117900, 3], ["MARKETING_BASIC", "MARKETING_STAFF", 29900, 3], ["MARKETING_GROWTH", "MARKETING_STAFF", 44900, 3], ["MARKETING_FULL", "MARKETING_STAFF", 89900, 3], ["MARKETING_BOTH_W3", "MARKETING_STAFF", 49900, 3], ["MARKETING_BOTH_D1", "MARKETING_STAFF", 99900, 3], ["INVOICES_TO_EXCEL_30", "SMALL_TABLE", 9900, 2], ["SALES_FILE_ANALYSIS", "SALES_ANSWER", 48185, 3], ["CLAIM_REVIEW_SMALL", "SMALL_CLAIM", 29900, 3], ["READY_SALES_DASHBOARD", "SALES_FILE", 9900, 1], ["READY_REPORT_TEMPLATE", "REPORT_FILE", 7900, 1]]);
    // the part before the VAT and the VAT on it make the total to the halala
    expect(FLAT_PRICES.map(flatBefore)).toEqual([4261, 8609, 21652, 29913, 29913, 4261, 11217, 6870, 21652, 111900, 133900, 30348, 30348, 222900, 52087, 4261, 3391, 8609, 17304, 6870, 8609, 12957, 6870, 783, 69478, 27739, 102522, 26000, 39043, 78174, 43391, 86870, 8609, 41900, 26000, 8609, 6870]);
    for (const item of FLAT_PRICES) {
      expect(Math.abs(item.totalHalalas - flatBefore(item) * 1.15)).toBeLessThan(1);
      expect(serviceById(item.id)).toBeNull();
      for (const lang of ["ar", "en", "ur"] as const) { expect(item.name[lang].length).toBeGreaterThan(3); expect(item.kind[lang].length).toBeGreaterThan(3); }
    }
  });

  // owner, 2026-12-28 20:54 «أوافق على اعتماد الأسعار التسعة»: a change here is his word
  it("the launch offers: each at its approved launch total for its first paid orders, then its own price", () => {
    expect(LAUNCH_OFFERS.map(offer => [offer.id, offer.launchHalalas / 100, offer.first])).toEqual([["AD_TEMPLATE", 29, 50], ["VIDEO_AD_ONE", 79, 10], ["PRODUCT_PICTURE_ONE", 39, 50], ["INVOICES_TO_EXCEL_30", 49, 50], ["READY_SALES_DASHBOARD", 49, 200], ["READY_REPORT_TEMPLATE", 39, 200], ["SALES_FILE_ANALYSIS", 199, 10], ["APPS_SCRIPT_TASK", 199, 10], ["CLAIM_REVIEW_SMALL", 149, 10],
      ["VIDEO_MINUTE", 99, 10], ["DECK_SMALL", 49, 10], ["SHOP_REPLY_AGENT", 199, 10], ["AI_READABLE_SITE", 199, 10], ["SHOP_SITE_ONE", 399, 10]]); // the last five: 2026-12-30 and 31
    // the one-task automation is a service of the table above, not one at one price: 419 before VAT after its launch
    for (const offer of LAUNCH_OFFERS) expect(offer.launchHalalas, offer.id).toBeLessThan(FLAT_PRICES.find(item => item.id === offer.id)?.totalHalalas ?? 48185);
    // open is only what a buyer can order today: the ready ad, the two ready files and the one-task automation wait
    expect(LAUNCH_OPEN.filter(id => flatById(id)).sort()).toEqual([...(FLAT_OPEN.includes("AI_VISIBILITY") ? ["AI_READABLE_SITE"] : []), "CLAIM_REVIEW_SMALL", "DECK_SMALL", "INVOICES_TO_EXCEL_30", "PRODUCT_PICTURE_ONE", "SALES_FILE_ANALYSIS", ...(FLAT_OPEN.includes("AI_REPLIES") ? ["SHOP_REPLY_AGENT"] : []), "SHOP_SITE_ONE", "VIDEO_AD_ONE", "VIDEO_MINUTE"]);
    for (const id of ["AD_TEMPLATE", "READY_SALES_DASHBOARD", "READY_REPORT_TEMPLATE", "APPS_SCRIPT_TASK"]) expect(LAUNCH_OPEN, id).not.toContain(id);
    // the CV in two languages has no price now (flatOpen.ts)
    for (const id of ["CV_TWO_LANGUAGES"]) expect(flatById(id), id).toBeNull();
  });

  it("the launch price stands while the page still loads and while a place is left, and the service's own price comes back when the places are gone", () => {
    const one = flatById("VIDEO_AD_ONE")!, row = (launch: unknown) => [{ sku: "VIDEO_AD_ONE", launch }] as never;
    expect(totalNow(one)).toBe(7900); expect(totalNow(one, row({ totalHalalas: 7900, seats: 10, seatsLeft: 1 }))).toBe(7900);
    expect(totalNow(one, row({ totalHalalas: 7900, seats: 10, seatsLeft: 0 }))).toBe(9900); expect(totalNow(one, row(null))).toBe(9900);
    expect(launchOf("AD_TEMPLATE")).toBeNull(); expect(launchOf("APPS_SCRIPT_TASK")).toBeNull();
    // the ad's 79 is for a shop's first video, so three at 249 cost less than 79 + 99 + 99 and stand beside it; four products at 249 cost more than four at 39, so that set waits
    expect(flatsNow("AI_ADS").map(item => item.id)).toEqual(["VIDEO_AD_ONE", "VIDEO_AD_THREE"]); expect(flatsNow("PRODUCT_PICTURES").map(item => item.id)).toEqual(["PRODUCT_PICTURE_ONE"]); expect(flatsNow("AI_ADS", row(null)).map(item => item.id)).toEqual(["VIDEO_AD_ONE", "VIDEO_AD_THREE"]);
  });

  it("the small services say what the buyer receives, what we need and what is outside, in the three languages, and only the ready files are closed", () => {
    expect(OFFER_SERVICES.map(item => [item.id, item.state])).toEqual([["SMALL_TABLE", "open"], ["SALES_ANSWER", "open"], ["SMALL_CLAIM", "open"], ["SALES_FILE", "soon"], ["REPORT_FILE", "soon"]]);
    for (const item of OFFER_SERVICES.filter(service => service.state === "open")) {
      const page = OFFER_PAGES[item.id]; expect(Boolean(page?.gets && page.needs && page.outside), item.id).toBe(true);
      for (const text of [item.name, page.purpose, page.outside!, ...page.gets!, ...page.needs!]) for (const lang of ["ar", "en", "ur"] as const) expect(text[lang].trim().length, item.id).toBeGreaterThan(3);
    }
  });

  it("a closed one, and one that takes registrations only, shows no price, cannot be chosen by its code; a closed one has no drawn page, no worked-sample link and no line in the site map", () => {
    expect(FLAT_SERVICES).toEqual(FLAT_PRICES.filter(item => FLAT_OPEN.includes(item.of) && !FLAT_WAITING.includes(item.of) && !FLAT_HELD.includes(item.id) && !item.calculator));
    for (const { of, path } of FLAT_PAGES) {
      const open = FLAT_OPEN.includes(of), sold = open && !FLAT_WAITING.includes(of); // one that takes registrations has its page and no price
      expect(SAMPLE_PAGE_PATHS.includes(path), of).toBe(open); expect(SAMPLE_PATHS[of], of).toBe(open ? path : undefined);
      expect(flatsOf(of).length > 0, of).toBe(sold);
      for (const item of FLAT_PRICES.filter(price => price.of === of)) expect(flatById(item.id), item.id).toBe(sold && !FLAT_HELD.includes(item.id) && !item.calculator ? item : null);
    }
  });

  it("takes the store's own price row only where the service has one, an open offer included", () => {
    const small = STORE_SERVICES.find(item => item.id === "P6_SMALL")!, check = STORE_SERVICES.find(item => item.id === "SCHEDULE_CHECK")!;
    expect(serviceHalalas(small, [])).toBe(111900);
    expect(serviceHalalas(small, [{ sku: "P6_SMALL", amountHalalas: 120000 }])).toBe(120000);
    expect(serviceHalalas(small, [{ sku: "P6_SMALL", amountHalalas: 120000, offer: { netHalalas: 99900 } }])).toBe(99900);
    expect(serviceHalalas(small, [{ sku: "P6_SMALL", amountHalalas: null }])).toBe(111900);
    expect(serviceHalalas(check, [{ sku: "SCHEDULE_CHECK", amountHalalas: 1 }])).toBe(41900);
  });

  it("gives every group and every service its words in the three languages, with nothing left empty and no page without a service", () => {
    expect(Object.keys(SERVICE_PAGES).sort()).toEqual(STORE_SERVICES.map(item => item.id).sort());
    expect(Object.keys(GROUP_PAGES).sort()).toEqual(SERVICE_GROUPS.map(item => item.id).sort());
    for (const group of SERVICE_GROUPS) expect(servicesOf(group.id).length > 0, group.id).toBe(group.id !== "ai");
    for (const page of Object.values(SERVICE_PAGES)) {
      expect(page.gets.length).toBeGreaterThan(0); expect(page.needs.length).toBeGreaterThan(0);
      for (const item of [page.purpose, page.outside, ...page.gets, ...page.needs, ...(page.condition ? [page.condition] : [])]) {
        for (const lang of ["ar", "en", "ur"] as const) expect(item[lang].trim().length, JSON.stringify(item)).toBeGreaterThan(3);
        expect(item.en).not.toMatch(/[\u0600-\u06FF]/);
      }
    }
  });

  it("says plainly that P6 building work runs on the client's own licence, and that AppSheet needs their subscription", () => {
    for (const id of ["P6_SMALL", "P6_MEDIUM"]) expect(SERVICE_PAGES[id].condition?.ar).toContain("ترخيص Primavera P6 لديكم");
    expect(SERVICE_PAGES.APPSHEET_APP.condition?.en).toMatch(/AppSheet/);
  });

  it("the services it leads with point to real places, their prices to priced services, and general groups come before the engineering ones (owner, 2026-12-25)", () => {
    const places = [...SAMPLE_PAGE_PATHS, ...SERVICE_GROUPS.map(item => serviceGroupPath(item.id)), ...STORE_SERVICES.map(servicePath), ...AI_SERVICES.map(aiServicePath)];
    for (const lead of [...LEAD_SERVICES, ...LEAD_SOON]) {
      expect(places, lead.id).toContain(lead.path);
      expect(lead.path.startsWith(serviceGroupPath(lead.group)) || SAMPLE_PAGE_PATHS.includes(lead.path), lead.id).toBe(true);
      for (const id of lead.from ?? []) expect(serviceById(id)?.group, id).toBe(lead.group);
      if (!lead.from) expect([...AI_SERVICES, ...OFFER_SERVICES].find(item => item.id === lead.ai)?.state, lead.id).toBeTruthy();
    }
    // the first group holds only what can be ordered now, none of it under its final check; the other holds only what is in development
    for (const lead of LEAD_SERVICES) { expect(lead.from?.length || flatsOf(lead.ai).length, lead.id).toBeTruthy(); for (const id of lead.from ?? []) expect(UNDER_CHECK, id).not.toContain(id); }
    expect(LEAD_SERVICES.map(lead => lead.id)).toEqual(["shop-website", "month-content", "month-plan", "marketing-employee", "ad-videos", "motion-video", "made-for-you", "invitations", "menu", "cv", ...(FLAT_OPEN.includes("PRESENTATIONS") ? ["deck-from-files"] : []), ...(FLAT_OPEN.includes("AI_REPLIES") ? ["ai-agent"] : []), ...(FLAT_OPEN.includes("AI_VISIBILITY") ? ["ai-reading"] : []), "product-pictures", "small-table", "documents", "sales-answer", "branch-closing", "automation", "small-claim", "dashboards", "presentations", "shop-assistant", "booking-app"]); // what can be ordered now (owner, 2026-12-27), the 99 SAR video ad first as the lead offer until Jan 4 (Cash-In First, 2026-12-26; critic, 2026-12-28)
    for (const lead of LEAD_SOON) { expect(lead.from, lead.id).toBeUndefined(); expect(AI_SERVICES.find(item => item.id === lead.ai)?.state, lead.id).toBe("soon"); }
    expect(SERVICE_GROUPS.map(item => item.id)).toEqual(["automation", "data", "dashboards", "ai", "planning", "cost", "real-estate"]);
  });

  it("NEGATIVE: no person, account, bank detail, rating or client count in any word, and no digits other than 0-9", () => {
    const all = words([SERVICE_GROUPS, [...LEAD_SERVICES, ...LEAD_SOON].map(item => [item.name, item.line]), STORE_SERVICES.map(item => item.name), AI_SERVICES.map(item => item.name), GROUP_PAGES, SERVICE_PAGES, AI_PAGES]).join("\n");
    expect(all).not.toMatch(/linkedin|@|https?:|\bSA\d{2}|IBAN|آيبان|\+?966|05\d{8}/i);
    expect(all).not.toMatch(/عميل راضٍ|تقييم \d|happy clients|\d+ clients|we guarantee|نضمن/i);
    expect(all).not.toMatch(/[٠-٩۰-۹]/);
    // we check the work; the pages never promise that a person does it
    expect(all).not.toMatch(/شخص يراجع|راجعه شخص|a person checks|by a person|مراجعة بشرية|person's review|ایک شخص/);
  });

  it("gives each service one address: its place on its group's page, all of them drawn at build time", () => {
    const anchors = [...STORE_SERVICES, ...AI_SERVICES].map(item => serviceAnchor(item.id));
    expect(new Set(anchors).size).toBe(STORE_SERVICES.length + AI_SERVICES.length);
    for (const anchor of [...anchors, ...SERVICE_GROUPS.map(item => item.id)]) expect(anchor).toMatch(/^[a-z0-9-]+$/);
    for (const taken of ["order", "prices", "services"]) expect(anchors).not.toContain(taken);
    expect(servicePath({ id: "P6_SMALL", group: "planning" })).toBe("/services/planning#p6-small");
    expect(DRAWN_PAGES.map((page: { path: string }) => page.path).filter((path: string) => path.startsWith(SERVICES_PATH))).toEqual([SERVICES_PATH, ...SERVICE_GROUPS.map(item => serviceGroupPath(item.id)), ...SAMPLE_PAGE_PATHS]);
  });

  it("each of the eight pages has search words of a length a result shows, and a price only where the list has it", () => {
    expect(Object.keys(SERVICE_PAGE_SEO).sort()).toEqual([SERVICES_PATH, ...SERVICE_GROUPS.map(item => serviceGroupPath(item.id)), ...new Set([...SAMPLE_PAGE_PATHS, ...FLAT_PAGES.map(page => page.path)])].sort());
    for (const entry of Object.values(SERVICE_PAGE_SEO)) for (const language of SEO_LANGUAGES) {
      expect(entry.title[language].length, entry.title[language]).toBeLessThanOrEqual(70);
      expect(entry.description[language].length, entry.description[language]).toBeGreaterThan(50);
      expect(entry.description[language].length, entry.description[language]).toBeLessThanOrEqual(170);
    }
    expect(words(SERVICE_PAGE_SEO).join(" ")).not.toMatch(/ضمان|guarantee|best|الأفضل/i);
    // a service at one price says it (sales thread's search texts, 2026-12-30): every figure over 20 is a total of the list, or a launch price with its limit (0091 and 0094)
    const listed: Record<string, readonly string[]> = { "/services": ["CV_ONE_LANGUAGE", "MONTHLY_VIDEOS_START", "COMPANY_PROFILE"], "/services/cv": ["CV_ONE_LANGUAGE"], "/services/shop-website": ["SHOP_SITE_ONE"], "/services/month-plan": ["MONTH_PLAN_ONE"], "/services/marketing-employee": ["MARKETING_BASIC", "MARKETING_GROWTH", "MARKETING_FULL"], "/services/invitations": ["INVITATION_ONE"], "/services/motion-video": ["VIDEO_MINUTE"], "/services/made-for-you": ["VIDEO_MINUTE", "DECK_SMALL"], "/services/menu": ["MENU_TWO_SIDES"], "/services/ai-agent": ["SHOP_REPLY_AGENT"], "/services/ai-reading": ["AI_READABLE_SITE"], "/services/presentations": ["DECK_FROM_FILES"], "/services/month-content": ["MONTHLY_VIDEOS_START", "MONTHLY_VIDEOS_GROWTH"], "/services/video-ad": ["VIDEO_AD_ONE"], "/services/product-pictures": ["PRODUCT_PICTURE_ONE"], "/services/company-profile": ["COMPANY_PROFILE"] };
    const launch: Record<string, readonly string[]> = { "/services/cv": ["24"], "/services/shop-website": ["399", "10"], "/services/month-plan": ["12"], "/services/marketing-employee": ["12"], "/services/invitations": ["18"], "/services/motion-video": ["99", "10"], "/services/made-for-you": ["99", "49", "10"], "/services/menu": ["30"], "/services/presentations": ["15"], "/services/ai-agent": ["199", "10"], "/services/ai-reading": ["199", "10"], "/services/video-ad": ["79", "10", "13", "15"], "/services/product-pictures": ["39", "50"] };
    for (const [path, entry] of Object.entries(SERVICE_PAGE_SEO)) for (const language of SEO_LANGUAGES) {
      const text = `${entry.title[language]} ${entry.description[language]}`, totals = (listed[path] ?? []).map(id => String(FLAT_PRICES.find(price => price.id === id)!.totalHalalas / 100));
      if (!listed[path]) { expect(text, path).not.toMatch(/\d ?(ريال|ریال|SAR)/); continue; }
      for (const total of totals) expect(text.split(/\D+/), `${path} ${language}`).toContain(total);
      for (const figure of text.match(/\d{2,}/g) ?? []) expect([...totals, ...(launch[path] ?? [])], `${path} ${language}: ${figure}`).toContain(figure);
      if (launch[path] && !["/services/cv", "/services/menu", "/services/presentations"].includes(path)) expect(entry.title[language], "a launch price does not stand in a title").not.toMatch(/\d/);
    }
  });

  it("the CV is counted in hours, the same in the three languages and in the search text, and no other service is (owner, 2027-01-01)", () => {
    const cv = FLAT_PRICES.find(price => price.id === "CV_ONE_LANGUAGE")!;
    expect(FLAT_PRICES.filter(price => price.hours).map(price => [price.id, price.hours])).toEqual([["CV_ONE_LANGUAGE", 24]]);
    expect(SEO_LANGUAGES.map(language => flatDays(cv, language))).toEqual(["خلال 24 ساعة", "Within 24 hours", "24 گھنٹوں میں"]);
    for (const language of SEO_LANGUAGES) expect(SERVICE_PAGE_SEO["/services/cv"].description[language]).toContain("24");
  });

  it("the month's line and search words say what each price holds: 319 is four videos, designs start with 799 (coordinator, 2026-12-31)", () => {
    const total = (id: string) => String(FLAT_PRICES.find(price => price.id === id)!.totalHalalas / 100), line = LEAD_SERVICES.find(lead => lead.id === "month-content")!.line;
    for (const language of SEO_LANGUAGES) expect(line[language].match(/\d+/g)).toEqual(["4", total("MONTHLY_VIDEOS_START"), total("MONTHLY_VIDEOS_GROWTH")]);
  });

  it("writes the days as each language does", () => {
    expect(flatDays({ days: 3, batches: true }, "ar")).toBe("الدفعة الأولى خلال 3 أيام عمل"); expect(flatDays({ days: 2, batches: true }, "ar")).toBe("الدفعة الأولى خلال يومي عمل"); expect(flatDays({ days: 3 }, "ar")).toBe("3 أيام عمل");
    expect([2, 3, 10].map(days => workingDays(days, "ar"))).toEqual(["يومان من أيام العمل", "3 أيام عمل", "10 أيام عمل"]);
    expect([1, 5].map(days => workingDays(days, "en"))).toEqual(["1 working day", "5 working days"]);
    expect(workingDays(5, "ur")).toBe("5 کاروباری دن");
  });
});
