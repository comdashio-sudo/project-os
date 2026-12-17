import React from "react";
import { AlertCircle, Inbox, Lock } from "lucide-react";
import { Link } from "wouter";
import type { BilingualMessage } from "@shared/projectErrors";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { isTimeout } from "@/lib/requestTimeout";
import { pickLanguage, resolveLanguage, type Language } from "@/lib/language";
import { useOptionalLanguage } from "@/contexts/optionalLanguage";
import { FailureCode } from "./FailureCode";
import { failureCode, reportRenderFailure } from "./RouteBoundary";

// The four states every screen owes the person (owner decision, work order 10): loading, empty with the next action, error with a
// retry, and no permission stated in a sentence. The copy follows the page: the language from the page when there is one, otherwise `isArabic`.

type ErrorLike = { data?: { code?: string; projectError?: { messages?: BilingualMessage } } } | null | undefined;

/** The server answered FORBIDDEN: the person may not see this, and asking again will not change that. */
export function isRefusal(error: unknown): boolean {
  return (error as ErrorLike)?.data?.code === "FORBIDDEN";
}

// Client-side failures that retrying cannot fix. Everything else (network, timeout, server error) keeps the default three retries.
const FINAL_CODES = new Set(["FORBIDDEN", "UNAUTHORIZED", "NOT_FOUND", "BAD_REQUEST", "PARSE_ERROR"]);

/**
 * The query retry policy. A refused or rejected request is final, so the screen shows its state at once instead of holding "loading"
 * for the seven seconds three retries take (G-160). A dropped connection or a server error is still retried.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  const code = (error as ErrorLike)?.data?.code;
  if (code && FINAL_CODES.has(code)) return false;
  // Q-73 (7): a read stopped for taking too long is not asked again by itself (three more waits); the screen offers «Try again»
  if (isTimeout(error)) return false;
  return failureCount < 3;
}

/**
 * D-28: whether «Try again» on a failed submit can help — a dropped connection, a timeout or a server error. A rejected input, a refusal,
 * a duplicate (CONFLICT) or something gone is answered the same way the second time, so there the reason alone is shown.
 */
export function isRetryable(error: unknown): boolean {
  const code = (error as ErrorLike)?.data?.code;
  return !(code && (FINAL_CODES.has(code) || code === "CONFLICT"));
}

export type LoadingShape = "list" | "table" | "cards" | "form";
const block = (className: string, key?: number) => <span key={key} aria-hidden="true" className={`block animate-pulse rounded-[calc(var(--radius)-2px)] bg-foreground/10 motion-reduce:animate-none ${className}`} />;
/** Q-73 (2): grey blocks in the screen's shape, from the first moment, instead of a spinner on a still page: a list, a table, cards or a form. */
export function LoadingSkeleton({ shape = "list", rows = 4 }: { shape?: LoadingShape; rows?: number }) {
  const lines = Array.from({ length: rows }, (_, index) => index);
  if (shape === "table") return <div className="flex flex-col gap-2" data-skeleton="table">{block("h-8 w-full")}{lines.map(index => block("h-6 w-full", index))}</div>;
  if (shape === "cards") return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" data-skeleton="cards">{lines.map(index => <div key={index} className="flex flex-col gap-2 rounded-[14px] border border-border p-3">{block("h-3 w-1/2")}{block("h-7 w-2/3")}{block("h-2 w-full")}</div>)}</div>;
  if (shape === "form") return <div className="flex flex-col gap-4" data-skeleton="form">{lines.map(index => <div key={index} className="flex flex-col gap-2">{block("h-3 w-1/3")}{block("h-11 w-full")}</div>)}</div>;
  return <div className="flex flex-col gap-3" data-skeleton="list">{lines.map(index => <div key={index} className="flex items-center gap-3">{block("h-9 w-9 shrink-0 rounded-full")}<div className="flex flex-1 flex-col gap-2">{block("h-3.5 w-2/3")}{block("h-3 w-1/3")}</div></div>)}</div>;
}

