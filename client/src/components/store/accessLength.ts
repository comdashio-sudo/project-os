import { formatDate } from "@/components/ds/format";
import type { Language } from "@/lib/language";

/** The calendar day in Riyadh of a moment, with its year (a free access can end next year): "24 Jan 2027" in the words of the language. */
export const riyadhDate = (moment: string, language: Language) => formatDate(new Date(Date.parse(moment) + 3 * 3_600_000), language);

/** «شهر», «شهران», «3 أشهر», «أسبوع», «10 أيام»: the length of a free access as a person says it, Western digits in every language. */
export function accessLength(count: number, unit: "day" | "month", language: Language): string {
  if (unit === "day" && count === 7) return language === "en" ? "1 week" : language === "ur" ? "ایک ہفتہ" : "أسبوع";
  if (unit === "month" && count === 12) return language === "en" ? "1 year" : language === "ur" ? "ایک سال" : "سنة";
  if (language === "en") return `${count} ${unit}${count === 1 ? "" : "s"}`;
  if (language === "ur") return `${count} ${unit === "day" ? "دن" : "ماہ"}`;
  // Arabic counts by the last two digits: 3 to 10 take the plural, 11 and above the singular; 1 and 2 have their own words
  const words = unit === "day" ? { one: "يوم", two: "يومان", few: "أيام", many: "يوماً", hundred: "يوم" } : { one: "شهر", two: "شهران", few: "أشهر", many: "شهراً", hundred: "شهر" };
  if (count === 1) return words.one;
  if (count === 2) return words.two;
  const rest = count % 100;
  return `${count} ${rest >= 3 && rest <= 10 ? words.few : rest >= 11 ? words.many : words.hundred}`;
}

/** The message the store owner copies for a customer: the tool, how long, the code, where to enter it, and its last day. */
export function freeAccessMessage(parts: { tool: string; length: string; code: string; link: string; until: string }, language: Language): string {
  const { tool, length, code, link, until } = parts;
  if (language === "en") return `Your free access to ${tool} for ${length}.\nCode: ${code}\nActivate it here: ${link}\nUse it by ${until}. No payment and no card, and it ends by itself.`;
  if (language === "ur") return `${tool} تک آپ کی مفت رسائی، مدت: ${length}۔\nکوڈ: ${code}\nیہاں فعال کریں: ${link}\nآخری تاریخ: ${until}۔ نہ ادائیگی نہ کارڈ، اور یہ خود ختم ہوتی ہے۔`;
  return `اشتراكك المجاني في ${tool}، المدة: ${length}.\nالكود: ${code}\nفعّله من هنا: ${link}\nآخر يوم لتفعيله: ${until}. بلا دفع ولا بطاقة، وينتهي وحده.`;
}
