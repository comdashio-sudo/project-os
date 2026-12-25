import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/profitabilityView";
import { COLLECTIONS_SCENE as S } from "@shared/storeScenes/collections";
import React, { useEffect, useRef, useState } from "react";
import "./scenes.css";
import "./collections.css";

// Owner 2026-12-23 («اريد ابداع في الموضوع وليس شيئاً عادياً»): in place of the same three steps and three ticks on every offer, the offer page shows the
// agent itself at work. Collections Agent: the invoices sheet of a made-up contractor, read by the agent's own engine (server/domain/collections.ts). The
// object is the ageing shelf: one lane per debtor, each invoice a marker standing at its days late across the five ageing buckets, coloured by the
// debtor's reminder stage. The one touch is «today»: a week on, two weeks on, if nothing is paid; the invoices slide toward 90+, the late money grows and
// stages change, each day one run of the engine. Beside it, the exact WhatsApp reminder the agent drafted for the first debtor on today's board, the rule
// that set its stage, the sheet cell it was read from and the lines it left out. Drawn at build time on today, so nothing moves when the page starts; it
// steps through the two weeks once when its shelf comes into view, unless the person asked for less motion, and any touch takes over.

type Day = (typeof S.days)[number];
type Stage = "polite" | "firm" | "final";
type Bucket = "not_due" | "d1_30" | "d31_60" | "d61_90" | "d90_plus";
type Skip = (typeof S.skipped)[number]["reason"];
const BUCKETS: readonly Bucket[] = ["not_due", "d1_30", "d31_60", "d61_90", "d90_plus"];
const NAMES = Object.fromEntries(S.debtors.map(debtor => [debtor.key, debtor.name])) as Record<string, { ar: string; en: string }>;

