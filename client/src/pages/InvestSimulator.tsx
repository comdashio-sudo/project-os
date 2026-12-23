import React, { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Link } from "wouter";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, DirectionProvider, Field, Logo, MetricCard, PageIntro, TextInput, formatAmount, formatDateTime, formatNumber, formatPercent, TableScroll } from "@/components/ds";
import { investAmount } from "./investFormat";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { saveBase64File } from "./ProjectBaselineCashFlow";
import { InvestOptionsCompare } from "./InvestOptionsCompare";
import { InvestStudyImport } from "./InvestStudyImport";
import { InvestFollowUp } from "./InvestFollowUp";
import { SectionErrorBoundary } from "@/components/SectionResilience";
import { InvestSensitivity } from "./InvestSensitivity";
const InvestMarketPrices = React.lazy(() => import("./InvestMarketPrices"));
import { CASHFLOW_ERROR_TEXT, dealVerdict, defaultCashflowOptions, validateCashflowOptions, type CashflowOptionField, type CashflowOptions } from "@shared/investCashflow";
import { INVEST_ERROR_TEXT, isSampleInvestInput, safetyMargins, parseTypedNumber, sampleInvestInput, validateInvestInput, type InvestField, type InvestInput } from "@shared/investFeasibility";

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

const UNIT_OF = Object.fromEntries(GROUPS.flatMap(group => group.fields.map(f => [f.field, f.unit]))) as Record<InvestField, FieldDef["unit"]>;

const CASH_FIELDS: { field: CashflowOptionField; unit: "months" | "pct" | "monthNo" }[] = [
  { field: "preConstructionMonths", unit: "months" }, { field: "offPlanPercent", unit: "pct" }, { field: "salesStartMonth", unit: "monthNo" }, { field: "discountRatePercent", unit: "pct" },
];

const read = (input: InvestInput, field: InvestField) => (field.startsWith("stress.") ? input.stress[field.slice(7) as keyof InvestInput["stress"]] : (input[field as Exclude<InvestField, `stress.${string}`>] as number));
const write = (input: InvestInput, field: InvestField, value: number): InvestInput => (field.startsWith("stress.") ? { ...input, stress: { ...input.stress, [field.slice(7)]: value } } : { ...input, [field]: value });

