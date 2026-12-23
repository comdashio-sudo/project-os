import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/profitabilityView";
import { QUOTE_BUILDER_SCENE as S } from "@shared/storeScenes/quoteBuilder";
import React, { useEffect, useRef, useState } from "react";
import "./scenes.css";
import "./quote-builder.css";

// Owner 2026-12-23 («اريد ابداع في الموضوع وليس شيئاً عادياً»): in place of the same three steps and three ticks on every offer, the offer page shows the
// tool itself at work. Quote Builder: the eight lines a made-up air-conditioning firm types the way it would on WhatsApp, and beside them the priced
// quotation the tool writes from them: each line read into quantity, unit, unit price and amount, then subtotal, VAT 15%, the total and the total in
// words. The one touch is the quote's payment terms, the engine's three presets: on the sample's 30/40/30 the seller funds part of the work from pocket
// until the second payment; 50/50 less; 100% upfront not at all. Every figure is the Quote Builder engine's own (scripts/store-scenes/quote-builder.mjs).
// Drawn at build time on the sample's terms, so nothing moves when the page starts; when the message comes into view (the whole scene is too tall for
// a phone screen) it reads it once, line by line into the quote, unless the person asked for less motion, and any touch takes over.

type TermId = (typeof S.terms)[number]["id"];
const TEXT = {
  ar: {
    title: "تكتب البنود كما في الواتساب، ويخرج عرض سعر جاهز", sample: "عرض مثال", to: (c: string) => `إلى ${c}`, typed: "رسالتك كما كتبتها",
    read: (n: number) => `قرأ ${n} بنود: الكمية والوحدة والسعر`, count: (n: number) => `${n} بنود`, paper: "عرض سعر", each: (q: number, u: string, p: string) => `${q} ${u} × ${p}`,
    sub: "المجموع", vat: "ضريبة القيمة المضافة 15%", total: "الإجمالي المستحق", words: "المبلغ بالحروف", pay: "شروط الدفع",
    funds: (m: string) => `تموّل ${m} من جيبك`, fundsWhy: (paid: string, net: string, cost: string) => `أول دفعة ${paid}، منها ${net} قبل الضريبة، ولا تغطي تكلفة البنود ${cost} حتى الدفعة الثانية.`,
    covered: "الدفعة الأولى تغطي تكلفتك", coveredWhy: (net: string, cost: string) => `تستلم ${net} قبل الضريبة قبل أن تصرف ${cost}، فلا تموّل العمل من جيبك.`,
    private: "تكلفتك للحساب فقط ولا تظهر للعميل", control: "شروط الدفع في العرض", terms: { "304030": "30 / 40 / 30", "5050": "50 / 50", adv100: "100% مقدماً" } as Record<TermId, string>,
    termsAria: (label: string) => `شروط الدفع ${label}`, note: "أرقام مثال من أداة منشئ عروض الأسعار نفسها، على مؤسسة تكييف مختلَقة.",
  },
  en: {
    title: "Type the items as on WhatsApp, get a quotation ready to send", sample: "Sample quote", to: (c: string) => `To ${c}`, typed: "Your message as you typed it",
    read: (n: number) => `Read ${n} lines: quantity, unit and price`, count: (n: number) => `${n} lines`, paper: "Quotation", each: (q: number, u: string, p: string) => `${q} ${u} @ ${p}`,
    sub: "Subtotal", vat: "VAT 15%", total: "Total due", words: "Amount in words", pay: "Payment terms",
    funds: (m: string) => `You fund ${m} yourself`, fundsWhy: (paid: string, net: string, cost: string) => `The first payment is ${paid}, ${net} of it before VAT, short of the lines' cost of ${cost} until the second payment.`,
    covered: "The first payment covers your costs", coveredWhy: (net: string, cost: string) => `You receive ${net} before VAT before you spend ${cost}, so you never fund the job yourself.`,
    private: "Your costs are for your maths only and never reach the client", control: "Payment terms on the quote", terms: { "304030": "30 / 40 / 30", "5050": "50 / 50", adv100: "100% upfront" } as Record<TermId, string>,
    termsAria: (label: string) => `Payment terms ${label}`, note: "Sample figures from the Quote Builder tool itself, on a made-up air-conditioning firm.",
  },
  ur: {
    title: "آئٹمز واٹس ایپ کی طرح لکھیں، تیار کوٹیشن پائیں", sample: "مثالی کوٹیشن", to: (c: string) => `بنام ${c}`, typed: "آپ کا پیغام جیسا آپ نے لکھا",
    read: (n: number) => `${n} آئٹمز پڑھے: مقدار، یونٹ اور قیمت`, count: (n: number) => `${n} آئٹمز`, paper: "کوٹیشن", each: (q: number, u: string, p: string) => `${q} ${u} × ${p}`,
    sub: "میزان", vat: "ویلیو ایڈڈ ٹیکس 15%", total: "واجب الادا کل رقم", words: "رقم الفاظ میں", pay: "ادائیگی کی شرائط",
    funds: (m: string) => `${m} آپ اپنی جیب سے لگاتے ہیں`, fundsWhy: (paid: string, net: string, cost: string) => `پہلی قسط ${paid} ہے، جس میں ${net} ٹیکس سے پہلے؛ یہ دوسری قسط تک آئٹمز کی لاگت ${cost} پوری نہیں کرتی۔`,
    covered: "پہلی قسط آپ کی لاگت پوری کرتی ہے", coveredWhy: (net: string, cost: string) => `${cost} خرچ کرنے سے پہلے آپ کو ٹیکس سے پہلے ${net} مل جاتے ہیں، کام جیب سے نہیں چلتا۔`,
    private: "آپ کی لاگت صرف حساب کے لیے ہے، گاہک کو نظر نہیں آتی", control: "کوٹیشن میں ادائیگی کی شرائط", terms: { "304030": "30 / 40 / 30", "5050": "50 / 50", adv100: "100% پیشگی" } as Record<TermId, string>,
    termsAria: (label: string) => `ادائیگی کی شرائط ${label}`, note: "کوٹیشن بلڈر ٹول کے اپنے مثالی اعداد، ایک فرضی ایئر کنڈیشننگ ادارے پر۔",
  },
};

