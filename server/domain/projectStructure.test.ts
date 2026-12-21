import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildTenantNavigation as build } from "./navigation";
import { PAGE_ACCESS, REPORTS_HUB_PAGES, REPORTS_HUB_READERS, SITE_HUB_READERS, pageAllowed } from "../../shared/pageAccess";
import { PAGE_NAMES } from "../../shared/pageNames";
import { ENTRY_CARDS, PROJECT_ROUTE_HOMES, PROJECT_SECTIONS, PROJECT_SUBPAGE_MENU_ITEM, REPORT_CARDS, REPORT_GROUPS, placeHref } from "../../shared/projectStructure";

// Owner's note 2026-12-21 («every thing in its place, no reports lost here and entries there»): every project page has ONE home, every report is a card of
// the ONE reports centre, and no route of client/src/App.tsx is an orphan. Synthetic ids only.

const APP = readFileSync(join(__dirname, "../../client/src/App.tsx"), "utf8");
/** every route path App.tsx declares */
const appRoutes = Array.from(APP.matchAll(/<Route path="([^"]+)"/g)).map(match => match[1]);
const projectRoutes = appRoutes.filter(path => path.startsWith("/projects/:tenantId/:projectId") || path.startsWith("/m/:tenantId/:projectId") || path === "/projects/:tenantId/new");

type Snapshot = Parameters<typeof build>[0]["snapshot"];
const everything = ["project.read", "project.pmc.read", "project.manage", "project.performance.read_own", "pmo.read", "executive.read", "tenant.manage", "project.team.invite", "project.inventory.manage", "project.subcontract.progress.record"];
const snapshot = (codes: string[], scopeId: string | null = "p"): Snapshot => {
  const scopes = [scopeId ? { scopeType: "project" as const, scopeId } : { scopeType: "company" as const, scopeId: null }];
  return { tenantId: "t", membershipStatus: "active", entitledProducts: ["EXECUTIVE", "PMO", "PROJECT"], permissionCodes: codes, scopes, grants: codes.flatMap(code => scopes.map(scope => ({ code, ...scope }))) } as Snapshot;
};
const menu = (codes: string[], scopeId: string | null = "p") => build({ tenantId: "t", projectId: "p", snapshot: snapshot(codes, scopeId) });
const routeOf = (href: string) => href.split("?")[0].split("#")[0];
const asRoute = (href: string) => href.replace(/^\/projects\/t\/p/, "/projects/:tenantId/:projectId").replace(/^\/m\/t\/p/, "/m/:tenantId/:projectId");

describe("guard: no project route of App.tsx is an orphan", () => {
  it("App.tsx has the project routes this table knows (the parse found them)", () => {
    expect(projectRoutes.length).toBeGreaterThan(35);
  });
  it("every project route has exactly one home in PROJECT_ROUTE_HOMES, and the table names no route App.tsx lacks", () => {
    expect(projectRoutes.filter(path => !(path in PROJECT_ROUTE_HOMES))).toEqual([]);
    expect(Object.keys(PROJECT_ROUTE_HOMES).filter(path => !appRoutes.includes(path))).toEqual([]);
  });
  it("a `menu` home is an item of the side menu (for someone holding every code), at that very route", () => {
    const items = menu(everything);
    for (const [path, home] of Object.entries(PROJECT_ROUTE_HOMES)) {
      if (home.kind !== "menu") continue;
      const item = items.find(entry => entry.id === home.id);
      expect(item, `${path} → ${home.id}`).toBeDefined();
      expect(asRoute(routeOf(item!.href))).toBe(path);
    }
  });
  it("a `reports` home is a card of the reports centre at that route; an `entry` home a card of the field-entry page", () => {
    for (const [path, home] of Object.entries(PROJECT_ROUTE_HOMES)) {
      if (home.kind === "reports") expect(REPORT_CARDS.find(card => card.key === home.key)?.path, path).toBe(path);
      if (home.kind === "entry") expect(ENTRY_CARDS.find(card => card.key === home.key)?.path, path).toBe(path);
    }
  });
  it("every report card and entry card opens a route App.tsx has", () => {
    for (const card of [...REPORT_CARDS, ...ENTRY_CARDS]) expect(appRoutes, card.key).toContain(card.path);
  });
  it("every report route (a card of the centre) is reachable: from the centre itself, and its page's home is the centre or the menu — never only inside another page", () => {
    for (const card of REPORT_CARDS) expect(["reports", "menu"], card.key).toContain(PROJECT_ROUTE_HOMES[card.path].kind);
  });
});

