import React, { useMemo, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { Select } from "@/components/ds";
import { formatAmount, formatDate, formatNumber } from "@/components/ds/format";
import { ExportExcelButton } from "@/components/ExportExcelButton";
import type { ExportColumn } from "@/lib/excelExport";
import { activityItemLabel } from "@shared/activityCodes";

type When = Date | string | null;
type RatioReason = "no_evm_snapshot" | "bac_zero" | "pv_zero" | "ac_zero";
type Ratio = { value: number | null; reason: RatioReason | null };
export type PmoScheduleRowView = {
  projectId: string; code: string; name: string;
  dataDate: When; dataAgeDays: number | null; stale: boolean; hasBaseline: boolean;
  activities: number; completedActivities: number;
  finish: { baseline: When; current: When; actual: When; forecast: When; forecastSource: "project_forecast" | "current_schedule" | null; currentVsBaselineDays: number | null; forecastVsBaselineDays: number | null; forecastConflictDays?: number | null };
  progress: { plannedToDate: number | null; actual: number | null; variance: number | null };
  milestones: { total: number; achieved: number; late: number; rows: { code: string; name: string; baselineAt: When; plannedAt: When; actualAt: When; varianceDays: number | null; state: "achieved" | "late" | "on_track" | "no_date" }[] };
  criticalPath: { count: number | null; named: { code: string; name: string; plannedStartAt: When; plannedFinishAt: When }[]; reason: "no_float" | "no_schedule" | null };
  spi: Ratio; cpi: Ratio;
};
type Named = { id: string; code: string; name: string };
type Unit = "m2" | "m3" | "lm" | "piece" | "ton" | "kg";
type Worst = { activityCode: string; name: string; nameEn: string | null; measureUnit: Unit | null; actual: number; target: number; variancePercent: number } | null;
type ResourceSummaryView = { measured: number; withTarget: number; belowTarget: number; incomplete: number; worst: Worst };
export type PmoProductivityProjectView = { projectId: string; code: string; name: string; reason: "no_pmc_access" | "source_failed" | null;
  summary: { activities: number; labour: ResourceSummaryView; equipment: ResourceSummaryView; reason: "no_reports" | null } | null };
export type ProductivityPeriod = "thisWeek" | "lastWeek" | "thisMonth" | "lastMonth";
/** Q-103 (batch 3b): the productivity of the period, read apart from the schedule — its failure leaves the schedule table standing. */
export type PmoProductivityInput = { period: ProductivityPeriod; onPeriod: (period: ProductivityPeriod) => void; from: string; to: string; state: "loading" | "error" | "ready"; projects: PmoProductivityProjectView[]; onRetry: () => void };
type ProjectLink = { id: string; portfolioId: string | null; programId: string | null };

/**
 * Q-103 (batch 2): the PMO board's schedule comparison per project — baseline against current, actual and forecast, the data date and its age, the
 * milestones, the critical path and SPI/CPI. Every figure is the server's (dashboards.pmoSchedule, formulas in docs/PMO_FORMULAS.md); a missing one
 * says «غير متاح» and why, never 0. Filters: project, portfolio and program — the schedule carries no zone, phase or contractor, and the board says so.
 */
export function PmoScheduleBoard({ rows, projects, portfolios, programs, productivity }: { rows: PmoScheduleRowView[]; projects: ProjectLink[]; portfolios: Named[]; programs: Named[]; productivity?: PmoProductivityInput }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: {
      title: "مقارنة الجدول لكل مشروع", sub: "الخط الأساسي مقابل الجدول الحالي والفعلي والتوقع، بتاريخ بيانات كل جدول. الصيغ في docs/PMO_FORMULAS.md.",
      project: "المشروع", portfolio: "المحفظة", program: "البرنامج", all: "الكل", dataDate: "تاريخ البيانات", baseline: "إنهاء الأساسي", current: "الإنهاء الحالي",
      forecast: "التوقع / الفعلي", variance: "الفرق عن الأساسي", progress: "المخطط / الفعلي", milestones: "المعالم المتأخرة", critical: "المسار الحرج", spi: "SPI", cpi: "CPI",
      na: "غير متاح", days: "يوم", daysOld: (n: number) => `منذ ${n} يوم`, stale: "قديم", actual: "فعلي", fromProject: "توقع المشروع", fromSchedule: "من الجدول الحالي", conflict: "تعارض", conflictText: (date: string, days: string) => `الجدول الحالي ينتهي ${date}؛ توقع المشروع يخالفه بـ${days} يوم`, conflictCol: "تعارض التوقع مع الجدول الحالي (يوم)",
      empty: "لا مشروع في نطاقك.", none: "لا مشروع يطابق المرشحات.", details: "المعالم والمسار الحرج",
      reasons: { no_evm_snapshot: "لا لقطة قيمة مكتسبة", bac_zero: "الميزانية عند الإكمال صفر", pv_zero: "القيمة المخططة صفر", ac_zero: "لا تكلفة فعلية مسجلة", no_float: "الجدول بلا فائض (يدوي)", no_schedule: "لا جدول", no_baseline: "لا خط أساسي", no_data_date: "لا لقطة جدول" },
      states: { achieved: "محقق", late: "متأخر", on_track: "في موعده", no_date: "بلا تاريخ" },
      noFields: "المنطقة والمرحلة والمقاول ليست حقولًا في جدول الأنشطة، فلا مرشح لها هنا (موجودة في بيانات PMC لكل مشروع).",
      milestoneCols: ["المعلم", "الأساسي", "المخطط", "الفعلي", "الفرق", "الحالة"], criticalCols: ["النشاط", "البداية", "الإنهاء"], moreCritical: (n: number) => `و${n} أخرى`,
      dataAge: "عمر البيانات (يوم)", forecastSource: "مصدر التوقع", planned: "المخطط حتى تاريخ البيانات %", actualPct: "الفعلي %", milestoneTotal: "المعالم", exportTitle: "تقرير PMO الدوري — مقارنة الجدول لكل مشروع", sheet: "مقارنة الجدول",
      prodTitle: "الإنتاجية للفترة", prodSub: "من التقارير اليومية المرسلة (#762): الكمية ÷ ساعات العمالة أو المعدات المسجلة للنشاط نفسه في التقرير نفسه. لكل نشاط وحدته، فلا تُجمع الأنشطة؛ تُعدّ ويُسمّى أبعدها عن مستهدفه.",
      period: "الفترة", periods: { thisWeek: "هذا الأسبوع (من الأحد)", lastWeek: "الأسبوع الماضي", thisMonth: "هذا الشهر", lastMonth: "الشهر الماضي" }, range: (from: string, to: string) => `من ${from} إلى ${to}`,
      prodCols: ["المشروع", "أنشطة في الفترة", "العمالة: تحت المستهدف / بمستهدف", "العمالة: الأبعد عن مستهدفه", "المعدات: تحت المستهدف / بمستهدف", "المعدات: الأبعد عن مستهدفه", "بيانات غير مكتملة (عمالة · معدات)"],
      labourBelow: "العمالة: أنشطة تحت المستهدف", labourTargeted: "العمالة: أنشطة بمستهدف", labourWorst: "العمالة: الأبعد عن مستهدفه", equipmentBelow: "المعدات: أنشطة تحت المستهدف", equipmentTargeted: "المعدات: أنشطة بمستهدف", equipmentWorst: "المعدات: الأبعد عن مستهدفه", incompleteLabour: "بيانات غير مكتملة — عمالة", incompleteEquipment: "بيانات غير مكتملة — معدات", activitiesInPeriod: "أنشطة في الفترة", periodLabel: "فترة الإنتاجية",
      vs: "مقابل", perLabour: "ساعة عامل", perEquipment: "ساعة معدة", units: { m2: "م²", m3: "م³", lm: "م.ط", piece: "قطعة", ton: "طن", kg: "كجم" }, noUnit: "بلا وحدة",
      prodReasons: { no_pmc_access: "لا صلاحية قراءة بيانات PMC لهذا المشروع", source_failed: "تعذّرت قراءة تقارير هذا المشروع", no_reports: "لا تقارير يومية مرسلة في الفترة" },
      prodLoading: "جارٍ تحميل الإنتاجية…", prodFailed: "تعذّر تحميل الإنتاجية؛ مقارنة الجدول أعلاه غير متأثرة.", retry: "إعادة المحاولة", prodUnavailable: "تعذّر تحميل الإنتاجية",
    },
    en: {
      title: "Schedule comparison per project", sub: "Baseline against the current schedule, the actual and the forecast, with each schedule's data date. Formulas in docs/PMO_FORMULAS.md.",
      project: "Project", portfolio: "Portfolio", program: "Program", all: "All", dataDate: "Data date", baseline: "Baseline finish", current: "Current finish",
      forecast: "Forecast / actual", variance: "Vs baseline", progress: "Planned / actual", milestones: "Late milestones", critical: "Critical path", spi: "SPI", cpi: "CPI",
      na: "Not available", days: "days", daysOld: (n: number) => `${n} days ago`, stale: "Stale", actual: "actual", fromProject: "project forecast", fromSchedule: "from current schedule", conflict: "Conflict", conflictText: (date: string, days: string) => `the current schedule finishes ${date}; the project forecast differs by ${days} days`, conflictCol: "Forecast vs current schedule (days)",
      empty: "No project in your scope.", none: "No project matches the filters.", details: "Milestones and critical path",
      reasons: { no_evm_snapshot: "no earned-value snapshot", bac_zero: "budget at completion is zero", pv_zero: "planned value is zero", ac_zero: "no actual cost recorded", no_float: "schedule has no float (by hand)", no_schedule: "no schedule", no_baseline: "no baseline", no_data_date: "no schedule snapshot" },
      states: { achieved: "Achieved", late: "Late", on_track: "On track", no_date: "No date" },
      noFields: "Zone, phase and contractor are not fields of the activity schedule, so there is no filter for them here (they exist in each project's PMC data).",
      milestoneCols: ["Milestone", "Baseline", "Planned", "Actual", "Variance", "State"], criticalCols: ["Activity", "Start", "Finish"], moreCritical: (n: number) => `and ${n} more`,
      dataAge: "Data age (days)", forecastSource: "Forecast source", planned: "Planned to data date %", actualPct: "Actual %", milestoneTotal: "Milestones", exportTitle: "PMO periodic report — schedule comparison per project", sheet: "Schedule comparison",
      prodTitle: "Productivity for the period", prodSub: "From the sent daily reports (#762): quantity ÷ the labour or equipment hours recorded for the same activity in the same report. Each activity has its own unit, so activities are not added up; they are counted and the one furthest below its target is named.",
      period: "Period", periods: { thisWeek: "This week (from Sunday)", lastWeek: "Last week", thisMonth: "This month", lastMonth: "Last month" }, range: (from: string, to: string) => `${from} to ${to}`,
      prodCols: ["Project", "Activities in period", "Labour: below target / with target", "Labour: furthest below target", "Equipment: below target / with target", "Equipment: furthest below target", "Incomplete data (labour · equipment)"],
      labourBelow: "Labour: activities below target", labourTargeted: "Labour: activities with a target", labourWorst: "Labour: furthest below target", equipmentBelow: "Equipment: activities below target", equipmentTargeted: "Equipment: activities with a target", equipmentWorst: "Equipment: furthest below target", incompleteLabour: "Incomplete data — labour", incompleteEquipment: "Incomplete data — equipment", activitiesInPeriod: "Activities in period", periodLabel: "Productivity period",
      vs: "vs", perLabour: "labour hour", perEquipment: "equipment hour", units: { m2: "m²", m3: "m³", lm: "lm", piece: "piece", ton: "ton", kg: "kg" }, noUnit: "no unit",
      prodReasons: { no_pmc_access: "no permission to read this project's PMC data", source_failed: "this project's reports could not be read", no_reports: "no sent daily report in the period" },
      prodLoading: "Loading productivity…", prodFailed: "Productivity could not be loaded; the schedule comparison above is not affected.", retry: "Try again", prodUnavailable: "productivity could not be loaded",
    },
    ur: {
      title: "ہر پروجیکٹ کے شیڈول کا موازنہ", sub: "بنیادی شیڈول بمقابلہ موجودہ شیڈول، اصل اور پیش گوئی، ہر شیڈول کی ڈیٹا تاریخ کے ساتھ۔ فارمولے docs/PMO_FORMULAS.md میں۔",
      project: "پروجیکٹ", portfolio: "پورٹ فولیو", program: "پروگرام", all: "سب", dataDate: "ڈیٹا کی تاریخ", baseline: "بنیادی اختتام", current: "موجودہ اختتام",
      forecast: "پیش گوئی / اصل", variance: "بنیادی سے فرق", progress: "منصوبہ / اصل", milestones: "تاخیر شدہ سنگ میل", critical: "اہم راستہ", spi: "SPI", cpi: "CPI",
      na: "دستیاب نہیں", days: "دن", daysOld: (n: number) => `${n} دن پہلے`, stale: "پرانا", actual: "اصل", fromProject: "پروجیکٹ کی پیش گوئی", fromSchedule: "موجودہ شیڈول سے", conflict: "تضاد", conflictText: (date: string, days: string) => `موجودہ شیڈول ${date} کو ختم ہوتا ہے؛ پروجیکٹ کی پیش گوئی ${days} دن مختلف ہے`, conflictCol: "پیش گوئی بمقابلہ موجودہ شیڈول (دن)",
      empty: "آپ کے دائرے میں کوئی پروجیکٹ نہیں۔", none: "کوئی پروجیکٹ فلٹرز سے میل نہیں کھاتا۔", details: "سنگ میل اور اہم راستہ",
      reasons: { no_evm_snapshot: "کمائی گئی قدر کا کوئی سنیپ شاٹ نہیں", bac_zero: "تکمیل پر بجٹ صفر ہے", pv_zero: "منصوبہ بند قدر صفر ہے", ac_zero: "کوئی اصل لاگت درج نہیں", no_float: "شیڈول میں فلوٹ نہیں (دستی)", no_schedule: "کوئی شیڈول نہیں", no_baseline: "کوئی بنیادی شیڈول نہیں", no_data_date: "کوئی شیڈول سنیپ شاٹ نہیں" },
      states: { achieved: "حاصل", late: "تاخیر", on_track: "وقت پر", no_date: "بغیر تاریخ" },
      noFields: "زون، مرحلہ اور ٹھیکیدار سرگرمیوں کے شیڈول کے فیلڈ نہیں، اس لیے یہاں ان کا فلٹر نہیں (یہ ہر پروجیکٹ کے PMC ڈیٹا میں ہیں)۔",
      milestoneCols: ["سنگ میل", "بنیادی", "منصوبہ", "اصل", "فرق", "حالت"], criticalCols: ["سرگرمی", "آغاز", "اختتام"], moreCritical: (n: number) => `اور ${n} مزید`,
      dataAge: "ڈیٹا کی عمر (دن)", forecastSource: "پیش گوئی کا ماخذ", planned: "ڈیٹا تاریخ تک منصوبہ %", actualPct: "اصل %", milestoneTotal: "سنگ میل", exportTitle: "PMO کی دوری رپورٹ — ہر پروجیکٹ کے شیڈول کا موازنہ", sheet: "شیڈول کا موازنہ",
      prodTitle: "مدت کی پیداوار", prodSub: "بھیجی گئی روزانہ رپورٹوں سے (#762): مقدار ÷ اسی رپورٹ میں اسی سرگرمی کے لیے درج مزدور یا مشین کے گھنٹے۔ ہر سرگرمی کی اپنی اکائی ہے، اس لیے سرگرمیاں جمع نہیں ہوتیں؛ گنی جاتی ہیں اور ہدف سے سب سے دور کا نام دیا جاتا ہے۔",
      period: "مدت", periods: { thisWeek: "اس ہفتے (اتوار سے)", lastWeek: "پچھلا ہفتہ", thisMonth: "اس مہینے", lastMonth: "پچھلا مہینہ" }, range: (from: string, to: string) => `${from} سے ${to} تک`,
      prodCols: ["پروجیکٹ", "مدت میں سرگرمیاں", "مزدور: ہدف سے کم / ہدف والی", "مزدور: ہدف سے سب سے دور", "مشین: ہدف سے کم / ہدف والی", "مشین: ہدف سے سب سے دور", "نامکمل ڈیٹا (مزدور · مشین)"],
      labourBelow: "مزدور: ہدف سے کم سرگرمیاں", labourTargeted: "مزدور: ہدف والی سرگرمیاں", labourWorst: "مزدور: ہدف سے سب سے دور", equipmentBelow: "مشین: ہدف سے کم سرگرمیاں", equipmentTargeted: "مشین: ہدف والی سرگرمیاں", equipmentWorst: "مشین: ہدف سے سب سے دور", incompleteLabour: "نامکمل ڈیٹا — مزدور", incompleteEquipment: "نامکمل ڈیٹا — مشین", activitiesInPeriod: "مدت میں سرگرمیاں", periodLabel: "پیداوار کی مدت",
      vs: "بمقابلہ", perLabour: "مزدور گھنٹہ", perEquipment: "مشین گھنٹہ", units: { m2: "م²", m3: "م³", lm: "م.ط", piece: "عدد", ton: "ٹن", kg: "کلوگرام" }, noUnit: "اکائی نہیں",
      prodReasons: { no_pmc_access: "اس پروجیکٹ کا PMC ڈیٹا پڑھنے کی اجازت نہیں", source_failed: "اس پروجیکٹ کی رپورٹیں نہیں پڑھی جا سکیں", no_reports: "مدت میں کوئی روزانہ رپورٹ نہیں بھیجی گئی" },
      prodLoading: "پیداوار لوڈ ہو رہی ہے…", prodFailed: "پیداوار لوڈ نہیں ہو سکی؛ اوپر شیڈول کا موازنہ متاثر نہیں۔", retry: "دوبارہ کوشش کریں", prodUnavailable: "پیداوار لوڈ نہیں ہو سکی",
    },
  });
  const [projectFilter, setProjectFilter] = useState("all");
  const [portfolioFilter, setPortfolioFilter] = useState("all");
  const [programFilter, setProgramFilter] = useState("all");
  const linkOf = useMemo(() => new Map(projects.map(project => [project.id, project])), [projects]);
  const shown = rows.filter(row => {
    const link = linkOf.get(row.projectId);
    return (projectFilter === "all" || row.projectId === projectFilter)
      && (portfolioFilter === "all" || link?.portfolioId === portfolioFilter)
      && (programFilter === "all" || link?.programId === programFilter);
  });

  const na = (reason?: string) => <span className="text-muted-foreground">{t.na}{reason ? <span className="block text-[11px]">{reason}</span> : null}</span>;
  const date = (value: When) => (value ? formatDate(value, language) : null);
  const signedDays = (value: number | null) => value === null ? null : <span className={value > 0 ? "font-semibold text-destructive" : undefined}>{value > 0 ? `+${formatNumber(value)}` : formatNumber(value)} {t.days}</span>;
  const ratio = (value: Ratio) => value.value === null ? na(value.reason ? t.reasons[value.reason] : undefined) : <span className={value.value < 0.9 ? "font-semibold text-destructive" : undefined}>{formatNumber(value.value, 2)}</span>;
  const cell = "px-3 py-2 align-top";
  // the periodic report: the rows the table shows right now (after its filters), each figure the same value the table shows; a missing one is
  // «Not available — reason» in words, as on screen, never an empty cell or 0. Two-part cells on screen (planned / actual, date and its source) are two columns.
  const missing = (reason?: string) => (reason ? `${t.na} — ${reason}` : t.na);
  const when = (value: When) => (value ? new Date(value) : null);
  const exportColumns: ExportColumn<PmoScheduleRowView>[] = [
    { header: t.project, value: row => `${row.code} · ${row.name}` },
    { header: t.dataDate, value: row => when(row.dataDate) ?? missing(t.reasons.no_data_date) },
    { header: t.dataAge, value: row => row.dataAgeDays },
    { header: t.stale, value: row => (row.stale ? t.stale : "") },
    { header: t.baseline, value: row => when(row.finish.baseline) ?? missing(row.hasBaseline ? undefined : t.reasons.no_baseline) },
    { header: t.current, value: row => when(row.finish.current) ?? missing(t.reasons.no_schedule) },
    { header: t.forecast, value: row => when(row.finish.actual ?? row.finish.forecast) ?? missing() },
    { header: t.forecastSource, value: row => (row.finish.actual ? t.actual : row.finish.forecast ? (row.finish.forecastSource === "project_forecast" ? t.fromProject : t.fromSchedule) : "") },
    { header: t.conflictCol, value: row => row.finish.forecastConflictDays ?? "—" },
    { header: `${t.variance} (${t.days})`, value: row => row.finish.forecastVsBaselineDays ?? missing(row.hasBaseline ? undefined : t.reasons.no_baseline) },
    { header: t.planned, value: row => row.progress.plannedToDate ?? missing(row.hasBaseline ? undefined : t.reasons.no_baseline) },
    { header: t.actualPct, value: row => row.progress.actual ?? missing() },
    { header: t.milestones, value: row => (row.milestones.total ? row.milestones.late : "—") },
    { header: t.milestoneTotal, value: row => (row.milestones.total ? row.milestones.total : "—") },
    { header: t.critical, value: row => row.criticalPath.count ?? missing(row.criticalPath.reason ? t.reasons[row.criticalPath.reason] : undefined) },
    { header: t.spi, value: row => row.spi.value ?? missing(row.spi.reason ? t.reasons[row.spi.reason] : undefined) },
    { header: t.cpi, value: row => row.cpi.value ?? missing(row.cpi.reason ? t.reasons[row.cpi.reason] : undefined) },
  ];
  // batch 3b: productivity of the period per project, under the same filters; a missing figure says why
  const periodText = (from: string, to: string) => t.range(formatDate(`${from}T00:00:00Z`, language), formatDate(`${to}T00:00:00Z`, language));
  const prodOf = useMemo(() => new Map((productivity?.projects ?? []).map(project => [project.projectId, project])), [productivity?.projects]);
  const unitText = (unit: Unit | null) => (unit ? t.units[unit] : t.noUnit);
  const worstText = (worst: Worst, per: string) => (worst ? `${activityItemLabel(worst.activityCode, language === "en" ? worst.nameEn ?? worst.name : worst.name, " · ")}: ${formatAmount(worst.actual, 3)} ${unitText(worst.measureUnit)}/${per} ${t.vs} ${formatAmount(worst.target, 3)} (${formatNumber(worst.variancePercent, 1)}%)` : "—");
  /** Why a project has no productivity figures in this period, in words; null when it has them. */
  const prodReason = (row: PmoScheduleRowView): string | null => {
    if (!productivity || productivity.state !== "ready") return t.prodUnavailable;
    const project = prodOf.get(row.projectId);
    if (!project) return t.prodReasons.no_pmc_access;
    if (project.reason) return t.prodReasons[project.reason];
    if (!project.summary || project.summary.reason) return t.prodReasons.no_reports;
    return null;
  };
  const prodMissing = (row: PmoScheduleRowView): string | null => { const why = prodReason(row); return why === null ? null : missing(why); };
  const prodValue = (row: PmoScheduleRowView, pick: (summary: NonNullable<PmoProductivityProjectView["summary"]>) => string | number) => prodMissing(row) ?? pick(prodOf.get(row.projectId)!.summary!);
  if (productivity) exportColumns.push(
    { header: t.activitiesInPeriod, value: row => prodValue(row, summary => summary.activities) },
    { header: t.labourBelow, value: row => prodValue(row, summary => summary.labour.belowTarget) },
    { header: t.labourTargeted, value: row => prodValue(row, summary => summary.labour.withTarget) },
    { header: t.labourWorst, value: row => prodValue(row, summary => worstText(summary.labour.worst, t.perLabour)) },
    { header: t.equipmentBelow, value: row => prodValue(row, summary => summary.equipment.belowTarget) },
    { header: t.equipmentTargeted, value: row => prodValue(row, summary => summary.equipment.withTarget) },
    { header: t.equipmentWorst, value: row => prodValue(row, summary => worstText(summary.equipment.worst, t.perEquipment)) },
    { header: t.incompleteLabour, value: row => prodValue(row, summary => summary.labour.incomplete) },
    { header: t.incompleteEquipment, value: row => prodValue(row, summary => summary.equipment.incomplete) },
  );
  const nameOf = (list: Named[], id: string) => { const item = list.find(entry => entry.id === id); return item ? `${item.code} · ${item.name}` : id; };
  const projectName = (id: string) => { const row = rows.find(entry => entry.projectId === id); return row ? `${row.code} · ${row.name}` : id; };
  const filtersText = [`${t.project}: ${projectFilter === "all" ? t.all : projectName(projectFilter)}`, `${t.portfolio}: ${portfolioFilter === "all" ? t.all : nameOf(portfolios, portfolioFilter)}`, `${t.program}: ${programFilter === "all" ? t.all : nameOf(programs, programFilter)}`, ...(productivity ? [`${t.periodLabel}: ${t.periods[productivity.period]} — ${periodText(productivity.from, productivity.to)}`] : [])].join(" · ");
  const prodCell = (row: PmoScheduleRowView, render: (summary: NonNullable<PmoProductivityProjectView["summary"]>) => React.ReactNode) => {
    const why = prodReason(row);
    return why === null ? render(prodOf.get(row.projectId)!.summary!) : na(why);
  };
  const worstCell = (worst: Worst, per: string) => (worst ? <span><span className="font-medium">{activityItemLabel(worst.activityCode, language === "en" ? worst.nameEn ?? worst.name : worst.name, " · ")}</span>
    <span className="block text-[11px]"><bdi className="font-semibold text-destructive">{formatAmount(worst.actual, 3)}</bdi> {unitText(worst.measureUnit)}/{per} {t.vs} <bdi>{formatAmount(worst.target, 3)}</bdi> (<bdi>{formatNumber(worst.variancePercent, 1)}%</bdi>)</span></span> : "—");

  return <section data-pmo-schedule aria-labelledby="pmo-schedule-title" className="mt-6 grid gap-4 rounded-[var(--radius-lg)] border border-border bg-card p-5 shadow-sm">
    <div><h2 id="pmo-schedule-title" className="text-lg font-semibold">{t.title}</h2><p className="mt-1 text-sm text-muted-foreground">{t.sub}</p></div>
    {rows.length === 0 ? <p className="text-sm text-muted-foreground">{t.empty}</p> : <>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm font-medium">{t.project}<Select value={projectFilter} onValueChange={setProjectFilter} options={[{ value: "all", label: t.all }, ...rows.map(row => ({ value: row.projectId, label: `${row.code} · ${row.name}` }))]} /></label>
        <label className="grid gap-1 text-sm font-medium">{t.portfolio}<Select value={portfolioFilter} onValueChange={setPortfolioFilter} options={[{ value: "all", label: t.all }, ...portfolios.map(item => ({ value: item.id, label: `${item.code} · ${item.name}` }))]} /></label>
        <label className="grid gap-1 text-sm font-medium">{t.program}<Select value={programFilter} onValueChange={setProgramFilter} options={[{ value: "all", label: t.all }, ...programs.map(item => ({ value: item.id, label: `${item.code} · ${item.name}` }))]} /></label>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3"><p className="max-w-3xl text-xs text-muted-foreground">{t.noFields}</p><ExportExcelButton fileName="pmo-schedule-report" sheetName={t.sheet} title={t.exportTitle} filters={filtersText} rows={shown} columns={exportColumns} /></div>
      {shown.length === 0 ? <p className="text-sm text-muted-foreground">{t.none}</p> : <>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t.title}><table className="w-full min-w-[1080px] text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>
          {[t.project, t.dataDate, t.baseline, t.current, t.forecast, t.variance, t.progress, t.milestones, t.critical, t.spi, t.cpi].map((label, index) => <th key={label} className={`${cell} ${index === 0 ? "text-start" : ""}`}>{label}</th>)}
        </tr></thead><tbody>{shown.map(row => <tr key={row.projectId} data-project={row.code} className="border-t border-border text-center">
          <td className={`${cell} text-start font-medium`}>{row.code} · {row.name}</td>
          <td className={cell}>{row.dataDate ? <>{date(row.dataDate)}<span className="block text-[11px] text-muted-foreground">{t.daysOld(row.dataAgeDays ?? 0)}</span>{row.stale ? <span className="mt-1 inline-block rounded-full bg-warning-soft px-2 text-[11px] font-semibold text-foreground">{t.stale}</span> : null}</> : na(t.reasons.no_data_date)}</td>
          <td className={cell}>{date(row.finish.baseline) ?? na(row.hasBaseline ? undefined : t.reasons.no_baseline)}</td>
          <td className={cell}>{date(row.finish.current) ?? na(t.reasons.no_schedule)}</td>
          <td className={cell}>{row.finish.actual ? <>{date(row.finish.actual)}<span className="block text-[11px] text-muted-foreground">{t.actual}</span></> : row.finish.forecast ? <>{date(row.finish.forecast)}<span className="block text-[11px] text-muted-foreground">{row.finish.forecastSource === "project_forecast" ? t.fromProject : t.fromSchedule}</span>
            {row.finish.forecastConflictDays && row.finish.current ? <span data-forecast-conflict className="mt-1 block rounded-[var(--radius-sm)] bg-warning-soft px-2 py-0.5 text-[11px] text-foreground"><span className="font-semibold">{t.conflict}:</span> {t.conflictText(date(row.finish.current) ?? "", `${row.finish.forecastConflictDays > 0 ? "+" : ""}${formatNumber(row.finish.forecastConflictDays)}`)}</span> : null}</> : na()}</td>
          <td className={cell}>{signedDays(row.finish.forecastVsBaselineDays) ?? na(row.hasBaseline ? undefined : t.reasons.no_baseline)}</td>
          <td className={cell}>{row.progress.plannedToDate === null ? na(row.hasBaseline ? undefined : t.reasons.no_baseline) : `${formatNumber(row.progress.plannedToDate, 1)}%`} / {row.progress.actual === null ? t.na : `${formatNumber(row.progress.actual, 1)}%`}</td>
          <td className={cell}>{row.milestones.total ? `${formatNumber(row.milestones.late)} / ${formatNumber(row.milestones.total)}` : "—"}</td>
          <td className={cell}>{row.criticalPath.count === null ? na(row.criticalPath.reason ? t.reasons[row.criticalPath.reason] : undefined) : formatNumber(row.criticalPath.count)}</td>
          <td className={cell}>{ratio(row.spi)}</td>
          <td className={cell}>{ratio(row.cpi)}</td>
        </tr>)}</tbody></table></div>
        {shown.filter(row => row.milestones.total || row.criticalPath.named.length).map(row => <details key={row.projectId} className="rounded-[var(--radius-md)] border border-border">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold">{row.code} · {t.details}</summary>
          <div className="grid gap-4 border-t border-border p-4 lg:grid-cols-2">
            {row.milestones.total ? <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${row.code} · ${t.milestones}`}><table className="w-full min-w-[480px] text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{t.milestoneCols.map((label, index) => <th key={label} className={`${cell} ${index === 0 ? "text-start" : ""}`}>{label}</th>)}</tr></thead>
              <tbody>{row.milestones.rows.map(m => <tr key={m.code} className="border-t border-border text-center"><td className={`${cell} text-start`}>{m.code} · {m.name}</td><td className={cell}>{date(m.baselineAt) ?? "—"}</td><td className={cell}>{date(m.plannedAt) ?? "—"}</td><td className={cell}>{date(m.actualAt) ?? "—"}</td><td className={cell}>{signedDays(m.varianceDays) ?? "—"}</td><td className={`${cell} ${m.state === "late" ? "font-semibold text-destructive" : ""}`}>{t.states[m.state]}</td></tr>)}</tbody></table></div> : null}
            {row.criticalPath.named.length ? <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${row.code} · ${t.critical}`}><table className="w-full min-w-[360px] text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{t.criticalCols.map((label, index) => <th key={label} className={`${cell} ${index === 0 ? "text-start" : ""}`}>{label}</th>)}</tr></thead>
              <tbody>{row.criticalPath.named.map(item => <tr key={item.code} className="border-t border-border text-center"><td className={`${cell} text-start`}>{item.code} · {item.name}</td><td className={cell}>{date(item.plannedStartAt) ?? "—"}</td><td className={cell}>{date(item.plannedFinishAt) ?? "—"}</td></tr>)}</tbody></table>
              {(row.criticalPath.count ?? 0) > row.criticalPath.named.length ? <p className="mt-2 text-xs text-muted-foreground">{t.moreCritical((row.criticalPath.count ?? 0) - row.criticalPath.named.length)}</p> : null}</div> : null}
          </div>
        </details>)}
        {productivity ? <div data-pmo-productivity className="grid gap-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h3 className="text-base font-semibold">{t.prodTitle}</h3><p className="mt-1 max-w-3xl text-xs text-muted-foreground">{t.prodSub}</p></div>
            <label className="grid gap-1 text-sm font-medium">{t.period}<Select value={productivity.period} onValueChange={value => productivity.onPeriod(value as ProductivityPeriod)} options={(["thisWeek", "lastWeek", "thisMonth", "lastMonth"] as const).map(value => ({ value, label: t.periods[value] }))} />
              <span className="text-[11px] font-normal text-muted-foreground">{periodText(productivity.from, productivity.to)}</span></label>
          </div>
          {productivity.state === "loading" ? <p role="status" className="text-sm text-muted-foreground">{t.prodLoading}</p>
            : productivity.state === "error" ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm"><span>{t.prodFailed}</span><button type="button" className="min-h-11 rounded-[var(--radius-md)] border border-border px-3 text-sm font-medium" onClick={productivity.onRetry}>{t.retry}</button></div>
            : <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t.prodTitle}><table className="w-full min-w-[960px] text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>
              {t.prodCols.map((label, index) => <th key={label} className={`${cell} ${index === 0 ? "text-start" : ""}`}>{label}</th>)}
            </tr></thead><tbody>{shown.map(row => <tr key={row.projectId} data-prod-project={row.code} className="border-t border-border text-center">
              <td className={`${cell} text-start font-medium`}>{row.code} · {row.name}</td>
              <td className={cell}>{prodCell(row, summary => formatNumber(summary.activities))}</td>
              <td className={cell}>{prodCell(row, summary => `${formatNumber(summary.labour.belowTarget)} / ${formatNumber(summary.labour.withTarget)}`)}</td>
              <td className={`${cell} text-start`}>{prodCell(row, summary => worstCell(summary.labour.worst, t.perLabour))}</td>
              <td className={cell}>{prodCell(row, summary => `${formatNumber(summary.equipment.belowTarget)} / ${formatNumber(summary.equipment.withTarget)}`)}</td>
              <td className={`${cell} text-start`}>{prodCell(row, summary => worstCell(summary.equipment.worst, t.perEquipment))}</td>
              <td className={cell}>{prodCell(row, summary => `${formatNumber(summary.labour.incomplete)} · ${formatNumber(summary.equipment.incomplete)}`)}</td>
            </tr>)}</tbody></table></div>}
        </div> : null}
      </>}
    </>}
  </section>;
}
