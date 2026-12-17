// ONE vocabulary for the EXECUTION status of an item (owner's order 2026-12-14): Done / On Progress / Not Started, and «No data» for a row with no valid
// value (never the same as «not started»). Execution is not delivery or approval: an item done on site and waiting for its review is DONE here, and its
// review is a separate fact (acceptanceOf). Every screen, report and export words the status from this file; every importer reads old spellings through it.
export const EXECUTION_STATUSES = ["DONE", "ON_PROGRESS", "NOT_STARTED", "NO_DATA"] as const;
export type ExecutionStatus = (typeof EXECUTION_STATUSES)[number];

export const EXECUTION_LABEL: Record<"ar" | "en" | "ur", Record<ExecutionStatus, string>> = {
  ar: { DONE: "مكتمل", ON_PROGRESS: "قيد التنفيذ", NOT_STARTED: "لم يبدأ", NO_DATA: "لا بيانات" },
  en: { DONE: "Done", ON_PROGRESS: "On Progress", NOT_STARTED: "Not Started", NO_DATA: "No data" },
  ur: { DONE: "مکمل", ON_PROGRESS: "جاری", NOT_STARTED: "شروع نہیں ہوا", NO_DATA: "ڈیٹا نہیں" },
};

const squash = (value: unknown) => String(value ?? "").toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[\s_\-./]+/g, "");
const WORDS: Record<string, ExecutionStatus> = {};
for (const [status, words] of [
  ["DONE", ["done", "complete", "completed", "finished", "مكتمل", "مكتمله", "منجز", "منته", "منتهي", "تم"]],
  ["ON_PROGRESS", ["onprogress", "inprogress", "ongoing", "progress", "started", "underway", "wip", "قيد التنفيذ", "قيدالتنفيذ", "جاري", "جار", "جارٍ"]],
  ["NOT_STARTED", ["notstarted", "notstart", "pending", "لم يبدا", "لم تبدا", "غير مبدوء", "لميبدا"]],
] as Array<[ExecutionStatus, string[]]>) for (const word of words) WORDS[squash(word)] = status;

/** A status word as any source writes it («Done», «Onprogress», «On going», «مكتمل») → the one vocabulary; undefined when the word is not a status at all. */
export function executionStatusOfWord(value: unknown): ExecutionStatus | undefined { const key = squash(value); return key ? WORDS[key] : undefined; }

/** The platform's stored cell status → execution. UNDER_REVIEW is work done and waiting for review: DONE in execution. A value the platform does not know is NO_DATA, never guessed. */
export function executionStatusOfStored(status: string | null | undefined): ExecutionStatus {
  switch (status) {
    case "COMPLETE": case "UNDER_REVIEW": case "DONE": case "INSPECTION_REQUESTED": case "QC_APPROVED": return "DONE";
    case "IN_PROGRESS": return "ON_PROGRESS";
    case "NOT_STARTED": return "NOT_STARTED";
    default: return "NO_DATA";
  }
}

/** When progress is the source of the status: 100 → Done, between → On Progress, 0 → Not Started, missing or not a number in 0–100 → No data. */
export function executionStatusOfPercent(percent: number | null | undefined): ExecutionStatus {
  if (percent === null || percent === undefined || !Number.isFinite(percent) || percent < 0 || percent > 100) return "NO_DATA";
  return percent >= 100 ? "DONE" : percent > 0 ? "ON_PROGRESS" : "NOT_STARTED";
}

/** The review side of the same stored status, kept apart from execution. */
export type Acceptance = "accepted" | "awaiting_review" | "none";
export const acceptanceOf = (status: string | null | undefined): Acceptance => status === "COMPLETE" || status === "QC_APPROVED" ? "accepted" : status === "UNDER_REVIEW" || status === "INSPECTION_REQUESTED" ? "awaiting_review" : "none";

/** A recorded status against a recorded percentage that says something else: shown for review, never settled silently. */
export function statusPercentConflict(status: string | null | undefined, percent: number | null | undefined): { recorded: ExecutionStatus; byPercent: ExecutionStatus } | null {
  const recorded = executionStatusOfStored(status); const byPercent = executionStatusOfPercent(percent);
  return recorded === "NO_DATA" || byPercent === "NO_DATA" || recorded === byPercent ? null : { recorded, byPercent };
}

/** Several items seen as one: DONE only when every one is done, NOT_STARTED only when none has started, NO_DATA when none has a status, else ON_PROGRESS. */
export function combinedExecutionStatus(statuses: ReadonlyArray<ExecutionStatus>): ExecutionStatus {
  const known = statuses.filter(status => status !== "NO_DATA");
  if (!known.length) return "NO_DATA";
  if (known.every(status => status === "DONE")) return "DONE";
  if (known.every(status => status === "NOT_STARTED")) return "NOT_STARTED";
  return "ON_PROGRESS";
}
