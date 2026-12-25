import { formatAmount, formatDate, formatNumber } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/profitabilityView";
import { SHOP_STOCK_SCENE as S } from "@shared/storeScenes/shopStock";
import React, { useEffect, useId, useRef, useState } from "react";
import "./scenes.css";
import "./shop-stock.css";

// Owner 2026-12-23 («اريد ابداع في الموضوع وليس شيئاً عادياً»): in place of the same three steps and three ticks on every offer, the offer page shows the
// tool itself at work. Shop Stock: the sample shop's shelves. Every carton is one item of the tool's own sample; the items that have not sold for the chosen
// number of days are lit in red, dusty, with the money stuck in them on the shelf-edge tag, and the items to order this week glow in the accent with the
// quantity, their cartons drawn as empty as the engine finds them. The buyer picks after how many days an item counts as dead, and the shelves and the money
// change (the headline money counts once to its new value): each choice is a separate run of the Shop Stock engine (scripts/store-scenes/shop-stock.mjs).
// Owner 2026-12-23 19:28 («نحتاج ان نسبق حتى الذكاء الاصطناعي»): what a general chat cannot give is the source of each number, so every lit carton opens a
// card with the item's own row of the sample stock file and the rule the engine applied, written out with that item's own figures; the card of the largest
// dead item is open from the start, so the proof is there without a touch. Drawn at build time at the tool's default, so nothing moves when the page
// starts; when it comes into view the red tags swing once, unless the person asked for less motion, and any touch stops it.