/**
 * Loading: the screen's shape in grey blocks at once (Q-73 (2): never a still page), with the wait named for a screen reader. The state stays a status
 * (role=status, data-screen-state=loading) and says it is busy (aria-busy); the blocks do not pulse for a person who asked for less motion.
 */
export function LoadingState({ isArabic, label, shape = "list", rows }: { isArabic: boolean; label?: string; shape?: LoadingShape; rows?: number }) {
  const lang = useOptionalLanguage() ?? resolveLanguage(isArabic);
  return <div role="status" aria-busy="true" data-screen-state="loading" className="py-4">
    <span className="sr-only">{label ?? pickLanguage(lang, { ar: "جارٍ التحميل…", en: "Loading…", ur: "لوڈ ہو رہا ہے…" })}</span>
    <LoadingSkeleton shape={shape} rows={rows} />
  </div>;
}

export type NextAction = { label: string; href: string };

/**
 * Empty: says what is empty and gives the next action. `href` starting with "/" is a page; "#" is a place on the same page (the form
 * that adds the first item). A screen without a next action passes none and says so in `body`.
 */
export function EmptyState({ isArabic, title, body, action }: { isArabic: boolean; title: string; body: string; action?: NextAction }) {
  const className = "inline-flex min-h-[44px] items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground";
  return <div role="status" data-screen-state="empty" className="rounded-2xl border border-dashed border-border bg-white p-8 text-center text-muted-foreground">
    <Inbox className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
    <p className="mt-3 font-semibold text-foreground">{title}</p>
    <p className="mx-auto mt-2 max-w-md text-sm">{body}</p>
    {action && (action.href.startsWith("/")
      ? <Link href={action.href} className={`mt-4 ${className}`}>{action.label}</Link>
      : <a href={action.href} className={`mt-4 ${className}`}>{action.label}</a>)}
  </div>;
}

/**
 * I3-D: the R-code of a failed read. Every place that says «could not load» shows one, so «I saw R-XXXXX» finds the line in the server's log. The code is
 * fixed for this mount (a retry that fails again keeps it), and only the error's NAME is sent with it, never its message (a message can carry data).
 * A refusal gets no code: it is not a failure, and it names the missing permission instead.
 */
export function useFailureCode(error: unknown, active = true): string {
  const [code] = React.useState(() => failureCode());
  const report = active && error != null;
  React.useEffect(() => {
    if (!report) return;
    const name = (error as { name?: unknown } | null)?.name;
    void reportRenderFailure({ code, errorName: typeof name === "string" ? name : "Error", route: typeof window === "undefined" ? "" : window.location.pathname, chunk: false });
  }, [code, report]); // eslint-disable-line react-hooks/exhaustive-deps -- reported once per mount and failure
  return code;
}

/**
 * Error: the server's sentence (translated), and a retry that calls the same query's `refetch`. A refusal is not an error to retry:
 * it is delegated to NoPermission, which says why.
 */
export function ErrorState({ isArabic, error, onRetry, retrying = false, title, retryLabel }: { isArabic: boolean; error: unknown; onRetry?: () => unknown; retrying?: boolean; title?: string; retryLabel?: string }) {
  const lang = useOptionalLanguage() ?? resolveLanguage(isArabic);
  const refusal = isRefusal(error);
  const code = useFailureCode(error, !refusal);
  if (refusal) return <NoPermission isArabic={isArabic} error={error} />;
  return <div role="alert" data-screen-state="error" className="rounded-2xl border border-destructive/30 bg-danger-soft p-5 text-sm text-danger-soft-foreground">
    <div className="flex items-start gap-2">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <p className={title ? "mt-1" : "font-semibold"}>{getLocalizedProjectError(error, lang)}</p>
        <FailureCode label={pickLanguage(lang, { ar: "رمز المرجع:", en: "Reference:", ur: "حوالہ نمبر:" })} code={code} className="mt-1 text-xs" />
        {onRetry && <button type="button" disabled={retrying} onClick={() => void onRetry()} className="mt-3 min-h-[44px] rounded-lg border border-destructive bg-white px-4 font-semibold text-danger-soft-foreground disabled:opacity-60">{retryLabel ?? pickLanguage(lang, { ar: "أعد المحاولة", en: "Try again", ur: "دوبارہ کوشش کریں" })}</button>}
      </div>
    </div>
  </div>;
}

