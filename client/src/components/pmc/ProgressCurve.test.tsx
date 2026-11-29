// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProgressCurve, type MonthWork } from "./ProgressCurve";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false }) }));
afterEach(cleanup);

// Q-63 (2): synthetic items only
const work = (code: string, overrides: Partial<MonthWork> = {}): MonthWork => ({ id: `id-${code}`, code, name: `Item ${code}`, model: "A", villas: 4, actual: 75, planned: 80, plannedInMonth: 30, completedThisMonth: 3, behind: true, ...overrides });

describe("ProgressCurve (Q-63 (2))", () => {
  it("this month's works: a row per item with its figures, and «Behind» only where the actual is under the plan", () => {
    render(<ProgressCurve hasBaseline curve={[{ month: "2026-10-01", planned: 68, actual: 65 }]} works={[work("WALLS"), work("PAINT", { actual: 50, planned: 50, plannedInMonth: 50, completedThisMonth: 1, behind: false })]} />);
    const walls = document.querySelector('[data-work="WALLS"]') as HTMLElement;
    expect(within(walls).getByText("75.0%")).toBeTruthy();
    expect(within(walls).getByText("80.0%")).toBeTruthy();
    expect(within(walls).getByText("30.0%")).toBeTruthy();
    expect(within(walls).getByText("Behind")).toBeTruthy();
    const paint = document.querySelector('[data-work="PAINT"]') as HTMLElement;
    expect(within(paint).queryByText("Behind")).toBeNull();
    expect(within(paint).getByText("On plan")).toBeTruthy();
  });
  it("NEGATIVE: an item with no plan reads «—» and «No plan», never 0% or «Behind»; without a baseline the curve says why instead of an empty chart", () => {
    render(<ProgressCurve hasBaseline={false} curve={[]} works={[work("TILES", { planned: null, plannedInMonth: null, behind: false })]} />);
    const tiles = document.querySelector('[data-work="TILES"]') as HTMLElement;
    expect(within(tiles).getAllByText("—")).toHaveLength(2);
    expect(within(tiles).getByText("No plan")).toBeTruthy();
    expect(within(tiles).queryByText("0.0%")).toBeNull();
    expect(screen.getByText("The curve appears once the planned programme is imported.")).toBeTruthy();
  });
  it("a month with nothing planned or done says so", () => {
    render(<ProgressCurve hasBaseline curve={[{ month: "2026-10-01", planned: 68, actual: 65 }]} works={[]} />);
    expect(screen.getByText("No works planned or completed this month.")).toBeTruthy();
  });
  it("the same code in two models is two rows, each naming its model; a code that does not repeat names none", () => {
    render(<ProgressCurve hasBaseline curve={[]} works={[{ ...work("EXC"), id: "e1", model: "A" }, { ...work("EXC"), id: "e2", model: "B" }, work("FND")]} />);
    const rows = Array.from(document.querySelectorAll('[data-work="EXC"]'));
    expect(rows.map(row => row.querySelector("[data-work-model]")?.textContent)).toEqual([" · Model A", " · Model B"]);
    expect(document.querySelector('[data-work="FND"] [data-work-model]')).toBeNull();
  });
  it("review B on #604: a board first read without a programme draws the chart once a programme arrives, without reopening the page", () => {
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
    Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 600 });
    try {
      const { rerender } = render(<ProgressCurve hasBaseline={false} curve={[]} works={[]} />);
      expect(document.querySelector("[data-curve-chart] svg")).toBeNull();
      rerender(<ProgressCurve hasBaseline curve={[{ month: "2026-09-01", planned: 30, actual: 20 }, { month: "2026-10-01", planned: 68, actual: 65 }]} works={[]} />);
      expect(document.querySelector("[data-curve-chart] svg")).not.toBeNull();
    } finally { if (original) Object.defineProperty(HTMLElement.prototype, "clientWidth", original); }
  });
});
