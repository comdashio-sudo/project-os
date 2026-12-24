import { describe, expect, it } from "vitest";
import { DRAWN_PAGES } from "../scripts/lib/storePages.mjs";
import { SEO_LANGUAGES } from "./storeSeo";
import { SERVICE_PAGE_SEO } from "./storeServiceSeo";
import { GROUP_PAGES, SERVICE_PAGES } from "./storeServicePages";
import { SERVICE_GROUPS, SERVICES_PATH, STORE_SERVICES, serviceAnchor, serviceGroupPath, serviceHalalas, servicePath, servicesOf, workingDays } from "./storeServices";

// the owner's approved table (2026-12-21 «اعتمد الأسعار» and «559 موافق», 2026-12-22 «اعتمدها كلها»): riyals before VAT and working days. A change here is his word.
const APPROVED: Record<string, [number, number]> = {
  SCHEDULE_CHECK: [419, 2], P6_MONTHLY_UPDATE: [419, 3], P6_SMALL: [1119, 5], P6_MEDIUM: [2779, 10], TENDER_PROGRAMME: [1669, 5], EARNED_VALUE: [839, 3],
  POWER_BI: [1669, 5], POWER_BI_ONE_PAGE: [559, 2], EXCEL_DASHBOARD: [839, 3], REPORT_TEMPLATE: [839, 3],
  SMALL_AUTOMATION: [1119, 5], APPS_SCRIPT_TASK: [419, 2], APPSHEET_APP: [2229, 10], DIGITAL_FORMS: [559, 3],
  DOCS_TO_EXCEL: [559, 3], DATA_CLEANUP: [559, 2], TECHNICAL_TRANSLATION: [559, 3],
  CLAIM_REVIEW: [839, 3], PROJECT_CASHFLOW: [839, 3], RISK_REGISTER: [699, 3], FEASIBILITY_STUDY: [1389, 5],
};
const words = (value: unknown): string[] => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(words) : []);

describe("the done-for-you services (owner, 2026-12-24)", () => {
  it("holds the approved price and days of every service, and no other service", () => {
    expect(Object.fromEntries(STORE_SERVICES.map(item => [item.id, [item.halalas / 100, item.days]]))).toEqual(APPROVED);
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
    for (const group of SERVICE_GROUPS) expect(servicesOf(group.id).length).toBeGreaterThan(0);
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

  it("NEGATIVE: no person, account, bank detail, rating or client count in any word, and no digits other than 0-9", () => {
    const all = words([SERVICE_GROUPS, STORE_SERVICES.map(item => item.name), GROUP_PAGES, SERVICE_PAGES]).join("\n");
    expect(all).not.toMatch(/linkedin|@|https?:|\bSA\d{2}|IBAN|آيبان|\+?966|05\d{8}/i);
    expect(all).not.toMatch(/عميل راضٍ|تقييم \d|happy clients|\d+ clients|we guarantee|نضمن/i);
    expect(all).not.toMatch(/[٠-٩۰-۹]/);
  });

  it("gives each service one address: its place on its group's page, all of them drawn at build time", () => {
    const anchors = STORE_SERVICES.map(item => serviceAnchor(item.id));
    expect(new Set(anchors).size).toBe(STORE_SERVICES.length);
    for (const anchor of [...anchors, ...SERVICE_GROUPS.map(item => item.id)]) expect(anchor).toMatch(/^[a-z0-9-]+$/);
    for (const taken of ["order", "prices", "services"]) expect(anchors).not.toContain(taken);
    expect(servicePath({ id: "P6_SMALL", group: "planning" })).toBe("/services/planning#p6-small");
    expect(DRAWN_PAGES.map((page: { path: string }) => page.path).filter((path: string) => path.startsWith(SERVICES_PATH))).toEqual([SERVICES_PATH, ...SERVICE_GROUPS.map(item => serviceGroupPath(item.id))]);
  });

  it("each of the seven pages has search words of a length a result shows, with no price in them (prices may change)", () => {
    expect(Object.keys(SERVICE_PAGE_SEO)).toEqual([SERVICES_PATH, ...SERVICE_GROUPS.map(item => serviceGroupPath(item.id))]);
    for (const entry of Object.values(SERVICE_PAGE_SEO)) for (const language of SEO_LANGUAGES) {
      expect(entry.title[language].length, entry.title[language]).toBeLessThanOrEqual(70);
      expect(entry.description[language].length, entry.description[language]).toBeGreaterThan(50);
      expect(entry.description[language].length, entry.description[language]).toBeLessThanOrEqual(170);
    }
    expect(words(SERVICE_PAGE_SEO).join(" ")).not.toMatch(/ريال|SAR|ضمان|guarantee|best|الأفضل/i);
  });

  it("writes the days as each language does", () => {
    expect([2, 3, 10].map(days => workingDays(days, "ar"))).toEqual(["يوما عمل", "3 أيام عمل", "10 أيام عمل"]);
    expect([1, 5].map(days => workingDays(days, "en"))).toEqual(["1 working day", "5 working days"]);
    expect(workingDays(5, "ur")).toBe("5 کاروباری دن");
  });
});
