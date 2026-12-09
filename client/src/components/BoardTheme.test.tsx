// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { BOARD_THEME_KEY, BoardThemeToggle, readBoardTheme, useBoardTheme, useBoardThemeOnPage } from "./BoardTheme";

function Board() {
  const [theme, setTheme] = useBoardTheme();
  return <div data-testid="board" data-board-theme={theme}><BoardThemeToggle theme={theme} onChange={setTheme} /></div>;
}
const mount = () => render(<LanguageProvider><Board /></LanguageProvider>);

afterEach(() => { cleanup(); window.localStorage.clear(); vi.restoreAllMocks(); });

describe("the board's light/dark switch", () => {
  it("starts light, turns dark on a press, and keeps the choice for the next visit", () => {
    const first = mount();
    expect(screen.getByTestId("board").getAttribute("data-board-theme")).toBe("light");
    const button = screen.getByRole("button");
    expect(button.getAttribute("aria-pressed")).toBe("false");
    act(() => { fireEvent.click(button); });
    expect(screen.getByTestId("board").getAttribute("data-board-theme")).toBe("dark");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(window.localStorage.getItem(BOARD_THEME_KEY)).toBe("dark");
    first.unmount();
    mount();
    expect(screen.getByTestId("board").getAttribute("data-board-theme")).toBe("dark");
    act(() => { fireEvent.click(screen.getByRole("button")); });
    expect(window.localStorage.getItem(BOARD_THEME_KEY)).toBe("light");
  });

  it("NEGATIVE: storage that refuses (a private window) leaves the board light and the switch still works for the visit", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
    expect(readBoardTheme()).toBe("light");
    mount();
    act(() => { fireEvent.click(screen.getByRole("button")); });
    expect(screen.getByTestId("board").getAttribute("data-board-theme")).toBe("dark");
  });

  it("NEGATIVE: an unknown stored value is read as light", () => {
    window.localStorage.setItem(BOARD_THEME_KEY, "purple");
    expect(readBoardTheme()).toBe("light");
  });
});

describe("the page takes the board's theme while the board is open", () => {
  function Page({ open }: { open: boolean }) {
    const [theme, setTheme] = useBoardTheme();
    useBoardThemeOnPage(open ? theme : "light");
    return <BoardThemeToggle theme={theme} onChange={setTheme} />;
  }
  it("marks <html> dark on the board, and clears it when the board closes", () => {
    const view = render(<LanguageProvider><Page open /></LanguageProvider>);
    expect(document.documentElement.getAttribute("data-board-theme")).toBeNull();
    act(() => { fireEvent.click(screen.getByRole("button")); });
    expect(document.documentElement.getAttribute("data-board-theme")).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    view.unmount();
    expect(document.documentElement.getAttribute("data-board-theme")).toBeNull();
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
  it("NEGATIVE: a level's own page (not the board) stays light even when dark was chosen", () => {
    window.localStorage.setItem(BOARD_THEME_KEY, "dark");
    render(<LanguageProvider><Page open={false} /></LanguageProvider>);
    expect(document.documentElement.getAttribute("data-board-theme")).toBeNull();
  });
});
