// The store's Urdu dictionary (storeMarketingUr.ts, about 64 KB) is kept out of the browser's first load (coordinator, 2026-12-24: the store's main
// script must stay under 155 KB, scripts/perf-budget.json). Urdu readers get it before the app draws: main.tsx waits for it when the first language
// is Urdu, and the language switch waits for it before turning to Urdu, so no store text shows in English for a moment. The server and the build-time
// drawing import the dictionary directly (setStoreUrdu). Until it arrives, a lookup gives nothing and the reader falls back to English.
let words: Readonly<Record<string, string>> = {};
let loading: Promise<void> | null = null;

/** Puts the dictionary in place (the build-time drawing, the server, tests). */
export function setStoreUrdu(dictionary: Readonly<Record<string, string>>) { words = dictionary; }

/** Whether the dictionary is already in (then a turn to Urdu needs no wait). */
export const storeUrduReady = () => Object.keys(words).length > 0;

/** Fetches the dictionary once, for an Urdu reader. */
export function loadStoreUrdu(): Promise<void> {
  loading ??= import("./storeMarketingUr").then(module => setStoreUrdu(module.UR));
  return loading;
}

/** The Urdu of a store text given its English, when the dictionary is in. */
export const urduWord = (english: string): string | undefined => words[english];

/** A server price row's name for a reader: Urdu readers get the Urdu of its English name, never the Arabic one. */
export const priceName = (name: { ar: string; en: string }, language: "ar" | "en" | "ur") =>
  language === "ar" ? name.ar : language === "ur" ? urduWord(name.en) ?? name.en : name.en;
