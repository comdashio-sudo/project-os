// @vitest-environment jsdom
import React from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STORE_PITCHES } from "@shared/storeMarketing";
import { STAGES } from "@shared/storeStages";
import { ProductStage, fallbackStage, hasStage } from "./ProductStage";
import { ProductGlyph, hasGlyph } from "./ProductGlyph";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));

afterEach(() => { cleanup(); state.language = "ar"; });

// Owner's order 2026-12-23: every offer's page opens on a moving picture of its own work, as Zero Data Entry's does (LiveStage).
describe("every offer's moving picture", () => {
  it("every offer in the store has one (Zero Data Entry keeps its own LiveStage), and no picture is drawn for an offer the store does not have", () => {
    const ids = STORE_PITCHES.map(pitch => pitch.id);
    for (const id of ids) expect(hasStage(id), id).toBe(true);
    for (const id of Object.keys(STAGES)) expect(ids, id).toContain(id);
  });

  it("each one says it is a made-up example in both languages, and none shows an amount with a currency", () => {
    for (const id of [...Object.keys(STAGES), ...STORE_PITCHES.map(pitch => pitch.id).filter(id => id !== "ZERO_DATA_ENTRY")]) {
      for (const language of ["ar", "en"] as const) {
        state.language = language;
        const { container } = render(<ProductStage id={id} />);
        const figure = container.querySelector("figure[data-stage]") as HTMLElement;
        expect(figure, id).toBeTruthy();
        expect(figure.getAttribute("role")).toBe("img");
        expect(figure.getAttribute("aria-label")?.length, id).toBeGreaterThan(10);
        expect(figure.querySelector("figcaption")?.textContent, id).toMatch(language === "ar" ? /بيانات مختلقة/ : /made-up data/);
        expect(figure.textContent, id).not.toMatch(/\d\s*(ر\.\s?س|SAR|ريال|riyal)/i);
        cleanup();
      }
    }
  });

  it("with no motion it shows the finished picture: every figure in and the verdict out", () => {
    const { container } = render(<ProductStage id="TSL-MONEY" />);
    expect(container.querySelectorAll(".sl-row[data-in]").length).toBe(3);
    expect(container.querySelector(".ps-verdict[data-in]")?.textContent).toContain("راجع البندين");
    expect(container.querySelectorAll(".sl-row[data-tone=bad]").length).toBe(2);
  });

  it("the weighted progress it draws adds up from the weights it shows", () => {
    // 15% × 100% + 35% × 80% + 20% × 40% + 30% × 0% = 51%
    const spec = STAGES["TSL-ITP"]!;
    const weights = spec.paper!.lines.map(line => Number(line.value.replace("%", "")));
    const done = spec.bars!.map(bar => bar.value);
    expect(weights.reduce((sum, weight, index) => sum + (weight * done[index]!) / 100, 0)).toBe(51);
    expect(spec.kpis![0]!.value).toBe("51%");
  });

  it("a product that is not on sale says so in its own picture", () => {
    const { container } = render(<ProductStage id="FOLLOW_UP_WHATSAPP" />);
    expect(container.textContent).toContain("قيد البناء");
  });

  it("an offer without a picture of its own yet gets one drawn from its own words", () => {
    const pitch = STORE_PITCHES.find(candidate => candidate.id === "TSL-DAILY")!;
    const spec = fallbackStage(pitch);
    expect(spec.nodes).toEqual(pitch.how.slice(0, 3));
    expect(spec.rows!.map(row => row.label)).toEqual(pitch.outputs.slice(0, 3));
    expect(spec.verdict.text).toEqual(pitch.solution);
  });

  it("an unknown offer draws nothing", () => {
    const { container } = render(<ProductStage id="NOTHING" />);
    expect(container.innerHTML).toBe("");
  });

  // Owner 2026-12-23 10:03 «كل المنتجات تشبه بعضها فقط فرق كتابه»
  it("every offer in the store has its own mark, and no two offers share one", () => {
    const marks = new Map<string, string>();
    for (const pitch of STORE_PITCHES) {
      expect(hasGlyph(pitch.id), pitch.id).toBe(true);
      const { container } = render(<ProductGlyph id={pitch.id} />);
      const shape = container.querySelector("svg")!.innerHTML;
      expect(marks.get(shape), `${pitch.id} shares its mark with ${marks.get(shape)}`).toBeUndefined();
      marks.set(shape, pitch.id);
      cleanup();
    }
  });

  it("no kind of picture is drawn for more than three offers that have their own", () => {
    const counts = new Map<string, number>();
    for (const spec of Object.values(STAGES)) { const key = `${spec.kind}:${spec.look ?? ""}`; counts.set(key, (counts.get(key) ?? 0) + 1); }
    for (const [key, count] of Array.from(counts)) expect(count, key).toBeLessThanOrEqual(3);
  });

  it("while the walk-through replays, no figure turns into a dash and no bar empties", () => {
    vi.useFakeTimers();
    const before = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      for (const id of ["TSL-CONTROL", "TSL-DAILY", "PROJECT", "PMO", "POWER_BI", "P6_SMALL", "ZERO_DATA_ENTRY"]) {
        const { container } = render(<ProductStage id={id} />);
        const chips = container.querySelectorAll(".ps-heat b").length;
        for (let tick = 0; tick < 24; tick += 1) {
          act(() => { vi.advanceTimersByTime(750); });
          const win = container.querySelector(".ps-win")!;
          expect(win.textContent, `${id} tick ${tick}`).not.toContain("—");
          expect(win.innerHTML, `${id} tick ${tick}`).not.toMatch(/(width|height): 0%/);
          expect(container.querySelectorAll(".ps-heat b").length, `${id} tick ${tick} heat chips stay`).toBe(chips);
        }
        cleanup();
      }
    } finally {
      window.matchMedia = before;
      vi.useRealTimers();
    }
  });

  it("the first frame is the finished result: no empty figure while the walk-through has not started", () => {
    for (const id of ["TSL-CONTROL", "TSL-DAILY", "PROJECT", "PMO", "POWER_BI", "TSL-VALUATIONS"]) {
      for (const compact of [false, true]) {
        const { container } = render(<ProductStage id={id} compact={compact} />);
        expect(container.querySelector(".ps-win")!.textContent, `${id} ${compact}`).not.toContain("—");
        expect(container.querySelector(".ps-verdict[data-in]"), `${id} ${compact}`).toBeTruthy();
        cleanup();
      }
    }
  });
});

