import { formatNumber } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React, { useEffect, useState } from "react";

// The store's «live shift» picture (owner's choice, 2026-12-22; an invoice first since «وسع دائرة ZDE للجميع»): a made-up tax invoice is read line by line on
// screen, its figures land in the extracted table, and the stated total that does not add up is flagged. It is a drawing in the browser: it reads no file
// and sends nothing, and it says it is an example.
const FIGURES = [800, 400, 180] as const; // two items before VAT, then the 15% VAT on their 1,200
const STATED = 1400;
const LAST = FIGURES.length + 2; // one step per figure, then the calculated total, then the verdict
const n = (value: number) => formatNumber(value);

export function LiveStage() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { label: "مثال متحرك: قراءة فاتورة ضريبية ومراجعة إجماليها", doc: "فاتورة ضريبية", meta: "21 ديسمبر، بائع اصطناعي، بيانات اصطناعية", lines: ["الصنف الأول", "الصنف الثاني", "ضريبة القيمة المضافة 15%"], stated: "الإجمالي المكتوب", table: "الجدول المستخرج", rows: ["الصنف الأول", "الصنف الثاني", "الضريبة 15%"], sum: "الإجمالي المحسوب", reading: "يقرأ الملف", sorting: "يرتّب الحقول", checking: "يراجع الضريبة والإجمالي", found: "فرق واحد", verdict: (sum: number) => `لا يطابق: المحسوب ${n(sum)} والفاتورة تقول ${n(STATED)}. راجِعها قبل الدفع.`, note: "رسم توضيحي في المتصفح، لا يقرأ ملفاً ولا يرسل شيئاً." },
    en: { label: "Moving example: a tax invoice read and its total checked", doc: "Tax invoice", meta: "21 December, made-up supplier, synthetic data", lines: ["First item", "Second item", "VAT 15%"], stated: "Stated total", table: "Extracted table", rows: ["First item", "Second item", "VAT 15%"], sum: "Calculated total", reading: "Reading the file", sorting: "Sorting fields", checking: "Checking VAT and total", found: "1 mismatch", verdict: (sum: number) => `Doesn't match: we count ${n(sum)}, the invoice says ${n(STATED)}. Check it before paying.`, note: "A drawing in your browser: it reads no file and sends nothing." },
    ur: { label: "متحرک مثال: ٹیکس انوائس پڑھی جاتی ہے اور اس کا کل جانچا جاتا ہے", doc: "ٹیکس انوائس", meta: "21 دسمبر، فرضی سپلائر، فرضی ڈیٹا", lines: ["پہلی چیز", "دوسری چیز", "ویلیو ایڈڈ ٹیکس 15%"], stated: "لکھا ہوا کل", table: "نکالا گیا جدول", rows: ["پہلی چیز", "دوسری چیز", "ٹیکس 15%"], sum: "حساب شدہ کل", reading: "فائل پڑھ رہا ہے", sorting: "خانے ترتیب دے رہا ہے", checking: "ٹیکس اور کل جانچ رہا ہے", found: "ایک فرق", verdict: (sum: number) => `میل نہیں کھاتا: حساب ${n(sum)} اور انوائس ${n(STATED)} کہتی ہے۔ ادائیگی سے پہلے دیکھ لیں۔`, note: "براؤزر میں ایک خاکہ: یہ کوئی فائل نہیں پڑھتا اور کچھ نہیں بھیجتا۔" },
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
  const sum = FIGURES.reduce((a, b) => a + b, 0);
  const status = step < 2 ? t.reading : step < FIGURES.length ? t.sorting : step < LAST ? t.checking : t.found;
  return (
    <figure className="sl-stage" role="img" aria-label={t.label} data-stage="live" style={{ margin: 0 }}>
      <div className="sl-sheet" aria-hidden="true">
        <h3>{t.doc}</h3><div className="sl-meta">{t.meta}</div>
        <div className="sl-bar" /><div className="sl-bar s" />
        {FIGURES.map((figure, index) => (
          <React.Fragment key={index}>
            <div className="sl-ln" data-state={step > index ? "hit" : undefined}><span>{t.lines[index]}</span><b>{n(figure)}</b></div>
            {index === 1 ? <div className="sl-bar t" /> : null}
          </React.Fragment>
        ))}
        <div className="sl-bar" /><div className="sl-bar s" />
        <div className="sl-ln" data-state={step >= LAST ? "bad" : step > FIGURES.length ? "hit" : undefined}><span>{t.stated}</span><b>{n(STATED)}</b></div>
        <div className="sl-bar t" /><div className="sl-bar" />
        <div className="sl-beam" />
      </div>
      <div className="sl-ledger" aria-hidden="true">
        <div className="sl-ledger-hd"><strong>{t.table}</strong><span className="sl-chip" data-bad={step >= LAST ? "" : undefined}>{status}</span></div>
        {FIGURES.map((figure, index) => <div key={index} className="sl-row" data-in={step > index ? "" : undefined}><span>{t.rows[index]}</span><span className="sl-v">{n(figure)}</span></div>)}
        <div className="sl-row sl-sum" data-in={step > FIGURES.length ? "" : undefined} data-bad={step >= LAST ? "" : undefined}><span>{t.sum}</span><span className="sl-v">{n(sum)}</span></div>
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
