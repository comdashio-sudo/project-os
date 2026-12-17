// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// I3 04-12 17:38 ب (3): «الموقع» 0.00% beside «التقرير الشهري» 22.75% — two figures with two definitions (two tables). Each figure now says where it comes from,
// and a source with no record says «data not available» instead of a zero that reads as a measurement. Synthetic numbers only.
const h = vi.hoisted(() => ({ data: null as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: true, language: "ar", isRtl: true }) }));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("@/lib/trpc", () => ({ trpc: { pmcSite: { percentages: { useQuery: () => ({ isLoading: false, error: null, data: h.data }) } } } }));

import { SourcePercentages } from "./SourcePercentages";
afterEach(() => cleanup());
const shares = (site: number, consultant: number, monthly: number) => ({ units: 491, site, consultant, monthly, siteMinusConsultant: site - consultant, siteMinusMonthly: site - monthly, consultantMinusMonthly: consultant - monthly });
const answer = (records: { site: number; consultant: number; monthly: number }, siteActivities: number, values: [number, number, number]) => ({
  project: shares(...values), byZone: [{ key: "Z01", ...shares(...values) }], byBlock: [], byUnit: [],
  readiness: { siteActivities, confirmedLinks: siteActivities ? 1 : 0, consultantColumns: records.consultant ? 1 : 0, unlinkedColumns: 0, records },
});

describe("SourcePercentages — the three figures and what each one is", () => {
  it("NEGATIVE (the owner's case): no site record — «الموقع» says data not available, not 0.00%; the monthly figure stands; differences with the site are not claimed", () => {
    h.data = answer({ site: 0, consultant: 0, monthly: 3 }, 0, [0, 0, 0.2275]);
    render(<SourcePercentages tenantId="t" projectId="p" />);
    const site = screen.getByTestId("percent-site");
    expect(site.hasAttribute("data-unavailable")).toBe(true);
    expect(site.textContent).toContain("البيانات غير متاحة"); expect(site.textContent).toContain("لا سجل موقع لهذا المشروع بعد");
    expect(site.textContent).not.toContain("0.00");
    expect(screen.getByTestId("percent-monthly").textContent).toBe("22.75%");
    expect(document.querySelectorAll("[data-difference-unavailable]")).toHaveLength(3);
    expect(screen.getByTestId("source-percentages").textContent).not.toContain("-22.75");
  });

  it("POSITIVE: each figure carries its definition — where it comes from and how it is counted", () => {
    h.data = answer({ site: 10, consultant: 4, monthly: 3 }, 12, [0.25, 0.2, 0.2275]);
    render(<SourcePercentages tenantId="t" projectId="p" />);
    expect(document.querySelector('[data-source-definition="site"]')!.textContent).toContain("«تحديث الموقع»");
    expect(document.querySelector('[data-source-definition="monthly"]')!.textContent).toContain("«تحديث الإنجاز»");
    expect(document.querySelector('[data-source-definition="consultant"]')!.textContent).toContain("الاستشاري");
    expect(screen.getByTestId("percent-site").textContent).toBe("25.00%");
    expect(document.querySelectorAll("[data-difference-unavailable]")).toHaveLength(0);
  });

  it("a real zero (records exist, nothing done) is still shown as 0.00% — only a missing record is «not available»", () => {
    h.data = answer({ site: 40, consultant: 0, monthly: 3 }, 12, [0, 0, 0.2275]);
    render(<SourcePercentages tenantId="t" projectId="p" />);
    expect(screen.getByTestId("percent-site").textContent).toBe("0.00%");
    expect(screen.getByTestId("percent-consultant").hasAttribute("data-unavailable")).toBe(true);
  });
});
