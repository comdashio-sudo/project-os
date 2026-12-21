// Interactive master-plan drawing: read a DXF in the browser, match its shapes to the plan's units,
// let a person confirm each link, colour the map by unit status, and export the confirmed links.
// The file never leaves the browser, and nothing is saved on the server (G-189).
import { activityItemLabel, visibleActivityCode } from "@shared/activityCodes";
import { FileButton, Select } from "@/components/ds";

/** Radix lists carry no empty value: "no unit chosen" is this sentinel, never a unit id. */
const NO_CHOICE = "__none";
import React, { useDeferredValue, useEffect, useLayoutEffect, useMemo, useState, type ChangeEvent } from "react";
import { trpc } from "@/lib/trpc";
import { latestVersionId } from "@/lib/masterPlanDrawingLayout";
import { useMasterPlanDrawingLayout } from "@/lib/useMasterPlanDrawingLayout";
import { SectionMessage } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getProjectError } from "@shared/projectErrors";
import { matchDrawingToUnits, type ProjectUnit } from "@/lib/dxf/dxfMatch";
import { readDxf, type DxfDrawing } from "@/lib/dxf/dxfReader";
import { rasterKind, readPdfPage, readRasterImage } from "@/lib/raster/rasterFile";
import { readPdfVector } from "@/lib/raster/pdfVector";
import { PanZoomControls, usePanZoom } from "@/components/PanZoomMap";
import { useAuth } from "@/_core/hooks/useAuth";
import type { OcrWorker } from "@/lib/raster/ocrWorker";
import { MeasureOverlay, MeasurePanel, drawingPointFromClient, type MeasureTool } from "@/components/MasterPlanMeasure";
import type { DrawingCalibration, PlanPoint } from "@shared/masterPlanCalibration";
import { ManualLinkPanel, useManualText, type LinkTool } from "@/components/MasterPlanManualLink";
import { MasterPlanColourPanel, useColourText } from "@/components/MasterPlanColourPanel";
import { DETAIL_RANK, blockFrames, labelRun, orientedBox, placeBlockNames, type OrientedBox } from "@/lib/drawingShape";
import { PAPER, exportDrawingFile, type ExportKeyEntry, type ExportSpec } from "@/lib/drawingExport";
import { formatNumber } from "@/components/ds/format";
import { SITE_COLOUR, colourUnits, type SiteUnit, unitNumberOf } from "@/lib/masterPlanColouring";
import { boundsOf, hatchIndexOf, pickVilla, type ListedVilla } from "@/lib/masterPlanSelection";
import { MasterPlanVillaList, ModelHatchDefs, ModelLegend, VillaInfoPanel } from "@/components/MasterPlanVillaList";
import { MasterPlanStructurePanel } from "@/components/MasterPlanStructurePanel";
import { groupShapes, matchGroups, proposalsOf, type Flips, type StructUnit } from "@/lib/dxf/dxfStructure";
import { PlanFilterBar, VillaStatusBar } from "@/components/PlanFilterBar";
import { EMPTY_FILTERS, loadFilters, saveFilters, unavailableReasons, villaMatches, type SiteFilters } from "@/lib/siteMapFilters";
import { LinkStatusBar, NumbersNote, ShapeKey, GoToVilla, VillaHint, useLinkBarText, type HintHandle } from "@/components/MasterPlanLinkBar";
import { MIN_TEXT_PX, SELECTED_TEXT_PX, villaDetail, villaLabel, zoomForReadableNumbers } from "@/lib/masterPlanLabels";
import { allNotStarted, progressCounts, progressLook } from "@/lib/drawingProgressColour";
import { NO_DATA_FILL, PROGRESS_CLASSES, PROGRESS_FILL, progressClass, type ProgressClass } from "@/lib/masterPlanSiteMap";
import { PROPOSED_COLOUR, UNIT_STATUS_COLOUR } from "@/lib/dxf/dxfReview";
import { MasterPlanShapeEditor, type Direction, type ShapeTool, type TopologyNotice } from "@/components/MasterPlanShapeEditor";
import { addedShapeId, applyEdits, emptyHistory, moveNearestCorner, moveTo, nudgeStep, pushEdit, shapesNeedingReview, syncItems, transformGroup, translate, undo as undoEdit } from "@/lib/dxf/shapeEdit";
import { mergeEdit, splitEdit } from "@/lib/dxf/shapeTopology";
import { MANUAL_LAYER, addManualShape, markerSide, removeManualShape, shapeAt, squareAround, unlinkedUnits } from "@/lib/dxf/manualLinks";
import { confirmAllProposals,
  reviewQueue,
  assignUnit,
  buildReview,
  clearLink,
  confirmLink,
  exportLinksCsv,
  exportLinksJson,
  linkStatus,
  nothingStartedYet,
  polygonFill,
  shapeLook,
  rejectLink,
  summarizeReview,
  type ReviewItem,
  type ReviewResult,
} from "@/lib/dxf/dxfReview";

// The browser parses the file; this cap keeps very large files from freezing the page.
const MAX_DXF_BYTES = 50 * 1024 * 1024;

type PlanUnit = ProjectUnit & { name: string; status: string; progressPercent: string };

// OCR and the PDF reader load their files from /ocr, which vite.config.ts copies at build; the CSP allows no other origin.
const OCR_ASSETS = { workerPath: "/ocr/worker.min.js", corePath: "/ocr/core", langPath: "/ocr/lang" };

type ViewError = { kind: "read" | "file" | "action"; code: string; message: { ar: string; en: string; ur: string } };

