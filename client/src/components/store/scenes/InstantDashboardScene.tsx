import { formatNumber } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { formatMoney } from "@/lib/profitabilityView";
import { INSTANT_DASHBOARD_SCENE } from "@shared/storeScenes/instantDashboard";
import React, { useEffect, useRef, useState } from "react";
import "./scenes.css";
import "./instant-dashboard.css";

// Owner 2026-12-23 («اريد ابداع في الموضوع وليس شيئاً عادياً»): in place of the same three steps and three ticks on every offer, the offer page shows the
// tool itself at work. Instant Dashboard: real rows of the tool's own messy sample export (a title row, an Excel date number, an amount typed as text,
// an empty amount, the grand total), each with what the engine read in it, flow into the dashboard the engine builds from that file: sales, growth with
// its months named, the best month, branch or product, and the chart. The buyer groups the chart by month, branch or product, and the column of the file
// that feeds it lights up in the rows above. Every figure is the engine's own (scripts/store-scenes/instant-dashboard.mjs). Drawn at build time by month,
// so nothing moves when the page starts; when it comes into view it groups itself once by branch, then product, then month again, unless the person asked
// for less motion, and any touch takes over.

const VIEWS = ["month", "branch", "product"] as const;
type View = (typeof VIEWS)[number];
const COLS = ["date", "branch", "product", "amount"] as const;
const FEEDS: Record<View, (typeof COLS)[number]> = { month: "date", branch: "branch", product: "product" };
const LRI = "\u2066";
const PDI = "\u2069";
type Fixes = { totals: number; excelDates: number; indicCells: number; emptyAmounts: number };
const TEXT = {
  ar: {
    title: "ملف مبيعات فوضوي… لوحة جاهزة في لحظة", sample: "ملف مثال", sheet: "الملف كما خرج من النظام",
    tag: {
      title: "عنوان وليس بيعاً — تخطّته الأداة", grandTotal: "إجمالي عام وليس بيعاً — استبعدته كي لا يُحسب مرتين",
      excelDate: (d: string) => `رقم تاريخ من إكسل ← قرأته ${d}`, textAmount: (m: string) => `مبلغ مكتوب نصاً ← قرأته ${m}`,
      emptyAmount: (q: string, p: string, m: string) => `مبلغ فارغ ← حسبته ${LRI}${q} × ${p}${PDI} = ${m}`,
    },
    flow: (account: string) => `الملف الفوضوي: ${account}`, tidy: (left: string, account: string) => `المتروكة: ${left}. والمثال المرتب في الأداة يحمل المبيعات نفسها: ${account}.`,
    fixes: (f: Fixes) => [`صفوف إجمالي استُبعدت: ${formatNumber(f.totals)}`, `تواريخ بأرقام إكسل: ${formatNumber(f.excelDates)}`, `خانات بأرقام هندية: ${formatNumber(f.indicCells)}`, `مبالغ فارغة حُسبت: ${formatNumber(f.emptyAmounts)}`],
    sales: "المبيعات", salesSub: (range: string, n: string) => `${range} · ${n} فاتورة`,
    growth: "النمو", up: (p: string) => `أعلى بـ${p}`, down: (p: string) => `أقل بـ${p}`, growthSub: (label: string) => label,
    best: { month: "أعلى شهر", branch: "أعلى فرع", product: "أعلى منتج" },
    bigSale: (m: string, big: string, who: string) => `${m}، منها فاتورة واحدة بـ${big} من «${who}»`,
    share: (m: string, s: string) => `${m} · ${s} من المبيعات`,
    group: "اجمع الرسم حسب", views: { month: "الشهر", branch: "الفرع", product: "المنتج" }, by: (v: string) => `اجمع الرسم حسب ${v}`,
    partial: (label: string, d: string) => `${label} حتى يوم ${d}، لم يكتمل بعد`,
    chartMonth: (n: string, best: string) => `مبيعات ${n} شهراً، أعلاها ${best}`,
    note: "أرقام مثال من أداة الداشبورد الفوري نفسها، على ملف مقاهٍ مختلَق.",
  },
  en: {
    title: "A messy sales file… a ready dashboard in a moment", sample: "Sample file", sheet: "The file as the system exported it",
    tag: {
      title: "A title, not a sale — skipped", grandTotal: "A grand total, not a sale — left out so nothing counts twice",
      excelDate: (d: string) => `An Excel date number → read as ${d}`, textAmount: (m: string) => `An amount typed as text → read as ${m}`,
      emptyAmount: (q: string, p: string, m: string) => `An empty amount → worked out ${q} × ${p} = ${m}`,
    },
    flow: (account: string) => `The messy file: ${account}`, tidy: (left: string, account: string) => `Left out: ${left.toLowerCase()}. The tidy example in the tool holds the same sales: ${account}.`,
    fixes: (f: Fixes) => [`Total rows left out: ${formatNumber(f.totals)}`, `Excel date numbers: ${formatNumber(f.excelDates)}`, `Cells in Arabic-Indic digits: ${formatNumber(f.indicCells)}`, `Empty amounts worked out: ${formatNumber(f.emptyAmounts)}`],
    sales: "Sales", salesSub: (range: string, n: string) => `${range} · ${n} invoices`,
    growth: "Growth", up: (p: string) => `Up ${p}`, down: (p: string) => `Down ${p}`, growthSub: (label: string) => label,
    best: { month: "Best month", branch: "Top branch", product: "Top product" },
    bigSale: (m: string, big: string, who: string) => `${m}, of which one invoice of ${big} from “${who}”`,
    share: (m: string, s: string) => `${m} · ${s} of sales`,
    group: "Group the chart by", views: { month: "Month", branch: "Branch", product: "Product" }, by: (v: string) => `Group the chart by ${v.toLowerCase()}`,
    partial: (label: string, d: string) => `${label} up to day ${d}, not complete yet`,
    chartMonth: (n: string, best: string) => `Sales over ${n} months, highest in ${best}`,
    note: "Sample figures from the Instant Dashboard tool itself, on a made-up café chain's file.",
  },
  ur: {
    title: "بے ترتیب سیلز فائل… لمحوں میں تیار ڈیش بورڈ", sample: "مثالی فائل", sheet: "فائل جیسی سسٹم سے نکلی",
    tag: {
      title: "عنوان، فروخت نہیں — چھوڑ دیا", grandTotal: "کل میزان، فروخت نہیں — نکال دیا تاکہ دو بار نہ گنا جائے",
      excelDate: (d: string) => `ایکسل کا تاریخی نمبر ← ${d} پڑھا`, textAmount: (m: string) => `متن میں لکھی رقم ← ${m} پڑھی`,
      emptyAmount: (q: string, p: string, m: string) => `خالی رقم ← حساب ${LRI}${q} × ${p}${PDI} = ${m}`,
    },
    flow: (account: string) => `بے ترتیب فائل: ${account}`, tidy: (left: string, account: string) => `چھوڑی گئیں: ${left}۔ ٹول کی مرتب مثال میں وہی فروخت ہے: ${account}۔`,
    fixes: (f: Fixes) => [`نکالی گئی میزان کی قطاریں: ${formatNumber(f.totals)}`, `ایکسل نمبر والی تاریخیں: ${formatNumber(f.excelDates)}`, `عربی ہندسوں والے خانے: ${formatNumber(f.indicCells)}`, `حساب کی گئی خالی رقمیں: ${formatNumber(f.emptyAmounts)}`],
    sales: "فروخت", salesSub: (range: string, n: string) => `${range} · ${n} انوائس`,
    growth: "اضافہ", up: (p: string) => `${p} زیادہ`, down: (p: string) => `${p} کم`,
    growthSub: (label: string, k?: string, cur?: string) => (k && cur ? `آخری ${k} ماہ (${cur}) بمقابلہ ایک سال پہلے کے یہی ماہ` : label),
    best: { month: "سب سے اچھا مہینہ", branch: "سرفہرست برانچ", product: "سرفہرست پروڈکٹ" },
    bigSale: (m: string, big: string, who: string) => `${m}، جس میں «${who}» کی ایک انوائس ${big} کی`,
    share: (m: string, s: string) => `${m} · فروخت کا ${s}`,
    group: "چارٹ کو اس طرح جوڑیں", views: { month: "ماہ", branch: "برانچ", product: "پروڈکٹ" }, by: (v: string) => `چارٹ کو ${v} کے حساب سے جوڑیں`,
    partial: (label: string, d: string) => `${label} دن ${d} تک، ابھی مکمل نہیں`,
    chartMonth: (n: string, best: string) => `${n} ماہ کی فروخت، سب سے زیادہ ${best} میں`,
    note: "انسٹنٹ ڈیش بورڈ ٹول کے اپنے مثالی اعداد، ایک فرضی کیفے چین کی فائل پر۔",
  },
};

