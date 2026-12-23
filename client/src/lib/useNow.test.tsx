// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useNow } from "./useNow";

const setVisibility = (state: "visible" | "hidden") => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state }); document.dispatchEvent(new Event("visibilitychange")); };

describe("useNow: a page's clock stops while the tab is hidden", () => {
  afterEach(() => { vi.useRealTimers(); setVisibility("visible"); });
  it("ticks while visible, does not wake up while hidden, and shows the real time the moment the tab is back", () => {
    vi.useFakeTimers(); vi.setSystemTime(0);
    let renders = 0; let seen = 0;
    const Clock = () => { seen = useNow(1000); renders += 1; return null; };
    render(<Clock />);
    act(() => { vi.advanceTimersByTime(3000); });
    expect(seen).toBe(3000);
    act(() => { setVisibility("hidden"); });
    const before = renders;
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(renders).toBe(before); // nothing ran while hidden
    act(() => { setVisibility("visible"); });
    expect(seen).toBe(63_000);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(seen).toBe(64_000);
  });
});
