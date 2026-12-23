import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/profitabilityView";
import { SHOP_STOCK_SCENE as S } from "@shared/storeScenes/shopStock";
import React, { useEffect, useId, useRef, useState } from "react";
import "./scenes.css";
import "./shop-stock.css";

// Owner 2026-12-23 («اريد ابداع في الموضوع وليس شيئاً عادياً»): in place of the same three steps and three ticks on every offer, the offer page shows the
// tool itself at work. Shop Stock: the sample shop's shelves. Every box is one item of the tool's own sample; the items that have not sold for the chosen
// number of days are lit in red with the money stuck in them on the shelf-edge label, and the items to order this week glow in the accent with the
// quantity, their boxes drawn as empty as the engine finds them. The buyer picks after how many days an item counts as dead, and the shelves and the money
// change: each choice is a separate run of the Shop Stock engine (scripts/store-scenes/shop-stock.mjs). Drawn at build time at the tool's default, so
// nothing moves when the page starts; when it comes into view the red labels swing once, unless the person asked for less motion, and any touch stops it.

type Lang = "ar" | "en" | "ur";
/** Arabic counted nouns: 1, 2, 3–10 and 11+ take different forms. */
const arItems = (n: number) => (n === 1 ? "صنف واحد راكد" : n === 2 ? "صنفين راكدين" : n <= 10 ? `${n} أصناف راكدة` : `${n} صنفاً راكداً`);
const arCount = (n: number) => (n === 1 ? "صنف واحد" : n === 2 ? "صنفان" : n <= 10 ? `${n} أصناف` : `${n} صنفاً`);
const TEXT = {
  ar: {
    title: "أين ينام مال المحل؟", sample: "محل مثال", shop: "تموينات الوادي الأخضر", count: (n: number) => `جرد ${arCount(n)}`, shelves: "رفوف المحل",
    stuck: (m: string, n: number) => `${m} محبوسة في ${arItems(n)}`, none: "لا مال محبوس في صنف راكد", why: (d: number) => `أصناف لم يُبع منها شيء منذ ${d} يوماً أو أكثر، بسعر التكلفة`,
    covers: (c: string, n: number, o: string) => `أسعار التصفية التي تقترحها الأداة تسترد نحو ${c} نقداً، وهذا يكفي طلبية هذا الأسبوع كاملة: ${arCount(n)} بـ${o}`,
    share: (c: string, p: number, n: number, o: string) => `أسعار التصفية التي تقترحها الأداة تسترد نحو ${c} نقداً، أي ${p}% من طلبية هذا الأسبوع (${arCount(n)} بـ${o})`,
    order: (q: number) => `اطلب ${q}`, deadKey: "راكد: المال المحبوس فيه", orderKey: "اطلب هذا الأسبوع: الكمية",
    deadSr: (d: number) => ` محبوسة فيه، لم يُبع منذ ${d} يوماً`, orderSr: (m: string) => ` حبة بـ${m}، المتوفر يكاد ينفد`,
    control: "متى يُعدّ الصنف راكداً؟", choice: (d: number) => `${d} يوماً`, choiceLabel: (d: number) => `راكد بعد ${d} يوماً بلا بيع`,
    note: "أرقام مثال من أداة مخزون وأرباح المحل نفسها، على محل مختلَق.",
  },
  en: {
    title: "Where is the shop's money asleep?", sample: "Sample shop", shop: "Al Wadi Al Akhdar Grocery", count: (n: number) => `${n} items in stock`, shelves: "The shop's shelves",
    stuck: (m: string, n: number) => `${m} stuck in ${n} dead ${n === 1 ? "item" : "items"}`, none: "No money stuck in dead items", why: (d: number) => `Items with no sale in ${d} days or more, at cost`,
    covers: (c: string, n: number, o: string) => `The tool's clearance prices bring back about ${c} in cash, enough for this week's whole order: ${n} items for ${o}`,
    share: (c: string, p: number, n: number, o: string) => `The tool's clearance prices bring back about ${c} in cash, ${p}% of this week's order (${n} items for ${o})`,
    order: (q: number) => `Order ${q}`, deadKey: "Dead: the money stuck in it", orderKey: "Order this week: the quantity",
    deadSr: (d: number) => ` stuck in it, no sale in ${d} days`, orderSr: (m: string) => ` units for ${m}, nearly out`,
    control: "When does an item count as dead?", choice: (d: number) => `${d} days`, choiceLabel: (d: number) => `Dead after ${d} days without a sale`,
    note: "Sample figures from the Shop Stock tool itself, on a made-up shop.",
  },
  ur: {
    title: "دکان کا پیسہ کہاں سویا ہے؟", sample: "مثالی دکان", shop: "الوادی الاخضر گروسری", count: (n: number) => `اسٹاک میں ${n} اشیاء`, shelves: "دکان کے ریک",
    stuck: (m: string, n: number) => `${n} رکی ہوئی اشیاء میں ${m} پھنسے ہیں`, none: "رکی ہوئی اشیاء میں کوئی پیسہ نہیں پھنسا", why: (d: number) => `وہ اشیاء جو ${d} دن یا زیادہ سے نہیں بکیں، لاگت پر`,
    covers: (c: string, n: number, o: string) => `ٹول کی کلیئرنس قیمتیں تقریباً ${c} نقد واپس لاتی ہیں، جو اس ہفتے کے پورے آرڈر کے لیے کافی ہیں: ${n} اشیاء ${o} میں`,
    share: (c: string, p: number, n: number, o: string) => `ٹول کی کلیئرنس قیمتیں تقریباً ${c} نقد واپس لاتی ہیں، یعنی اس ہفتے کے آرڈر کا ${p}% (${n} اشیاء ${o} میں)`,
    order: (q: number) => `${q} منگوائیں`, deadKey: "رکی ہوئی: اس میں پھنسا پیسہ", orderKey: "اس ہفتے منگوائیں: مقدار",
    deadSr: (d: number) => ` اس میں پھنسے ہیں، ${d} دن سے نہیں بکی`, orderSr: (m: string) => `، ${m} میں، تقریباً ختم`,
    control: "کوئی چیز کب رکی ہوئی سمجھی جائے؟", choice: (d: number) => `${d} دن`, choiceLabel: (d: number) => `${d} دن بغیر فروخت کے بعد رکی ہوئی`,
    note: "دکان کے اسٹاک اور منافع کے ٹول کے اپنے مثالی اعداد، ایک فرضی دکان پر۔",
  },
};

