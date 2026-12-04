// Q-63 (2): the progress board's S-curve — the programme's months, planned (the imported baseline) against actual, cumulative — and this month's works,
// one row per item the plan puts in this month or the site moved this month. Every figure comes from pmc.progressBoard; an unknown is «—», never 0.
import React from "react";
import { CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { formatNumber, formatPercent } from "@/components/ds/format";
import { TableScroll } from "@/components/ds";

export type CurvePoint = { month: string; planned: number | null; actual: number | null };
export type MonthWork = { id: string; code: string; name: string; model: string; villas: number; actual: number; planned: number | null; plannedInMonth: number | null; completedThisMonth: number; behind: boolean };

const text = {
  ar: { curve: "منحنى S: المخطط مقابل الفعلي", planned: "المخطط", actual: "الفعلي", noCurve: "يظهر المنحنى بعد استيراد البرنامج الزمني المخطط.", works: "أعمال الشهر", item: "البند", villas: "الفلل", actualNow: "الفعلي الآن", plannedEnd: "المخطط نهاية الشهر", plannedInMonth: "المخطط هذا الشهر", completed: "أُنجزت هذا الشهر", behind: "متأخر", onTrack: "على الخطة", noPlan: "بلا خطة", none: "لا أعمال مخططة ولا منجزة هذا الشهر.", model: "النموذج" },
  en: { curve: "S-curve: planned against actual", planned: "Planned", actual: "Actual", noCurve: "The curve appears once the planned programme is imported.", works: "This month's works", item: "Item", villas: "Villas", actualNow: "Actual now", plannedEnd: "Planned by month-end", plannedInMonth: "Planned this month", completed: "Completed this month", behind: "Behind", onTrack: "On plan", noPlan: "No plan", none: "No works planned or completed this month.", model: "Model" },
  ur: { curve: "S-منحنی: منصوبہ بند بمقابلہ اصل", planned: "منصوبہ بند", actual: "اصل", noCurve: "منصوبہ بند پروگرام درآمد ہونے کے بعد منحنی دکھائی دے گی۔", works: "اس مہینے کے کام", item: "آئٹم", villas: "ولاز", actualNow: "اب تک اصل", plannedEnd: "مہینے کے آخر تک منصوبہ بند", plannedInMonth: "اس مہینے منصوبہ بند", completed: "اس مہینے مکمل", behind: "پیچھے", onTrack: "منصوبے پر", noPlan: "کوئی منصوبہ نہیں", none: "اس مہینے کوئی کام منصوبہ بند یا مکمل نہیں۔", model: "ماڈل" },
};
const pct = (value: number | null) => (value === null ? "—" : formatPercent(value, 1));

export function ProgressCurve({ curve, works, hasBaseline }: { curve: CurvePoint[]; works: MonthWork[]; hasBaseline: boolean }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  // the chart's box is measured whenever it appears (review B on #604: a board first read without a programme, then refreshed with one, drew no chart
  // until the page was reopened, because a one-time effect ran while the box did not exist)
  const [width, setWidth] = React.useState(0);
  const observer = React.useRef<ResizeObserver | null>(null);
  const box = React.useCallback((element: HTMLDivElement | null) => {
    observer.current?.disconnect(); observer.current = null;
    if (!element) return;
    const measure = () => setWidth(Math.floor(element.clientWidth));
    measure();
    if (typeof ResizeObserver !== "undefined") { observer.current = new ResizeObserver(measure); observer.current.observe(element); }
  }, []);
  const repeated = new Set(works.map(w => w.code).filter((code, index, all) => all.indexOf(code) !== index));
  const points = curve.map(point => ({ month: point.month.slice(0, 7), planned: point.planned, actual: point.actual }));
  return (
    <section className="flex flex-col gap-4" data-progress-curve="">
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t.curve}</h3>
        {!hasBaseline || !points.length ? <p className="text-sm text-muted-foreground" data-curve-empty="">{t.noCurve}</p> : (
          <div ref={box} className="w-full min-w-0" data-curve-chart="">
            <div style={{ direction: "ltr" }}>
              {width > 0 ? (
                <LineChart width={width} height={240} data={points} margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" interval="preserveStartEnd" />
                  <YAxis domain={[0, 100]} unit="%" width={52} />
                  <Tooltip formatter={value => (typeof value === "number" ? formatPercent(value, 1) : String(value ?? ""))} />
                  <Legend />
                  <Line type="linear" dataKey="planned" name={t.planned} stroke="var(--muted-foreground)" strokeDasharray="5 4" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
                  <Line type="linear" dataKey="actual" name={t.actual} stroke="var(--primary)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
                </LineChart>
              ) : null}
            </div>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t.works}</h3>
        {!works.length ? <p className="text-sm text-muted-foreground" data-works-empty="">{t.none}</p> : (
          <TableScroll label={t.works}>
            <table className="w-full text-sm" data-month-works="">
              <thead className="text-[13px] text-muted-foreground"><tr>{[t.item, t.villas, t.actualNow, t.plannedEnd, t.plannedInMonth, t.completed, ""].map((head, index) => <th key={index} scope="col" className="p-2 text-start font-medium">{head}</th>)}</tr></thead>
              <tbody className="divide-y">{works.map(row => (
                <tr key={row.id} data-work={row.code}>
                  {/* the same code in two models is two items: the model is named where the code repeats */}
                  <th scope="row" className="p-2 text-start font-normal"><bdi>{row.code}</bdi> · {row.name}{repeated.has(row.code) ? <span className="text-muted-foreground" data-work-model=""> · {t.model} <bdi>{row.model}</bdi></span> : null}</th>
                  <td className="p-2 tabular-nums">{formatNumber(row.villas)}</td>
                  <td className="p-2 tabular-nums">{pct(row.actual)}</td>
                  <td className="p-2 tabular-nums">{pct(row.planned)}</td>
                  <td className="p-2 tabular-nums">{pct(row.plannedInMonth)}</td>
                  <td className="p-2 tabular-nums">{formatNumber(row.completedThisMonth)}</td>
                  <td className="p-2">{row.planned === null ? <span className="text-xs text-muted-foreground">{t.noPlan}</span> : row.behind ? <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger-soft-foreground" data-behind="">{t.behind}</span> : <span className="text-xs text-muted-foreground">{t.onTrack}</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </TableScroll>
        )}
      </div>
    </section>
  );
}
