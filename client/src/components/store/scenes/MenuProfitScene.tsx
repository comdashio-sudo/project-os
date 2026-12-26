import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { formatDate } from "@/components/ds/format";
import { formatMoney } from "@/lib/profitabilityView";
import { MENU_PROFIT_SCENE as S } from "@shared/storeScenes/menuProfit";
import { urduWord } from "@shared/storeUrdu";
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
// v7 (quality passed 953790e7): below the burger, the sample's month from two saved periods with their real dates, and the top five of «ماذا أغيّر»,
// each in riyals a month at the sample's sales (scripts/store-scenes/menu-profit.mjs). The figures never add up across moves, and the line says so.
type Move = (typeof S.moves)[number];
const days = { ar: (n: number) => (n <= 10 ? `${n} أيام` : `${n} يوماً`), en: (n: number) => `${n} days`, ur: (n: number) => `${n} دن` };
const MORE = {
  ar: { month: "الشهر من فترتين بتاريخيهما", covers: (d: number, m: number) => `تغطيان ${days.ar(d)} من ${m}`, total: "ربح الشهر", moves: "ماذا أغيّر: أول خمس خطوات", cost: (v: string) => `يكلّفك ${v} شهرياً`, gain: (v: string) => `+${v} شهرياً`,
    apart: "كل خطوة بالريال على مبيعات الشهر نفسها، ولا تُجمع. حين يرتفع السعر قد تقل الطلبات.",
    title: { appRise: (m: Move, p: string) => `ارفع كل أسعار ${m.channel?.ar} ${p}`, promo: (m: Move) => `الخصومات التي تموّلها على ${m.channel?.ar}`, pack: (m: Move) => `التغليف على ${m.channel?.ar}`,
      hallFc: (m: Move, _p: string, a: string, b: string) => `ارفع «${m.dish?.ar}» في الصالة من ${a} إلى ${b}`, endLoss: (m: Move, _p: string, a: string, b: string) => `ارفع «${m.dish?.ar}» على ${m.channel?.ar} من ${a} إلى ${b}`,
      takeOff: (m: Move) => `أوقف «${m.dish?.ar}» على ${m.channel?.ar}`, rise: () => "ارتفاع سعر مورد" } },
  en: { month: "The month from two dated periods", covers: (d: number, m: number) => `covering ${days.en(d)} of ${m}`, total: "Month's profit", moves: "What to change: the first five", cost: (v: string) => `Costs you ${v} a month`, gain: (v: string) => `+${v} a month`,
    apart: "Each move in riyals on the same month's sales; they do not add up. Orders can fall when a price rises.",
    title: { appRise: (m: Move, p: string) => `Raise every price on ${m.channel?.en} by ${p}`, promo: (m: Move) => `The discounts you fund on ${m.channel?.en}`, pack: (m: Move) => `Packaging on ${m.channel?.en}`,
      hallFc: (m: Move, _p: string, a: string, b: string) => `Raise “${m.dish?.en}” in the hall from ${a} to ${b}`, endLoss: (m: Move, _p: string, a: string, b: string) => `Raise “${m.dish?.en}” on ${m.channel?.en} from ${a} to ${b}`,
      takeOff: (m: Move) => `Take “${m.dish?.en}” off ${m.channel?.en}`, rise: () => "A supplier price rise" } },
  ur: { month: "تاریخوں والی دو مدتوں سے مہینہ", covers: (d: number, m: number) => `${m} میں سے ${days.ur(d)}`, total: "مہینے کا منافع", moves: "کیا بدلوں: پہلے پانچ قدم", cost: (v: string) => `ماہانہ ${v} پڑتا ہے`, gain: (v: string) => `+${v} ماہانہ`,
    apart: "ہر قدم اسی مہینے کی فروخت پر ریال میں؛ انہیں جوڑا نہیں جاتا۔ قیمت بڑھے تو آرڈر کم ہو سکتے ہیں۔",
    title: { appRise: (m: Move, p: string) => `${urName(m.channel)} کی ہر قیمت ${p} بڑھائیں`, promo: (m: Move) => `${urName(m.channel)} پر آپ کے ڈسکاؤنٹ`, pack: (m: Move) => `${urName(m.channel)} پر پیکنگ`,
      hallFc: (m: Move, _p: string, a: string, b: string) => `ہال میں «${urName(m.dish)}» ${a} سے ${b}`, endLoss: (m: Move, _p: string, a: string, b: string) => `${urName(m.channel)} پر «${urName(m.dish)}» ${a} سے ${b}`,
      takeOff: (m: Move) => `${urName(m.channel)} سے «${urName(m.dish)}» ہٹائیں`, rise: () => "سپلائر کی قیمت میں اضافہ" } },
};
const COSTS = new Set(["promo", "pack", "rise"]);
// a name from the tool's sample for an Urdu reader: the Urdu of its English name when the store's dictionary has it, else the English, never the Arabic
const urName = (words?: { ar: string; en: string } | null) => (words ? urduWord(words.en) ?? words.en : "");
// the same dish side by side: what it leaves in the hall and on the app at the price chosen above (daily round 2026-12-26: the hall figure was a line of
// small text under the slider, and the comparison it makes is the reason to buy). Both figures are the engine's own.
const VS = {
  ar: { title: "الطبق نفسه: في الصالة وعلى التطبيق", even: "التعادل" },
  en: { title: "The same dish: in the hall and on the app", even: "Break-even" },
  ur: { title: "وہی ڈش: ہال میں اور ایپ پر", even: "برابری" },
};

