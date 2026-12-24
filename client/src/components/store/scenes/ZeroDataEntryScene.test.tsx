// @vitest-environment jsdom
import React from "react";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ZERO_DATA_ENTRY_SCENE as S } from "@shared/storeScenes/zeroDataEntry";
import { ZeroDataEntryScene } from "./ZeroDataEntryScene";

const plain = (text: string | null | undefined) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
const language = vi.hoisted(() => ({ current: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: language.current, isArabic: language.current === "ar" }) }));
afterEach(() => { cleanup(); language.current = "ar"; });
const sceneOf = (container: HTMLElement) => container.querySelector("[data-scene=zero-data-entry]")!;

describe("Zero Data Entry at work on its offer page", () => {
  it("opens still on the store's example: 1,200 + 180 = 1,380 against a stated 1,400, said in words with the 20 riyals, and says it is made up", () => {
    const { container } = render(<ZeroDataEntryScene />);
    expect(sceneOf(container).getAttribute("data-state")).toBe("flag");
    expect(sceneOf(container).hasAttribute("data-play")).toBe(false);
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("الإجمالي المكتوب يزيد 20 ريال عن المبلغ مع ضريبته");
    expect(plain(container.querySelector(".zd-checks")!.textContent)).toContain("1,200 + 180 = 1,380 ≠ 1,400");
    expect(plain(container.querySelector(".zd-checks")!.textContent)).toContain("15% × 1,200 = 180");
    expect(container.querySelector(".sc-note")!.textContent).toContain("مختلَقة");
    // the paper's total line carries the address of its cell, and that cell holds the same value
    const total = S.invoices[1].ar.lines.find(line => line.key === "total")!;
    expect(container.querySelector(".zd-paper")!.textContent).toContain(`${total.value}C${total.r}`);
    const row = container.querySelectorAll(".zd-book tbody tr")[total.r - 2];
    expect(row.querySelector("th")!.textContent).toBe(String(total.r));
    expect(row.querySelector(".zd-c")!.textContent).toBe(total.value);
    expect(row.getAttribute("data-level")).toBe("medium");
    expect(container.querySelector(".zd-bar")!.textContent).toContain("يُنزَّل بعد الاشتراك");
  });

  it("is drawn at build time without the browser (renderToString), on the same invoice", () => {
    const html = renderToString(<ZeroDataEntryScene />);
    expect(html).toContain("data-state=\"flag\"");
    expect(html).toContain(S.invoices[1].ar.workbook);
  });

  it("one chip at a time: the clean invoice, then 10% VAT with a short VAT number, the count of fields read growing to 21", () => {
    const { container, getAllByRole } = render(<ZeroDataEntryScene />);
    const chips = getAllByRole("button");
    expect(chips).toHaveLength(3);
    expect(plain(container.querySelector(".zd-control p")!.textContent)).toContain("فاتورة واحدة: 7 خانات");
    fireEvent.click(chips[0]);
    expect(sceneOf(container).getAttribute("data-state")).toBe("clean");
    expect(chips[0].getAttribute("aria-pressed")).toBe("true");
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("فاتورة سليمة");
    expect(container.querySelectorAll(".zd-checks li[data-ok]")).toHaveLength(3);
    expect(plain(container.querySelector(".zd-control p")!.textContent)).toContain("فاتورتان: 14 خانة");
    fireEvent.click(chips[2]);
    expect(sceneOf(container).getAttribute("data-state")).toBe("flag");
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("الضريبة المكتوبة أقل 150 ريال من 15% من المبلغ");
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("والرقم الضريبي 14 خانة لا 15");
    expect(plain(container.querySelector(".zd-checks")!.textContent)).toContain("15% × 3,000 = 450 ≠ 300");
    expect(plain(container.querySelector(".zd-control p")!.textContent)).toContain("3 فواتير: 21 خانة");
    expect(container.querySelectorAll(".zd-book tbody tr[data-level=medium]")).toHaveLength(3);
    // seen invoices say how they came out on their chip; going back changes no count
    expect(chips[1].getAttribute("data-seen")).toBe("flag");
    expect(chips[0].getAttribute("data-seen")).toBe("clean");
    fireEvent.click(chips[1]);
    expect(plain(container.querySelector(".zd-control p")!.textContent)).toContain("3 فواتير: 21 خانة");
  });

  it("is the same scene in English: the English file and workbook, the same figures, no bare minus", () => {
    language.current = "en";
    const { container, getAllByRole } = render(<ZeroDataEntryScene />);
    expect(container.querySelector(".zd-book table")!.getAttribute("dir")).toBe("ltr");
    expect(container.textContent).toContain(S.invoices[1].en.workbook);
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("The stated total is 20 SAR over the amount plus its VAT");
    fireEvent.click(getAllByRole("button")[2]);
    expect(plain(container.querySelector(".sc-result")!.textContent)).toContain("The stated VAT is 150 SAR short of 15% of the amount");
    expect(container.querySelector(".sc-result")!.textContent).not.toMatch(/[-−]\s?\d/);
    expect(container.querySelector(".zd-tabs")!.textContent).toBe("FieldsChecks");
  });

  it("every chip is labelled and big enough to touch, the motion is once and off for reduced motion, the stylesheet is small", () => {
    const { getAllByRole } = render(<ZeroDataEntryScene />);
    for (const chip of getAllByRole("button")) expect(chip.getAttribute("aria-label")).toMatch(/^اعرض الفاتورة \d من /);
    const css = readFileSync("client/src/components/store/scenes/zero-data-entry.css", "utf8");
    expect(css).toMatch(/min-height:5\dpx/);
    expect(css).toMatch(/prefers-reduced-motion:reduce\)\{[^}]*animation:none/);
    expect(css).not.toMatch(/infinite|backdrop-filter|url\(/);
    expect(gzipSync(css).length).toBeLessThan(4096);
    expect(readFileSync("client/src/components/store/scenes/ZeroDataEntryScene.tsx", "utf8")).not.toMatch(/#[0-9a-fA-F]{3,6}\b|rgba?\(/);
  });
});
