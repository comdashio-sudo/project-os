/** @vitest-environment jsdom */
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELIVERIES, FIELD_REPORTS, INSPECTIONS, PROJECT_A, PROJECT_B, PROJECT_LEVEL, TENANT } from "@/test/levelFixtures";
import LevelProject from "./LevelProject";

const state = vi.hoisted(() => ({ project: {} as Record<string, unknown>, reports: {} as Record<string, unknown>, inspections: {} as Record<string, unknown>, deliveries: {} as Record<string, unknown>, isArabic: true }));
const refetch = vi.hoisted(() => vi.fn());
const ok = (data: unknown) => ({ isLoading: false, isFetching: false, error: null, data, refetch });
const failed = (error: unknown) => ({ isLoading: false, isFetching: false, error, data: undefined, refetch });

vi.mock("wouter", () => ({
  useParams: () => ({ tenantId: "11111111-1111-4111-8111-111111111111", projectId: "22222222-2222-4222-8222-222222222222" }),
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: state.isArabic, language: state.isArabic ? "ar" : "en", isRtl: state.isArabic }) }));
vi.mock("@/components/EnterpriseNavigation", () => ({ EnterpriseNavigation: () => <nav>Navigation</nav> }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/components/pmc/SourcePercentages", () => ({ SourcePercentages: (props: { projectId: string }) => <div data-three-percentages={props.projectId}>Three percentages</div> }));
vi.mock("@/pages/ProjectFpac", () => ({ ProjectFpac: (props: { tenantId: string; projectId: string }) => <section data-fpac={props.projectId}>Profitability panel for {props.tenantId}</section> }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    scopes: { project: { useQuery: () => state.project } },
    fieldReports: { list: { useQuery: () => state.reports } },
    qualityInspections: { list: { useQuery: () => state.inspections } },
    levelReads: { projectDeliveries: { useQuery: () => state.deliveries } },
  },
}));

