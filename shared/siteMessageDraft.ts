// Q-95 (owner's orders 09-12 and 10-12 01:48): a WhatsApp message from the site, or a consultant's update, pasted by hand — never received through an API and
// never sent automatically. From the text it drafts what it seems to say — which villas, which activity, which status, which inspection request — tied to
// the project's own villas, activities and requests, and says plainly what it could not tie or what is ambiguous. Nothing is saved from the draft: a person
// reviews it and opens the platform's own screen with those values (progress update, by villa and activity), where the usual save, permission and audit apply.
// Its copyable reply is a template the person sends themselves.
export type DraftStatus = "IN_PROGRESS" | "UNDER_REVIEW" | "COMPLETE";
export type MessageContext = { villas: number[]; activities: Array<{ code: string; name: string; nameEn?: string | null }>; requests: string[] };
export type SiteMessageDraft = {
  /** a stable fingerprint of the message (whitespace, digits and letter forms normalised): the same message pasted twice has the same one */
  fingerprint: string;
  villas: number[];
  /** villa numbers named in the message that the project does not have */
  unknownVillas: number[];
  activity: { code: string; name: string } | null;
  status: DraftStatus | null;
  requestCode: string | null;
  /** a request code named in the message that the project does not have */
  unknownRequest: string | null;
  /** why the draft cannot be taken as it is: every reason, in order */
  issues: Array<"NO_VILLA" | "NO_ACTIVITY" | "SEVERAL_ACTIVITIES" | "NO_STATUS" | "SEVERAL_STATUSES" | "UNKNOWN_VILLA" | "UNKNOWN_REQUEST" | "DUPLICATE_VILLA">;
  activityCandidates: Array<{ code: string; name: string }>;
};

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
/** Arabic-Indic and Persian digits to Western, the Arabic comma and dashes to plain ones, alef/ya/ta-marbuta forms folded, tatweel and diacritics removed, lower case. */
export function normaliseMessage(text: string): string {
  return text
    .replace(/[٠-٩]/g, digit => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[،؛]/g, ",").replace(/[–—]/g, "-")
    .toLowerCase().replace(/\s+/g, " ").trim();
}

/** For matching names: each word without a leading «ال» (or «وال», «بال», «لل»), so «اللياسة الداخلية» matches «لياسة داخلية». */
const nameForm = (normalised: string) => normalised.split(" ").map(token => token.replace(/^(?:[وبفك]?ال|لل)(?=[\u0600-\u06FF]{2})/, "")).join(" ");

function fingerprintOf(normalised: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < normalised.length; index += 1) { hash ^= normalised.charCodeAt(index); hash = Math.imul(hash, 0x01000193) >>> 0; }
  return hash.toString(16).padStart(8, "0");
}

// a word on its own in Arabic or English (JavaScript's \b only knows Latin letters)
const word = (alternatives: string) => new RegExp(`(?<![\\u0600-\\u06FFa-z])(?:[وف](?=[\\u0600-\\u06FF]))?(?:${alternatives})(?![\\u0600-\\u06FFa-z])`);
const STATUS_WORDS: Array<[DraftStatus, RegExp]> = [
  // «ready for inspection / requested receipt» first: «تم طلب الاستلام» reads as under review, not complete
  ["UNDER_REVIEW", word("جاهز(?:ه)? (?:لل)?(?:استلام|فحص)|طلب (?:ال)?(?:استلام|فحص)|بانتظار (?:ال)?(?:استلام|فحص)|ready for (?:inspection|handover)|inspection requested|under review")],
  ["COMPLETE", word("مكتمل(?:ه)?|اكتمل(?:ت)?|انتهي(?:نا)?|انتهت|تم (?:الانتهاء|التنفيذ|العمل)|خلص(?:نا)?|completed?|done|finished")],
  ["IN_PROGRESS", word("جاري|جار|قيد التنفيذ|بدا(?:نا)?|بدينا|شغالين|in progress|started|ongoing")],
];

