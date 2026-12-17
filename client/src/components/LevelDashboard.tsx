import React from "react";
import { PageMain } from "@/components/pageFrame";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ArrowDown } from "lucide-react";
import { Link } from "wouter";
import { formatAmount, formatNumber } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { useOptionalLanguage } from "@/contexts/optionalLanguage";
import { isRtlLanguage, pickLanguage, resolveLanguage } from "@/lib/language";
import { profitReasonText } from "@/lib/profitReasons";
import { LEVEL_IDS, LEVEL_NAMES, levelBelow, levelHref, type LevelId } from "@/lib/levels";

// The one layout the four level dashboards share (work order 13, item 6): where the person is (level n of 4), the one-click link to the
// level below, and the screen's own sections. The navigation bar is the server's own (`navigation.get`) for the matching context.


const copy = {
  ar: { level: "المستوى", of: "من", down: (name: string) => `انتقل إلى مستوى: ${name}`, lowest: "أدنى مستوى: لا مستوى تحته.", label: "المستويات", chooseProject: "انتقل إلى مشروع", chooseLabel: "المشاريع في هذا المستوى" },
  en: { level: "Level", of: "of", down: (name: string) => `Go to the level: ${name}`, lowest: "This is the lowest level.", label: "Levels", chooseProject: "Go to a project", chooseLabel: "Projects in this level" },
  ur: { level: "سطح", of: "میں سے", down: (name: string) => `${name} سطح پر جائیں`, lowest: "یہ سب سے نچلی سطح ہے۔", label: "سطحیں", chooseProject: "پروجیکٹ پر جائیں", chooseLabel: "اس سطح کے پروجیکٹ" },
};

/** One link below this level, for a level that descends to several places (the portfolio: one link per project of the comparison). */
export type BelowLink = { id: string; label: string; href: string };

export function LevelDashboard({ level, tenantId, projectId, title, belowHref, belowLinks, children }: {
  level: LevelId;
  tenantId: string;
  projectId?: string;
  title: string;
  /** Overrides the default link down; `null` removes the link. */
  belowHref?: string | null;
  /** When given, the screen chooses where to go down: one link per place (the portfolio's projects), and no single link. */
  belowLinks?: readonly BelowLink[];
  children: React.ReactNode;
}) {
  const { isArabic } = useLanguage();
  const language = useOptionalLanguage() ?? resolveLanguage(isArabic);
  const isRtl = isRtlLanguage(language);
  const t = copy[language];
  const names = LEVEL_NAMES[level];
  const below = levelBelow(level);
  const href = belowHref !== undefined ? belowHref : below ? levelHref(tenantId, below, projectId) : null;
  return <PageMain dir={isRtl ? "rtl" : "ltr"} lang={language} data-level={level} className="text-foreground">
    <div className="flex flex-col gap-5 [&>*]:min-w-0">
      <div className="flex justify-end empty:hidden"><LanguageToggle /></div>
      <section className="space-y-3">
        <p className="text-xs font-semibold tracking-wide text-primary" data-level-position>{`${t.level} ${LEVEL_IDS.indexOf(level) + 1} ${t.of} ${LEVEL_IDS.length} · ${names[language]}`}</p>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {belowLinks && belowLinks.length > 0 && below
          ? <nav aria-label={t.chooseLabel} data-level-down="" className="flex flex-wrap gap-2">
              {belowLinks.map(link => <Link key={link.id} href={link.href} data-level-down-item={link.id} className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius)] bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
                <span>{`${t.chooseProject}: ${link.label}`}</span>
              </Link>)}
            </nav>
          : below && href
          ? <Link href={href} data-level-down="" className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius)] bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
              <span>{t.down(LEVEL_NAMES[below][language])}</span>
            </Link>
          : below === null ? <p className="text-sm text-muted-foreground" data-level-lowest="">{t.lowest}</p> : null}
      </section>
      {children}
    </div>
  </PageMain>;
}

