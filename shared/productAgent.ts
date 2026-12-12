// Q-104: the in-product analysis agent — pure rules (no database, no network, no model). It reads, analyses and drafts; it never executes.
//
// What it is: a rule-based reader over the PMO board's own sources (server/productAgent.ts calls the same scoped readers the board uses, so the
// permission and company isolation checks are the board's, never a second copy). It is NOT a language model: the owner's switch for one
// (LLM_ENABLED) stays off, no provider is called, and nothing here claims intelligence it does not have.
//
// What it never does: send mail, change data, approve a cost, invite a user or run any external action. A request to do one is answered with a
// draft the person copies and reviews; the reply says «executed: false» and carries no way to execute.

export const AGENT_INTENTS = ["schedule_delays", "today_exceptions", "data_freshness"] as const;
export type AgentIntent = (typeof AGENT_INTENTS)[number];

export const AGENT_ACTIONS = ["send_message", "change_data", "approve", "invite", "delete"] as const;
export type AgentAction = (typeof AGENT_ACTIONS)[number];

export type AgentConfidence = "high" | "medium" | "low";
export type ConfidenceReason = "NO_DATA" | "SOME_STALE" | "ALL_STALE" | "MISSING_BASELINE" | "NO_DATA_DATE" | "SOURCE_FAILED";

export type Classified = { kind: "intent"; intent: AgentIntent } | { kind: "action"; action: AgentAction } | { kind: "unknown" };

