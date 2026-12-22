import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Checkbox, Field, Modal, TextInput, formatAmount, formatDateTime, formatNumber, formatPercent } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import type { CashflowOptions } from "@shared/investCashflow";
import { parseTypedNumber, type InvestInput } from "@shared/investFeasibility";
import { ACTUALS_ERROR_TEXT, plannedActuals, validateActuals, type Actuals, type ActualsField, type MonitorWarning } from "@shared/investMonitor";

// DASHIO Invest, step 7 of the feasibility analyst: after the project starts, the buyer enters what has actually happened and sees the study re-read on it
// beside the plan (shared/investMonitor.ts), keeps the study, records each follow-up and comes back to it. Re-reading goes through the trial like every
// result; keeping and recording open after a server-verified payment; listing, opening and deleting one's own studies are always open.
const FACTS: { field: ActualsField; unit: "month" | "sar" | "m2" | "sarm2" | "months"; optional?: boolean }[] = [
  { field: "asOfMonth", unit: "month" }, { field: "spentToDate", unit: "sar", optional: true }, { field: "soldArea", unit: "m2" },
  { field: "soldValue", unit: "sar" }, { field: "constructionCostPerM2Now", unit: "sarm2" }, { field: "delayMonths", unit: "months" },
];
type Raw = Partial<Record<ActualsField, string>>;
const toActuals = (input: InvestInput, raw: Raw): Actuals => {
  const base = plannedActuals(input);
  const read = (field: ActualsField, fallback: number) => { const text = raw[field]; return text === undefined || text.trim() === "" ? fallback : parseTypedNumber(text); };
  const spent = raw.spentToDate?.trim() ? parseTypedNumber(raw.spentToDate) : null;
  return { asOfMonth: read("asOfMonth", base.asOfMonth), spentToDate: spent, soldArea: read("soldArea", 0), soldValue: read("soldValue", 0), constructionCostPerM2Now: read("constructionCostPerM2Now", base.constructionCostPerM2Now), delayMonths: read("delayMonths", 0) };
};

