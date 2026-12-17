/** @vitest-environment jsdom */
import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { announceNewRelease } from "@/lib/chunkReload";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isRtl: true, isArabic: true }) }));
import { ReleaseNotice, notePageShowedReleaseMessage } from "./ReleaseNotice";

// Q-84: the app-level notice of a new release — stays until closed, never reloads by itself, and is not a second copy of a page's own message.
const reload = vi.fn();
beforeEach(() => { vi.useFakeTimers(); reload.mockReset(); Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, reload } }); notePageShowedReleaseMessage(0); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("ReleaseNotice (Q-84)", () => {
  it("a failed preload shows the message with its code; it stays (no reload) until the person closes it", () => {
    render(<ReleaseNotice />);
    act(() => { announceNewRelease(); vi.advanceTimersByTime(700); });
    const notice = document.querySelector("[data-release-notice]") as HTMLElement;
    expect(notice.textContent).toContain("صدرت نسخة جديدة من المنصة");
    expect(notice.querySelector("[data-failure-code]")?.textContent).toMatch(/^R-[A-Z0-9]{5}$/);
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(document.querySelector("[data-release-notice]")).not.toBeNull();
    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(document.querySelector("[data-release-close]") as HTMLElement);
    expect(document.querySelector("[data-release-notice]")).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });
  it("NEGATIVE: when the page's own boundary already shows the message, the app-level notice stays quiet (one message, one code)", () => {
    render(<ReleaseNotice />);
    act(() => { announceNewRelease(); notePageShowedReleaseMessage(); vi.advanceTimersByTime(700); });
    expect(document.querySelector("[data-release-notice]")).toBeNull();
  });
});
