// Q-104: the in-product analysis agent. It READS the PMO board's own sources, ANALYSES them and DRAFTS; it cannot send, change, approve, invite or delete,
// and every answer says what it rests on (source and data date), how sure it is (confidence, lowered by missing or old data and with the reason named)
// and a suggested next step the person takes themselves. It is a rule-based reader, not a language model, and it shows no amount of money.
import React from "react";
import { Link } from "wouter";
import { Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CheckedForm } from "@/components/CheckedForm";
import { formatDateTime, formatNumber } from "@/components/ds/format";
import { SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";

type Text = { ar: string; en: string; ur: string };
const T = (ar: string, en: string, ur: string): Text => ({ ar, en, ur });

const L = {
  title: T("مساعد التحليل", "Analysis assistant", "تجزیاتی معاون"),
  intro: T("يقرأ بيانات لوحة PMO التي تراها أنت فقط ويحلّلها ويصوغ مسودات. لا يرسل ولا يعدّل ولا يعتمد ولا يدعو، ولا يعرض مبالغ مالية.", "Reads and analyses the PMO board data you are allowed to see, and drafts. It does not send, change, approve or invite, and it shows no amounts of money.", "صرف وہی PMO بورڈ ڈیٹا پڑھتا اور تجزیہ کرتا ہے جو آپ دیکھ سکتے ہیں، اور مسودے بناتا ہے۔ نہ بھیجتا ہے، نہ بدلتا ہے، نہ منظور کرتا ہے، اور کوئی رقم نہیں دکھاتا۔"),
  label: T("اسأل عن الجدول أو الاستثناءات أو حداثة البيانات", "Ask about the schedule, exceptions or data freshness", "شیڈول، استثناءات یا ڈیٹا کی تازگی کے بارے میں پوچھیں"),
  ask: T("اسأل", "Ask", "پوچھیں"),
  loading: T("أقرأ المصادر…", "Reading the sources…", "ذرائع پڑھ رہا ہوں…"),
  s1: T("ما المشاريع المتأخرة؟", "Which projects are late?", "کون سے پروجیکٹ تاخیر کا شکار ہیں؟"),
  s2: T("ما الذي يحتاج قرارًا اليوم؟", "What needs a decision today?", "آج کس فیصلے کی ضرورت ہے؟"),
  s3: T("هل بيانات الجدول قديمة؟", "Is the schedule data old?", "کیا شیڈول ڈیٹا پرانا ہے؟"),
  why: T("السبب", "Why", "وجہ"),
  sources: T("المصدر وتاريخ البيانات", "Source and data date", "ذریعہ اور ڈیٹا کی تاریخ"),
  noDate: T("بلا تاريخ بيانات", "no data date", "ڈیٹا کی تاریخ نہیں"),
  confidence: T("الثقة", "Confidence", "اعتماد"),
  nextStep: T("الخطوة المقترحة", "Suggested next step", "تجویز کردہ اگلا قدم"),
  open: T("افتح لوحة PMO", "Open the PMO board", "PMO بورڈ کھولیں"),
  days: T("يوم", "days", "دن"),
  draftTitle: T("مسودة للمراجعة — لم يُنفَّذ شيء", "Draft for review — nothing was done", "جائزے کے لیے مسودہ — کچھ نہیں کیا گیا"),
  draftBody: T("لا أستطيع الإرسال أو التعديل أو الاعتماد أو الدعوة أو الحذف. هذه صياغة طلبك لتراجعها وتنفّذها بنفسك من الشاشة المختصة، بعد موافقتك وتأكيدك النهائي هناك.", "I cannot send, change, approve, invite or delete. This is your request as a draft for you to review and carry out yourself on the proper screen, after your own approval and final confirmation there.", "میں بھیج، بدل، منظور، مدعو یا حذف نہیں کر سکتا۔ یہ آپ کی درخواست کا مسودہ ہے تاکہ آپ متعلقہ اسکرین پر اپنی منظوری اور حتمی تصدیق کے بعد خود عمل کریں۔"),
  unknown: T("لم أفهم السؤال. جرّب أحد الأسئلة المقترحة أعلاه.", "I could not place that question. Try one of the suggestions above.", "میں سوال سمجھ نہیں سکا۔ اوپر کی تجاویز میں سے کوئی آزمائیں۔"),
};
const HEADLINE: Record<string, Text> = {
  DELAYS_FOUND: T("مشاريع متأخرة عن خطها الأساسي", "projects behind their baseline", "بنیادی منصوبے سے پیچھے پروجیکٹ"),
  NO_DELAYS: T("لا مشروع متأخرًا بين ما يمكن مقارنته", "no project behind among those that can be compared", "قابلِ موازنہ پروجیکٹوں میں کوئی پیچھے نہیں"),
  NOTHING_COMPARABLE: T("لا مشروع يمكن مقارنته بخطه الأساسي، فلا حكم على التأخر", "no project can be compared with a baseline, so lateness is unknown", "کسی پروجیکٹ کا بنیادی منصوبے سے موازنہ ممکن نہیں، تاخیر نامعلوم"),
  EXCEPTIONS_FOUND: T("استثناءات اليوم", "exceptions today", "آج کے استثناءات"),
  NO_EXCEPTIONS: T("لا استثناءات اليوم في المسجَّل", "no exceptions today in what is recorded", "ریکارڈ شدہ میں آج کوئی استثناء نہیں"),
  SOME_OLD: T("مشاريع ببيانات جدول قديمة أو بلا تاريخ", "projects with old or undated schedule data", "پرانے یا بغیر تاریخ شیڈول ڈیٹا والے پروجیکٹ"),
  ALL_FRESH: T("بيانات الجدول حديثة لكل المشاريع", "schedule data is fresh for every project", "ہر پروجیکٹ کا شیڈول ڈیٹا تازہ ہے"),
};
const CONFIDENCE: Record<string, Text> = { high: T("عالية", "High", "اعلیٰ"), medium: T("متوسطة", "Medium", "درمیانہ"), low: T("منخفضة", "Low", "کم") };
const REASON: Record<string, Text> = {
  NO_DATA: T("لا بيانات كافية", "no data to rest on", "کوئی ڈیٹا نہیں"),
  SOME_STALE: T("بعض المشاريع ببيانات قديمة", "some projects have old data", "کچھ پروجیکٹوں کا ڈیٹا پرانا ہے"),
  ALL_STALE: T("بيانات كل المشاريع قديمة", "every project's data is old", "تمام پروجیکٹوں کا ڈیٹا پرانا ہے"),
  MISSING_BASELINE: T("بعض المشاريع بلا خط أساسي", "some projects have no baseline", "کچھ پروجیکٹوں کا بنیادی منصوبہ نہیں"),
  NO_DATA_DATE: T("بعض المشاريع بلا تاريخ بيانات", "some projects have no data date", "کچھ پروجیکٹوں کی ڈیٹا تاریخ نہیں"),
  SOURCE_FAILED: T("تعذّرت قراءة المصدر", "the source could not be read", "ذریعہ پڑھا نہ جا سکا"),
};
const NEXT: Record<string, Text> = {
  OPEN_PMO_BOARD: T("راجع المشاريع في لوحة PMO ثم قرّر.", "Review these projects on the PMO board, then decide.", "یہ پروجیکٹ PMO بورڈ پر دیکھیں، پھر فیصلہ کریں۔"),
  REFRESH_SCHEDULE: T("حدّث جدول هذه المشاريع قبل الاعتماد على أي رقم.", "Update these projects' schedules before relying on any figure.", "کسی بھی عدد پر انحصار سے پہلے ان پروجیکٹوں کا شیڈول اپڈیٹ کریں۔"),
  REVIEW_DRAFT: T("راجع المسودة ونفّذها بنفسك.", "Review the draft and carry it out yourself.", "مسودہ دیکھیں اور خود عمل کریں۔"),
  ASK_ONE_OF: T("اختر أحد الأسئلة المقترحة.", "Pick one of the suggested questions.", "تجویز کردہ سوالات میں سے کوئی چنیں۔"),
  ASK_ADMIN_ACCESS: T("اطلب من مدير الشركة منحك صلاحية لوحة PMO.", "Ask the company admin to give you PMO board access.", "کمپنی ایڈمن سے PMO بورڈ تک رسائی مانگیں۔"),
  RETRY_LATER: T("أعد المحاولة بعد قليل.", "Try again shortly.", "تھوڑی دیر بعد دوبارہ کوشش کریں۔"),
};
const UNAVAILABLE: Record<string, Text> = {
  NO_PERMISSION: T("غير متاح: لا تملك صلاحية قراءة هذه البيانات.", "Not available: you do not have access to this data.", "دستیاب نہیں: آپ کو اس ڈیٹا تک رسائی نہیں۔"),
  SOURCE_FAILED: T("غير متاح: تعذّرت قراءة المصدر الآن، ولا حكم على حالة المشاريع.", "Not available: the source could not be read now, so nothing can be said about the projects.", "دستیاب نہیں: ذریعہ ابھی نہیں پڑھا جا سکا، اس لیے پروجیکٹوں کے بارے میں کچھ نہیں کہا جا سکتا۔"),
};
const SOURCE: Record<string, Text> = { "dashboards.pmoSchedule": T("مقارنة الجدول (PMO)", "Schedule comparison (PMO)", "شیڈول موازنہ (PMO)"), "dashboards.pmoTodayExceptions": T("استثناءات اليوم (PMO)", "Today's exceptions (PMO)", "آج کے استثناءات (PMO)") };
const ITEM: Record<string, Text> = {
  no_data_date: T("بلا تاريخ بيانات", "no data date", "ڈیٹا کی تاریخ نہیں"),
  stale: T("بيانات قديمة منذ", "old data, age", "پرانا ڈیٹا، عمر"),
  delay_days: T("متأخر عن الأساسي بـ", "behind the baseline by", "بنیادی منصوبے سے پیچھے"),
  health_red: T("صحة المشروع حمراء", "project health is red", "پروجیکٹ کی صحت سرخ"), health_amber: T("صحة المشروع عنبرية", "project health is amber", "پروجیکٹ کی صحت زرد"),
  forecast_finish_delayed: T("توقع الإنهاء متأخر عن المخطط", "forecast finish is behind plan", "متوقع اختتام منصوبے سے پیچھے"),
  high_risk: T("خطر مرتفع", "high risk", "زیادہ خطرہ"), critical_issue: T("قضية حرجة", "critical issue", "اہم مسئلہ"), overdue_action: T("إجراء متأخر", "overdue action", "تاخیر شدہ کارروائی"),
  material_reorder_required: T("مادة تحتاج إعادة طلب", "material to reorder", "مواد دوبارہ منگوانی ہے"), open_change: T("تغيير مفتوح", "open change", "کھلی تبدیلی"),
};
const itemText = (kind: string, tx: (text: Text) => string) => (ITEM[kind] ? tx(ITEM[kind]) : ITEM[kind.split(":")[1] ?? ""] ? tx(ITEM[kind.split(":")[1]]) : tx(T("استثناء", "Exception", "استثناء")));
const inputClass = "min-h-11 w-full rounded-[var(--radius-sm)] border border-input bg-background px-3 text-sm";

export function ProductAgentPanel({ tenantId }: { tenantId: string }) {
  const { language, isArabic } = useLanguage(); const tx = (text: Text) => pickLanguage(language, text);
  const [draft, setDraft] = React.useState(""); const [asked, setAsked] = React.useState<string | null>(null);
  const query = trpc.agent.ask.useQuery({ tenantId, question: asked ?? "" }, { enabled: asked !== null, retry: false });
  const reply = query.data;
  const ask = (question: string) => { const clean = question.trim(); if (clean.length >= 2) setAsked(clean); };
  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius)] border border-border bg-card p-4" data-product-agent aria-label={tx(L.title)}>
      <div className="flex items-center gap-2"><Bot aria-hidden className="h-5 w-5 text-primary" /><h2 className="text-base font-semibold">{tx(L.title)}</h2></div>
      <p className="text-sm text-muted-foreground">{tx(L.intro)}</p>
      <div className="flex flex-wrap gap-2">{[L.s1, L.s2, L.s3].map(item => <Button key={item.en} type="button" variant="outline" className="min-h-11" onClick={() => { setDraft(tx(item)); ask(tx(item)); }}>{tx(item)}</Button>)}</div>
      <CheckedForm aria-label={tx(L.title)} className="flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={event => { event.preventDefault(); ask(draft); }}>
        <label className="flex flex-1 flex-col gap-1 text-sm"><span>{tx(L.label)}</span><input className={inputClass} required minLength={2} maxLength={300} value={draft} onChange={event => setDraft(event.target.value)} /></label>
        <Button type="submit" className="min-h-11" disabled={query.isFetching}>{tx(L.ask)}</Button>
      </CheckedForm>
      <SourceNotice query={query} isArabic={isArabic} title={tx(L.title)} />
      {query.isFetching && asked ? <p role="status" className="text-sm text-muted-foreground">{tx(L.loading)}</p> : null}
      {reply && !query.isFetching ? (
        <div className="flex flex-col gap-3" data-agent-reply={reply.kind}>
          {reply.kind === "unavailable" ? <p role="alert" className="rounded-[var(--radius-sm)] border border-warning/40 bg-warning-soft p-3 text-sm text-warning-soft-foreground">{tx(UNAVAILABLE[reply.unavailableReason ?? "SOURCE_FAILED"])}</p> : null}
          {reply.kind === "unknown" ? <p className="text-sm">{tx(L.unknown)}</p> : null}
          {reply.kind === "refused_action" && reply.draft ? (
            <div className="flex flex-col gap-2 rounded-[var(--radius-sm)] border border-border bg-muted/40 p-3" data-agent-draft>
              <p className="text-sm font-semibold">{tx(L.draftTitle)}</p>
              <p className="whitespace-pre-wrap text-sm" dir="auto">{reply.draft.text}</p>
              <p className="text-xs text-muted-foreground">{tx(L.draftBody)}</p>
            </div>
          ) : null}
          {reply.kind === "answer" ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold">{formatNumber(reply.headline.count)} / {formatNumber(reply.headline.total)} — {tx(HEADLINE[reply.headline.code] ?? HEADLINE.NO_DELAYS)}</p>
              {reply.items.length ? <ul className="flex flex-col gap-2">{reply.items.map((item, index) => (
                <li key={`${item.projectId}-${index}`} className="rounded-[var(--radius-sm)] border border-border p-3 text-sm">
                  <span className="font-semibold" dir="ltr">{item.code}</span> · {item.name} — {itemText(item.kind, tx)}{typeof item.value === "number" ? ` ${formatNumber(item.value)} ${tx(L.days)}` : ""}
                  {item.asOf ? <span className="block text-xs text-muted-foreground">{formatDateTime(item.asOf, language)}</span> : null}
                  <Link href={item.link.href} className="mt-1 inline-flex min-h-11 items-center text-primary underline">{tx(L.open)}</Link>
                </li>))}</ul> : null}
            </div>
          ) : null}
          {reply.sources.length ? <p className="text-xs text-muted-foreground" data-agent-sources>{tx(L.sources)}: {reply.sources.map(source => `${tx(SOURCE[source.id])} — ${source.asOf ? formatDateTime(source.asOf, language) : tx(L.noDate)}`).join(" · ")}</p> : null}
          {reply.kind === "answer" || reply.kind === "unavailable" ? <p className="text-xs" data-agent-confidence={reply.confidence}>{tx(L.confidence)}: <span className="font-semibold">{tx(CONFIDENCE[reply.confidence])}</span>{reply.confidenceReasons.length ? ` — ${tx(L.why)}: ${reply.confidenceReasons.map(reason => tx(REASON[reason])).join(language === "en" ? ", " : "، ")}` : ""}</p> : null}
          {NEXT[reply.nextStep] ? <p className="text-xs text-muted-foreground">{tx(L.nextStep)}: {tx(NEXT[reply.nextStep])}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
