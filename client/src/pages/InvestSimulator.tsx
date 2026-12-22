import React, { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Link } from "wouter";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, DirectionProvider, Field, Logo, MetricCard, PageIntro, TextInput, formatAmount, formatDateTime, formatNumber, formatPercent } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { saveBase64File } from "./ProjectBaselineCashFlow";
import { INVEST_ERROR_TEXT, isSampleInvestInput, parseTypedNumber, sampleInvestInput, validateInvestInput, type InvestField, type InvestInput } from "@shared/investFeasibility";

// D126-INVEST: DASHIO Invest — the buyer's feasibility study as results they can move. The inputs are typed here; the figures come from the server
// (server/investSimulatorService.ts → shared/investFeasibility.ts), which also decides the trial and the payment (shared store layer, D126-STORE).
// The page opens on an ILLUSTRATIVE sample, labelled so; it never starts a trial. Export is a server decision: the button asks, the server refuses
// until a verified payment. No probability is shown: the stress scenario is the buyer's own shocks, not a forecast.

type FieldDef = { field: InvestField; unit: "m2" | "sar" | "sarm2" | "pct" | "months" };
const GROUPS: { key: "areas" | "money" | "time" | "finance" | "target"; fields: FieldDef[] }[] = [
  { key: "areas", fields: [{ field: "landArea", unit: "m2" }, { field: "builtArea", unit: "m2" }, { field: "sellableArea", unit: "m2" }] },
  { key: "money", fields: [{ field: "salePricePerM2", unit: "sarm2" }, { field: "constructionCostPerM2", unit: "sarm2" }, { field: "softCostPercent", unit: "pct" }, { field: "landPrice", unit: "sar" }] },
  { key: "time", fields: [{ field: "durationMonths", unit: "months" }] },
  { key: "finance", fields: [{ field: "debtPercent", unit: "pct" }, { field: "annualRatePercent", unit: "pct" }, { field: "financingFeePercent", unit: "pct" }] },
  { key: "target", fields: [{ field: "targetMarginPercent", unit: "pct" }, { field: "stress.priceDropPercent", unit: "pct" }, { field: "stress.costRisePercent", unit: "pct" }, { field: "stress.delayMonths", unit: "months" }] },
];

const read = (input: InvestInput, field: InvestField) => (field.startsWith("stress.") ? input.stress[field.slice(7) as keyof InvestInput["stress"]] : (input[field as Exclude<InvestField, `stress.${string}`>] as number));
const write = (input: InvestInput, field: InvestField, value: number): InvestInput => (field.startsWith("stress.") ? { ...input, stress: { ...input.stress, [field.slice(7)]: value } } : { ...input, [field]: value });