describe("LevelProject (level 3, one project)", () => {
  beforeEach(() => {
    state.isArabic = true;
    state.project = ok(PROJECT_LEVEL);
    state.reports = ok(FIELD_REPORTS);
    state.inspections = ok(INSPECTIONS);
    state.deliveries = ok(DELIVERIES);
  });
  afterEach(() => { cleanup(); refetch.mockReset(); });

  it("D-6: shows the three percentages (site, consultant, monthly report) of this project", () => {
    const { container } = render(<LevelProject />);
    expect(container.querySelector("[data-three-percentages]")?.getAttribute("data-three-percentages")).toBeTruthy();
    expect(container.querySelector("[data-section='project-percentages']")).not.toBeNull();
  });

  it("shows the project's progress, EVM and the existing profitability panel for this project", () => {
    const { container } = render(<LevelProject />);
    expect(screen.getByRole("heading", { name: "LV-01 · Synthetic project A" })).toBeTruthy();
    expect(screen.getByText("المستوى 3 من 4 · المشروع")).toBeTruthy();
    expect(container.querySelector("[data-section='project-progress']")?.textContent).toContain("50.0%");
    expect(container.querySelector("[data-section='project-evm']")?.textContent).toContain("PV");
    expect(container.querySelector(`[data-fpac='${PROJECT_A.projectId}']`)?.textContent).toContain("Profitability panel for");
  });

  it("lists only the daily reports, newest first", () => {
    const { container } = render(<LevelProject />);
    const daily = container.querySelector("[data-section='project-daily']")!;
    const rows = Array.from(daily.querySelectorAll("tbody tr")).map(row => row.querySelector("th")?.textContent);
    expect(rows).toEqual(["DR-0002", "DR-0001"]);
    expect(daily.textContent).not.toContain("IR-0001");
  });

  it("counts the handovers of the project from the server's read: total, awaiting the consultant, replied", () => {
    const { container } = render(<LevelProject />);
    const section = container.querySelector("[data-section='project-handovers']")!;
    expect(section.querySelector("[data-state='awaiting-server']")).toBeNull();
    expect(Array.from(section.querySelectorAll("dd")).map(item => item.textContent)).toEqual(["6", "2", "2"]);
  });

  it("says the handovers could not be read, and shows no figure in their place", () => {
    state.deliveries = failed({ data: { code: "INTERNAL_SERVER_ERROR" }, message: "Synthetic failure" });
    const { container } = render(<LevelProject />);
    const section = container.querySelector("[data-section='project-handovers']")!;
    expect(section.querySelector("[role='alert']")?.textContent).toContain("التسليمات");
    expect(section.querySelectorAll("dd")).toHaveLength(0);
  });

  it("lists the inspections and the quality figures the server gives for the project", () => {
    const { container } = render(<LevelProject />);
    const inspections = container.querySelector("[data-section='project-inspections']")!;
    expect(inspections.textContent).toContain("QI-0001");
    // The figure card holds its label and its value; the server's count of inspections awaiting a result is 1.
    expect(screen.getByText("بانتظار النتيجة").parentElement!.textContent).toContain("1");
    expect(inspections).toBeTruthy();
  });

  it("gives the one-click link to the level below: the warehouse of this project", () => {
    const { container } = render(<LevelProject />);
    const down = container.querySelector("[data-level-down]") as HTMLAnchorElement;
    expect(down.getAttribute("href")).toBe(`/levels/${TENANT}/projects/${PROJECT_A.projectId}/warehouse`);
  });

  it("says earned value and progress are not computed yet, instead of showing zero", () => {
    state.project = ok({ ...PROJECT_LEVEL, project: PROJECT_B });
    const { container } = render(<LevelProject />);
    expect(container.querySelector("[data-section='project-evm']")?.textContent).toContain("لا يمكن حساب القيمة المكتسبة");
    expect(container.querySelector("[data-section='project-progress']")?.textContent).toContain("لا يوجد تقدم محسوب");
    expect(container.querySelector("[data-section='project-progress']")?.textContent).toContain("غير متاح");
  });

  it("Q-102: CPI and SPI carry their formula with a value, and «not available» with the reason without one — never a bare dash", () => {
    const withData = render(<LevelProject />);
    const progress = withData.container.querySelector("[data-section='project-progress']")!;
    expect(progress.textContent).toContain("0.94");
    expect(progress.textContent).toContain("EV ÷ AC");
    expect(progress.textContent).toContain("EV ÷ PV");
    cleanup();
    state.project = ok({ ...PROJECT_LEVEL, project: { ...PROJECT_A, evm: { pv: 0, ev: 0, ac: 0, bac: 900000, cpi: null, spi: null, eac: 900000, vac: 0, measured: true } } });
    const empty = render(<LevelProject />).container.querySelector("[data-section='project-progress']")!;
    expect(empty.textContent).toContain("غير متاح: لا تكلفة فعلية مسجّلة بعد");
    expect(empty.textContent).toContain("غير متاح: لا قيمة مخططة حتى اليوم");
    expect(empty.textContent).not.toContain("—");
  });

  it("owner's order 16-12: with no progress on any WBS item, EV, EAC and VAC say why instead of 0 SAR, and SPI is actual ÷ planned from the weights board", () => {
    state.project = ok({ ...PROJECT_LEVEL, project: { ...PROJECT_A, evm: { pv: 4120000, ev: 0, ac: 0, bac: 5000000, cpi: null, spi: 0, eac: 5000000, vac: 0, measured: false }, schedule: { planned: 82.4, actual: 72.5, spi: 0.8799, measuredAt: "2026-12-15T13:34:00.000Z", evLink: { linked: 0, total: 3 } } } });
    const { container } = render(<LevelProject />);
    const progress = container.querySelector("[data-section='project-progress']")!;
    expect(progress.textContent).toContain("0.88");
    expect(progress.textContent).toContain("جدول الأوزان");
    expect(progress.textContent).not.toContain("EV ÷ PV");
    expect(progress.textContent).toContain("غير متاح: لا إنجاز مسجّل على بنود WBS");
    const evm = container.querySelector("[data-section='project-evm']")!;
    expect(evm.textContent).toContain("4,120,000 SAR");
    // owner's order 17-12: the inputs at one measurement instant, the source of the actual and how the weights reach EV
    const inputs = container.querySelector("[data-spi-inputs]")!;
    expect(inputs.querySelector("[data-spi-actual]")!.textContent).toContain("72.5");
    expect(inputs.querySelector("[data-spi-planned]")!.textContent).toContain("82.4");
    expect(inputs.querySelector("[data-spi-at]")!.textContent).toMatch(/2026/);
    expect(inputs.textContent).toContain("جدول الأوزان");
    expect(inputs.querySelector("[data-spi-ev-link]")!.getAttribute("data-spi-ev-link")).toBe("0/3");
    expect(inputs.textContent).toContain("اربط بنود جدول الأوزان ببنود WBS");
    expect((evm.textContent!.match(/لا إنجاز مسجّل على بنود WBS/g) ?? []).length).toBe(3);
  });

  it("NEGATIVE: with no baseline to the measurement date the inputs panel says why, never 0", () => {
    state.project = ok({ ...PROJECT_LEVEL, project: { ...PROJECT_A, schedule: { value: null, reason: "NO_PLANNED_VALUE" } } });
    const { container } = render(<LevelProject />);
    const unavailable = container.querySelector("[data-spi-inputs='unavailable']")!;
    expect(unavailable.textContent).toContain("لا قيمة مخططة حتى اليوم");
    expect(container.querySelector("[data-spi-actual]")).toBeNull();
  });

  it("a measured project (WBS progress) shows the inputs without the weights-to-EV hint", () => {
    state.project = ok({ ...PROJECT_LEVEL, project: PROJECT_A });
    const { container } = render(<LevelProject />);
    expect(container.querySelector("[data-spi-inputs]")).not.toBeNull();
    expect(container.querySelector("[data-spi-ev-link]")).toBeNull();
  });

  it("shows the no-permission sentence, not a 403, and no profitability panel, to a person without project scope", () => {
    state.project = failed({ data: { code: "FORBIDDEN" }, message: "Role scope does not cover the requested resource." });
    const { container } = render(<LevelProject />);
    expect(container.querySelector("[data-screen-state='no-permission']")).toBeTruthy();
    expect(container.querySelector("[data-fpac]")).toBeNull();
    expect(container.textContent).not.toMatch(/403|FORBIDDEN/);
  });

  it("keeps the rest of the page when only the daily reports fail, and says which part failed", () => {
    state.reports = failed({ message: "fetch failed" });
    const { container } = render(<LevelProject />);
    expect(screen.getByRole("alert").textContent).toContain("تعذّر تحميل: التقرير اليومي");
    expect(container.querySelector("[data-section='project-inspections']")?.textContent).toContain("QI-0001");
  });

  it("Q-102: with no inspection and no NCR, or a failed read, the two quality figures say «not available» and why, not 0", () => {
    state.project = ok({ ...PROJECT_LEVEL, project: { ...PROJECT_A, sources: { ...PROJECT_A.sources, quality: "none" } } });
    const first = render(<LevelProject />);
    const figures = Array.from(first.container.querySelectorAll("[data-section='project-inspections'] dl > div bdi")).map(node => node.textContent);
    expect(figures).toEqual(["غير متاح: لا فحص ولا عدم مطابقة", "غير متاح: لا فحص ولا عدم مطابقة"]);
    first.unmount();
    state.project = ok({ ...PROJECT_LEVEL, project: { ...PROJECT_A, sources: { ...PROJECT_A.sources, quality: "failed" } } });
    const { container } = render(<LevelProject />);
    expect(Array.from(container.querySelectorAll("[data-section='project-inspections'] dl > div bdi")).map(node => node.textContent)).toEqual(["غير متاح: تعذّر قراءة المصدر", "غير متاح: تعذّر قراءة المصدر"]);
    expect(container.querySelector("[data-section='project-handovers']")).toBeTruthy();
  });
});
