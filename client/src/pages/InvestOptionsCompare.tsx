import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Field, TextInput, formatNumber, formatPercent, TableScroll } from "@/components/ds";
import { investAmount } from "./investFormat";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { CASHFLOW_ERROR_TEXT, type CashflowOptions } from "@shared/investCashflow";
import { INVEST_ERROR_TEXT, parseTypedNumber, type InvestInput } from "@shared/investFeasibility";
import { MAX_OPTIONS, type InvestOption, type OptionField } from "@shared/investOptions";

// DASHIO Invest, step 3 of the feasibility analyst: up to three options side by side, each the buyer's project with a few figures changed, and the best
// one named with its reason (shared/investOptions.ts). The figures come from the server and go through the same trial as the main result.
const EDITABLE: { field: OptionField; unit: "sar" | "sarm2" | "pct" }[] = [
  { field: "landPrice", unit: "sar" }, { field: "salePricePerM2", unit: "sarm2" }, { field: "constructionCostPerM2", unit: "sarm2" },
  { field: "debtPercent", unit: "pct" }, { field: "annualRatePercent", unit: "pct" }, { field: "offPlanPercent", unit: "pct" },
];

type Draft = { name: string; raw: Partial<Record<OptionField, string>> };
const toOption = (draft: Draft): InvestOption => ({
  name: draft.name.trim() || "—",
  changes: Object.fromEntries(Object.entries(draft.raw).filter(([, text]) => text !== undefined && text.trim() !== "").map(([field, text]) => [field, parseTypedNumber(text as string)])) as InvestOption["changes"],
});