export function InvestFollowUp({ input, cash, disabled, onOpenStudy }: { input: InvestInput; cash: CashflowOptions; disabled: boolean; onOpenStudy: (input: InvestInput, cash: CashflowOptions) => void }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT);
  const lang = language === "en" ? "en" : "ar";
  const [raw, setRaw] = useState<Raw>({});
  const [open, setOpen] = useState<{ id: string; name: string } | null>(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [toDelete, setToDelete] = useState<{ id: string; name: string } | null>(null);
  const utils = trpc.useUtils();
  const studies = trpc.investSimulator.listStudies.useQuery();
  const monitor = trpc.investSimulator.monitor.useMutation();
  const save = trpc.investSimulator.saveStudy.useMutation({ onSuccess: answer => { if (answer.kind === "saved") { setOpen({ id: answer.id, name: name.trim() }); void utils.investSimulator.listStudies.invalidate(); } } });
  const record = trpc.investSimulator.addStudyCheck.useMutation({ onSuccess: answer => { if (answer.kind === "saved") { setNote(""); void utils.investSimulator.listStudies.invalidate(); } } });
  const weekly = trpc.investSimulator.setWeeklySummary.useMutation({ onSuccess: answer => { if (answer.kind === "saved") void utils.investSimulator.listStudies.invalidate(); } });
  const remove = trpc.investSimulator.deleteStudy.useMutation({ onSuccess: (_answer, vars) => { if (open?.id === vars.studyId) setOpen(null); setToDelete(null); void utils.investSimulator.listStudies.invalidate(); } });
  const weeklyName = studies.data?.find(x => x.id === weekly.variables?.studyId)?.name ?? "";
  const resultRef = useRef<HTMLDivElement>(null);

  const actuals = toActuals(input, raw);
  const errors = validateActuals(input, actuals);
  const errorOf = (field: ActualsField) => { const e = errors.find(x => x.field === field); return e && raw[field] !== undefined ? ACTUALS_ERROR_TEXT[lang][e.code] : undefined; };
  const sent = monitor.variables;
  const stale = Boolean(monitor.data && sent && JSON.stringify({ d: sent.data, c: sent.cashflow, a: sent.actuals }) !== JSON.stringify({ d: input, c: cash, a: actuals }));
  const answer = monitor.data;
  const m = answer && answer.kind !== "locked" ? answer.monitor : null;
  useEffect(() => { if (monitor.isSuccess) resultRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }); }, [monitor.isSuccess, monitor.data]);

  const sar = (v: number) => `${formatAmount(Math.round(v), 0)} ${t.sar}`;
  const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${formatAmount(Math.abs(Math.round(v)), 0)} ${t.sar}`;
  const irr = (v: number | null) => (v === null ? t.none : formatPercent(v, 1));
  const warningText = (w: MonitorWarning) => {
    switch (w.code) {
      case "verdictWorse": return t.worse(t.verdict[w.from], t.verdict[w.to]);
      case "verdictBetter": return t.better(t.verdict[w.from], t.verdict[w.to]);
      case "priceBelowPlan": return t.priceBelow(formatAmount(Math.round(w.achieved), 0), formatAmount(w.planned, 0));
      case "costAbovePlan": return t.costAbove(formatAmount(w.now, 0), formatAmount(w.planned, 0));
      case "delay": return t.delay(w.months);
      case "spendAhead": return t.spendAhead(formatAmount(Math.round(w.actual), 0), formatAmount(Math.round(w.planned), 0));
      case "spendBehind": return t.spendBehind(formatAmount(Math.round(w.actual), 0), formatAmount(Math.round(w.planned), 0));
    }
  };
  const openStudy = async (id: string) => {
    const study = await utils.investSimulator.getStudy.fetch({ studyId: id });
    onOpenStudy(study.input, study.cashflow);
    setOpen({ id: study.id, name: study.name }); setName(study.name);
    const last = study.checks[study.checks.length - 1];
    setRaw(last ? Object.fromEntries(Object.entries(last.actuals).map(([k, v]) => [k, v === null ? "" : String(v)])) as Raw : {});
    monitor.reset();
  };

  return (
    <Card>
      <CardHeader><CardTitle>{t.title}</CardTitle></CardHeader>
      <CardBody className="flex flex-col gap-5">
        <p className="text-sm text-muted-foreground">{t.intro}</p>

        <section aria-labelledby="invest-saved" className="flex flex-col gap-2">
          <h3 id="invest-saved" className="text-sm font-semibold">{t.saved}</h3>
          {studies.isError ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(studies.error, language) || t.listFailed}</p> : null}
          {studies.data && studies.data.length === 0 ? <p className="text-sm text-muted-foreground">{t.noneSaved}</p> : null}
          {studies.data && studies.data.length > 0 ? (
            <ul className="divide-y divide-border rounded-[var(--radius)] border border-border">
              {studies.data.map(study => (
                <li key={study.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium" dir="auto">{study.name}{open?.id === study.id ? <> <Badge tone="primary">{t.opened}</Badge></> : null}</span>
                    <span className="text-xs text-muted-foreground">{study.latest ? t.lastCheck(formatNumber(study.latest.asOfMonth), formatDateTime(study.latest.checkedAt, language)) : t.noCheck}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge tone={TONE[study.latest?.verdict ?? study.plan.verdict]}>{t.verdict[study.latest?.verdict ?? study.plan.verdict]}</Badge>
                    {study.latest && study.latest.warnings > 0 ? <Badge tone="warning">{t.warnCount(study.latest.warnings)}</Badge> : null}
                    <Checkbox checked={study.weeklySummary} disabled={weekly.isPending} onCheckedChange={on => weekly.mutate({ studyId: study.id, on })}><span className="text-sm">{t.weekly}</span></Checkbox>
                    <Button variant="secondary" onClick={() => { void openStudy(study.id); }}>{t.open}</Button>
                    <Button variant="ghost" onClick={() => setToDelete({ id: study.id, name: study.name })}>{t.delete}</Button>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {weekly.isError ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(weekly.error, language) || t.failed}</p> : null}
          {weekly.data ? <p role="status" className="text-sm">{weekly.data.kind === "locked" ? t.saveLocked : weekly.data.weeklySummary ? `${t.weeklyOn(weeklyName)}${weekly.data.mailOn ? "" : ` ${t.weeklyMailOff}`}` : t.weeklyOff(weeklyName)}</p> : null}
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t.studyName} className="min-w-0 flex-1">{props => <TextInput {...props} value={name} maxLength={120} dir="auto" onChange={event => setName(event.target.value)} />}</Field>
            <Button variant="secondary" loading={save.isPending} disabled={disabled || !name.trim()} onClick={() => save.mutate({ studyId: open?.id, name: name.trim(), data: input, cashflow: cash })}>{open ? t.saveChanges : t.save}</Button>
          </div>
          {save.data?.kind === "locked" ? <p role="status" className="text-sm">{t.saveLocked}</p> : null}
          {save.data?.kind === "saved" && !save.isPending ? <p role="status" className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />{t.savedDone}</p> : null}
          {save.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(save.error, language) || t.failed}</p> : null}
        </section>

        <section aria-labelledby="invest-facts" className="flex flex-col gap-3">
          <h3 id="invest-facts" className="text-sm font-semibold">{t.facts}</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FACTS.map(({ field, unit, optional }) => (
              <Field key={field} label={`${t.fields[field]} (${t.units[unit]})`} optional={optional} error={errorOf(field)} hint={errorOf(field) ? undefined : t.hints[field]}>
                {props => <TextInput {...props} inputMode="decimal" dir="ltr" invalid={Boolean(errorOf(field))} placeholder={field === "spentToDate" ? "" : String(actuals[field] ?? "")} value={raw[field] ?? ""}
                  onChange={event => { const text = event.target.value; setRaw(r => ({ ...r, [field]: text })); }} />}
              </Field>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button loading={monitor.isPending} disabled={disabled || errors.length > 0} onClick={() => monitor.mutate({ data: input, cashflow: cash, actuals })}>{monitor.isPending ? t.reading : stale ? t.update : t.run}</Button>
            {disabled ? <p className="text-sm text-destructive">{t.fixPlan}</p> : errors.length > 0 ? <p className="text-sm text-destructive">{t.fixFacts}</p> : null}
          </div>
          {monitor.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(monitor.error, language) || t.failed}</p> : null}
          {answer?.kind === "locked" ? <p className="text-sm">{answer.access.state === "ended" ? t.ended : t.notConnected}</p> : null}
        </section>

        {m ? (
          <div ref={resultRef} className="flex scroll-mt-4 flex-col gap-3">
            {stale ? <p role="status" className="rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.stale}</p>
              : <p role="status" className="flex items-center gap-2 rounded-lg bg-success-soft p-3 text-sm font-medium text-success-soft-foreground"><CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />{t.done}</p>}
            <p className="text-sm font-medium">{m.change.netProfit === 0 ? t.noChange : t.profitMoved(signed(m.change.netProfit))}</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[28rem] text-xs md:text-sm">
                <thead><tr className="text-muted-foreground"><th className="py-2 text-start font-medium">{t.figure}</th><th className="py-2 ps-3 text-end font-medium">{t.planCol}</th><th className="py-2 ps-3 text-end font-medium">{t.nowCol}</th></tr></thead>
                <tbody className="tabular-nums">
                  <tr className="border-t border-border"><td className="py-2">{t.netProfit}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{sar(m.plan.netProfit)}</td><td className={`whitespace-nowrap py-2 ps-3 text-end ${m.now.netProfit < 0 ? "text-destructive" : ""}`}>{sar(m.now.netProfit)}</td></tr>
                  <tr className="border-t border-border"><td className="py-2">{t.irr}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{irr(m.plan.equityIrrPercent)}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{irr(m.now.equityIrrPercent)}</td></tr>
                  <tr className="border-t border-border"><td className="py-2">{t.npv}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{sar(m.plan.equityNpv)}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{sar(m.now.equityNpv)}</td></tr>
                  <tr className="border-t border-border"><td className="py-2">{t.peak}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{sar(m.plan.peakEquity)}</td><td className="whitespace-nowrap py-2 ps-3 text-end">{sar(m.now.peakEquity)}</td></tr>
                  <tr className="border-t border-border"><td className="py-2">{t.reading_}</td><td className="py-2 ps-3 text-end"><Badge tone={TONE[m.plan.verdict.verdict]}>{t.verdict[m.plan.verdict.verdict]}</Badge></td><td className="py-2 ps-3 text-end"><Badge tone={TONE[m.now.verdict.verdict]}>{t.verdict[m.now.verdict.verdict]}</Badge></td></tr>
                </tbody>
              </table>
            </div>
            {m.drivers.length ? (
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold">{t.drivers}</p>
                <ul className="flex flex-col gap-1 text-sm">{m.drivers.map(d => <li key={d.driver}>{t.driver[d.driver]}: <bdi className="tabular-nums">{signed(d.netProfit)}</bdi></li>)}</ul>
              </div>
            ) : null}
            {m.warnings.length ? (
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold">{t.watch}</p>
                <ul className="flex list-disc flex-col gap-1 ps-5 text-sm">{m.warnings.map((w, i) => <li key={i}>{warningText(w)}</li>)}</ul>
              </div>
            ) : null}
            <p className="text-xs text-muted-foreground">{t.assume(formatPercent(m.sales.soldShare * 100, 0))}</p>
            {open && !stale ? (
              <div className="flex flex-wrap items-end gap-3 border-t border-border pt-3">
                <Field label={t.note} optional className="min-w-0 flex-1">{props => <TextInput {...props} value={note} maxLength={500} dir="auto" onChange={event => setNote(event.target.value)} />}</Field>
                <Button loading={record.isPending} onClick={() => record.mutate({ studyId: open.id, actuals, note: note.trim() || undefined })}>{t.record(open.name)}</Button>
              </div>
            ) : null}
            {record.data?.kind === "locked" ? <p role="status" className="text-sm">{t.saveLocked}</p> : null}
            {record.data?.kind === "saved" && !record.isPending ? <p role="status" className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />{t.recorded}</p> : null}
            {record.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(record.error, language) || t.failed}</p> : null}
          </div>
        ) : null}

        <Modal open={toDelete !== null} onOpenChange={next => { if (!next) setToDelete(null); }} title={t.deleteTitle(toDelete?.name ?? "")} line={t.deleteLine} confirmLabel={t.delete} danger loading={remove.isPending}
          onConfirm={() => { if (toDelete) remove.mutate({ studyId: toDelete.id }); }} />
      </CardBody>
    </Card>
  );
}

const TONE = { go: "success", review: "warning", no: "danger" } as const;

const AR = {
  title: "متابعة المشروع بعد البدء",
  intro: "أدخل ما حدث فعلاً (الشهر، المصروف، المبيع وقيمته، تكلفة البناء الآن، التأخير المتوقع) فتُقرأ دراستك عليه بجانب الخطة. احفظ الدراسة لتسجّل متابعة كل شهر وتعود إليها.",
  saved: "دراساتي المحفوظة", listFailed: "تعذر جلب دراساتك المحفوظة. حدّث الصفحة.", noneSaved: "لا دراسات محفوظة بعد.", opened: "مفتوحة", noCheck: "بلا متابعة بعد",
  lastCheck: (month: string, when: string) => `آخر متابعة: الشهر ${month}، ${when}`, warnCount: (n: number) => (n === 1 ? "تنبيه واحد" : n === 2 ? "تنبيهان" : `${formatNumber(n)} تنبيهات`),
  weekly: "ملخص أسبوعي بالبريد", weeklyOn: (name: string) => `سيصلك كل أسبوع على بريدك ملخص «${name}»: قراءته الآن مقابل الخطة. أطفئه من هنا متى شئت.`, weeklyMailOff: "البريد لم يُشغَّل في المنصة بعد، فلن يُرسل شيء حتى يُشغَّل. اختيارك محفوظ.", weeklyOff: (name: string) => `أوقفنا الملخص الأسبوعي لـ«${name}». لن يصلك عنه بريد.`,
  open: "افتح", delete: "احذف", studyName: "اسم الدراسة", save: "احفظ الدراسة", saveChanges: "احفظ التعديل على الدراسة",
  saveLocked: "الحفظ والمتابعة الدورية يفتحان بعد تأكيد الشراء من الخادم. لم يُخصم أي مبلغ.", savedDone: "حُفظت الدراسة. سجّل متابعتها من الأسفل بعد القراءة على الواقع.",
  facts: "ما حدث فعلاً", fields: { asOfMonth: "الشهر الذي وصلت إليه", spentToDate: "المصروف حتى الآن", soldArea: "المساحة المباعة", soldValue: "قيمة عقود البيع", constructionCostPerM2Now: "تكلفة البناء الآن", delayMonths: "التأخير المتوقع" } as Record<ActualsField, string>,
  units: { month: "رقم الشهر", sar: "ريال", m2: "م²", sarm2: "ريال/م²", months: "شهر" },
  hints: { asOfMonth: "شهر شراء الأرض = 0", spentToDate: "الأرض والبناء وغير المباشرة، بلا فوائد", soldArea: "تحت عقود موقّعة", soldValue: "مجموع عقود تلك المساحة", constructionCostPerM2Now: "تقديرك اليوم حتى الإنجاز", delayMonths: "أشهر فوق المدة المخططة" } as Record<ActualsField, string>,
  run: "اقرأ الدراسة على الواقع", update: "حدّث القراءة", reading: "جارٍ القراءة…", fixPlan: "صحّح أرقام المشروع أعلاه أولاً.", fixFacts: "صحّح الحقول المعلَّمة بالأحمر.",
  failed: "تعذرت العملية. حاول مرة أخرى.", ended: "انتهت مدة التجربة. القراءة مقفلة حتى يتأكد الدفع، ولا يُخصم أي مبلغ تلقائياً.", notConnected: "المتابعة على أرقامك غير متاحة في هذه النسخة بعد.",
  stale: "غيّرت أرقاماً بعد القراءة. اضغط «حدّث القراءة» لترى الجديد.", done: "تمت القراءة على الواقع. النتيجة أدناه.",
  noChange: "الدراسة كما خُططت: لم يغيّر الواقع الربح.", profitMoved: (v: string) => `تغيّر الربح الصافي عن الخطة: ${v}.`,
  figure: "البند", planCol: "الخطة", nowCol: "على الواقع", netProfit: "الربح الصافي", irr: "معدل العائد لرأس المال", npv: "صافي القيمة الحالية لرأس المال", peak: "أعلى رأس مال مطلوب", reading_: "القراءة المبدئية",
  verdict: { go: "قابل للعرض", review: "يحتاج مراجعة", no: "لا يحقق المطلوب" },
  drivers: "ما الذي حرّك الربح (كل عامل وحده)", driver: { price: "سعر البيع المحقق", cost: "تكلفة البناء", delay: "التأخير" },
  watch: "ما يستحق انتباهك",
  worse: (from: string, to: string) => `تغيّرت القراءة من «${from}» إلى «${to}».`, better: (from: string, to: string) => `تحسّنت القراءة من «${from}» إلى «${to}».`,
  priceBelow: (got: string, plan: string) => `البيع المحقق ${got} ريال للمتر، والخطة ${plan}.`, costAbove: (now: string, plan: string) => `تكلفة البناء الآن ${now} ريال للمتر، والخطة ${plan}.`,
  delay: (n: number) => `تأخير متوقع ${formatNumber(n)} ${n === 1 ? "شهر" : n === 2 ? "شهران" : n <= 10 ? "أشهر" : "شهراً"}، ويزيد الفائدة ويؤخر التحصيل.`,
  spendAhead: (actual: string, plan: string) => `المصروف ${actual} ريال، أعلى من الخطة حتى هذا الشهر (${plan}).`, spendBehind: (actual: string, plan: string) => `المصروف ${actual} ريال، أقل من الخطة حتى هذا الشهر (${plan}): تحقّق من تقدم الأعمال.`,
  assume: (share: string) => `المباع ${share} من المساحة بقيمة عقوده؛ الباقي محسوب بسعر الخطة، والمدة والتكلفة كما أدخلتهما. لا بيانات سوق ولا احتمالات.`,
  note: "ملاحظة على هذه المتابعة", record: (name: string) => `سجّل المتابعة على «${name}»`, recorded: "سُجّلت المتابعة. تظهر في دراساتك المحفوظة.",
  deleteTitle: (name: string) => `حذف «${name}»؟`, deleteLine: "تُحذف الدراسة وكل متابعاتها نهائياً.", sar: "ريال", none: "—",
};
const EN: typeof AR = {
  title: "Following the project once it starts",
  intro: "Enter what has actually happened (month, spending, sales and their value, today's construction cost, expected delay) and your study is re-read on it beside the plan. Save the study to record a follow-up each month and come back to it.",
  saved: "My saved studies", listFailed: "Your saved studies could not be loaded. Refresh the page.", noneSaved: "No saved studies yet.", opened: "Open", noCheck: "No follow-up yet",
  lastCheck: (month, when) => `Last follow-up: month ${month}, ${when}`, warnCount: n => (n === 1 ? "1 warning" : `${formatNumber(n)} warnings`),
  weekly: "Weekly email summary", weeklyOn: name => `Every week you will get an email on “${name}”: how it reads now against the plan. Switch it off here whenever you like.`, weeklyMailOff: "Email is not switched on for the platform yet, so nothing is sent until it is. Your choice is kept.", weeklyOff: name => `The weekly summary of “${name}” is off. No email will come about it.`,
  open: "Open", delete: "Delete", studyName: "Study name", save: "Save the study", saveChanges: "Save the changes to the study",
  saveLocked: "Saving and regular follow-ups open once the server confirms the purchase. Nothing was charged.", savedDone: "The study is saved. Record its follow-up below after reading it on the facts.",
  facts: "What has actually happened", fields: { asOfMonth: "Month reached", spentToDate: "Spent so far", soldArea: "Area sold", soldValue: "Value of sale contracts", constructionCostPerM2Now: "Construction cost now", delayMonths: "Expected delay" },
  units: { month: "month no.", sar: "SAR", m2: "m²", sarm2: "SAR/m²", months: "months" },
  hints: { asOfMonth: "Land purchase month = 0", spentToDate: "Land, construction and soft costs, no interest", soldArea: "Under signed contracts", soldValue: "Total of those contracts", constructionCostPerM2Now: "Your estimate today to completion", delayMonths: "Months beyond the planned period" },
  run: "Read the study on the facts", update: "Update the reading", reading: "Reading…", fixPlan: "Fix the project's figures above first.", fixFacts: "Fix the fields marked in red.",
  failed: "That did not work. Try again.", ended: "The trial has ended. The reading is locked until payment is confirmed; nothing is charged automatically.", notConnected: "Following your own figures is not available in this version yet.",
  stale: "You changed figures after the reading. Press “Update the reading” to see the new one.", done: "Read on the facts. The result is below.",
  noChange: "The study is as planned: the facts did not change the profit.", profitMoved: v => `Net profit moved from the plan: ${v}.`,
  figure: "Item", planCol: "Plan", nowCol: "On the facts", netProfit: "Net profit", irr: "Equity IRR", npv: "Equity NPV", peak: "Peak equity needed", reading_: "Initial reading",
  verdict: { go: "Presentable", review: "Needs review", no: "Falls short" },
  drivers: "What moved the profit (each factor alone)", driver: { price: "Achieved sale price", cost: "Construction cost", delay: "Delay" },
  watch: "Worth your attention",
  worse: (from, to) => `The reading changed from “${from}” to “${to}”.`, better: (from, to) => `The reading improved from “${from}” to “${to}”.`,
  priceBelow: (got, plan) => `Sales achieved ${got} SAR per m², against ${plan} in the plan.`, costAbove: (now, plan) => `Construction now costs ${now} SAR per m², against ${plan} in the plan.`,
  delay: n => `An expected delay of ${formatNumber(n)} ${n === 1 ? "month" : "months"} adds interest and pushes collections later.`,
  spendAhead: (actual, plan) => `Spending of ${actual} SAR is above the plan to this month (${plan}).`, spendBehind: (actual, plan) => `Spending of ${actual} SAR is below the plan to this month (${plan}): check progress on site.`,
  assume: share => `${share} of the area is sold at its contract value; the rest is counted at the planned price, with the period and cost as you entered them. No market data and no probabilities.`,
  note: "Note on this follow-up", record: name => `Record the follow-up on “${name}”`, recorded: "The follow-up is recorded. It shows in your saved studies.",
  deleteTitle: name => `Delete “${name}”?`, deleteLine: "The study and all its follow-ups are deleted for good.", sar: "SAR", none: "—",
};
const UR: typeof AR = {
  title: "منصوبہ شروع ہونے کے بعد پیروی",
  intro: "جو واقعی ہوا وہ درج کریں (مہینہ، خرچ، فروخت اور اس کی قیمت، آج کی تعمیراتی لاگت، متوقع تاخیر) تو آپ کا مطالعہ منصوبے کے ساتھ اس پر دوبارہ پڑھا جائے گا۔ ہر ماہ جائزہ درج کرنے اور واپس آنے کے لیے مطالعہ محفوظ کریں۔",
  saved: "میرے محفوظ مطالعے", listFailed: "آپ کے محفوظ مطالعے لوڈ نہیں ہو سکے۔ صفحہ تازہ کریں۔", noneSaved: "ابھی کوئی محفوظ مطالعہ نہیں۔", opened: "کھلا ہوا", noCheck: "ابھی کوئی جائزہ نہیں",
  lastCheck: (month, when) => `آخری جائزہ: مہینہ ${month}، ${when}`, warnCount: n => `${formatNumber(n)} انتباہ`,
  weekly: "ہفتہ وار ای میل خلاصہ", weeklyOn: name => `ہر ہفتے آپ کو «${name}» کی ای میل ملے گی: منصوبے کے مقابلے میں اس کی موجودہ صورت۔ جب چاہیں یہاں سے بند کریں۔`, weeklyMailOff: "پلیٹ فارم پر ای میل ابھی چالو نہیں، اس لیے چالو ہونے تک کچھ نہیں بھیجا جائے گا۔ آپ کا انتخاب محفوظ ہے۔", weeklyOff: name => `«${name}» کا ہفتہ وار خلاصہ بند ہے۔ اس کے بارے میں کوئی ای میل نہیں آئے گی۔`,
  open: "کھولیں", delete: "حذف کریں", studyName: "مطالعے کا نام", save: "مطالعہ محفوظ کریں", saveChanges: "مطالعے میں تبدیلیاں محفوظ کریں",
  saveLocked: "محفوظ کرنا اور باقاعدہ جائزے سرور پر خریداری کی تصدیق کے بعد کھلتے ہیں۔ کچھ وصول نہیں ہوا۔", savedDone: "مطالعہ محفوظ ہو گیا۔ حقائق پر پڑھنے کے بعد نیچے اس کا جائزہ درج کریں۔",
  facts: "جو واقعی ہوا", fields: { asOfMonth: "پہنچا ہوا مہینہ", spentToDate: "اب تک خرچ", soldArea: "فروخت شدہ رقبہ", soldValue: "فروخت کے معاہدوں کی قیمت", constructionCostPerM2Now: "اب تعمیراتی لاگت", delayMonths: "متوقع تاخیر" },
  units: { month: "مہینہ نمبر", sar: "ریال", m2: "م²", sarm2: "ریال/م²", months: "مہینے" },
  hints: { asOfMonth: "زمین کی خریداری کا مہینہ = 0", spentToDate: "زمین، تعمیر اور بالواسطہ لاگت، سود کے بغیر", soldArea: "دستخط شدہ معاہدوں کے تحت", soldValue: "ان معاہدوں کا مجموعہ", constructionCostPerM2Now: "تکمیل تک آج کا آپ کا اندازہ", delayMonths: "منصوبہ بند مدت سے زائد مہینے" },
  run: "مطالعہ حقائق پر پڑھیں", update: "پڑھائی تازہ کریں", reading: "پڑھا جا رہا ہے…", fixPlan: "پہلے اوپر منصوبے کے اعداد درست کریں۔", fixFacts: "سرخ نشان والے خانے درست کریں۔",
  failed: "یہ کام نہیں ہوا۔ دوبارہ کوشش کریں۔", ended: "آزمائش ختم ہو گئی۔ ادائیگی کی تصدیق تک پڑھائی بند ہے؛ خودکار طور پر کچھ وصول نہیں ہوتا۔", notConnected: "آپ کے اعداد کی پیروی اس ورژن میں ابھی دستیاب نہیں۔",
  stale: "پڑھائی کے بعد آپ نے اعداد بدلے۔ نیا دیکھنے کے لیے «پڑھائی تازہ کریں» دبائیں۔", done: "حقائق پر پڑھ لیا گیا۔ نتیجہ نیچے ہے۔",
  noChange: "مطالعہ منصوبے کے مطابق ہے: حقائق نے منافع نہیں بدلا۔", profitMoved: v => `خالص منافع منصوبے سے بدلا: ${v}۔`,
  figure: "مد", planCol: "منصوبہ", nowCol: "حقائق پر", netProfit: "خالص منافع", irr: "ایکویٹی IRR", npv: "ایکویٹی NPV", peak: "زیادہ سے زیادہ درکار سرمایہ", reading_: "ابتدائی پڑھائی",
  verdict: { go: "پیش کرنے کے قابل", review: "جائزہ درکار", no: "مطلوب پورا نہیں" },
  drivers: "منافع کو کس نے بدلا (ہر عامل الگ)", driver: { price: "حاصل شدہ فروخت قیمت", cost: "تعمیراتی لاگت", delay: "تاخیر" },
  watch: "توجہ کے قابل",
  worse: (from, to) => `پڑھائی «${from}» سے «${to}» ہو گئی۔`, better: (from, to) => `پڑھائی «${from}» سے بہتر ہو کر «${to}» ہو گئی۔`,
  priceBelow: (got, plan) => `حاصل شدہ فروخت ${got} ریال فی م²، منصوبے میں ${plan}۔`, costAbove: (now, plan) => `تعمیر اب ${now} ریال فی م²، منصوبے میں ${plan}۔`,
  delay: n => `${formatNumber(n)} مہینے کی متوقع تاخیر سود بڑھاتی اور وصولی مؤخر کرتی ہے۔`,
  spendAhead: (actual, plan) => `${actual} ریال خرچ اس مہینے تک کے منصوبے (${plan}) سے زیادہ ہے۔`, spendBehind: (actual, plan) => `${actual} ریال خرچ اس مہینے تک کے منصوبے (${plan}) سے کم ہے: سائٹ پر پیش رفت دیکھیں۔`,
  assume: share => `رقبے کا ${share} معاہدوں کی قیمت پر فروخت ہوا؛ باقی منصوبہ بند قیمت پر گنا گیا، مدت اور لاگت جیسے آپ نے درج کیں۔ کوئی مارکیٹ ڈیٹا یا احتمال نہیں۔`,
  note: "اس جائزے پر نوٹ", record: name => `«${name}» پر جائزہ درج کریں`, recorded: "جائزہ درج ہو گیا۔ یہ آپ کے محفوظ مطالعوں میں نظر آتا ہے۔",
  deleteTitle: name => `«${name}» حذف کریں؟`, deleteLine: "مطالعہ اور اس کے تمام جائزے ہمیشہ کے لیے حذف ہو جائیں گے۔", sar: "ریال", none: "—",
};
const TEXT = { ar: AR, en: EN, ur: UR };
