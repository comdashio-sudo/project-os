import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/profitabilityView";
import { CASHFLOW_SIMULATOR_SCENE as S } from "@shared/storeScenes/cashflowSimulator";
import React, { useEffect, useRef, useState } from "react";
import "./scenes.css";
import "./cashflow-simulator.css";

// Owner 2026-12-23 («اريد ابداع في الموضوع وليس شيئاً عادياً»): in place of the same three steps and three ticks on every offer, the offer page shows the
// tool itself at work. Cashflow Simulator: the tool's own sample company over its 12 months, one bar of closing cash a month around the zero line, the
// months under zero in red as the shortfall. The buyer picks the month of the new van's down payment, the strongest lever the tool finds on that sample,
// and watches the dip deepen (one month later, its VAT is reclaimed a quarter later) or nearly vanish (the month the tool picked). Every figure is the engine's own
// (scripts/store-scenes/cashflow-simulator.mjs). Drawn at build time as planned, so nothing moves when the page starts; it steps once to the tool's
// pick when it comes into view, unless the person asked for less motion, and any touch takes over.

const TALL = 180;
const ALL = S.options.flatMap(option => option.closes);
const TOP = Math.max(...ALL, S.minBalance);
const LOW = Math.min(...ALL, 0);
const BOTTOM = LOW - (TOP - LOW) * 0.14; // room under the deepest bar for its «lowest» mark
const y = (value: number) => ((TOP - value) / (TOP - BOTTOM)) * TALL;
const ZERO = y(0);
const UR_MONTHS = ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"];