export function InstantDashboardScene() {
  const { language } = useLanguage();
  const S = INSTANT_DASHBOARD_SCENE[language === "en" ? "en" : "ar"];
  const t = pickLanguage(language, TEXT);
  const account = INSTANT_DASHBOARD_SCENE.account[language === "en" || language === "ur" ? language : "ar"];
  const money = (value: number) => formatMoney(value, "SAR", language, 0);
  const percent = (value: number, digits = 0) => `${formatNumber(value, digits)}%`;
  const [view, setView] = useState<View>("month");
  const [moved, setMoved] = useState(false);
  const [byHand, setByHand] = useState(false);
  const touched = useRef(false);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timers: number[] = [];
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      seen.disconnect();
      (["branch", "product", "month"] as const).forEach((next, i) => timers.push(window.setTimeout(() => { if (touched.current) return; setMoved(true); setView(next); }, 1900 * (i + 1))));
    }, { threshold: 0.6 });
    seen.observe(node);
    return () => { seen.disconnect(); timers.forEach(timer => window.clearTimeout(timer)); };
  }, []);
  const choose = (next: View) => { touched.current = true; setByHand(true); setMoved(true); setView(next); };

  const g = S.growth;
  const growthSub = language === "ur" ? TEXT.ur.growthSub(g.label, formatNumber(g.months), g.curLabel) : t.growthSub(g.label);
  const top = view === "branch" ? S.branch[0] : S.product[0];
  const bestValue = view === "month" ? S.best.label : top.key;
  const bestSub = view === "month"
    ? (S.bigSale && S.bigSale.ym === S.best.ym ? t.bigSale(money(S.best.value), money(S.bigSale.value), S.bigSale.customer) : money(S.best.value))
    : t.share(money(top.value), percent(top.share));
  const maxMonth = Math.max(...S.months.map(m => m.value));
  const ranked = view === "branch" ? S.branch : S.product;
  const maxRanked = ranked[0].value;
  const height = (value: number) => `${Math.max(2, Math.round((value / maxMonth) * 1000) / 10)}%`;
  const width = (value: number) => `${Math.max(2, Math.round((value / maxRanked) * 1000) / 10)}%`;
  const tone = (ym: string, partial: boolean) => (partial ? "partial" : (g.curMonths as readonly string[]).includes(ym) ? "cur" : (g.prevMonths as readonly string[]).includes(ym) ? "prev" : undefined);
  const chartLabel = view === "month" ? t.chartMonth(formatNumber(S.months.length), S.best.label) : ranked.map(item => `${item.key} ${money(item.value)}`).join("، ");

  let previousLine = 0;
  return (
    <figure ref={ref} className="sc-id" data-scene="instant-dashboard" data-by={view} data-moved={moved ? "" : undefined} style={{ margin: 0 }}>
      <header className="sc-head">
        <div><b>{S.place}</b><span>{t.sample} · {S.source}</span></div>
        <span className="sc-chip">{S.range}</span>
      </header>
      <h3 className="sc-title">{t.title}</h3>

      <div className="sc-id-flow"><i aria-hidden="true" /><p><b data-account="messy">{t.flow(account.messy)}</b><small data-account="tidy">{t.tidy(account.left, account.tidy)}</small></p></div>

      <dl className="sc-id-kpis">
        <div><dt>{t.sales}</dt><dd><b>{money(S.total)}</b><small>{t.salesSub(S.range, formatNumber(S.orders))}</small></dd></div>
        <div data-up={g.up ? "" : undefined} data-down={g.up ? undefined : ""}><dt>{t.growth}</dt><dd><b>{g.up ? t.up(percent(g.pct, 1)) : t.down(percent(g.pct, 1))}</b><small>{growthSub}</small></dd></div>
        <div className="sc-id-best" aria-live={byHand ? "polite" : "off"}><dt>{t.best[view]}</dt><dd><b>{bestValue}</b><small>{bestSub}</small></dd></div>
      </dl>

      <div className="sc-id-chips" role="group" aria-label={t.group}>
        {VIEWS.map(one => <button key={one} type="button" aria-pressed={view === one} aria-label={t.by(t.views[one])} onClick={() => choose(one)}>{t.views[one]}</button>)}
      </div>

      <div className="sc-id-chart" data-view={view} role="img" aria-label={chartLabel}>
        {view === "month" ? (
          <div key="month" className="sc-id-month">
            <div className="sc-id-cols">{S.months.map(m => <i key={m.ym} data-tone={tone(m.ym, m.partial)} style={{ height: height(m.value) }} />)}</div>
            <div className="sc-id-axis"><span>{S.months[0].label}</span><span>{S.months[S.months.length - 1].label}</span></div>
            <ul className="sc-id-legend">
              <li data-tone="cur"><i />{g.curLabel}: {money(g.cur)}</li>
              <li data-tone="prev"><i />{g.prevLabel}: {money(g.prev)}</li>
              {S.partial ? <li data-tone="partial"><i />{t.partial(S.partial.label, formatNumber(S.partial.day))}</li> : null}
            </ul>
          </div>
        ) : (
          <ol key={view} className="sc-id-rank">
            {ranked.map((item, i) => <li key={item.key} data-top={i === 0 ? "" : undefined}><span>{item.key}</span><i><b style={{ width: width(item.value) }} /></i><em>{money(item.value)}</em></li>)}
          </ol>
        )}
      </div>
      <div className="sc-id-sheet" role="group" aria-label={t.sheet}>
        <table>
          <colgroup><col className="sc-id-n" /><col className="sc-id-d" /><col /><col /><col className="sc-id-a" /></colgroup>
          <tbody>
            {S.sheet.map(row => {
              const gap = row.line - previousLine > 1;
              previousLine = row.line;
              const fix = row.kind === "excelDate" ? "date" : row.kind === "header" || row.kind === "title" || row.kind === "grandTotal" ? null : "amount";
              const tag = row.kind === "title" ? t.tag.title
                : row.kind === "grandTotal" ? t.tag.grandTotal
                  : row.kind === "excelDate" ? t.tag.excelDate(row.read)
                    : row.kind === "textAmount" ? t.tag.textAmount(money(row.read))
                      : row.kind === "emptyAmount" ? t.tag.emptyAmount(formatNumber(row.qty), formatNumber(row.price), money(row.read)) : null;
              const out = row.kind === "title" || row.kind === "grandTotal";
              return (
                <React.Fragment key={row.line}>
                  {gap ? <tr className="sc-id-gap" aria-hidden="true"><td colSpan={5} /></tr> : null}
                  <tr data-kind={row.kind} data-out={out ? "" : undefined}>
                    <td className="sc-id-line">{row.line}</td>
                    {row.kind === "title" ? <td colSpan={4}>{row.cells[0]}</td>
                      : row.kind === "grandTotal" ? <><td colSpan={3}>{row.cells[0]}</td><td data-col="amount">{row.cells[1]}</td></>
                        : row.kind === "header" ? row.cells.map((cell, j) => <th key={COLS[j]} data-col={COLS[j]} scope="col">{cell}</th>)
                          : row.cells.map((cell, j) => <td key={COLS[j]} data-col={COLS[j]} data-fix={fix === COLS[j] ? "" : undefined}>{cell}</td>)}
                  </tr>
                  {tag ? <tr className="sc-id-tag" data-tone={out ? "out" : "fix"}><td /><td colSpan={4}>{tag}</td></tr> : null}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
        <ul className="sc-id-fixes">{t.fixes(S.file).map(line => <li key={line}>{line}</li>)}</ul>
      </div>

      <figcaption className="sc-note">{t.note}</figcaption>
    </figure>
  );
}
