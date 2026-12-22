// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analyse } from "@shared/investSensitivity";
import { buildCashflow, defaultCashflowOptions } from "@shared/investCashflow";
import { sampleInvestInput } from "@shared/investFeasibility";
import { InvestSensitivity } from "./InvestSensitivity";

// DASHIO Invest, step 4 on screen: the safety limits, the drivers ordered by effect, and the price × cost table. Synthetic figures only.
const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
afterEach(() => { cleanup(); state.language = "ar"; });

const input = sampleInvestInput(), cash = defaultCashflowOptions();
const analysis = analyse(input, cash);
const baseNpv = buildCashflow(input, cash).equityNpv;

describe("DASHIO Invest: what moves the return (step 4)", () => {
  it("states each safety limit and the driver with the largest effect first", () => {
    render(<InvestSensitivity analysis={analysis} baseNpv={baseNpv} requiredReturn={10} />);
    expect(screen.getByText(/قبل أن يهبط عائد رأس المال عن 10%/)).toBeTruthy();
    expect(screen.getByText("15 شهر")).toBeTruthy(); // the delay limit for the sample
    const drivers = screen.getAllByRole("listitem").map(li => li.textContent ?? "");
    expect(drivers[0]).toMatch(/^سعر البيع ±10%/);
    expect(drivers).toHaveLength(6);
  });

  it("draws the price × cost table with the project as entered in bold and loss-making cells marked", () => {
    const { container } = render(<InvestSensitivity analysis={analysis} baseNpv={baseNpv} requiredReturn={10} />);
    const bold = container.querySelectorAll("td.font-bold");
    expect(bold).toHaveLength(1);
    expect(bold[0].className).toContain("bg-success-soft");
    expect(container.querySelectorAll("td.bg-danger-soft").length).toBeGreaterThan(0); // a 20% price fall is under water
  });

  it("says when a limit is not reached, in English too", () => {
    state.language = "en";
    render(<InvestSensitivity analysis={{ ...analysis, limits: { ...analysis.limits, rateRisePoints: null } }} baseNpv={baseNpv} requiredReturn={10} />);
    expect(screen.getByText("Not reached")).toBeTruthy();
    expect(screen.getByText("Equity IRR: sale price × construction cost")).toBeTruthy();
  });
});
