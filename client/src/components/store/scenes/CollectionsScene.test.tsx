// @vitest-environment jsdom
import React from "react";
import { renderToString } from "react-dom/server";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { COLLECTIONS_SCENE as S } from "@shared/storeScenes/collections";
import { CollectionsScene, shelfAt } from "./CollectionsScene";

const plain = (text: string | null | undefined) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
const current = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: current.language, isArabic: current.language === "ar" }) }));
afterEach(() => { cleanup(); current.language = "ar"; });

describe("the Collections Agent at work on its offer page", () => {
  it("opens still on today: the late money in words, who to chase first, the drafted WhatsApp and a sample note", () => {
    const { container } = render(<CollectionsScene />);
    const scene = container.querySelector("[data-scene=collections]")!;
    expect(scene.getAttribute("data-day")).toBe("0");
    const result = plain(container.querySelector(".sc-result")!.textContent);
    expect(result).toContain("74,352.50 ريال متأخرة");
    expect(result).toContain("ابدأ بمؤسسة الأفق للمقاولات: متأخرة 31 يوماً");
    expect(result).toContain("54,165 ريال لم يحن موعدها");
    expect(container.querySelector("[data-debtor=ufuq]")!.hasAttribute("data-first")).toBe(true);
    expect(container.querySelector(".co-bubble")!.textContent).toBe(S.days[0].draft.ar);
    expect(plain(container.querySelector(".co-cells")!.textContent)).toContain("22/11/2026");
    expect(plain(container.querySelector(".co-why")!.textContent)).toContain("حازم لأن أقدم فاتورة متأخرة 31 يوماً");
    expect(plain(container.querySelector(".co-why")!.textContent)).toContain("آخر تذكير ودّي في 2026-12-17، والتذكير الحازم يتكرر كل 5 أيام");
    expect(plain(container.querySelector(".co-why")!.textContent)).toContain("تُرك 3 أسطر");
    expect(plain(result)).toContain("تذكير واحد على لوحة اليوم");
    expect(container.querySelector(".sc-note")!.textContent).toContain("مختلَق");
    // one marker per invoice the sheet gave, the late ones carrying their days
    expect(container.querySelectorAll(".co-track i").length).toBe(S.days[0].lanes.reduce((n, one) => n + one.items.length, 0));
    expect(container.querySelector("[data-debtor=ufuq] .co-track i[data-late]")!.textContent).toBe("31");
  });

  it("moves today a week on with one touch: more money late, Al Nukhba to its final reminder, and back", () => {
    const { container, getByText } = render(<CollectionsScene />);
    fireEvent.click(getByText("بعد أسبوع"));
    expect(container.querySelector("[data-scene=collections]")!.getAttribute("data-day")).toBe("7");
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("95,052.50 ريال متأخرة");
    expect(container.querySelector("[data-debtor=nukhba]")!.getAttribute("data-stage")).toBe("final");
    expect(container.querySelector("[data-debtor=waha]")!.getAttribute("data-stage")).toBe("polite");
    expect(getByText("بعد أسبوع").getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelector(".co-bubble")!.textContent).toContain("(38 يوماً)");
    fireEvent.click(getByText("بعد أسبوعين"));
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("103,677.50 ريال متأخرة");
    fireEvent.click(getByText("اليوم"));
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("74,352.50 ريال متأخرة");
  });

  it("is drawn at build time with no window, and speaks English and Urdu as fully as Arabic", () => {
    expect(renderToString(<CollectionsScene />)).toContain("data-scene=\"collections\"");
    current.language = "en";
    const en = render(<CollectionsScene />).container;
    expect(plain(en.querySelector(".sc-result")!.textContent)).toContain("Start with Al Ufuq Contracting Est.: 31 days late");
    expect(en.querySelector(".co-bubble")!.textContent).toBe(S.days[0].draft.en);
    expect(en.querySelector(".co-bubble")!.getAttribute("dir")).toBe("ltr");
    cleanup();
    current.language = "ur";
    const ur = render(<CollectionsScene />).container;
    expect(plain(ur.querySelector(".sc-result")!.textContent)).toContain("31 دن کی تاخیر");
    expect(ur.textContent).not.toMatch(/Start with|overdue|reminder/);
  });

  it("puts each invoice in its own band of days late", () => {
    expect(shelfAt("not_due", -30)).toBe(3);
    expect(shelfAt("d1_30", 30)).toBe(40);
    expect(shelfAt("d31_60", 31)).toBeCloseTo(40.67, 1);
    expect(shelfAt("d90_plus", 400)).toBe(97);
  });
});