const text = {
  ar: {
    title: "الماستر بلان",
    intro: "ارفع الرسم: صورة PNG أو JPG، أو PDF، أو DXF. كبّر وحرّك بالإصبعين أو بالأزرار. تُربط الأشكال بالوحدات تلقائيًا، ويجب أن تؤكد كل ربط قبل أن يُحسب.",
    upload: "اختيار ملف الرسم",
    noUnits: "لا توجد فلل لهذا المشروع بعد. استورد «قائمة الفلل» من صفحة الاستيراد، فتظهر هنا للربط بالرسم.",
    noPlan: "لا توجد خطة رئيسية لهذا المشروع بعد. أدخل الرمز والعنوان في قسم «الخطة الرئيسية» واضغط «إنشاء الخطة الرئيسية». ثم عُد إلى «اختيار ملف الرسم» لقراءة الوحدات وحفظ الرسم.",
    summary: (c: { confirmed: number; proposed: number; unlinked: number; unitsRemaining: number; unitsTotal: number }) =>
      `مؤكَّد: ${c.confirmed} · مقترح: ${c.proposed} · غير مربوط: ${c.unlinked} · وحدات متبقية: ${c.unitsRemaining} من ${c.unitsTotal}`,
    shapes: "الأشكال",
    shape: (n: number) => `شكل ${n}`,
    state: { proposed: "مقترح", confirmed: "مؤكَّد", unlinked: "غير مربوط" },
    unitStatus: { not_started: "لم تبدأ", in_progress: "قيد التنفيذ", completed: "مكتملة", blocked: "متوقفة" },
    reason: {
      no_text: "لا يوجد نص داخل الشكل",
      several_texts_in_polygon: "أكثر من نص داخل الشكل",
      duplicate_unit_code: "رمز مشترك بين وحدتين",
      several_polygons_for_unit: "وحدة يطالبها أكثر من شكل",
      rejected_by_reviewer: "رُفض يدويًا",
      model_mismatch: "النموذج المرسوم يخالف السجل",
      no_register_code: "لا رقم من سجل الوحدات داخل القطعة",
    },
    confirm: "تأكيد",
    reject: "رفض",
    clear: "إلغاء الربط",
    assignLabel: "اختيار وحدة",
    assign: "ربط بالوحدة",
    noChoice: "اختر وحدة",
    selected: "المحدد",
    none: "لم يُحدَّد شكل بعد",
    map: "خريطة الرسم",
    exportTitle: "مخطط الماستر بلان",
    exportSubtitle: (date: string, mode: string, villas: number) => `${date} · التلوين: ${mode} · ${formatNumber(villas)} فيلا مربوطة`,
    exportModeStatus: "حالة الوحدة في الخطة", exportModeProgress: "إنجاز الفيلا الكلي (موزون)",
    exported: (width: number, height: number, labelled: number, total: number, names: number, blocks: number) => `صُدِّر المخطط كاملًا: ${formatNumber(width)}×${formatNumber(height)} بكسل، ${formatNumber(labelled)} من ${formatNumber(total)} فيلا برقمها، و${names} من ${blocks} بلوكًا باسمه.`,
    exportFailed: "تعذّر التصدير على هذا الجهاز. جرّب مرة أخرى أو من جهاز آخر.",
    zoomIn: "تكبير",
    zoomOut: "تصغير",
    resetView: "ملاءمة الشاشة",
    zoomSlider: "مستوى التكبير",
    villaComplete: "مكتملة",
    page: "الصفحة",
    pageOption: (n: number, total: number) => `الصفحة ${n} من ${total}`,
    legend: "الألوان: حسب حالة الوحدة للمؤكَّد، أزرق للمقترح، رمادي لغير المربوط.",
    exportCsv: "تصدير الروابط المؤكدة (CSV)",
    exportJson: "تصدير الروابط المؤكدة (JSON)",
    save: "حفظ التخطيط",
    saved: "تم حفظ التخطيط.",
    savedVersion: (version: number, name: string) => `الرسم المحفوظ: النسخة ${version}، ${name}`,
    saveFailed: "تعذّر حفظ الرسم:",
    saveReason: "السبب من الخادم:",
    villasDenied: "فلل المشروع (PMC) لا تظهر لك: ربطها بالرسم يحتاج صلاحية قراءة PMC للمشروع. اطلبها من مدير الشركة.",
    readFailed: "تعذّرت قراءة الملف",
    unsupported: "نوع الملف غير مدعوم. ارفع ملف DXF أو PNG أو JPG أو PDF.",
    dwg: "ملفات DWG لا تُقرأ في المتصفح. افتح الرسم في برنامج التصميم واحفظه بصيغة DXF أو PDF ثم ارفعه.",
    rasterFailed: "تعذّرت قراءة الصورة. جرّب ملفًا أوضح أو ملف DXF.",
    busy: (done: number, total: number) => (total === 0 ? "جارٍ قراءة الرسم…" : `جارٍ قراءة الوحدات: ${done} من ${total}`),
    vectorNote: (shapes: number, proposed: number, villas: number, outlines: number) => `قُرئ المخطط من رسمه المتجهي: ${shapes} شكلًا${outlines ? ` (وتُرك ${outlines} من الحدود المحيطة)` : ""}، واقتُرح ربط ${proposed} من ${villas} فيلا برقمها. راجع ثم أكّد قبل الحفظ.`,
    confirmAll: (count: number) => `تأكيد كل المقترحات (${count})`,
    confirmAllLeft: (count: number) => `تُرك ${count} مقترح لتقرره أنت: فيلاه مؤكدة على شكل آخر أو مقترحة على شكلين.`,
    textNote: (proposed: number, villas: number) => `اقتُرح ربط ${proposed} شكلًا برقم فيلا من نصوص الرسم (للمشروع ${villas} فيلا). راجع ثم أكّد قبل الحفظ.`,
    needsReview: (count: number) => `تحتاج مراجعتك (${count})`,
    needsReviewNote: "مطابقات ملتبسة لا يؤكدها «تأكيد كل المقترحات»: اعرض كل شكل وقرّر ربطه أو رفضه.",
    needsReviewMore: (count: number) => `و${count} أخرى — تظهر بعد حسم ما فوقها.`,
    showShape: "اعرضه",
    queueReason: { unit_confirmed_elsewhere: "فيلاه مؤكدة على شكل آخر", unit_proposed_twice: "فيلاه مقترحة على شكلين", model_mismatch: "نموذج المرسوم في القطعة يخالف نموذج الفيلا في السجل" } as Record<string, string>,
    rasterPartial: (shapes: number, villas: number) => `وُجد ${shapes} شكلًا فقط وللمشروع ${villas} فيلا: قراءة الصورة جزئية (قد تكون الفلل صغيرة جدًا في هذا الحجم). لنتيجة كاملة ارفع ملف DXF أو PDF متجهيًا من برنامج الكاد، أو اربط الباقي بالنقر.`,
    rasterNone: "لم يُعثر على أشكال فلل في هذه الصورة. لنتيجة أدق ارفع ملف DXF أو PDF متجهيًا مُصدَّرًا من برنامج الكاد، أو اربط الفلل بالنقر على الرسم.",
    rasterNote: (shapes: number, labels: number) => `وُجد ${shapes} شكلًا وقُرئ رمز ${labels} منها. كل ربط مقترح من قراءة الصورة، فأكِّده أو غيّره قبل الحساب.`,
    tooLarge: "الملف أكبر من الحد المسموح به",
    empty: "لم يُرفع رسم بعد.",
    ignored: "كيانات لم تُقرأ",
  },
  en: {
    title: "Interactive master-plan drawing",
    intro: "Upload the drawing: a PNG or JPG image, a PDF, or a DXF. Zoom and move with two fingers or the buttons. Shapes are matched to units automatically, and each link must be confirmed before it counts.",
    upload: "Choose a drawing file",
    noUnits: "This project has no villas yet. Import the \u201cvilla list\u201d from the import page and they appear here to link to the drawing.",
    noPlan: "This project has no master plan yet. Create it under \u201cMaster plan\u201d using its code and title, then return to the drawing picker to read units and save the drawing.",
    summary: (c: { confirmed: number; proposed: number; unlinked: number; unitsRemaining: number; unitsTotal: number }) =>
      `Confirmed: ${c.confirmed} · Proposed: ${c.proposed} · Unlinked: ${c.unlinked} · Units remaining: ${c.unitsRemaining} of ${c.unitsTotal}`,
    shapes: "Shapes",
    shape: (n: number) => `Shape ${n}`,
    state: { proposed: "Proposed", confirmed: "Confirmed", unlinked: "Unlinked" },
    unitStatus: { not_started: "Not started", in_progress: "In progress", completed: "Completed", blocked: "Blocked" },
    reason: {
      no_text: "No text inside the shape",
      several_texts_in_polygon: "More than one text inside the shape",
      duplicate_unit_code: "Code shared by two units",
      several_polygons_for_unit: "Several shapes claim this unit",
      rejected_by_reviewer: "Rejected by reviewer",
      model_mismatch: "Drawn type differs from the register",
      no_register_code: "No number from the units register inside the plot",
    },
    confirm: "Confirm",
    reject: "Reject",
    clear: "Clear link",
    assignLabel: "Choose a unit",
    assign: "Link to unit",
    noChoice: "Choose a unit",
    selected: "Selected",
    none: "No shape selected yet",
    map: "Drawing map",
    exportTitle: "Master plan",
    exportSubtitle: (date: string, mode: string, villas: number) => `${date} · Coloured by: ${mode} · ${formatNumber(villas)} linked villas`,
    exportModeStatus: "Unit status in the plan", exportModeProgress: "The villa's overall progress (weighted)",
    exported: (width: number, height: number, labelled: number, total: number, names: number, blocks: number) => `The whole plan was exported: ${formatNumber(width)}×${formatNumber(height)} px, ${formatNumber(labelled)} of ${formatNumber(total)} villas with their number, ${names} of ${blocks} blocks named.`,
    exportFailed: "The export failed on this device. Try again, or from another device.",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    resetView: "Fit to screen",
    zoomSlider: "Zoom level",
    villaComplete: "Complete",
    page: "Page",
    pageOption: (n: number, total: number) => `Page ${n} of ${total}`,
    legend: "Colours: confirmed shapes use the unit status; blue is proposed; grey is unlinked.",
    exportCsv: "Export confirmed links (CSV)",
    exportJson: "Export confirmed links (JSON)",
    save: "Save layout",
    saved: "Layout saved.",
    savedVersion: (version: number, name: string) => `Saved drawing: version ${version}, ${name}`,
    saveFailed: "The drawing could not be saved:",
    saveReason: "Reason from the server:",
    villasDenied: "The project's villas (PMC) are not shown to you: linking them to the drawing needs the PMC read permission on the project. Ask the company administrator.",
    readFailed: "The file could not be read",
    unsupported: "This file type is not supported. Upload a DXF, PNG, JPG or PDF file.",
    dwg: "DWG files cannot be read in the browser. Open the drawing in your design program, save it as DXF or PDF, then upload it.",
    rasterFailed: "The image could not be read. Try a clearer file or a DXF.",
    busy: (done: number, total: number) => (total === 0 ? "Reading the drawing…" : `Reading units: ${done} of ${total}`),
    vectorNote: (shapes: number, proposed: number, villas: number, outlines: number) => `The plan was read from its vector drawing: ${shapes} shapes${outlines ? ` (${outlines} surrounding outline${outlines > 1 ? "s" : ""} set aside)` : ""}, and ${proposed} of ${villas} villas are proposed by their number. Review, then confirm before saving.`,
    confirmAll: (count: number) => `Confirm all proposals (${count})`,
    confirmAllLeft: (count: number) => `${count} proposal(s) left for you to decide: the villa is confirmed on another shape or proposed on two.`,
    textNote: (proposed: number, villas: number) => `${proposed} shape(s) were proposed for a villa from the drawing's texts (the project has ${villas} villas). Review, then confirm before saving.`,
    needsReview: (count: number) => `Needs your review (${count})`,
    needsReviewNote: "Doubtful matches that «Confirm all» does not confirm: show each shape and link or reject it.",
    needsReviewMore: (count: number) => `and ${count} more — shown once the ones above are decided.`,
    showShape: "Show it",
    queueReason: { unit_confirmed_elsewhere: "Its villa is confirmed on another shape", unit_proposed_twice: "Its villa is proposed on two shapes", model_mismatch: "The type drawn in the plot differs from the villa's type in the register" } as Record<string, string>,
    rasterPartial: (shapes: number, villas: number) => `Only ${shapes} shapes were found and the project has ${villas} villas: the image was read in part (the villas may be too small at this size). For a complete result upload a DXF or a vector PDF from the CAD program, or link the rest by tapping.`,
    rasterNone: "No villa shapes were found in this image. For a more exact result upload a DXF or a vector PDF exported from the CAD program, or link the villas by tapping the drawing.",
    rasterNote: (shapes: number, labels: number) => `Found ${shapes} shapes and read the code in ${labels} of them. Each proposed link comes from reading the image: confirm or change it before it counts.`,
    tooLarge: "The file is larger than the allowed limit",
    empty: "No drawing uploaded yet.",
    ignored: "Entities not read",
  },
  ur: {
    title: "ماسٹر پلان کی انٹرایکٹو ڈرائنگ",
    intro: "DXF ڈرائنگ اپ لوڈ کریں۔ شکلیں خودکار طور پر یونٹوں سے ملائی جاتی ہیں، اور ہر جوڑ کو شمار ہونے سے پہلے تصدیق کرنا ہوگا۔",
    upload: "ڈرائنگ کی فائل منتخب کریں",
    noUnits: "اس منصوبے میں ابھی کوئی ولا نہیں۔ امپورٹ صفحے سے «ولاز کی فہرست» امپورٹ کریں، پھر وہ ڈرائنگ سے جوڑنے کے لیے یہاں نظر آئیں گی۔",
    noPlan: "اس منصوبے کا ابھی کوئی ماسٹر پلان نہیں۔ «ماسٹر پلان» سے بنائیں، پھر ڈرائنگ اس میں محفوظ کریں۔",
    summary: (c: { confirmed: number; proposed: number; unlinked: number; unitsRemaining: number; unitsTotal: number }) =>
      `تصدیق شدہ: ${c.confirmed} · تجویز شدہ: ${c.proposed} · غیر جڑا ہوا: ${c.unlinked} · باقی یونٹ: ${c.unitsRemaining} از ${c.unitsTotal}`,
    shapes: "شکلیں",
    shape: (n: number) => `شکل ${n}`,
    state: { proposed: "تجویز شدہ", confirmed: "تصدیق شدہ", unlinked: "غیر جڑا ہوا" },
    unitStatus: { not_started: "شروع نہیں ہوا", in_progress: "جاری ہے", completed: "مکمل", blocked: "رکا ہوا" },
    reason: {
      no_text: "شکل کے اندر کوئی متن نہیں",
      several_texts_in_polygon: "شکل کے اندر ایک سے زیادہ متن",
      duplicate_unit_code: "ایک کوڈ دو یونٹوں میں مشترک",
      several_polygons_for_unit: "کئی شکلیں اس یونٹ پر دعویٰ کرتی ہیں",
      rejected_by_reviewer: "جائزہ لینے والے نے مسترد کیا",
      model_mismatch: "بنا ماڈل رجسٹر سے مختلف ہے",
      no_register_code: "پلاٹ میں یونٹ رجسٹر کا کوئی نمبر نہیں",
    },
    confirm: "تصدیق کریں",
    reject: "مسترد کریں",
    clear: "جوڑ ختم کریں",
    assignLabel: "ایک یونٹ منتخب کریں",
    assign: "یونٹ سے جوڑیں",
    noChoice: "ایک یونٹ منتخب کریں",
    selected: "منتخب شدہ",
    none: "ابھی کوئی شکل منتخب نہیں",
    map: "ڈرائنگ کا نقشہ",
    exportTitle: "ماسٹر پلان کا نقشہ",
    exportSubtitle: (date: string, mode: string, villas: number) => `${date} · رنگ: ${mode} · ${formatNumber(villas)} منسلک ولاز`,
    exportModeStatus: "منصوبے میں یونٹ کی حالت", exportModeProgress: "ولا کی مجموعی پیش رفت (وزنی)",
    exported: (width: number, height: number, labelled: number, total: number, names: number, blocks: number) => `پورا نقشہ برآمد ہوا: ${formatNumber(width)}×${formatNumber(height)} پکسل، ${formatNumber(total)} میں سے ${formatNumber(labelled)} ولاز نمبر کے ساتھ، ${blocks} میں سے ${names} بلاک نام کے ساتھ۔`,
    exportFailed: "اس آلے پر برآمد ناکام ہوئی۔ دوبارہ کوشش کریں یا کسی اور آلے سے۔",
    zoomIn: "زوم بڑھائیں",
    zoomOut: "زوم کم کریں",
    resetView: "اسکرین کے مطابق",
    zoomSlider: "زوم کی سطح",
    villaComplete: "مکمل",
    page: "صفحہ",
    pageOption: (n: number, total: number) => `صفحہ ${n} از ${total}`,
    legend: "رنگ: تصدیق شدہ شکلیں یونٹ کی حیثیت کا رنگ لیتی ہیں؛ نیلا تجویز شدہ ہے؛ خاکستری غیر جڑا ہوا ہے۔",
    exportCsv: "تصدیق شدہ جوڑ برآمد کریں (CSV)",
    exportJson: "تصدیق شدہ جوڑ برآمد کریں (JSON)",
    save: "خاکہ محفوظ کریں",
    saved: "خاکہ محفوظ ہو گیا۔",
    savedVersion: (version: number, name: string) => `محفوظ شدہ خاکہ: ورژن ${version}، ${name}`,
    saveFailed: "ڈرائنگ محفوظ نہیں ہو سکی:",
    saveReason: "سرور کی وجہ:",
    villasDenied: "منصوبے کے ولاز (PMC) آپ کو نظر نہیں آتے: انہیں ڈرائنگ سے جوڑنے کے لیے منصوبے پر PMC پڑھنے کی اجازت درکار ہے۔ کمپنی کے منتظم سے مانگیں۔",
    readFailed: "فائل پڑھی نہیں جا سکی",
    unsupported: "یہ فائل کی قسم معاون نہیں ہے۔ DXF، PNG، JPG یا PDF فائل اپ لوڈ کریں۔",
    dwg: "DWG فائلیں براؤزر میں نہیں پڑھی جا سکتیں۔ ڈرائنگ کو ڈیزائن پروگرام میں کھول کر DXF یا PDF کے طور پر محفوظ کریں، پھر اپ لوڈ کریں۔",
    rasterFailed: "تصویر پڑھی نہیں جا سکی۔ زیادہ واضح فائل یا DXF آزمائیں۔",
    busy: (done: number, total: number) => (total === 0 ? "ڈرائنگ پڑھی جا رہی ہے…" : `یونٹ پڑھے جا رہے ہیں: ${done} از ${total}`),
    vectorNote: (shapes: number, proposed: number, villas: number, outlines: number) => `منصوبہ اس کی ویکٹر ڈرائنگ سے پڑھا گیا: ${shapes} شکلیں${outlines ? ` (${outlines} بیرونی حدود چھوڑ دی گئیں)` : ""}، اور ${villas} میں سے ${proposed} ولاز ان کے نمبر سے تجویز کیے گئے۔ محفوظ کرنے سے پہلے دیکھ کر تصدیق کریں۔`,
    confirmAll: (count: number) => `تمام تجاویز کی تصدیق کریں (${count})`,
    confirmAllLeft: (count: number) => `${count} تجاویز آپ کے فیصلے کے لیے چھوڑی گئیں: ولا کسی اور شکل پر تصدیق شدہ ہے یا دو شکلوں پر تجویز شدہ۔`,
    textNote: (proposed: number, villas: number) => `ڈرائنگ کے متن سے ${proposed} شکلوں کو ولا نمبر سے جوڑنے کی تجویز ہے (منصوبے میں ${villas} ولاز)۔ محفوظ کرنے سے پہلے دیکھیں اور تصدیق کریں۔`,
    needsReview: (count: number) => `آپ کے جائزے کی ضرورت (${count})`,
    needsReviewNote: "مشکوک ملان جن کی «تمام تجاویز کی تصدیق» تصدیق نہیں کرتی: ہر شکل دیکھیں اور جوڑیں یا رد کریں۔",
    needsReviewMore: (count: number) => `اور ${count} مزید — اوپر والوں کے فیصلے کے بعد دکھائی دیں گی۔`,
    showShape: "دکھائیں",
    queueReason: { unit_confirmed_elsewhere: "اس کا ولا کسی اور شکل پر تصدیق شدہ ہے", unit_proposed_twice: "اس کا ولا دو شکلوں پر تجویز ہے", model_mismatch: "پلاٹ میں بنا ماڈل رجسٹر میں ولا کے ماڈل سے مختلف ہے" } as Record<string, string>,
    rasterPartial: (shapes: number, villas: number) => `صرف ${shapes} شکلیں ملیں اور منصوبے میں ${villas} ولاز ہیں: تصویر جزوی طور پر پڑھی گئی (ولاز اس سائز میں بہت چھوٹے ہو سکتے ہیں)۔ مکمل نتیجے کے لیے CAD سے DXF یا ویکٹر PDF اپ لوڈ کریں، یا باقی کو ٹیپ کر کے جوڑیں۔`,
    rasterNone: "اس تصویر میں ولا کی کوئی شکل نہیں ملی۔ زیادہ درست نتیجے کے لیے CAD پروگرام سے برآمد شدہ DXF یا ویکٹر PDF اپ لوڈ کریں، یا ڈرائنگ پر ٹیپ کر کے ولاز جوڑیں۔",
    rasterNote: (shapes: number, labels: number) => `${shapes} شکلیں ملیں اور ان میں سے ${labels} کا کوڈ پڑھا گیا۔ ہر تجویز شدہ جوڑ تصویر پڑھ کر بنایا گیا ہے: شمار ہونے سے پہلے اس کی تصدیق کریں یا اسے بدلیں۔`,
    tooLarge: "فائل اجازت شدہ حد سے بڑی ہے",
    empty: "ابھی تک کوئی ڈرائنگ اپ لوڈ نہیں ہوئی۔",
    ignored: "اکائیاں نہیں پڑھی گئیں",
  },
};

