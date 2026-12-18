import { Button } from "@/components/ui/button";
import { StickyActionBar } from "@/components/layout/pageLayout";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/LanguageContext";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { BadgeCheck, CheckCircle2, Clock, Download, FileCheck2, FileSpreadsheet, ListChecks, Loader2, Undo2, Upload, XCircle } from "lucide-react";
import { Select, Badge, Button as DsButton, type BadgeTone } from "@/components/ds";
/** The ds list has no empty value: «no override» (the analyser's own guess) is this sentinel on screen and "" in the state. */
const AUTO_MAPPING = "__auto";
import React, { useEffect, useRef, useState } from "react";
import { SourceNotice } from "@/components/SectionResilience";
import { WriteGate } from "@/lib/permissions";
import { attemptState, canDiscardAttempt, canRollbackModule } from "@shared/importAttempts";
import { MAX_IMPORT_UPLOAD_BYTES, MAX_IMPORT_UPLOAD_MB, putToStorage, UploadFailure } from "@/lib/uploadLimit";
import { getProjectError } from "@shared/projectErrors";
import { anyImportPermission, importModulePermissions, isGeneralImportModule } from "@shared/importPermissions";
import { ImportDiffPreview } from "@/components/ImportDiffPreview";
import { ImportGrid, type GridReason } from "@/components/ImportGrid";
import { pmcImportReason } from "@/lib/pmcImportMessages";
import { templateHeadersIn } from "@shared/importTemplateHeaders";
import { pickLanguage } from "@/lib/language";
import { permissionLabel } from "@/lib/labels";

type DuplicateMode = "update_existing" | "upsert" | "skip_duplicates" | "fail_on_duplicate";

type ImportModule = "wbs" | "budget" | "contracts" | "materials" | "schedule" | "openingBalances";
/** `initialModule` lets another screen (the project base file) open this one on the kind of data it is asking for. */
// G-153 (any one of the module's permissions is enough, as on the server): someone without it sees which permission is missing instead of a silently missing upload step.
const IMPORT_PERMISSION_EN: Record<string, string> = { "project.wbs.manage": "Manage the WBS", "project.budget.manage": "Manage budgets", "project.commitment.manage": "Manage commitments", "project.procurement.manage": "Manage procurement", "project.inventory.manage": "Manage inventory", "project.schedule.manage": "Manage the schedule" };
export function importDeniedReason(permissions: readonly string[]) {
  const names = (language: "ar" | "ur") => permissions.map(code => `«${permissionLabel(code, IMPORT_PERMISSION_EN[code] ?? code, language)}»`).join(language === "ar" ? " أو " : " یا ");
  return {
    ar: `لا تملك صلاحية استيراد هذا النوع. يلزمه ${names("ar")}؛ اطلبها من مدير المشروع. تنزيل القالب متاح لك.`,
    en: `You cannot import this kind of data. It needs ${permissions.map(code => `“${IMPORT_PERMISSION_EN[code] ?? code}”`).join(" or ")}; ask the project manager for it. You can still download the template.`,
    ur: `آپ کو اس قسم کی درآمد کی اجازت نہیں۔ اس کے لیے ${names("ur")} درکار ہے؛ پروجیکٹ مینیجر سے مانگیں۔ ٹیمپلیٹ ڈاؤن لوڈ کر سکتے ہیں۔`,
  };
}

