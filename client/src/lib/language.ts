// The three interface languages (the list itself lives in shared/interfaceLanguages.ts, next to the server's check). Arabic is the default.
// Arabic and Urdu are written right to left, English left to right.
// Text is chosen with `pickLanguage(language, { ar, en, ur })`: the type checker requires the same keys in all three objects, and
// client/src/lib/translationKeys.test.tsx reads every such dictionary and fails when a key is missing in any language.
import { INTERFACE_LANGUAGES, type InterfaceLanguage } from "@shared/interfaceLanguages";

export const LANGUAGES = INTERFACE_LANGUAGES;
export type Language = InterfaceLanguage;

/** The key under which the choice is kept in this browser. It is the device's copy of the choice: a signed-in person's choice is also kept on the
 *  account (server/userLanguage.ts), and the account wins when the person signs in; this copy is what the device falls back to when the account cannot be reached. */
export const LANGUAGE_STORAGE_KEY = "project-os-language";

/** The cookie that tells the CDN which language to serve the store's drawn pages in (scripts/build-vercel.mjs routes on it), so a visitor who chose
 *  English or Urdu sees the store in that language from the first byte, not Arabic until the app has started. It mirrors a choice, nothing else. */
export const LANGUAGE_COOKIE = "dashio_lang";

/** Keeps the choice in the cookie the CDN reads; a year, the whole site, sent only to this site. */
export function rememberLanguageCookie(language: Language) {
  try { document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`; } catch { /* no cookies: the pages open in Arabic until the app has started */ }
}

/** The choice the cookie holds, if any. */
export function languageFromCookie(): Language | null {
  try {
    const value = document.cookie.split("; ").find(part => part.startsWith(`${LANGUAGE_COOKIE}=`))?.slice(LANGUAGE_COOKIE.length + 1);
    return isLanguage(value) ? value : null;
  } catch { return null; }
}

/** The name of each language, written in that language, for the language switch. */
export const LANGUAGE_NAMES: Record<Language, string> = { ar: "العربية", en: "English", ur: "اردو" };

export const isLanguage = (value: unknown): value is Language => typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);

/** Arabic and Urdu are right to left; English is left to right. */
export const isRtlLanguage = (language: Language) => language !== "en";

export function pickLanguage<T>(language: Language, texts: { ar: T; en: T; ur: T }): T {
  return texts[language];
}

/** A screen that has its language passes the language; an older one passes `isArabic`, which resolves to Arabic or English (Urdu needs the language). */
export const resolveLanguage = (value: Language | boolean): Language => (typeof value === "boolean" ? (value ? "ar" : "en") : value);

