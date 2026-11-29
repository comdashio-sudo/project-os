import type { BilingualMessage } from "@shared/projectErrors";
import type { Language } from "./language";
import { isNetworkError } from "./offlineQueue";
import { isTimeout } from "./requestTimeout";

type ProjectErrorPayload = {
  data?: {
    projectError?: {
      code?: string;
      messages?: BilingualMessage;
    };
  };
};

// The sentences used when the server gave no catalogue message: each language says it in its own words.
const NETWORK_MESSAGE: Record<Language, string> = {
  ar: "تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.",
  en: "Could not reach the server. Check your internet connection and try again.",
  ur: "سرور سے رابطہ نہیں ہو سکا۔ انٹرنیٹ کنکشن چیک کریں اور دوبارہ کوشش کریں۔",
};

// Q-73 (7): the catalogue's PROJECT_OS_REQUEST_TIMEOUT, kept here so the whole catalogue does not enter the first download (a test holds them equal)
export const TIMEOUT_MESSAGE: Record<Language, string> = {
  ar: "استغرق الطلب وقتًا أطول من المسموح فأُوقف. أعد المحاولة، وإن تكرر فضيّق ما تطلبه (فترة أقصر أو تصفية).",
  en: "The request took longer than allowed and was stopped. Try again, and if it happens again, ask for less (a shorter period or a filter).",
  ur: "درخواست میں اجازت سے زیادہ وقت لگا اس لیے روک دی گئی۔ دوبارہ کوشش کریں، اور اگر پھر ہو تو کم مانگیں (چھوٹی مدت یا فلٹر)۔",
};

const GENERIC_MESSAGE: Record<Language, string> = {
  ar: "تعذر إتمام الطلب. تحقق من البيانات ثم أعد المحاولة.",
  en: "We could not complete the request. Check the details and try again.",
  ur: "درخواست مکمل نہیں ہو سکی۔ معلومات چیک کریں اور دوبارہ کوشش کریں۔",
};

// The boolean is the old form of the argument (true for Arabic), kept so that the callers that have not moved to a language still compile.
export function getLocalizedProjectError(error: unknown, language: Language | boolean): string {
  const lang: Language = typeof language === "boolean" ? (language ? "ar" : "en") : language;
  const messages = (error as ProjectErrorPayload | null)?.data?.projectError?.messages;
  if (messages) return messages[lang];

  // Q-73 (7): the browser stopped a request that took too long: say so, not «check your data»
  if (isTimeout(error)) return TIMEOUT_MESSAGE[lang];

  // No answer from the server at all (offline, a dropped connection, a timeout): the person's data is not the problem, so do not say it is.
  if (isNetworkError(error)) return NETWORK_MESSAGE[lang];

  return GENERIC_MESSAGE[lang];
}