export function QuoteBuilderScene() {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "ar";
  const t = pickLanguage(language, TEXT);
  const money = (value: number) => formatMoney(value, "SAR", language, Number.isInteger(value) ? 0 : 2);
  const [termIndex, setTermIndex] = useState(0);
  const [reading, setReading] = useState(-1);
  const touched = useRef(false);
  const ref = useRef<HTMLParagraphElement>(null);
  const term = S.terms[termIndex];
  const funds = term.verdict === "funds";
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      seen.disconnect();
      let at = -1;
      timer = window.setInterval(() => {
        at += 1;
        if (touched.current || at >= S.lines.length) { window.clearInterval(timer); setReading(-1); return; }
        setReading(at);
      }, 320);
    }, { threshold: 0.6 });
    seen.observe(node);
    return () => { seen.disconnect(); window.clearInterval(timer); };
  }, []);
  const choose = (next: number) => { touched.current = true; setReading(-1); setTermIndex(next); };
  return (
    <figure className="sc-quote" data-scene="quote-builder" data-state={funds ? "funds" : "covered"} data-reading={reading >= 0 ? "" : undefined} style={{ margin: 0 }}>
      <header className="sc-head">
        <div><b>{S.seller[lang]}</b><span>{t.to(S.client[lang])} · {t.sample}</span></div>
        <span className="sc-chip">{t.count(S.lines.length)}</span>
      </header>
      <h3 className="sc-title">{t.title}</h3>
      <div className="qb-stage">
        <div className="qb-chat">
          <small>{t.typed}</small>
          <p ref={ref} className="qb-bubble">
            {S.chat[lang].map((line, i) => <span key={i} data-on={reading === i ? "" : undefined}>{line}</span>)}
            <svg className="qb-ticks" viewBox="0 0 18 10" aria-hidden="true"><path d="M1 5.5 4 8.5 10 1.5M7.5 8.5 8 8.5 15.5 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </p>
          <p className="qb-arrow"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v12M4.5 10 10 15.5 15.5 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{t.read(S.lines.length)}</span></p>
        </div>
        <div className="qb-paper">
          <div className="qb-band"><b>{t.paper}</b><span>{S.seller[lang]}</span></div>
          <p className="qb-to">{t.to(S.client[lang])} · {S.subject[lang]}</p>
          <ol className="qb-rows">
            {S.lines.map((line, i) => (
              <li key={i} data-on={reading === i ? "" : undefined}>
                <i aria-hidden="true">{i + 1}</i>
                <span><b>{line.desc[lang]}</b><small>{t.each(line.qty, line.unit[lang], money(line.price))}</small></span>
                <em>{money(line.amount)}</em>
              </li>
            ))}
          </ol>
          <dl className="qb-sums">
            <div><dt>{t.sub}</dt><dd>{money(S.sub)}</dd></div>
            <div><dt>{t.vat}</dt><dd>{money(S.vat)}</dd></div>
            <div data-total=""><dt>{t.total}</dt><dd>{money(S.total)}</dd></div>
          </dl>
          <p className="qb-words"><small>{t.words}</small>{S.words[lang]}</p>
          <div className="qb-pay">
            <small>{t.pay}</small>
            <ul>{term.stages.map((stage, i) => <li key={`${term.id}-${i}`}><b><bdi>{stage.pct}%</bdi></b><span>{stage.label[lang]}</span><em>{money(stage.amount)}</em></li>)}</ul>
          </div>
        </div>
      </div>
      <div className="sc-result qb-verdict" aria-live="polite">
        <strong data-up={funds ? undefined : ""}>{funds ? t.funds(money(term.fromPocket)) : t.covered}</strong>
        <small>{funds ? t.fundsWhy(money(term.firstPaid), money(term.firstNet), money(S.cost)) : t.coveredWhy(money(term.firstNet), money(S.cost))}</small>
        <small className="qb-private">{t.private}</small>
      </div>
      <div className="sc-control">
        <span className="qb-label" id="sc-quote-terms">{t.control}</span>
        <div className="qb-terms" role="group" aria-labelledby="sc-quote-terms">
          {S.terms.map((one, i) => (
            <button key={one.id} type="button" aria-pressed={i === termIndex} aria-label={t.termsAria(t.terms[one.id])} onClick={() => choose(i)}><bdi>{t.terms[one.id]}</bdi></button>
          ))}
        </div>
      </div>
      <figcaption className="sc-note">{t.note}</figcaption>
    </figure>
  );
}
