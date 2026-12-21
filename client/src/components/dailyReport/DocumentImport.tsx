// Owner's order 2026-12-20: «استيراد التقرير اليومي (Word / PDF)» — the site's daily progress report document read into this report, every section
// (server/dailyReportDocumentImport.ts). Choose the file → the server's preview (nothing written), section by section: what will be written, what matched, what
// needs a choice (a company, the role each labour category goes under, a machine, replacing or keeping a labour section already filled), the warnings, the
// file's totals against its rows, the photos with their captions, the approval names (shown only). «Import into the report» writes it all at once; the
// screen then reads the report again from the server. A file up to 3 MB rides in the request; a larger one (up to 20 MB) is uploaded first.
import React, { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { useDirectUpload } from "@/lib/useDirectUpload";
import { Button, FileButton, Select } from "@/components/ds";

const INLINE_BYTES = 3 * 1024 * 1024;
const MAX_BYTES = 20 * 1024 * 1024;
type Decision = { action: "map"; id: string } | { action: "add" } | { action: "skip" };
type RoleDecision = { action: "map"; id: string } | { action: "add" };
type Picked = { name: string; base64?: string; uploadKey?: string };

const text = {
  ar: {
    open: "استيراد التقرير اليومي (Word / PDF)", title: "استيراد التقرير اليومي (Word / PDF)", hint: "ملف التقرير اليومي للموقع (Word أو PDF) حتى 20 ميجابايت. يُقرأ كل قسم منه إلى هذا التقرير بعد المعاينة.",
    choose: "اختيار الملف", reading: "جارٍ قراءة الملف…", uploading: "جارٍ رفع الملف…", tooLarge: "الملف أكبر من 20 ميجابايت.", close: "إغلاق", needDraft: "تعذّر حفظ مسودة التقرير قبل الاستيراد. أكمل الحقول المطلوبة في الرأس ثم أعد المحاولة.", savingDraft: "جارٍ حفظ مسودة التقرير…",
    fileDate: "تاريخ الملف", reportDate: "تاريخ التقرير", noDate: "لم يُعثر على تاريخ", dateDiffers: "التاريخ مختلف عن تاريخ التقرير.", acceptDate: (day: string) => `استورد إلى يوم التقرير المفتوح (${day})`,
    found: (n: number) => `أقسام وُجدت في الملف: ${n} من 10`, missing: "أقسام ليست في الملف", errors: "أخطاء تمنع الاستيراد", warnings: "تنبيهات",
    header: "الرأس", weather: "الطقس", temperature: "الحرارة", wind: "الرياح", workHours: "ساعات العمل", inFile: "في الملف", toField: "في الحقل", rule: { option: "يطابق أحد خيارات الحقل", notes: "لا يطابق خيارًا: يُكتب في ملاحظات الملخص", max: "مدى: تُؤخذ القيمة العليا، والمدى في الملاحظات", value: "القيمة كما هي", length: "طول الدوام بالساعات، والنص في الملاحظات", empty: "فارغ" } as Record<string, string>,
    notes: "يُضاف في آخر ملخص اليوم (ويحل محل ملاحظات استيراد سابق)",
    manpower: "القوى العاملة", direct: "مباشرة", indirect: "غير مباشرة", main: "المقاول الرئيسي في المشروع", matched: (name: string) => `يطابق: ${name}`,
    choice: "الاختيار", pick: "اختر…", mapTo: (name: string) => `ربط بـ «${name}»`, add: "إضافة إلى قوائم المشروع", autoAdd: "غير مدرج في قوائم المشروع: يُضاف إليها عند الاستيراد (يمكنك ربطه أو تخطيه).", addRole: (name: string) => `إضافة مهنة عامة «${name}»`, skip: "تخطٍّ",
    roleFor: (category: string) => `المهنة التي تُسجَّل تحتها العمالة ${category}`, labour: { empty: "قسم العمالة فارغ: يُكتب من الملف (وردية نهارية).", matches: "قسم العمالة الحالي يطابق مجاميع الملف لكل شركة: يُبقى تفصيله كما هو.", differs: "قسم العمالة الحالي يخالف الملف.", none: "لا قسم قوى عاملة في الملف." } as Record<string, string>,
    replace: "استبدله بالملف", keep: "أبقِه كما هو", totals: (computed: number, file: number | null) => `المجموع المحسوب ${computed}${file === null ? "" : ` · في الملف ${file}`}`,
    equipment: "المعدات", work: "الإنجاز اليومي", workReplaces: (n: number) => `يحل محل ${n} سطر إنجاز في التقرير.`, cell: (unit: number, activity: string) => `مرتبط بالفيلا ${unit} · ${activity} (بلا حالة: لا يتحرك تقدّم الفيلا)`, free: "سطر نصي",
    planned: "المخطط", actual: "المنفذ اليوم", inspections: "الفحوصات", inspectionsNote: "يحسب التقرير طلبات الفحص والاستفسارات بنفسه؛ أرقام الملف للمقارنة فقط ولا تُكتب.", platform: "في المنصة",
    materials: "المواد المستلمة", hse: "السلامة", constraints: "المعوقات", tomorrow: "خطة الغد", keptBySpecialist: "كتبه المختص في التقرير: يبقى كما هو، وصفوف الملف في الملاحظات.", rows: (n: number) => `${n} صفًا`, nothing: "لا شيء",
    photos: "الصور", photoSkip: { TYPE: "نوع غير مدعوم", TOO_LARGE: "أكبر من 10 ميجابايت", ALREADY_IMPORTED: "مستوردة من قبل", TOO_MANY: "تجاوز حد 30 صورة" } as Record<string, string>,
    approval: "الاعتماد", approvalNote: "الأسماء للعرض فقط؛ سلسلة الاعتماد هي سلسلة المنصة ولا يُخزَّن اسم.", undecided: (n: number) => `${n} بندًا يحتاج اختيارًا قبل الاستيراد.`,
    confirm: "استيراد إلى التقرير", importing: "جارٍ الاستيراد…", done: "استُورد التقرير إلى أقسامه.", noop: "الملف نفسه مستورد إلى هذا التقرير؛ لم يُكتب شيء.", already: "هذا الملف مستورد إلى هذا التقرير من قبل.",
    sections: { manpower: "القوى العاملة", equipment: "المعدات", work: "الإنجاز", inspections: "الفحوصات", materials: "المواد", hse: "السلامة", constraints: "المعوقات", tomorrow: "خطة الغد", photos: "الصور", approval: "الاعتماد", header: "الرأس" } as Record<string, string>,
    problems: { NOT_A_DOCUMENT: "الملف ليس Word (docx) ولا PDF.", UNREADABLE: "تعذّرت قراءة الملف.", NOT_A_DAILY_REPORT: "لم يُعثر على أقسام تقرير يومي.", NO_DATE: "لا تاريخ في الملف", DATE_UNREADABLE: "تاريخ لم يُفهم", DAY_MISMATCH: "اليوم المكتوب لا يوافق التاريخ", SECTION_NO_TABLE: "قسم بلا جدول مقروء", TOO_MANY_ROWS: "صفوف أكثر من الحد", ROW_WITHOUT_NAME: "أرقام في صف بلا اسم", BAD_COUNT: "عدد غير صالح", BAD_QUANTITY: "كمية غير صالحة", ROW_TOTAL_MISMATCH: "إجمالي صف يخالف مجموعه", TOTAL_MISMATCH: "إجمالي الملف يخالف مجموع صفوفه", VARIANCE_MISMATCH: "الفرق المكتوب يخالف المنفذ ناقص المخطط", QUANTITY_UNREADABLE: "كمية لم تُفهم", PDF_PHOTOS_NOT_READ: "ملف PDF: الصور لا تُقرأ منه (استعمل ملف Word للصور)", PDF_SCANNED: "ملف PDF بلا نص مقروء (صفحة ممسوحة أو مصوّرة)، ولا يُقرأ آليًا بعد. ارفع ملف Word أو PDF محفوظًا من البرنامج نفسه.", PDF_ARABIC_TEXT: "ملف PDF عربي: الأرقام مقروءة، وقد تأتي بعض حروف الأسماء بترتيب خاطئ؛ راجع الأسماء أو استعمل ملف Word", PHOTO_MISSING: "صورة مفقودة من الملف", TEMPERATURE_OUT_OF_RANGE: "حرارة خارج المعقول", ONLY_TOTAL: "شركة بإجمالي فقط: سُجّل مباشرًا", HEADCOUNT_TOO_LARGE: "عدد أكبر من المعقول", EQUIPMENT_TOO_MANY: "عدد معدات أكبر من المعقول", MERGED_ROWS: "صفان رُبطا بالمعدة نفسها فجُمعا", LABOUR_DIFFERS: "قسم العمالة يخالف الملف", PHOTO_TYPE: "صورة بنوع غير مدعوم", PHOTO_TOO_LARGE: "صورة أكبر من 10 ميجابايت", PHOTO_TOO_MANY: "تجاوز حد الصور", CHOICE_INVALID: "اختيار غير صالح", ADD_NOT_ALLOWED: "الإضافة تتطلب صلاحية إدارة المشروع", NAME_TAKEN: "الاسم مستعمل في المشروع" } as Record<string, string>,
  },
  en: {
    open: "Import the daily report (Word / PDF)", title: "Import the daily report (Word / PDF)", hint: "The site's daily report file (Word or PDF), up to 20 MB. After the preview each of its sections is read into this report.",
    choose: "Choose the file", reading: "Reading the file…", uploading: "Uploading the file…", tooLarge: "The file is larger than 20 MB.", close: "Close", needDraft: "The report draft could not be saved before the import. Complete the header's required fields and try again.", savingDraft: "Saving the report draft…",
    fileDate: "File date", reportDate: "Report date", noDate: "No date found", dateDiffers: "The date differs from the report's date.", acceptDate: (day: string) => `Import into the open report's day (${day})`,
    found: (n: number) => `Sections found in the file: ${n} of 10`, missing: "Sections not in the file", errors: "Errors that stop the import", warnings: "Warnings",
    header: "Header", weather: "Weather", temperature: "Temperature", wind: "Wind", workHours: "Working hours", inFile: "In the file", toField: "In the field", rule: { option: "Matches one of the field's options", notes: "Matches no option: written in the summary's notes", max: "A range: the highest value is taken, the range goes to the notes", value: "The value as written", length: "The day's length in hours; the text goes to the notes", empty: "Empty" } as Record<string, string>,
    notes: "Added at the end of the day's summary (replacing an earlier import's notes)",
    manpower: "Manpower", direct: "direct", indirect: "indirect", main: "The project's main contractor", matched: (name: string) => `Matches: ${name}`,
    choice: "Choice", pick: "Choose…", mapTo: (name: string) => `Map to “${name}”`, add: "Add to the project's lists", autoAdd: "Not on the project's lists: it is added to them by the import (you may map or skip it instead).", addRole: (name: string) => `Add a generic role “${name}”`, skip: "Skip",
    roleFor: (category: string) => `The role the ${category} manpower is recorded under`, labour: { empty: "The labour section is empty: it is written from the file (day shift).", matches: "The labour section already matches the file's totals per company: its breakdown is kept.", differs: "The labour section differs from the file.", none: "No manpower section in the file." } as Record<string, string>,
    replace: "Replace it with the file", keep: "Keep it as it is", totals: (computed: number, file: number | null) => `Computed total ${computed}${file === null ? "" : ` · in the file ${file}`}`,
    equipment: "Equipment", work: "Daily work progress", workReplaces: (n: number) => `Replaces the report's ${n} work line(s).`, cell: (unit: number, activity: string) => `Tied to villa ${unit} · ${activity} (no status: the villa's progress does not move)`, free: "Free-text line",
    planned: "Planned", actual: "Done today", inspections: "Inspections", inspectionsNote: "The report counts its WIRs and RFIs itself; the file's figures are shown for comparison and not written.", platform: "On the platform",
    materials: "Materials received", hse: "HSE", constraints: "Constraints", tomorrow: "Next day's plan", keptBySpecialist: "Written by the specialist in this report: kept, and the file's rows go to the notes.", rows: (n: number) => `${n} row(s)`, nothing: "Nothing",
    photos: "Photos", photoSkip: { TYPE: "Unsupported type", TOO_LARGE: "Larger than 10 MB", ALREADY_IMPORTED: "Already imported", TOO_MANY: "Over the 30-photo limit" } as Record<string, string>,
    approval: "Approval", approvalNote: "Names shown only; the approval chain is the platform's own and no name is stored.", undecided: (n: number) => `${n} item(s) need a choice before the import.`,
    confirm: "Import into the report", importing: "Importing…", done: "The report was imported into its sections.", noop: "The same file is already in this report; nothing was written.", already: "This file was already imported into this report.",
    sections: { manpower: "Manpower", equipment: "Equipment", work: "Work progress", inspections: "Inspections", materials: "Materials", hse: "HSE", constraints: "Constraints", tomorrow: "Next day", photos: "Photos", approval: "Approval", header: "Header" } as Record<string, string>,
    problems: { NOT_A_DOCUMENT: "The file is neither Word (docx) nor PDF.", UNREADABLE: "The file could not be read.", NOT_A_DAILY_REPORT: "No daily report sections were found.", NO_DATE: "No date in the file", DATE_UNREADABLE: "A date that could not be read", DAY_MISMATCH: "The weekday written does not fit the date", SECTION_NO_TABLE: "A section with no readable table", TOO_MANY_ROWS: "More rows than the limit", ROW_WITHOUT_NAME: "Figures in a row with no name", BAD_COUNT: "Invalid count", BAD_QUANTITY: "Invalid quantity", ROW_TOTAL_MISMATCH: "A row's total differs from its sum", TOTAL_MISMATCH: "The file's total differs from the sum of its rows", VARIANCE_MISMATCH: "The variance written differs from done minus planned", QUANTITY_UNREADABLE: "A quantity that could not be read", PDF_PHOTOS_NOT_READ: "A PDF: photos are not read from it (use the Word file for the photos)", PDF_SCANNED: "A PDF with no readable text (a scanned or photographed page), which cannot be read automatically yet. Upload the Word file, or a PDF saved from the program itself.", PDF_ARABIC_TEXT: "An Arabic PDF: the figures are read, but some letters of names may come out of order; check the names or use the Word file", PHOTO_MISSING: "A photo missing from the file", TEMPERATURE_OUT_OF_RANGE: "Temperature out of range", ONLY_TOTAL: "A company with a total only: recorded as direct", HEADCOUNT_TOO_LARGE: "Count larger than plausible", EQUIPMENT_TOO_MANY: "Machine count larger than plausible", MERGED_ROWS: "Two rows mapped to the same machine were added", LABOUR_DIFFERS: "The labour section differs from the file", PHOTO_TYPE: "A photo of an unsupported type", PHOTO_TOO_LARGE: "A photo larger than 10 MB", PHOTO_TOO_MANY: "Over the photo limit", CHOICE_INVALID: "Invalid choice", ADD_NOT_ALLOWED: "Adding needs the project-management permission", NAME_TAKEN: "The name is used on the project" } as Record<string, string>,
  },
  ur: {
    open: "روزانہ رپورٹ درآمد کریں (Word / PDF)", title: "روزانہ رپورٹ درآمد کریں (Word / PDF)", hint: "سائٹ کی روزانہ رپورٹ کی فائل (Word یا PDF)، 20 MB تک۔ پیش منظر کے بعد اس کا ہر حصہ اس رپورٹ میں پڑھا جاتا ہے۔",
    choose: "فائل منتخب کریں", reading: "فائل پڑھی جا رہی ہے…", uploading: "فائل اپ لوڈ ہو رہی ہے…", tooLarge: "فائل 20 MB سے بڑی ہے۔", close: "بند کریں", needDraft: "درآمد سے پہلے رپورٹ کا مسودہ محفوظ نہ ہو سکا۔ ہیڈر کے لازمی خانے مکمل کر کے دوبارہ کوشش کریں۔", savingDraft: "رپورٹ کا مسودہ محفوظ ہو رہا ہے…",
    fileDate: "فائل کی تاریخ", reportDate: "رپورٹ کی تاریخ", noDate: "کوئی تاریخ نہیں ملی", dateDiffers: "تاریخ رپورٹ کی تاریخ سے مختلف ہے۔", acceptDate: (day: string) => `کھلی رپورٹ کے دن (${day}) میں درآمد کریں`,
    found: (n: number) => `فائل میں ملنے والے حصے: 10 میں سے ${n}`, missing: "وہ حصے جو فائل میں نہیں", errors: "درآمد روکنے والی غلطیاں", warnings: "تنبیہات",
    header: "ہیڈر", weather: "موسم", temperature: "درجۂ حرارت", wind: "ہوا", workHours: "کام کے گھنٹے", inFile: "فائل میں", toField: "خانے میں", rule: { option: "خانے کے کسی انتخاب سے ملتا ہے", notes: "کسی انتخاب سے نہیں ملتا: خلاصے کے نوٹس میں لکھا جاتا ہے", max: "حد: سب سے زیادہ قدر لی جاتی ہے، حد نوٹس میں", value: "قدر جیسی لکھی گئی", length: "دن کی لمبائی گھنٹوں میں؛ متن نوٹس میں", empty: "خالی" } as Record<string, string>,
    notes: "دن کے خلاصے کے آخر میں شامل (پچھلی درآمد کے نوٹس کی جگہ)",
    manpower: "افرادی قوت", direct: "براہِ راست", indirect: "بالواسطہ", main: "منصوبے کا مرکزی ٹھیکیدار", matched: (name: string) => `ملتا ہے: ${name}`,
    choice: "انتخاب", pick: "منتخب کریں…", mapTo: (name: string) => `«${name}» سے جوڑیں`, add: "منصوبے کی فہرستوں میں شامل کریں", autoAdd: "منصوبے کی فہرستوں میں نہیں: درآمد اسے ان میں شامل کر دے گی (آپ اسے جوڑ یا چھوڑ بھی سکتے ہیں)۔", addRole: (name: string) => `عام پیشہ «${name}» شامل کریں`, skip: "چھوڑ دیں",
    roleFor: (category: string) => `وہ پیشہ جس کے تحت ${category} افرادی قوت درج ہو`, labour: { empty: "لیبر کا حصہ خالی ہے: فائل سے لکھا جاتا ہے (دن کی شفٹ)۔", matches: "لیبر کا موجودہ حصہ ہر کمپنی کے مجموعوں میں فائل سے ملتا ہے: اس کی تفصیل برقرار رہتی ہے۔", differs: "لیبر کا موجودہ حصہ فائل سے مختلف ہے۔", none: "فائل میں افرادی قوت کا حصہ نہیں۔" } as Record<string, string>,
    replace: "فائل سے بدل دیں", keep: "جیسا ہے رکھیں", totals: (computed: number, file: number | null) => `حساب شدہ مجموعہ ${computed}${file === null ? "" : ` · فائل میں ${file}`}`,
    equipment: "سامان", work: "روزانہ کام کی پیش رفت", workReplaces: (n: number) => `رپورٹ کی ${n} کام کی سطروں کی جگہ لیتا ہے۔`, cell: (unit: number, activity: string) => `ولا ${unit} سے منسلک · ${activity} (کوئی حالت نہیں: ولا کی پیش رفت نہیں بدلتی)`, free: "متنی سطر",
    planned: "منصوبہ", actual: "آج مکمل", inspections: "معائنے", inspectionsNote: "رپورٹ WIR اور RFI خود گنتی ہے؛ فائل کے اعداد صرف موازنے کے لیے ہیں اور لکھے نہیں جاتے۔", platform: "پلیٹ فارم پر",
    materials: "موصولہ مواد", hse: "حفاظت", constraints: "رکاوٹیں", tomorrow: "کل کا منصوبہ", keptBySpecialist: "ماہر نے اس رپورٹ میں لکھا ہے: برقرار رہتا ہے، فائل کی قطاریں نوٹس میں۔", rows: (n: number) => `${n} قطاریں`, nothing: "کچھ نہیں",
    photos: "تصاویر", photoSkip: { TYPE: "غیر معاون قسم", TOO_LARGE: "10 MB سے بڑی", ALREADY_IMPORTED: "پہلے درآمد شدہ", TOO_MANY: "30 تصاویر کی حد سے زیادہ" } as Record<string, string>,
    approval: "منظوری", approvalNote: "نام صرف دکھائے جاتے ہیں؛ منظوری کا سلسلہ پلیٹ فارم کا اپنا ہے اور کوئی نام محفوظ نہیں ہوتا۔", undecided: (n: number) => `درآمد سے پہلے ${n} اشیاء کا انتخاب درکار ہے۔`,
    confirm: "رپورٹ میں درآمد کریں", importing: "درآمد ہو رہی ہے…", done: "رپورٹ اپنے حصوں میں درآمد ہو گئی۔", noop: "یہی فائل اس رپورٹ میں پہلے سے ہے؛ کچھ نہیں لکھا گیا۔", already: "یہ فائل اس رپورٹ میں پہلے درآمد ہو چکی ہے۔",
    sections: { manpower: "افرادی قوت", equipment: "سامان", work: "کام کی پیش رفت", inspections: "معائنے", materials: "مواد", hse: "حفاظت", constraints: "رکاوٹیں", tomorrow: "کل", photos: "تصاویر", approval: "منظوری", header: "ہیڈر" } as Record<string, string>,
    problems: { NOT_A_DOCUMENT: "فائل نہ Word (docx) ہے نہ PDF۔", UNREADABLE: "فائل نہیں پڑھی جا سکی۔", NOT_A_DAILY_REPORT: "روزانہ رپورٹ کے حصے نہیں ملے۔", NO_DATE: "فائل میں تاریخ نہیں", DATE_UNREADABLE: "تاریخ سمجھ میں نہیں آئی", DAY_MISMATCH: "لکھا ہوا دن تاریخ سے میل نہیں کھاتا", SECTION_NO_TABLE: "پڑھنے کے قابل جدول کے بغیر حصہ", TOO_MANY_ROWS: "حد سے زیادہ قطاریں", ROW_WITHOUT_NAME: "بغیر نام کی قطار میں اعداد", BAD_COUNT: "غلط تعداد", BAD_QUANTITY: "غلط مقدار", ROW_TOTAL_MISMATCH: "قطار کا مجموعہ اس کے جوڑ سے مختلف", TOTAL_MISMATCH: "فائل کا مجموعہ قطاروں کے جوڑ سے مختلف", VARIANCE_MISMATCH: "لکھا گیا فرق مکمل منفی منصوبہ سے مختلف", QUANTITY_UNREADABLE: "مقدار سمجھ میں نہیں آئی", PDF_PHOTOS_NOT_READ: "PDF: اس سے تصاویر نہیں پڑھی جاتیں (تصاویر کے لیے Word فائل استعمال کریں)", PDF_SCANNED: "ایسی PDF جس میں پڑھنے کے قابل متن نہیں (اسکین یا تصویر شدہ صفحہ)، جو ابھی خودکار طور پر نہیں پڑھی جا سکتی۔ Word فائل، یا خود پروگرام سے محفوظ کی گئی PDF اپ لوڈ کریں۔", PDF_ARABIC_TEXT: "عربی PDF: اعداد پڑھے جاتے ہیں، مگر ناموں کے کچھ حروف غلط ترتیب میں آ سکتے ہیں؛ نام دیکھ لیں یا Word فائل استعمال کریں", PHOTO_MISSING: "فائل سے غائب تصویر", TEMPERATURE_OUT_OF_RANGE: "درجۂ حرارت حد سے باہر", ONLY_TOTAL: "صرف مجموعے والی کمپنی: براہِ راست درج", HEADCOUNT_TOO_LARGE: "تعداد معقول سے زیادہ", EQUIPMENT_TOO_MANY: "مشینوں کی تعداد معقول سے زیادہ", MERGED_ROWS: "ایک ہی مشین سے جڑی دو قطاریں جمع ہوئیں", LABOUR_DIFFERS: "لیبر کا حصہ فائل سے مختلف", PHOTO_TYPE: "غیر معاون قسم کی تصویر", PHOTO_TOO_LARGE: "10 MB سے بڑی تصویر", PHOTO_TOO_MANY: "تصاویر کی حد سے زیادہ", CHOICE_INVALID: "غلط انتخاب", ADD_NOT_ALLOWED: "شامل کرنے کے لیے پروجیکٹ مینجمنٹ کی اجازت درکار ہے", NAME_TAKEN: "یہ نام منصوبے میں استعمال ہے" } as Record<string, string>,
  },
};

const toBase64 = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });
const encode = (decision: Decision | RoleDecision) => (decision.action === "map" ? `map:${decision.id}` : decision.action);
const decode = (value: string): Decision | null => (value.startsWith("map:") ? { action: "map", id: value.slice(4) } : value === "add" ? { action: "add" } : value === "skip" ? { action: "skip" } : null);
const typeOf = (file: File) => file.type || (/\.pdf$/i.test(file.name) ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document");

export function DocumentImport({ scope, reportId, ensureReport, onImported, startOpen = false, onClose }: { scope: { tenantId: string; projectId: string }; reportId: string | null; ensureReport?: () => Promise<string | null>; onImported: (reportId: string) => void; startOpen?: boolean; onClose?: () => void }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const locale = language === "en" || language === "ur" ? language : "ar";
  const [open, setOpen] = useState(startOpen);
  const [id, setId] = useState<string | null>(reportId);
  React.useEffect(() => { setId(reportId); }, [reportId]);
  const [file, setFile] = useState<Picked | null>(null);
  const [companyChoices, setCompanyChoices] = useState<Record<string, Decision>>({});
  const [equipmentChoices, setEquipmentChoices] = useState<Record<string, Decision>>({});
  const [roleChoices, setRoleChoices] = useState<Partial<Record<"direct" | "indirect", RoleDecision>>>({});
  const [labourMode, setLabourMode] = useState<"replace" | "keep" | undefined>(undefined);
  const [acceptDate, setAcceptDate] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const upload = useDirectUpload({ ...scope, purpose: "dailyReportDocument" });
  const preview = trpc.siteReports.documentPreview.useMutation();
  const confirm = trpc.siteReports.documentImport.useMutation({
    onSuccess: result => { setNotice(result.noop ? t.noop : t.done); setFile(null); preview.reset(); if (!result.noop && id) onImported(id); },
  });
  type Choices = { companyChoices: Record<string, Decision>; equipmentChoices: Record<string, Decision>; roleChoices: Partial<Record<"direct" | "indirect", RoleDecision>>; labourMode?: "replace" | "keep"; acceptDate: boolean };
  const current: Choices = { companyChoices, equipmentChoices, roleChoices, labourMode, acceptDate };
  const body = (next: Partial<Choices> = {}, picked = file, target = id) => (picked && target ? { ...scope, reportId: target, fileName: picked.name, ...(picked.uploadKey ? { uploadKey: picked.uploadKey } : { fileBase64: picked.base64 }), locale: locale as "ar" | "en" | "ur", ...current, ...next } : null);
  const ask = (next: Partial<Choices> = {}, picked = file, target = id) => { const input = body(next, picked, target); if (input) preview.mutate(input); };
  const choose = async (picked: File | null) => {
    setNotice(null); setLocalError(null); confirm.reset();
    if (!picked) return;
    if (picked.size > MAX_BYTES) { setLocalError(t.tooLarge); return; }
    // a new report not saved yet: its draft is saved first, so the file has a report to go into (the same save as «save the draft»)
    let target = id;
    if (!target && ensureReport) { setSaving(true); try { target = await ensureReport(); } catch { target = null; } finally { setSaving(false); } }
    if (!target) { setLocalError(t.needDraft); return; }
    setId(target);
    let next: Picked;
    try { next = picked.size <= INLINE_BYTES ? { name: picked.name, base64: await toBase64(picked) } : { name: picked.name, uploadKey: await upload.upload(picked, typeOf(picked)) }; }
    catch (error) { setLocalError(error instanceof Error ? error.message : String(error)); return; }
    const fresh: Choices = { companyChoices: {}, equipmentChoices: {}, roleChoices: {}, labourMode: undefined, acceptDate: false };
    setFile(next); setCompanyChoices({}); setEquipmentChoices({}); setRoleChoices({}); setLabourMode(undefined); setAcceptDate(false);
    ask(fresh, next, target);
  };
  const data = preview.data;
  const problem = (item: { code: string; section?: string; row?: number; detail?: string }) => [t.problems[item.code] ?? item.code, item.section ? t.sections[item.section] : null, item.row ? `#${item.row}` : null, item.detail].filter(Boolean).join(" · ");
  if (!open) return <Button type="button" variant="secondary" className="min-h-11" onClick={() => setOpen(true)} data-document-import-open>{t.open}</Button>;
  const choiceSelect = (label: string, value: Decision | RoleDecision | undefined, options: Array<{ id: string; name: string }>, extra: Array<{ value: string; label: string }>, onPick: (decision: Decision) => void) => (
    <Select className="mt-1" aria-label={label} value={value ? encode(value) : "__none"} onValueChange={raw => { const decision = decode(raw); if (decision) onPick(decision); }}
      options={[{ value: "__none", label: t.pick }, ...options.map(option => ({ value: `map:${option.id}`, label: t.mapTo(option.name) })), ...extra]} />
  );
  const box = "space-y-1 rounded-lg border p-2 text-sm";
  return (
    <section className="space-y-3 rounded-xl border bg-card p-3" aria-label={t.title} data-document-import>
      <div className="flex items-start justify-between gap-2">
        <div><h3 className="text-base font-semibold">{t.title}</h3><p className="text-sm text-muted-foreground">{t.hint}</p></div>
        <Button type="button" variant="ghost" className="min-h-11" onClick={() => { setOpen(false); setFile(null); preview.reset(); setNotice(null); onClose?.(); }}>{t.close}</Button>
      </div>
      <FileButton label={t.choose} accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onFile={picked => { void choose(picked); }} />
      {localError && <p role="alert" className="text-sm text-danger-soft-foreground">{localError}</p>}
      {saving && <p role="status" className="text-sm text-muted-foreground">{t.savingDraft}</p>}
      {upload.busy && <p role="status" className="text-sm text-muted-foreground">{t.uploading}{upload.percent !== null ? ` ${upload.percent}%` : ""}</p>}
      {preview.isPending && <p role="status" className="text-sm text-muted-foreground">{t.reading}</p>}
      {preview.error && <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(preview.error, language)}</p>}
      {data && (
        <div className="space-y-3" data-document-preview>
          <p className="text-sm"><span className="text-muted-foreground">{t.fileDate}: </span><bdi>{data.file.dateText ?? t.noDate}</bdi> · <span className="text-muted-foreground">{t.reportDate}: </span><bdi>{data.reportDate}</bdi></p>
          {data.alreadyImported && <p role="note" className="rounded-lg bg-muted p-2 text-sm">{t.already}</p>}
          {!data.dateMatches && (
            <div className="rounded-lg bg-warning-soft p-2 text-sm" data-date-mismatch>
              <p>{t.dateDiffers}</p>
              <label className="mt-1 inline-flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={acceptDate} onChange={event => { setAcceptDate(event.target.checked); ask({ acceptDate: event.target.checked }); }} />{t.acceptDate(data.reportDate)}</label>
            </div>
          )}
          <p className="text-sm">{t.found(data.found.length)}{data.missing.length ? ` · ${t.missing}: ${data.missing.map(key => t.sections[key]).join("، ")}` : ""}</p>
          {data.errors.length > 0 && <div role="alert" className="text-sm text-danger-soft-foreground"><p className="font-semibold">{t.errors}</p><ul className="list-inside list-disc">{data.errors.map((item, index) => <li key={index}>{problem(item)}</li>)}</ul></div>}
          {data.warnings.length > 0 && <div className="text-sm" data-document-warnings><p className="font-semibold">{t.warnings}</p><ul className="list-inside list-disc">{data.warnings.map((item, index) => <li key={index}>{problem(item)}</li>)}</ul></div>}

          <div className={box} data-preview-section="header">
            <p className="font-semibold">{t.header}</p>
            {(["weather", "temperature", "wind", "workHours"] as const).map(key => { const field = data.header[key]; return (
              <p key={key}><span className="text-muted-foreground">{t[key]}: </span>{t.inFile} <bdi>{field.file ?? "—"}</bdi> → {t.toField} <bdi>{field.value === null ? "—" : String(field.value)}</bdi> <span className="text-muted-foreground">({t.rule[field.rule]})</span></p>
            ); })}
            {data.notes.length > 0 && <div><p className="text-muted-foreground">{t.notes}:</p><ul className="list-inside list-disc">{data.notes.map((note, index) => <li key={index}><bdi>{note}</bdi></li>)}</ul></div>}
          </div>

          <div className={box} data-preview-section="manpower">
            <p className="font-semibold">{t.manpower}</p>
            <p>{t.labour[data.manpower.state]}</p>
            {data.manpower.state === "differs" && (
              <div className="flex flex-wrap gap-2">{(["replace", "keep"] as const).map(mode => <Button key={mode} type="button" variant={labourMode === mode ? "primary" : "secondary"} className="min-h-11" aria-pressed={labourMode === mode} onClick={() => { setLabourMode(mode); ask({ labourMode: mode }); }}>{t[mode]}</Button>)}</div>
            )}
            {data.manpower.companies.map(company => (
              <div key={company.key} className="rounded border p-2" data-import-company={company.key}>
                <p><bdi className="font-medium">{company.name}</bdi> · {t.direct} {company.direct} · {t.indirect} {company.indirect}</p>
                {company.match && company.matchedBy !== "choice" ? <p className="text-muted-foreground">{company.matchedBy === "main" ? `${t.main}: ${company.match.name}` : t.matched(company.match.name)}</p> : null}
                {company.problem && <p role="alert" className="text-danger-soft-foreground">{t.problems[company.problem] ?? company.problem}</p>}
                {company.auto && !companyChoices[company.key] ? <p className="text-success-soft-foreground" data-auto-add>{t.autoAdd}</p> : null}
                {(!company.match || company.matchedBy === "choice") && <label className="block text-xs">{t.choice}{choiceSelect(`${t.choice}: ${company.name}`, companyChoices[company.key] ?? (company.decision === "add" ? { action: "add" } : undefined), [], [...(data.canAddToLists ? [{ value: "add", label: t.add }] : []), { value: "skip", label: t.skip }], decision => { const next = { ...companyChoices, [company.key]: decision }; setCompanyChoices(next); ask({ companyChoices: next }); })}</label>}
              </div>
            ))}
            {data.manpower.roles.filter(role => role.needed).map(role => (
              <div key={role.category} className="rounded border p-2" data-import-role={role.category}>
                <p>{t.roleFor(role.category === "direct" ? t.direct : t.indirect)}{role.match && role.decision === "matched" ? `: ${role.match.name}` : ""}</p>
                {role.problem && <p role="alert" className="text-danger-soft-foreground">{t.problems[role.problem] ?? role.problem}</p>}
                {role.auto && !roleChoices[role.category] ? <p className="text-success-soft-foreground" data-auto-add>{t.autoAdd}</p> : null}
                {role.decision !== "matched" && <label className="block text-xs">{t.choice}{choiceSelect(t.roleFor(role.category === "direct" ? t.direct : t.indirect), roleChoices[role.category] ?? (role.decision === "add" ? { action: "add" } : undefined), role.options, data.canAddToLists ? [{ value: "add", label: t.addRole(role.addName) }] : [], decision => { if (decision.action === "skip") return; const next = { ...roleChoices, [role.category]: decision }; setRoleChoices(next); ask({ roleChoices: next }); })}</label>}
              </div>
            ))}
            <p className="text-muted-foreground" data-import-totals>{t.totals(data.manpower.totals.computed.total, data.manpower.totals.file?.total ?? null)}</p>
          </div>

          <div className={box} data-preview-section="equipment">
            <p className="font-semibold">{t.equipment}</p>
            {data.equipment.rows.length === 0 && <p>{t.nothing}</p>}
            {data.equipment.rows.map(row => (
              <div key={row.key} className="rounded border p-2" data-import-machine={row.key}>
                <p><bdi className="font-medium">{row.name}</bdi>{row.capacity ? ` · ${row.capacity}` : ""} · {row.quantity}</p>
                {row.match && row.decision === "matched" && <p className="text-muted-foreground">{t.matched(row.match.name)}</p>}
                {row.problem && <p role="alert" className="text-danger-soft-foreground">{t.problems[row.problem] ?? row.problem}</p>}
                {row.auto && !equipmentChoices[row.key] ? <p className="text-success-soft-foreground" data-auto-add>{t.autoAdd}</p> : null}
                {row.decision !== "matched" && <label className="block text-xs">{t.choice}{choiceSelect(`${t.choice}: ${row.name}`, equipmentChoices[row.key] ?? (row.decision === "add" ? { action: "add" } : undefined), row.candidates, [...(data.canAddToLists ? [{ value: "add", label: t.add }] : []), { value: "skip", label: t.skip }], decision => { const next = { ...equipmentChoices, [row.key]: decision }; setEquipmentChoices(next); ask({ equipmentChoices: next }); })}</label>}
              </div>
            ))}
            <p className="text-muted-foreground">{t.totals(data.equipment.totals.computed, data.equipment.totals.file)}</p>
          </div>

          <div className={box} data-preview-section="work">
            <p className="font-semibold">{t.work}</p>
            {data.work.replaces > 0 && <p className="text-muted-foreground">{t.workReplaces(data.work.replaces)}</p>}
            <ul className="space-y-1">{data.work.lines.map((line, index) => <li key={index} className="rounded border p-2">{line.text ? <bdi className="block font-medium">{line.text}</bdi> : null}{line.description ? <bdi className="block">{line.description}</bdi> : null}{line.planned !== null || line.actual !== null ? ` · ${t.planned} ${line.planned ?? "—"} · ${t.actual} ${line.actual ?? "—"}` : ""}<span className="block text-xs text-muted-foreground">{line.match ? t.cell(line.match.unitNumber, line.match.activity) : t.free}</span></li>)}</ul>
          </div>

          <div className={box} data-preview-section="inspections">
            <p className="font-semibold">{t.inspections}</p>
            <p className="text-muted-foreground">{t.inspectionsNote}</p>
            <ul>{data.inspections.file.map((row, index) => <li key={index}><bdi>{row.label}</bdi>: {t.inFile} {row.submitted ?? "—"}{row.type !== "other" ? ` · ${t.platform} ${data.inspections.platform[row.type].submitted}` : ""}</li>)}</ul>
          </div>

          {([["materials", data.materials, (row: { material: string; quantity: number; unit: string }) => `${row.material} — ${row.quantity} ${row.unit}`], ["hse", data.hse, (row: { description: string }) => row.description], ["constraints", data.constraints, (row: { issue: string }) => row.issue], ["tomorrow", data.tomorrow, (row: { area?: string; activity: string; quantity?: number }) => [row.area, row.activity, row.quantity].filter(value => value !== undefined && value !== null && value !== "").join(" · ")]] as const).map(([key, section, line]) => (
            <div key={key} className={box} data-preview-section={key}>
              <p className="font-semibold">{t[key]} · {t.rows(section.rows.length)}</p>
              {"keptBySpecialist" in section && section.keptBySpecialist && <p className="text-muted-foreground">{t.keptBySpecialist}</p>}
              {section.rows.length === 0 ? <p>{t.nothing}</p> : <ul className="list-inside list-disc">{(section.rows as Array<never>).map((row, index) => <li key={index}><bdi>{(line as (row: never) => string)(row)}</bdi></li>)}</ul>}
            </div>
          ))}

          <div className={box} data-preview-section="photos">
            <p className="font-semibold">{t.photos} · {data.photos.length}</p>
            {data.photos.length === 0 ? <p>{t.nothing}</p> : <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">{data.photos.map(photo => (
              <li key={photo.index} className="space-y-1" data-import-photo>
                {photo.thumbnail ? <img src={photo.thumbnail} alt={photo.caption ?? photo.name} className="aspect-square w-full rounded object-cover" /> : <span className="block text-xs text-muted-foreground"><bdi>{photo.name}</bdi></span>}
                <span className="block text-xs"><bdi>{photo.caption ?? "—"}</bdi></span>
                {photo.skip && <span className="block text-xs text-warning-soft-foreground">{t.photoSkip[photo.skip] ?? photo.skip}</span>}
              </li>
            ))}</ul>}
          </div>

          <div className={box} data-preview-section="approval">
            <p className="font-semibold">{t.approval}</p>
            <p className="text-muted-foreground">{t.approvalNote}</p>
            <ul>{data.approval.map((row, index) => <li key={index}><bdi>{row.role}</bdi>: <bdi>{row.name}</bdi></li>)}</ul>
          </div>

          {data.unresolved > 0 && <p className="text-sm text-danger-soft-foreground">{t.undecided(data.unresolved)}</p>}
          <Button type="button" className="min-h-11 w-full sm:w-auto" disabled={!data.ready || confirm.isPending || preview.isPending} onClick={() => { const input = body(); if (input) confirm.mutate(input); }} data-document-confirm>{confirm.isPending ? t.importing : t.confirm}</Button>
        </div>
      )}
      {confirm.error && <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(confirm.error, language)}</p>}
      {notice && <p role="status" className="text-sm text-success-soft-foreground">{notice}</p>}
    </section>
  );
}
