// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { findMarketFigure } from "@shared/investMarket";
import InvestMarketPrices from "./InvestMarketPrices";

// DASHIO Invest, step 8 on screen: REGA's district prices beside the assumed sale price, one press to use the average, then the calculation.
const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
afterEach(() => { cleanup(); state.language = "ar"; });

const narjis = findMarketFigure({ region: "الرياض", city: "الرياض", district: "النرجس", type: "شقة", use: "سكني" })!;
const sarm2 = (v: number) => `${Math.round(v).toLocaleString("en-US")} ريال/م²`;

describe("DASHIO Invest: market prices by district on screen (step 8)", () => {
  it("opens on a Riyadh district with REGA's average, range and count, and the source named", () => {
    render(<InvestMarketPrices price={5_200} onUse={() => undefined} onCalculate={() => undefined} />);
    expect(screen.getByText("أسعار السوق في الحي")).toBeTruthy();
    expect(screen.getByText(sarm2(narjis.average))).toBeTruthy();
    expect(screen.getByText(sarm2(narjis.lowest))).toBeTruthy();
    expect(screen.getByText(sarm2(narjis.highest))).toBeTruthy();
    expect(screen.getByText(/نشرته الهيئة العامة للعقار عن الربع الثالث 2025/)).toBeTruthy();
    expect(screen.getByText(/المصدر: الهيئة العامة للعقار/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "البيانات المفتوحة للهيئة" }).getAttribute("href")).toContain("rega.gov.sa");
  });

  it("says when the assumed price is under the lowest registered sale, and when it is inside the range", () => {
    const { container, rerender } = render(<InvestMarketPrices price={5_200} onUse={() => undefined} onCalculate={() => undefined} />);
    expect(container.querySelector("[data-market-position]")?.getAttribute("data-market-position")).toBe("below");
    expect(screen.getByText(/أقل من متوسط الحي بـ \d+%.*أقل من أدنى صفقة مسجلة/)).toBeTruthy();
    rerender(<InvestMarketPrices price={Math.round(narjis.average)} onUse={() => undefined} onCalculate={() => undefined} />);
    expect(container.querySelector("[data-market-position]")?.getAttribute("data-market-position")).toBe("within");
  });

  it("puts the district average into the sale price on one press, confirms it and offers the calculation", () => {
    const onUse = vi.fn(), onCalculate = vi.fn();
    const { rerender } = render(<InvestMarketPrices price={5_200} onUse={onUse} onCalculate={onCalculate} />);
    fireEvent.click(screen.getByRole("button", { name: "استعمل متوسط الحي سعراً للبيع" }));
    expect(onUse).toHaveBeenCalledWith(Math.round(narjis.average));
    rerender(<InvestMarketPrices price={Math.round(narjis.average)} onUse={onUse} onCalculate={onCalculate} />);
    expect(screen.getByRole("status").textContent).toContain(`تم وضع سعر البيع ${sarm2(narjis.average)}`);
    fireEvent.click(screen.getByRole("button", { name: "احسب النتائج بالسعر الجديد" }));
    expect(onCalculate).toHaveBeenCalledTimes(1);
    // typing another price afterwards takes the done line away and brings the press back
    rerender(<InvestMarketPrices price={6_000} onUse={onUse} onCalculate={onCalculate} />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "استعمل متوسط الحي سعراً للبيع" })).toBeTruthy();
  });

  it("reads in English and Urdu with the property type translated", () => {
    state.language = "en";
    render(<InvestMarketPrices price={5_200} onUse={() => undefined} onCalculate={() => undefined} />);
    expect(screen.getByText("Market prices by district")).toBeTruthy();
    expect(screen.getByText(/published it for the third quarter of 2025/)).toBeTruthy();
    expect(screen.getByText(/Apartment · Residential/)).toBeTruthy();
    expect(screen.getByText(/below the district average/)).toBeTruthy();
    cleanup(); state.language = "ur";
    render(<InvestMarketPrices price={5_200} onUse={() => undefined} onCalculate={() => undefined} />);
    expect(screen.getByText("محلے میں مارکیٹ کی قیمتیں")).toBeTruthy();
    expect(screen.getByText(/اپارٹمنٹ · رہائشی/)).toBeTruthy();
  });
});