const DEFAULT_INDEX = Math.max(0, S.runs.findIndex(run => run.deadDays === S.defaultDays));

export function ShopStockScene() {
  const { language } = useLanguage();
  const lang: Lang = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, TEXT);
  const money = (value: number) => formatMoney(value, "SAR", language, 0);
  const [index, setIndex] = useState(DEFAULT_INDEX);
  const [play, setPlay] = useState(false);
  const touched = useRef(false);
  const ref = useRef<HTMLElement>(null);
  const askId = useId();
  const run = S.runs[index];
  const dead = new Map<string, (typeof run.dead)[number]>(run.dead.map(item => [item.sku, item]));
  const order = new Map<string, (typeof run.reorder)[number]>(run.reorder.map(item => [item.sku, item]));
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      seen.disconnect();
      if (!touched.current) setPlay(true);
    }, { threshold: 0.6 });
    seen.observe(node);
    return () => seen.disconnect();
  }, []);
  const choose = (next: number) => { touched.current = true; setPlay(false); setIndex(next); };
  return (
    <figure ref={ref} className="ss-scene" data-scene="shop-stock" data-play={play ? "" : undefined} style={{ margin: 0 }}>
      <header className="sc-head">
        <div><b>{t.shop}</b><span>{t.sample}</span></div>
        <span className="sc-chip">{t.count(S.itemCount)}</span>
      </header>
      <h3 className="sc-title">{t.title}</h3>
      <div className="ss-unit">
        <ul className="ss-shelves" aria-label={t.shelves}>
          {S.shelves.map((shelf, row) => (
            <li key={row} className="ss-shelf">
              <ul className="ss-row">
                {shelf.map(item => {
                  const stuck = dead.get(item.sku);
                  const buy = order.get(item.sku);
                  const state = stuck ? "dead" : buy ? "order" : "ok";
                  return (
                    <li key={item.sku} className="ss-slot" data-sku={item.sku} data-state={state}>
                      <span className="ss-box" style={{ "--fill": `${Math.round(item.fill * 100)}%` } as React.CSSProperties}>
                        <span className="ss-name">{item.short[lang]}</span>
                      </span>
                      <span className="ss-tag">
                        {stuck ? money(stuck.stuck) : buy ? t.order(buy.qty) : null}
                        <span className="ss-sr">{stuck ? t.deadSr(stuck.days) : buy ? t.orderSr(money(buy.cost)) : null}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
        <ul className="ss-keys" aria-hidden="true">
          <li data-state="dead"><i />{t.deadKey}</li>
          <li data-state="order"><i />{t.orderKey}</li>
        </ul>
      </div>
      <div className="sc-result ss-result" aria-live="polite">
        <strong>{run.deadCount ? t.stuck(money(run.deadCost), run.deadCount) : t.none}</strong>
        <small>{t.why(run.deadDays)}</small>
        <p>{run.clearCovers ? t.covers(money(run.clearCash), run.reorderCount, money(run.reorderCost)) : t.share(money(run.clearCash), run.clearShare, run.reorderCount, money(run.reorderCost))}</p>
      </div>
      <div className="sc-control">
        <span className="ss-ask" id={askId}>{t.control}</span>
        <div className="ss-chips" role="group" aria-labelledby={askId}>
          {S.runs.map((one, at) => (
            <button key={one.deadDays} type="button" aria-pressed={at === index} aria-label={t.choiceLabel(one.deadDays)} onClick={() => choose(at)}>{t.choice(one.deadDays)}</button>
          ))}
        </div>
      </div>
      <figcaption className="sc-note">{t.note}</figcaption>
    </figure>
  );
}