export function LevelSection({ id, title, children, action }: { id: string; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return <section aria-labelledby={id} data-section={id} className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-border">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id={id} className="font-semibold">{title}</h2>
      {action}
    </div>
    <div className="mt-4">{children}</div>
  </section>;
}

/** A figure the server computed as unavailable for this project (not a missing route): said plainly, not as a zero. */
/** «Not available», with its reason when the read gives one (Q-102: «غير متاح» وسببه بدل القيمة). */
/** `inTable`: the reason wraps inside a narrow cell instead of stretching the row (table cells do not wrap by default, TableScroll). */
export function NotAvailable({ isArabic, reason, inTable = false }: { isArabic: boolean; reason?: string | null; inTable?: boolean }) {
  const language = useOptionalLanguage() ?? resolveLanguage(isArabic);
  const label = pickLanguage(language, { ar: "غير متاح", en: "Not available", ur: "دستیاب نہیں" });
  const why = reason ? profitReasonText(language, reason) : null;
  return <span className={inTable ? "inline-block min-w-[8rem] max-w-[12rem] whitespace-normal text-xs leading-5 text-muted-foreground" : "text-muted-foreground"} data-unavailable-reason={reason ?? undefined}>{why ? `${label}: ${why}` : label}</span>;
}

/**
 * Q-102: a count from the levels' read (`sources` on each project) is shown only when its source has data for that project. With no record
 * (no schedule, nothing sent to the consultant…) the 0 means "nothing to count", and a failed read means no value at all: both read «not
 * available» with the reason instead of a 0 that looks like a result.
 */
export type KpiSourceName = "schedule" | "consultant" | "quality" | "stock";
export type KpiSourceState = "ok" | "none" | "failed";
const sourceCopy = {
  ar: { na: "غير متاح", failed: "تعذّر قراءة المصدر", none: { schedule: "لا جدول زمني", consultant: "لم يُرسل شيء للاستشاري", quality: "لا فحص ولا عدم مطابقة", stock: "لا حد طلب مضبوط" },
    covers: (ok: number, total: number) => `يشمل ${ok} من ${total} مشروع لها بيانات`, failedIn: (n: number) => `تعذّر المصدر في ${n}`, mean: (n: number, total: number) => `متوسط بسيط لتقدم ${n} من ${total} مشروع لها وحدات` },
  en: { na: "Not available", failed: "The source could not be read", none: { schedule: "No schedule", consultant: "Nothing sent to the consultant", quality: "No inspection or non-conformance", stock: "No reorder level set" },
    covers: (ok: number, total: number) => `Covers ${ok} of ${total} projects with data`, failedIn: (n: number) => `Source failed for ${n}`, mean: (n: number, total: number) => `Plain mean of the progress of ${n} of ${total} projects with units` },
  ur: { na: "دستیاب نہیں", failed: "ماخذ پڑھا نہ جا سکا", none: { schedule: "کوئی شیڈول نہیں", consultant: "مشیر کو کچھ نہیں بھیجا گیا", quality: "کوئی معائنہ یا عدم مطابقت نہیں", stock: "دوبارہ آرڈر کی کوئی سطح مقرر نہیں" },
    covers: (ok: number, total: number) => `ڈیٹا والے ${total} میں سے ${ok} پروجیکٹس شامل`, failedIn: (n: number) => `${n} میں ماخذ ناکام`, mean: (n: number, total: number) => `اکائیوں والے ${total} میں سے ${n} پروجیکٹس کی پیش رفت کا سادہ اوسط` },
};
export function useSourceCopy(isArabic: boolean) {
  const language = useOptionalLanguage() ?? resolveLanguage(isArabic);
  return pickLanguage(language, sourceCopy);
}

export function SourceCount({ source, state, value, isArabic }: { source: KpiSourceName; state: KpiSourceState; value: number; isArabic: boolean }) {
  const t = useSourceCopy(isArabic);
  if (state === "ok") return <span data-source={source} data-source-state="ok">{value}</span>;
  return <span data-source={source} data-source-state={state} className="inline-block min-w-[8rem] max-w-[12rem] whitespace-normal text-xs leading-5 text-muted-foreground">{t.na}: {state === "failed" ? t.failed : t.none[source]}</span>;
}

/**
 * The SPI of one project in a level table, with the source it comes from under it (owner's order 16-12): a project whose WBS items carry no progress shows
 * the weights board's SPI (actual ÷ planned to date), one with WBS progress shows EV ÷ PV. Both can sit in the same column, so each cell says which it is.
 */
const spiSourceCopy = {
  ar: { weights: "من جدول الأوزان", evm: "EV ÷ PV" },
  en: { weights: "From the weights table", evm: "EV ÷ PV" },
  ur: { weights: "وزن کی جدول سے", evm: "EV ÷ PV" },
};
export function SpiValue({ value, source, isArabic }: { value: number; source: "evm" | "weights" | null; isArabic: boolean }) {
  const language = useOptionalLanguage() ?? resolveLanguage(isArabic);
  const t = pickLanguage(language, spiSourceCopy);
  return <><bdi>{formatIndex(value)}</bdi>{source ? <>{" "}<span className="block text-xs font-normal leading-5 text-muted-foreground" data-spi-source={source}>{t[source]}</span></> : null}</>;
}

/** The total of one count over several projects: «not available» when no project has data, and which projects it covers when only some do. */
export function sourceTotal(t: ReturnType<typeof useSourceCopy>, source: KpiSourceName, coverage: Record<KpiSourceState, number>, projectCount: number, value: number): { value: string; note: string | null; state: KpiSourceState } {
  if (coverage.ok === 0) return { value: `${t.na}: ${coverage.failed > 0 ? t.failed : t.none[source]}`, note: null, state: coverage.failed > 0 ? "failed" : "none" };
  const notes = [coverage.ok < projectCount ? t.covers(coverage.ok, projectCount) : null, coverage.failed > 0 ? t.failedIn(coverage.failed) : null].filter(Boolean);
  return { value: String(value), note: notes.length ? notes.join(" · ") : null, state: "ok" };
}

export function formatMoney(value: number, currency: string | null | undefined): string {
  // owner's order 15-12: an amount of a thousand or more is read in whole riyals on a figure («382,356,758 SAR», not «382,356,758.44 SAR» broken over two lines)
  const digits = formatAmount(value, Math.abs(value) >= 1000 ? 0 : 2);
  return currency ? `${digits} ${currency}` : digits;
}
export const formatIndex = (value: number | null | undefined) => value === null || value === undefined ? "—" : formatNumber(value, 2);
export const formatPercent = (value: number | null | undefined) => value === null || value === undefined ? "—" : `${formatNumber(value, 1)}%`;
