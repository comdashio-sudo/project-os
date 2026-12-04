// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// I4 (4 د): the four first-view answers. Synthetic data only.
const h = vi.hoisted(() => ({ board: null as unknown, language: "ar", options: [] as Array<{ enabled?: boolean }> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: h.language === "ar", language: h.language, isRtl: h.language === "ar" }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { pmc: { progressBoard: { useQuery: (_input: unknown, options: { enabled?: boolean }) => { h.options.push(options); return options.enabled === false ? { data: undefined, isLoading: false, error: null } : { data: h.board, isLoading: false, error: null }; } } } } }));
import { DelayAnswer, delayRanking, progressLogHref } from "./DelayAnswer";

const unit = (unitNumber: number, variancePercent: number | null) => ({ unitNumber, blockCode: `B${unitNumber % 3}`, progressPercent: variancePercent === null ? null : 40, plannedPercent: variancePercent === null ? null : 40 - variancePercent, variancePercent });
const board = (over: Record<string, unknown> = {}) => ({
  dataDate: "2026-11-30T09:00:00.000Z", kpi: { actual: 41.2, plannedToday: 50, variance: -8.8 }, counts: { villas: 8, unknown: 0 },
  units: [unit(1, -2), unit(2, -12.5), unit(3, 4), unit(4, -0.5), unit(5, -30), unit(6, -7), unit(7, -1), unit(8, null)],
  monthWorks: [{ code: "ACT02", name: "صب الأسقف (عرض)", model: "A", actual: 20, planned: 60, behind: true }, { code: "ACT01", name: "الحفر (عرض)", model: "A", actual: 90, planned: 80, behind: false }, { code: "ACT03", name: "البلوك (عرض)", model: "A", actual: 10, planned: 15, behind: true }],
  ...over,
});
afterEach(() => { cleanup(); h.language = "ar"; });

describe("DelayAnswer (I4 4 د)", () => {
  it("ranks the villas furthest under their own plan and the activities furthest under this month's plan; a villa ahead or unknown is not listed", () => {
    const { villas, activities } = delayRanking(board() as never);
    expect(villas.map(v => v.unitNumber)).toEqual([5, 2, 6, 1, 7]);
    expect(activities.map(a => a.code)).toEqual(["ACT02", "ACT03"]);
  });
  it("POSITIVE: on first view — data date, planned, actual, variance, and each late villa / activity links to the log filtered to it over every date", () => {
    h.board = board();
    render(<DelayAnswer tenantId="t" projectId="p" />);
    expect(document.querySelector('[data-answer="planned"]')!.textContent).toContain("50");
    expect(document.querySelector('[data-answer="actual"]')!.textContent).toContain("41.2");
    expect(document.querySelector('[data-answer="variance"]')!.textContent).toContain("-8.8");
    expect(document.querySelector('[data-answer="date"] [data-unavailable]')).toBeNull();
    expect(document.querySelector('[data-late-villa="5"]')!.getAttribute("href")).toBe("/projects/t/p/progress-log?from=&villa=5");
    expect(document.querySelector('[data-late-activity="ACT02"]')!.getAttribute("href")).toBe("/projects/t/p/progress-log?from=&activity=ACT02");
    expect(progressLogHref("t", "p", { villa: "9" })).toBe("/projects/t/p/progress-log?from=&villa=9");
  });
  it("NEGATIVE: no plan, no actual and no data date are «البيانات غير متاحة», never a zero", () => {
    h.board = board({ dataDate: null, kpi: { actual: 0, plannedToday: null, variance: null }, counts: { villas: 8, unknown: 8 }, units: [], monthWorks: [] });
    render(<DelayAnswer tenantId="t" projectId="p" />);
    for (const key of ["date", "planned", "actual", "variance"]) expect(document.querySelector(`[data-answer="${key}"]`)!.textContent).toContain("البيانات غير متاحة");
    expect(document.querySelector('[data-answer="actual"]')!.textContent).not.toMatch(/\d/);
    expect(document.querySelector("[data-late-villas]")!.textContent).toContain("البيانات غير متاحة");
  });
  it("I4 regression: enabled=false holds the board read back and says it is reading — never «could not be read» while held", () => {
    h.board = board(); h.options.length = 0;
    render(<DelayAnswer tenantId="t" projectId="p" enabled={false} />);
    expect(h.options.at(-1)!.enabled).toBe(false);
    expect(document.querySelector('[data-delay-answer]')!.getAttribute("data-delay-answer")).toBe("loading");
  });
  it("NEGATIVE: villas with nothing ever recorded (no data date) have an unknown actual — «البيانات غير متاحة», not 0.0%", () => {
    h.board = board({ dataDate: null, kpi: { actual: 0, plannedToday: 50, variance: -50 } });
    render(<DelayAnswer tenantId="t" projectId="p" />);
    expect(document.querySelector('[data-answer="actual"]')!.textContent).toContain("البيانات غير متاحة");
    expect(document.querySelector('[data-answer="variance"]')!.textContent).toContain("البيانات غير متاحة");
  });
});
