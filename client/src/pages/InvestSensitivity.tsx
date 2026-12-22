import React from "react";
import { Card, CardBody, CardHeader, CardTitle, formatNumber, formatPercent, TableScroll } from "@/components/ds";
import { investAmount } from "./investFormat";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import type { Driver, GridCell, Limits, TornadoRow } from "@shared/investSensitivity";

// DASHIO Invest, step 4 of the feasibility analyst on screen: what moves the return (shared/investSensitivity.ts). The figures come from the server with
// the result, through the same trial; this only draws them: how far each driver can move before the equity NPV is gone, the drivers ordered by how far
// they swing it, and the sale price × construction cost table a credit committee asks for.
export type InvestAnalysis = { tornado: TornadoRow[]; limits: Limits; grid: GridCell[][] };

export function InvestSensitivity({ analysis, baseNpv, requiredReturn }: { analysis: InvestAnalysis; baseNpv: number; requiredReturn: number }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT);
  const max = Math.max(1, ...analysis.tornado.flatMap(r => [Math.abs(r.low.npv - baseNpv), Math.abs(r.high.npv - baseNpv)]));
  const width = (v: number) => `${Math.round(Math.min(100, (Math.abs(v) / max) * 100) * 10) / 10}%`; // a bar width, not a printed figure
  const sar = (v: number) => investAmount(v);
  const limit = (v: number | null, format: (v: number) => string) => (v === null ? t.noLimit : format(v));
  return (
    <Card>
      <CardHeader><CardTitle>{t.title}</CardTitle></CardHeader>
      <CardBody className="flex flex-col gap-5">
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{t.limitsTitle(formatNumber(requiredReturn))}</h3>
          <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {([
              ["price", limit(analysis.limits.priceDropPercent, v => formatPercent(v, 1))],
              ["cost", limit(analysis.limits.costRisePercent, v => formatPercent(v, 1))],
              ["delay", limit(analysis.limits.delayMonths, v => t.months(formatNumber(v)))],
              ["rate", limit(analysis.limits.rateRisePoints, v => t.points(formatNumber(Math.round(v * 10) / 10)))],
            ] as const).map(([key, value]) => (
              <div key={key} className="flex min-w-0 flex-col gap-1 rounded-[var(--radius)] border border-border p-3">
                <dt className="text-xs text-muted-foreground">{t.limits[key]}</dt>
                <dd className="text-lg font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted-foreground">{t.limitsHow}</p>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{t.tornadoTitle}</h3>
          <ul className="flex flex-col gap-3">
            {analysis.tornado.map(row => (
              <li key={row.driver} className="flex flex-col gap-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm"><span>{t.drivers[row.driver](formatNumber(row.step))}</span><span className="text-xs text-muted-foreground tabular-nums">{t.range(sar(row.low.npv), sar(row.high.npv))}</span></div>
                <div className="grid grid-cols-2 gap-px" aria-hidden="true">
                  <div className="flex justify-end rounded-sm bg-muted">{Math.min(row.low.npv, row.high.npv) < baseNpv ? <span className="block h-3 rounded-sm bg-destructive" style={{ width: width(Math.min(row.low.npv, row.high.npv) - baseNpv) }} /> : null}</div>
                  <div className="flex rounded-sm bg-muted">{Math.max(row.low.npv, row.high.npv) > baseNpv ? <span className="block h-3 rounded-sm bg-success" style={{ width: width(Math.max(row.low.npv, row.high.npv) - baseNpv) }} /> : null}</div>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{t.tornadoHow(sar(baseNpv))}</p>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{t.gridTitle}</h3>
          <TableScroll label={t.gridTitle}>
            <table className="w-full min-w-[28rem] text-xs md:text-sm">
              <thead><tr className="text-muted-foreground"><th className="py-2 text-start font-medium">{t.costHead}</th>{analysis.grid[0].map(c => <th key={c.price} className="py-2 ps-3 text-end font-medium" dir="ltr">{c.price > 0 ? `+${c.price}` : c.price}%</th>)}</tr></thead>
              <tbody className="tabular-nums">
                {analysis.grid.map(row => (
                  <tr key={row[0].cost} className="border-t border-border">
                    <th scope="row" className="py-2 text-start font-medium" dir="ltr">{row[0].cost > 0 ? `+${row[0].cost}` : row[0].cost}%</th>
                    {row.map(cell => (
                      <td key={cell.price} className={`whitespace-nowrap py-2 ps-3 text-end ${cell.npv > 0 ? "bg-success-soft text-success-soft-foreground" : "bg-danger-soft text-danger-soft-foreground"} ${cell.price === 0 && cell.cost === 0 ? "font-bold" : ""}`}>{cell.irr === null ? t.none : formatPercent(cell.irr, 0)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
          <p className="text-xs text-muted-foreground">{t.gridHow}</p>
        </section>
      </CardBody>
    </Card>
  );
}

const AR = {
  title: "ما الذي يحرّك العائد", limitsTitle: (r: string) => `حدود الأمان: إلى أين يتحمل المشروع قبل أن يهبط عائد رأس المال عن ${r}%`,
  limits: { price: "انخفاض سعر البيع", cost: "ارتفاع تكلفة البناء", delay: "تأخير المشروع", rate: "ارتفاع معدل التمويل" },
  months: (v: string) => `${v} شهر`, points: (v: string) => `${v} نقطة`, noLimit: "لا يصل للحد", none: "—",
  limitsHow: "كل حد يحرّك عاملاً واحداً حتى يصبح صافي القيمة الحالية لرأس المال صفراً بالعائد المطلوب. «لا يصل للحد» يعني أنه لا يصله ضمن المدى، أو أن المشروع دونه أصلاً.",
  tornadoTitle: "العوامل مرتبة بأثرها على صافي القيمة الحالية",
  drivers: { salePrice: (s: string) => `سعر البيع ±${s}%`, constructionCost: (s: string) => `تكلفة البناء ±${s}%`, landPrice: (s: string) => `ثمن الأرض ±${s}%`, duration: (s: string) => `المدة ±${s} أشهر`, rate: (s: string) => `معدل التمويل ±${s} نقطة`, offPlan: (s: string) => `البيع على الخارطة ±${s} نقطة` } as Record<Driver, (s: string) => string>,
  range: (low: string, high: string) => `${low} ← ${high} ريال`,
  tornadoHow: (base: string) => `الأحمر ما ينقص عن صافي القيمة الحالية الأساسي (${base} ريال) والأخضر ما يزيد. الأعلى أثراً أولاً.`,
  gridTitle: "معدل العائد لرأس المال: سعر البيع × تكلفة البناء", costHead: "التكلفة \\ السعر",
  gridHow: "الأعمدة تغيّر سعر البيع والصفوف تغيّر تكلفة البناء. الأخضر يتجاوز العائد المطلوب والأحمر دونه، والخلية الداكنة مشروعك كما أدخلته.",
};
const EN: typeof AR = {
  title: "What moves the return", limitsTitle: (r: string) => `Safety limits: how far the project can go before the equity return falls below ${r}%`,
  limits: { price: "Sale price fall", cost: "Construction cost rise", delay: "Project delay", rate: "Financing rate rise" },
  months: (v: string) => `${v} months`, points: (v: string) => `${v} points`, noLimit: "Not reached", none: "—",
  limitsHow: "Each limit moves one driver until the equity NPV at the required return is zero. Not reached means it is not reached within the range, or the project is already below it.",
  tornadoTitle: "Drivers ordered by their effect on NPV",
  drivers: { salePrice: (s: string) => `Sale price ±${s}%`, constructionCost: (s: string) => `Construction cost ±${s}%`, landPrice: (s: string) => `Land price ±${s}%`, duration: (s: string) => `Period ±${s} months`, rate: (s: string) => `Financing rate ±${s} points`, offPlan: (s: string) => `Off-plan sales ±${s} points` },
  range: (low: string, high: string) => `${low} → ${high} SAR`,
  tornadoHow: (base: string) => `Red is what falls below the base equity NPV (${base} SAR), green what rises above it. The largest effect comes first.`,
  gridTitle: "Equity IRR: sale price × construction cost", costHead: "Cost \\ price",
  gridHow: "Columns change the sale price, rows the construction cost. Green beats the required return, red falls short, and the bold cell is your project as entered.",
};
const UR: typeof AR = {
  title: "منافع کو کیا حرکت دیتا ہے", limitsTitle: (r: string) => `حفاظتی حدیں: سرمائے کا منافع ${r}% سے نیچے جانے سے پہلے منصوبہ کتنا برداشت کرتا ہے`,
  limits: { price: "فروخت کی قیمت میں کمی", cost: "تعمیر کی لاگت میں اضافہ", delay: "منصوبے میں تاخیر", rate: "فنانسنگ شرح میں اضافہ" },
  months: (v: string) => `${v} مہینے`, points: (v: string) => `${v} پوائنٹ`, noLimit: "حد تک نہیں پہنچتا", none: "—",
  limitsHow: "ہر حد ایک عامل کو اتنا حرکت دیتی ہے کہ مطلوبہ منافع پر سرمائے کی خالص موجودہ قدر صفر ہو جائے۔ «حد تک نہیں پہنچتا» کا مطلب ہے کہ دائرے میں نہیں پہنچتا، یا منصوبہ پہلے ہی اس سے نیچے ہے۔",
  tornadoTitle: "عوامل خالص موجودہ قدر پر اپنے اثر کی ترتیب سے",
  drivers: { salePrice: (s: string) => `فروخت کی قیمت ±${s}%`, constructionCost: (s: string) => `تعمیر کی لاگت ±${s}%`, landPrice: (s: string) => `زمین کی قیمت ±${s}%`, duration: (s: string) => `مدت ±${s} مہینے`, rate: (s: string) => `فنانسنگ شرح ±${s} پوائنٹ`, offPlan: (s: string) => `نقشے پر فروخت ±${s} پوائنٹ` },
  range: (low: string, high: string) => `${low} ← ${high} ریال`,
  tornadoHow: (base: string) => `سرخ وہ ہے جو بنیادی خالص موجودہ قدر (${base} ریال) سے کم ہو اور سبز جو زیادہ ہو۔ سب سے بڑا اثر پہلے۔`,
  gridTitle: "سرمائے کی شرحِ منافع: فروخت کی قیمت × تعمیر کی لاگت", costHead: "لاگت \\ قیمت",
  gridHow: "کالم فروخت کی قیمت بدلتے ہیں اور قطاریں تعمیر کی لاگت۔ سبز مطلوبہ منافع سے آگے ہے اور سرخ پیچھے، اور گہرا خانہ آپ کا منصوبہ جیسا درج کیا۔",
};
const TEXT = { ar: AR, en: EN, ur: UR };
