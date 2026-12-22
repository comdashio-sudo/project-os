// Dashio Invest screens: an amount that can be negative, printed so that its minus stays in front of the digits in Arabic and Urdu too. In a
// right-to-left line a bare "-16,310,668" is drawn "16,310,668-"; isolating the figure (U+2066 … U+2069, invisible) keeps it one left-to-right unit.
// Found by the first Invest screenshot run (2026-12-22, the yearly cash-flow table at 390px in Arabic).
import { formatAmount } from "@/components/ds";

export const keepLeftToRight = (text: string) => `\u2066${text}\u2069`;

/** A whole-riyal amount: grouped, no decimals, and isolated when it carries a minus. */
export function investAmount(value: number): string {
  const rounded = Math.round(value);
  const text = formatAmount(rounded === 0 ? 0 : rounded, 0);
  return rounded < 0 ? keepLeftToRight(text) : text;
}

/** A change: "+1,200" / "−3,978,000" (true minus sign) / "0", isolated whenever it carries a sign. */
export function investSigned(value: number): string {
  const rounded = Math.round(value);
  if (rounded === 0) return formatAmount(0, 0);
  return keepLeftToRight(`${rounded > 0 ? "+" : "−"}${formatAmount(Math.abs(rounded), 0)}`);
}
