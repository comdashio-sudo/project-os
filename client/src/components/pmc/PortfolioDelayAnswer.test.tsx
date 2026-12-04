// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// I4 (4 د): the company dashboards' first-view answer per project. Synthetic data only.
const h = vi.hoisted(() => ({ result: { data: undefined as unknown, isLoading: false, error: null as unknown, refetch: () => undefined }, options: [] as Array<{ enabled?: boolean }>, language: "ar" }));
// the address holds the list's filter — a tiny store stands for the browser's location (navigate replaces it, as the component asks)
const address = vi.hoisted(() => { let search = ""; const listeners = new Set<() => void>(); return { get: () => search, set: (value: string) => { search = value; listeners.forEach(listener => listener()); }, subscribe: (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); }, navigations: [] as Array<[string, unknown]> }; });
vi.mock("wouter", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useSearch: () => useSyncExternalStore(address.subscribe, address.get),
    useLocation: () => ["/executive/t", (to: string, options: unknown) => { address.navigations.push([to, options]); address.set(to.includes("?") ? to.slice(to.indexOf("?") + 1) : ""); }],
    Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
  };
});
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: h.language === "ar", language: h.language, isRtl: h.language === "ar" }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { dashboards: { portfolioDelay: { useQuery: (_input: unknown, options: { enabled?: boolean }) => { h.options.push(options); return options.enabled === false ? { data: undefined, isLoading: false, error: null, refetch: () => undefined } : h.result; } } } } }));
import { PortfolioDelayAnswer } from "./PortfolioDelayAnswer";

const LONG = "مشروع الفلل السكنية التجريبي الكبير للمراحل الأولى والثانية والثالثة مع الأعمال الخارجية والبنية التحتية (عرض)";
const row = (over: Record<string, unknown>) => ({ projectId: "p1", code: "P-01", name: LONG, dataDate: "2026-11-30T09:00:00.000Z", planned: 50, actual: 41.2, variance: -8.8, villas: 1795, lateVillas: 640, lateActivities: 12, canOpenLog: true, worstVilla: { unitNumber: 5, blockCode: "B05", variancePercent: -30 }, worstActivity: { code: "ACT077", name: "صب الأسقف (عرض)", actual: 20, planned: 60 }, ...over });
const projects = [
  row({}),
  row({ projectId: "p2", code: "P-02", name: "مشروع متقدم (عرض)", planned: 40, actual: 45, variance: 5, lateVillas: 0, lateActivities: 0, worstVilla: null, worstActivity: null }),
  row({ projectId: "p3", code: "P-03", name: "مشروع بلا خطة (عرض)", dataDate: null, planned: null, actual: null, variance: null, lateVillas: 0, lateActivities: 0, worstVilla: null, worstActivity: null }),
];
afterEach(() => { cleanup(); address.set(""); address.navigations.length = 0; h.options.length = 0; h.result = { data: undefined, isLoading: false, error: null, refetch: () => undefined }; });

