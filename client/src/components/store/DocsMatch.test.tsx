// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DOCS_MATCH } from "@shared/storeDocsMatch";
import { BeforeAfter } from "./BeforeAfter";

const lang = vi.hoisted(() => ({ current: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: lang.current, isArabic: lang.current === "ar" }) }));
afterEach(() => { cleanup(); lang.current = "ar"; });

describe("the before/after of documents to Excel", () => {
  it("is the ledger of the page's own sample, not a picture of another one", () => {
    const { container } = render(<BeforeAfter id="documents" />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).not.toContain("645");
    expect(container.querySelectorAll(".dm-papers li")).toHaveLength(11);
    expect(container.querySelectorAll(".dm-papers li[data-copy]")).toHaveLength(1);
    const rows = Array.from(container.querySelectorAll(".dm-ledger tbody tr:not(.dm-set)"));
    expect(rows.map(row => row.querySelector("td")!.textContent!.slice(0, 4))).toEqual(DOCS_MATCH.map(item => `${item.note}`));
    expect(Array.from(container.querySelectorAll("td[data-gap]")).every(cell => cell.getAttribute("data-gap") === "0")).toBe(true);
    expect(container.querySelector(".dm-ledger tfoot")!.textContent).toContain("106,476.50");
    expect(container.querySelector(".dm-set")!.textContent).toContain("الصفحة 8 نسخة ثانية من السند 4046");
    expect(container.textContent).toContain("5 أسئلة");
    expect(container.textContent).toContain("10 صفوف"); expect(container.textContent).toContain("12 صفاً"); expect(container.textContent).toContain("100 صف"); expect(container.textContent).not.toMatch(/1[12] صفوف|100 صفوف/);
    expect(container.textContent).toContain("مختلق");
  });
  it("stands whole with no script timing, so a drawn page shows every note", () => {
    const { container } = render(<BeforeAfter id="documents" />);
    expect(container.querySelector(".dm")!.getAttribute("data-phase")).not.toBe("wait");
  });
  it("speaks Urdu to Urdu readers and English to English readers", () => {
    lang.current = "ur";
    let view = render(<BeforeAfter id="documents" />);
    expect(view.container.querySelector("h2")!.textContent).toBe("پہلے اور بعد: ہر رسید اپنے چھپے ہوئے کل سے ملتی ہے");
    expect(view.container.textContent).not.toMatch(/السند|الصفحة|نقلناه/);
    cleanup();
    lang.current = "en";
    view = render(<BeforeAfter id="documents" />);
    expect(view.container.querySelector("thead")!.textContent).toBe("NoteRowsWe copiedPrintedGap");
  });
  it("leaves the dashboard picture as it was", () => {
    const { container } = render(<BeforeAfter id="dashboard" />);
    expect(container.querySelector("img")!.getAttribute("src")).toBe("/store/samples/before-after/dashboard-ar.webp");
  });
});
