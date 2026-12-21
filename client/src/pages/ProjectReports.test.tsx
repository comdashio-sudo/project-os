// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Owner's note 2026-12-21: the ONE reports centre — every report a card, grouped, each only for whoever may open its page, with its formats and a deep link
// into the tab or section it lives in; the weights reports' archive on the page itself. Synthetic ids only.
const h = vi.hoisted(() => ({ allowed: new Set<string>(), language: "en" as "ar" | "en" | "ur" }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({ tenantId: "t", projectId: "p" }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: h.language === "ar", language: h.language, isRtl: h.language !== "en", setLanguage: vi.fn() }) }));
// the gate of each card, by its page (or, for a card with no page gate, by its codes)
vi.mock("@/lib/permissions", () => ({ useAllowedCards: (cards: Array<{ access: { page?: string; any?: string[] } }>) => cards.filter(card => card.access.page ? h.allowed.has(card.access.page) : card.access.any!.some(code => h.allowed.has(code))) }));
vi.mock("@/components/pmc/MonthlyWeightsReports", () => ({ MonthlyWeightsReports: ({ tenantId, projectId }: { tenantId: string; projectId: string }) => <div data-archive-of={`${tenantId}/${projectId}`} /> }));
import ProjectReports from "./ProjectReports";

beforeEach(() => { h.allowed = new Set(); h.language = "en"; });
afterEach(() => cleanup());
const hrefs = () => Array.from(document.querySelectorAll("[data-report-card] a")).map(a => a.getAttribute("href"));
const groups = () => Array.from(document.querySelectorAll("[data-report-group]")).map(section => section.getAttribute("data-report-group"));
const card = (key: string) => document.querySelector(`[data-report-card="${key}"]`);
const formats = (key: string) => Array.from(card(key)?.querySelectorAll("[data-format]") ?? []).map(node => node.getAttribute("data-format"));

describe("ProjectReports — the reports centre", () => {
  it("POSITIVE: a reader of everything sees every group in order, each card opening its report", () => {
    h.allowed = new Set(["dailyReport", "weeklyReport", "monthlyReport", "weightsReport", "pmc", "completionReport", "activitySummary", "progressLog", "stalled", "siteConsultant", "productivity", "quality", "safety", "profitability", "schedule", "meetings", "risks"]);
    render(<ProjectReports />);
    expect(document.querySelector("h1")!.textContent).toBe("Reports");
    expect(groups()).toEqual(["daily", "weekly", "monthly", "progress", "quality", "cost", "schedule", "management"]);
    expect(hrefs()).toEqual(expect.arrayContaining(["/m/t/p/report", "/projects/t/p/weekly-report", "/projects/t/p/monthly-report", "/projects/t/p/monthly-report?section=weights", "/projects/t/p/completion-report", "/projects/t/p/stalled", "/projects/t/p/progress-log", "/projects/t/p/entries", "/projects/t/p/site-consultant", "/projects/t/p/productivity", "/projects/t/p/schedule", "/projects/t/p/profitability", "/projects/t/p/meetings"]));
    expect(new Set(hrefs()).size).toBe(hrefs().length);
  });
  it("deep links: a report that is a tab of a bigger page opens that tab", () => {
    h.allowed = new Set(["pmc", "siteConsultant"]);
    render(<ProjectReports />);
    expect(card("pmcWeekly")!.querySelector("a")!.getAttribute("href")).toBe("/projects/t/p/pmc?tab=weekly");
    expect(card("pmcMonthly")!.querySelector("a")!.getAttribute("href")).toBe("/projects/t/p/pmc?tab=monthly");
    expect(card("pmcProgramme")!.querySelector("a")!.getAttribute("href")).toBe("/projects/t/p/pmc?tab=programme");
    expect(card("deliveryComparison")!.querySelector("a")!.getAttribute("href")).toBe("/projects/t/p/site-consultant?tab=delivery");
    expect(card("sCurve")!.querySelector("a")!.getAttribute("href")).toBe("/projects/t/p/site-consultant?tab=curve");
  });
  it("each card shows the formats its report exports", () => {
    h.allowed = new Set(["dailyReport", "weeklyReport", "weightsReport", "schedule", "meetings"]);
    render(<ProjectReports />);
    expect(formats("dailyReport")).toEqual(["pdf", "word", "excel"]);
    expect(formats("weeklyReport")).toEqual(["pdf", "pptx", "excel"]);
    expect(formats("weightsReport")).toEqual(["excel"]);
    expect(formats("liveSchedule")).toEqual(["csv"]);
    expect(formats("meetings")).toEqual(["pdf", "word"]);
  });
  it("NEGATIVE: a report the person may not open has no card, an empty group no heading; with none, one line says so", () => {
    h.allowed = new Set(["weeklyReport", "monthlyReport"]);
    render(<ProjectReports />);
    expect(hrefs()).toEqual(["/projects/t/p/weekly-report", "/projects/t/p/monthly-report"]);
    expect(groups()).toEqual(["weekly", "monthly"]);
    cleanup(); h.allowed = new Set();
    render(<ProjectReports />);
    expect(document.querySelector("[data-report-cards]")).toBeNull();
    expect(document.querySelector("[role=note]")!.textContent).toContain("You may not open any of this project's reports");
  });
  it("Arabic and Urdu: the page's own name and the groups' names", () => {
    h.allowed = new Set(["weeklyReport"]); h.language = "ar";
    render(<ProjectReports />);
    expect(document.querySelector("h1")!.textContent).toBe("التقارير");
    expect(document.querySelector("h2")!.textContent).toBe("أسبوعي");
    cleanup(); h.language = "ur";
    render(<ProjectReports />);
    expect(document.querySelector("h1")!.textContent).toBe("رپورٹس");
  });
});

describe("ProjectReports — the weights report and its archive (owner's note 2026-12-21)", () => {
  it("POSITIVE: a reader of the monthly report and the PMC has the card under «monthly» and the archive on the page; NEGATIVE: without it, neither", () => {
    h.allowed = new Set(["monthlyReport", "weightsReport"]);
    render(<ProjectReports />);
    expect(card("weightsReport")!.closest("[data-report-group]")!.getAttribute("data-report-group")).toBe("monthly");
    expect(card("weightsReport")!.textContent).toContain("Project items weights report");
    expect(document.querySelector("[data-weights-archive] [data-archive-of]")!.getAttribute("data-archive-of")).toBe("t/p");
    cleanup(); h.allowed = new Set(["monthlyReport"]);
    render(<ProjectReports />);
    expect(card("weightsReport")).toBeNull();
    expect(document.querySelector("[data-weights-archive]")).toBeNull();
  });
});