const TEXT = {
  ar: {
    span: (a: string, b: string, year: number) => `${a} – ${b} ${year}`, title: "متى تدفع دفعة السيارة الجديدة؟", opening: (m: string) => `رصيد البداية ${m}`,
    low: (m: string, month: string) => `أدنى رصيد ${m} في ${month}`, lowShort: (m: string, month: string) => `أدنى رصيد: عجز ${m} في ${month}`,
    none: "فوق الصفر طوال السنة", below: (n: number, list: string) => `${n === 1 ? "شهر واحد" : n === 2 ? "شهران" : `${n} ${n <= 10 ? "أشهر" : "شهراً"}`} تحت الصفر: ${list}`,
    zone: "عجز", safety: "حد الأمان", lowest: "الأدنى", van: "دفعة السيارة", control: (m: string) => `متى تدفع دفعة السيارة (${m})؟`, planned: "كما خُطّط", pick: "اختيار الأداة",
    choose: (month: string) => `ادفع دفعة السيارة في ${month}`, chart: (month: string) => `رصيد النقد آخر كل شهر، ودفعة السيارة في ${month}`,
    plan: (month: string) => `الخطة: الدفعة في ${month}، والأداة جرّبت كل شهر بعده`, worse: (month: string, m: string) => `التأجيل إلى ${month} يزيد العجز ${m}`, later: "، لأن خصم ضريبتها ينتقل إلى الإقرار التالي",
    better: (month: string, m: string) => `التأجيل إلى ${month} يرفع أدنى رصيد ${m}`, together: (n: number, low: string, month: string) => `أقوى ${n} حلول في الأداة معاً: أدنى رصيد ${low} في ${month}`, safe: "، فوق حد الأمان",
    short: (m: string) => `عجز ${m}`, note: "أرقام مثال من أداة محاكي التدفق النقدي نفسها، على شركة خدمات فنية مختلَقة.", join: "، ",
  },
  en: {
    span: (a: string, b: string, year: number) => `${a} – ${b} ${year}`, title: "When do you pay the new van's down payment?", opening: (m: string) => `Opening cash ${m}`,
    low: (m: string, month: string) => `Lowest balance ${m} in ${month}`, lowShort: (m: string, month: string) => `Lowest balance: ${m} short in ${month}`,
    none: "Above zero all year", below: (n: number, list: string) => `${n === 1 ? "One month" : `${n} months`} below zero: ${list}`,
    zone: "Shortfall", safety: "Safety minimum", lowest: "Lowest", van: "Van payment", control: (m: string) => `When do you pay the van's down payment (${m})?`, planned: "As planned", pick: "The tool's pick",
    choose: (month: string) => `Pay the van's down payment in ${month}`, chart: (month: string) => `Closing cash each month, with the van payment in ${month}`,
    plan: (month: string) => `The plan: the payment in ${month}; the tool tried every month after it`, worse: (month: string, m: string) => `Moving it to ${month} deepens the shortfall by ${m}`, later: ", because its VAT is reclaimed a quarter later",
    better: (month: string, m: string) => `Moving it to ${month} lifts the lowest balance by ${m}`, together: (n: number, low: string, month: string) => `The tool's ${n} strongest fixes together: lowest balance ${low} in ${month}`, safe: ", above the safety minimum",
    short: (m: string) => `${m} short`, note: "Sample figures from the Cashflow Simulator tool itself, on a made-up technical-services company.", join: ", ",
  },
  ur: {
    span: (a: string, b: string, year: number) => `${a} سے ${b} ${year} تک`, title: "نئی گاڑی کی پیشگی ادائیگی کب کریں؟", opening: (m: string) => `ابتدائی نقد ${m}`,
    low: (m: string, month: string) => `${month} میں کم ترین بیلنس ${m}`, lowShort: (m: string, month: string) => `کم ترین بیلنس: ${month} میں ${m} کی کمی`,
    none: "پورا سال صفر سے اوپر", below: (n: number, list: string) => `${n === 1 ? "ایک مہینہ" : `${n} مہینے`} صفر سے نیچے: ${list}`,
    zone: "کمی", safety: "حفاظتی حد", lowest: "کم ترین", van: "گاڑی کی ادائیگی", control: (m: string) => `گاڑی کی پیشگی ادائیگی (${m}) کب کریں؟`, planned: "منصوبے کے مطابق", pick: "ٹول کا انتخاب",
    choose: (month: string) => `گاڑی کی ادائیگی ${month} میں کریں`, chart: (month: string) => `ہر مہینے کے آخر میں نقد بیلنس، گاڑی کی ادائیگی ${month} میں`,
    plan: (month: string) => `منصوبہ: ادائیگی ${month} میں؛ ٹول نے اس کے بعد ہر مہینہ آزمایا`, worse: (month: string, m: string) => `${month} تک مؤخر کرنے سے کمی ${m} بڑھ جاتی ہے`, later: "، کیونکہ اس کا ٹیکس اگلی سہ ماہی میں واپس ملتا ہے",
    better: (month: string, m: string) => `${month} تک مؤخر کرنے سے کم ترین بیلنس ${m} بڑھ جاتا ہے`, together: (n: number, low: string, month: string) => `ٹول کے ${n} مضبوط ترین حل ایک ساتھ: ${month} میں کم ترین بیلنس ${low}`, safe: "، حفاظتی حد سے اوپر",
    short: (m: string) => `${m} کی کمی`, note: "کیش فلو سمیلیٹر ٹول کے اپنے مثالی اعداد، ایک فرضی تکنیکی خدمات کمپنی پر۔", join: "، ",
  },
};

