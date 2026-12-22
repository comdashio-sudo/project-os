// DASHIO Invest, the weekly summary of a kept study (owner 2026-12-22, migration 0083). Pure: no database, no clock, no network.
// One mail per person, Arabic first with the English under it like every other notification of the platform, one line per study they switched it on for:
// how its latest follow-up reads beside the plan (go / review / no), how far the expected profit moved, and how many warnings stand. It links to the page
// instead of quoting the study, and it never names a figure the person did not see on the page themselves.

export type WeeklyVerdict = "go" | "review" | "no";
export type WeeklyStudyLine = { name: string; planVerdict: WeeklyVerdict; nowVerdict: WeeklyVerdict | null; netProfitChange: number | null; warnings: number; asOfMonth: number | null };
export type InvestWeeklyEmail = { subject: string; text: string; html: string };

/** A study is followed every seven days: one summary per study at most in that time, whatever the daily job does. */
export const WEEKLY_SUMMARY_GAP_MS = 7 * 24 * 60 * 60 * 1000;
/** True when this study may get a summary at `now`: switched on, and none sent in the last seven days. */
export const summaryDue = (study: { weeklySummary: boolean; lastSummaryAt: Date | null }, now: Date) => study.weeklySummary && (study.lastSummaryAt === null || now.getTime() - study.lastSummaryAt.getTime() >= WEEKLY_SUMMARY_GAP_MS);

const VERDICT = { ar: { go: "مجدية", review: "تحتاج مراجعة", no: "غير مجدية" }, en: { go: "viable", review: "needs a review", no: "not viable" } } as const;
const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clip = (value: string, length: number) => (value.length > length ? `${value.slice(0, length - 1)}…` : value);
// Western digits with thousands separators in both languages, as the page prints amounts (client/src/ds/format.ts)
const amount = (value: number) => Math.round(Math.abs(value)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");

function lineOf(study: WeeklyStudyLine, lang: "ar" | "en") {
  const name = clip(study.name.trim() || "—", 80);
  if (study.nowVerdict === null) return lang === "ar" ? `• ${name}: لا متابعة مسجّلة بعد. الخطة ${VERDICT.ar[study.planVerdict]}.` : `• ${name}: no follow-up recorded yet. The plan is ${VERDICT.en[study.planVerdict]}.`;
  const change = study.netProfitChange ?? 0;
  const moved = Math.round(change) === 0
    ? (lang === "ar" ? "الربح المتوقع كما في الخطة" : "expected profit as planned")
    : lang === "ar" ? `الربح المتوقع ${change < 0 ? "أقل" : "أعلى"} من الخطة بـ ${amount(change)} ريال` : `expected profit SAR ${amount(change)} ${change < 0 ? "below" : "above"} the plan`;
  const warnings = study.warnings === 0 ? "" : lang === "ar" ? ` · ${study.warnings === 1 ? "تنبيه واحد" : study.warnings === 2 ? "تنبيهان" : `${study.warnings} تنبيهات`}` : ` · ${study.warnings} warning${study.warnings === 1 ? "" : "s"}`;
  const month = study.asOfMonth === null ? "" : lang === "ar" ? ` (حتى الشهر ${study.asOfMonth})` : ` (to month ${study.asOfMonth})`;
  return lang === "ar"
    ? `• ${name}${month}: الآن ${VERDICT.ar[study.nowVerdict]} والخطة ${VERDICT.ar[study.planVerdict]} · ${moved}${warnings}.`
    : `• ${name}${month}: now ${VERDICT.en[study.nowVerdict]}, the plan ${VERDICT.en[study.planVerdict]} · ${moved}${warnings}.`;
}

/** Null when no study is in it: an empty summary is noise. */
export function investWeeklyEmail(input: { studies: readonly WeeklyStudyLine[]; link: string | null }): InvestWeeklyEmail | null {
  if (!input.studies.length) return null;
  const ar = ["ملخصك الأسبوعي لدراسات Dashio Invest:", ...input.studies.map(study => lineOf(study, "ar")), "أضف متابعة جديدة على الصفحة لتتحدث القراءة."];
  const en = ["Your weekly Dashio Invest summary:", ...input.studies.map(study => lineOf(study, "en")), "Add a new follow-up on the page to update the reading."];
  const stopAr = "لإيقاف هذا الملخص: افتح الدراسة في «متابعة المشروع» وأطفئ «الملخص الأسبوعي بالبريد».";
  const stopEn = 'To stop this summary: open the study under "Following the project" and switch off "Weekly email summary".';
  const linkAr = input.link ? [`فتح Dashio Invest: ${input.link}`] : [];
  const linkEn = input.link ? [`Open Dashio Invest: ${input.link}`] : [];
  const text = [...ar, ...linkAr, stopAr, "", "—", "", ...en, ...linkEn, stopEn].join("\n");
  const block = (lines: string[], dir: "rtl" | "ltr", label: string, stop: string) =>
    `<div dir="${dir}" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.7">${lines.map(line => `<p style="margin:0 0 6px">${escapeHtml(line)}</p>`).join("")}`
    + `${input.link ? `<p style="margin:10px 0 0"><a href="${escapeHtml(input.link)}">${escapeHtml(label)}</a></p>` : ""}<p style="margin:10px 0 0;font-size:13px">${escapeHtml(stop)}</p></div>`;
  const html = `${block(ar, "rtl", "فتح Dashio Invest", stopAr)}<hr style="margin:18px 0;border:0;border-top:1px solid #ddd"/>${block(en, "ltr", "Open Dashio Invest", stopEn)}`;
  const count = input.studies.length;
  return { subject: `ملخص Dashio Invest الأسبوعي (${count}) | Dashio Invest weekly summary (${count})`, text, html };
}
