import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React, { useEffect, useState } from "react";

// The store's «live shift» picture (owner's choice, 2026-12-22): a made-up site daily report is read line by line on screen, its figures land in the extracted
// table, and the stated total that does not add up is flagged. It is a drawing in the browser: it reads no file and sends nothing, and it says it is an example.
const FIGURES = [12, 8, 6, 14] as const;
const STATED = 22;
const LAST = FIGURES.length + 2; // one step per figure, then the calculated total, then the verdict

export function LiveStage() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { label: "مثال متحرك: قراءة تقرير يومي ومراجعة مجموعه", doc: "التقرير اليومي للموقع", meta: "21 ديسمبر، فيلا 14، بيانات اصطناعية", lines: ["العمالة المباشرة", "العمالة غير المباشرة", "المعدات في الموقع", "بنود العمل المنجزة"], stated: "إجمالي العمالة المذكور", table: "الجدول المستخرج", rows: ["عمالة مباشرة", "عمالة غير مباشرة", "معدات", "بنود عمل"], sum: "إجمالي العمالة المحسوب", reading: "يقرأ الملف", sorting: "يرتّب الحقول", checking: "يراجع المجاميع", found: "فرق واحد", verdict: (sum: number) => `لا يطابق: المحسوب ${sum} والتقرير يقول ${STATED}. راجِعه قبل الفاتورة.`, note: "رسم توضيحي في المتصفح، لا يقرأ ملفاً ولا يرسل شيئاً." },
    en: { label: "Moving example: a daily report read and its total checked", doc: "Site daily report", meta: "21 December, villa 14, synthetic data", lines: ["Direct labour", "Indirect labour", "Equipment on site", "Work items done"], stated: "Stated labour total", table: "Extracted table", rows: ["Direct labour", "Indirect labour", "Equipment", "Work items"], sum: "Calculated labour total", reading: "Reading the file", sorting: "Sorting fields", checking: "Checking totals", found: "1 mismatch", verdict: (sum: number) => `Doesn't match: we count ${sum}, the report says ${STATED}. Check it before invoicing.`, note: "A drawing in your browser: it reads no file and sends nothing." },
    ur: { label: "متحرک مثال: یومیہ رپورٹ پڑھی جاتی ہے اور اس کا مجموعہ جانچا جاتا ہے", doc: "سائٹ کی یومیہ رپورٹ", meta: "21 دسمبر، ولا 14، فرضی ڈیٹا", lines: ["براہ راست مزدور", "بالواسطہ مزدور", "سائٹ پر مشینری", "مکمل کام کے آئٹم"], stated: "لکھا ہوا مزدوروں کا مجموعہ", table: "نکالا گیا جدول", rows: ["براہ راست مزدور", "بالواسطہ مزدور", "مشینری", "کام کے آئٹم"], sum: "حساب شدہ مزدوروں کا مجموعہ", reading: "فائل پڑھ رہا ہے", sorting: "خانے ترتیب دے رہا ہے", checking: "مجموعے جانچ رہا ہے", found: "ایک فرق", verdict: (sum: number) => `میل نہیں کھاتا: حساب ${sum} اور رپورٹ ${STATED} کہتی ہے۔ بل سے پہلے دیکھ لیں۔`, note: "براؤزر میں ایک خاکہ: یہ کوئی فائل نہیں پڑھتا اور کچھ نہیں بھیجتا۔" },
  });
  const [step, setStep] = useState(LAST);
  useEffect(() => {
    const still = typeof window.matchMedia !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) return;
    let current = 0;
    setStep(0);
    const timer = window.setInterval(() => { current = current >= LAST + 6 ? 0 : current + 1; setStep(Math.min(current, LAST)); }, 700);
    return () => window.clearInterval(timer);
  }, []);
  const sum = FIGURES.slice(0, 2).reduce((a, b) => a + b, 0);
  const status = step < 2 ? t.reading : step < FIGURES.length ? t.sorting : step < LAST ? t.checking : t.found;
  return (
    <figure className="sl-stage" role="img" aria-label={t.label} data-stage="live" style={{ margin: 0 }}>
      <div className="sl-sheet" aria-hidden="true">
        <h3>{t.doc}</h3><div className="sl-meta">{t.meta}</div>
        <div className="sl-bar" /><div className="sl-bar s" />
        {FIGURES.map((figure, index) => (
          <React.Fragment key={index}>
            <div className="sl-ln" data-state={step > index ? "hit" : undefined}><span>{t.lines[index]}</span><b>{figure}</b></div>
            {index === 1 ? <div className="sl-bar t" /> : null}
          </React.Fragment>
        ))}
        <div className="sl-bar" /><div className="sl-bar s" />
        <div className="sl-ln" data-state={step >= LAST ? "bad" : step > FIGURES.length ? "hit" : undefined}><span>{t.stated}</span><b>{STATED}</b></div>
        <div className="sl-bar t" /><div className="sl-bar" />
        <div className="sl-beam" />
      </div>
      <div className="sl-ledger" aria-hidden="true">
        <div className="sl-ledger-hd"><strong>{t.table}</strong><span className="sl-chip" data-bad={step >= LAST ? "" : undefined}>{status}</span></div>
        {FIGURES.map((figure, index) => <div key={index} className="sl-row" data-in={step > index ? "" : undefined}><span>{t.rows[index]}</span><span className="sl-v">{figure}</span></div>)}
        <div className="sl-row sl-sum" data-in={step > FIGURES.length ? "" : undefined} data-bad={step >= LAST ? "" : undefined}><span>{t.sum}</span><span className="sl-v">{sum}</span></div>
        <div className="sl-verdict" data-in={step >= LAST ? "" : undefined}><span className="sl-ring" /><span>{t.verdict(sum)}</span></div>
      </div>
      <figcaption className="sl-note">{t.note}</figcaption>
    </figure>
  );
}

// The thirty minutes of a trial as a ring. The minutes shown are an example, said so beside them; the real clock is the server's (server/productTrials.ts).
/** daysLeft draws the week trial (Zero Data Entry, owner 2026-12-22): a still ring of days out of seven; without it, the 30-minute clock ticks. */
export function TrialClock({ minutesLeft = 18, caption, daysLeft }: { minutesLeft?: number; caption: string; daysLeft?: number }) {
  const circumference = 2 * Math.PI * 88;
  const [left, setLeft] = useState(minutesLeft * 60);
  useEffect(() => {
    const still = typeof window.matchMedia !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || daysLeft !== undefined) return;
    const timer = window.setInterval(() => setLeft(value => (value > 0 ? value - 1 : minutesLeft * 60)), 1000);
    return () => window.clearInterval(timer);
  }, [minutesLeft, daysLeft]);
  const minutes = Math.floor(left / 60), seconds = left % 60;
  return (
    <div className="sl-clock" data-clock="example">
      <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88" fill="none" stroke="var(--sl-line)" strokeWidth="10" /><circle cx="100" cy="100" r="88" fill="none" stroke="var(--dashio-aqua)" strokeWidth="10" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - (daysLeft !== undefined ? daysLeft / 7 : left / 1800))} /></svg>
      <div className="sl-clock-in"><b>{daysLeft !== undefined ? String(daysLeft) : `${minutes}:${String(seconds).padStart(2, "0")}`}</b><span>{caption}</span></div>
    </div>
  );
}

// The store's public pages carry their own title band (not the signed-in PageTitle template): one h1 per page, drawn here so the pages hold no hand-made heading.
export function StoreTitle({ className, style, children }: { className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return <h1 className={className} style={style}>{children}</h1>;
}
