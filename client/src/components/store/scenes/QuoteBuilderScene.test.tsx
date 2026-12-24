// @vitest-environment jsdom
import React from "react";
import { renderToString } from "react-dom/server";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QUOTE_BUILDER_SCENE as S } from "@shared/storeScenes/quoteBuilder";
import { QuoteBuilderScene } from "./QuoteBuilderScene";

const plain = (text: string | null | undefined) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
const current = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: current.language, isArabic: current.language === "ar" }) }));
afterEach(() => { cleanup(); current.language = "ar"; });

describe("Quote Builder at work on its offer page", () => {
  it("draws still at build time: the typed message, every priced line, the total in words, the sample's terms", () => {
    const html = renderToString(<QuoteBuilderScene />);
    expect(html).toContain('data-scene="quote-builder"');
    expect(html).not.toContain("data-reading");
    const { container } = render(<QuoteBuilderScene />);
    expect(container.querySelectorAll(".qb-bubble span").length).toBe(S.chat.ar.length);
    const rows = container.querySelectorAll(".qb-rows li");
    expect(rows.length).toBe(S.lines.length);
    expect(plain(rows[0].textContent)).toContain("تركيب مكيفات سبليت 2 طن");
    expect(plain(rows[0].textContent)).toContain("3 وحدة × 2,400 ريال");
    expect(plain(rows[0].textContent)).toContain("7,200 ريال");
    const sums = plain(container.querySelector(".qb-sums")!.textContent);
    expect(sums).toContain("11,770 ريال");
    expect(sums).toContain("1,765.50 ريال");
    expect(sums).toContain("13,535.50 ريال");
    expect(container.querySelector(".qb-words")!.textContent).toContain(S.words.ar);
    expect(container.querySelectorAll(".qb-pay li").length).toBe(3);
    expect(container.querySelector(".sc-note")!.textContent).toContain("مختلَقة");
  });

  it("opens on the sample's 30/40/30, where the seller funds part of the work, said in words", () => {
    const { container } = render(<QuoteBuilderScene />);
    expect(container.querySelector("[data-scene=quote-builder]")!.getAttribute("data-state")).toBe("funds");
    const verdict = plain(container.querySelector(".qb-verdict")!.textContent);
    expect(verdict).toContain("تموّل 5,189 ريال من جيبك");
    expect(verdict).toContain("4,060.65 ريال");
    expect(verdict).toContain("8,720 ريال");
    expect(verdict).not.toMatch(/-\s*\d/);
  });

  it("changes the payment schedule and the verdict with one chip at a time, the total staying put", () => {
    const { container, getByLabelText } = render(<QuoteBuilderScene />);
    const total = () => plain(container.querySelector(".qb-sums [data-total]")!.textContent);
    const before = total();
    fireEvent.click(getByLabelText("شروط الدفع 50 / 50"));
    expect(container.querySelectorAll(".qb-pay li").length).toBe(2);
    expect(plain(container.querySelector(".qb-verdict")!.textContent)).toContain("تموّل 2,835 ريال من جيبك");
    fireEvent.click(getByLabelText("شروط الدفع 100% مقدماً"));
    expect(container.querySelector("[data-scene=quote-builder]")!.getAttribute("data-state")).toBe("covered");
    expect(container.querySelectorAll(".qb-pay li").length).toBe(1);
    expect(plain(container.querySelector(".qb-pay")!.textContent)).toContain("13,535.50 ريال");
    expect(plain(container.querySelector(".qb-verdict")!.textContent)).toContain("الدفعة الأولى تغطي تكلفتك");
    expect(getByLabelText("شروط الدفع 100% مقدماً").getAttribute("aria-pressed")).toBe("true");
    expect(total()).toBe(before);
  });

  it("speaks English and Urdu too: the English quote from the English sample, the Urdu frame around the Arabic quote", () => {
    current.language = "en";
    const english = render(<QuoteBuilderScene />);
    expect(plain(english.container.querySelector(".qb-rows li")!.textContent)).toContain(S.lines[0].desc.en);
    expect(english.container.querySelector(".qb-words")!.textContent).toContain(S.words.en);
    expect(plain(english.container.querySelector(".qb-verdict")!.textContent)).toContain("You fund");
    english.unmount();
    current.language = "ur";
    const urdu = render(<QuoteBuilderScene />);
    expect(urdu.container.querySelector(".sc-title")!.textContent).toContain("کوٹیشن");
    expect(urdu.container.querySelector(".qb-rows li")!.textContent).toContain(S.lines[0].desc.ar);
  });
});
