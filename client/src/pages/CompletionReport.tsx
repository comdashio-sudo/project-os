// Q-70 (2): «تقرير الإنجاز» — one row per villa × activity of the villa's model: block, phase, model, weight, status, the day it started, the day it was
// completed, the QC receipt, and who moved it last. The filters (block, phase, activity, status, villa) run on the server (pmc.completionReport), the table
// shows a page of PAGE rows, and the Excel export fetches every page of the same filters in turn — a whole project is about 265 thousand rows. Q-69 layout.
import React, { useRef, useState } from "react";
import { isLaptop, useDismiss } from "@/hooks/useDismiss";
import { Link, useParams } from "wouter";
import { Badge, Button, DataTable, Field, Modal, Select, TextInput, type Column } from "@/components/ds";
import { formatDateTime, formatNumber } from "@/components/ds/format";
import { PageMain, PageTitle } from "@/components/pageFrame";
import { DelayAnswer } from "@/components/pmc/DelayAnswer";
import { SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { completionExportColumns, completionFigureLines, completionQcLabel } from "@/lib/completionExport";
import { ItemMultiSelect } from "@/components/ItemMultiSelect";
import { ReportFilterSummary, filtersText, type ReportBadge } from "@/components/ReportFilterSummary";
import { buildTableWorkbook, downloadWorkbook, exportFileName } from "@/lib/excelExport";
import { pickLanguage } from "@/lib/language";
import { useCan } from "@/lib/permissions";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { activityItemLabel, visibleActivityCode } from "@shared/activityCodes";

const ALL = "__all";
const PAGE = 200;
const EXPORT_PAGE = 5000;
const text = {
  ar: {
    title: "تقرير الإنجاز", intro: "صف لكل فيلا × بند من بنود نموذجها: الحالة الآن، ويوم البدء ويوم الاكتمال، واستلام QC، وآخر من حرّكه — محسوب من سجلات الموقع.",
    filters: "التصفية", extra: "فلاتر إضافية", block: "البلوك", phase: "المرحلة", activity: "البند", status: "الحالة", villa: "رقم الفيلا", all: "الكل", model: "النموذج", weight: "الوزن %",
    started: "بدأ", completed: "اكتمل", dateUnknown: "تاريخ التنفيذ غير متوفر", dateNote: "ملاحظة التاريخ", qc: "استلام QC", lastBy: "آخر من حرّكه", rows: "صفًا", previous: "السابق", next: "التالي", none: "لا صفوف بهذه التصفية.", loadingRows: "جارٍ قراءة الصفوف…",
    exportAll: (n: string) => `تصدير ${n} صف إلى Excel`, exporting: (done: string, all: string) => `جارٍ التصدير… ${done} من ${all}`, exportFailed: "تعذّر إنشاء ملف Excel. حاول مرة أخرى.", unknown: "—",
    received: "مستلم", notReceived: "غير مستلم", noReceipt: "لا استلام جودة", statuses: { NOT_STARTED: "لم يبدأ", IN_PROGRESS: "قيد التنفيذ", UNDER_REVIEW: "مكتمل · بانتظار المراجعة", COMPLETE: "مكتمل" },
  },
  en: {
    title: "Completion report", intro: "One row per villa × activity of its model: the status now, the day it started and the day it was completed, the QC receipt, and who moved it last — computed from the site's records.",
    filters: "Filters", extra: "More filters", block: "Block", phase: "Phase", activity: "Activity", status: "Status", villa: "Villa number", all: "All", model: "Model", weight: "Weight %",
    started: "Started", completed: "Completed", dateUnknown: "Execution date not available", dateNote: "Date note", qc: "QC receipt", lastBy: "Last moved by", rows: "rows", previous: "Previous", next: "Next", none: "No rows with this filter.", loadingRows: "Reading the rows…",
    exportAll: (n: string) => `Export ${n} rows to Excel`, exporting: (done: string, all: string) => `Exporting… ${done} of ${all}`, exportFailed: "The Excel file could not be created. Try again.", unknown: "—",
    received: "Received", notReceived: "Not received", noReceipt: "No quality receipt", statuses: { NOT_STARTED: "Not Started", IN_PROGRESS: "On Progress", UNDER_REVIEW: "Done · awaiting review", COMPLETE: "Done" },
  },
  ur: {
    title: "تکمیل رپورٹ", intro: "ہر ولا × اس کے ماڈل کی سرگرمی کے لیے ایک قطار: موجودہ حالت، شروع اور تکمیل کا دن، کیو سی وصولی، اور آخری بار کس نے بدلا — سائٹ کے ریکارڈ سے۔",
    filters: "فلٹر", extra: "مزید فلٹرز", block: "بلاک", phase: "مرحلہ", activity: "سرگرمی", status: "حالت", villa: "ولا نمبر", all: "سب", model: "ماڈل", weight: "وزن %",
    started: "شروع", completed: "مکمل", dateUnknown: "عمل درآمد کی تاریخ دستیاب نہیں", dateNote: "تاریخ کا نوٹ", qc: "کیو سی وصولی", lastBy: "آخری بار بدلا", rows: "قطاریں", previous: "پچھلا", next: "اگلا", none: "اس فلٹر کے ساتھ کوئی قطار نہیں۔", loadingRows: "قطاریں پڑھی جا رہی ہیں…",
    exportAll: (n: string) => `${n} قطاریں Excel میں برآمد کریں`, exporting: (done: string, all: string) => `برآمد ہو رہا ہے… ${all} میں سے ${done}`, exportFailed: "Excel فائل نہیں بن سکی۔ دوبارہ کوشش کریں۔", unknown: "—",
    received: "وصول", notReceived: "وصول نہیں", noReceipt: "کوالٹی وصولی نہیں", statuses: { NOT_STARTED: "شروع نہیں", IN_PROGRESS: "جاری", UNDER_REVIEW: "زیر جائزہ", COMPLETE: "مکمل" },
  },
};

type Status = "NOT_STARTED" | "IN_PROGRESS" | "UNDER_REVIEW" | "COMPLETE";
type ActionMode = "edit" | "row" | "batch";

// I3 04-12 15:45 (2) (the owner): the row's own actions. «Edit the status» of this villa × activity; «take back the update of THIS villa» (only its line of
// the save); «take back the whole save» (every villa of it — the count is said before the confirmation). Each confirmation names the villa, the activity,
// the value now and the value after. The two undos are the saver's alone, with the correction's permission (project.manage), as on the server.
// I3 04-12 15:45 (2): every field of the report, said where it changes — «in the row» (the row's actions), «at its source» (the screen or file that owns it,
// linked), or «computed» (read from the log, never typed) — so nobody looks for a way to type a number that is worked out elsewhere.
type FieldKind = "row" | "source" | "computed";
const FIELD_SOURCES: Array<{ field: "villa" | "block" | "phase" | "model" | "activity" | "weight" | "status" | "started" | "completed" | "qc" | "lastBy"; kind: FieldKind; to: (t: string, p: string) => string; via: "units" | "progress" | "log" | "qcReceipt" }> = [
  { field: "villa", kind: "source", via: "units", to: (t, p) => `/projects/${t}/${p}/pmc` },
  { field: "block", kind: "source", via: "units", to: (t, p) => `/projects/${t}/${p}/pmc` },
  { field: "phase", kind: "source", via: "units", to: (t, p) => `/projects/${t}/${p}/pmc` },
  { field: "model", kind: "source", via: "units", to: (t, p) => `/projects/${t}/${p}/pmc` },
  { field: "activity", kind: "source", via: "units", to: (t, p) => `/projects/${t}/${p}/pmc` },
  { field: "weight", kind: "source", via: "units", to: (t, p) => `/projects/${t}/${p}/pmc` },
  { field: "status", kind: "row", via: "progress", to: (t, p) => `/m/${t}/${p}/progress` },
  { field: "started", kind: "computed", via: "log", to: (t, p) => `/projects/${t}/${p}/progress-log` },
  { field: "completed", kind: "computed", via: "log", to: (t, p) => `/projects/${t}/${p}/progress-log` },
  { field: "qc", kind: "source", via: "qcReceipt", to: (t, p) => `/m/${t}/${p}/qc` },
  { field: "lastBy", kind: "computed", via: "log", to: (t, p) => `/projects/${t}/${p}/progress-log` },
];
const fieldText = {
  ar: { title: "من أين يأتي كل حقل؟", field: "الحقل", kind: "يُعدَّل", where: "المصدر", kinds: { row: "في الصف (إجراءات)", source: "في مصدره", computed: "محسوب — لا يُكتب" }, via: { units: "ملف الوحدات والأوزان (PMC)", progress: "تحديث الإنجاز", log: "سجل التحديثات", qcReceipt: "استلام QC" } },
  en: { title: "Where does each field come from?", field: "Field", kind: "Changed", where: "Source", kinds: { row: "In the row (actions)", source: "At its source", computed: "Computed — not typed" }, via: { units: "Units and weights file (PMC)", progress: "Progress update", log: "Progress log", qcReceipt: "QC receipt" } },
  ur: { title: "ہر فیلڈ کہاں سے آتا ہے؟", field: "فیلڈ", kind: "تبدیلی", where: "ماخذ", kinds: { row: "قطار میں (اقدامات)", source: "اپنے ماخذ پر", computed: "حساب شدہ — لکھا نہیں جاتا" }, via: { units: "یونٹس اور وزن فائل (PMC)", progress: "پیش رفت اپڈیٹ", log: "اپڈیٹ لاگ", qcReceipt: "کیو سی وصولی" } },
};

// I3 04-12 (5) ب: the report's figure — the same numbers as «ملخص الأنشطة» for the same filters and data date — on the screen and in the file
const summaryText = {
  ar: { dataAsOf: "تاريخ البيانات", progress: "تقدم المشروع", villas: (n: string) => `${n} فيلا`, activity: (code: string) => `البند ${code}: مكتمل`, of: "من", byStatus: "الصفوف حسب الحالة", unavailable: "البيانات غير متاحة", notForFilter: "لا رقم مرجّح مع تصفية البند أو الحالة أو الفيلا", noData: "لا تحديث مسجّل بعد" },
  en: { dataAsOf: "Data as of", progress: "Project progress", villas: (n: string) => `${n} villas`, activity: (code: string) => `Activity ${code}: complete`, of: "of", byStatus: "Rows by status", unavailable: "Data not available", notForFilter: "No weighted figure with an activity, status or villa filter", noData: "No update recorded yet" },
  ur: { dataAsOf: "ڈیٹا کی تاریخ", progress: "منصوبے کی پیش رفت", villas: (n: string) => `${n} ولاز`, activity: (code: string) => `سرگرمی ${code}: مکمل`, of: "میں سے", byStatus: "حالت کے لحاظ سے قطاریں", unavailable: "ڈیٹا دستیاب نہیں", notForFilter: "سرگرمی، حالت یا ولا فلٹر کے ساتھ وزنی عدد نہیں", noData: "ابھی کوئی اپڈیٹ درج نہیں" },
};

const actionText = {
  ar: {
    actions: "إجراءات", title: (villa: string) => `إجراءات الفيلا ${villa}`, edit: "تعديل الحالة", row: "التراجع عن تحديث هذه الفيلا", batch: "التراجع عن الدفعة كاملة",
    newStatus: "الحالة الجديدة", now: "الآن", after: "بعد التأكيد", villa: "الفيلا", activity: "البند",
    rowNote: (others: number) => others ? `بقية فلل هذا الحفظ (${others}) لا تتغير.` : "هذه الفيلا وحدها في هذا الحفظ.",
    batchNote: (count: number) => `يعيد كل فلل هذا الحفظ (${count}) إلى حالتها قبله، لا هذه الفيلا وحدها.`,
    notYours: "التراجع لمن حفظ التحديث وحده؛ عدّل الحالة بدلاً منه.", noSave: "آخر تغيير على هذا البند ليس من «تحديث الإنجاز»، فلا تراجع عنه هنا؛ عدّل الحالة.",
    confirm: "تأكيد", saved: "حُفظ التغيير.", reverseLine: "عكس مُدقَّق: يُكتب تغيير جديد في السجل ويبقى الأصل.",
  },
  en: {
    actions: "Actions", title: (villa: string) => `Villa ${villa} — actions`, edit: "Edit the status", row: "Take back this villa's update", batch: "Take back the whole save",
    newStatus: "New status", now: "Now", after: "After confirming", villa: "Villa", activity: "Activity",
    rowNote: (others: number) => others ? `The other villas of this save (${others}) do not change.` : "This villa is the only one in this save.",
    batchNote: (count: number) => `Every villa of this save (${count}) goes back to its status before it — not only this villa.`,
    notYours: "Only the person who saved the update can take it back; edit the status instead.", noSave: "The last change of this item is not a progress update, so it is not taken back here; edit the status.",
    confirm: "Confirm", saved: "Change saved.", reverseLine: "An audited reversal: a new change is written to the log and the original stays.",
  },
  ur: {
    actions: "اقدامات", title: (villa: string) => `ولا ${villa} — اقدامات`, edit: "حالت میں ترمیم", row: "اس ولا کی اپڈیٹ واپس لیں", batch: "پوری محفوظ کاری واپس لیں",
    newStatus: "نئی حالت", now: "ابھی", after: "تصدیق کے بعد", villa: "ولا", activity: "سرگرمی",
    rowNote: (others: number) => others ? `اس محفوظ کاری کے باقی ولاز (${others}) نہیں بدلتے۔` : "اس محفوظ کاری میں صرف یہی ولا ہے۔",
    batchNote: (count: number) => `اس محفوظ کاری کے تمام ولاز (${count}) اپنی پہلی حالت پر واپس جاتے ہیں — صرف یہ ولا نہیں۔`,
    notYours: "اپڈیٹ صرف محفوظ کرنے والا واپس لے سکتا ہے؛ اس کے بجائے حالت میں ترمیم کریں۔", noSave: "اس آئٹم کی آخری تبدیلی پیش رفت اپڈیٹ نہیں، اس لیے یہاں واپس نہیں ہوتی؛ حالت میں ترمیم کریں۔",
    confirm: "تصدیق", saved: "تبدیلی محفوظ ہو گئی۔", reverseLine: "آڈٹ شدہ واپسی: لاگ میں نئی تبدیلی لکھی جاتی ہے اور اصل باقی رہتی ہے۔",
  },
};

export default function CompletionReport() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const { language, isArabic } = useLanguage();
  const t = pickLanguage(language, text);
  const utils = trpc.useUtils();
  const a = pickLanguage(language, actionText);
  const f = pickLanguage(language, fieldText);
  const sm = pickLanguage(language, summaryText);
  const canUpdate = useCan("project.pmc.update", projectId);
  const canCorrect = useCan("project.manage", projectId);
  const me = trpc.auth.me.useQuery(undefined, { enabled: canUpdate });
  const [acting, setActing] = useState<{ row: Row; mode: ActionMode; next: Status; requestId: string } | null>(null);
  const [savedNote, setSavedNote] = useState(false);
  const done = () => { setActing(null); setSavedNote(true); void utils.pmc.invalidate(); };
  const edit = trpc.pmc.setUnitActivityStatus.useMutation({ onSuccess: done });
  const undoRow = trpc.pmc.undoProgressRow.useMutation({ onSuccess: done });
  const undoBatch = trpc.pmc.undoProgressBatch.useMutation({ onSuccess: done });
  const pending = edit.isPending || undoRow.isPending || undoBatch.isPending;
  const actionError = edit.error ?? undoRow.error ?? undoBatch.error;
  const resetMutations = () => { edit.reset(); undoRow.reset(); undoBatch.reset(); setSavedNote(false); };
  // owner's order 07-12 22:54: the board's summary links a block here (?block=), opened filtered on it
  const [block, setBlock] = useState(() => { try { return new URLSearchParams(window.location.search).get("block") || ALL; } catch { return ALL; } }); const [phase, setPhase] = useState(ALL); const [activity, setActivity] = useState(ALL); const [status, setStatus] = useState(ALL); const [villa, setVilla] = useState("");
  const [offset, setOffset] = useState(0);
  const [exporting, setExporting] = useState<{ done: number; all: number } | null>(null); const [exportFailed, setExportFailed] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(isLaptop);
  // on a phone the filters are a fold above the list: a press outside closes them; on a laptop they are part of the page and stay
  const filtersRef = useRef<HTMLDetailsElement>(null);
  useDismiss(filtersRef, filtersOpen && !isLaptop(), () => setFiltersOpen(false), { inline: true });
  const chosenItems = activity === ALL ? [] : activity.split(",").filter(Boolean);
  const filter = { tenantId, projectId, ...(block !== ALL ? { blockCode: block } : {}), ...(phase !== ALL ? { phase } : {}), ...(chosenItems.length ? { activityCodes: chosenItems } : {}), ...(status !== ALL ? { status: status as Status } : {}), ...(villa.trim() ? { villa: villa.trim() } : {}) };
  const query = trpc.pmc.completionReport.useQuery({ ...filter, offset, limit: PAGE }, { enabled: Boolean(tenantId && projectId) });
  // the lists come with the first page; kept while paging so the filters do not empty
  const options = trpc.pmc.completionReport.useQuery({ tenantId, projectId, offset: 0, limit: 1 }, { enabled: Boolean(tenantId && projectId), staleTime: 60_000 });
  const lists = options.data?.filters;
  const change = (setter: (value: string) => void) => (value: string) => { setter(value); setOffset(0); };
  const statusLabel = (value: string) => (t.statuses as Record<string, string>)[value] ?? value;
  const qcLabel = (row: { status: string; qcReceived: boolean | null; qcOn: string | null }) => completionQcLabel(t, row);
  type Row = NonNullable<typeof query.data>["rows"][number];
  const exportColumns = completionExportColumns<Row>(t);
  const figure = query.data?.summary ?? null;
  const summaryLines = (data: NonNullable<typeof figure>) => completionFigureLines(data, sm, t, language);
  // every page of the same filters, in turn, then one workbook: the file is the whole filtered report, not only the page on screen
  const exportAll = async () => {
    setExportFailed(false);
    const all: Row[] = []; let next: number | null = 0; const total = query.data?.total ?? 0;
    setExporting({ done: 0, all: total });
    try {
      while (next !== null) {
        const page = await utils.pmc.completionReport.fetch({ ...filter, offset: next, limit: EXPORT_PAGE });
        all.push(...page.rows); next = page.nextOffset; setExporting({ done: all.length, all: page.total });
      }
      const exportedAt = new Date();
      downloadWorkbook(exportFileName("completion-report", exportedAt), await buildTableWorkbook({ sheetName: t.title, columns: exportColumns, rows: all, meta: { title: t.title, exportedAt, locale: language, ...(badges.length ? { filters: filtersText(badges) } : {}), ...(figure ? { extra: summaryLines(figure) } : {}) } }));
    } catch { setExportFailed(true); } finally { setExporting(null); }
  };
  // the signed-in user not read (or its read failed): no undo is offered — the dialog says why — rather than guessing whose save it is
  const mine = (row: Row) => Boolean(!me.isError && row.manualUpdate && me.data && row.manualUpdate.byUserId === me.data.id);
  const open = (row: Row) => { resetMutations(); setActing({ row, mode: "edit", next: row.status, requestId: crypto.randomUUID() }); };
  const confirmAction = () => {
    if (!acting) return;
    const { row, mode } = acting;
    if (mode === "edit") edit.mutate({ tenantId, projectId, unitId: row.unitId, activityDefinitionId: row.activityId, status: acting.next, expectedLastChangedAt: row.lastAt });
    else if (mode === "row" && row.manualUpdate) undoRow.mutate({ tenantId, projectId, historyId: row.manualUpdate.historyId, clientRequestId: acting.requestId });
    else if (mode === "batch" && row.manualUpdate) undoBatch.mutate({ tenantId, projectId, batchId: row.manualUpdate.batchId, correctHistorical: true });
  };
  const after = acting ? (acting.mode === "edit" ? acting.next : acting.mode === "row" ? (acting.row.manualUpdate?.from ?? acting.row.status) : null) : null;
  const columns: Column<Row>[] = [
    ...(canUpdate ? [{ key: "actions", header: a.actions, render: (row: Row) => <Button variant="secondary" className="min-h-11 whitespace-nowrap" onClick={() => open(row)} data-row-actions={`${row.villa}/${row.activityCode}`}>{a.actions}</Button> }] : []),
    { key: "villa", header: t.villa, numeric: true, render: row => <span className="whitespace-nowrap">{<bdi dir="ltr">{row.villa}</bdi>}</span> },
    { key: "block", header: t.block, render: row => <span className="whitespace-nowrap">{row.blockCode}</span> },
    { key: "phase", header: t.phase, render: row => <span className="whitespace-nowrap">{row.phase ?? t.unknown}</span> },
    { key: "model", header: t.model, render: row => <span className="whitespace-nowrap">{row.modelCode}</span> },
    // #646: a long activity name wraps inside its column (13–24 rem) instead of stretching every row of the table; the code stays whole and in its own direction
    { key: "activity", header: t.activity, render: row => <span className="block min-w-52 max-w-96 whitespace-normal leading-6" data-activity-cell>{visibleActivityCode(row.activityCode) ? <><bdi className="whitespace-nowrap">{visibleActivityCode(row.activityCode)}</bdi> — </> : null}{row.activityName}</span> },
    { key: "weight", header: t.weight, numeric: true, render: row => <span className="whitespace-nowrap">{formatNumber(row.weightPercent, 2)}</span> },
    { key: "status", header: t.status, render: row => <span className="whitespace-nowrap">{<Badge tone={row.status === "COMPLETE" ? "success" : row.status === "UNDER_REVIEW" ? "warning" : row.status === "IN_PROGRESS" ? "info" : "neutral"}>{statusLabel(row.status)}</Badge>}</span> },
    { key: "started", header: t.started, render: row => <span className="whitespace-nowrap">{<bdi dir="ltr">{row.startedOn ?? t.unknown}</bdi>}</span> },
    { key: "completed", header: t.completed, render: row => <span className="whitespace-nowrap">{row.completedOn ? <bdi dir="ltr">{row.completedOn}</bdi> : row.completedDateUnknown ? <span className="text-muted-foreground" data-date-unknown>{t.dateUnknown}</span> : <bdi dir="ltr">{t.unknown}</bdi>}</span> },
    { key: "qc", header: t.qc, render: row => <span className="whitespace-nowrap">{qcLabel(row)}</span> },
    { key: "lastBy", header: t.lastBy, render: row => <span className="whitespace-nowrap">{<span title={row.lastAt ? formatDateTime(row.lastAt, language) : undefined}>{row.lastBy ?? t.unknown}</span>}</span> },
  ];
  const total = query.data?.total ?? 0;
  const activeFilters = [block, phase, activity, status].filter(value => value !== ALL).length + (villa.trim() ? 1 : 0);
  // owner's order 13-12 14:31: the count and the chosen filters stay in view while the panel is folded; each comes off alone; the Excel header lists them
  const activityLabel = (code: string) => { const found = (lists?.activities ?? []).find(item => item.code === code); return found ? activityItemLabel(found.code, found.name) : activityItemLabel(code, null); };
  const badges: ReportBadge[] = [
    ...(villa.trim() ? [{ key: "villa", label: `${t.villa}: ${villa.trim()}`, onRemove: () => { setVilla(""); setOffset(0); } }] : []),
    ...(block !== ALL ? [{ key: "block", label: `${t.block}: ${block}`, onRemove: () => change(setBlock)(ALL) }] : []),
    ...chosenItems.map(code => ({ key: `activity:${code}`, label: `${t.activity}: ${activityLabel(code)}`, onRemove: () => { const rest = chosenItems.filter(item => item !== code); change(setActivity)(rest.length ? rest.join(",") : ALL); } })),
    ...(phase !== ALL ? [{ key: "phase", label: `${t.phase}: ${phase}`, onRemove: () => change(setPhase)(ALL) }] : []),
    ...(status !== ALL ? [{ key: "status", label: `${t.status}: ${statusLabel(status)}`, onRemove: () => change(setStatus)(ALL) }] : []),
  ];
  const clearAll = () => { setVilla(""); setBlock(ALL); setPhase(ALL); setActivity(ALL); setStatus(ALL); setOffset(0); };

  return (
    <PageMain className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
      <PageTitle title={t.title} description={t.intro} />
      <DelayAnswer tenantId={tenantId} projectId={projectId} enabled={!query.isLoading} />
      <SourceNotice query={query} isArabic={isArabic} title={t.title} />
      <SourceNotice query={options} isArabic={isArabic} title={t.filters} />
      <details className="rounded-[var(--radius)] border border-border bg-card text-sm" data-field-sources>
        <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium">{f.title}</summary>
        <div className="overflow-x-auto border-t border-border p-3">
          <table className="w-full text-start">
            <thead><tr className="text-muted-foreground"><th className="py-1 pe-3 text-start font-medium">{f.field}</th><th className="py-1 pe-3 text-start font-medium">{f.kind}</th><th className="py-1 text-start font-medium">{f.where}</th></tr></thead>
            <tbody>
              {FIELD_SOURCES.map(item => (
                <tr key={item.field} className="border-t border-border" data-field={item.field} data-field-kind={item.kind}>
                  <td className="py-1 pe-3">{(t as Record<string, unknown>)[item.field] as string}</td>
                  <td className="py-1 pe-3"><Badge tone={item.kind === "row" ? "primary" : item.kind === "computed" ? "neutral" : "info"}>{f.kinds[item.kind]}</Badge></td>
                  <td className="py-1"><Link href={item.to(tenantId, projectId)} className="text-primary underline-offset-2 hover:underline">{f.via[item.via]}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <div className="flex flex-col gap-4">
        <section className="flex min-w-0 flex-col gap-3" aria-label={t.title} data-completion-report>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ReportFilterSummary count={total} countLabel={t.rows} badges={badges} onClear={clearAll} loaded={Boolean(query.data)} />
            <span className="inline-flex flex-col items-start gap-1">
              <Button variant="secondary" className="min-h-11" disabled={!total || exporting !== null} onClick={() => void exportAll()} data-export-all>{t.exportAll(formatNumber(total))}</Button>
              {exporting ? <span role="status" className="text-xs text-muted-foreground">{t.exporting(formatNumber(exporting.done), formatNumber(exporting.all))}</span> : null}
              {exportFailed ? <span role="alert" className="text-xs text-danger-soft-foreground">{t.exportFailed}</span> : null}
            </span>
          </div>
          {figure ? (
            <dl className="grid gap-x-4 gap-y-1 rounded-[var(--radius)] border border-border bg-card p-3 text-sm sm:grid-cols-[auto_1fr]" data-report-figure>
              {summaryLines(figure).map(([label, value]) => <React.Fragment key={label}><dt className="text-muted-foreground">{label}</dt><dd className="font-medium">{value}</dd></React.Fragment>)}
            </dl>
          ) : null}
          {savedNote && !actionError ? <p role="status" className="text-sm text-success-soft-foreground" data-action-saved>{a.saved}</p> : null}
          <DataTable caption={t.title} columns={columns} rows={query.data?.rows ?? []} rowKey={row => `${row.villa}/${row.activityCode}`} empty={query.data ? t.none : query.isError ? "—" : <span role="status" data-rows-loading>{t.loadingRows}</span>} />
          {total > PAGE ? (
            <div className="flex items-center justify-between gap-2">
              <Button variant="secondary" disabled={offset === 0} onClick={() => setOffset(value => Math.max(0, value - PAGE))}>{t.previous}</Button>
              <span className="text-sm text-muted-foreground" data-page><bdi dir="ltr">{formatNumber(offset + 1)}–{formatNumber(Math.min(offset + PAGE, total))} / {formatNumber(total)}</bdi></span>
              <Button variant="secondary" disabled={query.data?.nextOffset == null} onClick={() => setOffset(value => value + PAGE)}>{t.next}</Button>
            </div>
          ) : null}
        </section>
        {/* a wide table: the filters stand in one row above it on a laptop (the table keeps the whole width), and fold into one line on a phone */}
        <aside className="order-first">
          <details ref={filtersRef} open={filtersOpen} onToggle={event => setFiltersOpen((event.target as HTMLDetailsElement).open)} className="rounded-[var(--radius)] border border-border bg-card" data-report-filters>
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-4 py-2 font-semibold">{t.filters}{activeFilters ? <Badge tone="primary"><bdi dir="ltr">{activeFilters}</bdi></Badge> : null}</summary>
            <div className="grid gap-3 border-t border-border p-4 sm:grid-cols-2 lg:grid-cols-5">
              <Field label={t.villa}>{props => <TextInput {...props} dir="ltr" inputMode="numeric" value={villa} onChange={event => { setVilla(event.target.value); setOffset(0); }} />}</Field>
              <Field label={t.block}>{props => <Select id={props.id} options={[{ value: ALL, label: t.all }, ...(lists?.blocks ?? []).map(code => ({ value: code, label: code }))]} value={block} onValueChange={change(setBlock)} />}</Field>
              <ItemMultiSelect label={t.activity} items={lists?.activities ?? []} selected={chosenItems} onChange={next => change(setActivity)(next.length ? next.join(",") : ALL)} />
              <details className="sm:col-span-2 lg:col-span-2" data-extra-filters open={phase !== ALL || status !== ALL}>
                <summary className="flex min-h-11 cursor-pointer items-center font-medium">{t.extra}</summary>
                <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <Field label={t.phase}>{props => <Select id={props.id} options={[{ value: ALL, label: t.all }, ...(lists?.phases ?? []).map(code => ({ value: code, label: code }))]} value={phase} onValueChange={change(setPhase)} />}</Field>
              <Field label={t.status}>{props => <Select id={props.id} options={[{ value: ALL, label: t.all }, ...(["NOT_STARTED", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETE"] as const).map(value => ({ value, label: statusLabel(value) }))]} value={status} onValueChange={change(setStatus)} />}</Field>
                </div>
              </details>
            </div>
          </details>
        </aside>
      </div>
      {acting ? (
        <Modal open onOpenChange={value => { if (!value) setActing(null); }} title={a.title(acting.row.villa)} line={activityItemLabel(acting.row.activityCode, acting.row.activityName)}
          confirmLabel={a.confirm} danger={acting.mode !== "edit"} loading={pending}
          onConfirm={acting.mode === "edit" ? (acting.next !== acting.row.status ? confirmAction : undefined) : (acting.row.manualUpdate && mine(acting.row) && canCorrect ? confirmAction : undefined)}>
          <div className="flex flex-col gap-3" data-row-action-dialog>
            <div role="radiogroup" aria-label={a.actions} className="flex flex-col gap-1">
              {(["edit", "row", "batch"] as const).map(mode => (
                <label key={mode} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[var(--radius)] px-2 hover:bg-muted">
                  <input type="radio" name="row-action" value={mode} checked={acting.mode === mode} onChange={() => { resetMutations(); setActing({ ...acting, mode }); }} data-action-mode={mode} />
                  <span>{a[mode]}</span>
                </label>
              ))}
            </div>
            {acting.mode === "edit" ? (
              <Field label={a.newStatus}>{props => <Select id={props.id} value={acting.next} onValueChange={value => setActing({ ...acting, next: value as Status })} options={(["NOT_STARTED", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETE"] as const).map(value => ({ value, label: statusLabel(value) }))} />}</Field>
            ) : null}
            {acting.mode !== "edit" && !acting.row.manualUpdate ? <p className="text-sm text-warning-soft-foreground" data-action-unavailable>{a.noSave}</p> : null}
            {acting.mode !== "edit" && acting.row.manualUpdate && !(mine(acting.row) && canCorrect) ? <p className="text-sm text-warning-soft-foreground" data-action-unavailable>{a.notYours}</p> : null}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-[var(--radius)] border border-border p-3 text-sm" data-action-summary>
              <dt className="text-muted-foreground">{a.villa}</dt><dd><bdi dir="ltr">{acting.row.villa}</bdi></dd>
              <dt className="text-muted-foreground">{a.activity}</dt><dd>{acting.row.activityName}</dd>
              <dt className="text-muted-foreground">{a.now}</dt><dd data-action-now>{statusLabel(acting.row.status)}</dd>
              {after ? <><dt className="text-muted-foreground">{a.after}</dt><dd data-action-after><strong>{statusLabel(after)}</strong></dd></> : null}
            </dl>
            {acting.mode === "row" && acting.row.manualUpdate ? <p className="text-sm" data-action-impact>{a.rowNote(acting.row.manualUpdate.batchVillas - 1)} {a.reverseLine}</p> : null}
            {acting.mode === "batch" && acting.row.manualUpdate ? <p className="text-sm font-medium" data-action-impact>{a.batchNote(acting.row.manualUpdate.batchVillas)} {a.reverseLine}</p> : null}
            {actionError ? <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(actionError, language)}</p> : null}
          </div>
        </Modal>
      ) : null}
    </PageMain>
  );
}
