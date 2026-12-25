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

// the burger itself is the chart: bottom to top, each layer one cost of the dish on the app, its thickness its share of the price; the price is the line
// across, and what is left sits on top as the green bun. In loss the layers rise above the price line and the part over it is red.
const LAYERS = ["food", "labour", "packaging", "commission", "appFee", "promo", "vat"] as const;
type Part = (typeof LAYERS)[number];
const TALL = 230;
// The sample restaurant is VAT-registered: these costs are shown net of the VAT it reclaims, and each says so, so the lines add up to the price for a
// reader with a calculator (coordinator, 2026-12-25). Labour and the promotion carry no VAT.
const TEXT = {
  ar: { title: "كم يبقى لك من الطبق على التطبيق؟", sample: "قائمة مثال", price: "سعر الطبق على التطبيق", priceLine: "السعر", lose: (m: string) => `تخسر ${m} في كل طبق`, win: (m: string) => `تربح ${m} في كل طبق`, monthLose: (m: string, n: number) => `${m} خسارة في الشهر على ${n} طبقاً`, monthWin: (m: string, n: number) => `${m} ربح في الشهر على ${n} طبقاً`, eats: "تأكل ربحك", even: (p: string) => `يبدأ الربح من ${p}`, dine: (p: string) => `في الصالة يربح الطبق نفسه ${p}`, parts: { food: "المكوّنات قبل الضريبة", packaging: "التغليف قبل الضريبة", labour: "العمالة", commission: "عمولة التطبيق قبل الضريبة", appFee: "رسم الطلب قبل الضريبة", promo: "خصم تموّله", vat: "الضريبة" }, note: "أرقام مثال من أداة ربح المنيو نفسها، على مطعم مختلَق.", lower: "أنقص السعر ريالاً", higher: "زد السعر ريالاً" },
  en: { title: "What is left of the dish on the app?", sample: "Sample menu", price: "The dish's price on the app", priceLine: "Price", lose: (m: string) => `You lose ${m} on every dish`, win: (m: string) => `You make ${m} on every dish`, monthLose: (m: string, n: number) => `${m} lost a month on ${n} dishes`, monthWin: (m: string, n: number) => `${m} earned a month on ${n} dishes`, eats: "eats your profit", even: (p: string) => `Profit starts at ${p}`, dine: (p: string) => `Dine-in, the same dish earns ${p}`, parts: { food: "Ingredients before VAT", packaging: "Packing before VAT", labour: "Labour", commission: "App commission before VAT", appFee: "Order fee before VAT", promo: "Promotion you fund", vat: "VAT" }, note: "Sample figures from the Menu Profit tool itself, on a made-up restaurant.", lower: "One riyal less", higher: "One riyal more" },
  ur: { title: "ایپ پر ڈش سے آپ کو کتنا بچتا ہے؟", sample: "مثالی مینو", price: "ایپ پر ڈش کی قیمت", priceLine: "قیمت", lose: (m: string) => `ہر ڈش پر ${m} کا نقصان`, win: (m: string) => `ہر ڈش پر ${m} کا منافع`, monthLose: (m: string, n: number) => `${n} ڈشوں پر ماہانہ ${m} نقصان`, monthWin: (m: string, n: number) => `${n} ڈشوں پر ماہانہ ${m} منافع`, eats: "منافع کھا جاتی ہے", even: (p: string) => `منافع ${p} سے شروع`, dine: (p: string) => `ہال میں یہی ڈش ${p} کماتی ہے`, parts: { food: "اجزاء (VAT سے پہلے)", packaging: "پیکنگ (VAT سے پہلے)", labour: "مزدوری", commission: "ایپ کمیشن (VAT سے پہلے)", appFee: "آرڈر فیس (VAT سے پہلے)", promo: "آپ کی رعایت", vat: "ٹیکس" }, note: "مینو پرافٹ ٹول کے اپنے مثالی اعداد، ایک فرضی ریسٹورنٹ پر۔", lower: "ایک ریال کم", higher: "ایک ریال زیادہ" },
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
  const px = (value: number) => `${Math.max(0, (value / top) * TALL)}px`;
  return (
    <figure ref={ref} className="sc-menu" data-scene="menu-profit" data-state={up ? "profit" : "loss"} style={{ margin: 0 }}>
      <header className="sc-head">
        <div><b>{S.dish[lang]}</b><span>{S.place[lang]} · {t.sample}</span></div>
        <span className="sc-chip">{S.channel[lang]}</span>
      </header>
      <h3 className="sc-title">{t.title}</h3>
      <div className="sc-burger-wrap">
        <div className="sc-burger" role="img" aria-label={`${t.price} ${money(step.price, 0)}: ${up ? t.win(money(step.profit)) : t.lose(money(-step.profit))}`}>
          {LAYERS.map(part => step.parts[part] > 0 ? <i key={part} data-part={part} style={{ height: px(step.parts[part]) }} /> : null)}
          {up ? <i data-part="profit" style={{ height: px(step.profit) }} /> : null}
          <span className="sc-line" style={{ bottom: px(step.price) }}><b>{t.priceLine} {money(step.price, 0)}</b></span>
          {up ? null : <span className="sc-over" style={{ bottom: px(step.price), height: px(-step.profit) }} />}
        </div>
        <ul className="sc-keys">{[...LAYERS].reverse().filter(part => step.parts[part] > 0).map(part => <li key={part} data-part={part}><i aria-hidden="true" /><span>{t.parts[part as Part]}{part === "commission" ? <small>{t.eats}</small> : null}</span><b>{money(step.parts[part])}</b></li>)}</ul>
      </div>
      <div className="sc-result" aria-live="polite">
        <strong data-up={up ? "" : undefined}>{up ? t.win(money(step.profit)) : t.lose(money(-step.profit))}</strong>
        <small>{up ? t.monthWin(money(step.profit * S.monthlyOnApp, 0), S.monthlyOnApp) : t.monthLose(money(-step.profit * S.monthlyOnApp, 0), S.monthlyOnApp)}</small>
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
