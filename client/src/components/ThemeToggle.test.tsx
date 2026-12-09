// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AccountLanguageProvider } from "@/contexts/accountLanguage";
import { AppShell, DirectionProvider } from "@/components/ds";
import { BOARD_THEME_KEY, readBoardTheme, useBoardTheme, useBoardThemeOnPage } from "./BoardTheme";

// owner's order 09-12 22:11: the light/dark switch sits in the top bar beside the language switch — a moon in light, a sun in dark, a spoken name
// that says what it does — and the choice is kept in this browser. The frame is wired as ProductShell wires it.
beforeAll(() => {
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false);
  Element.prototype.setPointerCapture = Element.prototype.setPointerCapture ?? (() => undefined);
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture ?? (() => undefined);
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => undefined);
  window.matchMedia = window.matchMedia ?? ((query: string) => ({ matches: false, media: query, onchange: null, addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }) as MediaQueryList);
});
afterEach(() => { cleanup(); window.localStorage.clear(); vi.restoreAllMocks(); document.documentElement.removeAttribute("data-board-theme"); document.documentElement.classList.remove("dark"); });

function Frame() {
  const [theme, setTheme] = useBoardTheme();
  useBoardThemeOnPage(theme);
  return (
    <DirectionProvider direction="a">
      <AppShell nav={[]} activeId="" companies={[]} company="" onCompany={() => {}} projects={[]} project="" onProject={() => {}} breadcrumbs={[]} user={{ name: "مستخدم مختلق", email: "user@example.test" }} mode={theme} onModeChange={setTheme}>
        <p>محتوى</p>
      </AppShell>
    </DirectionProvider>
  );
}
const mount = () => render(<LanguageProvider><Frame /></LanguageProvider>);
const toggle = () => document.querySelector<HTMLButtonElement>("header [data-theme-toggle]")!;

describe("the top bar's light/dark switch", () => {
  it("sits in the top bar right before the language switch, 44px, with a moon and a spoken name in light", () => {
    window.localStorage.setItem("project-os-language", "ar");
    mount();
    const button = toggle();
    expect(button).not.toBeNull();
    expect(button.getAttribute("data-theme-toggle")).toBe("light");
    expect(button.getAttribute("aria-label")).toBe("التبديل إلى الوضع الداكن");
    expect(button.className).toContain("h-11 w-11");
    expect(button.querySelector("svg")?.getAttribute("class")).toContain("lucide-moon");
    const language = screen.getByRole("button", { name: "اللغة" });
    expect(button.nextElementSibling).toBe(language);
  });

  it("turns the page dark on a press (a sun, the other spoken name), keeps the choice, and the next visit opens dark", () => {
    window.localStorage.setItem("project-os-language", "ar");
    const first = mount();
    act(() => { fireEvent.click(toggle()); });
    expect(document.documentElement.getAttribute("data-board-theme")).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(toggle().getAttribute("aria-label")).toBe("التبديل إلى الوضع الفاتح");
    expect(toggle().querySelector("svg")?.getAttribute("class")).toContain("lucide-sun");
    expect(window.localStorage.getItem(BOARD_THEME_KEY)).toBe("dark");
    first.unmount();
    expect(document.documentElement.getAttribute("data-board-theme")).toBeNull();
    mount();
    expect(document.documentElement.getAttribute("data-board-theme")).toBe("dark");
    act(() => { fireEvent.click(toggle()); });
    expect(document.documentElement.getAttribute("data-board-theme")).toBeNull();
    expect(window.localStorage.getItem(BOARD_THEME_KEY)).toBe("light");
  });

  it("speaks in the reader's language (English)", () => {
    window.localStorage.setItem("project-os-language", "en");
    mount();
    expect(toggle().getAttribute("aria-label")).toBe("Switch to dark mode");
  });

  it("NEGATIVE: storage that refuses (a private window) opens light and the switch still works for the visit", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
    expect(readBoardTheme()).toBe("light");
    mount();
    act(() => { fireEvent.click(toggle()); });
    expect(document.documentElement.getAttribute("data-board-theme")).toBe("dark");
  });

  it("NEGATIVE: an unknown stored value is read as light; the account menu no longer carries a second switch", async () => {
    window.localStorage.setItem(BOARD_THEME_KEY, "purple");
    expect(readBoardTheme()).toBe("light");
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const shell = readFileSync(resolve(import.meta.dirname, "./ds/AppShell.tsx"), "utf8");
    expect(shell.match(/onModeChange\?\.\(/g)?.length).toBe(1);
    const board = readFileSync(resolve(import.meta.dirname, "../pages/ProjectControls.tsx"), "utf8");
    expect(board).not.toMatch(/BoardThemeToggle|data-board-theme-bar/);
  });
});

describe("the top bar's language switch keeps the choice on the account", () => {
  it("choosing English saves it on the signed-in account, so a reload does not bring the account's older language back", async () => {
    window.localStorage.setItem("project-os-language", "ar");
    const save = vi.fn();
    render(<LanguageProvider><AccountLanguageProvider value={{ signedIn: true, save }}><Frame /></AccountLanguageProvider></LanguageProvider>);
    const trigger = screen.getByRole("button", { name: "اللغة" });
    const user = userEvent.setup();
    await user.click(trigger);
    await user.click(await screen.findByRole("menuitem", { name: "English" }));
    expect(save).toHaveBeenCalledWith("en");
    expect(window.localStorage.getItem("project-os-language")).toBe("en");
  });
});