/** Arabic counts by number: one, two, 3–10 (plural), 11 and over (singular accusative): «يوم واحد، يومان، 5 أيام، 31 يوماً». */
const arCount = (n: number, [one, two, few, many]: readonly [string, string, string, string]) => (n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`);
const arDays = (n: number) => arCount(n, ["يوم واحد", "يومان", "أيام", "يوماً"]);
const enDays = (n: number) => (n === 1 ? "1 day" : `${n} days`);
const TEXT = {
  ar: {
    sheet: (company: string) => `فواتير ${company}`, lines: (n: number) => `ملف مثال · ${arCount(n, ["سطر واحد", "سطران", "أسطر", "سطراً"])} من جدول Excel`, title: "من يدفع أولاً، وكم تأخّر؟",
    late: (m: string) => `${m} متأخرة`, first: (name: string, n: number) => `ابدأ ب${name}: متأخرة ${arDays(n)}`, notDue: (m: string) => `${m} لم يحن موعدها`, board: (n: number) => `${arCount(n, ["تذكير واحد", "تذكيران", "تذكيرات", "تذكيراً"])} على لوحة اليوم`,
    laneLate: (m: string) => `${m} متأخرة`, laneOpen: (m: string) => `${m} لم يحن`, laneAria: (name: string, amount: string, n: number, stage: string) => `${name}: ${amount}، أقدمها ${n > 0 ? `متأخرة ${arDays(n)}` : `يستحق بعد ${arDays(-n)}`}، ${stage}`,
    axis: "أيام التأخير", buckets: { not_due: "لم يحن", d1_30: "1–30", d31_60: "31–60", d61_90: "61–90", d90_plus: "أكثر من 90" } as Record<Bucket, string>,
    stages: { polite: "ودّي", firm: "حازم", final: "أخير" } as Record<Stage, string>, none: "لا تذكير بعد",
    control: "حرّك اليوم، إن لم يُسدَّد شيء", offsets: ["اليوم", "بعد أسبوع", "بعد أسبوعين"], offsetAria: (label: string, date: string) => `${label}: ${date}`,
    draft: (name: string) => `مسودة واتساب إلى ${name}`, sends: "لا يرسل شيئاً: تفتحها في واتسابك وتضغط إرسال بنفسك",
    rule: "لماذا هذه المرحلة", why: (stage: string, n: number, firm: number, final: number) => `${stage} لأن أقدم فاتورة متأخرة ${arDays(n)}: الحازم من اليوم ${firm}، والأخير من ${final}.`,
    cadence: (last: string, date: string, stage: string, n: number) => `آخر تذكير ${last} في ${date}، والتذكير ال${stage} يتكرر كل ${arDays(n)}.`,
    source: "من أين قرأها", arrow: "←", row: (n: number) => `السطر ${n}`,
    skipped: (n: number) => `تُرك ${arCount(n, ["سطر واحد", "سطران", "أسطر", "سطراً"])}، ولكل سطر سببه:`, skip: { ALREADY_PAID: "مدفوعة بالكامل", DUPLICATE: "مكررة", TOTAL_LINE: "سطر إجمالي" } as Partial<Record<Skip, string>>,
    note: "أرقام مثال من وكيل التحصيل نفسه، على ملف فواتير مختلَق.",
  },
  en: {
    sheet: (company: string) => `${company}'s invoices`, lines: (n: number) => `Sample file · ${n} lines from an Excel sheet`, title: "Who pays first, and how late?",
    late: (m: string) => `${m} overdue`, first: (name: string, n: number) => `Start with ${name}: ${enDays(n)} late`, notDue: (m: string) => `${m} not due yet`, board: (n: number) => (n === 1 ? "1 reminder on today's board" : `${n} reminders on today's board`),
    laneLate: (m: string) => `${m} overdue`, laneOpen: (m: string) => `${m} not due`, laneAria: (name: string, amount: string, n: number, stage: string) => `${name}: ${amount}, oldest ${n > 0 ? `${enDays(n)} late` : `due in ${enDays(-n)}`}, ${stage}`,
    axis: "Days late", buckets: { not_due: "Not due", d1_30: "1–30", d31_60: "31–60", d61_90: "61–90", d90_plus: "Over 90" } as Record<Bucket, string>,
    stages: { polite: "Polite", firm: "Firm", final: "Final" } as Record<Stage, string>, none: "No reminder yet",
    control: "Move today, if nothing is paid", offsets: ["Today", "In a week", "In two weeks"], offsetAria: (label: string, date: string) => `${label}: ${date}`,
    draft: (name: string) => `WhatsApp draft for ${name}`, sends: "It sends nothing: you open it in your own WhatsApp and press send",
    rule: "Why this stage", why: (stage: string, n: number, firm: number, final: number) => `${stage} because the oldest invoice is ${enDays(n)} late: firm from day ${firm}, final from day ${final}.`,
    cadence: (last: string, date: string, stage: string, n: number) => `Last reminder: ${last.toLowerCase()}, on ${date}. A ${stage.toLowerCase()} one repeats every ${enDays(n)}.`,
    source: "Where it read it", arrow: "→", row: (n: number) => `Row ${n}`,
    skipped: (n: number) => `${n} lines left out, each with its reason:`, skip: { ALREADY_PAID: "paid in full", DUPLICATE: "duplicate", TOTAL_LINE: "totals line" } as Partial<Record<Skip, string>>,
    note: "Sample figures from the Collections Agent itself, on a made-up invoices sheet.",
  },
  ur: {
    sheet: (company: string) => `${company} کی انوائسز`, lines: (n: number) => `مثالی فائل · Excel شیٹ کی ${n} لائنیں`, title: "پہلے کون ادا کرے، اور کتنی تاخیر؟",
    late: (m: string) => `${m} تاخیر میں`, first: (name: string, n: number) => `${name} سے شروع کریں: ${n} دن کی تاخیر`, notDue: (m: string) => `${m} ابھی واجب نہیں`, board: (n: number) => (n === 1 ? "آج کے بورڈ پر 1 یاد دہانی" : `آج کے بورڈ پر ${n} یاد دہانیاں`),
    laneLate: (m: string) => `${m} تاخیر میں`, laneOpen: (m: string) => `${m} واجب نہیں`, laneAria: (name: string, amount: string, n: number, stage: string) => `${name}: ${amount}، سب سے پرانی ${n > 0 ? `${n} دن تاخیر` : `${-n} دن میں واجب`}، ${stage}`,
    axis: "تاخیر کے دن", buckets: { not_due: "واجب نہیں", d1_30: "1–30", d31_60: "31–60", d61_90: "61–90", d90_plus: "90 سے زیادہ" } as Record<Bucket, string>,
    stages: { polite: "نرم", firm: "سخت", final: "آخری" } as Record<Stage, string>, none: "ابھی یاد دہانی نہیں",
    control: "آج کو آگے کریں، اگر کچھ ادا نہ ہو", offsets: ["آج", "ایک ہفتے بعد", "دو ہفتے بعد"], offsetAria: (label: string, date: string) => `${label}، تاریخ ${date}`,
    draft: (name: string) => `${name} کے لیے واٹس ایپ مسودہ`, sends: "یہ کچھ نہیں بھیجتا: آپ اسے اپنے واٹس ایپ میں کھول کر خود بھیجتے ہیں",
    rule: "یہ مرحلہ کیوں", why: (stage: string, n: number, firm: number, final: number) => `${stage}، کیونکہ سب سے پرانی انوائس ${n} دن تاخیر میں ہے: سخت دن ${firm} سے، آخری دن ${final} سے۔`,
    cadence: (last: string, date: string, stage: string, n: number) => `آخری یاد دہانی ${last}، ${date} کو؛ ${stage} یاد دہانی ہر ${n} دن بعد۔`,
    source: "کہاں سے پڑھا", arrow: "←", row: (n: number) => `لائن ${n}`,
    skipped: (n: number) => `${n} لائنیں چھوڑی گئیں، ہر ایک کی وجہ کے ساتھ:`, skip: { ALREADY_PAID: "پوری ادا شدہ", DUPLICATE: "دہرائی ہوئی", TOTAL_LINE: "ٹوٹل کی لائن" } as Partial<Record<Skip, string>>,
    note: "کلیکشنز ایجنٹ کے اپنے مثالی اعداد، ایک فرضی انوائس شیٹ پر۔",
  },
};