type Lang = "ar" | "en" | "ur";
/** Arabic counted nouns: 1, 2, 3–10 and 11+ take different forms. */
const arItems = (n: number) => (n === 1 ? "صنف واحد راكد" : n === 2 ? "صنفين راكدين" : n <= 10 ? `${n} أصناف راكدة` : `${n} صنفاً راكداً`);
const arCount = (n: number) => (n === 1 ? "صنف واحد" : n === 2 ? "صنفان" : n <= 10 ? `${n} أصناف` : `${n} صنفاً`);
const arUnits = (n: number, s: string) => (n === 1 ? "حبة واحدة" : n === 2 ? "حبتان" : n <= 10 ? `${s} حبات` : `${s} حبة`);
const arDays = (n: number, s: string) => (n === 1 ? "يوم واحد" : n === 2 ? "يومان" : n <= 10 ? `${s} أيام` : `${s} يوماً`);
/** A sum held left to right inside any sentence, so «24 × 95 = 2,280» and «128 ≥ 90» read as written in Arabic and Urdu too. */
const sum = (text: string) => `\u2066${text}\u2069`;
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
    hint: "اضغط أي صندوق ملوّن لترى من أين جاء رقمه", source: "من أين جاء هذا الرقم؟", row: (sku: string) => `سطر ${sku} في ملف الجرد`, rule: "القاعدة التي طبّقتها الأداة",
    cells: { qty: "المتوفر", cost: "التكلفة", price: "السعر", last: "آخر بيع", sold30: "بيع 30 يوماً", sold90: "بيع 90 يوماً", lead: "التوريد" },
    days: (n: number, s: string) => arDays(n, s),
    deadRule: (last: string, rule: string) => `لا بيع منذ ${last}: ${rule} يوماً ← راكد`,
    deadStuck: (rule: string, q: number, s: string) => `${arUnits(q, s)} بتكلفة الحبة: ${rule} محبوسة`,
    deadClear: (clear: string, price: string, pct: number, rule: string) => `سعر التصفية المقترح ${clear} بدل ${price} (خصم ${pct}%) ← ${rule} نقداً`,
    underCost: (cost: string, d: number) => `هذا تحت تكلفته ${cost}: بعد ${d} يوماً بلا بيع صار تحرير المال أهم من ربح الحبة`,
    orderRate: (rate: string, s30: string, s90: string) => `يبيع نحو ${rate} في اليوم (${s30} في 30 يوماً، ${s90} في 90 يوماً)`,
    orderWhy: (rule: string, days: string, lead: string, safety: string) => `على الرف ${rule} = بيع ${days} (توريد ${lead} + أمان ${safety}) ← حان الطلب`,
    orderNeed: (days: string, lead: string, cycle: string, safety: string, need: string) => `يكفي ${days} (توريد ${lead} + دورة ${cycle} + أمان ${safety}) ≈ ${need} حبة`,
    orderQty: (need: string, qty: string, rule: string) => `${need} ناقص ${qty} على الرف ← اطلب ${rule}`,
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
    hint: "Tap any coloured carton to see where its number comes from", source: "Where does this number come from?", row: (sku: string) => `Row ${sku} of the stock file`, rule: "The rule the tool applied",
    cells: { qty: "On hand", cost: "Cost", price: "Price", last: "Last sale", sold30: "Sold 30 days", sold90: "Sold 90 days", lead: "Lead time" },
    days: (n: number, s: string) => (n === 1 ? `${s} day` : `${s} days`),
    deadRule: (last: string, rule: string) => `No sale since ${last}: ${rule} days → dead`,
    deadStuck: (rule: string, q: number, s: string) => `${s} ${q === 1 ? "unit" : "units"} at cost: ${rule} stuck`,
    deadClear: (clear: string, price: string, pct: number, rule: string) => `Suggested clearance price ${clear} instead of ${price} (${pct}% off) → ${rule} in cash`,
    underCost: (cost: string, d: number) => `That is under its cost of ${cost}: after ${d} days unsold, freeing the cash matters more than the margin`,
    orderRate: (rate: string, s30: string, s90: string) => `Sells about ${rate} a day (${s30} in 30 days, ${s90} in 90 days)`,
    orderWhy: (rule: string, days: string, lead: string, safety: string) => `On the shelf ${rule} = ${days} of sales (lead ${lead} + safety ${safety}) → time to order`,
    orderNeed: (days: string, lead: string, cycle: string, safety: string, need: string) => `Enough for ${days} (lead ${lead} + cycle ${cycle} + safety ${safety}) ≈ ${need} units`,
    orderQty: (need: string, qty: string, rule: string) => `${need} less ${qty} on the shelf → order ${rule}`,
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
    hint: "کسی رنگین ڈبے کو دبائیں اور دیکھیں اس کا عدد کہاں سے آیا", source: "یہ عدد کہاں سے آیا؟", row: (sku: string) => `اسٹاک فائل کی قطار ${sku}`, rule: "ٹول نے جو اصول لگایا",
    cells: { qty: "موجود", cost: "لاگت", price: "قیمت", last: "آخری فروخت", sold30: "30 دن کی فروخت", sold90: "90 دن کی فروخت", lead: "سپلائی کا وقت" },
    days: (_n: number, s: string) => `${s} دن`,
    deadRule: (last: string, rule: string) => `${last} سے کوئی فروخت نہیں: ${rule} دن ← رکی ہوئی`,
    deadStuck: (rule: string, _q: number, s: string) => `${s} عدد، لاگت پر: ${rule} پھنسے`,
    deadClear: (clear: string, price: string, pct: number, rule: string) => `تجویز کردہ کلیئرنس قیمت ${clear}، ${price} کے بجائے (${pct}% رعایت) ← ${rule} نقد`,
    underCost: (cost: string, d: number) => `یہ اس کی لاگت ${cost} سے کم ہے: ${d} دن بغیر فروخت کے بعد پیسہ نکالنا منافع سے زیادہ اہم ہے`,
    orderRate: (rate: string, s30: string, s90: string) => `روزانہ تقریباً ${rate} بکتی ہے (30 دن میں ${s30}، 90 دن میں ${s90})`,
    orderWhy: (rule: string, days: string, lead: string, safety: string) => `ریک پر ${rule} = ${days} کی فروخت (سپلائی ${lead} + حفاظت ${safety}) ← آرڈر کا وقت`,
    orderNeed: (days: string, lead: string, cycle: string, safety: string, need: string) => `${days} کے لیے کافی (سپلائی ${lead} + چکر ${cycle} + حفاظت ${safety}) ≈ ${need} عدد`,
    orderQty: (need: string, qty: string, rule: string) => `${need} میں سے ریک کے ${qty} نکال کر ← ${rule} منگوائیں`,
  },
};

