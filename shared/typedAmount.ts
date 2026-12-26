// An amount as a person types it in the store's small examples: 1200, 1,200, 1٬200٫50 in Eastern Arabic digits, 1 200, 1.250,50. It is read only when it can
// mean one thing; anything else is null, so the page asks instead of guessing («1.250» is 1,250 to one reader and 1.25 to another). Site check, 2026-12-25:
// the invoice example refused «1,200», the very way its own text writes the figure.
const DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g;
export function typedAmount(typed: string): number | null {
  const text = typed.replace(DIGITS, digit => String(digit.charCodeAt(0) & 0xf)).replace(/\u066C/g, ",").replace(/\u066B/g, ".").replace(/[\u00A0\u202F]/g, " ").replace(/[\u200E\u200F\u061C\u2066-\u2069]/g, "").trim();
  const read = (digits: string) => { const value = Number(digits); return Number.isFinite(value) && value < 1e12 ? value : null; };
  if (/^\d+(\.\d{1,2})?$/.test(text)) return read(text);
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(text)) return text.startsWith("0") ? null : read(text.replace(/,/g, ""));
  if (/^\d{1,3}( \d{3})+(\.\d{1,2})?$/.test(text)) return text.startsWith("0") ? null : read(text.replace(/ /g, ""));
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(text)) return text.startsWith("0") ? null : read(text.replace(/\./g, "").replace(",", "."));
  if (/^\d+,\d{1,2}$/.test(text)) return read(text.replace(",", ".")); // 1200,50
  return null;
}