export function MenuProfitScene() {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "ar";
  const name = (words: { ar: string; en: string }) => (language === "ur" ? urName(words) : words[lang]);
  const vs = pickLanguage(language, VS);
  const t = pickLanguage(language, TEXT);
  const more = pickLanguage(language, MORE);
  const day = (iso: string) => formatDate(`${iso}T00:00:00Z`, language);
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
  const below = (k: number) => LAYERS.slice(0, k).reduce((sum, part) => sum + Math.max(0, step.parts[part]), 0);
  return (
    <figure ref={ref} className="sc-menu" data-scene="menu-profit" data-state={up ? "profit" : "loss"} style={{ margin: 0 }}>
      <header className="sc-head">
        <div><b>{name(S.dish)}</b><span>{name(S.place)} · {t.sample}</span></div>
        <span className="sc-chip">{name(S.channel)}</span>
      </header>
      <h3 className="sc-title">{t.title}</h3>
      <div className="sc-burger-wrap">
        <div className="sc-burger" role="img" aria-label={`${t.price} ${money(step.price, 0)}: ${up ? t.win(money(step.profit)) : t.lose(money(-step.profit))}`}>
          {/* each layer stands at the sum of the layers under it and is as tall as its figure: the gap between layers is cut from inside a layer, never
              added on top, so the costs meet the price line exactly where the figures say (critic, 2026-12-25: at 33 the layers rose over the line) */}
          {LAYERS.map((part, k) => step.parts[part] > 0 ? <i key={part} data-part={part} style={{ bottom: px(below(k)), height: px(step.parts[part]) }} /> : null)}
          {up ? <i data-part="profit" style={{ bottom: px(below(LAYERS.length)), height: px(step.profit) }} /> : null}
          <span className="sc-line" style={{ bottom: px(step.price) }}><b>{t.priceLine} {money(step.price, 0)}</b></span>
          {up ? null : <span className="sc-over" style={{ bottom: px(step.price), height: px(-step.profit) }} />}
        </div>
        <ul className="sc-keys">{[...LAYERS].reverse().filter(part => step.parts[part] > 0).map(part => <li key={part} data-part={part}><i aria-hidden="true" /><span>{t.parts[part as Part]}{part === "commission" ? <small>{t.eats}</small> : null}</span><b>{money(step.parts[part])}</b></li>)}</ul>
      </div>
      <div className="sc-result" aria-live="polite">
        <strong data-up={up ? "" : undefined}>{up ? t.win(money(step.profit)) : t.lose(money(-step.profit))}</strong>
        <small>{up ? t.monthWin(money(step.month, 0), S.monthlyOnApp) : t.monthLose(money(-step.month, 0), S.monthlyOnApp)}</small>
      </div>
      <div className="sc-control">
        <label htmlFor="sc-menu-price">{t.price}<b>{money(step.price, 0)}</b></label>
        <div className="sc-range">
          <button type="button" onClick={() => choose(index - 1)} aria-label={t.lower} disabled={index === 0}>−</button>
          <span className="sc-track">
            <input id="sc-menu-price" type="range" min={0} max={S.steps.length - 1} step={1} value={index} onChange={event => choose(Number(event.target.value))} aria-valuetext={money(step.price, 0)} />
            <span className="sc-even-mark" aria-hidden="true" style={{ insetInlineStart: `calc(11px + (100% - 22px) * ${Math.round(((S.breakEven - S.steps[0].price) / (top - S.steps[0].price)) * 10000) / 10000})` }}><i /><small>{vs.even} {money(S.breakEven)}</small></span>
          </span>
          <button type="button" onClick={() => choose(index + 1)} aria-label={t.higher} disabled={index === S.steps.length - 1}>+</button>
        </div>
        <p>{t.even(money(S.breakEven))} · {t.dine(money(S.dine.profit))}</p>
      </div>
      <section className="sc-mp-vs" aria-label={vs.title} data-up={up ? "" : undefined}>
        <h4>{vs.title}</h4>
        {[{ key: "hall", label: name(S.dineName), value: S.dine.profit }, { key: "app", label: name(S.channel), value: step.profit }].map(row => (
          <div key={row.key} className="sc-vs-row" data-row={row.key} data-loss={row.value < 0 ? "" : undefined}>
            <span>{row.label}</span>
            <span className="sc-vs-bar"><i style={{ width: `${Math.max(2, (Math.abs(row.value) / S.dine.profit) * 100)}%` }} /></span>
            <b>{row.value < 0 ? "−" : ""}{money(Math.abs(row.value))}</b>
          </div>
        ))}
      </section>
      <section className="sc-mp-month" aria-label={more.month}>
        <h4>{more.month}</h4>
        <ul>{S.month.periods.map(p => <li key={p.start}><span>{day(p.start)} – {day(p.end)} <small>({pickLanguage(language, days)(p.days)})</small></span><b>{money(p.profit, 0)}</b></li>)}</ul>
        <p><span>{more.total} · {more.covers(S.month.days, S.month.daysInMonth)}</span><b>{money(S.month.profit, 0)}</b></p>
      </section>
      <section className="sc-mp-moves" aria-label={more.moves}>
        <h4>{more.moves}</h4>
        <ol>{S.moves.map((m, k) => <li key={k} data-kind={m.kind} data-cost={COSTS.has(m.kind) ? "" : undefined}>
          <span>{more.title[m.kind as keyof typeof more.title](m, `\u2066${m.pct ?? ""}%\u2069`, money(m.from ?? 0, 0), money(m.to ?? 0, 0))}</span>
          <b>{COSTS.has(m.kind) ? more.cost(money(m.gain, 0)) : more.gain(money(m.gain, 0))}</b>
        </li>)}</ol>
        <p>{more.apart}</p>
      </section>
      <figcaption className="sc-note">{t.note}</figcaption>
    </figure>
  );
}