// Map box: DXF y grows upward, SVG y grows downward, so each y is flipped inside the box.
function mapGeometry(drawing: DxfDrawing) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const polygon of drawing.polygons) {
    for (const point of polygon.points) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
  }
  if (!Number.isFinite(minX)) return null;
  const pad = Math.max(maxX - minX, maxY - minY) * 0.02 || 1;
  return { x: minX - pad, y: minY - pad, width: maxX - minX + 2 * pad, height: maxY - minY + 2 * pad, flipY: (y: number) => minY + maxY - y };
}

/** Q-62: «could not save» says why — the server's own sentence for a known refusal, else the code — never the bare sentence alone. */
export function saveFailure(code: string): { ar: string; en: string; ur: string } {
  const known = code.startsWith("PROJECT_OS_") ? getProjectError(code) : null;
  const reason = known && known.code !== "PROJECT_OS_REQUEST_FAILED" ? known.messages : null;
  const why = (language: "ar" | "en" | "ur") => (reason ? (reason as Record<string, string>)[language] ?? reason.en : `${text[language].saveReason} ${code}`);
  return { ar: `${text.ar.saveFailed} ${why("ar")}`, en: `${text.en.saveFailed} ${why("en")}`, ur: `${text.ur.saveFailed} ${why("ur")}` };
}

