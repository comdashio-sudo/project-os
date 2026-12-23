import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/profitabilityView";
import { MENU_PROFIT_SCENE as S } from "@shared/storeScenes/menuProfit";
import React, { useEffect, useRef, useState } from "react";
import "./scenes.css";

// Owner 2026-12-23 («اريد ابداع في الموضوع وليس شيئاً عادياً»): in place of the same three steps and three ticks on every offer, the offer page shows the
// tool itself at work. Menu Profit: one burger of the tool's own sample menu, sold through a delivery app. At the dine-in price it loses money on the app;
// the buyer moves the app price and watches where every riyal of it goes, the profit turning from red to green at the price the engine computes.
// Every figure is the Menu Profit engine's own (scripts/store-scenes/menu-profit.mjs). Drawn at build time at the menu price, so nothing moves on screen
// when the page starts; it glides once to a profitable price when it comes into view, unless the person asked for less motion, and any touch takes over.

const PARTS = ["food", "packaging", "labour", "commission", "appFee", "promo", "vat"] as const;
type Part = (typeof PARTS)[number];
const TEXT = {
  ar: { title: "كم يبقى لك من الطبق على التطبيق؟", sample: "قائمة مثال", price: "سعر الطبق على التطبيق", left: "يبقى لك من كل طبق", month: (n: number, m: string) => `${n} طبقاً في الشهر على التطبيق: ${m}`, even: (p: string) => `يبدأ الربح من ${p}`, dine: (p: string) => `في الصالة يربح الطبق نفسه ${p}`, loss: "خسارة", gain: "ربح", parts: { food: "المكوّنات", packaging: "التغليف", labour: "العمالة", commission: "عمولة التطبيق", appFee: "رسم الطلب", promo: "خصم تموّله", vat: "الضريبة" }, note: "أرقام مثال من أداة ربح المنيو نفسها، على مطعم مختلَق.", lower: "أنقص السعر ريالاً", higher: "زد السعر ريالاً" },
  en: { title: "What is left of the dish on the app?", sample: "Sample menu", price: "The dish's price on the app", left: "Left for you from each dish", month: (n: number, m: string) => `${n} dishes a month on the app: ${m}`, even: (p: string) => `Profit starts at ${p}`, dine: (p: string) => `Dine-in, the same dish earns ${p}`, loss: "loss", gain: "profit", parts: { food: "Ingredients", packaging: "Packing", labour: "Labour", commission: "App commission", appFee: "Order fee", promo: "Promotion you fund", vat: "VAT" }, note: "Sample figures from the Menu Profit tool itself, on a made-up restaurant.", lower: "One riyal less", higher: "One riyal more" },
  ur: { title: "ایپ پر ڈش سے آپ کو کتنا بچتا ہے؟", sample: "مثالی مینو", price: "ایپ پر ڈش کی قیمت", left: "ہر ڈش سے آپ کو بچتا ہے", month: (n: number, m: string) => `ایپ پر ماہانہ ${n} ڈشیں: ${m}`, even: (p: string) => `منافع ${p} سے شروع`, dine: (p: string) => `ہال میں یہی ڈش ${p} کماتی ہے`, loss: "نقصان", gain: "منافع", parts: { food: "اجزاء", packaging: "پیکنگ", labour: "مزدوری", commission: "ایپ کمیشن", appFee: "آرڈر فیس", promo: "آپ کی رعایت", vat: "ٹیکس" }, note: "مینو پرافٹ ٹول کے اپنے مثالی اعداد، ایک فرضی ریسٹورنٹ پر۔", lower: "ایک ریال کم", higher: "ایک ریال زیادہ" },
};

export function MenuProfitScene() {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "ar";
  const t = pickLanguage(language, TEXT);
  const money = (value: number, digits = 2) => formatMoney(value, "SAR", language, digits);
  const [index, setIndex] = useState(0);
  const touched = useRef(false);
  const ref = useRef<HTMLElement>(null);
  const step = S.steps[index];
  const top = S.steps[S.steps.length - 1].price;
  const up = step.profit >= 0;
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const goal = S.steps.findIndex(one => one.price >= Math.ceil(S.breakEven) + 2);
    let timer = 0;
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      seen.disconnect();
      let at = 0;
      timer = window.setInterval(() => { if (touched.current || at >= goal) { window.clearInterval(timer); return; } at += 1; setIndex(at); }, 520);
    }, { threshold: 0.6 });
    seen.observe(node);
    return () => { seen.disconnect(); window.clearInterval(timer); };
  }, []);
  const choose = (next: number) => { touched.current = true; setIndex(Math.max(0, Math.min(S.steps.length - 1, next))); };
  const width = (value: number) => `${Math.max(0, (value / top) * 100)}%`;
  return (
    <figure ref={ref} className="sc-menu" data-scene="menu-profit" data-state={up ? "profit" : "loss"} style={{ margin: 0 }}>
      <header className="sc-head">
        <div><b>{S.dish[lang]}</b><span>{S.place[lang]} · {t.sample}</span></div>
        <span className="sc-chip">{S.channel[lang]}</span>
      </header>
      <h3 className="sc-title">{t.title}</h3>
      <div className="sc-bar" role="img" aria-label={`${t.price} ${money(step.price, 0)}: ${t.left} ${money(step.profit)}`}>
        {PARTS.map(part => step.parts[part] > 0 ? <i key={part} data-part={part} style={{ width: width(step.parts[part]) }} /> : null)}
        {up ? <i data-part="profit" style={{ width: width(step.profit) }} /> : <i data-part="deficit" style={{ width: width(-step.profit) }} />}
        <em className="sc-even" style={{ insetInlineStart: width(S.breakEven) }} aria-hidden="true" />
      </div>
      <ul className="sc-keys">{PARTS.filter(part => step.parts[part] > 0).map(part => <li key={part} data-part={part}><i aria-hidden="true" />{t.parts[part as Part]}<b>{money(step.parts[part])}</b></li>)}</ul>
      <div className="sc-result" aria-live="polite">
        <span>{t.left}</span>
        <strong data-up={up ? "" : undefined}>{money(step.profit)}</strong>
        <small>{t.month(S.monthlyOnApp, money(step.profit * S.monthlyOnApp, 0))}</small>
      </div>
      <div className="sc-control">
        <label htmlFor="sc-menu-price">{t.price}<b>{money(step.price, 0)}</b></label>
        <div className="sc-range">
          <button type="button" onClick={() => choose(index - 1)} aria-label={t.lower} disabled={index === 0}>−</button>
          <input id="sc-menu-price" type="range" min={0} max={S.steps.length - 1} step={1} value={index} onChange={event => choose(Number(event.target.value))} aria-valuetext={money(step.price, 0)} />
          <button type="button" onClick={() => choose(index + 1)} aria-label={t.higher} disabled={index === S.steps.length - 1}>+</button>
        </div>
        <p>{t.even(money(S.breakEven))} · {t.dine(money(S.dine.profit))}</p>
      </div>
      <figcaption className="sc-note">{t.note}</figcaption>
    </figure>
  );
}