/** Villa numbers: after «فيلا/فلل/ف/villa/villas/v», single, listed («12، 13 و14») or as a range («12-15», «من 12 إلى 15»). */
function villaNumbers(normalised: string): number[] {
  const found: number[] = [];
  const marker = /(?:فيلا|فيله|فلل|(?<![\u0600-\u06FFa-z])ف(?![\u0600-\u06FF])|villas?|(?<![a-z])v)\s*[:#.-]?\s*((?:\d+\s*(?:(?:-|الي|الى|to)\s*\d+)?\s*(?:,|و|and|&)?\s*)+)/g;
  for (const match of Array.from(normalised.matchAll(marker))) {
    for (const part of match[1].split(/,|و(?=\s*\d)|\band\b|&/)) {
      const range = part.match(/(\d+)\s*(?:-|الي|الى|to)\s*(\d+)/);
      if (range) { const [from, to] = [Number(range[1]), Number(range[2])]; if (to >= from && to - from <= 200) for (let n = from; n <= to; n += 1) found.push(n); continue; }
      const single = part.match(/\d+/);
      if (single) found.push(Number(single[0]));
    }
  }
  const fromTo = normalised.matchAll(/من\s*(?:فيلا\s*)?(\d+)\s*(?:الي|الى|حتي|لين)\s*(?:فيلا\s*)?(\d+)/g);
  for (const match of Array.from(fromTo)) { const [from, to] = [Number(match[1]), Number(match[2])]; if (to >= from && to - from <= 200) for (let n = from; n <= to; n += 1) found.push(n); }
  return found;
}

export function draftFromSiteMessage(text: string, context: MessageContext): SiteMessageDraft {
  const normalised = normaliseMessage(text);
  const issues: SiteMessageDraft["issues"] = [];
  const named = villaNumbers(normalised);
  const distinct = Array.from(new Set(named));
  if (distinct.length < named.length) issues.push("DUPLICATE_VILLA");
  const known = new Set(context.villas);
  const villas = distinct.filter(n => known.has(n)).sort((a, b) => a - b);
  const unknownVillas = distinct.filter(n => !known.has(n)).sort((a, b) => a - b);
  if (!distinct.length) issues.push("NO_VILLA");
  if (unknownVillas.length) issues.push("UNKNOWN_VILLA");

  const plain = nameForm(normalised).replace(/[^\u0600-\u06FFa-z0-9 ]/g, " ").replace(/\s+/g, " ");
  // and once more with a joined «و» («ولياسة خارجية») taken off words long enough to keep their meaning
  const forms = `${plain} | ${plain.split(" ").map(token => (token.length > 4 ? token.replace(/^و(?=[\u0600-\u06FF])/, "") : token)).join(" ")}`;
  // the activity: its code as a word, or its Arabic or English name inside the message (the longest name wins over a name it contains)
  const candidates = context.activities.filter(activity => {
    const code = normaliseMessage(activity.code);
    if (code && new RegExp(`(^|[^a-z0-9])${code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(normalised)) return true;
    return [activity.name, activity.nameEn].some(name => { const value = name ? nameForm(normaliseMessage(name)) : ""; return value.length >= 3 && ` ${forms} `.includes(` ${value} `); });
  });
  const longest = candidates.filter(candidate => !candidates.some(other => other !== candidate && nameForm(normaliseMessage(other.name)).includes(nameForm(normaliseMessage(candidate.name))) && other.name.length > candidate.name.length && ` ${forms} `.includes(` ${nameForm(normaliseMessage(other.name))} `)));
  const activity = longest.length === 1 ? { code: longest[0].code, name: longest[0].name } : null;
  if (!longest.length) issues.push("NO_ACTIVITY");
  if (longest.length > 1) issues.push("SEVERAL_ACTIVITIES");

  const statuses = STATUS_WORDS.filter(([, pattern]) => pattern.test(normalised)).map(([status]) => status);
  // «تم طلب الاستلام» says both «تم» and «طلب الاستلام»: the inspection request is what it means
  const meaningful = statuses.includes("UNDER_REVIEW") ? statuses.filter(status => status !== "COMPLETE") : statuses;
  const status = meaningful.length === 1 ? meaningful[0] : null;
  if (!meaningful.length) issues.push("NO_STATUS");
  if (meaningful.length > 1) issues.push("SEVERAL_STATUSES");

  const request = normalised.match(/\b((?:w?ir|rfi|ncr)[\s-]?\d+)\b/);
  const requestRaw = request ? request[1].replace(/\s/g, "-").toUpperCase().replace(/^(W?IR|RFI|NCR)(\d)/, "$1-$2") : null;
  const knownRequest = requestRaw ? context.requests.find(code => code.toUpperCase().replace(/\s/g, "") === requestRaw.replace(/\s/g, "") || code.toUpperCase().replace(/[-\s]/g, "") === requestRaw.replace(/[-\s]/g, "")) ?? null : null;
  if (requestRaw && !knownRequest) issues.push("UNKNOWN_REQUEST");

  return { fingerprint: fingerprintOf(normalised), villas, unknownVillas, activity, status, requestCode: knownRequest, unknownRequest: requestRaw && !knownRequest ? requestRaw : null, issues, activityCandidates: longest.map(item => ({ code: item.code, name: item.name })) };
}

const STATUS_TEXT: Record<"ar" | "en" | "ur", Record<DraftStatus, string>> = {
  ar: { IN_PROGRESS: "جارٍ", UNDER_REVIEW: "جاهز للاستلام", COMPLETE: "مكتمل" },
  en: { IN_PROGRESS: "in progress", UNDER_REVIEW: "ready for inspection", COMPLETE: "complete" },
  ur: { IN_PROGRESS: "جاری", UNDER_REVIEW: "معائنے کے لیے تیار", COMPLETE: "مکمل" },
};

/** The copyable reply the person sends themselves (to the site group or the consultant): what was understood, to confirm or correct. */
export function replyTemplate(draft: SiteMessageDraft, language: "ar" | "en" | "ur", projectName: string): string {
  const villas = draft.villas.length ? draft.villas.join("، ") : "—";
  const activity = draft.activity ? `${draft.activity.name} (${draft.activity.code})` : "—";
  const status = draft.status ? STATUS_TEXT[language][draft.status] : "—";
  const request = draft.requestCode ?? "—";
  if (language === "en") return [`${projectName} — please confirm before we record it:`, `Villas: ${villas}`, `Activity: ${activity}`, `Status: ${status}`, `Inspection request: ${request}`, "Reply «confirmed» or send the correction."].join("\n");
  if (language === "ur") return [`${projectName} — درج کرنے سے پہلے تصدیق کریں:`, `ولاز: ${villas}`, `سرگرمی: ${activity}`, `حالت: ${status}`, `معائنہ درخواست: ${request}`, "«تصدیق» لکھیں یا درستی بھیجیں۔"].join("\n");
  return [`${projectName} — نرجو التأكيد قبل التسجيل:`, `الفلل: ${villas}`, `النشاط: ${activity}`, `الحالة: ${status}`, `طلب الفحص: ${request}`, "ردّ بـ«مؤكد» أو أرسل التصحيح."].join("\n");
}
