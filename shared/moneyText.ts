// A figure written on an invoice or a payment certificate, read strictly (after the live check of 2026-12-23: «zero wrong numbers»). The whole cell has
// to be one figure in a style we can tell apart, with at most a currency word before or after it; anything else is null, which the screen says as
// «لم أستطع قراءته، أكّده» rather than a guess. «1.234,56» is never read as 1.234, and «1.234» alone (a thousand, or one and a bit?) is not read at all.

const toLatin = (text: string) => text
  .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06f0))
  .replace(/\u066B/g, ".").replace(/\u066C/g, ",") // Arabic decimal and thousands marks
  .replace(/[\u00A0\u202F\u2009\u2007]/g, " ").replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "") // narrow spaces, direction marks
  .replace(/[−–]/g, "-");

const CURRENCY = /^(?:sar|sr|s\.r\.?|riyals?|ر\.?\s?س\.?|ريال(?:\s?سعودي)?|﷼)\s*|\s*(?:sar|sr|s\.r\.?|riyals?|ر\.?\s?س\.?|ريال(?:\s?سعودي)?|﷼)$/gi;

/** The figure in a cell, or null when the cell is not one figure we can read without guessing. */
export function moneyOf(value: string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  let text = toLatin(String(value)).trim();
  // a currency word on either side, then the sign or brackets of a negative («(1,250)», «-1,250», «1,250-»)
  for (let i = 0; i < 2; i++) text = text.replace(CURRENCY, "").trim();
  let negative = false;
  const bracket = /^\((.+)\)$/.exec(text); if (bracket) { negative = true; text = bracket[1].trim(); }
  if (/^-/.test(text)) { negative = true; text = text.slice(1).trim(); } else if (/-$/.test(text)) { negative = true; text = text.slice(0, -1).trim(); }
  for (let i = 0; i < 2; i++) text = text.replace(CURRENCY, "").trim();
  let n: number | null = null;
  if (/^\d+$/.test(text)) n = Number(text);
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) n = Number(text.replace(/,/g, "")); // 1,234,567.89
  else if (/^\d+\.\d{1,2}$/.test(text)) n = Number(text); // 1234.5 / 1234.56
  else if (/^\d+\.\d{4,}$/.test(text)) n = Number(text); // 0.15000
  else if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(text)) n = Number(text.replace(/\./g, "").replace(",", ".")); // 1.234.567,89
  else if (/^\d{1,3}(\.\d{3}){2,}$/.test(text)) n = Number(text.replace(/\./g, "")); // 1.234.567
  else if (/^\d+,\d{1,2}$/.test(text)) n = Number(text.replace(",", ".")); // 1234,56
  else if (/^\d{1,3}( \d{3})+([.,]\d{1,2})?$/.test(text)) n = Number(text.replace(/ /g, "").replace(",", ".")); // 1 234 567,89
  if (n === null || !Number.isFinite(n)) return null;
  return negative ? -n : n;
}

/** A rate written as a percent («10%», «10 %», «%10», «١٠٪», «0.10» is not taken: a fraction could be a rate or an amount). */
export function percentOf(value: string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const text = toLatin(String(value)).replace(/٪/g, "%").trim();
  const m = /^%?\s*(\d{1,3}(?:\.\d+)?)\s*%?$/.exec(text);
  if (!m) return null;
  const n = Number(m[1]);
  return n <= 100 ? n : null;
}
