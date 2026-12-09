import React from "react";

// owner's orders 09-12 19:59 and 22:11: Dashio's light/dark choice — switched from the top bar (AppShell, beside the language switch) and applied to every
// screen in the frame. It is kept in this browser (a light per-viewer convenience, not an account setting; the key is the one the board's first switch
// used, so a choice already made stays); storage can be missing or refuse (private windows), so every read and write is guarded and it falls back to light.
export type BoardTheme = "light" | "dark";
export const BOARD_THEME_KEY = "dashio.board.theme";

export function readBoardTheme(): BoardTheme {
  try { return window.localStorage.getItem(BOARD_THEME_KEY) === "dark" ? "dark" : "light"; } catch { return "light"; }
}

export function useBoardTheme(): [BoardTheme, (next: BoardTheme) => void] {
  const [theme, setTheme] = React.useState<BoardTheme>(readBoardTheme);
  const choose = React.useCallback((next: BoardTheme) => {
    setTheme(next);
    try { window.localStorage.setItem(BOARD_THEME_KEY, next); } catch { /* not kept: the choice lasts for this visit */ }
  }, []);
  return [theme, choose];
}

/** In dark, the whole page (the frame, its menus and dialogs, which their libraries draw into <body>) takes the purple tokens (index.css). */
export function useBoardThemeOnPage(theme: BoardTheme) {
  React.useEffect(() => {
    if (theme !== "dark") return;
    const root = document.documentElement;
    const hadDark = root.classList.contains("dark");
    root.setAttribute("data-board-theme", "dark");
    root.classList.add("dark");
    return () => { root.removeAttribute("data-board-theme"); if (!hadDark) root.classList.remove("dark"); };
  }, [theme]);
}