// Owner 2026-12-23 («الموقع ميت»): a row or a message the walk-through has not reached yet stays in place, faint, so the window is never empty.
describe("rows and messages wait faint, not hidden", () => {
  it("the stage's own rule keeps unreached rows and messages visible", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(`${process.cwd()}/client/src/components/store/productStage.css`, "utf8");
    const rule = css.match(/\.ps-stage \.sl-row,\.ps-stage \.ps-bubble\{opacity:([\d.]+);transform:none\}/);
    expect(rule, "faint rule present").toBeTruthy();
    expect(Number(rule![1])).toBeGreaterThanOrEqual(0.3);
    expect(css).toContain(".ps-stage .sl-row[data-in],.ps-stage .ps-bubble[data-in]{opacity:1}");
  });

  it("the document employee's ledger keeps its rows faint too", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(`${process.cwd()}/client/src/components/store/liveShift.css`, "utf8");
    const rule = css.match(/\.sl-ledger \.sl-row\{opacity:([\d.]+);transform:none\}/);
    expect(rule, "faint ledger rule present").toBeTruthy();
    expect(Number(rule![1])).toBeGreaterThanOrEqual(0.3);
    expect(css).toContain(".sl-ledger .sl-row[data-in]{opacity:1}");
  });
});

// Live measure of 2026-12-24: the store's title jumped (0.279 on a computer) because two rules of equal weight in two stylesheets gave it two sizes, and
// the risk simulator's buttons jumped (0.145 on a phone) because the page was painted before its picture arrived.
describe("the first screen stays still while the page arrives", () => {
  it("one stylesheet alone sizes the store's title", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(`${process.cwd()}/client/src/components/store/storeWindow.css`, "utf8");
    expect(css.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/\.sl-h1/); // rules only, not the comments
  });

  it("on a phone the action stands above the picture, and what stands below the picture waits for it, only where there is one", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(`${process.cwd()}/client/src/pages/productPage.css`, "utf8");
    expect(css).toContain(".pd-hero[data-stage] .pd-hero-text:last-child>:is(.pd-facts,.sl-fine){visibility:hidden}");
    const order = (part: string) => Number(css.match(new RegExp(`${part.replace(/[.>:()*]/g, "\\$&")}\\{order:(\\d)`))?.[1]);
    expect(order(".pd-hero-text>.pd-price")).toBeLessThan(order(".pd-hero-text>.sl-ctas"));
    expect(order(".pd-hero-text>.sl-ctas")).toBeLessThan(order(".pd-hero>.sl-wrap>:not(.pd-hero-text)"));
    const page = readFileSync(`${process.cwd()}/client/src/pages/ProductDetail.tsx`, "utf8");
    expect(page).toContain('data-stage={hasScene(offer.id) || hasStage(offer.id) ? "" : undefined}');
  });
});
