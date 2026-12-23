// @vitest-environment jsdom
import React from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORE_PITCHES } from "@shared/storeMarketing";
import { ProductStage } from "./ProductStage";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));

// a stand-in IntersectionObserver the test drives: each observer keeps its callback, and `show` tells every one that its element is on screen
const observers: Array<{ callback: IntersectionObserverCallback; margin: string }> = [];
const show = () => act(() => { for (const observer of [...observers]) observer.callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver); });
const id = STORE_PITCHES[0]!.id;

beforeEach(() => {
  observers.length = 0;
  vi.stubGlobal("IntersectionObserver", class { constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) { observers.push({ callback, margin: options?.rootMargin ?? "" }); } observe() {} disconnect() {} unobserve() {} takeRecords() { return []; } });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("the store card's picture, drawn only when it comes near the screen (owner 2026-12-23, speed)", () => {
  it("a card far below the screen holds an empty frame, and draws its picture once it comes within 600 px", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 5000, bottom: 5200, left: 0, right: 300, width: 300, height: 200, x: 0, y: 5000, toJSON() {} } as DOMRect);
    const { container } = render(<ProductStage id={id} compact />);
    expect(container.querySelector("figure[data-wait]")).not.toBeNull();
    expect(container.querySelector("[role=img]")).toBeNull();
    expect(observers.map(observer => observer.margin)).toContain("600px");
    show();
    expect(container.querySelector("figure[data-wait]")).toBeNull();
    expect(container.querySelector("[role=img]")).not.toBeNull();
  });

  it("a card on the first screen is drawn before the first paint, still, and moves only while the pointer is on it", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 100, bottom: 300, left: 0, right: 300, width: 300, height: 200, x: 0, y: 100, toJSON() {} } as DOMRect);
    const { container } = render(<ProductStage id={id} compact />);
    const figure = container.querySelector("[role=img]");
    expect(figure).not.toBeNull();
    expect(figure!.hasAttribute("data-still")).toBe(true); // still until someone points at it, even on screen
    show();
    expect(container.querySelector("[role=img]")!.hasAttribute("data-still")).toBe(true);
    act(() => { figure!.dispatchEvent(new Event("pointerenter")); });
    expect(container.querySelector("[role=img]")!.hasAttribute("data-still")).toBe(false);
    act(() => { figure!.dispatchEvent(new Event("pointerleave")); });
    expect(container.querySelector("[role=img]")!.hasAttribute("data-still")).toBe(true);
  });

  it("an offer's own page draws its full picture at once, whatever the screen, still on its result until the pointer is on it", () => {
    const { container } = render(<ProductStage id={id} />);
    const figure = container.querySelector("[role=img]");
    expect(figure).not.toBeNull();
    expect(figure!.hasAttribute("data-still")).toBe(true);
    act(() => { figure!.dispatchEvent(new Event("pointerenter")); });
    expect(container.querySelector("[role=img]")!.hasAttribute("data-still")).toBe(false);
  });
});