describe("one home per page in the side menu", () => {
  it("no two menu items open the same address, and every menu item opens a route with a home", () => {
    const items = menu(everything);
    const hrefs = items.filter(item => item.group === "project").map(item => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const href of hrefs) expect(PROJECT_ROUTE_HOMES[asRoute(routeOf(href))], href).toBeDefined();
  });
  it("a report whose home is the centre is NOT also a menu item (stalled units, comparison, progress log…)", () => {
    const routes = new Set(menu(everything).map(item => asRoute(routeOf(item.href))));
    for (const [path, home] of Object.entries(PROJECT_ROUTE_HOMES)) if (home.kind !== "menu") expect(routes.has(path), path).toBe(false);
  });
  it("sections: the board and my indicators above them, then field entry, reports, quality, planning, cost, setup — in that order, and each section's items together", () => {
    const sections = menu(everything).filter(item => item.group === "project").map(item => item.section);
    expect(sections.slice(0, 2)).toEqual(["overview", "overview"]);
    const order = Array.from(new Set(sections.slice(2)));
    expect(order).toEqual([...PROJECT_SECTIONS]);
    // each section's items are together (a section appears once in the run)
    expect(sections.filter((section, index) => index === 0 || section !== sections[index - 1]).length).toBe(PROJECT_SECTIONS.length + 1);
  });
  it("the reports section holds the reports centre first, and only the weekly, monthly and weights reports besides", () => {
    expect(menu(everything).filter(item => item.section === "reports").map(item => item.id)).toEqual(["project-reports", "project-weekly-report", "project-monthly-report", "project-weights-report"]);
  });
  it("the field-entry section holds only entry screens (its page first), and no report", () => {
    expect(menu(everything).filter(item => item.section === "site").map(item => item.id)).toEqual(["project-site", "project-daily-report", "project-progress", "project-qc", "project-site-update", "project-field-records"]);
  });
  it("PROJECT_SUBPAGE_MENU_ITEM sends a report page to the reports centre, and a menu page to itself", () => {
    expect(PROJECT_SUBPAGE_MENU_ITEM["completion-report"]).toBe("project-reports");
    expect(PROJECT_SUBPAGE_MENU_ITEM.stalled).toBe("project-reports");
    expect(PROJECT_SUBPAGE_MENU_ITEM["site-consultant"]).toBe("project-reports");
    expect(PROJECT_SUBPAGE_MENU_ITEM.quality).toBe("project-quality");
    expect(PROJECT_SUBPAGE_MENU_ITEM.import).toBe("project-import");
  });
});

describe("permissions: an item or a card only for whoever its page lets in", () => {
  it("NEGATIVE: the submittals item needs a code its list accepts, on THIS project", () => {
    expect(menu(["project.read"]).map(item => item.id)).toContain("project-submittals");
    expect(menu(["project.pmc.read"]).map(item => item.id)).not.toContain("project-submittals");
    expect(menu(["project.read"], "other").map(item => item.id)).not.toContain("project-submittals");
  });
  it("the site-status item follows its page's own gate (project.pmc.read)", () => {
    expect(menu(["project.pmc.read"]).map(item => item.id)).toContain("project-site-update");
    expect(menu(["project.read"]).map(item => item.id)).not.toContain("project-site-update");
  });
  it("the reports centre opens for whoever may open ANY of its cards — a page with several groups adds no reader its groups lack", () => {
    for (const card of REPORT_CARDS) {
      if (!("page" in card.access)) continue;
      const groups = PAGE_ACCESS[card.access.page];
      // whoever passes the card's gate holds at least one of the centre's readers
      expect(groups.some(group => group.every(code => REPORTS_HUB_READERS.includes(code))), card.key).toBe(true);
    }
    expect(REPORTS_HUB_PAGES).toEqual(expect.arrayContaining(["weeklyReport", "monthlyReport", "weightsReport", "stalled", "completionReport", "siteConsultant", "productivity"]));
  });
  it("NEGATIVE: the warehouse keeper's code opens no report card, but the field-entry page (quick issue)", () => {
    const opens = (codes: string[]) => REPORT_CARDS.filter(card => "page" in card.access && pageAllowed(card.access.page, group => group.some(code => codes.includes(code))));
    expect(opens(["project.inventory.manage"])).toEqual([]);
    expect(SITE_HUB_READERS).toContain("project.inventory.manage");
  });
});

describe("the reports centre's catalogue", () => {
  it("every card has a group of the list, at least one export format, a name in the three languages, and a unique key", () => {
    const keys = REPORT_CARDS.map(card => card.key); expect(new Set(keys).size).toBe(keys.length);
    for (const card of REPORT_CARDS) {
      expect(REPORT_GROUPS).toContain(card.group);
      expect(card.formats.length).toBeGreaterThan(0);
      const title = typeof card.title === "string" ? PAGE_NAMES[card.title] : card.title;
      for (const language of ["ar", "en", "ur"] as const) { expect(title[language].length, card.key).toBeGreaterThan(1); expect(card.description[language].length).toBeGreaterThan(5); }
    }
  });
  it("every group the owner named has at least one card, and the weights report is in «monthly» opening its section", () => {
    for (const group of REPORT_GROUPS) expect(REPORT_CARDS.some(card => card.group === group), group).toBe(true);
    const weights = REPORT_CARDS.find(card => card.key === "weightsReport")!;
    expect(weights.group).toBe("monthly");
    expect(placeHref(weights.path, "t", "p", weights)).toBe("/projects/t/p/monthly-report?section=weights");
  });
  it("a report that lives in a tab of another page has its own card with a deep link to that tab", () => {
    const href = (key: string) => { const card = REPORT_CARDS.find(item => item.key === key)!; return placeHref(card.path, "t", "p", card); };
    expect(href("pmcWeekly")).toBe("/projects/t/p/pmc?tab=weekly");
    expect(href("pmcMonthly")).toBe("/projects/t/p/pmc?tab=monthly");
    expect(href("pmcProgramme")).toBe("/projects/t/p/pmc?tab=programme");
    expect(href("deliveryComparison")).toBe("/projects/t/p/site-consultant?tab=delivery");
    expect(href("sCurve")).toBe("/projects/t/p/site-consultant?tab=curve");
  });
});
