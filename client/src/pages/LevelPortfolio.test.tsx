/** @vitest-environment jsdom */
import React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PORTFOLIO, PROJECT_A, PROJECT_B, PROJECT_UNMEASURED, TENANT } from "@/test/levelFixtures";
import LevelPortfolio from "./LevelPortfolio";

const state = vi.hoisted(() => ({ query: {} as Record<string, unknown>, isArabic: true }));
const refetch = vi.hoisted(() => vi.fn());
const ok = (data: unknown) => ({ isLoading: false, isFetching: false, error: null, data, refetch });
const failed = (error: unknown) => ({ isLoading: false, isFetching: false, error, data: undefined, refetch });

vi.mock("wouter", () => ({
  useParams: () => ({ tenantId: "11111111-1111-4111-8111-111111111111" }),
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: state.isArabic, language: state.isArabic ? "ar" : "en", isRtl: state.isArabic }) }));
vi.mock("@/components/EnterpriseNavigation", () => ({ EnterpriseNavigation: () => <nav>Navigation</nav> }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/lib/trpc", () => ({ trpc: { pmcSite: { percentagesByProject: { useQuery: () => ({ isSuccess: true, data: [] }) } }, scopes: { portfolio: { useQuery: () => state.query } } } }));

describe("LevelPortfolio (level 2, projects management)", () => {
  beforeEach(() => { state.isArabic = true; state.query = ok(PORTFOLIO); });
  afterEach(() => { cleanup(); refetch.mockReset(); });

  it("compares the projects of the portfolio in one table, one row per project", () => {
    const { container } = render(<LevelPortfolio />);
    expect(screen.getByRole("heading", { name: "لوحة إدارة المشاريع (المحفظة)" })).toBeTruthy();
    expect(screen.getByText("المستوى 2 من 4 · إدارة المشاريع (المحفظة)")).toBeTruthy();
    const comparison = container.querySelector("[data-section='portfolio-comparison']")!;
    expect(comparison.querySelectorAll("[data-project-row]")).toHaveLength(2);
    expect(within(comparison as HTMLElement).getByText("50.0%")).toBeTruthy();
  });

  it("lists what waits for the consultant, per project, and only where something waits", () => {
    const { container } = render(<LevelPortfolio />);
    const consultant = container.querySelector("[data-section='portfolio-consultant']")!;
    expect(consultant.textContent).toContain("LV-01 · Synthetic project A");
    expect(consultant.textContent).toContain("طلبات فحص بلا رد: 2");
    expect(consultant.textContent).not.toContain("LV-02");
  });

  it("lists what waits for quality: the open non-conformances and the inspections awaiting a result", () => {
    const { container } = render(<LevelPortfolio />);
    const quality = container.querySelector("[data-section='portfolio-quality']")!;
    expect(quality.textContent).toContain("LV-02 · Synthetic project B");
    expect(quality.textContent).toContain("عدم مطابقة مفتوحة: 2");
    expect(quality.textContent).toContain("LV-01 · Synthetic project A");
  });

  it("chooses the project to go down to: a link per project of the comparison, and no single link to the first one", () => {
    const { container } = render(<LevelPortfolio />);
    const choose = container.querySelector("[data-level-down]") as HTMLElement;
    expect(choose.tagName).toBe("NAV");
    const links = Array.from(choose.querySelectorAll("a"));
    expect(links.map(link => link.getAttribute("href"))).toEqual([`/levels/${TENANT}/projects/${PROJECT_A.projectId}`, `/levels/${TENANT}/projects/${PROJECT_B.projectId}`]);
    expect(container.querySelector(`[data-level-down-item='${PROJECT_B.projectId}']`)?.getAttribute("href")).toBe(`/levels/${TENANT}/projects/${PROJECT_B.projectId}`);
    const rowLink = container.querySelector(`[data-project-row='${PROJECT_B.projectId}'] a`) as HTMLAnchorElement;
    expect(rowLink.getAttribute("href")).toBe(`/levels/${TENANT}/projects/${PROJECT_B.projectId}`);
  });

  it("shows an unavailable profit as not available", () => {
    const { container } = render(<LevelPortfolio />);
    expect(container.querySelector(`[data-project-row='${PROJECT_B.projectId}']`)?.textContent).toContain("غير متاح");
  });

  it("shows the no-permission sentence, not a 403, to a person without the portfolio scope", () => {
    state.query = failed({ data: { code: "FORBIDDEN" }, message: "Required permission is not granted." });
    const { container } = render(<LevelPortfolio />);
    expect(container.querySelector("[data-screen-state='no-permission']")).toBeTruthy();
    expect(container.querySelector("[data-project-row]")).toBeNull();
    expect(container.textContent).not.toMatch(/403|FORBIDDEN/);
  });

  it("shows an empty state, and no level below, when the portfolio covers no project", () => {
    state.query = ok({ ...PORTFOLIO, projects: [], totals: { ...PORTFOLIO.totals, projectCount: 0 } });
    const { container } = render(<LevelPortfolio />);
    expect(container.querySelector("[data-screen-state='empty']")).toBeTruthy();
    expect(container.querySelector("[data-level-down]")).toBeNull();
  });

  it("reads in English when English is chosen", () => {
    state.isArabic = false;
    render(<LevelPortfolio />);
    expect(screen.getByText("Level 2 of 4 · Projects management (portfolio)")).toBeTruthy();
  });

  // Q-102: a count shows only when its source has data for that project; a 0 with nothing behind it, or a failed read, is «not available» with its reason.
  const figure = (container: HTMLElement, label: string) => Array.from(container.querySelectorAll("[data-section='portfolio-totals'] dl > div")).find(div => div.querySelector("dt")?.textContent === label) as HTMLElement;

  it("full data: a project with a schedule shows its late count; the total says which projects it covers", () => {
    const { container } = render(<LevelPortfolio />);
    const rowA = container.querySelector(`[data-project-row='${PROJECT_A.projectId}']`)!;
    expect(rowA.querySelector("[data-source='schedule']")?.getAttribute("data-source-state")).toBe("ok");
    expect(rowA.querySelector("[data-source='schedule']")?.textContent).toBe("3");
    const late = figure(container, "مشاريع بها أنشطة متأخرة");
    expect(late.querySelector("bdi")?.textContent).toBe("1");
    expect(late.querySelector("[data-figure-note]")?.textContent).toBe("يشمل 1 من 2 مشروع لها بيانات");
  });

  it("no data: a project without a schedule or reorder level reads «not available» with the reason, never 0", () => {
    const { container } = render(<LevelPortfolio />);
    const rowB = container.querySelector(`[data-project-row='${PROJECT_B.projectId}']`)!;
    expect(rowB.querySelector("[data-source='schedule']")?.textContent).toBe("غير متاح: لا جدول زمني");
    expect(rowB.querySelector("[data-source='stock']")?.textContent).toBe("غير متاح: لا حد طلب مضبوط");
    expect(rowB.querySelector("[data-source='schedule']")?.getAttribute("data-source-state")).toBe("none");
  });

  it("no data in any project: the totals and the consultant section say «not available», not 0 and not «nothing waiting»", () => {
    const none = { ...PROJECT_A, sources: { schedule: "none", consultant: "none", quality: "none", stock: "none" } as const };
    const empty = { ok: 0, none: 1, failed: 0 };
    state.query = ok({ ...PORTFOLIO, projects: [none], totals: { ...PORTFOLIO.totals, projectCount: 1, avgProgress: null, coverage: { progress: { withData: 0 }, sources: { schedule: empty, consultant: empty, quality: empty, stock: empty } } } });
    const { container } = render(<LevelPortfolio />);
    const late = figure(container, "مشاريع بها أنشطة متأخرة");
    expect(late.getAttribute("data-figure-state")).toBe("none");
    expect(late.querySelector("bdi")?.textContent).toBe("غير متاح: لا جدول زمني");
    expect(figure(container, "متوسط التقدم").querySelector("bdi")?.textContent).toBe("غير متاح: لا وحدات بتقدم في أي مشروع");
    expect(figure(container, "ينتظر الاستشاري").querySelector("bdi")?.textContent).toBe("غير متاح: لم يُرسل شيء للاستشاري");
    const consultant = container.querySelector("[data-section='portfolio-consultant']")!;
    expect(consultant.textContent).toBe("ما ينتظر الاستشاريغير متاح: لم يُرسل شيء للاستشاري");
  });

  it("source failure: one source failing marks its counts, names the project, and the rest of the page stays", () => {
    const failedA = { ...PROJECT_A, sources: { ...PROJECT_A.sources, consultant: "failed" } as const };
    state.query = ok({ ...PORTFOLIO, projects: [failedA, PROJECT_B], totals: { ...PORTFOLIO.totals, coverage: { ...PORTFOLIO.totals.coverage, sources: { ...PORTFOLIO.totals.coverage.sources, consultant: { ok: 0, none: 1, failed: 1 } } } } });
    const { container } = render(<LevelPortfolio />);
    expect(figure(container, "ينتظر الاستشاري").querySelector("bdi")?.textContent).toBe("غير متاح: تعذّر قراءة المصدر");
    expect(container.querySelector("[data-source-failed='consultant']")?.textContent).toBe("تعذّر قراءة المصدر: LV-01");
    expect(container.querySelector("[data-section='portfolio-consultant']")?.textContent).not.toContain("طلبات فحص بلا رد");
    // the other sections are untouched
    expect(container.querySelectorAll("[data-section='portfolio-comparison'] [data-project-row]")).toHaveLength(2);
    expect(container.querySelector("[data-section='portfolio-quality']")?.textContent).toContain("عدم مطابقة مفتوحة: 2");
    expect(container.querySelector("[data-screen-state='error']")).toBeNull();
  });

  it("the average progress says its formula and how many projects it covers", () => {
    const { container } = render(<LevelPortfolio />);
    const avg = figure(container, "متوسط التقدم");
    expect(avg.querySelector("bdi")?.textContent).toBe("50.0%");
    expect(avg.querySelector("[data-figure-note]")?.textContent).toBe("متوسط بسيط لتقدم 1 من 2 مشروع لها وحدات");
  });

  it("reads the reasons in English", () => {
    state.isArabic = false;
    const { container } = render(<LevelPortfolio />);
    expect(container.querySelector(`[data-project-row='${PROJECT_B.projectId}'] [data-source='schedule']`)?.textContent).toBe("Not available: No schedule");
    expect(figure(container, "Average progress").querySelector("[data-figure-note]")?.textContent).toBe("Plain mean of the progress of 1 of 2 projects with units");
  });

  it("Q-102: an unavailable expected profit says why, not a bare «not available» and never 0", () => {
    state.query = ok({ ...PORTFOLIO, projects: [PROJECT_A, { ...PROJECT_B, expectedProfit: { value: null, reason: "NO_CONTRACT_VALUE" } }] });
    const { container } = render(<LevelPortfolio />);
    const cell = container.querySelector(`[data-project-row='${PROJECT_B.projectId}'] [data-kpi='profit'] [data-unavailable-reason]`);
    expect(cell?.getAttribute("data-unavailable-reason")).toBe("NO_CONTRACT_VALUE");
    expect(cell?.textContent).toBe("غير متاح: لا قيمة عقد");
  });

  // Q-102 (batch 6): CPI, SPI and progress had a bare «—» when they had no value — now «not available» with the reason, and a value stays a value
  const kpiCell = (container: HTMLElement, projectId: string, kpi: string) => container.querySelector(`[data-project-row='${projectId}'] [data-kpi='${kpi}']`);
  it("Q-102: CPI and SPI show their value with data, and «not available» with the EVM's reason without it — never a bare dash", () => {
    const { container } = render(<LevelPortfolio />);
    expect(kpiCell(container, PROJECT_A.projectId, "cpi")?.textContent).toBe("0.94");
    expect(kpiCell(container, PROJECT_A.projectId, "spi")?.querySelector("bdi")?.textContent).toBe("0.90");
    for (const kpi of ["cpi", "spi"]) {
      const cell = kpiCell(container, PROJECT_B.projectId, kpi);
      expect(cell?.querySelector("[data-unavailable-reason]")?.getAttribute("data-unavailable-reason")).toBe("EVM_UNAVAILABLE");
      expect(cell?.textContent).toBe("غير متاح: تعذّر احتساب القيمة المكتسبة");
    }
    expect(kpiCell(container, PROJECT_B.projectId, "progress")?.textContent).toBe("غير متاح: لا وحدات بتقدم مسجّل");
    expect(Array.from(container.querySelectorAll("[data-kpi]")).some(cell => cell.textContent === "—")).toBe(false);
  });

  // owner's order 16-12: a project whose WBS items carry no progress shows the weights board's SPI, and each SPI cell says which source it is
  it("16-12: an unmeasured project's SPI is the weights board's (not 0.00) and says so; a measured one says EV ÷ PV; CPI says why it is missing", () => {
    state.query = ok({ ...PORTFOLIO, projects: [PROJECT_UNMEASURED, PROJECT_A, PROJECT_B] });
    const { container } = render(<LevelPortfolio />);
    const weights = kpiCell(container, PROJECT_UNMEASURED.projectId, "spi")!;
    expect(weights.querySelector("bdi")?.textContent).toBe("0.92");
    expect(weights.querySelector("[data-spi-source]")?.getAttribute("data-spi-source")).toBe("weights");
    expect(weights.textContent).toBe("0.92 من جدول الأوزان");
    expect(kpiCell(container, PROJECT_UNMEASURED.projectId, "cpi")?.querySelector("[data-unavailable-reason]")?.getAttribute("data-unavailable-reason")).toBe("NO_WBS_PROGRESS");
    // negative: the measured project keeps EV ÷ PV, and a project with no SPI at all shows no source line
    expect(kpiCell(container, PROJECT_A.projectId, "spi")?.querySelector("[data-spi-source]")?.getAttribute("data-spi-source")).toBe("evm");
    expect(kpiCell(container, PROJECT_A.projectId, "spi")?.textContent).not.toContain("من جدول الأوزان");
    expect(kpiCell(container, PROJECT_B.projectId, "spi")?.querySelector("[data-spi-source]")).toBeNull();
    expect(Array.from(container.querySelectorAll("[data-kpi='spi'] bdi")).some(node => node.textContent === "0.00")).toBe(false);
  });

  it("16-12: the SPI source reads in English", () => {
    state.isArabic = false;
    state.query = ok({ ...PORTFOLIO, projects: [PROJECT_UNMEASURED, PROJECT_A] });
    const { container } = render(<LevelPortfolio />);
    expect(kpiCell(container, PROJECT_UNMEASURED.projectId, "spi")?.querySelector("[data-spi-source]")?.textContent).toBe("From the weights table");
  });

  it("Q-102: with the EVM computed, a missing CPI says no actual cost and a missing SPI says nothing is planned yet — not 0", () => {
    const fresh = { ...PROJECT_A, evm: { pv: 0, ev: 0, ac: 0, bac: 900000, cpi: null, spi: null, eac: 900000, vac: 0, measured: true } };
    state.query = ok({ ...PORTFOLIO, projects: [fresh, PROJECT_B] });
    const { container } = render(<LevelPortfolio />);
    expect(kpiCell(container, PROJECT_A.projectId, "cpi")?.textContent).toBe("غير متاح: لا تكلفة فعلية مسجّلة بعد");
    expect(kpiCell(container, PROJECT_A.projectId, "spi")?.textContent).toBe("غير متاح: لا قيمة مخططة حتى اليوم");
  });

  it("Q-102: money outside the caller's permission hides CPI and SPI and says so", () => {
    state.query = ok({ ...PORTFOLIO, projects: [{ ...PROJECT_A, evm: { value: null, reason: "MONEY_HIDDEN" } }] });
    const { container } = render(<LevelPortfolio />);
    expect(kpiCell(container, PROJECT_A.projectId, "cpi")?.textContent).toBe("غير متاح: خارج صلاحيتك المالية");
    expect(kpiCell(container, PROJECT_A.projectId, "spi")?.textContent).toBe("غير متاح: خارج صلاحيتك المالية");
  });

  it("Q-102: the reasons read in English", () => {
    state.isArabic = false;
    const { container } = render(<LevelPortfolio />);
    expect(kpiCell(container, PROJECT_B.projectId, "cpi")?.textContent).toBe("Not available: Earned value could not be calculated");
    expect(kpiCell(container, PROJECT_B.projectId, "progress")?.textContent).toBe("Not available: No units with recorded progress");
  });
});