export function CashflowSimulatorScene() {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "ar";
  const t = pickLanguage(language, TEXT);
  const money = (value: number) => formatMoney(value, "SAR", language, 0);
  const month = (i: number) => pickLanguage(language, { ar: S.months[i].ar, en: S.months[i].en, ur: UR_MONTHS[S.months[i].m - 1] });
  const words = (value: number) => (value < 0 ? t.short(money(-value)) : money(value));
  const [index, setIndex] = useState(0);
  const touched = useRef(false);
  const ref = useRef<HTMLElement>(null);
  const option = S.options[index];
  const short = option.lowest < 0;
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const goal = S.options.length - 1;
    let timer = 0;
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      seen.disconnect();
      let at = 0;
      timer = window.setInterval(() => { if (touched.current || at >= goal) { window.clearInterval(timer); return; } at += 1; setIndex(at); }, 1100);
    }, { threshold: 0.6 });
    seen.observe(node);
    return () => { seen.disconnect(); window.clearInterval(timer); };
  }, []);
  const choose = (next: number) => { touched.current = true; setIndex(next); };
  const headline = short ? t.lowShort(money(-option.lowest), month(option.lowestMonth)) : t.low(money(option.lowest), month(option.lowestMonth));
  const change = option.gain === 0 ? t.plan(month(option.month)) : option.gain < 0 ? `${t.worse(month(option.month), money(-option.gain))}${S.van.vat > 0 && -option.gain === S.van.vat ? t.later : ""}` : t.better(month(option.month), money(option.gain));
  const column = (i: number) => ({ insetInlineStart: `calc(${i} * 100% / ${S.months.length})`, width: `calc(100% / ${S.months.length})` });
  return (
    <figure ref={ref} className="sc-cash" data-scene="cashflow-simulator" data-state={short ? "short" : "safe"} style={{ margin: 0 }}>
      <header className="sc-head">
        <div><b>{S.company[lang]}</b><span>{t.opening(money(S.openingCash))}</span></div>
        <span className="sc-chip">{t.span(month(0), month(S.months.length - 1), S.year)}</span>
      </header>
      <h3 className="sc-title">{t.title}</h3>
      <div className="cf-chart" role="img" aria-label={`${t.chart(month(option.month))}. ${headline}`}>
        <div className="cf-plot" style={{ height: `${TALL}px` }}>
          <span className="cf-zone" style={{ top: `${ZERO}px` }}><b>{t.zone}</b></span>
          <span className="cf-safety" style={{ top: `${y(S.minBalance)}px` }}><b>{t.safety} {money(S.minBalance)}</b></span>
          <span className="cf-van" style={column(option.month)} aria-hidden="true"><b>{t.van}</b></span>
          {option.closes.map((value, i) => {
            const tone = value < 0 ? "short" : value < S.minBalance ? "thin" : "safe";
            return (
              <span key={S.months[i].m} className="cf-col" style={column(i)} data-low={i === option.lowestMonth ? "" : undefined}>
                <i data-tone={tone} style={{ top: `${Math.min(y(value), ZERO)}px`, height: `${Math.max(2, Math.abs(y(value) - ZERO))}px` }} />
                {i === option.lowestMonth ? <b style={{ top: `${value < 0 ? Math.min(y(value) + 6, TALL - 18) : y(value) - 24}px` }}>{t.lowest}</b> : null}
              </span>
            );
          })}
          <span className="cf-zero" style={{ top: `${ZERO}px` }} />
        </div>
        <ol className="cf-x" aria-hidden="true">
          {S.months.map((one, i) => <li key={one.m} data-van={i === option.month ? "" : undefined}><span>{month(i)}</span><span>{one.m}</span></li>)}
        </ol>
      </div>
      <div className="sc-result cf-result" aria-live="polite">
        <strong data-up={short ? undefined : ""}>{headline}</strong>
        <small>{option.below.length ? t.below(option.below.length, option.below.map(month).join(t.join)) : t.none}</small>
      </div>
      <div className="sc-control">
        <span className="cf-ask">{t.control(money(S.van.payment))}</span>
        <div className="cf-chips" role="group" aria-label={t.control(money(S.van.payment))}>
          {S.options.map((one, i) => (
            <button key={one.month} type="button" aria-pressed={i === index} aria-label={t.choose(month(one.month))} onClick={() => choose(i)}>
              <b>{month(one.month)}</b>
              {one.month === S.van.planned ? <small>{t.planned}</small> : one.month === S.van.toolPick ? <small>{t.pick}</small> : null}
            </button>
          ))}
        </div>
        <p>{change}</p>
        <p>{t.together(S.together.count, words(S.together.lowest), month(S.together.lowestMonth))}{S.together.lowest >= S.minBalance ? t.safe : ""}</p>
      </div>
      <figcaption className="sc-note">{t.note}</figcaption>
    </figure>
  );
}
