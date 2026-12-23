// @vitest-environment jsdom
// The cookie that lets the CDN serve the store's drawn pages in the visitor's language: written with every choice, read when nothing is stored.
import React from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider, useLanguage } from "@/contexts/LanguageContext";
import { LANGUAGE_COOKIE, LANGUAGE_STORAGE_KEY, languageFromCookie } from "./language";

const clear = () => { document.cookie = `${LANGUAGE_COOKIE}=; max-age=0; path=/`; localStorage.clear(); };
let api: ReturnType<typeof useLanguage> | null = null;
const Probe = () => { api = useLanguage(); return <p data-language={api.language} />; };

describe("the language cookie the CDN reads", () => {
  afterEach(() => { cleanup(); clear(); api = null; });

  it("is written with the choice and read back", () => {
    render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(languageFromCookie()).toBeNull();
    act(() => api!.setLanguage("en"));
    expect(languageFromCookie()).toBe("en");
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("en");
  });

  it("gives the language when this browser stored none, as after a choice on a drawn page with storage blocked", () => {
    document.cookie = `${LANGUAGE_COOKIE}=ur; path=/`;
    const { container } = render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(container.querySelector("[data-language]")!.getAttribute("data-language")).toBe("ur");
  });

  it("is added for a device that chose before the cookie existed", () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
    render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(languageFromCookie()).toBe("en");
  });

  it("opens in Arabic when nothing says otherwise, and ignores a value that is no language", () => {
    document.cookie = `${LANGUAGE_COOKIE}=fr; path=/`;
    const { container } = render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(container.querySelector("[data-language]")!.getAttribute("data-language")).toBe("ar");
  });
});