export default function InvestSimulator() {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT);
  const errText = INVEST_ERROR_TEXT[language === "en" ? "en" : "ar"];
  const [input, setInput] = useState<InvestInput>(sampleInvestInput);
  const [raw, setRaw] = useState<Partial<Record<InvestField, string>>>({});
  const errors = useMemo(() => validateInvestInput(input), [input]);
  const errorOf = (field: InvestField) => { const e = errors.find(error => error.field === field); return e ? errText[e.code] : undefined; };
  const simulate = trpc.investSimulator.simulate.useMutation();
  const exporter = trpc.investSimulator.export.useMutation({ onSuccess: saveBase64File });
  const answer = simulate.data;
  const computedFor = simulate.variables?.data;
  const stale = Boolean(answer && computedFor && JSON.stringify(computedFor) !== JSON.stringify(input));
  const showingSample = isSampleInvestInput(input);
  const preview = answer && answer.kind !== "locked" ? answer.preview : null;
  const sar = (v: number | null) => (v === null ? t.none : `${formatAmount(Math.round(v), 0)} ${t.sar}`);
  const amount = (v: number | null) => (v === null ? t.none : formatAmount(Math.round(v), 0));
  const pct = (v: number | null) => (v === null ? t.none : formatPercent(v * 100, 1));
  const resultsRef = useRef<HTMLElement>(null);
  // Owner's bar (D126): after pressing calculate the person must see that it worked, so the results come into view with a done line.
  useEffect(() => { if (simulate.isSuccess && preview) resultsRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }); }, [simulate.isSuccess, simulate.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const readBack = (field: InvestField) => { const text = raw[field]; if (text === undefined) return undefined; const value = read(input, field); return Number.isFinite(value) && text.trim() !== String(value) ? t.readAs(formatNumber(value)) : undefined; };

  return (
    <DirectionProvider direction="a">
      <main className="min-h-screen bg-background text-foreground">
        <header className="border-b border-border bg-card"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-8"><Link href="/" aria-label={t.home}><Logo size={28} /></Link><LanguageToggle /></div></header>
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
          <PageIntro title={t.title} summary={t.summary} details={<p className="max-w-2xl text-sm text-muted-foreground">{t.noProbability}</p>} />
          <form noValidate className="grid gap-4 lg:grid-cols-2" onSubmit={event => { event.preventDefault(); if (!errors.length) simulate.mutate({ data: input }); }}>
            {GROUPS.map(group => (
              <Card key={group.key}>
                <CardHeader><CardTitle>{t.groups[group.key]}</CardTitle></CardHeader>
                <CardBody className="grid gap-4 sm:grid-cols-2">
                  {group.fields.map(({ field, unit }) => (
                    <Field key={field} label={`${t.fields[field]} (${t.units[unit]})`} hint={errorOf(field) ? undefined : readBack(field)} error={errorOf(field)}>
                      {props => <TextInput {...props} inputMode="decimal" dir="ltr" value={raw[field] ?? String(read(input, field))} invalid={Boolean(errorOf(field))}
                        onChange={event => { const text = event.target.value; setRaw(r => ({ ...r, [field]: text })); setInput(i => write(i, field, parseTypedNumber(text))); }} />}
                    </Field>
                  ))}
                </CardBody>
              </Card>
            ))}
            <div data-invest-actions className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-border bg-background px-4 py-3 md:-mx-8 md:px-8 lg:col-span-2 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:py-0">
              <Button type="submit" loading={simulate.isPending} disabled={errors.length > 0}>{simulate.isPending ? t.calculating : stale ? t.update : t.run}</Button>
              <Button variant="secondary" onClick={() => { setInput(sampleInvestInput()); setRaw({}); }}>{t.resetSample}</Button>
              <Button variant="secondary" loading={exporter.isPending} disabled={!preview || answer?.kind === "sample" || stale} onClick={() => exporter.mutate({ data: input })}>{t.export}</Button>
              {errors.length ? <p role="status" className="text-sm text-destructive">{t.fixFirst(errors.length)}</p> : null}
              {exporter.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(exporter.error, language) || t.exportLocked}</p> : null}
            </div>
          </form>

          {simulate.error ? (
            <Card><CardBody className="flex flex-col gap-3">
              <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(simulate.error, language) || t.failed}</p>
              {/IDENTITY|ALREADY_USED/.test(simulate.error.message) ? <Link href="/try/invest" className="inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground">{t.trialPage}</Link> : null}
            </CardBody></Card>
          ) : null}
          {answer?.kind === "locked" ? <Card><CardBody><p className="text-sm">{answer.access.state === "ended" ? t.trialEnded : t.trialNotConnected}</p></CardBody></Card> : null}
          {showingSample ? <Badge tone="info">{t.sampleBadge}</Badge> : null}
          {stale ? <p role="status" className="rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.stale}</p> : null}
          {answer?.kind === "result" && answer.access.endsAt ? <Badge tone="warning">{t.trialEnds(formatDateTime(answer.access.endsAt, language))}</Badge> : null}

          {preview ? (
            <section ref={resultsRef} className="flex scroll-mt-4 flex-col gap-4" aria-label={t.results}>
              {!stale ? <p role="status" className="flex items-center gap-2 rounded-lg bg-success-soft p-3 text-sm font-medium text-success-soft-foreground"><CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />{answer?.kind === "sample" ? t.doneSample : t.doneOwn}</p> : null}
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard label={t.netProfit} value={sar(preview.base.netProfit)} status={preview.base.netProfit < 0 ? { tone: "danger", label: t.loss } : { tone: "success", label: t.profit }} detail={`${t.margin}: ${pct(preview.base.netMarginOnRevenue)}`} how={t.howNet} />
                <MetricCard label={t.breakEvenPrice} value={`${formatAmount(Math.round(preview.base.breakEvenSalePricePerM2), 0)} ${t.units.sarm2}`} detail={`${t.yourPrice}: ${formatAmount(preview.base.salePricePerM2, 0)}`} how={t.howBreakEven} />
                <MetricCard label={t.maxLand(input.targetMarginPercent)} value={sar(preview.base.maxLandPriceForTarget)} detail={preview.base.maxLandPricePerM2ForTarget === null ? t.targetUnreachable : `${formatAmount(Math.round(preview.base.maxLandPricePerM2ForTarget), 0)} ${t.units.sarm2}`} how={t.howMaxLand} />
                <MetricCard label={t.stressNet} value={sar(preview.stress.netProfit)} status={preview.stressMakesLoss ? { tone: "danger", label: t.loss } : { tone: "success", label: t.profit }} detail={`${t.change}: ${sar(preview.change.netProfit)}`} how={t.howStress} />
              </div>
              <Card>
                <CardHeader><CardTitle>{t.compare}</CardTitle></CardHeader>
                <CardBody className="overflow-x-auto">
                  <table className="w-full min-w-[20rem] table-fixed text-xs sm:text-sm">
                    <thead><tr className="text-muted-foreground"><th className="w-[38%] py-2 text-start font-medium">{t.figure}</th><th className="py-2 text-end font-medium">{t.base} <span className="font-normal">({t.sar})</span></th><th className="py-2 text-end font-medium">{t.stress} <span className="font-normal">({t.sar})</span></th></tr></thead>
                    <tbody className="tabular-nums">
                      {([["revenue", "revenue"], ["developmentCost", "developmentCost"], ["operatingProfit", "operatingProfit"], ["financingCost", "financingCost"], ["netProfit", "netProfit"]] as const).map(([key, label]) => (
                        <tr key={key} className="border-t border-border"><td className="py-2">{t.rows[label]}</td><td className="whitespace-nowrap py-2 ps-2 text-end">{amount(preview.base[key])}</td><td className="whitespace-nowrap py-2 ps-2 text-end">{amount(preview.stress[key])}</td></tr>
                      ))}
                      <tr className="border-t border-border"><td className="py-2">{t.margin}</td><td className="whitespace-nowrap py-2 ps-2 text-end">{pct(preview.base.netMarginOnRevenue)}</td><td className="whitespace-nowrap py-2 ps-2 text-end">{pct(preview.stress.netMarginOnRevenue)}</td></tr>
                      <tr className="border-t border-border"><td className="py-2">{t.roe}</td><td className="whitespace-nowrap py-2 ps-2 text-end">{pct(preview.base.returnOnEquity)}</td><td className="whitespace-nowrap py-2 ps-2 text-end">{pct(preview.stress.returnOnEquity)}</td></tr>
                      <tr className="border-t border-border"><td className="py-2">{t.breakEvenCost}</td><td className="whitespace-nowrap py-2 ps-2 text-end">{preview.base.breakEvenConstructionCostPerM2 === null ? t.none : formatAmount(Math.round(preview.base.breakEvenConstructionCostPerM2), 0)}</td><td className="whitespace-nowrap py-2 ps-2 text-end">{preview.stress.breakEvenConstructionCostPerM2 === null ? t.none : formatAmount(Math.round(preview.stress.breakEvenConstructionCostPerM2), 0)}</td></tr>
                    </tbody>
                  </table>
                </CardBody>
              </Card>
              <Card>
                <CardHeader><CardTitle>{t.sensitivity}</CardTitle></CardHeader>
                <CardBody><ul className="grid gap-2 text-sm sm:grid-cols-2">{preview.sensitivity.map(row => <li key={row.driver} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border py-1"><span className="min-w-0">{t.drivers[row.driver]} <span dir="ltr">{row.change}{row.driver === "duration" ? ` ${t.units.months}` : ""}</span></span><span className="whitespace-nowrap tabular-nums">{sar(row.delta)}</span></li>)}</ul></CardBody>
              </Card>
              <p className="text-xs text-muted-foreground">{t.previewOnly} {t.beforeTax} {formatNumber(preview.base.durationMonths)} {t.units.months}.</p>
            </section>
          ) : null}
        </div>
      </main>
    </DirectionProvider>
  );
}

const AR = {
  title: "Dashio Invest — محاكي دراسة الجدوى", summary: "أدخل أرقام مشروعك فترى الربح التشغيلي والتمويل والصافي، وسعر التعادل، وأقصى ثمن للأرض، وأثر سيناريو الضغط.",
  noProbability: "السيناريوهات افتراضات تدخلها أنت وليست توقعاً، ولا تُعرض احتمالات لأنها غير معايَرة.",
  groups: { areas: "المساحات", money: "الأسعار والتكاليف", time: "المدة", finance: "التمويل", target: "الهدف والضغط" },
  fields: { landArea: "مساحة الأرض", builtArea: "مسطح البناء", sellableArea: "المساحة القابلة للبيع", salePricePerM2: "سعر البيع", constructionCostPerM2: "تكلفة البناء", softCostPercent: "التكاليف غير المباشرة", landPrice: "ثمن الأرض", durationMonths: "مدة التطوير", debtPercent: "نسبة التمويل البنكي", annualRatePercent: "معدل التمويل السنوي", financingFeePercent: "رسوم التمويل", targetMarginPercent: "الهامش الصافي المستهدف", "stress.priceDropPercent": "انخفاض السعر في الضغط", "stress.costRisePercent": "ارتفاع التكلفة في الضغط", "stress.delayMonths": "التأخير في الضغط" } as Record<InvestField, string>,
  units: { m2: "م²", sar: "ريال", sarm2: "ريال/م²", pct: "%", months: "شهر" },
  run: "احسب النتائج", update: "حدّث النتائج", calculating: "جارٍ الحساب…", doneOwn: "تم الحساب على أرقامك. النتائج أدناه.", doneSample: "تم الحساب على المثال. النتائج أدناه.", readAs: (v: string) => `سيُحسب: ${v}`, fixFirst: (n: number) => (n === 1 ? "صحّح الحقل المعلَّم بالأحمر قبل الحساب." : `صحّح ${formatNumber(n)} حقول معلَّمة بالأحمر قبل الحساب.`), resetSample: "العودة إلى المثال", export: "تصدير النتائج", exportLocked: "التصدير يُفتح بعد تأكيد الدفع من الخادم.", failed: "تعذر الحساب. راجع القيم وحاول مرة أخرى.",
  trialEnded: "انتهت مدة التجربة. النتائج مقفلة حتى يتأكد الدفع، ولا يُخصم أي مبلغ تلقائياً.", trialNotConnected: "التجربة على أرقامك غير متاحة في هذه النسخة. المثال التوضيحي يعمل.",
  sampleBadge: "مثال توضيحي بأرقام مختلقة، لا يبدأ التجربة.", trialEnds: (when: string) => `تنتهي التجربة ${when} بحسب ساعة الخادم`, stale: "غيّرت أرقاماً بعد الحساب. اضغط «حدّث النتائج» لترى الأرقام الجديدة.", home: "الصفحة الرئيسية", trialPage: "صفحة التجربة: رقم الجوال وحالة التجربة",
  results: "النتائج", netProfit: "الربح الصافي (الأساسي)", loss: "خسارة", profit: "ربح", margin: "الهامش الصافي من الإيراد", breakEvenPrice: "سعر التعادل", yourPrice: "سعرك",
  maxLand: (m: number) => `أقصى ثمن للأرض لهامش ${formatNumber(m)}%`, targetUnreachable: "الهامش غير ممكن حتى بأرض مجانية", stressNet: "الربح الصافي (الضغط)", change: "الفرق",
  howNet: "الإيراد − (الأرض + البناء + غير المباشرة) − (الفائدة + الرسوم)، قبل الزكاة والضريبة. يفترض النموذج تحصيل المبيعات في نهاية المدة، فلا يخفّض البيعُ على الخارطة الدينَ قبلها، وهذا افتراض متحفظ.", howBreakEven: "(تكلفة التطوير + التمويل) ÷ المساحة القابلة للبيع. التمويل لا يتغير بسعر البيع.",
  howMaxLand: "يُحل مباشرة: الأرض التي تجعل الصافي ÷ الإيراد = الهامش المستهدف، مع تمويل الأرض طوال المدة.", howStress: "سعرك ناقص الانخفاض، والتكلفة زائد الارتفاع، والمدة زائد التأخير.",
  compare: "الأساسي مقابل الضغط", figure: "البند", base: "الأساسي", stress: "الضغط",
  rows: { revenue: "الإيراد", developmentCost: "تكلفة التطوير", operatingProfit: "الربح التشغيلي", financingCost: "تكلفة التمويل", netProfit: "الربح الصافي" },
  roe: "العائد على رأس المال (لكامل المدة)", breakEvenCost: "تكلفة البناء عند التعادل (ريال/م²)", none: "—", sar: "ريال",
  sensitivity: "أثر تغيير عامل واحد على الصافي", drivers: { salePrice: "سعر البيع", constructionCost: "تكلفة البناء", duration: "المدة", landPrice: "ثمن الأرض" },
  previewOnly: "معاينة داخل المنتج فقط؛ التصدير والتنزيل والمشاركة بعد تأكيد الدفع.", beforeTax: "الأرقام قبل الزكاة والضريبة. مدة الأساس",
};
const EN: typeof AR = {
  title: "Dashio Invest — feasibility simulator", summary: "Enter your project's figures to see operating profit, financing and net profit, the break-even price, the maximum land price and the stress scenario.",
  noProbability: "Scenarios are assumptions you enter, not forecasts; no probabilities are shown because none is calibrated.",
  groups: { areas: "Areas", money: "Prices and costs", time: "Duration", finance: "Financing", target: "Target and stress" },
  fields: { landArea: "Land area", builtArea: "Built-up area", sellableArea: "Sellable area", salePricePerM2: "Sale price", constructionCostPerM2: "Construction cost", softCostPercent: "Soft costs", landPrice: "Land price", durationMonths: "Development period", debtPercent: "Debt share", annualRatePercent: "Annual financing rate", financingFeePercent: "Financing fees", targetMarginPercent: "Target net margin", "stress.priceDropPercent": "Stress price drop", "stress.costRisePercent": "Stress cost rise", "stress.delayMonths": "Stress delay" },
  units: { m2: "m²", sar: "SAR", sarm2: "SAR/m²", pct: "%", months: "months" },
  run: "Calculate", update: "Update results", calculating: "Calculating…", doneOwn: "Calculated on your figures. Results below.", doneSample: "Calculated on the sample. Results below.", readAs: (v: string) => `Will be read as ${v}`, fixFirst: (n: number) => (n === 1 ? "Fix the field marked in red before calculating." : `Fix ${formatNumber(n)} fields marked in red before calculating.`), resetSample: "Back to the sample", export: "Export results", exportLocked: "Export opens once the server confirms payment.", failed: "Could not calculate. Check the values and try again.",
  trialEnded: "The trial has ended. Results stay locked until payment is confirmed; nothing is charged automatically.", trialNotConnected: "The trial on your own figures is not switched on in this version yet. The sample works.",
  sampleBadge: "Illustrative sample with made-up figures; it does not start the trial.", trialEnds: (when: string) => `The trial ends ${when} by the server clock`, stale: "You changed figures after calculating. Press Update results to see the new figures.", home: "Home", trialPage: "Trial page: mobile number and trial status",
  results: "Results", netProfit: "Net profit (base)", loss: "Loss", profit: "Profit", margin: "Net margin on revenue", breakEvenPrice: "Break-even price", yourPrice: "Your price",
  maxLand: (m: number) => `Max land price for a ${formatNumber(m)}% margin`, targetUnreachable: "Not reachable even with free land", stressNet: "Net profit (stress)", change: "Change",
  howNet: "Revenue − (land + construction + soft) − (interest + fees), before zakat and tax. The model assumes sales are collected at the end, so off-plan sales do not reduce the debt before then: a cautious assumption.", howBreakEven: "(Development cost + financing) ÷ sellable area. Financing does not depend on the sale price.",
  howMaxLand: "Solved directly: the land price at which net ÷ revenue equals the target, with land financed for the whole period.", howStress: "Your price less the drop, cost plus the rise, duration plus the delay.",
  compare: "Base vs stress", figure: "Figure", base: "Base", stress: "Stress",
  rows: { revenue: "Revenue", developmentCost: "Development cost", operatingProfit: "Operating profit", financingCost: "Financing cost", netProfit: "Net profit" },
  roe: "Return on equity (whole period)", breakEvenCost: "Break-even construction cost (SAR/m²)", none: "—", sar: "SAR",
  sensitivity: "Net profit when one driver moves", drivers: { salePrice: "Sale price", constructionCost: "Construction cost", duration: "Duration", landPrice: "Land price" },
  previewOnly: "Preview inside the product only; export, download and sharing after payment is confirmed.", beforeTax: "Figures before zakat and tax. Base period",
};
const UR: typeof AR = {
  ...EN,
  title: "Dashio Invest — فزیبلٹی سمیلیٹر", summary: "اپنے منصوبے کے اعداد درج کریں: آپریٹنگ منافع، فنانسنگ، خالص منافع، بریک ایون قیمت، زمین کی زیادہ سے زیادہ قیمت اور دباؤ کا منظرنامہ۔",
  noProbability: "منظرنامے آپ کے مفروضات ہیں، پیش گوئی نہیں؛ کوئی امکان نہیں دکھایا جاتا کیونکہ کوئی کیلیبریٹڈ نہیں۔",
  run: "حساب کریں", update: "نتائج تازہ کریں", calculating: "حساب ہو رہا ہے…", doneOwn: "آپ کے اعداد پر حساب ہو گیا۔ نتائج نیچے ہیں۔", doneSample: "مثال پر حساب ہو گیا۔ نتائج نیچے ہیں۔", resetSample: "مثال پر واپس", export: "نتائج برآمد کریں", exportLocked: "ادائیگی کی سرور تصدیق کے بعد برآمد کھلتی ہے۔",
  stale: "حساب کے بعد آپ نے اعداد بدلے۔ نئے اعداد کے لیے «نتائج تازہ کریں» دبائیں۔", home: "ہوم", trialPage: "ٹرائل صفحہ: موبائل نمبر اور ٹرائل کی حالت",
  sampleBadge: "فرضی اعداد کے ساتھ وضاحتی مثال؛ یہ ٹرائل شروع نہیں کرتی۔", previewOnly: "صرف پروڈکٹ کے اندر پیش نظارہ؛ برآمد، ڈاؤن لوڈ اور شیئر ادائیگی کی تصدیق کے بعد۔",
};
const TEXT = { ar: AR, en: EN, ur: UR };
