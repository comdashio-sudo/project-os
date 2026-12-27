// @vitest-environment jsdom
import React from "react";
import { renderToString } from "react-dom/server";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INSTANT_DASHBOARD_SCENE } from "@shared/storeScenes/instantDashboard";
import { InstantDashboardScene } from "./InstantDashboardScene";

const plain = (text: string | null | undefined) => (text ?? "").replace(/[\u2066-\u2069]/g, "");
const language = vi.hoisted(() => ({ current: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: language.current, isArabic: language.current === "ar" }) }));
afterEach(() => { cleanup(); language.current = "ar"; });
const S = INSTANT_DASHBOARD_SCENE.ar;

describe("Instant Dashboard at work on its offer page", () => {
  it("opens still, grouped by month: the file's real rows, what was read in them, and the dashboard built from them, as a sample", () => {
    const { container } = render(<InstantDashboardScene />);
    const scene = container.querySelector("[data-scene=instant-dashboard]")!;
    expect(scene.getAttribute("data-by")).toBe("month");
    expect(scene.hasAttribute("data-moved")).toBe(false);
    // the rows of the file, with their own line numbers
    const lines = Array.from(container.querySelectorAll(".sc-id-line")).map(cell => Number(cell.textContent));
    expect(lines).toEqual(S.sheet.map(row => row.line));
    const tags = plain(container.querySelector(".sc-id-sheet")!.textContent);
    expect(tags).toContain(`قرأته ${S.sheet[2].read}`);
    expect(tags).toContain("مبلغ مكتوب نصاً ← قرأته 722 ريال");
    expect(tags).toContain("حسبته 57 × 19 = 1,083 ريال");
    expect(tags).toContain("استبعدته كي لا يُحسب مرتين");
    expect(plain(container.querySelector("[data-account=messy]")!.textContent)).toBe("الملف الفوضوي: 624 صفاً في الملف = 601 محسوبة + 23 متروكة");
    expect(plain(container.querySelector("[data-account=tidy]")!.textContent)).toBe("المتروكة: عناوين وإجماليات. والمثال المرتب في الأداة يحمل المبيعات نفسها: 602 صفاً في الملف = 601 محسوبة + 1 متروكة.");
    // the three figures
    const kpis = plain(container.querySelector(".sc-id-kpis")!.textContent);
    expect(kpis).toContain("857,280 ريال");
    expect(kpis).toContain("أعلى بـ3.4%");
    expect(kpis).toContain("سبتمبر – نوفمبر 2026");
    expect(kpis).toContain("أعلى شهر");
    expect(kpis).toContain("منها فاتورة واحدة بـ18,360 ريال من «فندق المثال»");
    // the chart: one bar a month, the growth's months marked, the running month marked as not complete
    const bars = Array.from(container.querySelectorAll(".sc-id-cols i"));
    expect(bars).toHaveLength(S.months.length);
    expect(bars.filter(bar => bar.getAttribute("data-tone") === "cur")).toHaveLength(3);
    expect(bars.filter(bar => bar.getAttribute("data-tone") === "prev")).toHaveLength(3);
    expect(bars[bars.length - 1].getAttribute("data-tone")).toBe("partial");
    expect(plain(container.querySelector(".sc-id-legend")!.textContent)).toContain("161,247 ريال");
    expect(container.querySelector(".sc-note")!.textContent).toContain("مختلَق");
    // the file's date column feeds the monthly chart
    expect(container.querySelector("th[data-col=date]")).toBeTruthy();
  });

  it("regroups the chart by branch and by product with one touch, and the best figure follows", () => {
    const { container, getByLabelText } = render(<InstantDashboardScene />);
    const scene = container.querySelector("[data-scene=instant-dashboard]")!;
    fireEvent.click(getByLabelText("اجمع الرسم حسب الفرع"));
    expect(scene.getAttribute("data-by")).toBe("branch");
    expect(getByLabelText("اجمع الرسم حسب الفرع").getAttribute("aria-pressed")).toBe("true");
    let rows = Array.from(container.querySelectorAll(".sc-id-rank li"));
    expect(rows).toHaveLength(S.branch.length);
    expect(plain(rows[0].textContent)).toBe(`${S.branch[0].key}337,405 ريال`);
    expect(plain(container.querySelector(".sc-id-best")!.textContent)).toContain("أعلى فرع");
    expect(plain(container.querySelector(".sc-id-best")!.textContent)).toContain("39% من المبيعات");
    fireEvent.click(getByLabelText("اجمع الرسم حسب المنتج"));
    rows = Array.from(container.querySelectorAll(".sc-id-rank li"));
    expect(rows).toHaveLength(S.product.length);
    expect(plain(container.querySelector(".sc-id-best")!.textContent)).toContain(S.product[0].key);
    fireEvent.click(getByLabelText("اجمع الرسم حسب الشهر"));
    expect(container.querySelectorAll(".sc-id-cols i")).toHaveLength(S.months.length);
  });

  it("draws at build time without the browser, and reads in English and Urdu too", () => {
    expect(renderToString(<InstantDashboardScene />)).toContain('data-by="month"');
    language.current = "en";
    const en = render(<InstantDashboardScene />);
    expect(plain(en.container.querySelector(".sc-id-kpis")!.textContent)).toContain("Up 3.4%");
    expect(plain(en.container.querySelector(".sc-id-kpis")!.textContent)).toContain(INSTANT_DASHBOARD_SCENE.en.growth.label);
    expect(en.container.textContent).toContain("Example Cafés");
    cleanup();
    language.current = "ur";
    const ur = render(<InstantDashboardScene />);
    expect(plain(ur.container.querySelector(".sc-id-kpis")!.textContent)).toContain("3.4% زیادہ");
    expect(ur.container.textContent).toContain(S.place);
    expect(ur.getByLabelText("چارٹ کو برانچ کے حساب سے جوڑیں")).toBeTruthy();
  });
});
