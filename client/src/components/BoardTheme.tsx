import React from "react";
import { Moon, Sun } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";

// owner's order 09-12 19:59: the project board's own light/dark switch. The choice is kept in this browser (a light per-viewer convenience, not an account
// setting); storage can be missing or refuse (private windows), so every read and write is guarded and the board falls back to light.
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

/** While the board is open in dark, the whole page (the frame, its menus and dialogs, which their libraries draw into <body>) takes the board's tokens. */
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

export function BoardThemeToggle({ theme, onChange }: { theme: BoardTheme; onChange: (next: BoardTheme) => void }) {
  const { language } = useLanguage();
  const dark = theme === "dark";
  const t = pickLanguage(language, {
    ar: "الوضع الداكن",
    en: "Dark mode",
    ur: "ڈارک موڈ",
  });
  return (
    <button type="button" aria-pressed={dark} data-board-theme-toggle={theme} onClick={() => onChange(dark ? "light" : "dark")}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted print:hidden">
      {dark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
      <span>{t}</span>
    </button>
  );
}
