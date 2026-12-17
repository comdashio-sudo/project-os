// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { productivityRows } from "@shared/activityProductivity";

// The productivity report screen (owner's order 10-12 09:34). Synthetic data only; the figures come from the shared arithmetic the server uses.
const h = vi.hoisted(() => ({ saveError: null as unknown, canManage: false, save: vi.fn(), calls: [] as Array<Record<string, unknown>>, navigate: vi.fn(), rows: [] as unknown[] }));
vi.mock("wouter", () => ({ useParams: () => ({ tenantId: "t", projectId: "p" }), useLocation: () => ["/", h.navigate] }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: true, language: "ar", isRtl: true, setLanguage: vi.fn() }) }));
vi.mock("@/components/ExportExcelButton", () => ({ ExportExcelButton: () => <button type="button">Export</button> }));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: ({ id, options, value, onValueChange }: { id?: string; options: Array<{ value: string; label: string }>; value?: string; onValueChange: (value: string) => void }) => (
  <select id={id} value={value ?? ""} onChange={event => onValueChange(event.target.value)}><option value="" />{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
) }));
vi.mock("@/lib/permissions", () => ({ useCan: () => h.canManage }));
const settings = [{ activityCode: "PLS", measureUnit: "m2" as const, labourTarget: 2.5, equipmentTarget: null }];
const pairs = [
  { reportId: "r1", date: "2026-12-10", activityCode: "PLS", quantity: 120, labourHours: 60, equipmentHours: null, blocks: ["B01"] },
  { reportId: "r2", date: "2026-12-09", activityCode: "EXC", quantity: 300, labourHours: null, equipmentHours: null, blocks: ["B02"] },
];
const names: Record<string, string> = { PLS: "اللياسة", EXC: "الحفر" };
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ pmc: { productivityReport: { invalidate: vi.fn() } } }),
  projects: { list: { useQuery: () => ({ data: [{ id: "p", code: "PRJ-1", name: "Project one (synthetic)" }, { id: "p2", code: "PRJ-2", name: "Project two (synthetic)" }], isError: false, error: null }) } },
  pmc: {
    productivityReport: { useQuery: (input: Record<string, unknown>) => { h.calls.push(input); return { data: { from: input.from, to: input.to, rows: h.rows, activities: [{ code: "EXC", name: "الحفر", nameEn: "Excavation" }, { code: "PLS", name: "اللياسة", nameEn: "Plaster" }], blocks: ["B01", "B02"], settings }, isError: false, error: null, status: "success" }; } },
    saveProductivitySetting: { useMutation: () => ({ mutate: h.save, isPending: false, isSuccess: false, isError: Boolean(h.saveError), error: h.saveError }) },
  },
} }));

import ActivityProductivity from "./ActivityProductivity";

const build = (filter: { activityCode?: string } = {}) => productivityRows(pairs, settings, filter).map(row => ({ ...row, name: names[row.activityCode], nameEn: null }));
beforeEach(() => { h.saveError = null; h.canManage = false; h.save.mockReset(); h.calls = []; h.navigate.mockReset(); h.rows = build(); });
afterEach(() => cleanup());
const labourRow = (code: string) => Array.from(document.querySelectorAll("[data-productivity=labour] > div + * tbody tr, [data-productivity=labour] table tbody tr")).find(row => row.textContent?.includes(code))!;

