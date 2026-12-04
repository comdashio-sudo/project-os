import React from "react";
import { AlertCircle } from "lucide-react";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { isRefusal, LoadingSkeleton, refusalSentence, useFailureCode } from "@/components/ScreenStates";
import { type Language, pickLanguage, resolveLanguage } from "@/lib/language";
import { useOptionalLanguage } from "@/contexts/optionalLanguage";
import { failureCode, reportRenderFailure } from "@/components/RouteBoundary";
import { FailureCode } from "@/components/FailureCode";

type SectionErrorBoundaryProps = {
  children: React.ReactNode;
  title: string;
  isArabic: boolean;
};

type SectionErrorBoundaryState = { failed: boolean; code: string };

export class SectionErrorBoundary extends React.Component<SectionErrorBoundaryProps, SectionErrorBoundaryState> {
  state: SectionErrorBoundaryState = { failed: false, code: "" };

  // Q-68: a panel that fails shows a short code too, as the page and the app screens do, and the server logs the same code
  static getDerivedStateFromError(): Partial<SectionErrorBoundaryState> {
    return { failed: true, code: failureCode() };
  }

  componentDidUpdate(previousProps: SectionErrorBoundaryProps) {
    if (previousProps.title !== this.props.title && this.state.failed) this.setState({ failed: false, code: "" });
  }

  componentDidCatch(error: Error) {
    console.error("[Section] render failed", error.name, this.state.code); // name only: a message can carry data
    void reportRenderFailure({ code: this.state.code, errorName: error.name, route: typeof window === "undefined" ? "" : window.location.pathname, chunk: false });
  }

  render() {
    if (this.state.failed) {
      return <SectionMessage title={this.props.title} isArabic={this.props.isArabic} kind="error" code={this.state.code} onRetry={() => this.setState({ failed: false, code: "" })} />;
    }
    return this.props.children;
  }
}

/**
 * Every panel in a composed page gets its own boundary (G-100): a panel that fails to render says so in its own place, with a retry, and its
 * neighbours keep working. `titles` names the panels by their component name, so the message says which one failed.
 */
export function GuardedPanels({ children, isArabic, titles }: { children: React.ReactNode; isArabic: boolean; titles?: Record<string, { ar: string; en: string; ur: string }> }) {
  const lang = useOptionalLanguage() ?? resolveLanguage(isArabic);
  return <>{React.Children.map(children, (child, index) => {
    if (!React.isValidElement(child)) return child;
    const type = child.type as { displayName?: string; name?: string };
    const label = titles?.[type.displayName ?? type.name ?? ""];
    const title = label ? label[lang] : pickLanguage(lang, { ar: "هذا القسم", en: "This section", ur: "یہ حصہ" });
    return <SectionErrorBoundary key={child.key ?? index} title={title} isArabic={isArabic}>{child}</SectionErrorBoundary>;
  })}</>;
}

