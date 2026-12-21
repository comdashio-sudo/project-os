// «تقرير الإنتاجية» (owner's order 10-12 09:34): for each activity, what one labour hour and one equipment hour produced — actual, target and variance —
// from the daily reports (pmc.productivityReport). A quantity is divided only by the hours recorded for the same activity in the same report, the total
// of an activity is Σ quantities ÷ Σ hours, and activities are never added together. Where an input is missing the cell says «بيانات غير مكتملة» and why;
// nothing is estimated. Filters: project (this page is the project's; the list switches project), block, activity and period.
import React, { useState } from "react";
import { useLocation, useParams } from "wouter";
import { Badge, DataTable, Field, Select, TextInput, type Column } from "@/components/ds";
import { formatNumber } from "@/components/ds/format";
import { Button } from "@/components/ui/button";
import { CheckedForm } from "@/components/CheckedForm";
import { ExportExcelButton } from "@/components/ExportExcelButton";
import { ItemMultiSelect } from "@/components/ItemMultiSelect";
import { ReportFilterSummary, type ReportBadge } from "@/components/ReportFilterSummary";
import { PageMain, PageTitle } from "@/components/pageFrame";
import { SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { useCan } from "@/lib/permissions";
import { trpc } from "@/lib/trpc";
import { projectErrorCode } from "@/lib/errorCode";
import { projectErrorMessages } from "@shared/projectErrors";
import { periodFor, siteToday } from "@/lib/periodRange";
import { MEASURE_UNITS, type MeasureUnit, type ResourceFigure } from "@shared/activityProductivity";
import { activityItemLabel } from "@shared/activityCodes";

const ALL = "__all";
type Kind = "thisWeek" | "lastWeek" | "thisMonth" | "lastMonth" | "custom";
const text = {
  ar: {
    title: "تقرير الإنتاجية", intro: "لكل نشاط: ما أنتجته ساعة العامل وساعة المعدة — الفعلي والمستهدف والانحراف — من التقارير اليومية. الكمية تُقسم على ساعات النشاط نفسه في التقرير نفسه، وإجمالي النشاط = مجموع الكميات ÷ مجموع الساعات. لا تُجمع أنشطة مختلفة معًا.",
    project: "المشروع", block: "البلوك", activity: "النشاط", all: "الكل", period: "الفترة", thisWeek: "هذا الأسبوع (من الأحد)", lastWeek: "الأسبوع الماضي", thisMonth: "هذا الشهر", lastMonth: "الشهر الماضي", custom: "نطاق محدد", from: "من", to: "إلى",
    unit: "الوحدة", quantity: "الكمية المنفذة", labourHours: "ساعات العمالة", equipmentHours: "ساعات المعدات", actual: "الفعلي", target: "المستهدف", variance: "الانحراف",
    labour: "إنتاجية العمالة", equipment: "إنتاجية المعدات", perLabourHour: "ساعة عامل", perEquipmentHour: "ساعة معدة",
    incomplete: "بيانات غير مكتملة", NO_HOURS: "كمية مسجلة بلا ساعات مرتبطة بالنشاط", NO_QUANTITY: "ساعات مسجلة بلا كمية منفذة", NO_REPORTS: "لا كمية ولا ساعات مسجلة لهذا النشاط في الفترة",
    noUnit: "بلا وحدة", noTarget: "لم يُحدَّد", none: "لا تقارير يومية فيها كمية أو ساعات مرتبطة بنشاط في هذه الفترة.", byActivity: "الأنشطة", byDay: "أيام النشاط", day: "اليوم", total: "الإجمالي (مجموع الكميات ÷ مجموع الساعات)",
    setAside: (withoutHours: number, withoutQuantity: number) => `خارج الحساب: ${withoutHours} تقرير بكمية بلا ساعات، و${withoutQuantity} بساعات بلا كمية`,
    outsideBlock: (count: number) => `${count} تقرير نُفّذ فيه النشاط في أكثر من بلوك؛ ساعاته لا تُوزَّع على بلوك واحد فلم يُحسب هنا`,
    settings: "وحدة القياس والمستهدف", settingsHint: "لكل نشاط: وحدة كميته، والمستهدف لكل ساعة عامل ولكل ساعة معدة. اترك المستهدف فارغًا إن لم يُحدَّد.", labourTarget: "المستهدف لكل ساعة عامل", equipmentTarget: "المستهدف لكل ساعة معدة", pickActivity: "اختر النشاط", save: "حفظ", saved: "حُفظ.", importTargets: "استيراد المستهدفات من Excel", importHint: "ملف بصف لكل نشاط (الرمز، الوحدة، المستهدفان)؛ يعرض قبل الحفظ ما سيحدث لكل صف.", unitChange: "لهذا النشاط كميات في تقارير يومية سابقة سُجّلت بالوحدة الحالية. إن غيّرت الوحدة فستُقرأ تلك الكميات بالوحدة الجديدة، ويُسجَّل التغيير وعدد التقارير في التدقيق.", confirmUnitChange: "أؤكد تغيير الوحدة",
    units: { m2: "م²", m3: "م³", lm: "م.ط", piece: "قطعة", ton: "طن", kg: "كجم" } as Record<MeasureUnit, string>,
  },
  en: {
    title: "Productivity report", intro: "Per activity: what one labour hour and one equipment hour produced — actual, target and variance — from the daily reports. A quantity is divided by the hours of the same activity in the same report, and an activity's total = Σ quantities ÷ Σ hours. Different activities are never added together.",
    project: "Project", block: "Block", activity: "Activity", all: "All", period: "Period", thisWeek: "This week (from Sunday)", lastWeek: "Last week", thisMonth: "This month", lastMonth: "Last month", custom: "Custom range", from: "From", to: "To",
    unit: "Unit", quantity: "Executed quantity", labourHours: "Labour hours", equipmentHours: "Equipment hours", actual: "Actual", target: "Target", variance: "Variance",
    labour: "Labour productivity", equipment: "Equipment productivity", perLabourHour: "labour hour", perEquipmentHour: "equipment hour",
    incomplete: "Incomplete data", NO_HOURS: "a quantity with no hours linked to the activity", NO_QUANTITY: "hours with no executed quantity", NO_REPORTS: "no quantity and no hours recorded for this activity in the period",
    noUnit: "no unit", noTarget: "not set", none: "No daily report in this period has a quantity or hours linked to an activity.", byActivity: "Activities", byDay: "The activity's days", day: "Day", total: "Total (Σ quantities ÷ Σ hours)",
    setAside: (withoutHours: number, withoutQuantity: number) => `Set aside: ${withoutHours} report(s) with a quantity and no hours, ${withoutQuantity} with hours and no quantity`,
    outsideBlock: (count: number) => `${count} report(s) worked the activity in more than one block; their hours cannot be split to one block, so they are not counted here`,
    settings: "Unit and target", settingsHint: "Per activity: the unit of its quantity, and the target per labour hour and per equipment hour. Leave a target empty if it is not set.", labourTarget: "Target per labour hour", equipmentTarget: "Target per equipment hour", pickActivity: "Pick the activity", save: "Save", saved: "Saved.", importTargets: "Import the targets from Excel", importHint: "A file with one row per activity (code, unit, the two targets); before saving it shows what each row will do.", unitChange: "This activity has quantities in earlier daily reports, written in the current unit. If you change the unit those quantities are read in the new one, and the change and the number of reports are audited.", confirmUnitChange: "Confirm the unit change",
    units: { m2: "m²", m3: "m³", lm: "lm", piece: "piece", ton: "ton", kg: "kg" } as Record<MeasureUnit, string>,
  },
  ur: {
    title: "پیداواری رپورٹ", intro: "ہر سرگرمی کے لیے: ایک مزدور گھنٹے اور ایک مشین گھنٹے کی پیداوار — اصل، ہدف اور فرق — روزانہ رپورٹس سے۔ مقدار اسی رپورٹ میں اسی سرگرمی کے گھنٹوں پر تقسیم ہوتی ہے، اور سرگرمی کا کل = مقداروں کا مجموعہ ÷ گھنٹوں کا مجموعہ۔ مختلف سرگرمیاں آپس میں جمع نہیں ہوتیں۔",
    project: "منصوبہ", block: "بلاک", activity: "سرگرمی", all: "سب", period: "مدت", thisWeek: "اس ہفتے (اتوار سے)", lastWeek: "پچھلا ہفتہ", thisMonth: "اس مہینے", lastMonth: "پچھلا مہینہ", custom: "مخصوص حد", from: "از", to: "تک",
    unit: "اکائی", quantity: "انجام شدہ مقدار", labourHours: "مزدور گھنٹے", equipmentHours: "مشین گھنٹے", actual: "اصل", target: "ہدف", variance: "فرق",
    labour: "مزدور کی پیداوار", equipment: "مشین کی پیداوار", perLabourHour: "مزدور گھنٹہ", perEquipmentHour: "مشین گھنٹہ",
    incomplete: "نامکمل ڈیٹا", NO_HOURS: "مقدار درج ہے مگر سرگرمی سے منسلک گھنٹے نہیں", NO_QUANTITY: "گھنٹے درج ہیں مگر انجام شدہ مقدار نہیں", NO_REPORTS: "اس مدت میں اس سرگرمی کی نہ مقدار درج ہے نہ گھنٹے",
    noUnit: "اکائی نہیں", noTarget: "مقرر نہیں", none: "اس مدت کی کسی روزانہ رپورٹ میں سرگرمی سے منسلک مقدار یا گھنٹے نہیں۔", byActivity: "سرگرمیاں", byDay: "سرگرمی کے دن", day: "دن", total: "کل (مقداروں کا مجموعہ ÷ گھنٹوں کا مجموعہ)",
    setAside: (withoutHours: number, withoutQuantity: number) => `حساب سے باہر: ${withoutHours} رپورٹ مقدار کے ساتھ بغیر گھنٹوں کے، ${withoutQuantity} گھنٹوں کے ساتھ بغیر مقدار کے`,
    outsideBlock: (count: number) => `${count} رپورٹ میں سرگرمی ایک سے زیادہ بلاک میں ہوئی؛ اس کے گھنٹے ایک بلاک پر تقسیم نہیں ہو سکتے، اس لیے یہاں شمار نہیں`,
    settings: "اکائی اور ہدف", settingsHint: "ہر سرگرمی کے لیے: اس کی مقدار کی اکائی، اور فی مزدور گھنٹہ اور فی مشین گھنٹہ ہدف۔ ہدف مقرر نہ ہو تو خالی چھوڑ دیں۔", labourTarget: "فی مزدور گھنٹہ ہدف", equipmentTarget: "فی مشین گھنٹہ ہدف", pickActivity: "سرگرمی منتخب کریں", save: "محفوظ کریں", saved: "محفوظ ہو گیا۔", importTargets: "اہداف Excel سے درآمد کریں", importHint: "ہر سرگرمی کی ایک قطار والی فائل (کوڈ، اکائی، دونوں ہدف)؛ محفوظ کرنے سے پہلے ہر قطار کا اثر دکھاتی ہے۔", unitChange: "اس سرگرمی کی مقداریں پچھلی روزانہ رپورٹس میں موجودہ اکائی میں درج ہیں۔ اکائی بدلنے پر وہ مقداریں نئی اکائی میں پڑھی جائیں گی، اور تبدیلی اور رپورٹس کی تعداد آڈٹ میں درج ہوگی۔", confirmUnitChange: "اکائی کی تبدیلی کی تصدیق کریں",
    units: { m2: "م²", m3: "م³", lm: "م.ط", piece: "عدد", ton: "ٹن", kg: "کلوگرام" } as Record<MeasureUnit, string>,
  },
};

export default function ActivityProductivity() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const [, navigate] = useLocation();
  const { language, isArabic } = useLanguage();
  const t = pickLanguage(language, text);
  const today = siteToday();
  const [kind, setKind] = useState<Kind>("thisMonth"); const [customFrom, setCustomFrom] = useState(""); const [customTo, setCustomTo] = useState("");
  const [block, setBlock] = useState(ALL); const [chosenItems, setChosenItems] = useState<string[]>([]); const activity = chosenItems.length === 1 ? chosenItems[0] : ALL;
  const range = kind === "custom" ? (customFrom && customTo && customFrom <= customTo ? { from: customFrom, to: customTo } : null) : periodFor(kind, today);
  const query = trpc.pmc.productivityReport.useQuery({ tenantId, projectId, ...(range ?? { from: today, to: today }), ...(block !== ALL ? { blockCode: block } : {}), ...(chosenItems.length ? { activityCodes: chosenItems } : {}) }, { enabled: Boolean(tenantId && projectId && range) });
  const projects = trpc.projects.list.useQuery({ tenantId }, { enabled: Boolean(tenantId) });
  const canManage = useCan("project.pmc.manage", projectId);
  const utils = trpc.useUtils();
  const [form, setForm] = useState<{ activityCode: string; measureUnit: MeasureUnit; labourTarget: string; equipmentTarget: string }>({ activityCode: "", measureUnit: "m2", labourTarget: "", equipmentTarget: "" });
  const save = trpc.pmc.saveProductivitySetting.useMutation({ onSuccess: () => { void utils.pmc.productivityReport.invalidate(); } });
  // Q-98 (3): the server refuses to change the unit of an activity with quantities in daily reports until it is confirmed; the refusal turns into the confirmation
  const saveErrorCode = save.error ? projectErrorCode(save.error) : null;
  const needsUnitConfirm = saveErrorCode === "PROJECT_OS_PRODUCTIVITY_UNIT_CHANGE_NEEDS_CONFIRM";
  const data = query.data;
  type Row = NonNullable<typeof data>["rows"][number];
  const unitLabel = (unit: MeasureUnit | null) => (unit ? t.units[unit] : t.noUnit);
  const number = (value: number, places = 3) => <bdi dir="ltr">{formatNumber(value, places)}</bdi>;
  const rate = (value: number, unit: MeasureUnit | null, per: string) => <span className="whitespace-nowrap"><bdi dir="ltr">{formatNumber(value, 3)}</bdi> {unitLabel(unit)}/{per}</span>;
  /** One resource's cells: the figure, or «بيانات غير مكتملة» with the reason — never a zero standing in for a missing input. */
  const actualCell = (figure: ResourceFigure, unit: MeasureUnit | null, per: string, testId: string) => (figure.actual === null
    ? <span data-incomplete={testId} className="inline-flex flex-col gap-0.5"><Badge tone="warning">{t.incomplete}</Badge><span className="text-xs text-muted-foreground">{t[figure.missing ?? "NO_REPORTS"]}</span></span>
    : <span data-actual={testId} className="font-semibold">{rate(figure.actual, unit, per)}</span>);
  const targetCell = (figure: ResourceFigure, unit: MeasureUnit | null, per: string) => (figure.target === null ? <span className="text-muted-foreground">{t.noTarget}</span> : rate(figure.target, unit, per));
  const varianceCell = (figure: ResourceFigure) => (figure.variance === null ? <span className="text-muted-foreground">—</span>
    : <span data-variance className={`whitespace-nowrap font-medium ${figure.variance < 0 ? "text-danger-soft-foreground" : "text-success-soft-foreground"}`}><bdi dir="ltr">{figure.variance > 0 ? "+" : ""}{formatNumber(figure.variance, 3)}{figure.variancePercent === null ? "" : ` (${figure.variancePercent > 0 ? "+" : ""}${formatNumber(figure.variancePercent, 1)}%)`}</bdi></span>);
  type Resource = "labour" | "equipment";
  const per = (resource: Resource) => (resource === "labour" ? t.perLabourHour : t.perEquipmentHour);
  /** The six columns of one resource: quantity and hours of the matched reports, then actual, target and variance. */
  const figureColumns = <R,>(resource: Resource, of: (row: R) => { figure: ResourceFigure; unit: MeasureUnit | null; key: string }): Column<R>[] => [
    { key: "quantity", header: t.quantity, numeric: true, render: row => { const cell = of(row); return cell.figure.actual === null ? "—" : <span className="whitespace-nowrap">{number(cell.figure.quantity)} {unitLabel(cell.unit)}</span>; } },
    { key: "hours", header: resource === "labour" ? t.labourHours : t.equipmentHours, numeric: true, render: row => (of(row).figure.actual === null ? "—" : number(of(row).figure.hours, 2)) },
    { key: "actual", header: t.actual, render: row => actualCell(of(row).figure, of(row).unit, per(resource), `${resource}-${of(row).key}`) },
    { key: "target", header: t.target, render: row => targetCell(of(row).figure, of(row).unit, per(resource)) },
    { key: "variance", header: t.variance, render: row => varianceCell(of(row).figure) },
  ];
  const activityName = (row: Row) => (language === "en" && row.nameEn ? row.nameEn : row.name);
  const columns = (resource: Resource): Column<Row>[] => [
    { key: "activity", header: t.activity, render: row => {
      const figure = row[resource]; const aside = figure.reportsWithoutHours + figure.reportsWithoutQuantity;
      return <span className="inline-flex flex-col gap-0.5"><span className="whitespace-normal font-medium">{activityItemLabel(row.activityCode, activityName(row))}</span>
        {aside > 0 && figure.actual !== null ? <span data-set-aside className="text-xs text-muted-foreground">{t.setAside(figure.reportsWithoutHours, figure.reportsWithoutQuantity)}</span> : null}
        {row.reportsOutsideBlock > 0 ? <span data-outside-block className="text-xs text-muted-foreground">{t.outsideBlock(row.reportsOutsideBlock)}</span> : null}</span>;
    } },
    ...figureColumns<Row>(resource, row => ({ figure: row[resource], unit: row.measureUnit, key: row.activityCode })),
  ];
  const single = activity !== ALL ? data?.rows.find(row => row.activityCode === activity) : undefined;
  type Day = { date: string; labour: ResourceFigure; equipment: ResourceFigure };
  const dayRows: Day[] = single ? [...single.days, { date: t.total, labour: single.labour, equipment: single.equipment }] : [];
  const dayColumns = (resource: Resource): Column<Day>[] => [{ key: "date", header: t.day, render: row => <span className={`whitespace-nowrap ${row.date === t.total ? "font-semibold" : ""}`}><bdi>{row.date}</bdi></span> }, ...figureColumns<Day>(resource, row => ({ figure: row[resource], unit: single?.measureUnit ?? null, key: row.date }))];
  const exportValue = (figure: ResourceFigure, pick: "actual" | "target" | "variance") => figure[pick];
  const exportColumns = [
    { header: t.activity, value: (row: Row) => activityItemLabel(row.activityCode, activityName(row)) }, { header: t.unit, value: (row: Row) => unitLabel(row.measureUnit) },
    { header: `${t.labour} · ${t.quantity}`, kind: "number" as const, value: (row: Row) => (row.labour.actual === null ? null : row.labour.quantity) },
    { header: t.labourHours, kind: "number" as const, value: (row: Row) => (row.labour.actual === null ? null : row.labour.hours) },
    { header: `${t.labour} · ${t.actual}`, kind: "number" as const, value: (row: Row) => exportValue(row.labour, "actual") }, { header: `${t.labour} · ${t.target}`, kind: "number" as const, value: (row: Row) => exportValue(row.labour, "target") }, { header: `${t.labour} · ${t.variance}`, kind: "number" as const, value: (row: Row) => exportValue(row.labour, "variance") },
    { header: `${t.equipment} · ${t.quantity}`, kind: "number" as const, value: (row: Row) => (row.equipment.actual === null ? null : row.equipment.quantity) },
    { header: t.equipmentHours, kind: "number" as const, value: (row: Row) => (row.equipment.actual === null ? null : row.equipment.hours) },
    { header: `${t.equipment} · ${t.actual}`, kind: "number" as const, value: (row: Row) => exportValue(row.equipment, "actual") }, { header: `${t.equipment} · ${t.target}`, kind: "number" as const, value: (row: Row) => exportValue(row.equipment, "target") }, { header: `${t.equipment} · ${t.variance}`, kind: "number" as const, value: (row: Row) => exportValue(row.equipment, "variance") },
  ];
  // a chosen item is named by its weights-table name (its own code beside it when it has one), never by the generated key
  const itemName = (code: string) => { const found = (data?.activities ?? []).find(item => item.code === code); return activityItemLabel(code, found ? (language === "en" && found.nameEn ? found.nameEn : found.name) : null); };
  const filtersText = [range ? `${t.period}: ${range.from} → ${range.to}` : null, block !== ALL ? `${t.block}: ${block}` : null, chosenItems.length ? `${t.activity}: ${chosenItems.map(itemName).join("، ")}` : null].filter(Boolean).join(" · ") || undefined;
  const pickSetting = (code: string) => { const current = data?.settings.find(setting => setting.activityCode === code); setForm({ activityCode: code, measureUnit: current?.measureUnit ?? "m2", labourTarget: current?.labourTarget == null ? "" : String(current.labourTarget), equipmentTarget: current?.equipmentTarget == null ? "" : String(current.equipmentTarget) }); };
  const target = (value: string) => (value.trim() === "" ? null : Number(value));
  const formValid = Boolean(form.activityCode) && [form.labourTarget, form.equipmentTarget].every(value => value.trim() === "" || Number(value) > 0);

  return (
    <PageMain className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
      <PageTitle title={t.title} description={t.intro} />
      <SourceNotice query={query} isArabic={isArabic} title={t.title} />
      <div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4" data-productivity-filters>
        <Field label={t.project}>{props => <Select id={props.id} options={(projects.data ?? []).map(project => ({ value: project.id, label: `${project.code} · ${project.name}` })).concat(projects.data?.some(project => project.id === projectId) ? [] : [{ value: projectId, label: "—" }])} value={projectId} disabled={projects.isError || !projects.data}
          onValueChange={value => { if (value !== projectId) navigate(`/projects/${tenantId}/${value}/productivity`); }} />}</Field>
        <Field label={t.block}>{props => <Select id={props.id} options={[{ value: ALL, label: t.all }, ...(data?.blocks ?? []).map(code => ({ value: code, label: code }))]} value={block} onValueChange={setBlock} />}</Field>
        <ItemMultiSelect label={t.activity} items={(data?.activities ?? []).map(item => ({ code: item.code, name: language === "en" && item.nameEn ? item.nameEn : item.name }))} selected={chosenItems} onChange={setChosenItems} />
        <Field label={t.period}>{props => <Select id={props.id} options={(["thisWeek", "lastWeek", "thisMonth", "lastMonth", "custom"] as const).map(value => ({ value, label: t[value] }))} value={kind} onValueChange={value => setKind(value as Kind)} />}</Field>
        {kind === "custom" ? <><Field label={t.from}>{props => <TextInput id={props.id} type="date" value={customFrom} max={customTo || undefined} onChange={event => setCustomFrom(event.target.value)} />}</Field>
          <Field label={t.to}>{props => <TextInput id={props.id} type="date" value={customTo} min={customFrom || undefined} onChange={event => setCustomTo(event.target.value)} />}</Field></> : null}
      </div>
      {/* owner's order 13-12 14:31: what the report shows, in view: the count, the period and the chosen filters, each of which comes off alone */}
      <ReportFilterSummary count={data?.rows.length ?? 0} countLabel={t.activity} loaded={Boolean(data)} period={range ? `${range.from} → ${range.to}` : null}
        badges={[...(block !== ALL ? [{ key: "block", label: `${t.block}: ${block}`, onRemove: () => setBlock(ALL) }] : []), ...chosenItems.map(code => ({ key: `activity:${code}`, label: `${t.activity}: ${itemName(code)}`, onRemove: () => setChosenItems(chosenItems.filter(item => item !== code)) }))] as ReportBadge[]}
        onClear={() => { setBlock(ALL); setChosenItems([]); }} />
      {(["labour", "equipment"] as const).map(resource => (
        <section key={resource} className="flex min-w-0 flex-col gap-2" data-productivity={resource}>
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{t[resource]}</h2>{resource === "labour" ? <ExportExcelButton filters={filtersText} fileName="activity-productivity" sheetName={t.title} title={t.title} rows={data?.rows ?? []} columns={exportColumns} /> : null}</div>
          <DataTable caption={t[resource]} columns={columns(resource)} rows={data?.rows ?? []} rowKey={row => row.activityCode} empty={data ? t.none : undefined} />
          {single ? <div data-productivity-days={resource} className="flex min-w-0 flex-col gap-2"><h3 className="text-base font-semibold">{t.byDay}: {activityItemLabel(single.activityCode, activityName(single))}</h3>
            <DataTable caption={`${t.byDay} · ${t[resource]}`} columns={dayColumns(resource)} rows={dayRows} rowKey={row => row.date} /></div> : null}
        </section>
      ))}
      {canManage ? (
        <section className="flex flex-col gap-2 rounded-xl border bg-card p-4" data-productivity-settings>
          <h2 className="text-lg font-semibold">{t.settings}</h2>
          <p className="text-sm text-muted-foreground">{t.settingsHint}</p>
          <p className="text-sm"><a data-import-targets className="font-medium text-primary underline underline-offset-4" href={`/projects/${tenantId}/${projectId}/pmc?tab=import&kind=productivityTargets`}>{t.importTargets}</a> <span className="text-muted-foreground">— {t.importHint}</span></p>
          <CheckedForm className="grid gap-3 md:grid-cols-5" onSubmit={event => { event.preventDefault(); if (formValid) save.mutate({ tenantId, projectId, activityCode: form.activityCode, measureUnit: form.measureUnit, labourTarget: target(form.labourTarget), equipmentTarget: target(form.equipmentTarget) }); }}>
            <Field label={t.activity}>{props => <Select id={props.id} placeholder={t.pickActivity} options={(data?.activities ?? []).map(item => ({ value: item.code, label: activityItemLabel(item.code, item.name) }))} value={form.activityCode || undefined} onValueChange={pickSetting} />}</Field>
            <Field label={t.unit}>{props => <Select id={props.id} options={MEASURE_UNITS.map(unit => ({ value: unit, label: t.units[unit] }))} value={form.measureUnit} onValueChange={value => setForm(current => ({ ...current, measureUnit: value as MeasureUnit }))} />}</Field>
            <Field label={t.labourTarget}>{props => <TextInput id={props.id} type="number" inputMode="decimal" min="0" step="any" value={form.labourTarget} onChange={event => setForm(current => ({ ...current, labourTarget: event.target.value }))} />}</Field>
            <Field label={t.equipmentTarget}>{props => <TextInput id={props.id} type="number" inputMode="decimal" min="0" step="any" value={form.equipmentTarget} onChange={event => setForm(current => ({ ...current, equipmentTarget: event.target.value }))} />}</Field>
            <div className="flex items-end"><Button type="submit" className="min-h-11" disabled={save.isPending || !formValid}>{t.save}</Button></div>
          </CheckedForm>
          {save.isSuccess ? <p role="status" className="text-sm text-success-soft-foreground">{t.saved}</p> : null}
          {needsUnitConfirm ? (
            <div role="alert" data-unit-change-confirm className="flex flex-col gap-2 rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">
              <p>{t.unitChange}</p>
              <div><Button type="button" variant="outline" className="min-h-11" disabled={save.isPending} onClick={() => save.mutate({ tenantId, projectId, activityCode: form.activityCode, measureUnit: form.measureUnit, labourTarget: target(form.labourTarget), equipmentTarget: target(form.equipmentTarget), confirmUnitChange: true })}>{t.confirmUnitChange}</Button></div>
            </div>
          ) : save.isError ? <p role="alert" className="text-sm text-danger-soft-foreground">{saveErrorCode && saveErrorCode in projectErrorMessages ? projectErrorMessages[saveErrorCode as keyof typeof projectErrorMessages][language] : save.error.message}</p> : null}
        </section>
      ) : null}
    </PageMain>
  );
}