const DEFAULT_INDEX = Math.max(0, S.runs.findIndex(run => run.deadDays === S.defaultDays));
const ITEMS = S.shelves.flat();
type Run = (typeof S.runs)[number];
const firstLit = (run: Run): string | null => run.dead[0]?.sku ?? run.reorder[0]?.sku ?? null;
const lights = (run: Run, sku: string) => run.dead.some(item => item.sku === sku) || run.reorder.some(item => item.sku === sku);
const calm = () => typeof window === "undefined" || typeof window.matchMedia !== "function" || typeof window.requestAnimationFrame !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The headline money, counted once from the value it showed to its new value when the buyer picks another threshold (never with less motion). */
function useCounted(target: number) {
  const [frame, setFrame] = useState<number | null>(null);
  const shown = useRef(target);
  useEffect(() => {
    const from = shown.current;
    if (from === target) return;
    if (calm()) { shown.current = target; setFrame(null); return; }
    const start = performance.now();
    let handle = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 700);
      const value = k >= 1 ? target : Math.round(from + (target - from) * (1 - (1 - k) ** 3));
      shown.current = value;
      setFrame(k >= 1 ? null : value);
      if (k < 1) handle = window.requestAnimationFrame(tick);
    };
    handle = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(handle);
  }, [target]);
  return frame;
}