export function ProjectImports({ tenantId, projectId, initialModule = "wbs" }: { tenantId: string; projectId: string; initialModule?: ImportModule }) {
  const { isArabic, language } = useLanguage();
  const [moduleCode, setModuleCode] = useState<ImportModule>(initialModule);
  // a Primavera file chosen under another kind is not refused and not lost: it is a schedule whatever the person ticked, and the screen says so
  const [routedToSchedule, setRoutedToSchedule] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [duplicateMode, setDuplicateMode] = useState<DuplicateMode>("fail_on_duplicate");
  const [mappingOverride, setMappingOverride] = useState<Record<string, string>>({});
  const [historyLimit, setHistoryLimit] = useState(20);
  const [selectedImportId, setSelectedImportId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const imports = trpc.dataImports.list.useQuery({ tenantId, projectId });
  const detail = trpc.dataImports.detail.useQuery(
    { tenantId, projectId, importId: selectedImportId ?? "00000000-0000-0000-0000-000000000000" },
    { enabled: Boolean(selectedImportId) },
  );
  // The file goes browser → Storage by a signed URL (no request body carries it), then a background job analyses it; the screen polls the job.
  const [currentImportId, setCurrentImportId] = useState<string | null>(null);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const createUpload = trpc.dataImports.createUpload.useMutation();
  const registerUpload = trpc.dataImports.registerUpload.useMutation({
    onSuccess: result => { setCurrentImportId(result.id); setSelectedImportId(result.id); void imports.refetch(); },
  });
  const progress = trpc.dataImports.progress.useQuery(
    { tenantId, projectId, importId: currentImportId ?? "00000000-0000-0000-0000-000000000000" },
    { enabled: Boolean(currentImportId), refetchInterval: query => (query.state.data?.status === "analyzing" || query.state.data?.status === "importing" ? 1500 : false) },
  );
  const current = progress.data;
  // The log row of a running job says «Processing» until the log is read again: when the job leaves analyzing/importing, read it (QA of #157).
  const lastStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    const running = (status?: string) => status === "analyzing" || status === "importing";
    if (running(lastStatus.current) && current?.status && !running(current.status)) { void imports.refetch(); void detail.refetch(); }
    lastStatus.current = current?.status;
  }, [current?.status]); // eslint-disable-line react-hooks/exhaustive-deps -- runs on the status change only; the queries are stable
  const finishJob = () => { void imports.refetch(); void detail.refetch(); void progress.refetch(); };
  const reanalyze = trpc.dataImports.reanalyze.useMutation({ onSuccess: result => { setCurrentImportId(result.id); setSelectedImportId(result.id); finishJob(); } });
  const confirm = trpc.dataImports.confirm.useMutation({ onSuccess: result => { setCurrentImportId(result.id); setSelectedImportId(result.id); finishJob(); } });
  const discard = trpc.dataImports.discard.useMutation({ onSuccess: () => { setSelectedImportId(null); finishJob(); } });
  const rollback = trpc.dataImports.rollback.useMutation({ onSuccess: () => finishJob() });
  const [replacing, setReplacing] = useState<string | null>(null);
  const busy = uploadPercent !== null || createUpload.isPending || registerUpload.isPending;
  // This uploader replaces only general import modules. Specialized imports have their own upload flows.
  const isReplaceable = (code: string): code is typeof moduleCode => isGeneralImportModule(code) && canRollbackModule(code);
  // Q-81 (1): «replace with a new file» from the list of imported files opens this page with ?replace=<import>: once the list is read, the importer is set
  // for it exactly as this page's own «replace» button does (its kind, update-existing-and-add-new, the note), and nothing is written before the diff
  const asked = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("replace");
  React.useEffect(() => {
    if (!asked || replacing) return;
    const record = imports.data?.find(row => row.id === asked);
    if (record && record.status === "completed" && isReplaceable(record.moduleCode)) { setModuleCode(record.moduleCode); setDuplicateMode("upsert"); setReplacing(record.id); }
  }, [asked, imports.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = pickLanguage(language, { ar: {
        title: "استيراد بيانات",
        note: "ارفع XLSX أو CSV، واختر سياسة التكرار، ثم راجع النتيجة قبل تأكيد الكتابة التشغيلية.",
        wbs: "WBS",
        budget: "الميزانية",
        contracts: "العقود",
        materials: "المواد",
        schedule: "الجدول الزمني",
        openingBalances: "الأرصدة الافتتاحية",
        openingRules: "الرصيد الافتتاحي هو أول حركة للمادة في المستودع: لا يُقبل لزوج له حركات سابقة، ولا يعدّل مخزونًا له تاريخ. الكمية أكبر من صفر والمستودع والمادة موجودان وفعّالان.",
        analyze: "تحليل الملف",
        reanalyze: "إعادة التحليل بالتعيين",
        chooseMapping: "اختر عمود الملف",
        confirm: "تأكيد الاستيراد",
        rows: "الصفوف",
        errors: "أخطاء التحقق",
        created: "السجلات المنشأة",
        updated: "السجلات المحدّثة",
        skipped: "السجلات المتجاوزة",
        history: "سجل الاستيراد",
        details: "نتائج الاستيراد",
        viewDetails: "عرض النتائج",
        attemptRejected: "مرفوض — لم يُكتب شيء",
        attemptAwaiting: "بانتظار التأكيد",
        attemptProcessing: "قيد المعالجة",
        attemptImported: "مُستورد",
        attemptUndone: "مُتراجَع عنه",
        discard: "حذف هذه المحاولة",
        discardAsk: "حذف هذه المحاولة؟ لم يُكتب منها شيء، ويُحذف ملفها المحفوظ.",
        rollback: "تراجع عن هذا الاستيراد",
        rollbackAsk: "التراجع يحذف الصفوف التي أنشأها هذا الاستيراد وحده (لا غيرها) ويسجَّل في سجل التدقيق. متابعة؟",
        replace: "استبدال بنسخة أحدث",
        replaceNote: "ارفع الملف الأحدث أدناه: سياسة الصفوف المكررة صارت «تحديث الموجود وإضافة الجديد»، وتظهر معاينة الفروق قبل أي كتابة.",
        results: "نتائج الصفوف",
        duplicateMode: "سياسة الصفوف المكررة",
        choose: "اختر ملفًا",
        mapping: "تعيين الأعمدة المكتشف",
        noRowResults: "لا توجد نتائج صفوف محفوظة لهذا السجل بعد.",
        validationErrors: "أخطاء التحقق المحفوظة",
        field: { activityNo: "رقم النشاط", progressPercent: "نسبة الإنجاز", actualValue: "القيمة الفعلية", forecastValue: "القيمة المتوقعة", entityType: "نوع العنصر", x: "الموضع الأفقي", y: "الموضع الرأسي", width: "العرض", height: "الارتفاع", description: "الوصف", unitOfMeasure: "وحدة القياس", category: "الفئة", referenceSpecification: "المواصفة المرجعية", warehouseCode: "رمز المستودع", materialCode: "رمز المادة", quantity: "الكمية", unitCost: "تكلفة الوحدة", code: "الرمز", name: "الاسم", plannedValue: "القيمة المخططة", costCode: "رمز التكلفة", originalAmount: "القيمة الأصلية", currentAmount: "القيمة الحالية", title: "اسم العقد", counterparty: "الطرف المتعاقد", contractValue: "قيمة العقد", currency: "العملة", recordType: "نوع السجل", wbsCode: "رمز WBS", wbsName: "اسم WBS", parentCode: "رمز الأب", activityCode: "رمز النشاط", activityName: "اسم النشاط", plannedStartAt: "البداية المخططة", plannedFinishAt: "النهاية المخططة", status: "الحالة" },
        status: { uploaded: "مرفوع", analyzing: "قيد المعالجة", validated: "جاهز للتأكيد", completed: "مكتمل", failed: "فشل", importing: "قيد المعالجة", cancelled: "ملغى", confirmed: "مؤكد" },
        duplicate: { fail_on_duplicate: "إيقاف الاستيراد عند وجود تكرار", skip_duplicates: "تجاوز الصفوف الموجودة", update_existing: "تحديث الصفوف الموجودة فقط", upsert: "إنشاء الجديد وتحديث الموجود" },
        action: { created: "تم الإنشاء", updated: "تم التحديث", skipped: "تم التجاوز" },
        workflow: "استيراد منضبط في ثلاث خطوات",
        step1: "اختر نوع البيانات والقالب",
        step2: "ارفع الملف وحلّل التعيين",
        step3: "راجع النتيجة ثم أكّد الكتابة",
        instructions: "لا يكتب النظام أي سجل قبل نجاح التحقق ومراجعة التعيين. لا تُرفَع الأعمدة غير المطلوبة ولا ملفات مجمّعة من أقسام متعددة.",
        template: "تنزيل قالب Excel",
        templateNote: "القالب يحتوي الأعمدة المعتمدة فقط. يمكنك إضافة صفوف بيانات بعد الصف الأول دون تغيير العناوين.",
        requiredColumns: "الأعمدة المطلوبة",
        accepted: `الملفات المعتمدة: XLSX أو CSV للقوالب العادية، وXLSX أو XER للجدول الزمني، حتى ${MAX_IMPORT_UPLOAD_MB} ميغابايت.`,
        fileRules: "ملف واحد، ورقة واحدة، ونوع بيانات واحد. يرفض النظام أي عمود غير معتمد أو رمز مكرر داخل الملف.",
        noFile: "اختر ملفًا قبل التحليل.",
        typeError: "صيغة الملف لا تتوافق مع القالب المحدد.",
        scheduleRules: "ملف الجدول الزمني يقبل WBS والأنشطة المحددة فقط. يتطلب XER جدولي PROJWBS وTASK؛ لا يتجاهل مراجع WBS أو التواريخ غير الصحيحة.",
        sizeError: `حجم الملف أكبر من الحد المسموح به وهو ${MAX_IMPORT_UPLOAD_MB} ميغابايت.`,
        uploading: "جارٍ رفع الملف",
        analyzing: "جارٍ تحليل الملف", importing: "جارٍ كتابة السجلات", progressLabel: "تقدم المعالجة",
        stage: { queued: "في الانتظار", downloading: "قراءة الملف من التخزين", parsing: "قراءة الصفوف", validating: "التحقق من الصفوف", writing: "حفظ النتيجة" },
        failedTitle: "فشلت المعالجة", moreErrors: "تُعرض أول الأخطاء فقط؛ العدد الكامل أعلاه.",
        blocked: "التأكيد محجوب حتى يصبح التحليل خاليًا من أخطاء التحقق.",
        ignored: "تجاهلنا (جداول في الملف لا يقرؤها هذا المستورد، ولا تمنع الاستيراد):",
      }, en: {
        title: "Data import",
        note: "Upload XLSX or CSV, select the duplicate policy, then review the result before confirming the operational write.",
        wbs: "WBS",
        budget: "Budget",
        contracts: "Contracts",
        materials: "Materials",
        schedule: "Schedule",
        openingBalances: "Opening balances",
        openingRules: "An opening balance is the first movement of a material in a warehouse: it is refused for a pair that already has movements and never edits stock that has a history. The quantity is above zero and the warehouse and material exist and are active.",
        analyze: "Analyze file",
        reanalyze: "Reanalyze mapping",
        chooseMapping: "Choose a file column",
        confirm: "Confirm import",
        rows: "Rows",
        errors: "Validation errors",
        created: "Records created",
        updated: "Records updated",
        skipped: "Records skipped",
        history: "Import history",
        details: "Import results",
        viewDetails: "View results",
        attemptRejected: "Rejected — nothing was written",
        attemptAwaiting: "Waiting for confirmation",
        attemptProcessing: "Processing",
        attemptImported: "Imported",
        attemptUndone: "Rolled back",
        discard: "Delete this attempt",
        discardAsk: "Delete this attempt? Nothing was written from it, and its stored file is removed.",
        rollback: "Roll back this import",
        rollbackAsk: "Rolling back deletes only the rows this import created (nothing else) and is recorded in the audit log. Continue?",
        replace: "Replace with a newer version",
        replaceNote: "Upload the newer file below: the duplicate policy is now \"update existing and add new\", and the differences are shown before anything is written.",
        results: "Row results",
        duplicateMode: "Duplicate-row policy",
        choose: "Choose a file",
        mapping: "Detected column mapping",
        noRowResults: "No row results have been saved for this record yet.",
        validationErrors: "Saved validation errors",
        field: { activityNo: "Activity No.", progressPercent: "Progress percent", actualValue: "Actual value", forecastValue: "Forecast value", entityType: "Item type", x: "Horizontal position", y: "Vertical position", width: "Width", height: "Height", description: "Description", unitOfMeasure: "Unit of measure", category: "Category", referenceSpecification: "Reference specification", warehouseCode: "Warehouse code", materialCode: "Material code", quantity: "Quantity", unitCost: "Unit cost", code: "Code", name: "Name", plannedValue: "Planned value", costCode: "Cost code", originalAmount: "Original amount", currentAmount: "Current amount", title: "Contract title", counterparty: "Counterparty", contractValue: "Contract value", currency: "Currency", recordType: "Record type", wbsCode: "WBS code", wbsName: "WBS name", parentCode: "Parent code", activityCode: "Activity code", activityName: "Activity name", plannedStartAt: "Planned start", plannedFinishAt: "Planned finish", status: "Status" },
        status: { uploaded: "Uploaded", analyzing: "Processing", validated: "Ready to confirm", completed: "Completed", failed: "Failed", importing: "Processing", cancelled: "Cancelled", confirmed: "Confirmed" },
        duplicate: { fail_on_duplicate: "Stop when a duplicate exists", skip_duplicates: "Skip existing rows", update_existing: "Update existing rows only", upsert: "Create new and update existing rows" },
        action: { created: "Created", updated: "Updated", skipped: "Skipped" },
        workflow: "Controlled import in three steps",
        step1: "Choose the data type and template",
        step2: "Upload the file and analyze mapping",
        step3: "Review the result, then confirm the write",
        instructions: "The system does not write a record until validation and mapping review succeed. Do not upload columns outside the selected data type or combined files from multiple areas.",
        template: "Download Excel template",
        templateNote: "The template contains only approved columns. Add data rows below the header without changing column names.",
        requiredColumns: "Required columns",
        accepted: `Accepted files: XLSX or CSV for standard templates, and XLSX or XER for schedule import, up to ${MAX_IMPORT_UPLOAD_MB} MB.`,
        fileRules: "One file, one sheet, and one data type. The system rejects unapproved columns and repeated keys inside the file.",
        noFile: "Choose a file before analysis.",
        typeError: "The file format does not match the selected template.",
        scheduleRules: "Schedule import accepts only named WBS and activity records. XER requires PROJWBS and TASK; unresolved WBS links and invalid dates are never ignored.",
        sizeError: `The file exceeds the ${MAX_IMPORT_UPLOAD_MB} MB limit.`,
        uploading: "Uploading the file",
        analyzing: "Analysing the file", importing: "Writing the records", progressLabel: "Processing progress",
        stage: { queued: "Waiting to start", downloading: "Reading the file from storage", parsing: "Reading the rows", validating: "Validating the rows", writing: "Saving the result" },
        failedTitle: "Processing failed", moreErrors: "Only the first errors are listed; the full count is above.",
        blocked: "Confirmation remains blocked until analysis has no validation errors.",
        ignored: "We ignored (tables in the file that this importer does not read; they do not stop the import):",
      }, ur: {
        title: "ڈیٹا امپورٹ",
        note: "XLSX یا CSV اپ لوڈ کریں، دہری قطاروں کی پالیسی منتخب کریں، پھر عملی اندراج کی تصدیق سے پہلے نتیجے کا جائزہ لیں۔",
        wbs: "WBS",
        budget: "بجٹ",
        contracts: "معاہدے",
        materials: "مواد",
        schedule: "شیڈول",
        openingBalances: "ابتدائی بیلنس",
        openingRules: "ابتدائی بیلنس کسی گودام میں کسی مواد کی پہلی نقل و حرکت ہے: جس جوڑے کی پہلے سے نقل و حرکت موجود ہو اس کے لیے یہ مسترد ہوتا ہے، اور یہ کبھی ایسے اسٹاک میں ترمیم نہیں کرتا جس کی تاریخ موجود ہو۔ مقدار صفر سے زیادہ ہو، اور گودام اور مواد موجود اور فعال ہوں۔",
        analyze: "فائل کا تجزیہ کریں",
        reanalyze: "میپنگ کا دوبارہ تجزیہ کریں",
        chooseMapping: "فائل کا کالم منتخب کریں",
        confirm: "امپورٹ کی تصدیق کریں",
        rows: "قطاریں",
        errors: "توثیق کی غلطیاں",
        created: "بنائے گئے ریکارڈ",
        updated: "اپ ڈیٹ کیے گئے ریکارڈ",
        skipped: "چھوڑے گئے ریکارڈ",
        history: "امپورٹ کی تاریخ",
        details: "امپورٹ کے نتائج",
        viewDetails: "نتائج دیکھیں",
        attemptRejected: "مسترد — کچھ بھی نہیں لکھا گیا",
        attemptAwaiting: "تصدیق کا انتظار",
        attemptProcessing: "کارروائی جاری ہے",
        attemptImported: "امپورٹ ہو گیا",
        attemptUndone: "واپس لے لیا گیا",
        discard: "یہ کوشش حذف کریں",
        discardAsk: "یہ کوشش حذف کریں؟ اس سے کچھ بھی نہیں لکھا گیا، اور اس کی محفوظ فائل ہٹا دی جائے گی۔",
        rollback: "یہ امپورٹ واپس لیں",
        rollbackAsk: "واپسی صرف وہ قطاریں حذف کرتی ہے جو اسی امپورٹ نے بنائی تھیں (اور کچھ نہیں)، اور یہ آڈٹ لاگ میں درج ہوتی ہے۔ جاری رکھیں؟",
        replace: "نئے ورژن سے تبدیل کریں",
        replaceNote: "نیچے نئی فائل اپ لوڈ کریں: دہری قطاروں کی پالیسی اب «موجودہ کو اپ ڈیٹ کریں اور نئی شامل کریں» ہے، اور کچھ بھی لکھنے سے پہلے فرق دکھائے جاتے ہیں۔",
        results: "قطاروں کے نتائج",
        duplicateMode: "دہری قطاروں کی پالیسی",
        choose: "فائل منتخب کریں",
        mapping: "شناخت شدہ کالم میپنگ",
        noRowResults: "اس ریکارڈ کے لیے ابھی تک قطاروں کے نتائج محفوظ نہیں کیے گئے۔",
        validationErrors: "محفوظ شدہ توثیق کی غلطیاں",
        field: { activityNo: "سرگرمی نمبر", progressPercent: "پیش رفت فیصد", actualValue: "اصل قدر", forecastValue: "متوقع قدر", entityType: "آئٹم کی قسم", x: "افقی مقام", y: "عمودی مقام", width: "چوڑائی", height: "اونچائی", description: "تفصیل", unitOfMeasure: "پیمائش کی اکائی", category: "زمرہ", referenceSpecification: "حوالہ جاتی تفصیل", warehouseCode: "گودام کوڈ", materialCode: "مواد کوڈ", quantity: "مقدار", unitCost: "فی اکائی لاگت", code: "کوڈ", name: "نام", plannedValue: "منصوبہ بند قدر", costCode: "لاگت کوڈ", originalAmount: "اصل رقم", currentAmount: "موجودہ رقم", title: "معاہدے کا عنوان", counterparty: "فریقِ ثانی", contractValue: "معاہدے کی قدر", currency: "کرنسی", recordType: "ریکارڈ کی قسم", wbsCode: "WBS کوڈ", wbsName: "WBS نام", parentCode: "بالائی کوڈ", activityCode: "سرگرمی کوڈ", activityName: "سرگرمی کا نام", plannedStartAt: "منصوبہ بند آغاز", plannedFinishAt: "منصوبہ بند تکمیل", status: "حیثیت" },
        status: { uploaded: "اپ لوڈ ہو گئی", analyzing: "کارروائی جاری ہے", validated: "تصدیق کے لیے تیار", completed: "مکمل", failed: "ناکام", importing: "کارروائی جاری ہے", cancelled: "منسوخ", confirmed: "تصدیق شدہ" },
        duplicate: { fail_on_duplicate: "دہری قطار ہونے پر رک جائیں", skip_duplicates: "موجودہ قطاریں چھوڑ دیں", update_existing: "صرف موجودہ قطاریں اپ ڈیٹ کریں", upsert: "نئی بنائیں اور موجودہ اپ ڈیٹ کریں" },
        action: { created: "بنایا گیا", updated: "اپ ڈیٹ کیا گیا", skipped: "چھوڑ دیا گیا" },
        workflow: "تین مراحل میں کنٹرول شدہ امپورٹ",
        step1: "ڈیٹا کی قسم اور ٹیمپلیٹ منتخب کریں",
        step2: "فائل اپ لوڈ کریں اور میپنگ کا تجزیہ کریں",
        step3: "نتیجے کا جائزہ لیں، پھر اندراج کی تصدیق کریں",
        instructions: "توثیق اور میپنگ کا جائزہ کامیاب ہونے تک سسٹم کوئی ریکارڈ نہیں لکھتا۔ منتخب ڈیٹا کی قسم سے باہر کے کالم یا متعدد شعبوں کی ملی جلی فائلیں اپ لوڈ نہ کریں۔",
        template: "Excel ٹیمپلیٹ ڈاؤن لوڈ کریں",
        templateNote: "ٹیمپلیٹ میں صرف منظور شدہ کالم ہیں۔ کالموں کے نام بدلے بغیر ہیڈر کے نیچے ڈیٹا کی قطاریں شامل کریں۔",
        requiredColumns: "لازمی کالم",
        accepted: `قابلِ قبول فائلیں: معیاری ٹیمپلیٹس کے لیے XLSX یا CSV، اور شیڈول امپورٹ کے لیے XLSX یا XER، زیادہ سے زیادہ ${MAX_IMPORT_UPLOAD_MB} MB۔`,
        fileRules: "ایک فائل، ایک شیٹ، اور ڈیٹا کی ایک قسم۔ سسٹم غیر منظور شدہ کالم اور فائل کے اندر دہرائی گئی کلیدیں مسترد کرتا ہے۔",
        noFile: "تجزیے سے پہلے فائل منتخب کریں۔",
        typeError: "فائل کی فارمیٹ منتخب ٹیمپلیٹ سے مطابقت نہیں رکھتی۔",
        scheduleRules: "شیڈول امپورٹ صرف نام والے WBS اور سرگرمی کے ریکارڈ قبول کرتا ہے۔ XER کے لیے PROJWBS اور TASK لازمی ہیں؛ حل نہ ہونے والے WBS روابط اور غلط تاریخیں کبھی نظر انداز نہیں کی جاتیں۔",
        sizeError: `فائل ${MAX_IMPORT_UPLOAD_MB} MB کی حد سے زیادہ ہے۔`,
        uploading: "فائل اپ لوڈ ہو رہی ہے",
        analyzing: "فائل کا تجزیہ ہو رہا ہے", importing: "ریکارڈ لکھے جا رہے ہیں", progressLabel: "کارروائی کی پیش رفت",
        stage: { queued: "شروع ہونے کا انتظار", downloading: "اسٹوریج سے فائل پڑھی جا رہی ہے", parsing: "قطاریں پڑھی جا رہی ہیں", validating: "قطاروں کی توثیق ہو رہی ہے", writing: "نتیجہ محفوظ ہو رہا ہے" },
        failedTitle: "کارروائی ناکام ہو گئی", moreErrors: "صرف ابتدائی غلطیاں درج ہیں؛ کل تعداد اوپر دی گئی ہے۔",
        blocked: "جب تک تجزیے میں توثیق کی کوئی غلطی باقی ہے، تصدیق بند رہے گی۔",
        ignored: "ہم نے نظر انداز کیا (فائل کے وہ جدول جنہیں یہ امپورٹر نہیں پڑھتا؛ یہ امپورٹ کو نہیں روکتے):",
      } });
  // G-152: one failure box for the three steps of the upload (address, storage, registration), with the next step in it.
  const uploadFailure = uploadError ?? (createUpload.error ? getLocalizedProjectError(createUpload.error, isArabic) : registerUpload.error ? getLocalizedProjectError(registerUpload.error, isArabic) : null);
  const submit = async () => {
    if (!file) { setLocalError(t.noFile); return; }
    const format = file.name.toLowerCase().endsWith(".xer") ? "xer" : file.name.toLowerCase().endsWith(".csv") ? "csv" : file.name.toLowerCase().endsWith(".xlsx") ? "xlsx" : null;
    // an XER file is always the schedule, whichever kind was ticked; a CSV is not a schedule format
    const routed = format === "xer" && moduleCode !== "schedule";
    const targetModule: ImportModule = format === "xer" ? "schedule" : moduleCode;
    if (!format || (targetModule === "schedule" && format === "csv")) { setLocalError(t.typeError); return; }
    if (routed) setModuleCode("schedule"); setRoutedToSchedule(routed);
    if (file.size > MAX_IMPORT_UPLOAD_BYTES) { setLocalError(t.sizeError); return; }
    setLocalError(null); setUploadError(null); setCurrentImportId(null);
    try {
      const target = await createUpload.mutateAsync({ tenantId, projectId, moduleCode: targetModule, fileName: file.name, sourceFormat: format });
      setUploadPercent(0);
      await putToStorage(target.uploadUrl, target.headers, file, setUploadPercent);
      setUploadPercent(null);
      await registerUpload.mutateAsync({ tenantId, projectId, moduleCode: targetModule, fileName: file.name, sourceFormat: format, uploadKey: target.uploadKey, duplicateMode });
    } catch (error) {
      setUploadPercent(null);
      setUploadError(error instanceof UploadFailure ? (pickLanguage(language, { ar: "تعذّر رفع الملف إلى التخزين. تحقق من الاتصال وأعد المحاولة.", en: "The file could not be uploaded to storage. Check your connection and try again.", ur: "فائل اسٹوریج پر اپ لوڈ نہیں ہو سکی۔ اپنا کنکشن جانچیں اور دوبارہ کوشش کریں۔" })) : getLocalizedProjectError(error, isArabic));
    }
  };
  const requiredFields = moduleCode === "openingBalances" ? ["warehouseCode", "materialCode", "quantity", "unitCost"] : moduleCode === "wbs" ? ["code", "name"] : moduleCode === "budget" ? ["costCode", "originalAmount", "currentAmount"] : moduleCode === "contracts" ? ["code", "title", "counterparty", "contractValue", "currency"] : moduleCode === "materials" ? ["code", "description", "unitOfMeasure", "category"] : ["recordType", "wbsCode"];
  // The blank template is generated by the server from the importer's own field table, so it cannot drift from what the importer reads.
  const attemptBadge = (attempt: string) => { const look: Record<string, { tone: BadgeTone; Icon: typeof XCircle }> = { rejected: { tone: "danger", Icon: XCircle }, awaiting: { tone: "warning", Icon: Clock }, processing: { tone: "info", Icon: Loader2 }, imported: { tone: "success", Icon: CheckCircle2 }, undone: { tone: "neutral", Icon: Undo2 } }; const { tone, Icon } = look[attempt] ?? look.awaiting; return <Badge tone={tone} className="shrink-0"><Icon aria-hidden="true" className="h-3.5 w-3.5" />{attemptLabel(attempt)}</Badge>; };
  const attemptLabel = (attempt: string) => ({ rejected: t.attemptRejected, awaiting: t.attemptAwaiting, processing: t.attemptProcessing, imported: t.attemptImported, undone: t.attemptUndone } as Record<string, string>)[attempt] ?? attempt;
  const templateFile = trpc.dataImports.template.useMutation({ onSuccess: file => {
    const bytes = Uint8Array.from(window.atob(file.base64), value => value.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: file.contentType })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = file.fileName; anchor.click(); URL.revokeObjectURL(url);
  } });
  const downloadTemplate = () => templateFile.mutate({ moduleCode, locale: language });
  // Export → edit → re-import: before anything is written, the rows the file would add, change (old → new) or conflict on.
  const previewable = current?.status === "validated" && !current.analysis?.errors.length;
  const diff = trpc.dataImports.diff.useQuery({ tenantId, projectId, importId: current?.id ?? "00000000-0000-0000-0000-000000000000" }, { enabled: Boolean(previewable), retry: false });
  const diffReady = diff.data?.supported ? diff.data : undefined;
  const diffUtils = trpc.useUtils();
  // owner's order 18-12: the whole list (not the first page) for the Excel download of the differences
  const loadAllDiff = async () => { const all = await diffUtils.dataImports.diff.fetch({ tenantId, projectId, importId: current!.id, full: true }); if (!all.supported) throw new Error("PROJECT_OS_IMPORT_DIFF_UNAVAILABLE"); return all; };
  const selected = detail.data;
  // The server groups the stored errors; a poll from before that (or a reply without groups) is grouped here from the errors it lists, so the screen never shows one identical line per row.
  const errorGroupsOf = (analysis: { errors: { rowNumber: number; code: string; field?: string | null }[]; errorGroups?: { code: string; field: string | null; count: number; rows: number[]; values: string[] }[] }) => analysis.errorGroups ?? Array.from(analysis.errors.reduce((groups, error) => {
    const key = `${error.code}|${error.field ?? ""}`; const group = groups.get(key) ?? { code: error.code, field: error.field ?? null, count: 0, rows: [] as number[], values: [] as string[] };
    group.count += 1; if (group.rows.length < 5) group.rows.push(error.rowNumber); return groups.set(key, group);
  }, new Map<string, { code: string; field: string | null; count: number; rows: number[]; values: string[] }>()).values());
  // One line per kind of error: how many rows, which rows (the first few) and the offending values, instead of the same sentence once per row.
  const errorGroupDetail = (group: { count: number; rows: number[]; values: string[] }) => {
    const rows = group.rows.join("، "); const distinct = Array.from(new Set(group.values)); const values = distinct.map(value => `«${value}»`).join("، ");
    const more = group.count > group.rows.length;
    return pickLanguage(language, {
      ar: ` — ${group.count} ${group.count === 1 ? "صف" : "صفًا"}: ${rows}${more ? " …" : ""}${values ? ` — القيمة: ${values}` : ""}`,
      en: ` — ${group.count} ${group.count === 1 ? "row" : "rows"}: ${group.rows.join(", ")}${more ? " …" : ""}${values ? ` — value: ${distinct.map(value => `"${value}"`).join(", ")}` : ""}`,
      ur: ` — ${group.count} قطار${group.count === 1 ? "" : "یں"}: ${group.rows.join("، ")}${more ? " …" : ""}${values ? ` — قدر: ${values}` : ""}`,
    });
  };
  // Q-66 (I68): the grid's columns from the analysis (each field with the column it was read from, or none) and its reasons in this screen's words
  const gridColumns = (analysis: { headers: string[]; mapping?: Record<string, unknown> | null }) => {
    const mapping = (analysis.mapping ?? {}) as Record<string, string>;
    const keys = Array.from(new Set([...requiredFields, ...Object.keys(mapping)]));
    return { headers: analysis.headers, fields: keys.map(key => ({ key, required: requiredFields.includes(key), header: mapping[key] ?? null })), overridden: false };
  };
  const gridReason = (error: GridReason) => {
    const own = importErrorLabel(error.code);
    const said = own !== error.code ? own : pmcImportReason({ ...error, field: undefined, rowNumber: error.rowNumber ?? 0 } as Parameters<typeof pmcImportReason>[0], language);
    return error.field ? `${said} · ${t.field[error.field as keyof typeof t.field] ?? error.field}` : said;
  };
  const importErrorLabel = (code: string) => ({
    IMPORT_REFERENCE_NOT_FOUND: pickLanguage(language, { ar: "المستودع أو المادة غير موجود في هذا المشروع أو غير فعّال.", en: "The warehouse or material does not exist in this project or is not active.", ur: "یہ گودام یا مادّہ اس پروجیکٹ میں موجود نہیں یا فعال نہیں ہے۔" }),
    IMPORT_SINGLE_SHEET_REQUIRED: pickLanguage(language, { ar: "يجب أن يحتوي الملف على ورقة عمل واحدة فقط.", en: "The file must contain exactly one worksheet.", ur: "فائل میں صرف ایک ورک شیٹ ہونی چاہیے۔" }),
    // Q-50: a ledger file may carry other sheets (notes, a cover); two sheets that both hold the table are refused, naming them
    IMPORT_SHEET_AMBIGUOUS: pickLanguage(language, { ar: "أكثر من ورقة في الملف فيها أعمدة هذا النوع: احذف الورقة الزائدة أو انقل الجدول إلى ورقة واحدة.", en: "More than one sheet in the file holds the columns of this type: remove the extra sheet or keep the table on one sheet.", ur: "فائل کی ایک سے زیادہ شیٹس میں اس قسم کے کالم ہیں: زائد شیٹ حذف کریں یا جدول ایک ہی شیٹ پر رکھیں۔" }),
    IMPORT_UNSUPPORTED_COLUMN: pickLanguage(language, { ar: "يوجد عمود غير معتمد لنوع البيانات المحدد.", en: "The file includes a column not approved for the selected data type.", ur: "فائل میں ایسا کالم ہے جو منتخب ڈیٹا کی قسم کے لیے منظور شدہ نہیں۔" }),
    IMPORT_DUPLICATE_FILE_KEY: pickLanguage(language, { ar: "يوجد رمز مكرر داخل الملف. صحح التكرار قبل التحليل.", en: "A business key is repeated inside the file. Correct the duplicate before analysis.", ur: "فائل کے اندر ایک کاروباری کلید دہرائی گئی ہے۔ تجزیے سے پہلے نقل درست کریں۔" }),
      IMPORT_MAPPING_INVALID: pickLanguage(language, { ar: "لا يجوز ربط عمود ملف واحد بأكثر من حقل معتمد.", en: "A file column cannot be assigned to more than one approved field.", ur: "فائل کا ایک کالم ایک سے زیادہ منظور شدہ خانوں سے منسلک نہیں ہو سکتا۔" }),
      IMPORT_INVALID_CURRENCY: pickLanguage(language, { ar: "العملة يجب أن تكون الريال السعودي SAR؛ في الإصدار الأول لا تُقبل عملة أخرى.", en: "The currency must be the Saudi riyal, SAR; no other currency is accepted in this first version.", ur: "کرنسی سعودی ریال SAR ہونی چاہیے؛ اس پہلے ورژن میں کوئی اور کرنسی قبول نہیں۔" }),
      IMPORT_WBS_PARENT_SELF: pickLanguage(language, { ar: "رمز الأب هو رمز الصف نفسه: العنصر لا يكون أبًا لنفسه.", en: "The parent code is the row's own code: an item cannot be its own parent.", ur: "بالائی کوڈ اسی قطار کا اپنا کوڈ ہے: کوئی آئٹم اپنا بالائی نہیں ہو سکتا۔" }),
      SCHEDULE_RECORD_TYPE_INVALID: pickLanguage(language, { ar: "نوع السجل يجب أن يكون WBS أو Activity.", en: "Record type must be WBS or Activity.", ur: "ریکارڈ کی قسم WBS یا Activity ہونی چاہیے۔" }),
      SCHEDULE_WBS_REFERENCE_UNRESOLVED: pickLanguage(language, { ar: "يشير النشاط إلى رمز WBS غير موجود في الملف.", en: "The activity references a WBS code that is absent from the file.", ur: "سرگرمی ایک ایسے WBS کوڈ کا حوالہ دیتی ہے جو فائل میں موجود نہیں۔" }),
      SCHEDULE_DATE_INVALID: pickLanguage(language, { ar: "تاريخ النشاط غير صالح أو أن النهاية تسبق البداية.", en: "An activity date is invalid or the finish precedes the start.", ur: "سرگرمی کی تاریخ غلط ہے یا اختتام آغاز سے پہلے ہے۔" }),
      SCHEDULE_STATUS_INVALID: pickLanguage(language, { ar: "حالة النشاط غير معتمدة في قالب الجدول الزمني.", en: "The activity status is not supported by the schedule template.", ur: "سرگرمی کی حیثیت شیڈول ٹیمپلیٹ میں معاون نہیں۔" }),
      SCHEDULE_FORMAT_INVALID: pickLanguage(language, { ar: "الجدول الزمني يقبل XLSX أو XER فقط.", en: "Schedule import accepts XLSX or XER only.", ur: "شیڈول امپورٹ صرف XLSX یا XER قبول کرتا ہے۔" }),
      IMPORT_FORMAT_INVALID: pickLanguage(language, { ar: "صيغة الملف لا تتوافق مع القالب المحدد.", en: "The file format does not match the selected template.", ur: "فائل کا فارمیٹ منتخب ٹیمپلیٹ سے میل نہیں کھاتا۔" }),
      XER_REQUIRED_TABLE_MISSING: pickLanguage(language, { ar: "ملف XER يجب أن يحتوي على جدولي PROJWBS وTASK.", en: "The XER file must include PROJWBS and TASK tables.", ur: "XER فائل میں PROJWBS اور TASK ٹیبلز ہونے چاہئیں۔" }),
      XER_UNSUPPORTED_TABLE: pickLanguage(language, { ar: "يحتوي ملف XER على جدول غير مدعوم في قالب الجدول الزمني المحكوم.", en: "The XER file includes a table that the controlled schedule template does not support.", ur: "XER فائل میں ایک ایسا ٹیبل ہے جسے مقررہ شیڈول ٹیمپلیٹ معاون نہیں۔" }),
  }[code] ?? code);

  return (
    <section className="rounded-[var(--radius-lg)] border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-[var(--radius-md)] bg-[var(--dashio-indigo)]/10 text-primary"><FileSpreadsheet className="h-5 w-5" /></span><div><h2 className="font-semibold">{t.title}</h2><p className="mt-1 text-xs text-muted-foreground">{t.note}</p></div></div><span className="rounded-full bg-[var(--dashio-aqua)]/10 px-3 py-1 text-xs font-semibold text-foreground">{t.workflow}</span></div>
      {imports.data?.length ? <details className="mt-4 rounded-lg border border-border p-3"><summary className="cursor-pointer font-semibold">{pickLanguage(language, { ar: "إدارة الملفات المستوردة", en: "Manage imported files", ur: "درآمد شدہ فائلوں کا انتظام" })} ({imports.data.length})</summary><div className="mt-2 space-y-2">{imports.data.slice(0, historyLimit).map(row => { const record = { ...row, attempt: attemptState({ status: row.status, errorCount: Number((row as { errorCount?: number }).errorCount ?? 0) }) }; return <div className="rounded-lg bg-muted p-2 text-xs" key={record.id} data-testid={`import-attempt-${record.attempt}`}><div className="flex items-center justify-between gap-3"><span className="min-w-0 truncate">{record.fileName}</span>{attemptBadge(record.attempt)}</div><p className="mt-1 text-muted-foreground">{t.duplicate[record.duplicateMode as DuplicateMode] ?? record.duplicateMode}</p>{record.status === "completed" && <p className="mt-1 text-muted-foreground">{t.created}: {record.createdRows} · {t.updated}: {record.updatedRows} · {t.skipped}: {record.skippedRows}</p>}<div className="mt-2 flex flex-wrap gap-2">{record.status === "validated" && isGeneralImportModule(record.moduleCode) && <WriteGate permission={importModulePermissions[record.moduleCode]} projectId={projectId}><DsButton size="md" disabled={confirm.isPending} onClick={() => confirm.mutate({ tenantId, projectId, importId: record.id })}>{t.confirm}</DsButton></WriteGate>}<DsButton size="md" variant="secondary" onClick={() => setSelectedImportId(record.id)}>{t.viewDetails}</DsButton>{canDiscardAttempt(record.attempt) && <WriteGate permission={anyImportPermission} projectId={projectId}><DsButton size="md" variant="secondary" disabled={discard.isPending} onClick={() => { if (window.confirm(t.discardAsk)) discard.mutate({ tenantId, projectId, importId: record.id }); }}>{t.discard}</DsButton></WriteGate>}{record.attempt === "imported" && canRollbackModule(record.moduleCode) && <WriteGate permission="project.manage" projectId={projectId}><DsButton size="md" variant="secondary" disabled={rollback.isPending} onClick={() => { if (window.confirm(t.rollbackAsk)) rollback.mutate({ tenantId, projectId, importId: record.id }); }}>{t.rollback}</DsButton></WriteGate>}{record.attempt === "imported" && isReplaceable(record.moduleCode) && <WriteGate permission={importModulePermissions[record.moduleCode]} projectId={projectId}><DsButton size="md" variant="secondary" onClick={() => { if (isReplaceable(record.moduleCode)) setModuleCode(record.moduleCode); setDuplicateMode("upsert"); setReplacing(record.id); }}>{t.replace}</DsButton></WriteGate>}</div></div>; })}</div>{imports.data.length > historyLimit && <DsButton size="md" variant="secondary" onClick={() => setHistoryLimit(count => count + 20)}>{pickLanguage(language, { ar: "عرض عمليات استيراد أقدم", en: "Show older imports", ur: "پرانی درآمدات دکھائیں" })}</DsButton>}</details> : null}
      <div className="mt-5 grid gap-3 md:grid-cols-3"><Step icon={ListChecks} number="1" title={t.step1} /><Step icon={Upload} number="2" title={t.step2} /><Step icon={BadgeCheck} number="3" title={t.step3} /></div>
      <div className="mt-5 rounded-[var(--radius-md)] border border-[var(--dashio-aqua)]/20 bg-[var(--dashio-aqua)]/[.07] p-4 text-sm text-foreground"><p className="font-semibold">{t.instructions}</p><p className="mt-2 text-xs text-muted-foreground">{t.accepted}</p><p className="mt-1 text-xs font-medium text-foreground">{t.fileRules}</p></div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,.8fr)]"><div className="rounded-[var(--radius-md)] border border-border p-4"><p className="text-sm font-semibold">{t.step1}</p><div className="mt-3 flex flex-wrap gap-2"><Button type="button" variant={moduleCode === "wbs" ? "default" : "outline"} onClick={() => { setModuleCode("wbs"); setMappingOverride({}); setLocalError(null); }}>{t.wbs}</Button><Button type="button" variant={moduleCode === "budget" ? "default" : "outline"} onClick={() => { setModuleCode("budget"); setMappingOverride({}); setLocalError(null); }}>{t.budget}</Button><Button type="button" variant={moduleCode === "contracts" ? "default" : "outline"} onClick={() => { setModuleCode("contracts"); setMappingOverride({}); setLocalError(null); }}>{t.contracts}</Button><Button type="button" variant={moduleCode === "materials" ? "default" : "outline"} onClick={() => { setModuleCode("materials"); setMappingOverride({}); setLocalError(null); }}>{t.materials}</Button><Button type="button" variant={moduleCode === "schedule" ? "default" : "outline"} onClick={() => { setModuleCode("schedule"); setMappingOverride({}); setLocalError(null); }}>{t.schedule}</Button><Button type="button" variant={moduleCode === "openingBalances" ? "default" : "outline"} onClick={() => { setModuleCode("openingBalances"); setMappingOverride({}); setLocalError(null); }}>{t.openingBalances}</Button></div><p className="mt-4 text-xs font-semibold text-muted-foreground">{t.requiredColumns}</p><div className="mt-2 flex flex-wrap gap-2">{templateHeadersIn(moduleCode, language).map(header => <span key={header} className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">{header}</span>)}</div><Button type="button" variant="outline" className="mt-4" onClick={downloadTemplate}><Download className="me-2 h-4 w-4" />{t.template}</Button><p className="mt-2 text-xs leading-5 text-muted-foreground">{t.templateNote}</p>{moduleCode === "schedule" && <p className="mt-2 text-xs leading-5 text-warning">{t.scheduleRules}</p>}{moduleCode === "openingBalances" && <p className="mt-2 text-xs leading-5 text-warning">{t.openingRules}</p>}</div><WriteGate permission={importModulePermissions[moduleCode]} projectId={projectId} reason={importDeniedReason(importModulePermissions[moduleCode])}><div className="rounded-[var(--radius-md)] border border-border p-4"><p className="text-sm font-semibold">{t.step2}</p><label className="mt-3 block text-xs font-medium text-foreground">{t.duplicateMode}<Select className="mt-1" value={duplicateMode} onValueChange={value => setDuplicateMode(value as DuplicateMode)} options={(Object.keys(t.duplicate) as DuplicateMode[]).map(mode => ({ value: mode, label: t.duplicate[mode] }))} /></label><Input className="mt-3" aria-label={t.choose} type="file" accept={moduleCode === "schedule" ? ".xlsx,.xer" : ".xlsx,.csv,.xer"} onChange={event => { setFile(event.target.files?.[0] ?? null); setLocalError(null); }} /><Button className="mt-3 w-full" disabled={busy} onClick={submit}>{t.analyze}</Button>{file ? <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><FileCheck2 className="h-3.5 w-3.5 text-[var(--dashio-aqua-text)]" />{file.name}</p> : null}{uploadPercent !== null && <p role="status" className="mt-2 text-xs text-muted-foreground">{t.uploading} {uploadPercent}%</p>}</div></WriteGate></div>
      {localError && <p role="alert" className="mt-3 text-xs text-destructive">{localError}</p>}
      {routedToSchedule && !localError && <p role="status" data-testid="xer-routed-notice" className="mt-3 text-xs text-info-soft-foreground">{pickLanguage(language, { ar: "هذا ملف Primavera (XER)، فحوّلناه تلقائيًا إلى نوع «الجدول الزمني».", en: "This is a Primavera (XER) file, so it was sent to the Schedule kind automatically.", ur: "یہ Primavera (XER) فائل ہے، اس لیے اسے خودکار طور پر «شیڈول» کی قسم میں بھیج دیا گیا۔" })}</p>}
      {uploadFailure && <div role="alert" data-import-failure className="mt-3 rounded-[var(--radius-md)] border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"><p>{uploadFailure}</p><p className="mt-1 text-foreground">{pickLanguage(language, { ar: "لم يُرفع الملف ولم يُكتب شيء. الملف ما زال مختارًا، فأعد المحاولة.", en: "The file was not uploaded and nothing was written. It is still selected, so try again.", ur: "فائل اپ لوڈ نہیں ہوئی اور کچھ محفوظ نہیں ہوا۔ فائل اب بھی منتخب ہے، دوبارہ کوشش کریں۔" })}</p><Button type="button" variant="outline" className="mt-2" disabled={busy || !file} onClick={submit}>{pickLanguage(language, { ar: "إعادة المحاولة", en: "Try again", ur: "دوبارہ کوشش کریں" })}</Button></div>}
      {current && <div className="mt-3 rounded-lg bg-accent p-3 text-xs text-accent-foreground" data-testid="import-job">
        <p className="font-medium">{t.status[current.status as keyof typeof t.status] ?? current.status}</p>
        {(current.status === "analyzing" || current.status === "importing") && <div role="status" aria-live="polite" className="mt-2">
          <p>{current.status === "analyzing" ? t.analyzing : t.importing}{current.progressStage ? ` — ${t.stage[current.progressStage as keyof typeof t.stage] ?? current.progressStage}` : ""} ({current.progressPercent}%)</p>
          <progress className="mt-1 h-2 w-full" max={100} value={current.progressPercent} aria-label={t.progressLabel} />
        </div>}
        {current.status === "failed" && <div role="alert" className="mt-2 rounded-[var(--radius-sm)] border border-destructive/30 bg-danger-soft p-3 text-danger-soft-foreground">
          <p className="font-semibold">{t.failedTitle}</p>
          <p className="mt-1">{current.failureReason ? (pickLanguage(language, getProjectError(current.failureReason).messages)) : t.failedTitle}</p>
        </div>}
        {(current.status === "uploaded" || current.status === "validated") && current.analysis && <>
          <p>{t.rows}: {current.totalRows}</p>
          <p>{t.errors}: {current.analysis.errorsTotal}</p>
          {(current.analysis.warnings ?? []).length > 0 && <p className="mt-2 rounded-[var(--radius-sm)] border border-warning/30 bg-warning-soft p-2 text-warning-soft-foreground" data-testid="import-ignored">{t.ignored} <bdi dir="ltr">{(current.analysis.warnings ?? []).map(warning => warning.field).filter(Boolean).join(" · ")}</bdi></p>}
          {Object.keys(current.analysis.mapping ?? {}).length > 0 && <div className="mt-2"><p className="font-medium">{t.mapping}</p><ul className="mt-1 list-disc ps-4">{Object.entries(current.analysis.mapping ?? {}).map(([field, header]) => <li key={field}>{t.field[field as keyof typeof t.field] ?? field}: {String(header)}</li>)}</ul></div>}
          {current.analysis.errors.length > 0 && <div className="mt-3 rounded-[var(--radius-sm)] border border-destructive/30 bg-danger-soft p-3 text-xs text-danger-soft-foreground"><p className="font-semibold">{t.errors}</p><ul className="mt-1 space-y-1" data-testid="import-error-groups">{errorGroupsOf(current.analysis).map(group => <li key={`${group.code}-${group.field ?? ""}`}>{importErrorLabel(group.code)}{group.field ? ` (${group.field})` : ""}{errorGroupDetail(group)}</li>)}</ul>{errorGroupsOf(current.analysis).length >= 100 && <p className="mt-1">{t.moreErrors}</p>}</div>}
          {/* Q-66 (adviser's I68: one grid in every import screen): the file as the importer read it — every row, each reason on its cell, the columns not read
              beside them — to look at before confirming; read-only here (the file is corrected and uploaded again), its column chosen from its header */}
          {current.analysis.headers.length > 0 && <ImportGrid key={`${current.id}:grid:${JSON.stringify(current.analysis.mapping ?? {})}`} tenantId={tenantId} projectId={projectId} importId={current.id} columns={gridColumns(current.analysis)} applied={[]} ignoredRows={[]} readRows={[]} language={language} editable={false} fieldLabel={field => t.field[field as keyof typeof t.field]} reason={gridReason} />}
          {current.analysis.errors.length > 0 && current.analysis.headers.length > 0 && <WriteGate permission={importModulePermissions[moduleCode]} projectId={projectId}><div className="mt-3 space-y-2"><p className="font-medium">{t.chooseMapping}</p>{requiredFields.map(field => <label className="block" key={field}>{t.field[field as keyof typeof t.field] ?? field}<Select className="mt-1" value={mappingOverride[field] || AUTO_MAPPING} onValueChange={value => setMappingOverride(existing => ({ ...existing, [field]: value === AUTO_MAPPING ? "" : value }))} options={[{ value: AUTO_MAPPING, label: t.chooseMapping }, ...current.analysis!.headers.map(header => ({ value: header, label: header }))]} /></label>)}<Button type="button" disabled={reanalyze.isPending || requiredFields.some(field => !mappingOverride[field])} onClick={() => reanalyze.mutate({ tenantId, projectId, importId: current.id, mappingOverride })}>{t.reanalyze}</Button></div></WriteGate>}
          {current.status === "validated" && !current.analysis.errors.length ? <WriteGate permission={importModulePermissions[moduleCode]} projectId={projectId}>{diffReady && <ImportDiffPreview diff={diffReady} isArabic={isArabic} fieldLabel={field => t.field[field as keyof typeof t.field]} loadAll={loadAllDiff} />}{diff.error && <p role="alert" className="mt-3 text-xs text-destructive">{getLocalizedProjectError(diff.error, isArabic)}</p>}{/* Q-69: the confirm stays in reach below a long preview — on the shared action bar, with the step it closes as its line; what it sends is unchanged */}<StickyActionBar label={t.confirm} summary={t.step3}><Button size="lg" className="min-h-12 w-full sm:w-auto sm:min-w-64" type="button" disabled={confirm.isPending || diff.isLoading || Boolean(diffReady && diffReady.summary.conflict > 0)} onClick={() => confirm.mutate({ tenantId, projectId, importId: current.id, approvedDiffHash: diffReady?.diffHash })}>{t.confirm}</Button></StickyActionBar></WriteGate> : <p className="mt-3 text-xs font-medium text-warning">{t.blocked}</p>}
        </>}
        {current.status === "completed" && <p className="mt-2">{t.created}: {current.createdRows} · {t.updated}: {current.updatedRows} · {t.skipped}: {current.skippedRows}</p>}
      </div>}
      {progress.error && <p role="alert" className="mt-3 text-xs text-destructive">{getLocalizedProjectError(progress.error, isArabic)}</p>}
      {confirm.error && <p className="mt-3 text-xs text-destructive">{getLocalizedProjectError(confirm.error, isArabic)}</p>}
      {(discard.error || rollback.error) && <p role="alert" className="mt-3 text-xs text-destructive">{getLocalizedProjectError((discard.error ?? rollback.error)!, isArabic)}</p>}
      {replacing && <p role="status" className="mt-3 rounded-lg bg-warning-soft p-2 text-xs text-warning-soft-foreground" data-testid="replace-note">{t.replaceNote}</p>}
      <SourceNotice query={imports} isArabic={isArabic} title={pickLanguage(language, { ar: "سجل الاستيرادات السابقة", en: "Previous imports", ur: "پچھلے امپورٹس" })} />

      {selectedImportId && <div className="mt-5 border-t border-border pt-4"><h3 className="text-sm font-medium">{t.details}</h3>{detail.error && <p className="mt-2 text-xs text-destructive">{getLocalizedProjectError(detail.error, isArabic)}</p>}{selected && <div className="mt-2 rounded-lg bg-muted p-3 text-xs"><p className="font-medium">{selected.fileName}</p><p className="mt-1 text-muted-foreground">{t.duplicate[selected.duplicateMode as DuplicateMode] ?? selected.duplicateMode}</p>{selected.rowResults.length ? <div className="mt-3"><p className="font-medium">{t.results}</p><ul className="mt-1 space-y-1">{selected.rowResults.slice(0, 20).map(result => <li key={`${result.rowNumber}-${result.action}`} className="flex justify-between gap-3"><span>#{result.rowNumber} · {result.rowKey}</span><span>{t.action[result.action]}</span></li>)}</ul></div> : <p className="mt-3 text-muted-foreground">{t.noRowResults}</p>}{selected.errors.length ? <div className="mt-3"><p className="font-medium">{t.validationErrors}</p><ul className="mt-1 space-y-1">{selected.errors.slice(0, 20).map(error => <li key={`${error.rowNumber}-${error.code}`}>#{error.rowNumber} · {error.code}</li>)}</ul></div> : null}</div>}</div>}
    </section>
  );
}

function Step({ icon: Icon, number, title }: { icon: typeof ListChecks; number: string; title: string }) {
  return <div className="flex items-center gap-3 rounded-[var(--radius-md)] border border-border bg-muted/40 p-3"><span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{number}</span><Icon className="h-4 w-4 text-primary" /><span className="text-xs font-semibold text-foreground">{title}</span></div>;
}