export function InvestOptionsCompare({ input, cash, disabled }: { input: InvestInput; cash: CashflowOptions; disabled: boolean }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT);
  const lang = language === "en" ? "en" : "ar";
  const errText: Record<string, string> = { ...INVEST_ERROR_TEXT[lang], ...CASHFLOW_ERROR_TEXT[lang] };
  const [drafts, setDrafts] = useState<Draft[]>(() => [
    { name: t.defaults[0], raw: {} },
    { name: t.defaults[1], raw: { landPrice: String(Math.round(input.landPrice * 0.85)) } },
    { name: t.defaults[2], raw: { offPlanPercent: "40" } },
  ]);
  const compare = trpc.investSimulator.compare.useMutation();
  const resultRef = useRef<HTMLDivElement>(null);
  const sent = compare.variables;
  const options = drafts.map(toOption);
  const stale = Boolean(compare.data && sent && JSON.stringify({ d: sent.data, c: sent.cashflow, o: sent.options }) !== JSON.stringify({ d: input, c: cash, o: options }));
  useEffect(() => { if (compare.isSuccess) resultRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }); }, [compare.isSuccess, compare.data]);
  const answer = compare.data;
  const comparison = answer && answer.kind !== "locked" ? answer.comparison : null;
  const sar = (v: number | null) => (v === null ? t.none : investAmount(v));
  const pct = (v: number | null) => (v === null ? t.none : formatPercent(v, 1));
  const valueOf = (field: OptionField) => (field === "offPlanPercent" ? cash.offPlanPercent : input[field]);

  return (
    <Card>
      <CardHeader><CardTitle>{t.title}</CardTitle></CardHeader>
      <CardBody className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{t.intro}</p>
        <div className="grid gap-4 md:grid-cols-3">
          {drafts.map((draft, index) => (
            <fieldset key={index} className="flex min-w-0 flex-col gap-3 rounded-[var(--radius)] border border-border p-3">
              <legend className="px-1 text-sm font-semibold">{t.option(index + 1)}</legend>
              <Field label={t.name}>{props => <TextInput {...props} value={draft.name} maxLength={40} onChange={event => { const name = event.target.value; setDrafts(list => list.map((d, i) => (i === index ? { ...d, name } : d))); }} />}</Field>
              {EDITABLE.map(({ field, unit }) => (
                <Field key={field} label={`${t.fields[field]} (${t.units[unit]})`} hint={draft.raw[field]?.trim() ? undefined : t.asEntered(formatNumber(valueOf(field)))}>
                  {props => <TextInput {...props} inputMode="decimal" dir="ltr" placeholder={String(valueOf(field))} value={draft.raw[field] ?? ""}
                    onChange={event => { const text = event.target.value; setDrafts(list => list.map((d, i) => (i === index ? { ...d, raw: { ...d.raw, [field]: text } } : d))); }} />}
                </Field>
              ))}
            </fieldset>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button loading={compare.isPending} disabled={disabled} onClick={() => compare.mutate({ data: input, cashflow: cash, options: options.slice(0, MAX_OPTIONS) })}>{compare.isPending ? t.comparing : stale ? t.update : t.run}</Button>
          {disabled ? <p className="text-sm text-destructive">{t.fixFirst}</p> : null}
        </div>
        {compare.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(compare.error, language) || t.failed}</p> : null}
        {answer?.kind === "locked" ? <p className="text-sm">{answer.access.state === "ended" ? t.ended : t.notConnected}</p> : null}
        {comparison ? (
          <div ref={resultRef} className="flex scroll-mt-4 flex-col gap-3">
            {stale ? <p role="status" className="rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.stale}</p>
              : <p role="status" className="flex items-center gap-2 rounded-lg bg-success-soft p-3 text-sm font-medium text-success-soft-foreground"><CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />{t.done}</p>}
            {comparison.best !== null && comparison.options[comparison.best]?.ok ? (
              <p className="text-sm font-medium">{t.bestIs(comparison.options[comparison.best].name)}{comparison.irrDisagrees && comparison.bestByIrr !== null ? ` ${t.irrElsewhere(comparison.options[comparison.bestByIrr].name)}` : ""}</p>
            ) : <p className="text-sm font-medium">{t.noBest}</p>}
            <TableScroll label={t.title}>
              <table className="w-full min-w-[28rem] text-xs md:text-sm">
                <thead><tr className="text-muted-foreground"><th className="py-2 text-start font-medium">{t.figure}</th>{comparison.options.map((o, i) => <th key={i} className="py-2 ps-3 text-end font-medium">{o.name}{comparison.best === i ? <> <Badge tone="success">{t.best}</Badge></> : null}</th>)}</tr></thead>
                <tbody className="tabular-nums">
                  {ROWS.map(row => (
                    <tr key={row} className="border-t border-border">
                      <td className="py-2">{t.rows[row]}</td>
                      {comparison.options.map((o, i) => {
                        if (!o.ok) return <td key={i} className="py-2 ps-3 text-end text-destructive">{row === "netProfit" ? o.errors.map(e => `${t.fields[e.field as OptionField] ?? ""} ${errText[e.code] ?? t.invalid}`.trim()).join(" ") : ""}</td>;
                        const v = row === "equityIrrPercent" ? pct(o.equityIrrPercent) : row === "netMargin" ? pct(o.netMargin * 100) : row === "paybackMonth" ? (o.paybackMonth === null ? t.never : formatNumber(o.paybackMonth)) : row === "verdict" ? t.verdict[o.verdict] : sar(o[row] as number);
                        return <td key={i} className={`whitespace-nowrap py-2 ps-3 text-end ${row === "netProfit" && o.netProfit < 0 ? "text-destructive" : ""}`}>{v}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            <p className="text-xs text-muted-foreground">{t.how}</p>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}

const ROWS = ["netProfit", "netMargin", "financingCost", "breakEvenPrice", "equityIrrPercent", "equityNpv", "paybackMonth", "peakEquity", "peakDebt", "stressNetProfit", "verdict"] as const;

const AR = {
  title: "مقارنة الخيارات", intro: "قارن حتى 3 خيارات حول مشروعك: أرض أخرى، أو تمويل آخر، أو بيع على الخارطة، أو سعر آخر. الحقل الفارغ يأخذ رقمك كما أدخلته.",
  defaults: ["كما أدخلته", "أرض أرخص 15%", "بيع 40% على الخارطة"], option: (n: number) => `الخيار ${formatNumber(n)}`, name: "اسم الخيار",
  fields: { landPrice: "ثمن الأرض", salePricePerM2: "سعر البيع", constructionCostPerM2: "تكلفة البناء", debtPercent: "نسبة التمويل البنكي", annualRatePercent: "معدل التمويل السنوي", offPlanPercent: "المبيعات على الخارطة", landArea: "مساحة الأرض", durationMonths: "مدة التطوير" } as Record<OptionField, string>,
  units: { sar: "ريال", sarm2: "ريال/م²", pct: "%" }, asEntered: (v: string) => `فارغ = ${v}`,
  run: "قارن الخيارات", update: "حدّث المقارنة", comparing: "جارٍ المقارنة…", fixFirst: "صحّح أرقام المشروع أعلاه أولاً.", failed: "تعذرت المقارنة. راجع القيم وحاول مرة أخرى.",
  ended: "انتهت مدة التجربة. المقارنة مقفلة حتى يتأكد الدفع، ولا يُخصم أي مبلغ تلقائياً.", notConnected: "المقارنة على أرقامك غير متاحة في هذه النسخة بعد.",
  stale: "غيّرت أرقاماً بعد المقارنة. اضغط «حدّث المقارنة» لترى الأرقام الجديدة.", done: "تمت المقارنة. النتائج أدناه.",
  bestIs: (name: string) => `الأفضل: «${name}»، لأنه يعطي أعلى صافي قيمة حالية لرأس المال بالعائد المطلوب.`, irrElsewhere: (name: string) => `أعلى معدل عائد عند «${name}»، لكن ربحه بقيمة اليوم أصغر.`, noBest: "لا خيار رابح بهذه الأرقام.",
  figure: "البند (ريال)", best: "الأفضل", none: "—", never: "لا يُسترد", invalid: "قيمة غير ممكنة.",
  rows: { netProfit: "الربح الصافي", netMargin: "الهامش من الإيراد", financingCost: "تكلفة التمويل", breakEvenPrice: "سعر التعادل (ريال/م²)", equityIrrPercent: "معدل العائد لرأس المال", equityNpv: "صافي القيمة الحالية لرأس المال", paybackMonth: "شهر الاسترداد", peakEquity: "أعلى رأس مال مطلوب", peakDebt: "أعلى دين", stressNetProfit: "الصافي تحت الضغط", verdict: "القراءة المبدئية" },
  verdict: { go: "قابل للعرض", review: "يحتاج مراجعة", no: "لا يحقق المطلوب" },
  how: "كل خيار يُحسب بالنموذج نفسه والتدفق الشهري نفسه. الأفضل بصافي القيمة الحالية لأنه يجمع حجم الربح وتوقيته؛ ولا يُسمّى خيار خاسر أو غير ممكن أفضل.",
};
const EN: typeof AR = {
  title: "Compare options", intro: "Compare up to 3 options around your project: other land, other financing, off-plan sales or another price. An empty field takes your figure as entered.",
  defaults: ["As entered", "Land 15% cheaper", "Sell 40% off-plan"], option: (n: number) => `Option ${formatNumber(n)}`, name: "Option name",
  fields: { landPrice: "Land price", salePricePerM2: "Sale price", constructionCostPerM2: "Construction cost", debtPercent: "Bank debt share", annualRatePercent: "Annual financing rate", offPlanPercent: "Off-plan sales", landArea: "Land area", durationMonths: "Development period" },
  units: { sar: "SAR", sarm2: "SAR/m²", pct: "%" }, asEntered: (v: string) => `Empty = ${v}`,
  run: "Compare options", update: "Update the comparison", comparing: "Comparing…", fixFirst: "Fix the project's figures above first.", failed: "Could not compare. Check the values and try again.",
  ended: "The trial has ended. The comparison stays locked until payment is confirmed; nothing is charged automatically.", notConnected: "Comparing on your own figures is not switched on in this version yet.",
  stale: "You changed figures after comparing. Press Update the comparison to see the new figures.", done: "Compared. Results below.",
  bestIs: (name: string) => `Best: "${name}", because it gives the highest equity NPV at the required return.`, irrElsewhere: (name: string) => `The highest rate of return is "${name}", but its gain in today's money is smaller.`, noBest: "No option makes a profit with these figures.",
  figure: "Figure (SAR)", best: "Best", none: "—", never: "Never", invalid: "Impossible value.",
  rows: { netProfit: "Net profit", netMargin: "Margin on revenue", financingCost: "Financing cost", breakEvenPrice: "Break-even price (SAR/m²)", equityIrrPercent: "Equity IRR", equityNpv: "Equity NPV", paybackMonth: "Payback month", peakEquity: "Most equity needed", peakDebt: "Peak debt", stressNetProfit: "Net under stress", verdict: "First reading" },
  verdict: { go: "Ready to show", review: "Needs a review", no: "Does not meet it" },
  how: "Every option runs through the same model and the same monthly cash flow. Best is by NPV because it counts the size of the gain and its timing; a losing or impossible option is never named best.",
};
const UR: typeof AR = {
  title: "اختیارات کا موازنہ", intro: "اپنے منصوبے کے گرد زیادہ سے زیادہ 3 اختیارات کا موازنہ کریں: دوسری زمین، دوسری فنانسنگ، نقشے پر فروخت یا دوسری قیمت۔ خالی خانہ آپ کا درج کردہ عدد لیتا ہے۔",
  defaults: ["جیسا درج کیا", "زمین 15% سستی", "40% نقشے پر فروخت"], option: (n: number) => `اختیار ${formatNumber(n)}`, name: "اختیار کا نام",
  fields: { landPrice: "زمین کی قیمت", salePricePerM2: "فروخت کی قیمت", constructionCostPerM2: "تعمیر کی لاگت", debtPercent: "بینک قرض کا حصہ", annualRatePercent: "سالانہ فنانسنگ شرح", offPlanPercent: "نقشے پر فروخت", landArea: "زمین کا رقبہ", durationMonths: "ترقیاتی مدت" },
  units: { sar: "ریال", sarm2: "ریال/م²", pct: "%" }, asEntered: (v: string) => `خالی = ${v}`,
  run: "اختیارات کا موازنہ کریں", update: "موازنہ تازہ کریں", comparing: "موازنہ ہو رہا ہے…", fixFirst: "پہلے اوپر منصوبے کے اعداد درست کریں۔", failed: "موازنہ نہیں ہو سکا۔ اعداد دیکھ کر دوبارہ کوشش کریں۔",
  ended: "ٹرائل ختم ہو گیا۔ ادائیگی کی تصدیق تک موازنہ بند ہے، اور خودکار طور پر کوئی رقم نہیں کٹتی۔", notConnected: "آپ کے اعداد پر موازنہ اس ورژن میں ابھی دستیاب نہیں۔",
  stale: "موازنے کے بعد آپ نے اعداد بدلے۔ نئے اعداد کے لیے «موازنہ تازہ کریں» دبائیں۔", done: "موازنہ ہو گیا۔ نتائج نیچے ہیں۔",
  bestIs: (name: string) => `بہترین: «${name}»، کیونکہ مطلوبہ منافع پر اس کی سرمائے کی خالص موجودہ قدر سب سے زیادہ ہے۔`, irrElsewhere: (name: string) => `سب سے زیادہ شرحِ منافع «${name}» میں ہے، مگر آج کی قدر میں اس کا فائدہ کم ہے۔`, noBest: "ان اعداد کے ساتھ کوئی اختیار منافع نہیں دیتا۔",
  figure: "مد (ریال)", best: "بہترین", none: "—", never: "واپس نہیں آتا", invalid: "ناممکن قدر۔",
  rows: { netProfit: "خالص منافع", netMargin: "آمدن پر مارجن", financingCost: "فنانسنگ لاگت", breakEvenPrice: "بریک ایون قیمت (ریال/م²)", equityIrrPercent: "سرمائے کی اندرونی شرحِ منافع", equityNpv: "سرمائے کی خالص موجودہ قدر", paybackMonth: "واپسی کا مہینہ", peakEquity: "سب سے زیادہ درکار سرمایہ", peakDebt: "سب سے زیادہ قرض", stressNetProfit: "دباؤ میں خالص", verdict: "ابتدائی جائزہ" },
  verdict: { go: "پیش کرنے کے قابل", review: "جائزہ درکار", no: "مطلوب پورا نہیں" },
  how: "ہر اختیار اسی ماڈل اور اسی ماہانہ کیش فلو سے گزرتا ہے۔ بہترین کا انتخاب خالص موجودہ قدر سے ہوتا ہے کیونکہ یہ فائدے کی مقدار اور وقت دونوں گنتی ہے؛ خسارے والا یا ناممکن اختیار کبھی بہترین نہیں کہلاتا۔",
};
const TEXT = { ar: AR, en: EN, ur: UR };
