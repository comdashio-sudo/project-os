import { formatDate, formatMonthShort, formatNumber } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { DASHBOARD_LIMITS, DASHBOARD_SAMPLE, dashboardSays, FIRST_ROWS, monthFigures, MONTHLY } from "@shared/storeDashboardSample";
import React, { useState } from "react";

// «A dashboard from your data», tried by the visitor on the worked sample (shared/storeDashboardSample.ts): the rows as they arrive, or the page made of them. A branch and
// a month move every figure together, as the two selectors of the Excel file do. The chart's own bars pick the month; two buttons do the same for a finger or the keyboard.

const MONTHS = MONTHLY.length;
const riyals = (halalas: number) => formatNumber(halalas / 100);
const share = (value: number, decimals = 0) => `${formatNumber(value * 100, decimals)}%`;
/** The cost chart's floor and ceiling, as shares of sales. */
const COST = { from: 0.25, to: 0.4 };

export function DashboardSample() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { view: ["ملفك كما هو", "اللوحة"], rows: (n: string) => `أول 8 صفوف من ${n} صف`, heads: ["التاريخ", "الفرع", "الصنف", "الطلبات", "المبيعات", "تكلفة المواد"], branches: ["النرجس", "الملقا", "العليا"], all: "كل الفروع", pick: "اختر فرعاً، ثم اضغط أي شهر.", previous: "الشهر السابق", next: "الشهر التالي",
      sales: "المبيعات", ofTarget: "من المستهدف", cost: "تكلفة المواد من المبيعات", ticket: "متوسط الطلب", riyal: "ريال", chart: "المبيعات كل شهر", target: "المستهدف", costChart: "تكلفة المواد من كل 100 ريال مبيعات", branch: "الفرع", low: "أقل من المستهدف", high: "تكلفة مرتفعة", fine: "سليم", state: "الحالة",
      above: (v: string) => `المبيعات فوق المستهدف بـ ${v} ريال.`, below: (v: string) => `المبيعات تحت المستهدف بـ ${v} ريال.`, steady: "تكلفة المواد ثابتة تقريباً منذ يناير.", more: (v: string) => `تكلفة المواد زادت عن يناير: تدفع ${v} ريال زيادةً في كل 100 ريال مبيعات.`, less: (v: string) => `تكلفة المواد نزلت عن يناير: توفّر ${v} ريال في كل 100 ريال مبيعات.`,
      hidden: "الملقا يبيع أكثر من المستهدف، وربحه يقل في صمت. هذا ما لا يظهر من مجموع المبيعات.", caption: "لوحة حقيقية على بيانات مقهى مختلق، وليست من عمل عميل." },
    en: { view: ["Your file as it is", "The dashboard"], rows: (n: string) => `The first 8 of ${n} rows`, heads: ["Date", "Branch", "Item", "Orders", "Sales", "Material cost"], branches: ["Al Narjis", "Al Malqa", "Al Olaya"], all: "All branches", pick: "Choose a branch, then press any month.", previous: "Previous month", next: "Next month",
      sales: "Sales", ofTarget: "Of target", cost: "Material cost of sales", ticket: "Average order", riyal: "SAR", chart: "Sales each month", target: "Target", costChart: "Material cost in every SAR 100 of sales", branch: "Branch", low: "Below target", high: "High cost", fine: "On track", state: "State",
      above: (v: string) => `Sales are SAR ${v} above target.`, below: (v: string) => `Sales are SAR ${v} below target.`, steady: "Material cost has been about the same since January.", more: (v: string) => `Material cost has grown since January: SAR ${v} more in every SAR 100 of sales.`, less: (v: string) => `Material cost has dropped since January: SAR ${v} less in every SAR 100 of sales.`,
      hidden: "Al Malqa sells above its target while its profit shrinks quietly. The sales total alone does not show this.", caption: "A real dashboard on the data of a made-up café, not a customer's work." },
    ur: { view: ["آپ کی فائل جیسی ہے", "ڈیش بورڈ"], rows: (n: string) => `${n} قطاروں میں سے پہلی 8`, heads: ["تاریخ", "شاخ", "شے", "آرڈر", "فروخت", "مواد کی لاگت"], branches: ["النرجس", "الملقا", "العلیا"], all: "تمام شاخیں", pick: "شاخ چنیں، پھر کوئی مہینہ دبائیں۔", previous: "پچھلا مہینہ", next: "اگلا مہینہ",
      sales: "فروخت", ofTarget: "ہدف کا", cost: "فروخت میں مواد کی لاگت", ticket: "اوسط آرڈر", riyal: "ریال", chart: "ہر مہینے کی فروخت", target: "ہدف", costChart: "ہر 100 ریال فروخت میں مواد کی لاگت", branch: "شاخ", low: "ہدف سے کم", high: "لاگت زیادہ", fine: "ٹھیک", state: "حالت",
      above: (v: string) => `فروخت ہدف سے ${v} ریال زیادہ ہے۔`, below: (v: string) => `فروخت ہدف سے ${v} ریال کم ہے۔`, steady: "مواد کی لاگت جنوری سے تقریباً یکساں ہے۔", more: (v: string) => `مواد کی لاگت جنوری سے بڑھ گئی: ہر 100 ریال فروخت پر ${v} ریال زیادہ۔`, less: (v: string) => `مواد کی لاگت جنوری سے کم ہوئی: ہر 100 ریال فروخت پر ${v} ریال کم۔`,
      hidden: "الملقا ہدف سے زیادہ بیچتی ہے مگر اس کا منافع خاموشی سے گھٹ رہا ہے۔ صرف کل فروخت سے یہ نظر نہیں آتا۔", caption: "ایک فرضی کیفے کے ڈیٹا پر اصل ڈیش بورڈ، کسی گاہک کا کام نہیں۔" },
  });
  const [board, setBoard] = useState(true);
  const [branch, setBranch] = useState<number | null>(1);
  const [month, setMonth] = useState(MONTHS - 1);
  const name = (index: number) => formatMonthShort(new Date(DASHBOARD_SAMPLE.year, index, 1), language);
  const line = Array.from({ length: MONTHS }, (_, index) => monthFigures(index, branch));
  const now = line[month], says = dashboardSays(month, branch);
  const top = Math.max(...line.map(item => Math.max(item.sales, item.target)));
  const costAt = (index: number) => { const value = line[index].cost / line[index].sales; return { x: ((index + 0.5) / MONTHS) * 660, y: 120 - ((value - COST.from) / (COST.to - COST.from)) * 120, value }; };
  const tiles = [{ label: `${t.sales} (${branch === null ? t.all : t.branches[branch]})`, value: riyals(now.sales), unit: t.riyal }, { label: t.ofTarget, value: share(now.sales / now.target), bad: now.sales / now.target < DASHBOARD_LIMITS.target }, { label: t.cost, value: share(now.cost / now.sales, 1), bad: now.cost / now.sales > DASHBOARD_LIMITS.cost }, { label: t.ticket, value: formatNumber(now.sales / now.orders / 100, 2), unit: t.riyal }];
  return (
    <figure className="sv-sample dx db" data-sample="dashboard">
      <div className="dx-tabs">{t.view.map((label, index) => <button key={label} type="button" aria-pressed={board === (index === 1)} onClick={() => setBoard(index === 1)}>{label}</button>)}</div>
      {!board ? (
        <div className="db-page db-raw" data-view="rows">
          <p>{t.rows(formatNumber(DASHBOARD_SAMPLE.rows))}</p>
          <div className="db-scroll"><table>
            <thead><tr>{t.heads.map(head => <th key={head}>{head}</th>)}</tr></thead>
            <tbody>{FIRST_ROWS.map((row, index) => <tr key={index}><td>{formatDate(row[0], language)}</td><td><bdi lang="ar">{row[1]}</bdi></td><td><bdi lang="ar">{row[2]}</bdi></td><td>{formatNumber(row[3])}</td><td>{formatNumber(row[4] / 100, 2)}</td><td>{formatNumber(row[5] / 100, 2)}</td></tr>)}</tbody>
          </table></div>
        </div>
      ) : (
        <div className="db-page" data-view="board">
          <p className="db-pick">{t.pick}</p>
          <div className="db-choose">
            <div className="db-branches">{[null, 0, 1, 2].map(index => <button key={String(index)} type="button" aria-pressed={branch === index} onClick={() => setBranch(index)}>{index === null ? t.all : t.branches[index]}</button>)}</div>
            <div className="db-month"><button type="button" aria-label={t.previous} disabled={month === 0} onClick={() => setMonth(month - 1)}><i data-back="" /></button><b aria-live="polite">{name(month)}</b><button type="button" aria-label={t.next} disabled={month === MONTHS - 1} onClick={() => setMonth(month + 1)}><i /></button></div>
          </div>
          <dl className="db-tiles">{tiles.map(tile => <div key={tile.label} data-bad={tile.bad ? "" : undefined}><dt>{tile.label}</dt><dd><span dir="ltr">{tile.value}</span>{tile.unit ? <small> {tile.unit}</small> : null}</dd></div>)}</dl>
          <div className="db-says" aria-live="polite"><p>{says.gap >= 0 ? t.above(riyals(says.gap)) : t.below(riyals(-says.gap))}</p><p>{says.cost === 0 ? t.steady : says.cost > 0 ? t.more(formatNumber(says.cost, 1)) : t.less(formatNumber(-says.cost, 1))}</p></div>
          <div className="db-charts">
            <div className="db-chart">
              <div className="db-hd"><b>{t.chart}</b><span><i />{t.target}</span></div>
              <div className="db-bars">{line.map((item, index) => (
                <button key={index} type="button" aria-pressed={index === month} aria-label={`${name(index)}: ${riyals(item.sales)} ${t.riyal}. ${t.target}: ${riyals(item.target)}`} title={`${name(index)}: ${riyals(item.sales)} / ${riyals(item.target)}`} onClick={() => setMonth(index)}>
                  <span><i style={{ height: `${(item.sales / top) * 100}%` }} /><em style={{ bottom: `${(item.target / top) * 100}%` }} /></span>
                </button>
              ))}</div>
              <div className="db-axis" aria-hidden="true">{line.map((_, index) => <span key={index} data-on={index === month ? "" : undefined} data-end={index === 0 || index === MONTHS - 1 ? "" : undefined}>{name(index)}</span>)}</div>
            </div>
            <div className="db-chart">
              <div className="db-hd"><b>{t.costChart}</b></div>
              <div className="db-line"><svg viewBox="0 0 660 120" preserveAspectRatio="none" data-flip={language === "en" ? undefined : ""} role="img" aria-label={`${t.costChart}: ${line.map((item, index) => `${name(index)} ${formatNumber((item.cost / item.sales) * 100, 1)}`).join(language === "en" ? ", " : "، ")}`}>
                <path className="db-grid" d="M0 0H660M0 40H660M0 80H660M0 120H660" /><polyline points={line.map((_, index) => `${costAt(index).x},${costAt(index).y}`).join(" ")} />
              </svg>
                {[0, month].filter((value, index, list) => list.indexOf(value) === index).map(index => <span key={index} className="db-dot" style={{ insetInlineStart: `${(costAt(index).x / 660) * 100}%`, top: `${(costAt(index).y / 120) * 100}%` }}><b dir="ltr">{share(costAt(index).value, 1)}</b></span>)}
              </div>
            </div>
          </div>
          <table className="db-table">
            <thead><tr><th>{t.branch}</th><th>{t.sales}</th><th>{t.ofTarget}</th><th>{t.state}</th></tr></thead>
            <tbody>{t.branches.map((label, index) => {
              const item = monthFigures(month, index), low = item.sales / item.target < DASHBOARD_LIMITS.target, high = item.cost / item.sales > DASHBOARD_LIMITS.cost;
              return <tr key={label} data-bad={low || high ? "" : undefined}><td>{label}</td><td>{riyals(item.sales)}</td><td><span dir="ltr">{share(item.sales / item.target)}</span></td><td>{low ? t.low : high ? t.high : t.fine}</td></tr>;
            })}</tbody>
          </table>
          {month >= 7 && branch === 1 ? <p className="db-hidden">{t.hidden}</p> : null}
        </div>
      )}
      <figcaption>{t.caption}</figcaption>
    </figure>
  );
}