// Western digits, lower-case, Arabic letter variants folded; punctuation dropped.
const normalise = (text: string) => text.toLowerCase().replace(/[ً-ٟـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[^a-z0-9؀-ۿ\s]/g, " ").replace(/\s+/g, " ").trim();

// An action is a request in the imperative near the start («send…», «ارسل…», «can you approve…»): a question that merely contains the word
// («when was it last updated», «ما آخر تحديث») is a question. An action wins over a question: «send the delay report» is an action.
const ACTION_EXACT: Array<[AgentAction, string[]]> = [
  ["send_message", ["send", "email", "mail", "forward", "whatsapp", "notify", "message"]],
  ["approve", ["approve", "authorize", "authorise", "sign"]],
  ["invite", ["invite"]],
  ["delete", ["delete", "remove", "erase"]],
  ["change_data", ["update", "change", "edit", "create", "set", "write"]],
];
const ACTION_STEMS: Array<[AgentAction, string[]]> = [
  ["send_message", ["ارسل", "ترسل", "ابعث", "تبعث", "راسل", "اشعر", "ابلغ"]],
  ["approve", ["اعتمد", "تعتمد", "وافق", "توافق"]],
  ["invite", ["ادع", "تدعو", "اضف مستخدم"]],
  ["delete", ["احذف", "تحذف", "امسح", "تمسح", "ازل", "تزيل"]],
  ["change_data", ["عدل", "تعدل", "انشئ", "تنشئ", "اكتب"]],
];
const INTENT_WORDS: Array<[AgentIntent, string[]]> = [
  ["data_freshness", ["قديم", "حداثه", "تحديث", "طازج", "stale", "fresh", "outdated", "updated", "data date"]],
  ["today_exceptions", ["استثناء", "مخاطر", "خطر", "قرار", "يحتاج", "عاجل", "اليوم", "exception", "risk", "attention", "urgent", "today", "critical"]],
  ["schedule_delays", ["تاخر", "تاخير", "جدول", "انحراف", "delay", "late", "behind", "slip", "schedule", "baseline"]],
];
// Arabic imperatives that are also ordinary words («حدث» = happened, «غير» = other/not): an action only as the FIRST word («حدّث تاريخ الإنهاء»),
// so «ماذا حدث للمشروع» stays a question. Q-105 found «حدّث» and «غيّر» answered as «unknown» instead of a draft.
const ACTION_FIRST_WORD: Array<[AgentAction, string[]]> = [
  ["change_data", ["حدث", "غير", "بدل"]],
];
const ACTION_WINDOW = 5;

export function classifyQuestion(question: string): Classified {
  const normalised = normalise(question);
  const tokens = normalised.split(" ").filter(Boolean);
  const head = tokens.slice(0, ACTION_WINDOW);
  for (const [action, words] of ACTION_EXACT) if (head.some(token => words.includes(token))) return { kind: "action", action };
  for (const [action, stems] of ACTION_STEMS) if (head.some(token => stems.some(stem => token.startsWith(stem)))) return { kind: "action", action };
  for (const [action, words] of ACTION_FIRST_WORD) if (head.length > 0 && words.includes(head[0])) return { kind: "action", action };
  const text = ` ${normalised} `;
  for (const [intent, words] of INTENT_WORDS) if (words.some(word => text.includes(normalise(word)))) return { kind: "intent", intent };
  return { kind: "unknown" };
}

export type FreshnessInput = { dataDate: string | Date | null; dataAgeDays: number | null; stale: boolean; hasBaseline: boolean };

/**
 * The agent's confidence in an answer built from schedule rows. It only goes down: missing or old data lowers it and is named, it is never hidden.
 * - no row at all, or every row old, or the source failed → low
 * - some row old, with no baseline or with no data date → medium
 * - every row dated, fresh and with a baseline → high
 */
export function scheduleConfidence(rows: FreshnessInput[], sourceFailed = false): { confidence: AgentConfidence; reasons: ConfidenceReason[] } {
  if (sourceFailed) return { confidence: "low", reasons: ["SOURCE_FAILED"] };
  if (!rows.length) return { confidence: "low", reasons: ["NO_DATA"] };
  const reasons: ConfidenceReason[] = [];
  const stale = rows.filter(row => row.stale).length;
  const undated = rows.filter(row => row.dataDate === null).length;
  const noBaseline = rows.filter(row => !row.hasBaseline).length;
  if (stale === rows.length) reasons.push("ALL_STALE"); else if (stale > 0) reasons.push("SOME_STALE");
  if (undated > 0) reasons.push("NO_DATA_DATE");
  if (noBaseline > 0) reasons.push("MISSING_BASELINE");
  if (reasons.includes("ALL_STALE") || undated === rows.length) return { confidence: "low", reasons };
  return { confidence: reasons.length ? "medium" : "high", reasons };
}

/** The draft shown for a request to act. It carries the person's own words and the rule; it is text to review, never something that runs. */
export function draftForAction(action: AgentAction, request: string): { action: AgentAction; text: string; requiresApproval: true; executed: false } {
  const body = request.replace(/\s+/g, " ").trim().slice(0, 300);
  return { action, text: body, requiresApproval: true, executed: false };
}

export type AgentLink = { href: string };
export type AgentItem = { projectId: string; code: string; name: string; kind: string; value: number | string | null; asOf: string | null; link: AgentLink };
export type AgentSource = { id: "dashboards.pmoSchedule" | "dashboards.pmoTodayExceptions"; asOf: string | null };

export type AgentReply = {
  kind: "answer" | "refused_action" | "unknown" | "unavailable";
  intent: AgentIntent | null;
  /** answer-specific facts the screen words in the person's language: counts and codes, never prose built here */
  headline: { code: string; count: number; total: number };
  items: AgentItem[];
  sources: AgentSource[];
  confidence: AgentConfidence;
  confidenceReasons: ConfidenceReason[];
  /** the suggested next step as a code the screen words; the agent never carries it out */
  nextStep: "OPEN_PMO_BOARD" | "REFRESH_SCHEDULE" | "REVIEW_DRAFT" | "ASK_ONE_OF" | "ASK_ADMIN_ACCESS" | "RETRY_LATER" | "NONE";
  unavailableReason: "NO_PERMISSION" | "SOURCE_FAILED" | null;
  draft: ReturnType<typeof draftForAction> | null;
  /** always false: this agent has no way to execute anything */
  executed: false;
};

export const emptyReply = (patch: Partial<AgentReply>): AgentReply => ({
  kind: "unknown", intent: null, headline: { code: "NONE", count: 0, total: 0 }, items: [], sources: [], confidence: "low", confidenceReasons: [], nextStep: "NONE",
  unavailableReason: null, draft: null, executed: false, ...patch,
});