export function MasterPlanDrawing({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language, isArabic } = useLanguage();
  const t = text[language];
  const plansQuery = trpc.masterPlans.list.useQuery({ tenantId, projectId });
  // Q-62: the units a drawing is matched against come from the server — the newest version's own units, or, when it has none, the project's PMC villas
  // (the «villa list» import), so the villas are never entered twice
  const versionId = latestVersionId(plansQuery.data);
  const unitsQuery = trpc.masterPlans.drawingUnits.useQuery({ tenantId, projectId, masterPlanVersionId: versionId ?? "00000000-0000-4000-8000-000000000000" }, { enabled: versionId !== null });
  const units: PlanUnit[] = useMemo(() => (unitsQuery.data?.units ?? []).map(unit => ({ id: unit.id, code: unit.code, modelCode: unit.modelCode ?? null, name: unit.name, status: unit.status, progressPercent: unit.progressPercent })), [unitsQuery.data]);
  const unitSource = unitsQuery.data?.source ?? "plan";
  // The saved layout of the newest version's drawing (G-189): it fills the screen when a drawing is not open yet, and saves what the person confirms.
  const saved = useMasterPlanDrawingLayout({ tenantId, projectId, masterPlanVersionId: versionId, units, unitSource });
  const [file, setFile] = useState<File | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const [drawing, setDrawing] = useState<DxfDrawing | null>(null);
  const [items, setItems] = useState<ReviewItem[]>([]);
  // Q-83 (1): outlines moved by hand, kept apart from the drawing as read (so the view and the block reading stay), with their undo history
  const [edits, setEdits] = useState(emptyHistory);
  const [shapeTool, setShapeTool] = useState<ShapeTool>(null);
  const [topologyNotice, setTopologyNotice] = useState<TopologyNotice | null>(null);
  // Q-83 (4): the 1,230 shapes mount as interruptible work after the urgent render, so the progress map above paints first instead of both in one long task
  // (the drawing changes only when a layout loads; hand edits stay urgent through `edits`)
  const drawnDrawing = useDeferredValue(drawing);
  const shown = useMemo(() => (drawnDrawing ? applyEdits(drawnDrawing, edits.edits) : null), [drawnDrawing, edits.edits]);
  const [reviewPage, setReviewPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [pdfSource, setPdfSource] = useState<{ file: File; pageCount: number; page: number } | null>(null);
  const [error, setError] = useState<ViewError | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [rasterStats, setRasterStats] = useState<{ shapes: number; labels: number } | null>(null);
  const [confirmAllNote, setConfirmAllNote] = useState(0);
  const [vectorStats, setVectorStats] = useState<{ shapes: number; proposed: number; villas: number; outlines: number } | null>(null);
  // Q-7: the picture under the shapes of a raster drawing (an image or a PDF page), at the size the shapes were read at; null for a DXF.
  const [background, setBackground] = useState<{ href: string; width: number; height: number; page: number } | null>(null);
  const [tool, setTool] = useState<MeasureTool>("none");
  // Q-8: linking by hand — the unit being placed, a tap or a polygon, the polygon's corners so far
  const manualText = useManualText();
  const [linkTool, setLinkTool] = useState<LinkTool | null>(null);
  const [linkUnitId, setLinkUnitId] = useState("");
  const [linkPicks, setLinkPicks] = useState<PlanPoint[]>([]);
  const [linkNotice, setLinkNotice] = useState<{ kind: "linked" | "already" | "few"; code?: string } | null>(null);
  const [picks, setPicks] = useState<PlanPoint[]>([]);
  const [localCalibration, setLocalCalibration] = useState<DrawingCalibration | null>(null);

  useEffect(() => {
    if (!drawing && saved.savedReview) {
      setDrawing(saved.savedReview.drawing);
      setItems(saved.savedReview.items);
    }
  }, [drawing, saved.savedReview]);

  // After a reload the saved raster drawing gets its picture back: an image directly by its short-lived link, a PDF page rendered again in the browser.
  const savedBackground = saved.layout?.background ?? null;
  const savedBackgroundUrl = saved.layout?.backgroundUrl ?? null;
  const savedMime = saved.layout?.latestVersion?.mimeType ?? "";
  useEffect(() => {
    if (background || file || !savedBackground || !savedBackgroundUrl) return;
    let cancelled = false;
    const { width, height, page } = savedBackground;
    if (savedMime.startsWith("image/")) {
      setBackground({ href: savedBackgroundUrl, width, height, page });
    } else if (savedMime === "application/pdf") {
      fetch(savedBackgroundUrl)
        .then(response => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
        .then(bytes => readPdfPage(new Uint8Array(bytes), page))
        .then(pdf => { if (!cancelled && pdf.preview) setBackground({ href: pdf.preview, width, height, page }); })
        .catch(() => undefined); // the shapes still show; only the picture under them is missing
    }
    return () => { cancelled = true; };
  }, [background, file, savedBackground, savedBackgroundUrl, savedMime]);

  const calibration = localCalibration ?? saved.layout?.calibration ?? null;
  const hasVersion = versionId !== null;

  const unitById = useMemo(() => new Map(units.map(unit => [unit.id, unit])), [units]);
  // Q-8 (b): colour by a PMC activity's site status (Q-4 writes it), with block and model filters; the plan's unit status stays the default
  const colourText = useColourText();
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  // owner's order 13-12 14:31: every filter stands on its own — choosing an item no longer clears the block, type or phase, and the choices survive a visit to a
  // villa's page (kept for this tab, per project). Colouring by an item needs exactly one item; with none or several the drawing shows the villa's overall progress.
  const [filters, setFiltersState] = useState<SiteFilters>(() => loadFilters(tenantId, projectId) ?? EMPTY_FILTERS);
  const setFilters = (patch: Partial<SiteFilters>) => setFiltersState(current => ({ ...current, ...patch }));
  useEffect(() => { saveFilters(tenantId, projectId, filters); }, [tenantId, projectId, filters]);
  const activityCode = filters.items.length === 1 ? filters.items[0]! : "";
  const blockFilter = filters.block; const modelFilter = filters.model; const phaseFilter = filters.phase;
  const [colourSource, setColourSource] = useState<"site" | "qc">("site");
  const siteMap = trpc.pmc.siteMap.useQuery({ tenantId, projectId, activityCode: activityCode || undefined }, { enabled: Boolean(drawing) });
  // Q-5's QC receipt for the same activity, coloured apart from the site's status
  const qcMap = trpc.pmc.qcMap.useQuery({ tenantId, projectId, activityCode }, { enabled: Boolean(drawing) && Boolean(activityCode) && colourSource === "qc" });
  const villas = (colourSource === "qc" ? qcMap.data ?? [] : siteMap.data?.units ?? []) as SiteUnit[];
  const colourData = colourSource === "qc" ? qcMap.data : siteMap.data;
  const confirmedCodes = items.filter(item => item.state === "confirmed" && item.unitCode).map(item => item.unitCode!);
  const colouring = activityCode && colourData ? colourUnits(confirmedCodes, villas) : null;
  const summary = summarizeReview(items, units);
  const remaining = units.filter(unit => !items.some(entry => entry.state === "confirmed" && entry.unitId === unit.id));
  const selected = items.find(item => item.polygonId === selectedId) ?? null;
  // A raster drawing is framed by its picture, so the picture and the shapes line up; a DXF by its shapes.
  const geometry = useMemo(() => drawing ? (background ? { x: 0, y: 0, width: background.width, height: background.height, flipY: (y: number) => background.height - y } : mapGeometry(drawing)) : null, [drawing, background]);
  const ignoredCount = drawing ? Object.values(drawing.ignoredEntities).reduce((sum, value) => sum + value, 0) : 0;
  // Q-20: the last zoom and position, kept on this device for this person and this project.
  const { user } = useAuth();
  const pan = usePanZoom(geometry, { storageKey: user ? `dashio-plan-view:${user.id}:${projectId}` : undefined });
  // Q-20: inside each villa, at 150% and more, its number, current activity and weighted progress (from the site map); below that, the number only.
  const detailOf = new Map((siteMap.data?.units ?? []).map(unit => [unit.unitNumber, unit as SiteUnit & { overallPercent?: number | null; currentActivity?: { code: string; name: string } | null }]));
  // the villa a plan code names, from the site map itself (with or without an activity chosen for colouring)
  const villaByCode = (code: string) => { const number = unitNumberOf(code); return number === null ? undefined : detailOf.get(number); };
  // the confirmed villas that pass every filter, and how many sit in each status class (the status bar's numbers are over the other filters, not the status one)
  const matchingVillas = confirmedCodes.filter(code => villaMatches(villaByCode(code) ?? null, filters, siteMap.data?.modelItems)).length;
  const statusCounts = (() => {
    const counts: Partial<Record<ProgressClass, number>> = { notStarted: 0, inProgress: 0, complete: 0, noData: 0 };
    for (const code of confirmedCodes) {
      const villa = villaByCode(code);
      if (!villa || !villaMatches(villa, { ...filters, villaStatus: "" }, siteMap.data?.modelItems)) continue;
      const klass = ({ no_data: "noData", not_started: "notStarted", in_progress: "inProgress", complete: "complete" } as Record<string, ProgressClass>)[(villa as { progressState?: string }).progressState ?? ""] ?? progressClass(villa.overallPercent ?? null);
      counts[klass] = (counts[klass] ?? 0) + 1;
    }
    return counts;
  })();
  // Q-83 (2): a PMC villa has no «status in the plan» (the server sends ""), so with no activity chosen the drawing is coloured by each villa's own weighted
  // progress, on the site map's scale; until the site map has answered nothing is coloured as if it were known
  const progressMode = unitSource === "pmc" && !activityCode && Boolean(siteMap.data);
  const progressOfCode = (code: string) => villaByCode(code);
  const progressKey = progressMode ? progressCounts(confirmedCodes, progressOfCode) : null;
  // Q-40: villa types are told apart by a hatch drawn over the shape, so the fill keeps showing progress; the choice of villas is shared by the
  // drawing and the side list (one tap chooses one villa; with «several» on, or Ctrl/Shift held, taps add and remove).
  const [showTypes, setShowTypes] = useState(false);
  const modelCodes = Array.from(new Set((siteMap.data?.units ?? []).map(unit => unit.modelCode))).filter(Boolean).sort();
  const hatchOf = useMemo(() => hatchIndexOf(modelCodes), [modelCodes.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps -- keyed by the list's content
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [several, setSeveral] = useState(false);
  const [revealId, setRevealId] = useState<string | null>(null);
  // one pass over the shapes for 500 villas: lookups by id, never a search per shape
  const itemByPolygon = useMemo(() => new Map(items.map((item, index) => [item.polygonId, { item, index }])), [items]);
  const reviewPageSize = 40;
  const reviewPageCount = Math.max(1, Math.ceil(items.length / reviewPageSize));
  const visibleReviewPage = Math.min(reviewPage, reviewPageCount - 1);
  const reviewStart = visibleReviewPage * reviewPageSize;
  useEffect(() => {
    const selected = selectedId && itemByPolygon.get(selectedId);
    if (selected) setReviewPage(Math.floor(selected.index / reviewPageSize));
  }, [selectedId, itemByPolygon]);
  const polygonById = useMemo(() => new Map((shown?.polygons ?? []).map(polygon => [polygon.id, polygon])), [shown]);
  const mappedVillas = items.filter(item => item.state === "confirmed" && item.unitCode);
  const listedVillas: ListedVilla[] = mappedVillas.map(item => ({ polygonId: item.polygonId, unitCode: item.unitCode!, modelCode: villaByCode(item.unitCode!)?.modelCode ?? null }));
  function focusShapes(ids: Iterable<string>) {
    if (!geometry) return;
    const box = boundsOf(Array.from(ids).flatMap(id => (polygonById.get(id)?.points ?? []).map(point => ({ x: point.x, y: geometry.flipY(point.y) }))));
    if (box) pan.focus(box);
  }
  function choose(polygonId: string, many: boolean, from: "plan" | "list") {
    setPicked(current => pickVilla(current, polygonId, many));
    setSelectedId(polygonId);
    if (from === "plan") setRevealId(polygonId); else if (!many) focusShapes([polygonId]);
  }
  // Q-74: the plan's width on screen, so a villa's number is drawn only where it can be read; the hint line has its own state (the drawing is not redrawn by it)
  const [svgPx, setSvgPx] = useState(0);
  // Q-78 (2): the map's box on screen (width and height): the plan is fitted inside it, so a drawing unit's size on screen is set by whichever side is tighter
  const [svgHeightPx, setSvgHeightPx] = useState(0);
  const hint = React.useRef<HintHandle>(null);
  useEffect(() => {
    const node = svgRef.current;
    if (!node || !geometry) return;
    const measure = () => { const rect = node.getBoundingClientRect(); setSvgPx(rect.width); setSvgHeightPx(rect.height); };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [Boolean(geometry)]); // eslint-disable-line react-hooks/exhaustive-deps -- the node changes only when a drawing opens
  // Q-78 (2): each villa's box (width and height in drawing units), for the text its size on screen can hold
  // Q-83 (3): each villa's oriented box on the picture (y flipped): its text is written along the villa and sized to the villa itself — the square around a
  // turned villa (what was measured before) let a number run over its neighbours on an oblique plan
  const boxOf = useMemo(() => new Map<string, OrientedBox>(geometry ? (shown?.polygons ?? []).map(polygon => [polygon.id, orientedBox(polygon.points.map(p => ({ x: p.x, y: geometry.flipY(p.y) })))] as const) : []), [shown, geometry]);
  const link = linkStatus(items, units);
  const nothingStarted = !activityCode && (unitSource === "pmc" ? progressMode && allNotStarted(confirmedCodes, progressOfCode) : nothingStartedYet(items, unitId => unitById.get(unitId)?.status ?? null));
  const gotoOptions = mappedVillas.map(item => { const number = unitNumberOf(item.unitCode!); const villa = villaByCode(item.unitCode!); return { value: item.polygonId, label: number !== null ? String(number) : item.unitCode!, code: item.unitCode!, description: [villa?.blockCode, villa?.modelCode].filter(Boolean).join(" · ") || undefined, keywords: item.unitCode! }; });
  // Q-74 part 1: a drawing with no numbers in it (the text matcher linked next to nothing) is linked by its structure, as proposals the person confirms
  const structUnits: StructUnit[] = useMemo(() => (unitsQuery.data?.units ?? []).map(unit => ({ id: unit.id, code: unit.code, blockCode: (unit as { blockCode?: string | null }).blockCode ?? null })), [unitsQuery.data]);
  const structureDecision = React.useRef<{ drawing: unknown; active: boolean } | null>(null);
  if (drawing && structureDecision.current?.drawing !== drawing) structureDecision.current = { drawing, active: units.length > 0 && structUnits.some(unit => unit.blockCode) && items.filter(item => item.state !== "unlinked").length < units.length * 0.05 }; // decided once when a drawing opens, not after the links made from it
  const structureActive = Boolean(drawing && structureDecision.current?.active);
  const structure = useMemo(() => (drawing && structureActive ? groupShapes(drawing) : null), [drawing, structureActive]);
  const [chosenBlocks, setChosenBlocks] = useState<Record<string, string>>({});
  const [flips, setFlips] = useState<Record<string, Flips>>({});
  const [proposedGroups, setProposedGroups] = useState<Set<string>>(() => new Set());
  // Reset the previous drawing's review state before the new drawing accepts input.
  useLayoutEffect(() => {
    setChosenBlocks({});
    setFlips({});
    setProposedGroups(new Set());
    setEdits(emptyHistory());
    setShapeTool(null);
    setTopologyNotice(null);
  }, [drawing]);
  const verdicts = useMemo(() => (structure ? matchGroups(structure.groups, structUnits, chosenBlocks) : {}), [structure, structUnits, chosenBlocks]);
  function proposeGroups(ids: string[], withFlips: Record<string, Flips> = flips) {
    if (!structure) return;
    const proposals = proposalsOf(structure.groups, structUnits, verdicts, withFlips);
    const unitCode = new Map(units.map(unit => [unit.id, unit.code]));
    const wanted = new Map(ids.flatMap(id => (proposals[id] ?? []).map(link => [link.polygonId, link.unitId] as const)));
    const groupOf = new Set(ids.flatMap(id => structure.groups.find(group => group.id === id)?.polygonIds ?? []));
    setItems(current => current.map(item => {
      if (!groupOf.has(item.polygonId) || item.state === "confirmed") return item;
      const unitId = wanted.get(item.polygonId);
      if (!unitId) return item.state === "proposed" && !item.reason ? { ...item, state: "unlinked", unitId: null, unitCode: null } : item;
      return { ...item, state: "proposed", unitId, unitCode: unitCode.get(unitId) ?? null, reason: null, candidateUnitIds: [] };
    }));
    setProposedGroups(current => new Set([...Array.from(current), ...ids.filter(id => proposals[id]?.length)]));
  }
  function confirmGroups(ids: string[]) {
    if (!structure) return;
    const polygons = new Set(ids.flatMap(id => structure.groups.find(group => group.id === id)?.polygonIds ?? []));
    setItems(current => {
      const taken = new Set(current.filter(item => item.state === "confirmed").map(item => item.unitId));
      return current.map(item => {
        if (!polygons.has(item.polygonId) || item.state !== "proposed" || !item.unitId || taken.has(item.unitId)) return item;
        taken.add(item.unitId);
        return { ...item, state: "confirmed" as const, reason: null, candidateUnitIds: [] };
      });
    });
    setProposedGroups(current => { const next = new Set(current); ids.forEach(id => next.delete(id)); return next; });
  }
  function showHint(item: (typeof items)[number], index: number) {
    const villa = item.unitCode ? villaByCode(item.unitCode) : undefined;
    const status = item.state !== "confirmed" ? t.state[item.state] : colouring && item.unitCode ? colourText.keys[colouring.keyOf(item.unitCode)] : item.unitId && unitById.get(item.unitId)?.status ? unitStatusText(unitById.get(item.unitId)!.status) : t.state.confirmed;
    hint.current?.show({ code: item.unitCode ?? t.shape(index + 1), number: item.unitCode ? unitNumberOf(item.unitCode) : null, modelCode: villa?.modelCode, blockCode: villa?.blockCode, statusText: status });
  }
  function goToVilla(polygonId: string) {
    choose(polygonId, false, "list");
    const entry = itemByPolygon.get(polygonId);
    if (entry) showHint(entry.item, entry.index);
  }
  function showRemaining() {
    const first = items.find(item => item.state === "proposed") ?? items.find(item => item.state === "unlinked");
    if (first) { setSelectedId(first.polygonId); focusShapes([first.polygonId]); }
  }
  // Q-78 (2): the screen size of a villa, and whether any villa shows its number at a readable size; «zoom to where numbers show» lands on the lowest zoom
  // at which a typical villa holds its number at 9 px or more without overlap
  // screen pixels a drawing unit takes now: the viewBox shown, fitted into the map's box («meet»: the tighter side decides); 1,000 px wide before it is measured
  const [, , viewWidth, viewHeight] = pan.svgProps.viewBox.split(" ").map(Number);
  const pxPerUnit = svgPx > 0 && viewWidth! > 0 ? Math.min(svgPx / viewWidth!, svgHeightPx > 0 && viewHeight! > 0 ? svgHeightPx / viewHeight! : Infinity) : geometry ? (1000 / geometry.width) * (pan.percent / 100) : 0;
  // the same scale at the fitted size, as the width the whole plan would take: what «zoom to where numbers show» measures from
  const fitPlanPx = geometry ? pxPerUnit * geometry.width / Math.max(pan.percent / 100, 1e-9) : 0;
  // whether a villa shows its number at this zoom, along it or along its length (labelRun, as the drawing writes it)
  const showsNumber = (polygonId: string, code: string) => { const box = boxOf.get(polygonId); return Boolean(box && labelRun(box, (width, height) => villaDetail({ widthPx: width * pxPerUnit, heightPx: height * pxPerUnit, code, number: unitNumberOf(code) }), level => DETAIL_RANK[level] ?? 0).detail.level !== "colour"); };
  const numbersShown = geometry ? mappedVillas.some(item => showsNumber(item.polygonId, item.unitCode!)) : true;
  // Q-83 (3): measured with the longest villa number (the first villa's «1» landed at a zoom where a 4-digit number did not fit: 5 numbers shown of 1,230),
  // and with each villa's box laid the way its text can run (along its length when it is narrow, as labelRun writes it)
  const zoomToNumbers = () => {
    if (!geometry) return;
    const longest = mappedVillas.reduce((best, item) => { const text = String(unitNumberOf(item.unitCode!) ?? item.unitCode!); return text.length > best.length ? text : best; }, "0");
    pan.setPercent(zoomForReadableNumbers(mappedVillas.map(item => { const box = boxOf.get(item.polygonId); return box ? { width: Math.max(box.width, box.height), height: Math.min(box.width, box.height) } : { width: 0, height: 0 }; }), geometry.width, fitPlanPx, longest));
  };
  // Q-83 (3): the whole plan as a page for print — every villa as the map paints it, its number along it, the block frames and names, a header and the key
  const linkText = useLinkBarText();
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);
  function exportSpec(): ExportSpec | null {
    if (!geometry || !shown) return null;
    const villasOut: ExportSpec["villas"] = [];
    for (const polygon of shown.polygons) {
      const entry = itemByPolygon.get(polygon.id);
      if (!entry) continue;
      const { item } = entry;
      const { villa, progressLook_, look } = lookOf(item);
      const confirmed = item.state === "confirmed" && Boolean(item.unitCode);
      villasOut.push({ points: polygon.points.map(p => ({ x: p.x, y: geometry.flipY(p.y) })), fill: look.fill, fillOpacity: look.fillOpacity, stroke: look.stroke, dashed: Boolean(look.dash),
        code: confirmed ? item.unitCode! : null, number: confirmed ? unitNumberOf(item.unitCode!) : null, percent: confirmed && villa ? villa.overallPercent ?? null : null,
        ink: progressLook_ ? progressLook_.ink : PAPER.ink, block: confirmed ? villa?.blockCode ?? null : null });
    }
    const classFill: Record<ProgressClass, string> = { notStarted: PROGRESS_FILL[0]!, inProgress: PROGRESS_FILL[4]!, complete: PROGRESS_FILL[8]!, noData: NO_DATA_FILL };
    const classLabel: Record<ProgressClass, string> = { notStarted: linkText.todo, inProgress: linkText.progress, complete: linkText.done, noData: linkText.noData };
    const key: ExportKeyEntry[] = colouring
      ? (Object.entries(colouring.counts) as Array<[keyof typeof SITE_COLOUR, number]>).filter(([, count]) => count > 0).map(([name, count]) => ({ colour: SITE_COLOUR[name], label: colourText.keys[name], count }))
      : progressKey
        ? PROGRESS_CLASSES.map(name => ({ colour: classFill[name], label: classLabel[name], count: progressKey[name] }))
        : (["not_started", "in_progress", "completed", "blocked"] as const).map(status => ({ colour: UNIT_STATUS_COLOUR[status]!, label: { not_started: linkText.todo, in_progress: linkText.progress, completed: linkText.done, blocked: linkText.blocked }[status], count: mappedVillas.filter(item => (item.unitId ? unitById.get(item.unitId)?.status : null) === status).length }));
    const proposedCount = items.filter(item => item.state === "proposed").length; const unlinkedCount = items.filter(item => item.state === "unlinked").length;
    if (proposedCount) key.push({ colour: PROPOSED_COLOUR, label: linkText.proposed, count: proposedCount });
    if (unlinkedCount) key.push({ colour: "none", label: linkText.unlinked, count: unlinkedCount, dashed: true });
    const mode = activityCode ? `${activityItemLabel(activityCode, (siteMap.data?.activities ?? []).find(item => item.code === activityCode)?.name, " · ")} · ${colourSource === "qc" ? colourText.qc : colourText.site}` : progressMode ? t.exportModeProgress : t.exportModeStatus;
    return { villas: villasOut, title: t.exportTitle, subtitle: t.exportSubtitle(new Date().toISOString().slice(0, 10), mode, mappedVillas.length), key, dir: language === "en" ? "ltr" : "rtl", background: background ? { href: background.href, width: background.width, height: background.height } : null };
  }
  async function runExport(format: "png" | "pdf") {
    const spec = exportSpec();
    if (!spec) return;
    setExporting(true); setExportNote(null);
    try {
      const facts = await exportDrawingFile(format, spec, `master-plan-${activityCode ? `${visibleActivityCode(activityCode) ?? "item"}-${colourSource}` : progressMode ? "progress" : "status"}-${new Date().toISOString().slice(0, 10)}.${format}`);
      setExportNote(t.exported(facts.width, facts.height, facts.labelled, spec.villas.filter(villa => villa.code).length, facts.names, blockFrameData?.frames.length ?? 0));
    } catch {
      setExportNote(t.exportFailed);
    } finally {
      setExporting(false);
    }
  }
  // one villa's look on the drawing, shared by the map and the export
  function lookOf(item: (typeof items)[number], isPicked = false, isSelected = false) {
    const unit = item.unitId ? unitById.get(item.unitId) : undefined;
    const villa = item.state === "confirmed" && item.unitCode ? villaByCode(item.unitCode) : undefined;
    const progressLook_ = progressMode && item.state === "confirmed" && item.unitCode ? progressLook(villa) : null;
    const look = shapeLook(item, unit?.status ?? null, { colourFill: colouring && item.state === "confirmed" && item.unitCode ? SITE_COLOUR[colouring.keyOf(item.unitCode)] : progressLook_ ? progressLook_.fill : undefined, dimmed: Boolean(item.unitCode) && !villaMatches(villa ?? null, filters, siteMap.data?.modelItems), background: Boolean(background), picked: isPicked, selected: isSelected });
    return { unit, villa, progressLook_, look };
  }
  // Q-83 (3): each block framed (the hull of its villas, a margin out) and named — inside the block while its villas show no numbers, else above or below it;
  // a name that would cover another name or another block waits for a closer zoom
  const blockFrameData = useMemo(() => {
    if (!geometry) return null;
    const members: Array<{ block: string | null; points: Array<{ x: number; y: number }>; polygonId: string }> = [];
    for (const item of items) {
      if (item.state !== "confirmed" || !item.unitCode) continue;
      const polygon = polygonById.get(item.polygonId); const block = villaByCode(item.unitCode)?.blockCode ?? null;
      if (polygon && block) members.push({ block, points: polygon.points.map(p => ({ x: p.x, y: geometry.flipY(p.y) })), polygonId: item.polygonId });
    }
    if (!members.length) return null;
    const sides = members.map(member => { const box = boxOf.get(member.polygonId); return box ? Math.min(box.width, box.height) : 0; }).filter(side => side > 0).sort((a, b) => a - b);
    const typical = sides[Math.floor(sides.length / 2)] ?? 1;
    const sample = new Map<string, string>(); for (const member of members) if (!sample.has(member.block!)) sample.set(member.block!, member.polygonId);
    return { frames: blockFrames(members, typical * 0.22), sample };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- villaByCode reads siteMap.data, which is in the list
  }, [geometry, items, polygonById, boxOf, siteMap.data]);
  const blockNames = useMemo(() => {
    if (!blockFrameData || !(pxPerUnit > 0)) return [];
    const shows = (block: string) => { const id = blockFrameData.sample.get(block); const code = id ? itemByPolygon.get(id)?.item.unitCode : null; return Boolean(id && code && showsNumber(id, code)); };
    return placeBlockNames(blockFrameData.frames, { fontSize: 12 / pxPerUnit, insideFontSize: 18 / pxPerUnit, numbersShown: shows });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- showsNumber follows pxPerUnit and boxOf
  }, [blockFrameData, pxPerUnit, itemByPolygon]);
  // Q-74 (5): a plan whose frame is mostly empty page is opened on its villas, once per drawing
  const fitted = React.useRef<unknown>(null);
  useEffect(() => {
    if (!drawing || !geometry || fitted.current === drawing) return;
    const shapes = items.filter(item => item.state !== "unlinked").map(item => polygonById.get(item.polygonId)).filter((polygon): polygon is NonNullable<typeof polygon> => Boolean(polygon));
    if (!shapes.length) return;
    fitted.current = drawing;
    const box = boundsOf(shapes.flatMap(polygon => polygon.points.map(point => ({ x: point.x, y: geometry.flipY(point.y) }))));
    if (box && (box.width * box.height) / (geometry.width * geometry.height) < 0.7) pan.focus(box);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per drawing: a later edit of the links does not move the view
  }, [drawing, items.length > 0]);
  // owner's order 13-12 14:31: changing a filter keeps the map where it is (position and zoom) — a block choice no longer moves the view

  const applyResult = (result: ReviewResult) => {
    if (result.ok) {
      setItems(result.items);
      setError(null);
    } else {
      setError({ kind: "action", code: result.error.code, message: result.error.message });
    }
  };

  async function onFileChosen(file: File | null) {
    if (!file) return;
    if (file.size > MAX_DXF_BYTES) {
      setError({ kind: "file", code: "FILE_TOO_LARGE", message: { ar: text.ar.tooLarge, en: text.en.tooLarge, ur: text.ur.tooLarge } });
      return;
    }
    if (/\.dwg$/i.test(file.name)) {
      setError({ kind: "file", code: "DWG_NOT_SUPPORTED", message: { ar: text.ar.dwg, en: text.en.dwg, ur: text.ur.dwg } });
      return;
    }
    setFile(file);
    setSavedNotice(false);
    setPdfSource(null);
    setTool("none");
    setPicks([]);
    if (/\.dxf$/i.test(file.name)) {
      await readDxfFile(file);
      return;
    }
    const kind = rasterKind(file.name);
    if (!kind) {
      setError({ kind: "file", code: "UNSUPPORTED_FILE", message: { ar: text.ar.unsupported, en: text.en.unsupported, ur: text.ur.unsupported } });
      return;
    }
    await readRasterDrawing(file, kind, 1);
  }

  async function readDxfFile(file: File) {
    const parsed = readDxf(new Uint8Array(await file.arrayBuffer()));
    if (!parsed.ok) {
      setDrawing(null);
      setItems([]);
      setRasterStats(null);
      setError({ kind: "read", code: parsed.error.code, message: parsed.error.message });
      return;
    }
    setDrawing(parsed.drawing);
    setRasterStats(null);
    setVectorStats(null);
    setBackground(null);
    setItems(buildReview(parsed.drawing, matchDrawingToUnits(parsed.drawing, units)));
    setSelectedId(null);
    setError(null);
  }

  // Tesseract and pdf.js load only here, so a plan page that never opens a raster drawing does not download them.
  async function readRasterDrawing(file: File, kind: "image" | "pdf", page: number) {
    setError(null);
    setProgress({ done: 0, total: 0 });
    let ocr: OcrWorker | null = null;
    try {
      // Q-62 batch 3: a PDF is read from its own drawing first (CAD exports villas as closed paths and numbers as text); the image reading is the fallback
      if (kind === "pdf") {
        const vector = await readPdfVector(new Uint8Array(await file.arrayBuffer()), page).catch(() => null);
        if (vector && vector.polygonCount > 0) {
          setPdfSource({ file, pageCount: vector.pageCount, page });
          setBackground(null);
          setDrawing(vector.drawing);
          const review = buildReview(vector.drawing, matchDrawingToUnits(vector.drawing, units));
          setItems(review);
          setRasterStats(null);
          setVectorStats({ shapes: vector.polygonCount, proposed: review.filter(item => item.state === "proposed").length, villas: units.length, outlines: vector.outlinesSetAside });
          setSelectedId(null);
          return;
        }
      }
      setVectorStats(null);
      // owner's order 06-12 13:23: the page is painted once at a detail size; the shapes are found on its reduced copy and the labels read from the detail
      const pdf = kind === "pdf" ? await readPdfPage(new Uint8Array(await file.arrayBuffer()), page, undefined, true) : null;
      const picture = pdf ? null : await readRasterImage(file);
      const image = pdf ? pdf.image : picture!;
      const detail = pdf ? pdf.detail : picture!.detail;
      if (pdf) setPdfSource({ file, pageCount: pdf.pageCount, page });
      const href = pdf ? pdf.preview : URL.createObjectURL(file);
      setBackground(href ? { href, width: image.width, height: image.height, page } : null);
      const [{ createOcrWorker }, { analyseRaster }] = await Promise.all([import("@/lib/raster/ocrWorker"), import("@/lib/raster/rasterAnalysis")]);
      // the project's own codes guide the reading: when every code is a number only digits may be read, and a read that IS a code of the project is trusted
      const codes = units.map(unit => unit.code);
      const digitsOnly = codes.length > 0 && codes.every(code => /^[0-9]+$/.test(code));
      ocr = await createOcrWorker(OCR_ASSETS, undefined, digitsOnly ? "0123456789" : undefined);
      const analysis = await analyseRaster(image, ocr.recognize, (done, total) => setProgress({ done, total }), { detail, knownCodes: codes });
      setDrawing(analysis.drawing);
      setItems(buildReview(analysis.drawing, matchDrawingToUnits(analysis.drawing, units)));
      setRasterStats({ shapes: analysis.shapeCount, labels: analysis.labelCount });
      setSelectedId(null);
    } catch {
      setDrawing(null);
      setItems([]);
      setRasterStats(null);
      setError({ kind: "read", code: "RASTER_FAILED", message: { ar: text.ar.rasterFailed, en: text.en.rasterFailed, ur: text.ur.rasterFailed } });
    } finally {
      if (ocr) await ocr.terminate();
      setProgress(null);
    }
  }

  function download(name: string, content: string, type: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function onSave() {
    if (!drawing) return;
    setError(null);
    setSavedNotice(false);
    // A new raster file stores the size it was read at; a new DXF clears it; saving links only keeps what is stored.
    const outcome = await saved.save({ file, drawing: shown ?? drawing, items, background: file ? (background ? { width: background.width, height: background.height, page: background.page } : null) : undefined });
    if (outcome.ok) {
      setFile(null);
      setSavedNotice(true);
    } else {
      setError({ kind: "action", code: outcome.code, message: saveFailure(outcome.code) });
    }
  }

  async function onSaveCalibration(next: DrawingCalibration) {
    setError(null);
    const outcome = await saved.saveCalibration(next);
    if (outcome.ok) {
      setLocalCalibration(next);
      setPicks([]);
      return true;
    }
    setError({ kind: "action", code: outcome.code, message: saveFailure(outcome.code) });
    return false;
  }

  // the shape is linked to the unit at once; the list then moves to the next unit that has no shape
  function placeShape(points: PlanPoint[]) {
    const unit = units.find(entry => entry.id === linkUnitId);
    if (!drawing || !unit) return;
    const result = addManualShape(shown ?? drawing, items, points, unit);
    if (!result.ok) { setLinkNotice({ kind: result.code === "UNIT_ALREADY_LINKED" ? "already" : "few" }); return; }
    setDrawing(result.drawing);
    setItems(result.items);
    setLinkPicks([]);
    setLinkNotice({ kind: "linked", code: unit.code });
    setLinkUnitId(unlinkedUnits(units, result.items)[0]?.id ?? "");
  }

  // Q-83 (5): a merge or a split is one more edit in the same history (so «undo» takes it back), and the villa list follows the shapes: the merged-away
  // shape leaves it, a split's new piece joins it unlinked. The merged outline keeps the linked villa's shape; the larger piece of a split keeps the link.
  function applyShapeHistory(next: ReturnType<typeof emptyHistory>) {
    setEdits(next);
    if (drawing) { const after = applyEdits(drawing, next.edits); setItems(current => syncItems(current, after)); }
  }
  function changeTopology(kind: "merge" | "split", chosenId: string, point: PlanPoint) {
    if (kind === "merge") {
      const tappedId = shapeAt(shown ?? drawing!, point);
      if (!tappedId) { setTopologyNotice("NO_SHAPE"); return; }
      const result = mergeEdit({ chosenId, tappedId, pointsOf: id => polygonById.get(id)?.points, itemOf: id => itemByPolygon.get(id)?.item });
      if (!result.ok) { setTopologyNotice(result.code); return; }
      applyShapeHistory(pushEdit(edits, result.edits));
      setSelectedId(result.keptId);
      setShapeTool(null);
      setTopologyNotice("merged");
      return;
    }
    const points = polygonById.get(chosenId)?.points;
    if (!points) return;
    const result = splitEdit({ chosenId, at: point, points, newId: addedShapeId(chosenId, [...Array.from(polygonById.keys()), ...Object.keys(edits.edits), ...edits.past.flatMap(past => Object.keys(past))]) });
    if (!result.ok) { setTopologyNotice(result.code); return; }
    applyShapeHistory(pushEdit(edits, result.edits));
    setShapeTool(null);
    setTopologyNotice("split");
  }

  function onMapClick(event: React.MouseEvent<SVGSVGElement>) {
    if (shapeTool && selectedId && geometry) {
      const point = drawingPointFromClient(event.currentTarget, event.clientX, event.clientY, geometry.flipY);
      const points = polygonById.get(selectedId)?.points;
      if (!point || !points) return;
      if (shapeTool === "merge" || shapeTool === "split") { changeTopology(shapeTool, selectedId, point); return; }
      setEdits(history => pushEdit(history, { [selectedId]: shapeTool === "move" ? moveTo(points, point) : moveNearestCorner(points, point) }));
      return;
    }
    if (linkTool && geometry && drawing) {
      const point = drawingPointFromClient(event.currentTarget, event.clientX, event.clientY, geometry.flipY);
      if (!point) return;
      if (linkTool === "point") {
        // a tap inside a read shape that is not confirmed links that shape; elsewhere it places a small marker
        const under = shapeAt(shown ?? drawing, point);
        const item = under ? items.find(entry => entry.polygonId === under) : undefined;
        const unit = units.find(entry => entry.id === linkUnitId);
        if (item && item.state !== "confirmed" && unit) {
          const result = assignUnit(items, item.polygonId, unit);
          if (!result.ok) { setLinkNotice({ kind: "already" }); return; }
          setItems(result.items);
          setLinkNotice({ kind: "linked", code: unit.code });
          setLinkUnitId(unlinkedUnits(units, result.items)[0]?.id ?? "");
          return;
        }
        placeShape(squareAround(point, markerSide(drawing)));
      }
      else setLinkPicks(previous => [...previous, point]);
      return;
    }
    if (tool === "none" || !geometry) return;
    const point = drawingPointFromClient(event.currentTarget, event.clientX, event.clientY, geometry.flipY);
    if (point) setPicks(previous => (previous.length >= 2 ? [point] : [...previous, point]));
  }

  // Q-83 (1) the needs-review list and the hand corrections of the chosen villa and of its block
  const flagged = useMemo(() => (shown ? shapesNeedingReview(shown.polygons, items) : []), [shown, items]);
  const blockOfChosen = useMemo(() => {
    if (!drawing || !selectedId) return null;
    return (structure ?? groupShapes(drawing)).groups.find(group => group.polygonIds.includes(selectedId))?.polygonIds ?? null;
  }, [drawing, selectedId, structure]);
  const nameOfShape = (polygonId: string) => { const entry = itemByPolygon.get(polygonId); return entry?.item.unitCode ?? t.shape((entry?.index ?? 0) + 1); };
  function nudge(direction: Direction, target: "villa" | "block") {
    const points = selectedId ? polygonById.get(selectedId)?.points : undefined;
    if (!selectedId || !points) return;
    const step = nudgeStep(points);
    const dx = direction === "right" ? step : direction === "left" ? -step : 0;
    const dy = direction === "up" ? step : direction === "down" ? -step : 0; // the drawing's y grows upward
    if (target === "villa") setEdits(history => pushEdit(history, { [selectedId]: translate(points, dx, dy) }));
    else if (blockOfChosen) setEdits(history => pushEdit(history, transformGroup(id => polygonById.get(id)?.points, blockOfChosen, { dx, dy })));
  }
  const scaleBlock = (factor: number) => { if (blockOfChosen) setEdits(history => pushEdit(history, transformGroup(id => polygonById.get(id)?.points, blockOfChosen, { factor }))); };

  const unitStatusText = (status: string) => (t.unitStatus as Record<string, string>)[status] ?? status; // a PMC villa has none: its site status is the colouring
  const reasonText = (reason: string | null) => (reason && (t.reason as Record<string, string>)[reason]) || null;
  const doubtful = useMemo(() => reviewQueue(items), [items]);
  const proposedNow = items.filter(item => item.state === "proposed").length;
  const confirmAllButton = proposedNow > doubtful.filter(entry => entry.reason === "unit_confirmed_elsewhere" || entry.reason === "unit_proposed_twice" || entry.reason === "model_mismatch").length && !structure
    ? <button type="button" className="min-h-[44px] rounded-lg bg-primary px-4 text-sm text-primary-foreground" data-confirm-all onClick={() => { const result = confirmAllProposals(items); setItems(result.items); setConfirmAllNote(result.leftForPerson); }}>{t.confirmAll(proposedNow)}</button>
    : null;

  return (
    <section aria-labelledby="master-plan-drawing-title" className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-border">
      <div>
        <h3 id="master-plan-drawing-title" className="text-lg font-semibold">{t.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{t.intro}</p>
      </div>

      {plansQuery.error ? <SectionMessage title={t.title} isArabic={isArabic} language={language} kind="error" error={plansQuery.error} onRetry={() => plansQuery.refetch()} /> : null}
      {!plansQuery.error && unitsQuery.error ? <SectionMessage title={t.title} isArabic={isArabic} language={language} kind="error" error={unitsQuery.error} onRetry={() => unitsQuery.refetch()} /> : null}

      {plansQuery.data && !hasVersion ? <p role="note" className="rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.noPlan}</p> : null}
      {unitsQuery.data?.villasDenied ? <p role="note" data-villas-denied className="rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.villasDenied}</p> : null}
      {plansQuery.data && hasVersion && unitsQuery.data && !unitsQuery.data.villasDenied && units.length === 0 ? <p role="note" className="rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.noUnits}</p> : null}

      <div className="flex flex-wrap items-center gap-3">
        <FileButton label={t.upload} accept=".dxf,.dwg,.png,.jpg,.jpeg,.pdf" showName={false} onFile={onFileChosen} />
        {pdfSource && pdfSource.pageCount > 1 ? (
          <label className="flex flex-col text-xs">
            {t.page}
            <Select aria-label={t.page} value={String(pdfSource.page)} disabled={progress !== null} onValueChange={value => readRasterDrawing(pdfSource.file, "pdf", Number(value))}
              options={Array.from({ length: pdfSource.pageCount }, (_, index) => ({ value: String(index + 1), label: t.pageOption(index + 1, pdfSource.pageCount) }))} />
          </label>
        ) : null}
      </div>

      {saved.layout?.latestVersion ? <p className="text-sm text-foreground">{t.savedVersion(saved.layout.latestVersion.versionNumber, saved.layout.latestVersion.fileName)}</p> : null}
      {savedNotice ? <p role="status" className="text-sm text-success-soft-foreground">{t.saved}</p> : null}
      {progress ? <p role="status" aria-live="polite" className="text-sm text-foreground">{t.busy(progress.done, progress.total)}</p> : null}

      {error ? <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger-soft-foreground">{pickLanguage(language, error.message)}</p> : null}

      {!drawing ? <p className="text-sm text-muted-foreground">{t.empty}</p> : (
        <>
          <p className="text-sm font-medium" aria-live="polite">{t.summary(summary)}</p>
          {file && /\.dxf$/i.test(file.name) && !units.length ? (
            <p role="status" className="rounded-lg bg-info-soft p-3 text-sm text-info-soft-foreground">
              {pickLanguage(language, {
                ar: `قرأ ملف DXF ${drawing.polygons.length} شكلًا و${drawing.texts.length} عنصرًا نصيًا. ${!hasVersion ? "أنشئ الخطة الرئيسية أولًا حتى يتم تحميل وحدات المشروع للربط." : unitsQuery.isError ? "تعذّر تحميل وحدات المشروع. أعد المحاولة." : unitsQuery.isLoading ? "جارٍ تحميل وحدات المشروع." : "لا توجد وحدات متاحة للربط في هذه الخطة. راجع سجل الوحدات والصلاحيات."}`,
                en: `DXF preview: ${drawing.polygons.length} shapes and ${drawing.texts.length} text entities. ${!hasVersion ? "Create the master plan to load its units for matching." : unitsQuery.isError ? "Project units could not be loaded. Try again." : unitsQuery.isLoading ? "Loading project units." : "No units are available for matching. Check the unit register and permissions."}`,
                ur: `DXF میں ${drawing.polygons.length} شکلیں اور ${drawing.texts.length} متنی عناصر پڑھے گئے۔ یونٹس سے جوڑنے کے لیے ماسٹر پلان، یونٹ رجسٹر اور رسائی چیک کریں۔`,
              })}
              {unitsQuery.isError ? <button type="button" className="ms-2 min-h-11 underline" onClick={() => void unitsQuery.refetch()}>{pickLanguage(language, { ar: "أعد المحاولة", en: "Retry", ur: "دوبارہ کوشش کریں" })}</button> : null}
            </p>
          ) : null}
          {vectorStats ? (
            <div className="space-y-2 rounded-lg bg-info-soft p-3 text-sm text-info-soft-foreground" data-vector-note>
              <p>{t.vectorNote(vectorStats.shapes, vectorStats.proposed, vectorStats.villas, vectorStats.outlines)}</p>
              {confirmAllButton}
              {confirmAllNote ? <p data-confirm-all-left>{t.confirmAllLeft(confirmAllNote)}</p> : null}
            </div>
          ) : null}
          {/* asala order (04-12 17:38, C item 3): a DXF's proposals (codes read from its texts) are confirmed in one go too — before, only a vector PDF had the button */}
          {!vectorStats && !rasterStats && !structure && (confirmAllButton || confirmAllNote) ? (
            <div className="space-y-2 rounded-lg bg-info-soft p-3 text-sm text-info-soft-foreground" data-text-note>
              {confirmAllButton ? <p>{t.textNote(items.filter(item => item.state === "proposed").length, units.length)}</p> : null}
              {confirmAllButton}
              {confirmAllNote ? <p data-confirm-all-left>{t.confirmAllLeft(confirmAllNote)}</p> : null}
            </div>
          ) : null}
          {doubtful.length > 0 && !structure ? (
            <section className="space-y-2 rounded-lg border border-warning bg-warning-soft p-3 text-sm text-warning-soft-foreground" data-doubtful-matches={doubtful.length} aria-labelledby="needs-review-title">
              <h4 id="needs-review-title" className="font-semibold">{t.needsReview(doubtful.length)}</h4>
              <p>{t.needsReviewNote}</p>
              <ul className="divide-y divide-border">
                {doubtful.slice(0, 30).map(entry => (
                  <li key={entry.polygonId} className="flex flex-wrap items-center justify-between gap-2 py-2" data-review-entry={entry.reason}>
                    <span>{t.shape(entry.index + 1)}{entry.unitCode ? <> · <bdi dir="ltr">{entry.unitCode}</bdi></> : null} · {t.queueReason[entry.reason] ?? reasonText(entry.reason)}</span>
                    <button type="button" className="min-h-[44px] rounded-lg border border-border bg-card px-3 text-foreground" onClick={() => { setSelectedId(entry.polygonId); focusShapes([entry.polygonId]); }}>{t.showShape}</button>
                  </li>
                ))}
              </ul>
              {doubtful.length > 30 ? <p>{t.needsReviewMore(doubtful.length - 30)}</p> : null}
            </section>
          ) : null}
          {structure ? (
            <MasterPlanStructurePanel
              groups={structure.groups} verdicts={verdicts} setAside={structure.setAside.length} proposedGroups={proposedGroups} totalVillas={units.length}
              onChoose={(groupId, blockCode) => setChosenBlocks(current => ({ ...current, [groupId]: blockCode }))}
              onFlip={(groupId, which) => { const next = { ...flips, [groupId]: { mirror: flips[groupId]?.mirror ?? false, swapRows: flips[groupId]?.swapRows ?? false, [which]: !(flips[groupId]?.[which] ?? false) } }; setFlips(next); if (proposedGroups.has(groupId)) proposeGroups([groupId], next); }}
              onShow={groupId => focusShapes(structure.groups.find(group => group.id === groupId)?.polygonIds ?? [])}
              onPropose={groupId => proposeGroups([groupId])}
              onConfirm={groupId => confirmGroups([groupId])}
              onProposeAll={() => proposeGroups(structure.groups.filter(group => verdicts[group.id]?.state === "ready").map(group => group.id))}
              onConfirmAll={() => confirmGroups(Array.from(proposedGroups))}
            />
          ) : null}
          {/* review of #554 (A): a find far below the project's villas (under 80%) is said to be partial, so it is not read as the whole plan */}
          {rasterStats ? (() => { const partial = rasterStats.shapes > 0 && units.length > 0 && rasterStats.shapes < units.length * 0.8; return <p className="rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground" data-raster-note={rasterStats.shapes === 0 ? "none" : partial ? "partial" : "found"}>{rasterStats.shapes === 0 ? t.rasterNone : <>{t.rasterNote(rasterStats.shapes, rasterStats.labels)}{partial ? <><br />{t.rasterPartial(rasterStats.shapes, units.length)}</> : null}</>}</p>; })() : null}
          {ignoredCount > 0 ? <p className="text-xs text-muted-foreground">{t.ignored}: {ignoredCount}</p> : null}

          {geometry ? (
            <div className="space-y-3">
              <LinkStatusBar status={link} nothingStarted={nothingStarted} onShowRemaining={showRemaining} />
              <PanZoomControls pan={pan} labels={{ zoomIn: t.zoomIn, zoomOut: t.zoomOut, reset: t.resetView, hundred: "100%", slider: t.zoomSlider }} />
              <MeasurePanel
                tool={tool}
                onTool={next => { setTool(next); setPicks([]); setLinkTool(null); setLinkPicks([]); }}
                picks={picks}
                calibration={calibration}
                canCalibrate={Boolean(saved.layout?.drawingId) && !file}
                busy={saved.busy}
                onSaveCalibration={onSaveCalibration}
              />
              {units.length > 0 ? (
                <ManualLinkPanel
                  unlinked={unlinkedUnits(units, items)}
                  total={units.length}
                  unitId={linkUnitId}
                  onUnit={id => { setLinkUnitId(id); setLinkNotice(null); }}
                  tool={linkTool}
                  onTool={next => { setLinkTool(next); setLinkPicks([]); setLinkNotice(null); setTool("none"); setPicks([]); }}
                  polygonPoints={linkPicks.length}
                  onClose={() => placeShape(linkPicks)}
                  notice={linkNotice}
                />
              ) : null}
              <PlanFilterBar filters={filters} set={setFilters} clearAll={() => setFiltersState(EMPTY_FILTERS)}
                items={siteMap.data?.activities ?? []}
                blocks={Array.from(new Set((siteMap.data?.units ?? []).map(villa => villa.blockCode))).sort()}
                models={modelCodes}
                phases={Array.from(new Set((siteMap.data?.units ?? []).map(villa => (villa as { phase?: string | null }).phase).filter((value): value is string => Boolean(value)))).sort()}
                matching={matchingVillas} total={confirmedCodes.length} reasons={unavailableReasons(filters, siteMap.data?.modelItems)} byItem={Boolean(activityCode)} />
              <MasterPlanColourPanel
                activityCode={activityCode}
                source={colourSource}
                onSource={setColourSource}
                counts={colouring?.counts ?? null}
                byProgress={unitSource === "pmc"}
                failed={Boolean(colourSource === "qc" ? qcMap.error : siteMap.error)}
                onExport={format => void runExport(format)}
                exporting={exporting}
                exportNote={exportNote}
              />
              {modelCodes.length > 0 && <label className="inline-flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={showTypes} onChange={event => setShowTypes(event.target.checked)} />
                {pickLanguage(language, { ar: "إظهار أنواع الفلل بنقش", en: "Show villa types as hatching", ur: "ولا کی اقسام نقش سے دکھائیں" })}
              </label>}
              {showTypes ? <ModelLegend models={modelCodes} hatchOf={hatchOf} /> : null}
              <div className="flex flex-wrap items-center gap-3" data-map-bar>
                <VillaStatusBar value={filters.villaStatus} onChange={next => setFilters({ villaStatus: next })} counts={statusCounts} />
                <GoToVilla options={gotoOptions} onGo={goToVilla} />
                <div className="min-w-0 flex-1"><VillaHint ref={hint} /></div>
              </div>
              <NumbersNote shown={numbersShown} onZoom={zoomToNumbers} />
              <svg role="img" aria-label={t.map} aria-describedby="mp-map-summary" {...pan.svgProps} ref={node => { svgRef.current = node; (pan.svgProps.ref as React.MutableRefObject<SVGSVGElement | null>).current = node; }} onClick={onMapClick} className={`h-auto w-full rounded-lg bg-muted ring-1 ring-border ${tool !== "none" || linkTool ? "cursor-crosshair" : ""}`}>
                <desc id="mp-map-summary">{pickLanguage(language, { ar: `${mappedVillas.length} فيلا مربوطة، والمحدد ${picked.size}`, en: `${mappedVillas.length} linked villas, ${picked.size} selected`, ur: `${mappedVillas.length} منسلک ولاز، ${picked.size} منتخب` })}</desc>
                {showTypes ? <ModelHatchDefs size={Math.max(geometry.width, geometry.height) / 250} /> : null}
                {background ? <image href={background.href} x={0} y={0} width={background.width} height={background.height} preserveAspectRatio="none" data-testid="drawing-background" /> : null}
                {shown?.polygons.map(polygon => {
                  const entry = itemByPolygon.get(polygon.id);
                  if (!entry) return null;
                  const { item, index } = entry;
                  const points = polygon.points.map(p => `${p.x},${geometry.flipY(p.y)}`).join(" ");
                  const isSelected = selectedId === polygon.id;
                  const isPicked = picked.has(polygon.id);
                  const { villa, progressLook_, look } = lookOf(item, isPicked, isSelected);
                  const hatch = showTypes && villa?.modelCode ? hatchOf.get(villa.modelCode) : undefined;
                  return (
                    <g key={polygon.id}>
                      <polygon
                        points={points}
                        fill={look.fill}
                        fillOpacity={look.fillOpacity}
                        data-colour={colouring && item.state === "confirmed" && item.unitCode ? colouring.keyOf(item.unitCode) : undefined}
                        data-progress-step={progressLook_ ? progressLook_.step ?? "none" : undefined}
                        data-look={item.state === "unlinked" ? "unlinked" : item.state === "proposed" ? "proposed" : "linked"}
                        stroke={look.stroke}
                        strokeWidth={look.strokeWidth}
                        vectorEffect="non-scaling-stroke"
                        onPointerEnter={() => showHint(item, index)}
                        onPointerLeave={event => { if (event.pointerType === "mouse") hint.current?.show(null); }}
                        onFocus={() => showHint(item, index)}
                        data-picked={isPicked || undefined}
                        data-model={villa?.modelCode || undefined}
                        strokeDasharray={look.dash}
                        role="button"
                        aria-pressed={isPicked || isSelected}
                        tabIndex={0}
                        aria-label={`${t.shape(index + 1)}: ${item.unitCode ?? t.state[item.state]}${villa?.modelCode ? ` · ${pickLanguage(language, { ar: "النوع", en: "Type", ur: "قسم" })} ${villa.modelCode}` : ""}`}
                        onClick={event => { if (tool === "none" && !shapeTool) choose(polygon.id, several || event.ctrlKey || event.metaKey || event.shiftKey, "plan"); }}
                        onKeyDown={event => { if (tool === "none" && !linkTool && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); choose(polygon.id, several || event.ctrlKey || event.metaKey || event.shiftKey, "plan"); } }}
                        // While calibrating or measuring the shapes take no taps: a phone would otherwise move a tap onto the nearest shape.
                        style={tool === "none" && !linkTool && !shapeTool ? { cursor: "pointer" } : { pointerEvents: "none" }}
                      />
                      {hatch !== undefined ? <polygon points={points} fill={`url(#mp-hatch-${hatch})`} pointerEvents="none" data-hatch={hatch} aria-hidden="true" /> : null}
                      {item.unitCode ? (() => {
                        const detail = villaByCode(item.unitCode);
                        // Q-78 (2): what this villa can hold at its size on screen — its colour only, its number, the number and progress, or also the step —
                        // every line at least 9 px and whole, centred in the villa, so no text overlaps a neighbour at any zoom
                        const box = boxOf.get(polygon.id);
                        if (!box) return null;
                        const run = labelRun(box, (width, height) => villaDetail({ widthPx: width * pxPerUnit, heightPx: height * pxPerUnit, code: item.unitCode!, number: unitNumberOf(item.unitCode!), percent: detail ? detail.overallPercent ?? null : null, step: detail ? (detail.currentActivity ? detail.currentActivity.name : t.villaComplete) : null }), level => DETAIL_RANK[level] ?? 0);
                        // Q-90 (2): a selected villa always says its number, and every label has a halo so it reads over the outline, the hatching and at any zoom
                        const chosen = isSelected || isPicked;
                        const shown = villaLabel(run.detail, { selected: chosen, code: item.unitCode!, ink: progressLook_ && (progressLook_.step ?? 0) >= 6 ? "light" : "dark" });
                        if (!shown) return null;
                        const unitsPerPx = pxPerUnit > 0 ? 1 / pxPerUnit : 1;
                        const size = (chosen ? Math.max(MIN_TEXT_PX, SELECTED_TEXT_PX) : MIN_TEXT_PX) * unitsPerPx;
                        const halo = { stroke: shown.halo, strokeWidth: shown.haloPx * unitsPerPx, strokeLinejoin: "round" as const, paintOrder: "stroke" };
                        // on a dark green the number is white (each pair ≥ 4.5:1, the site map's inks)
                        const ink = progressLook_ ? progressLook_.ink : "var(--foreground)";
                        const top = box.cy - ((shown.lines.length - 1) * size * 1.2) / 2 + size * 0.35;
                        // Q-83 (3): written along the villa — its box's angle, or along its length when the villa is too narrow across (never upside down)
                        const turn = run.angleDeg ? `rotate(${Math.round(run.angleDeg * 100) / 100} ${box.cx} ${box.cy})` : undefined;
                        // the map's text in the compact sans (Inter's figures, IBM Plex Sans Arabic's letters) in every language: the Urdu Nastaliq's tall lines would
                        // otherwise run into the line above inside a small villa (seen in the Q-78 screenshots)
                        if (shown.level === "number") return <text x={box.cx} y={top} transform={turn} fontSize={size} fontFamily="var(--font-arabic)" textAnchor="middle" fill={ink} {...halo} pointerEvents="none" data-villa-number={item.unitCode} data-detail-level="number" data-selected-label={chosen || undefined}>{shown.lines[0]}</text>;
                        return <text x={box.cx} y={top} transform={turn} fontSize={size} fontFamily="var(--font-arabic)" textAnchor="middle" fill={ink} {...halo} pointerEvents="none" data-villa-detail={item.unitCode} data-detail-level={shown.level} data-selected-label={chosen || undefined}>
                          {shown.lines.map((line, row) => <tspan key={row} x={box.cx} dy={row ? size * 1.2 : 0} fontWeight={row === 0 ? 700 : undefined} direction={line.endsWith("%") ? "ltr" : undefined}>{line}</tspan>)}
                        </text>;
                      })() : null}
                    </g>
                  );
                })}
                {blockFrameData ? (
                  <g data-block-frames={blockFrameData.frames.length} data-block-names={blockNames.length} pointerEvents="none" aria-hidden="true">
                    {blockFrameData.frames.map(frame => <polygon key={frame.block} data-block-frame={frame.block} points={frame.frame.map(p => `${p.x},${p.y}`).join(" ")} fill="none" stroke="var(--foreground)" strokeOpacity={0.6} strokeWidth={1.25} vectorEffect="non-scaling-stroke" />)}
                    {blockNames.map(name => <text key={name.block} data-block-name={name.block} data-name-where={name.where} x={name.x} y={name.y} fontSize={name.fontSize} fontWeight={700} fontFamily="var(--font-arabic)" textAnchor="middle" dominantBaseline="central" direction="ltr" fill="var(--foreground)" stroke="var(--background)" strokeWidth={name.fontSize * 0.28} paintOrder="stroke">{name.block}</text>)}
                  </g>
                ) : null}
                {linkPicks.length > 0 ? <polyline data-testid="link-polygon" points={linkPicks.map(p => `${p.x},${geometry.flipY(p.y)}`).join(" ")} fill="none" stroke="currentColor" className="text-danger-soft-foreground" strokeWidth={Math.max(geometry.width, geometry.height) / 400} pointerEvents="none" /> : null}
                <MeasureOverlay picks={picks} flipY={geometry.flipY} size={Math.max(geometry.width, geometry.height) / 150} />
              </svg>
              <ShapeKey progress={progressKey} />
            </div>
          ) : null}

          {/* Q-40 (4): one villa chosen (on the plan or in the list) shows its details beside the list */}
          {geometry && picked.size === 1 ? (() => {
            const item = itemByPolygon.get(Array.from(picked)[0]!)?.item;
            if (!item?.unitCode || item.state !== "confirmed") return null;
            const detail = villaByCode(item.unitCode);
            const number = unitNumberOf(item.unitCode);
            return <VillaInfoPanel villa={{ unitCode: item.unitCode, unitNumber: number, blockCode: detail?.blockCode, modelCode: detail?.modelCode, overallPercent: detail?.overallPercent ?? null, currentActivity: detail?.currentActivity ?? null,
              statusText: colouring ? colourText.keys[colouring.keyOf(item.unitCode)] : null,
              cardHref: number !== null ? `/m/${tenantId}/${projectId}/unit/${number}${activityCode ? `?activity=${encodeURIComponent(activityCode)}` : ""}` : null }} />;
          })() : null}
          {geometry ? (
            <MasterPlanVillaList villas={listedVillas} picked={picked} several={several} onSeveral={setSeveral} revealId={revealId}
              onPick={(id, many) => choose(id, many, "list")} onClear={() => setPicked(new Set())} onShow={() => focusShapes(picked)} />
          ) : null}

          <div className="space-y-2">
            <h4 className="font-semibold">{t.shapes}</h4>
            {reviewPageCount > 1 && <div className="flex items-center gap-3">
              <button type="button" disabled={!visibleReviewPage} onClick={() => setReviewPage(visibleReviewPage - 1)}>{pickLanguage(language, { ar: "السابق", en: "Previous", ur: "پچھلا" })}</button>
              <span dir="ltr">{visibleReviewPage + 1} / {reviewPageCount}</span>
              <button type="button" disabled={visibleReviewPage + 1 >= reviewPageCount} onClick={() => setReviewPage(visibleReviewPage + 1)}>{pickLanguage(language, { ar: "التالي", en: "Next", ur: "اگلا" })}</button>
            </div>}
            <ul className="divide-y divide-border">
              {items.slice(reviewStart, reviewStart + reviewPageSize).map((item, offset) => {
                const index = reviewStart + offset;
                return (
                  <li key={item.polygonId} className={`py-3 ${selectedId === item.polygonId ? "bg-muted" : ""}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button type="button" className="min-h-[44px] text-start font-medium" onClick={() => setSelectedId(item.polygonId)} aria-pressed={selectedId === item.polygonId}>
                        {t.shape(index + 1)} · {t.state[item.state]}{item.unitCode ? ` · ${item.unitCode}` : ""}
                      </button>
                      {item.state === "confirmed" && item.unitId && unitById.get(item.unitId)?.status ? <span className="text-xs text-muted-foreground">{unitStatusText(unitById.get(item.unitId)!.status)}</span> : null}
                      {reasonText(item.reason) ? <span className="text-xs text-muted-foreground">{reasonText(item.reason)}</span> : null}
                      {colouring && item.state === "confirmed" && item.unitCode ? <span className="text-xs text-muted-foreground" data-site-status>{colourText.keys[colouring.keyOf(item.unitCode)]}</span> : null}
                    </div>
                    {selectedId === item.polygonId && item.state === "confirmed" && item.unitCode && colouring?.villaOf(item.unitCode) ? (
                      <a className="mt-2 inline-flex min-h-[44px] items-center rounded-lg border border-border px-3 text-sm" href={`/m/${tenantId}/${projectId}/unit/${colouring.villaOf(item.unitCode)!.unitNumber}${activityCode ? `?activity=${encodeURIComponent(activityCode)}` : ""}`}>{colourText.card}</a>
                    ) : null}
                    {selectedId === item.polygonId ? (
                      <div className="mt-2 flex flex-wrap items-end gap-2">
                        {item.state === "proposed" ? (
                          <>
                            <button type="button" className="min-h-[44px] rounded-lg bg-primary px-3 text-sm text-primary-foreground" onClick={() => applyResult(confirmLink(items, item.polygonId))}>{t.confirm}</button>
                            <button type="button" className="min-h-[44px] rounded-lg border border-border px-3 text-sm" onClick={() => applyResult(rejectLink(items, item.polygonId))}>{t.reject}</button>
                          </>
                        ) : null}
                        {item.state === "confirmed" ? (
                          <button type="button" className="min-h-[44px] rounded-lg border border-border px-3 text-sm" onClick={() => applyResult(clearLink(items, item.polygonId))}>{t.clear}</button>
                        ) : null}
                        {item.layer === MANUAL_LAYER ? (
                          <button type="button" className="min-h-[44px] rounded-lg border border-border px-3 text-sm" onClick={() => { if (!drawing) return; const next = removeManualShape(drawing, items, item.polygonId); setDrawing(next.drawing); setItems(next.items); setSelectedId(null); }}>{manualText.removeShape}</button>
                        ) : null}
                        {item.state !== "confirmed" ? (
                          <>
                            <label className="flex flex-col text-xs">
                              {t.assignLabel}
                              <Select aria-label={t.assignLabel} value={choice[item.polygonId] || NO_CHOICE} onValueChange={value => setChoice(prev => ({ ...prev, [item.polygonId]: value === NO_CHOICE ? "" : value }))}
                                options={[{ value: NO_CHOICE, label: t.noChoice }, ...remaining.map(unit => ({ value: unit.id, label: unit.code }))]} />
                            </label>
                            <button
                              type="button"
                              className="min-h-[44px] rounded-lg border border-border px-3 text-sm"
                              disabled={!choice[item.polygonId]}
                              onClick={() => {
                                const unit = unitById.get(choice[item.polygonId]);
                                if (unit) applyResult(assignUnit(items, item.polygonId, unit));
                              }}
                            >
                              {t.assign}
                            </button>
                          </>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {items.length === 0 ? <p className="text-sm text-muted-foreground">{t.none}</p> : null}
          </div>

          {shown && items.length > 0 ? (
            <MasterPlanShapeEditor
              chosenName={selectedId && polygonById.has(selectedId) ? nameOfShape(selectedId) : null}
              tool={shapeTool}
              onTool={next => { setShapeTool(next); setTopologyNotice(null); if (next) { setTool("none"); setPicks([]); setLinkTool(null); setLinkPicks([]); } }}
              onNudge={nudge}
              onScaleBlock={scaleBlock}
              hasBlock={Boolean(blockOfChosen)}
              undoCount={edits.past.length}
              onUndo={() => { applyShapeHistory(undoEdit(edits)); setTopologyNotice(null); }}
              notice={topologyNotice}
              flagged={flagged}
              nameOf={nameOfShape}
              onGo={goToVilla}
            />
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="min-h-[44px] rounded-lg bg-primary px-4 text-sm text-primary-foreground disabled:opacity-50" disabled={!drawing || !hasVersion || saved.busy || (!file && !saved.layout?.latestVersion)} onClick={onSave}>{t.save}</button>
            <button type="button" className="min-h-[44px] rounded-lg border border-border px-4 text-sm" onClick={() => download("master-plan-links.csv", exportLinksCsv(items), "text/csv")}>{t.exportCsv}</button>
            <button type="button" className="min-h-[44px] rounded-lg border border-border px-4 text-sm" onClick={() => download("master-plan-links.json", exportLinksJson(items), "application/json")}>{t.exportJson}</button>
          </div>
        </>
      )}
    </section>
  );
}