/** The sentence for a refusal: the server's own (it names the missing permission) when it sent one, otherwise a fixed one. */
export function refusalSentence(error: unknown, language: Language | boolean, scope: "screen" | "section" = "screen"): string {
  const lang = resolveLanguage(language);
  const messages = (error as ErrorLike)?.data?.projectError?.messages;
  if (messages) return messages[lang];
  if (scope === "section") return pickLanguage(lang, { ar: "لا تملك الصلاحية اللازمة لعرض هذا القسم.", en: "You do not have the permission needed to view this section.", ur: "اس حصے کو دیکھنے کے لیے درکار صلاحیت آپ کے پاس نہیں ہے۔" });
  return pickLanguage(lang, { ar: "لا تملك الصلاحية اللازمة لعرض هذه الشاشة.", en: "You do not have the permission needed to view this screen.", ur: "اس اسکرین کو دیکھنے کے لیے درکار صلاحیت آپ کے پاس نہیں ہے۔" });
}

/**
 * No permission: a sentence the person can act on. The server's own refusal sentence is used when it sent one (it names the missing
 * permission); otherwise the fixed sentence. Never a bare 403, never a blank.
 */
export function NoPermission({ isArabic, error, title, scope = "screen" }: { isArabic: boolean; error?: unknown; title?: string; scope?: "screen" | "section" }) {
  const lang = useOptionalLanguage() ?? resolveLanguage(isArabic);
  const sentence = refusalSentence(error, lang, scope);
  const next = pickLanguage(lang, { ar: "اطلب من مالك الشركة أو من يدير صلاحيات فريقك إضافتها لك، ثم أعد فتح الشاشة.", en: "Ask the company owner or whoever manages your team's permissions to grant it, then reopen this screen.", ur: "کمپنی کے مالک یا اپنی ٹیم کی صلاحیتیں منظم کرنے والے شخص سے یہ صلاحیت دینے کو کہیں، پھر یہ اسکرین دوبارہ کھولیں۔" });
  return <section role="note" data-screen-state="no-permission" className="rounded-2xl border border-border bg-muted p-5 text-sm text-foreground">
    <div className="flex items-start gap-3">
      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div>
        <p className="font-semibold">{title ?? (scope === "section" ? pickLanguage(lang, { ar: "لا صلاحية لعرض هذا القسم", en: "No permission to view this section", ur: "اس حصے کو دیکھنے کی اجازت نہیں" }) : null) ?? pickLanguage(lang, { ar: "لا صلاحية لعرض هذه الشاشة", en: "No permission to view this screen", ur: "اس اسکرین کو دیکھنے کی اجازت نہیں" })}</p>
        <p className="mt-1">{sentence}</p>
        <p className="mt-1 text-muted-foreground">{next}</p>
      </div>
    </div>
  </section>;
}

/**
 * A register that could not load, in the page's frame: its card, its own title, "Could not load: <title>" and the shared error surface with
 * a retry, in the page's language. Never a bare line of red text between the cards (D-3 design review of #222 and #232).
 */
export function SectionFailed({ title, error, isArabic, onRetry, retrying = false }: { title: string; error: unknown; isArabic: boolean; onRetry?: () => unknown; retrying?: boolean }) {
  const lang = useOptionalLanguage() ?? resolveLanguage(isArabic);
  return <section aria-label={title} className="rounded-2xl bg-card p-6 shadow-sm ring-1 ring-border">
    <h2 className="mb-3 font-semibold">{title}</h2>
    {/* a refusal is not an error to retry: it says, for this section, which permission is missing */}
    {isRefusal(error)
      ? <NoPermission isArabic={isArabic} error={error} scope="section" />
      : <ErrorState isArabic={isArabic} error={error} title={pickLanguage(lang, { ar: `تعذّر تحميل: ${title}`, en: `Could not load: ${title}`, ur: `لوڈ نہیں ہو سکا: ${title}` })} onRetry={onRetry} retrying={retrying} />}
  </section>;
}