export function ShopStockScene() {
  const { language } = useLanguage();
  const lang: Lang = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, TEXT);
  const money = (value: number) => formatMoney(value, "SAR", language, 0);
  const exact = (value: number) => formatMoney(value, "SAR", language, Number.isInteger(value) ? 0 : 2);
  const num = (value: number) => formatNumber(value);
  const amt = (value: number) => formatAmount(value, 2);
  const [index, setIndex] = useState(DEFAULT_INDEX);
  const [open, setOpen] = useState<string | null>(() => firstLit(S.runs[DEFAULT_INDEX]));
  const [play, setPlay] = useState(false);
  const touched = useRef(false);
  const ref = useRef<HTMLElement>(null);
  const askId = useId();
  const cardId = useId();
  const run = S.runs[index];
  const counting = useCounted(run.deadCost);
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
  const stop = () => { touched.current = true; setPlay(false); };
  const choose = (next: number) => {
    stop();
    setIndex(next);
    // the open card follows the shelves: when its carton is no longer lit, the card of the new run's largest dead item opens in its place
    if (open && !lights(S.runs[next], open)) setOpen(firstLit(S.runs[next]));
  };
  const pick = (sku: string) => { stop(); setOpen(current => (current === sku ? null : sku)); };

  // the open card: the item's own row of the sample file, then the rule the engine applied, as sums of that item's own figures
  const item = ITEMS.find(one => one.sku === open);
  const asDead = item ? dead.get(item.sku) : undefined;
  const asOrder = item && !asDead ? order.get(item.sku) : undefined;
  let cells: [string, string][] = [];
  let steps: React.ReactNode = null;
  if (item && asDead && item.clear) {
    const c = item.clear, r = item.row, last = formatDate(r.lastSale, language);
    cells = [[t.cells.qty, num(r.qty)], [t.cells.cost, amt(r.cost)], [t.cells.price, amt(r.price)], [t.cells.last, last]];
    steps = (
      <ol className="ss-steps">
        <li>{t.deadRule(last, sum(`${num(asDead.days)} ≥ ${num(run.deadDays)}`))}</li>
        <li>{t.deadStuck(sum(`${num(r.qty)} × ${amt(r.cost)} = ${exact(c.stuck)}`), r.qty, num(r.qty))}</li>
        <li>{t.deadClear(amt(c.price), amt(r.price), c.pct, sum(`${num(r.qty)} × ${amt(c.price)} = ${exact(c.cash)}`))}</li>
        {c.underCost ? <li data-note="">{t.underCost(amt(r.cost), asDead.days)}</li> : null}
      </ol>
    );
  } else if (item && asOrder && item.order) {
    const o = item.order, r = item.row;
    cells = [[t.cells.qty, num(r.qty)], [t.cells.sold30, num(r.sold30)], [t.cells.sold90, num(r.sold90)], [t.cells.lead, t.days(r.lead, num(r.lead))], [t.cells.cost, amt(r.cost)]];
    steps = (
      <ol className="ss-steps">
        <li>{t.orderRate(amt(o.daily), num(r.sold30), num(r.sold90))}</li>
        <li>{t.orderWhy(sum(`${num(r.qty)} ≤ ${num(o.rop)}`), t.days(o.ropDays, num(o.ropDays)), num(r.lead), num(S.rules.safetyDays))}</li>
        <li>{t.orderNeed(t.days(o.days, num(o.days)), num(r.lead), num(S.rules.cycleDays), num(S.rules.safetyDays), num(o.need))}</li>
        <li>{t.orderQty(num(o.need), num(r.qty), sum(`${num(o.qty)} × ${amt(r.cost)} = ${exact(o.cost)}`))}</li>
      </ol>
    );
  }
  return (
    <figure ref={ref} className="ss-scene" data-scene="shop-stock" data-play={play ? "" : undefined} style={{ margin: 0 }}>
      <header className="sc-head">
        <div><b>{t.shop}</b><span>{t.sample}</span></div>
        <span className="sc-chip">{t.count(S.itemCount)}</span>
      </header>
      <h3 className="sc-title">{t.title}</h3>
      <div className="sc-result ss-result" aria-live="polite" aria-busy={counting !== null}>
        <strong data-counting={counting !== null ? "" : undefined}>{run.deadCount ? t.stuck(money(counting ?? run.deadCost), run.deadCount) : t.none}</strong>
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
      <div className="ss-unit">
        <ul className="ss-shelves" aria-label={t.shelves}>
          {S.shelves.map((shelf, row) => (
            <li key={row} className="ss-shelf">
              <ul className="ss-row">
                {shelf.map(box => {
                  const stuck = dead.get(box.sku);
                  const buy = order.get(box.sku);
                  const state = stuck ? "dead" : buy ? "order" : "ok";
                  const inner = (
                    <>
                      <span className="ss-box" style={{ "--fill": `${Math.round(box.fill * 100)}%` } as React.CSSProperties}>
                        <span className="ss-name">{box.short[lang]}</span>
                      </span>
                      <span className="ss-tag">
                        {stuck ? money(stuck.stuck) : buy ? t.order(buy.qty) : null}
                        <span className="ss-sr">{stuck ? t.deadSr(stuck.days) : buy ? t.orderSr(money(buy.cost)) : null}</span>
                      </span>
                    </>
                  );
                  return (
                    <li key={box.sku} className="ss-slot" data-sku={box.sku} data-state={state} data-open={state !== "ok" && open === box.sku ? "" : undefined}>
                      {state === "ok" ? <span className="ss-pick">{inner}</span> : (
                        <button type="button" className="ss-pick" aria-expanded={open === box.sku} aria-controls={cardId} onClick={() => pick(box.sku)}>{inner}</button>
                      )}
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
      <p className="ss-hint">{t.hint}</p>
      <section id={cardId} className="ss-card" data-state={asDead ? "dead" : asOrder ? "order" : undefined} aria-label={t.source} hidden={!steps}>
        {item && steps ? (
          <>
            <header><b>{t.source}</b><span>{t.row(item.sku)} · {lang === "ur" ? item.short.ur : item.name[lang]}</span></header>
            <dl className="ss-cells">{cells.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
            <small>{t.rule}</small>
            {steps}
          </>
        ) : null}
      </section>
      <figcaption className="sc-note">{t.note}</figcaption>
    </figure>
  );
}