/** Where an invoice stands on the shelf, from the start of the «not due» band (0%) to the end of «over 90» (100%): five equal bands of 30 days each. */
export function shelfAt(bucket: Bucket, days: number) {
  const band = BUCKETS.indexOf(bucket);
  const within = band === 0 ? (days + 30) / 30 : (days - (band - 1) * 30) / 30;
  return Math.min(97, Math.max(3, ((band + Math.min(1, Math.max(0, within))) / BUCKETS.length) * 100));
}

export function CollectionsScene() {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "ar";
  const t = pickLanguage(language, TEXT);
  const money = (value: number) => formatMoney(value, "SAR", language, Number.isInteger(value) ? 0 : 2);
  const [index, setIndex] = useState(0);
  const touched = useRef(false);
  // the whole scene is taller than a phone screen, so it is the shelf coming into view that starts the one walk through the two weeks
  const ref = useRef<HTMLDivElement>(null);
  const day: Day = S.days[index];
  const first = day.first;
  const firstName = NAMES[first.key][lang];
  const stageOf = (stage: Stage | null) => (stage ? t.stages[stage] : t.none);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      seen.disconnect();
      let at = 0;
      timer = window.setInterval(() => { if (touched.current || at >= S.days.length - 1) { window.clearInterval(timer); return; } at += 1; setIndex(at); }, 1400);
    }, { threshold: 0.6 });
    seen.observe(node);
    return () => { seen.disconnect(); window.clearInterval(timer); };
  }, []);
  const choose = (next: number) => { touched.current = true; setIndex(next); };
  return (
    <figure className="sc-menu sc-collect" data-scene="collections" data-day={day.offset} style={{ margin: 0 }}>
      <header className="sc-head">
        <div><b>{t.sheet(S.company[lang])}</b><span>{t.lines(S.sheet.lines)}</span></div>
        <span className="sc-chip"><bdi>{day.date}</bdi></span>
      </header>
      <h3 className="sc-title">{t.title}</h3>
      <div className="sc-result" aria-live="polite">
        <strong>{t.late(money(day.overdue))}</strong>
        <small>{t.first(firstName, first.oldest)}</small>
        <small>{t.notDue(money(day.notDue))} · {t.board(day.remind.length)}</small>
      </div>
      <div className="co-shelf" ref={ref}>
        <div className="co-bands" aria-hidden="true">{BUCKETS.map(bucket => <i key={bucket} data-bucket={bucket}><span>{t.buckets[bucket]}</span></i>)}</div>
        <ul className="co-lanes">
          {day.lanes.map(lane => {
            const name = NAMES[lane.key][lang];
            const amount = lane.overdue > 0 ? t.laneLate(money(lane.overdue)) : t.laneOpen(money(lane.open));
            return (
              <li key={lane.key} data-debtor={lane.key} data-stage={lane.stage ?? "none"} data-first={lane.key === first.key ? "" : undefined} aria-label={t.laneAria(name, amount, lane.oldest, stageOf(lane.stage))}>
                <div className="co-lane-head" aria-hidden="true"><b>{name}</b><span>{amount}</span><em>{stageOf(lane.stage)}</em></div>
                <div className="co-track" aria-hidden="true">
                  {lane.items.map(item => (
                    <i key={item.number} data-late={item.days > 0 ? "" : undefined} style={{ insetInlineStart: `${shelfAt(item.bucket, item.days)}%` }}>{item.days > 0 ? item.days : null}</i>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
        <small className="co-axis" aria-hidden="true">{t.axis}</small>
      </div>
      <div className="sc-control" role="group" aria-label={t.control}>
        <span className="co-control-label">{t.control}</span>
        <div className="co-days">
          {S.days.map((one, i) => <button key={one.offset} type="button" aria-pressed={i === index} aria-label={t.offsetAria(t.offsets[i], one.date)} onClick={() => choose(i)}>{t.offsets[i]}</button>)}
        </div>
      </div>
      <div className="co-chat">
        <div className="co-chat-head"><b>{t.draft(firstName)}</b><em data-stage={first.stage}>{stageOf(first.stage)}</em></div>
        <p className="co-bubble" dir={lang === "en" ? "ltr" : "rtl"}>{day.draft[lang]}</p>
        <small>{t.sends}</small>
      </div>
      <dl className="co-why">
        <div><dt>{t.rule}</dt><dd>{t.why(stageOf(first.stage), first.oldest, S.rule.from.firm, S.rule.from.final)} {first.last ? t.cadence(stageOf(first.last.stage as Stage), first.last.date, stageOf(first.stage), S.rule.cadence[first.stage]) : null}</dd></div>
        <div>
          <dt>{t.source}</dt>
          <dd className="co-cells">
            <span>{t.row(first.source.row)}</span><span><bdi>{first.source.number}</bdi></span><span>{S.sheet.column[lang]}</span><span><bdi>{first.source.typed}</bdi></span>
            <b aria-hidden="true">{t.arrow}</b><span data-read=""><bdi>{first.source.read}</bdi></span>
          </dd>
        </div>
        <div><dt>{t.skipped(S.skipped.length)}</dt><dd>{S.skipped.map(skip => `${t.row(skip.row)} ${t.skip[skip.reason] ?? ""}`).join(" · ")}</dd></div>
      </dl>
      <figcaption className="sc-note">{t.note}</figcaption>
    </figure>
  );
}