export default function InvestSimulator() {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT);
  const errText = INVEST_ERROR_TEXT[language === "en" ? "en" : "ar"];
  const [input, setInput] = useState<InvestInput>(sampleInvestInput);
  const [raw, setRaw] = useState<Partial<Record<InvestField, string>>>({});
  const [cash, setCash] = useState<CashflowOptions>(defaultCashflowOptions);
  const [rawCash, setRawCash] = useState<Partial<Record<CashflowOptionField, string>>>({});
  const inputErrors = useMemo(() => validateInvestInput(input), [input]);
  const cashErrors = useMemo(() => (inputErrors.some(e => e.field === "durationMonths") ? [] : validateCashflowOptions(cash, input.durationMonths)), [cash, input.durationMonths, inputErrors]);
  const errors = useMemo(() => [...inputErrors, ...cashErrors], [inputErrors, cashErrors]);
  const cashErrorOf = (field: CashflowOptionField) => { const e = cashErrors.find(error => error.field === field); return e ? CASHFLOW_ERROR_TEXT[language === "en" ? "en" : "ar"][e.code] : undefined; };
  const errorOf = (field: InvestField) => { const e = inputErrors.find(error => error.field === field); return e ? errText[e.code] : undefined; };
  const simulate = trpc.investSimulator.simulate.useMutation();
  const exporter = trpc.investSimulator.export.useMutation({ onSuccess: saveBase64File });
  const answer = simulate.data;
  const computedFor = simulate.variables;
  const stale = Boolean(answer && computedFor && (JSON.stringify(computedFor.data) !== JSON.stringify(input) || JSON.stringify(computedFor.cashflow ?? defaultCashflowOptions()) !== JSON.stringify(cash)));
  const showingSample = isSampleInvestInput(input);
  const preview = answer && answer.kind !== "locked" ? answer.preview : null;
  const sar = (v: number | null) => (v === null ? t.none : `${investAmount(v)} ${t.sar}`);
  const margins = preview ? safetyMargins(preview.base) : { price: null, cost: null };
  const verdict = preview?.cashflow ? dealVerdict({ netProfit: preview.base.netProfit, stressMakesLoss: preview.stressMakesLoss, equityIrrPercent: preview.cashflow.base.equityIrrPercent, requiredReturnPercent: (computedFor?.cashflow ?? defaultCashflowOptions()).discountRatePercent, priceRoom: margins.price }) : null;
  const irrText = (v: number | null) => (v === null ? t.noIrr : formatPercent(v, 1));
  const amount = (v: number | null) => (v === null ? t.none : investAmount(v));
  const pct = (v: number | null) => (v === null ? t.none : formatPercent(v * 100, 1));
  const resultsRef = useRef<HTMLElement>(null);
  // Owner's bar (D126): after pressing calculate the person must see that it worked, so the results come into view with a done line.
  useEffect(() => { if (simulate.isSuccess && preview) resultsRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }); }, [simulate.isSuccess, simulate.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const readBack = (field: InvestField) => { const text = raw[field]; if (text === undefined) return undefined; const value = read(input, field); return Number.isFinite(value) && text.trim() !== String(value) ? t.readAs(formatNumber(value)) : undefined; };

  return (
    <DirectionProvider direction="a">
      <main className="min-h-screen bg-background text-foreground">
        <header className="border-b border-border bg-card"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-8"><Link href="/" aria-label={t.home} className="inline-flex min-h-11 min-w-11 items-center md:min-h-10 md:min-w-10"><Logo size={28} /></Link><LanguageToggle /></div></header>
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
          <PageIntro title={t.title} summary={t.summary} details={<p className="max-w-2xl text-sm text-muted-foreground">{t.noProbability}</p>} />
          <SectionErrorBoundary title={t.panelStudy} isArabic={language === "ar"}><InvestStudyImport labels={t.fields} show={(field, value) => `${UNIT_OF[field] === "pct" ? formatNumber(value, value % 1 ? 1 : 0) : formatAmount(value, 2)} ${t.units[UNIT_OF[field]]}`}
            onApply={values => { const entries = Object.entries(values) as [InvestField, number][]; setInput(i => entries.reduce((next, [field, value]) => write(next, field, value), i)); setRaw(r => ({ ...r, ...Object.fromEntries(entries.map(([field, value]) => [field, String(value)])) })); }} /></SectionErrorBoundary>
          <form noValidate className="grid gap-4 lg:grid-cols-2" onSubmit={event => { event.preventDefault(); if (!errors.length) simulate.mutate({ data: input, cashflow: cash }); }}>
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
            <Card>
              <CardHeader><CardTitle>{t.groups.cashflow}</CardTitle></CardHeader>
              <CardBody className="grid gap-4 sm:grid-cols-2">
                {CASH_FIELDS.map(({ field, unit }) => (
                  <Field key={field} label={`${t.cashFields[field]} (${t.units[unit]})`} hint={cashErrorOf(field) ? undefined : t.cashHints[field]} error={cashErrorOf(field)}>
                    {props => <TextInput {...props} inputMode="decimal" dir="ltr" value={rawCash[field] ?? String(cash[field])} invalid={Boolean(cashErrorOf(field))}
                      onChange={event => { const text = event.target.value; setRawCash(r => ({ ...r, [field]: text })); setCash(c => ({ ...c, [field]: parseTypedNumber(text) })); }} />}
                  </Field>
                ))}
              </CardBody>
            </Card>
            <div data-invest-actions className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-border bg-background px-4 py-3 lg:col-span-2">
              <Button type="submit" loading={simulate.isPending} disabled={errors.length > 0}>{simulate.isPending ? t.calculating : stale ? t.update : t.run}</Button>
              <Button variant="secondary" onClick={() => { setInput(sampleInvestInput()); setRaw({}); setCash(defaultCashflowOptions()); setRawCash({}); }}>{t.resetSample}</Button>
              <Button variant="secondary" loading={exporter.isPending && exporter.variables?.format !== "pdf"} disabled={!preview || answer?.kind === "sample" || stale || exporter.isPending} onClick={() => exporter.mutate({ data: input, cashflow: cash, format: "csv" })}>{t.export}</Button>
              <Button variant="secondary" loading={exporter.isPending && exporter.variables?.format === "pdf"} disabled={!preview || answer?.kind === "sample" || stale || exporter.isPending} onClick={() => exporter.mutate({ data: input, cashflow: cash, format: "pdf", language: language === "ar" ? "ar" : "en" })}>{t.report}</Button>
              {errors.length ? <p role="status" className="text-sm text-destructive">{t.fixFirst(errors.length)}</p> : null}
              {exporter.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(exporter.error, language) || t.exportLocked}</p> : null}
            </div>
          </form>

          <SectionErrorBoundary title={t.panelMarket} isArabic={language === "ar"}><React.Suspense fallback={null}><InvestMarketPrices price={input.salePricePerM2} disabled={errors.length > 0}
            onUse={value => { setInput(i => ({ ...i, salePricePerM2: value })); setRaw(r => ({ ...r, salePricePerM2: String(value) })); }}
            onCalculate={() => { if (!errors.length) simulate.mutate({ data: input, cashflow: cash }); }} /></React.Suspense></SectionErrorBoundary>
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
              {verdict ? (
                <div data-verdict={verdict.verdict} className={`flex flex-col gap-1 rounded-[var(--radius)] p-4 ${verdict.verdict === "go" ? "bg-success-soft text-success-soft-foreground" : verdict.verdict === "review" ? "bg-warning-soft text-warning-soft-foreground" : "bg-danger-soft text-danger-soft-foreground"}`}>
                  <p className="text-base font-semibold">{t.verdict[verdict.verdict]}</p>
                  <p className="text-sm">{verdict.reasons.length ? verdict.reasons.map(reason => t.reason[reason]).join(" ") : t.reasonGo}</p>
                  <p className="text-sm">{margins.price === null || margins.price <= 0 ? t.noRoom : t.room(formatPercent(margins.price * 100, 1), margins.cost === null ? null : formatPercent(margins.cost * 100, 1))}</p>
                  <details className="text-xs"><summary className="inline-flex min-h-11 cursor-pointer items-center font-medium md:min-h-9">{t.ruleTitle}</summary><p className="mt-1 leading-5">{t.rule}</p></details>
                </div>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard label={t.netProfit} value={sar(preview.base.netProfit)} status={preview.base.netProfit < 0 ? { tone: "danger", label: t.loss } : { tone: "success", label: t.profit }} detail={`${t.margin}: ${pct(preview.base.netMarginOnRevenue)}`} how={t.howNet} />
                <MetricCard label={t.breakEvenPrice} value={`${formatAmount(Math.round(preview.base.breakEvenSalePricePerM2), 0)} ${t.units.sarm2}`} detail={`${t.yourPrice}: ${formatAmount(preview.base.salePricePerM2, 0)}`} how={t.howBreakEven} />
                <MetricCard label={t.maxLand(input.targetMarginPercent)} value={sar(preview.base.maxLandPriceForTarget)} detail={preview.base.maxLandPricePerM2ForTarget === null ? t.targetUnreachable : `${formatAmount(Math.round(preview.base.maxLandPricePerM2ForTarget), 0)} ${t.units.sarm2}`} how={t.howMaxLand} />
                <MetricCard label={t.stressNet} value={sar(preview.stress.netProfit)} status={preview.stressMakesLoss ? { tone: "danger", label: t.loss } : { tone: "success", label: t.profit }} detail={`${t.change}: ${sar(preview.change.netProfit)}`} how={t.howStress} />
              </div>
              {preview.cashflow ? (
                <Card>
                  <CardHeader><CardTitle>{t.bank}</CardTitle></CardHeader>
                  <CardBody className="flex flex-col gap-4">
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      <MetricCard label={t.equityIrr} value={irrText(preview.cashflow.base.equityIrrPercent)} status={(preview.cashflow.base.equityIrrPercent ?? -Infinity) < cash.discountRatePercent ? { tone: "danger", label: t.belowHurdle } : { tone: "success", label: t.aboveHurdle }} detail={`${t.stress}: ${irrText(preview.cashflow.stress.equityIrrPercent)}`} how={t.howIrr} />
                      <MetricCard label={t.equityNpv(cash.discountRatePercent)} value={sar(preview.cashflow.base.equityNpv)} detail={`${t.stress}: ${sar(preview.cashflow.stress.equityNpv)}`} how={t.howNpv} />
                      <MetricCard label={t.payback} value={preview.cashflow.base.paybackMonth === null ? t.never : t.monthN(preview.cashflow.base.paybackMonth)} detail={`${t.stress}: ${preview.cashflow.stress.paybackMonth === null ? t.never : t.monthN(preview.cashflow.stress.paybackMonth)}`} how={t.howPayback} />
                      <MetricCard label={t.peakEquity} value={sar(preview.cashflow.base.peakEquity)} detail={`${t.peakDebt}: ${sar(preview.cashflow.base.peakDebt)}`} how={t.howPeak} />
                    </div>
                    <p className="text-xs text-muted-foreground">{t.projectIrr}: <span className="tabular-nums">{irrText(preview.cashflow.base.unleveredIrrPercent)}</span> · {t.exactInterest}: <span className="tabular-nums">{sar(preview.cashflow.base.interest)}</span></p>
                    <TableScroll label={t.byYear}>
                      <table className="w-full min-w-[28rem] text-xs md:text-sm">
                        <caption className="pb-2 text-start text-sm font-medium">{t.byYear} <span className="font-normal text-muted-foreground">({t.sar})</span></caption>
                        <thead><tr className="text-muted-foreground"><th className="py-2 text-start font-medium">{t.year}</th><th className="py-2 ps-3 text-end font-medium">{t.costs}</th><th className="py-2 ps-3 text-end font-medium">{t.collections}</th><th className="py-2 ps-3 text-end font-medium">{t.equityFlow}</th><th className="py-2 ps-3 text-end font-medium">{t.debtEnd}</th></tr></thead>
                        <tbody className="tabular-nums">{preview.cashflow.years.map(y => (
                          <tr key={y.year} className="border-t border-border"><td className="whitespace-nowrap py-2">{formatNumber(y.year)}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{amount(y.costs)}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{amount(y.collections)}</td><td className={`whitespace-nowrap py-2 ps-3 text-end ${y.equity < 0 ? "text-destructive" : ""}`}>{amount(y.equity)}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{amount(y.debtBalance)}</td></tr>
                        ))}</tbody>
                      </table>
                    </TableScroll>
                  </CardBody>
                </Card>
              ) : null}
              {preview.analysis && preview.cashflow ? <InvestSensitivity analysis={preview.analysis} baseNpv={preview.cashflow.base.equityNpv} requiredReturn={(computedFor?.cashflow ?? defaultCashflowOptions()).discountRatePercent} /> : null}
              <Card>
                <CardHeader><CardTitle>{t.compare}</CardTitle></CardHeader>
                <CardBody>
                  <TableScroll label={t.compare}>
                  <table className="w-full text-xs md:text-sm">
                    <thead><tr className="text-muted-foreground"><th className="py-2 text-start font-medium">{t.figure}</th><th className="py-2 text-end font-medium">{t.base} <span className="font-normal">({t.sar})</span></th><th className="py-2 text-end font-medium">{t.stress} <span className="font-normal">({t.sar})</span></th></tr></thead>
                    <tbody className="tabular-nums">
                      {([["revenue", "revenue"], ["developmentCost", "developmentCost"], ["operatingProfit", "operatingProfit"], ["financingCost", "financingCost"], ["netProfit", "netProfit"]] as const).map(([key, label]) => (
                        <tr key={key} className="border-t border-border"><td className="py-2">{t.rows[label]}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{amount(preview.base[key])}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{amount(preview.stress[key])}</td></tr>
                      ))}
                      <tr className="border-t border-border"><td className="py-2">{t.margin}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{pct(preview.base.netMarginOnRevenue)}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{pct(preview.stress.netMarginOnRevenue)}</td></tr>
                      <tr className="border-t border-border"><td className="py-2">{t.roe}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{pct(preview.base.returnOnEquity)}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{pct(preview.stress.returnOnEquity)}</td></tr>
                      <tr className="border-t border-border"><td className="py-2">{t.breakEvenCost}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{preview.base.breakEvenConstructionCostPerM2 === null ? t.none : formatAmount(Math.round(preview.base.breakEvenConstructionCostPerM2), 0)}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{preview.stress.breakEvenConstructionCostPerM2 === null ? t.none : formatAmount(Math.round(preview.stress.breakEvenConstructionCostPerM2), 0)}</td></tr>
                    </tbody>
                  </table>
                  </TableScroll>
                </CardBody>
              </Card>
              <Card>
                <CardHeader><CardTitle>{t.sensitivity}</CardTitle></CardHeader>
                <CardBody><ul className="grid gap-2 text-sm sm:grid-cols-2">{preview.sensitivity.map(row => <li key={row.driver} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border py-1"><span className="min-w-0">{t.drivers[row.driver]} <span dir="ltr">{row.change}{row.driver === "duration" ? ` ${t.units.months}` : ""}</span></span><span className="whitespace-nowrap tabular-nums">{sar(row.delta)}</span></li>)}</ul></CardBody>
              </Card>
              <p className="text-xs text-muted-foreground">{t.previewOnly} {t.beforeTax} {formatNumber(preview.base.durationMonths)} {t.units.months}.</p>
            </section>
          ) : null}
          <SectionErrorBoundary title={t.panelCompare} isArabic={language === "ar"}><InvestOptionsCompare input={input} cash={cash} disabled={errors.length > 0} /></SectionErrorBoundary>
          <SectionErrorBoundary title={t.panelFollow} isArabic={language === "ar"}><InvestFollowUp input={input} cash={cash} disabled={errors.length > 0} onOpenStudy={(next, nextCash) => { setInput(next); setRaw({}); setCash(nextCash); setRawCash({}); }} /></SectionErrorBoundary>
        </div>
      </main>
    </DirectionProvider>
  );
}

const AR = {
  title: "Dashio Invest — محاكي دراسة الجدوى", summary: "أدخل أرقام مشروعك فترى الربح التشغيلي والتمويل والصافي، وسعر التعادل، وأقصى ثمن للأرض، وأثر سيناريو الضغط.",
  noProbability: "السيناريوهات افتراضات تدخلها أنت وليست توقعاً، ولا تُعرض احتمالات لأنها غير معايَرة.",
  groups: { areas: "المساحات", money: "الأسعار والتكاليف", time: "المدة", finance: "التمويل", target: "الهدف والضغط", cashflow: "التدفق النقدي الشهري" },
  cashFields: { preConstructionMonths: "التصميم والتراخيص قبل البناء", offPlanPercent: "المبيعات على الخارطة قبل الإنجاز", salesStartMonth: "أول شهر لتحصيل الأقساط", discountRatePercent: "العائد المطلوب (معدل الخصم)" } as Record<CashflowOptionField, string>,
  cashHints: { preConstructionMonths: "يبدأ البناء بعدها وينتهي بنهاية المدة.", offPlanPercent: "نسبة الإيراد المحصّلة قبل الإنجاز، والباقي عند الإنجاز. صفر = البيع كله عند الإنجاز.", salesStartMonth: "الشهر 0 هو شهر شراء الأرض.", discountRatePercent: "سنوياً، يُحسب به صافي القيمة الحالية." } as Record<CashflowOptionField, string>,
  verdict: { go: "قراءة مبدئية: قابل للعرض على بنك أو مستثمر", review: "قراءة مبدئية: يحتاج مراجعة قبل العرض", no: "قراءة مبدئية: لا يحقق المطلوب بهذه الأرقام" },
  reason: { loss: "السيناريو الأساسي يخسر.", belowHurdle: "عائد رأس المال أقل من العائد المطلوب.", stressLoss: "سيناريو الضغط يخسر.", thinPriceRoom: "هامش الأمان على سعر البيع أقل من 10%." },
  reasonGo: "يتجاوز العائد المطلوب، ويربح تحت الضغط، وهامش الأمان على السعر 10% أو أكثر.",
  room: (price: string, cost: string | null) => (cost ? `يتحمل المشروع انخفاض سعر البيع حتى ${price} أو ارتفاع تكلفة البناء حتى ${cost} قبل أن يختفي الربح (كل منهما وحده).` : `يتحمل المشروع انخفاض سعر البيع حتى ${price} قبل أن يختفي الربح.`),
  noRoom: "لا هامش أمان: المشروع عند التعادل أو دونه بسعر البيع الحالي.",
  ruleTitle: "القاعدة المستخدمة", rule: "«لا» إذا خسر الأساسي أو قلّ عائد رأس المال عن المطلوب. «يحتاج مراجعة» إذا خسر سيناريو الضغط أو كان هامش الأمان على السعر أقل من 10%. وإلا «قابل للعرض». قاعدة ثابتة وليست احتمالاً، ولا تغني عن قرار البنك.",
  bank: "قراءة البنك والمستثمر: التدفق الشهري", equityIrr: "معدل العائد الداخلي لرأس المال", aboveHurdle: "فوق العائد المطلوب", belowHurdle: "دون العائد المطلوب",
  equityNpv: (r: number) => `صافي القيمة الحالية لرأس المال عند ${formatNumber(r)}%`, payback: "استرداد رأس المال", monthN: (m: number) => `الشهر ${formatNumber(m)}`, never: "لا يُسترد",
  peakEquity: "أعلى رأس مال مطلوب في وقت واحد", peakDebt: "أعلى رصيد دين", projectIrr: "معدل العائد للمشروع قبل التمويل", exactInterest: "الفائدة الفعلية من التدفق الشهري", noIrr: "لا يوجد",
  byYear: "التدفق النقدي حسب السنة", year: "السنة", costs: "التكاليف", collections: "التحصيل", equityFlow: "صافي رأس المال", debtEnd: "رصيد الدين آخر السنة",
  howIrr: "المعدل السنوي الذي يجعل صافي القيمة الحالية لتدفقات الملاك صفراً. الدين يموّل نسبته من كل تكلفة وقت صرفها، والفائدة شهرية تُضاف للرصيد، وكل تحصيل يسدد الدين أولاً.",
  howNpv: "تدفقات الملاك الشهرية مخصومة إلى شهر شراء الأرض بالعائد المطلوب. موجب = المشروع يتجاوز العائد المطلوب.", howPayback: "أول شهر يعود فيه ما دفعه الملاك كاملاً.", howPeak: "أكبر مبلغ يكون الملاك قد وضعوه في وقت واحد، أي ما يجب تدبيره قبل أي تحصيل.",
  fields: { landArea: "مساحة الأرض", builtArea: "مسطح البناء", sellableArea: "المساحة القابلة للبيع", salePricePerM2: "سعر البيع", constructionCostPerM2: "تكلفة البناء", softCostPercent: "التكاليف غير المباشرة", landPrice: "ثمن الأرض", durationMonths: "مدة التطوير", debtPercent: "نسبة التمويل البنكي", annualRatePercent: "معدل التمويل السنوي", financingFeePercent: "رسوم التمويل", targetMarginPercent: "الهامش الصافي المستهدف", "stress.priceDropPercent": "انخفاض السعر في الضغط", "stress.costRisePercent": "ارتفاع التكلفة في الضغط", "stress.delayMonths": "التأخير في الضغط" } as Record<InvestField, string>,
  units: { m2: "م²", sar: "ريال", sarm2: "ريال/م²", pct: "%", months: "شهر", monthNo: "رقم الشهر" },
  panelStudy: "قراءة دراسة موجودة", panelMarket: "أسعار السوق في الحي", panelCompare: "مقارنة الخيارات", panelFollow: "متابعة المشروع", report: "تقرير PDF للبنك", run: "احسب النتائج", update: "حدّث النتائج", calculating: "جارٍ الحساب…", doneOwn: "تم الحساب على أرقامك. النتائج أدناه.", doneSample: "تم الحساب على المثال. النتائج أدناه.", readAs: (v: string) => `سيُحسب: ${v}`, fixFirst: (n: number) => (n === 1 ? "صحّح الحقل المعلَّم بالأحمر قبل الحساب." : `صحّح ${formatNumber(n)} حقول معلَّمة بالأحمر قبل الحساب.`), resetSample: "العودة إلى المثال", export: "تصدير الأرقام CSV", exportLocked: "التصدير يُفتح بعد تأكيد الدفع من الخادم.", failed: "تعذر الحساب. راجع القيم وحاول مرة أخرى.",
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
  groups: { areas: "Areas", money: "Prices and costs", time: "Duration", finance: "Financing", target: "Target and stress", cashflow: "Monthly cash flow" },
  cashFields: { preConstructionMonths: "Design and permits before construction", offPlanPercent: "Off-plan sales before completion", salesStartMonth: "First month instalments come in", discountRatePercent: "Required return (discount rate)" },
  cashHints: { preConstructionMonths: "Construction starts after this and ends with the period.", offPlanPercent: "Share of revenue collected before completion; the rest at completion. Zero means everything at completion.", salesStartMonth: "Month 0 is the month the land is bought.", discountRatePercent: "Per year; NPV is computed with it." },
  verdict: { go: "First reading: ready to show a bank or investor", review: "First reading: needs a review before showing it", no: "First reading: does not meet the requirement with these figures" },
  reason: { loss: "The base case loses money.", belowHurdle: "The equity return is below the required return.", stressLoss: "The stress case loses money.", thinPriceRoom: "The room on the sale price is under 10%." },
  reasonGo: "It beats the required return, stays profitable under stress, and has 10% or more room on price.",
  room: (price: string, cost: string | null) => (cost ? `The project can take a sale price fall of up to ${price} or a construction cost rise of up to ${cost} before the profit is gone (each alone).` : `The project can take a sale price fall of up to ${price} before the profit is gone.`),
  noRoom: "No room: the project is at or below break-even at the current sale price.",
  ruleTitle: "The rule used", rule: "No if the base case loses or the equity return is below the requirement. Needs a review if the stress case loses or the room on price is under 10%. Otherwise ready to show. A fixed rule, not a probability, and no substitute for the bank's decision.",
  bank: "What a bank or investor reads: the monthly cash flow", equityIrr: "Equity IRR", aboveHurdle: "Above the required return", belowHurdle: "Below the required return",
  equityNpv: (r: number) => `Equity NPV at ${formatNumber(r)}%`, payback: "Equity payback", monthN: (m: number) => `Month ${formatNumber(m)}`, never: "Never",
  peakEquity: "Most equity in at once", peakDebt: "Peak debt", projectIrr: "Project IRR before financing", exactInterest: "Interest from the monthly cash flow", noIrr: "None",
  byYear: "Cash flow by year", year: "Year", costs: "Costs", collections: "Collections", equityFlow: "Equity flow", debtEnd: "Debt at year end",
  howIrr: "The yearly rate at which the owners' flows are worth zero today. Debt pays its share of each cost when spent, interest is monthly and added to the balance, and every collection repays debt first.",
  howNpv: "The owners' monthly flows discounted to the land month at the required return. Positive means the project beats it.", howPayback: "The first month the owners have all their money back.", howPeak: "The most the owners have in at once: what must be found before any sale comes in.",
  fields: { landArea: "Land area", builtArea: "Built-up area", sellableArea: "Sellable area", salePricePerM2: "Sale price", constructionCostPerM2: "Construction cost", softCostPercent: "Soft costs", landPrice: "Land price", durationMonths: "Development period", debtPercent: "Debt share", annualRatePercent: "Annual financing rate", financingFeePercent: "Financing fees", targetMarginPercent: "Target net margin", "stress.priceDropPercent": "Stress price drop", "stress.costRisePercent": "Stress cost rise", "stress.delayMonths": "Stress delay" },
  units: { m2: "m²", sar: "SAR", sarm2: "SAR/m²", pct: "%", months: "months", monthNo: "month no." },
  panelStudy: "Reading an existing study", panelMarket: "Market prices by district", panelCompare: "Comparing options", panelFollow: "Following the project", report: "PDF report for the bank", run: "Calculate", update: "Update results", calculating: "Calculating…", doneOwn: "Calculated on your figures. Results below.", doneSample: "Calculated on the sample. Results below.", readAs: (v: string) => `Will be read as ${v}`, fixFirst: (n: number) => (n === 1 ? "Fix the field marked in red before calculating." : `Fix ${formatNumber(n)} fields marked in red before calculating.`), resetSample: "Back to the sample", export: "Export figures (CSV)", exportLocked: "Export opens once the server confirms payment.", failed: "Could not calculate. Check the values and try again.",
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
  panelStudy: "موجودہ مطالعہ پڑھنا", panelMarket: "محلے میں مارکیٹ کی قیمتیں", panelCompare: "اختیارات کا موازنہ", panelFollow: "منصوبے کی پیروی", report: "بینک کے لیے PDF رپورٹ", run: "حساب کریں", update: "نتائج تازہ کریں", calculating: "حساب ہو رہا ہے…", doneOwn: "آپ کے اعداد پر حساب ہو گیا۔ نتائج نیچے ہیں۔", doneSample: "مثال پر حساب ہو گیا۔ نتائج نیچے ہیں۔", resetSample: "مثال پر واپس", export: "نتائج برآمد کریں", exportLocked: "ادائیگی کی سرور تصدیق کے بعد برآمد کھلتی ہے۔",
  stale: "حساب کے بعد آپ نے اعداد بدلے۔ نئے اعداد کے لیے «نتائج تازہ کریں» دبائیں۔", home: "ہوم", trialPage: "ٹرائل صفحہ: موبائل نمبر اور ٹرائل کی حالت",
  sampleBadge: "فرضی اعداد کے ساتھ وضاحتی مثال؛ یہ ٹرائل شروع نہیں کرتی۔", previewOnly: "صرف پروڈکٹ کے اندر پیش نظارہ؛ برآمد، ڈاؤن لوڈ اور شیئر ادائیگی کی تصدیق کے بعد۔",
};
const TEXT = { ar: AR, en: EN, ur: UR };
