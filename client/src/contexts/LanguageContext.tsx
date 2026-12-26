import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { isLanguage, isRtlLanguage, LANGUAGE_STORAGE_KEY, type Language } from "@/lib/language";
import { loadStoreUrdu, storeUrduReady } from "@shared/storeUrdu";
import { OptionalLanguageContext } from "./optionalLanguage";

export type { Language } from "@/lib/language";
type LanguageContextValue = {
  language: Language;
  /** True only for Arabic. The older screens choose between Arabic and English with it, so Urdu falls back to English there (listed as open in docs/TRANSLATION_REVIEW.md). */
  isArabic: boolean;
  /** True for Arabic and Urdu: the page and the screens lay out right to left. */
  isRtl: boolean;
  /** Changes the language on this device at once and keeps it in this browser. The copy on the person's account is saved by the switch (LanguageToggle). */
  setLanguage: (language: Language) => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);
/** The language a ?lang= link opened this tab's visit in (sessionStorage). */
export const VISIT_LANGUAGE_KEY = "project-os-visit-language";

/** `drawnIn`: the language a page is drawn in at build time (client/src/ssr/storeEntry.tsx), where there is no address and no stored choice to read. */
export function LanguageProvider({ children, drawnIn }: { children: React.ReactNode; drawnIn?: Language }) {
  const [language, setLanguageState] = useState<Language>(() => {
    if (drawnIn) return drawnIn;
    const requested = new URLSearchParams(window.location.search).get("lang");
    // a link that names a language (a search result in English or Urdu, a shared ?lang= link) holds for the rest of the visit in this tab, so a reload or
    // the next page opened from it stays in that language (coordinator, 2026-12-24); it is not the device's choice, so nothing goes into localStorage
    if (isLanguage(requested)) { try { sessionStorage.setItem(VISIT_LANGUAGE_KEY, requested); } catch { /* storage blocked */ } return requested; }
    try { const visit = sessionStorage.getItem(VISIT_LANGUAGE_KEY); if (isLanguage(visit)) return visit; } catch { /* storage blocked */ }
    // Arabic unless this browser has chosen another language: the product is Arabic-first, so a first visit (nothing stored) opens in Arabic.
    try {
      const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      return isLanguage(stored) ? stored : "ar";
    } catch { return "ar"; }
  });
  // The device's copy is written when a choice is made (here, or the account's choice arriving on sign-in), never on opening: so what is stored is always a
  // choice, and LanguageAccountSync can tell a device that chose a language from one that never did.
  const setLanguage = useCallback((next: Language) => {
    // the store's Urdu words are kept out of the first load (shared/storeUrdu.ts): turning to Urdu waits for them, so no store text shows in English
    const turn = () => setLanguageState(next);
    if (next === "ur" && !storeUrduReady()) void loadStoreUrdu().then(turn, turn); else turn();
    try { sessionStorage.removeItem(VISIT_LANGUAGE_KEY); } catch { /* storage blocked */ }
    try { localStorage.setItem(LANGUAGE_STORAGE_KEY, next); } catch { /* storage blocked: the choice lasts for this visit only */ }
  }, []);
  const isArabic = language === "ar";
  const isRtl = isRtlLanguage(language);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = isRtl ? "rtl" : "ltr";
  }, [isRtl, language]);
  const value = useMemo(() => ({ language, isArabic, isRtl, setLanguage }), [isArabic, isRtl, language, setLanguage]);
  return <LanguageContext.Provider value={value}><OptionalLanguageContext.Provider value={language}>{children}</OptionalLanguageContext.Provider></LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}
