// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CASHFLOW_SIMULATOR_SCENE as S } from "@shared/storeScenes/cashflowSimulator";
import { CashflowSimulatorScene } from "./CashflowSimulatorScene";

const plain = (text: string | null | undefined) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
afterEach(cleanup);

describe("Cashflow Simulator at work on its offer page", () => {
  it("draws on the server, still, as planned", () => {
    const html = plain(renderToString(<CashflowSimulatorScene />));
    expect(html).toContain('data-state="short"');
    expect(html).toContain("أدنى رصيد: عجز 87,800 ريال في يوليو");
  });

  it("opens as planned: three months short, the lowest in July, said in words, and says it is a sample", () => {
    const { container } = render(<CashflowSimulatorScene />);
    const scene = container.querySelector("[data-scene=cashflow-simulator]")!;
    expect(scene.getAttribute("data-state")).toBe("short");
    const result = plain(container.querySelector(".sc-result")!.textContent);
    expect(result).toContain("أدنى رصيد: عجز 87,800 ريال في يوليو");
    expect(result).toContain("3 أشهر تحت الصفر: يونيو، يوليو، أغسطس");
    expect(result).not.toMatch(/-\d/);
    expect(container.querySelectorAll(".cf-col")).toHaveLength(12);
    expect(container.querySelectorAll(".cf-col i[data-tone=short]")).toHaveLength(3);
    expect(container.querySelector(".cf-col[data-low] b")!.textContent).toBe("الأدنى");
    expect(container.querySelector(".sc-note")!.textContent).toContain("مختلَقة");
    expect(container.textContent).toContain(S.company.ar);
    expect(container.querySelector("[aria-pressed=true]")!.getAttribute("aria-label")).toContain("يونيو");
  });

  it("one month later the dip deepens by the van's VAT; at the tool's pick it nearly vanishes", () => {
    const { container, getByLabelText } = render(<CashflowSimulatorScene />);
    fireEvent.click(getByLabelText("ادفع دفعة السيارة في يوليو"));
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("أدنى رصيد: عجز 100,550 ريال في يوليو");
    expect(plain(container.querySelector(".sc-control")!.textContent)).toContain("التأجيل إلى يوليو يزيد العجز 12,750 ريال، لأن خصم ضريبتها ينتقل إلى الإقرار التالي");
    fireEvent.click(getByLabelText("ادفع دفعة السيارة في سبتمبر"));
    const result = plain(container.querySelector(".sc-result")!.textContent);
    expect(result).toContain("أدنى رصيد: عجز 2,800 ريال في يوليو");
    expect(result).toContain("شهر واحد تحت الصفر: يوليو");
    expect(container.querySelectorAll(".cf-col i[data-tone=short]")).toHaveLength(1);
    expect(plain(container.querySelector(".sc-control")!.textContent)).toContain("التأجيل إلى سبتمبر يرفع أدنى رصيد 85,000 ريال");
    expect(plain(container.querySelector(".sc-control")!.textContent)).toContain("أدنى رصيد 70,265 ريال في يناير، فوق حد الأمان");
    for (const chip of Array.from(container.querySelectorAll(".cf-chips button"))) expect(chip.getAttribute("aria-label")).toBeTruthy();
  });
});
