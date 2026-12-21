/**
 * Q-49: a name cell that holds both languages («أعمال التشطيبات Finishes», «Finishes - أعمال التشطيبات») is split into its Arabic and English parts — only
 * when the cell is exactly one Arabic run and one English run, side by side. Anything else (a code with Arabic, «03 30 00 خرسانة», or the two languages
 * interleaved) stays whole with no English part. Used for group and stage names that come without an English column (server import) and, on the screens,
 * for a section stored whole before the split existed.
 */
const ARABIC_LETTER = /[\u0600-\u06FF]/;
const LATIN_LETTER = /[A-Za-z]/;
export function splitMixedName(value: string): { ar: string; en: string | null } {
  const whole = value.trim();
  if (!ARABIC_LETTER.test(whole) || !LATIN_LETTER.test(whole)) return { ar: whole, en: null };
  const cut = (ar: string, en: string) => {
    const arabic = ar.replace(/[\s\-–—/|(]+$/, "").replace(/^[\s\-–—/|)]+/, "").trim();
    const english = en.replace(/^[\s\-–—/|(]+/, "").replace(/[\s\-–—/|)]+$/, "").trim();
    return arabic && english && !LATIN_LETTER.test(arabic) && !ARABIC_LETTER.test(english) ? { ar: arabic, en: english } : null;
  };
  const englishLast = /^([^A-Za-z]*[\u0600-\u06FF][^A-Za-z]*?)([A-Za-z][^\u0600-\u06FF]*)$/.exec(whole);
  const englishFirst = /^([A-Za-z][^\u0600-\u06FF]*?)([^A-Za-z]*[\u0600-\u06FF][^A-Za-z]*)$/.exec(whole);
  return (englishLast && cut(englishLast[1], englishLast[2])) || (englishFirst && cut(englishFirst[2], englishFirst[1])) || { ar: whole, en: null };
}

/**
 * Owner's note 2026-12-20 (the section filter of «تحديث الإنجاز»): a section's name once, in the reader's language — English for "en", Arabic otherwise —
 * from its stored name and English name; a name stored whole in both languages is split first. When only one language exists, that one is given.
 */
export function nameInLanguage(name: string | null | undefined, nameEn: string | null | undefined, language: "ar" | "en"): string {
  const whole = (name ?? "").trim();
  const split = splitMixedName(whole);
  const arabic = split.en ? split.ar : whole;
  const english = nameEn?.trim() || split.en || "";
  if (language === "en") return english || arabic;
  return arabic || english;
}