/** `error` is the source's error: a refusal says so in a sentence (the server's, when it sent one) instead of the generic failure copy. */
export function SectionMessage({ title, isArabic, language, kind, detail, onRetry, error, actions, code }: { title: string; isArabic: boolean; language?: Language; kind: "loading" | "empty" | "error" | "partial"; detail?: string; onRetry?: () => void; error?: unknown; actions?: React.ReactNode; /** Q-68: the R-code of a render failure (only a boundary sets it) */ code?: string }) {
  const contextLanguage = useOptionalLanguage();
  const lang = language ?? contextLanguage ?? resolveLanguage(isArabic);
  // I3-D: a section whose read failed shows an R-code too (a render failure brings its own from the boundary)
  const readFailure = kind === "error" && !code && error != null && !isRefusal(error);
  const ownCode = useFailureCode(error, readFailure);
  const shownCode = code ?? (readFailure ? ownCode : undefined);
  const copy = pickLanguage(lang, { ar: {
        loading: "جارٍ تحميل هذا القسم…",
        empty: "لا توجد بيانات لهذا القسم ضمن نطاق الوصول الحالي.",
        error: "تعذّر تحميل هذا القسم. بقية اللوحة ما زالت متاحة.",
        partial: "تتوفر بيانات جزئية فقط؛ يُشار إلى المصادر الناقصة أدناه.",
      }, en: {
        loading: "Loading this section…",
        empty: "No data is available for this section in the current access scope.",
        error: "This section could not be loaded. The rest of the dashboard remains available.",
        partial: "Only partial data is available; missing sources are identified below.",
      }, ur: {
        loading: "یہ حصہ لوڈ ہو رہا ہے…",
        empty: "موجودہ رسائی کے دائرے میں اس حصے کا کوئی ڈیٹا دستیاب نہیں۔",
        error: "یہ حصہ لوڈ نہیں ہو سکا۔ ڈیش بورڈ کا باقی حصہ دستیاب ہے۔",
        partial: "صرف جزوی ڈیٹا دستیاب ہے؛ غائب ذرائع نیچے بتائے گئے ہیں۔",
      } });
  const tone = kind === "error" ? "border-destructive/30 bg-danger-soft text-danger-soft-foreground" : kind === "partial" ? "border-warning/40 bg-warning-soft text-warning-soft-foreground" : "border-border bg-muted/30 text-muted-foreground";
  // Q-73 (2): a section still loading shows its title and grey rows in the shape of a table, never a spinner on a still panel
  if (kind === "loading") return <section aria-label={title} role="status" aria-busy="true" data-screen-state="loading" className={`rounded-[var(--radius-lg)] border p-5 ${tone}`}>
    <p className="text-sm font-semibold">{title}</p><span className="sr-only">{detail ?? copy.loading}</span>
    <div className="mt-3"><LoadingSkeleton shape="table" rows={3} /></div>
  </section>;
  return <section aria-label={title} className={`rounded-[var(--radius-lg)] border p-5 ${tone}`}>
    <div className="flex items-center gap-2 text-sm">
      <AlertCircle className="h-4 w-4" />
      <div><p className="font-semibold">{title}</p><p className="mt-1">{detail ?? (kind === "error" && isRefusal(error) ? refusalSentence(error, lang, "section") : copy[kind])}</p>{shownCode ? <FailureCode label={pickLanguage(lang, { ar: "رمز الخطأ للدعم:", en: "Error code for support:", ur: "سپورٹ کے لیے خرابی کا کوڈ:" })} code={shownCode} /> : null}{onRetry && <button type="button" className="mt-2 min-h-[44px] rounded-lg border border-current bg-white px-4 text-sm font-semibold" onClick={onRetry}>{pickLanguage(lang, { ar: "أعد المحاولة", en: "Try again", ur: "دوبارہ کوشش کریں" })}</button>}{actions ? <div className="mt-3">{actions}</div> : null}</div>
    </div>
  </section>;
}

/** The part of a tRPC query result a failure notice needs. */
export type SourceQuery = { error: unknown; isFetching?: boolean; refetch?: () => unknown };

/**
 * A data source that failed says so, in its own place, with the reason and a retry (G-100): before, a failed query left its list
 * empty, which looked exactly like "nothing here yet". `fallback` says what the person can still do without it (type the name by hand,
 * carry on without the chart). Renders nothing while the source is healthy.
 */
export function SourceNotice({ query, isArabic, title, fallback, className = "" }: { query: SourceQuery; isArabic: boolean; title: string; fallback?: string; className?: string }) {
  const lang = useOptionalLanguage() ?? resolveLanguage(isArabic);
  const failure = useFailureCode(query.error, Boolean(query.error) && !isRefusal(query.error));
  if (!query.error) return null;
  return <div role="alert" aria-label={title} className={`rounded-xl border border-warning/40 bg-warning-soft p-3 text-sm text-warning-soft-foreground ${className}`}>
    <p className="font-semibold">{pickLanguage(lang, { ar: `تعذّر تحميل: ${title}`, en: `Could not load: ${title}`, ur: `لوڈ نہیں ہو سکا: ${title}` })}</p>
    <p className="mt-1">{getLocalizedProjectError(query.error, lang)}{fallback ? ` ${fallback}` : ""}</p>
    {!isRefusal(query.error) && <FailureCode label={pickLanguage(lang, { ar: "رمز المرجع:", en: "Reference:", ur: "حوالہ نمبر:" })} code={failure} className="mt-1 text-xs" />}
    {query.refetch && <button type="button" disabled={query.isFetching} className="mt-2 min-h-[44px] rounded-lg border border-warning bg-white px-4 font-semibold disabled:opacity-60" onClick={() => void query.refetch?.()}>{pickLanguage(lang, { ar: "أعد المحاولة", en: "Try again", ur: "دوبارہ کوشش کریں" })}</button>}
  </div>;
}