describe("PortfolioDelayAnswer (I4 4 د)", () => {
  it("POSITIVE: on first view — the latest data date, how many projects are behind, and per project the plan, actual, variance and the villa/activity that explain it, each a link to that project's log filtered to it", () => {
    h.result = { ...h.result, data: { projects } };
    render(<PortfolioDelayAnswer tenantId="t" />);
    expect(document.querySelector('[data-summary="date"] [data-unavailable]')).toBeNull();
    expect(document.querySelector('[data-summary="behind"]')!.textContent).toBe("1 من 3 مشروع خلف خطته");
    // behind only, by default: the project ahead and the one without a plan are not listed
    expect(Array.from(document.querySelectorAll("[data-portfolio-project]")).map(node => node.getAttribute("data-portfolio-project"))).toEqual(["p1"]);
    const card = document.querySelector('[data-portfolio-project="p1"]')!;
    expect(card.textContent).toContain(LONG);
    expect(card.querySelector('[data-answer="planned"]')!.textContent).toContain("50");
    expect(card.querySelector('[data-answer="actual"]')!.textContent).toContain("41.2");
    expect(card.querySelector('[data-answer="variance"]')!.textContent).toContain("-8.8");
    expect(card.querySelector("[data-late-villa]")!.getAttribute("href")).toBe("/projects/t/p1/progress-log?from=&villa=5");
    expect(card.querySelector("[data-late-activity]")!.getAttribute("href")).toBe("/projects/t/p1/progress-log?from=&activity=ACT077");
    expect(card.querySelector("[data-project-log]")!.getAttribute("href")).toBe("/projects/t/p1/progress-log?from=");
  });

  it("NEGATIVE: where the caller may not open the project's log (executive or PMO without progress access) the villa and activity are named but are not links to a page that would refuse them", () => {
    h.result = { ...h.result, data: { projects: [row({ canOpenLog: false })] } };
    render(<PortfolioDelayAnswer tenantId="t" />);
    const card = document.querySelector('[data-portfolio-project="p1"]')!;
    expect(card.querySelector("[data-late-villa]")!.tagName).toBe("SPAN");
    expect(card.querySelector("[data-late-activity]")!.tagName).toBe("SPAN");
    expect(card.querySelector("a")).toBeNull();
    expect(card.querySelector("[data-no-log]")!.textContent).toContain("صلاحية");
  });

  it("NEGATIVE: a project with no plan, no actual and no date says «البيانات غير متاحة» for each — never a zero; no projects at all is said, not an empty box", () => {
    h.result = { ...h.result, data: { projects } };
    address.set("delay=all");
    render(<PortfolioDelayAnswer tenantId="t" />);
    const card = document.querySelector('[data-portfolio-project="p3"]')!;
    for (const key of ["date", "planned", "actual", "variance"]) {
      expect(card.querySelector(`[data-answer="${key}"] dd`)!.textContent).toBe("البيانات غير متاحة");
    }
    expect(card.querySelector("[data-worst-villa]")!.textContent).toContain("البيانات غير متاحة");
    expect(card.querySelector("[data-late-villa]")).toBeNull();
    expect(card.textContent).not.toMatch(/0[.,]0|\b0\s*%/);
    cleanup();
    h.result = { ...h.result, data: { projects: [] } };
    render(<PortfolioDelayAnswer tenantId="t" />);
    expect(document.querySelector("[data-portfolio-empty]")!.textContent).toBe("لا مشروع فيه فلل مسجّلة ضمن صلاحيتك.");
    expect(document.querySelector("[data-portfolio-summary]")).toBeNull();
  });

  it("the list's filter lives in the address (replace, not a new history entry), so «back» from the filtered log returns to the same view", () => {
    h.result = { ...h.result, data: { projects } };
    render(<PortfolioDelayAnswer tenantId="t" />);
    fireEvent.click(document.querySelector('[data-delay-filter="all"]')!);
    expect(address.navigations.at(-1)).toEqual(["/executive/t?delay=all", { replace: true }]);
    expect(document.querySelectorAll("[data-portfolio-project]")).toHaveLength(3);
    fireEvent.click(document.querySelector('[data-delay-filter="behind"]')!);
    expect(address.navigations.at(-1)).toEqual(["/executive/t", { replace: true }]);
    expect(document.querySelectorAll("[data-portfolio-project]")).toHaveLength(1);
  });

  it("held back (enabled=false) it says it is reading and sends no read; a refusal (no PMC access) is said as such, a failure is an alert with a retry", () => {
    render(<PortfolioDelayAnswer tenantId="t" enabled={false} />);
    expect(h.options.at(-1)!.enabled).toBe(false);
    expect(document.querySelector("[data-portfolio-delay]")!.getAttribute("data-portfolio-delay")).toBe("loading");
    cleanup();
    h.result = { ...h.result, error: { data: { code: "FORBIDDEN" } } };
    render(<PortfolioDelayAnswer tenantId="t" />);
    expect(document.querySelector("[data-portfolio-delay]")!.getAttribute("data-portfolio-delay")).toBe("forbidden");
    cleanup();
    h.result = { ...h.result, error: new Error("synthetic failure") };
    render(<PortfolioDelayAnswer tenantId="t" />);
    expect(document.querySelector('[role="alert"]')!.textContent).toBe("تعذّرت قراءة الخطة والفعلي.");
  });
});
