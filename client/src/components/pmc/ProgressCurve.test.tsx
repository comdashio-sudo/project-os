// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProgressCurve, type MonthWork } from "./ProgressCurve";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false }) }));
afterEach(cleanup);

// Q-63 (2): synthetic items only
const work = (code: string, overrides: Partial<MonthWork> = {}): MonthWork => ({ code, name: `Item ${code}`, villas: 4, actual: 75, planned: 80, plannedInMonth: 30, completedThisMonth: 3, behind: true, ...overrides });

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
});