describe("ActivityProductivity", () => {
  it("POSITIVE: the owner's case on the screen — 120 m² ÷ 60 labour hours = 2 m² per labour hour, target 2.5, variance −0.5 (−20%)", () => {
    render(<ActivityProductivity />);
    const row = labourRow("PLS");
    expect(row.textContent).toContain("120");
    expect(row.textContent).toContain("60");
    expect(row.querySelector("[data-actual]")!.textContent).toContain("2.000 م²/ساعة عامل");
    expect(row.textContent).toContain("2.500 م²/ساعة عامل");
    expect(row.querySelector("[data-variance]")!.textContent).toContain("-0.500 (-20.0%)");
  });

  it("NEGATIVE: a quantity with no hours shows «بيانات غير مكتملة» with the reason, never a number; equipment with no hours is incomplete on its own", () => {
    render(<ActivityProductivity />);
    const exc = labourRow("EXC");
    expect(exc.querySelector("[data-actual]")).toBeNull();
    expect(exc.querySelector("[data-incomplete]")!.textContent).toContain("بيانات غير مكتملة");
    expect(exc.querySelector("[data-incomplete]")!.textContent).toContain("كمية مسجلة بلا ساعات مرتبطة بالنشاط");
    const equipmentPls = Array.from(document.querySelectorAll("[data-productivity=equipment] table tbody tr")).find(item => item.textContent?.includes("PLS"))!;
    expect(equipmentPls.querySelector("[data-incomplete]")!.textContent).toContain("بيانات غير مكتملة");
  });

  it("filters: block, activity and period go to the server; one activity shows its days and the total row; another project navigates to its report", () => {
    render(<ActivityProductivity />);
    const selects = document.querySelectorAll<HTMLSelectElement>("[data-productivity-filters] select");
    expect(h.calls.at(-1)).toMatchObject({ tenantId: "t", projectId: "p" });
    expect(h.calls.at(-1)).not.toHaveProperty("blockCode");
    fireEvent.change(selects[1], { target: { value: "B01" } });
    expect(h.calls.at(-1)).toMatchObject({ blockCode: "B01" });
    h.rows = build({ activityCode: "PLS" });
    // the activity is chosen from the searchable list (owner's order 13-12): typing finds it by a part of its name or its code
    fireEvent.click(document.querySelector("[data-item-filter-toggle]")!);
    fireEvent.change(document.querySelector("[data-item-search]")!, { target: { value: "pls" } });
    fireEvent.click(document.querySelector('[data-item-option="PLS"] input')!);
    expect(h.calls.at(-1)).toMatchObject({ blockCode: "B01", activityCodes: ["PLS"] });
    const days = document.querySelectorAll("[data-productivity-days=labour] tbody tr");
    expect(days).toHaveLength(2); // the day and the total
    expect(days[1].textContent).toContain("مجموع الكميات ÷ مجموع الساعات");
    expect(days[1].querySelector("[data-actual]")!.textContent).toContain("2.000");
    fireEvent.change(selects[2], { target: { value: "lastMonth" } });
    expect(String(h.calls.at(-1)!.from)).toMatch(/^\d{4}-\d{2}-01$/);
    fireEvent.change(selects[0], { target: { value: "p2" } });
    expect(h.navigate).toHaveBeenCalledWith("/projects/t/p2/productivity");
  });

  it("the unit and targets: hidden from a reader; a manager saves them for an activity (an empty target is «not set»)", () => {
    const { unmount } = render(<ActivityProductivity />);
    expect(document.querySelector("[data-productivity-settings]")).toBeNull();
    unmount(); h.canManage = true;
    render(<ActivityProductivity />);
    const form = document.querySelector("[data-productivity-settings]")!;
    const [activity] = Array.from(form.querySelectorAll("select"));
    fireEvent.change(activity, { target: { value: "PLS" } });
    const inputs = form.querySelectorAll<HTMLInputElement>("input[type=number]");
    expect(inputs[0].value).toBe("2.5"); // the saved target is loaded
    fireEvent.change(inputs[0], { target: { value: "3" } });
    fireEvent.submit(form.querySelector("form")!);
    expect(h.save).toHaveBeenCalledWith({ tenantId: "t", projectId: "p", activityCode: "PLS", measureUnit: "m2", labourTarget: 3, equipmentTarget: null });
  });

  it("Q-98: the targets import is one link away, and a unit change the server refuses for earlier reports becomes an explicit confirmation", () => {
    h.canManage = true;
    h.saveError = { message: "Confirm", shape: { data: { projectError: { code: "PROJECT_OS_PRODUCTIVITY_UNIT_CHANGE_NEEDS_CONFIRM" } } }, data: { projectError: { code: "PROJECT_OS_PRODUCTIVITY_UNIT_CHANGE_NEEDS_CONFIRM" } } };
    render(<ActivityProductivity />);
    expect(document.querySelector("[data-import-targets]")!.getAttribute("href")).toBe("/projects/t/p/pmc?tab=import&kind=productivityTargets");
    const form = document.querySelector("[data-productivity-settings]")!;
    const [activity, unit] = Array.from(form.querySelectorAll("select"));
    fireEvent.change(activity, { target: { value: "PLS" } });
    fireEvent.change(unit, { target: { value: "m3" } });
    const confirmBox = form.querySelector("[data-unit-change-confirm]")!;
    expect(confirmBox.textContent).toContain("كميات في تقارير يومية سابقة");
    fireEvent.click(confirmBox.querySelector("button")!);
    expect(h.save).toHaveBeenCalledWith({ tenantId: "t", projectId: "p", activityCode: "PLS", measureUnit: "m3", labourTarget: 2.5, equipmentTarget: null, confirmUnitChange: true });
  });

  it("another refusal is said in the page's language, not as the server's English", () => {
    h.canManage = true;
    h.saveError = { message: "Pick a unit, and make each target a positive number or leave it empty.", data: { projectError: { code: "PROJECT_OS_PRODUCTIVITY_SETTING_INVALID" } } };
    render(<ActivityProductivity />);
    const alert = document.querySelector("[data-productivity-settings] [role=alert]")!;
    expect(alert.textContent).toBe("اختر وحدة قياس، واجعل المستهدف رقمًا موجبًا أو اتركه فارغًا.");
  });
});
