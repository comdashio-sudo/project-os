// D126-ZERO (owner's order 2026-12-21): the Zero Data Entry trial screen. The person chooses their own site daily report (Word or PDF); the server reads it
// in memory and this screen shows what it holds and what does not add up (server/zeroDataEntry.ts). Nothing is saved in DASHIO: no report, no project, no
// file kept, so there is nothing to delete; the person's file stays on their device. The first file read without errors starts the 30-minute trial on the
// server's clock; when it ends the screen locks. Export (Excel) opens only once the product is paid, as the server checks; there is no automatic charge.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { documentChecks, verdictOf, type DocumentCheck, type UncheckedCheck } from "@shared/documentChecks";
import { moneyOf } from "@shared/moneyText";
import { STORE_CONTACT } from "@/components/store/contact";
import { formatAmount } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { LanguageToggle } from "@/components/LanguageToggle";

// the owner's approved launch price (2026-12-21 20:15 UTC, «اعتمد الأسعار»): the document employee, Zero Data Entry with the Autopilot, per company per month, before VAT
const ZDE_MONTHLY_SAR = 99;
import { pickLanguage } from "@/lib/language";
import "./zeroDataEntryLive.css";
import { trpc } from "@/lib/trpc";
import { Button, FileButton, PageIntro, TableScroll } from "@/components/ds";

const MAX_BYTES = 3 * 1024 * 1024;
const toBase64 = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });
// the trial is a week (owner 2026-12-22): over an hour left reads as days and hours (a zero part left out, Arabic counted forms: يوم، يومان، أيام، يومًا),
// the last hour as minutes and seconds
const arCount = (n: number, [one, two, few, many]: readonly [string, string, string, string]) => n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;
const LEFT_PARTS = {
  ar: { day: (n: number) => arCount(n, ["يوم واحد", "يومان", "أيام", "يومًا"]), hour: (n: number) => arCount(n, ["ساعة واحدة", "ساعتان", "ساعات", "ساعة"]), and: " و" },
  en: { day: (n: number) => `${n} ${n === 1 ? "day" : "days"}`, hour: (n: number) => `${n} ${n === 1 ? "hour" : "hours"}`, and: ", " },
  ur: { day: (n: number) => `${n} دن`, hour: (n: number) => `${n} گھنٹے`, and: "، " },
} as const;
const clock = (ms: number, language: string = "ar") => {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 3600) return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const words = LEFT_PARTS[language === "en" ? "en" : language === "ur" ? "ur" : "ar"];
  const days = Math.floor(s / 86400), hours = Math.floor((s % 86400) / 3600);
  return [days ? words.day(days) : "", hours ? words.hour(hours) : ""].filter(Boolean).join(words.and);
};

const text = {
  ar: {
    title: "موظف المستندات يقرأ ملفك ويطابقه", lede: "سلّمه تقريرًا يوميًا أو فاتورة أو مستخلصًا أو طلب فحص (وورد أو PDF)، فيضع كل رقم في مكانه ويريك ما لا يطابق.",
    eyebrow: "موظف المستندات في ورديته", stageTitle: "سلّم الملف في ثلاث خطوات", step1: "اختر الملف من جهازك", step2: "اطلب القراءة", step3: "راجع النتيجة على اللوح أدناه", boardTitle: "ما قرأه موظف المستندات", kpiFound: "مقروء", kpiReview: "يحتاج نظرتك", kpiChecks: "فحص لا يطابق",
    privacy: "لا يُحفظ ملفك ولا بياناته في DASHIO. يُقرأ الملف للعرض فقط، ويبقى عندك.", choose: "اختيار الملف", reading: "جارٍ قراءة الملف…", pickFirst: "لم تختر ملفًا بعد.", identityLink: "أكمل خطوة رقم الجوال", received: (name: string, size: string) => `تم استلام الملف: ${name} (${size})`, readBtn: "اقرأ الملف وأظهر النتيجة", rereadBtn: "اقرأ الملف مرة أخرى", readDone: (kind: string, found: string, review: number) => `تمت القراءة: ${kind}، ${found}${review ? `، و${review} تحتاج مراجعة` : ""}. النتيجة أدناه.`, readFailed: "لم تكتمل القراءة:", sectionsFound: (n: number) => `وُجد ${n} من الأقسام`, fieldsFound: (n: number) => `قُرئ ${n} من الحقول`, tooLarge: "الملف أكبر من 3 ميجابايت.",
    trialNone: "تبدأ التجربة (أسبوع، حتى 25 ملفاً) عند أول نتيجة ناجحة لملفك.", trialRunning: (left: string) => `التجربة جارية: بقي ${left}`, filesLeft: (n: number) => n === 1 ? "، وملف واحد" : n === 2 ? "، وملفان" : n <= 10 ? `، و${n} ملفات` : `، و${n} ملفاً`, trialEnded: "انتهت تجربتك. لم يُخصم أي مبلغ. التصدير يُفتح بعد تأكيد الدفع.", paid: "الخطة مفعّلة: التصدير متاح.",
    exportBtn: "تصدير Excel", exportLocked: "التصدير إلى Excel يُفتح بعد الاشتراك وتأكيد الدفع.", price: (sar: number) => `بعد التجربة: ${sar} ريالًا للشركة شهريًا قبل ضريبة القيمة المضافة 15%.`, sections: { manpower: "القوى العاملة", equipment: "المعدات", work: "الإنجاز اليومي" },
    company: "الشركة", direct: "مباشرة", indirect: "غير مباشرة", total: "الإجمالي", name: "المعدة", quantity: "العدد", activity: "البند", unit: "الوحدة", planned: "المخطط", actual: "المنفذ", variance: "الفرق",
    fileSays: (stated: number, computed: number) => `الملف يقول ${stated}، والصفوف مجموعها ${computed}.`, problems: "ملاحظات الفحص", none: "لا ملاحظات.", photos: (n: number) => `صور في الملف: ${n} (لا تُعرض في التجربة).`,
    errors: { PROJECT_OS_ZDE_TRIAL_UNAVAILABLE: "التجربة غير متاحة الآن.", PROJECT_OS_ZDE_TRIAL_ENDED: "انتهت تجربتك. لم يُخصم أي مبلغ.", PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT: "التصدير يحتاج تأكيد الدفع.", PROJECT_OS_ZDE_FILE_TOO_LARGE: "الملف أكبر من 3 ميجابايت.", PROJECT_OS_ZDE_FILE_EMPTY: "الملف فارغ.", PDF_SCANNED: "ملف PDF بلا نص مقروء (صفحة ممسوحة). ارفع ملف وورد أو PDF محفوظًا من البرنامج.", NOT_A_DAILY_REPORT: "لم يُعثر على أقسام تقرير يومي.", NOT_A_DOCUMENT: "الملف ليس وورد ولا PDF.", UNREADABLE: "تعذّرت قراءة الملف.", TOTAL_MISMATCH: "إجمالي الملف يخالف مجموع صفوفه", ROW_TOTAL_MISMATCH: "إجمالي صف يخالف مجموعه", VARIANCE_MISMATCH: "الفرق المكتوب يخالف المنفذ ناقص المخطط", PDF_ARABIC_TEXT: "PDF عربي: راجع الأسماء", other: "تعذّر إكمال الطلب." } as Record<string, string>,
  },
  en: {
    title: "The document employee reads your file and checks it", lede: "Give it a report, invoice, claim or inspection request (Word or PDF). It places every figure and flags any mismatch.",
    eyebrow: "Document employee on shift", stageTitle: "Hand over the file in three steps", step1: "Choose the file from your device", step2: "Ask for the reading", step3: "Check the result on the board below", boardTitle: "What the document employee read", kpiFound: "read", kpiReview: "need your look", kpiChecks: "checks that differ",
    privacy: "Your file and its data are not saved in DASHIO. The file is read for display only and stays with you.", choose: "Choose the file", reading: "Reading the file…", pickFirst: "No file chosen yet.", identityLink: "Complete the mobile number step", received: (name: string, size: string) => `File received: ${name} (${size})`, readBtn: "Read the file and show the result", rereadBtn: "Read the file again", readDone: (kind: string, found: string, review: number) => `Read: ${kind}, ${found}${review ? `, ${review} to check` : ""}. The result is below.`, readFailed: "The file wasn't read:", sectionsFound: (n: number) => `${n} sections found`, fieldsFound: (n: number) => `${n} fields read`, tooLarge: "The file is larger than 3 MB.",
    trialNone: "The one-week trial, for up to 25 files, starts at your file's first successful result.", trialRunning: (left: string) => `Trial running: ${left} left`, filesLeft: (n: number) => ` and ${n} ${n === 1 ? "file" : "files"}`, trialEnded: "Your trial has ended. Nothing was charged. Export opens once payment is confirmed.", paid: "Plan active: export is open.",
    exportBtn: "Export Excel", exportLocked: "Export to Excel opens once you subscribe and the payment is confirmed.", price: (sar: number) => `After the trial: SAR ${sar} per company per month before 15% VAT.`, sections: { manpower: "Manpower", equipment: "Equipment", work: "Daily progress" },
    company: "Company", direct: "Direct", indirect: "Indirect", total: "Total", name: "Machine", quantity: "Qty", activity: "Activity", unit: "Unit", planned: "Planned", actual: "Done", variance: "Variance",
    fileSays: (stated: number, computed: number) => `The file says ${stated}, and its rows add up to ${computed}.`, problems: "Check results", none: "No findings.", photos: (n: number) => `Photos in the file: ${n} (not shown in the trial).`,
    errors: { PROJECT_OS_ZDE_TRIAL_UNAVAILABLE: "The trial isn't available right now.", PROJECT_OS_ZDE_TRIAL_ENDED: "Your trial has ended. Nothing was charged.", PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT: "Export needs a confirmed payment.", PROJECT_OS_ZDE_FILE_TOO_LARGE: "The file is larger than 3 MB.", PROJECT_OS_ZDE_FILE_EMPTY: "The file is empty.", PDF_SCANNED: "A PDF with no readable text (a scanned page). Upload the Word file or a PDF saved from the program.", NOT_A_DAILY_REPORT: "No daily report sections were found.", NOT_A_DOCUMENT: "The file is neither Word nor PDF.", UNREADABLE: "The file could not be read.", TOTAL_MISMATCH: "The file's total differs from its rows", ROW_TOTAL_MISMATCH: "A row's total differs from its sum", VARIANCE_MISMATCH: "The variance differs from done minus planned", PDF_ARABIC_TEXT: "Arabic PDF: check the names", other: "The request could not be completed." } as Record<string, string>,
  },
  ur: {
    title: "دستاویزات کا ملازم آپ کی فائل پڑھ کر جانچتا ہے", lede: "رپورٹ، انوائس، بل یا معائنے کی درخواست دیں (Word یا PDF)۔ یہ ہر عدد جگہ پر رکھتا اور ہر فرق دکھاتا ہے۔",
    eyebrow: "دستاویزات کا ملازم ڈیوٹی پر", stageTitle: "تین مراحل میں فائل دیں", step1: "اپنے آلے سے فائل منتخب کریں", step2: "پڑھنے کو کہیں", step3: "نیچے بورڈ پر نتیجہ دیکھیں", boardTitle: "دستاویزات کے ملازم نے کیا پڑھا", kpiFound: "پڑھے گئے", kpiReview: "آپ کی نظر درکار", kpiChecks: "میل نہ کھانے والی جانچ",
    privacy: "آپ کی فائل اور اس کا ڈیٹا DASHIO میں محفوظ نہیں ہوتا۔ فائل صرف دکھانے کے لیے پڑھی جاتی ہے اور آپ کے پاس رہتی ہے۔", choose: "فائل منتخب کریں", reading: "فائل پڑھی جا رہی ہے…", pickFirst: "ابھی کوئی فائل منتخب نہیں کی۔", identityLink: "موبائل نمبر کا مرحلہ مکمل کریں", received: (name: string, size: string) => `فائل موصول ہو گئی: ${name} (${size})`, readBtn: "فائل پڑھیں اور نتیجہ دکھائیں", rereadBtn: "فائل دوبارہ پڑھیں", readDone: (kind: string, found: string, review: number) => `پڑھ لی گئی: ${kind}، ${found}${review ? `، ${review} دیکھنے کے لیے` : ""}۔ نتیجہ نیچے ہے۔`, readFailed: "فائل نہیں پڑھی گئی:", sectionsFound: (n: number) => `${n} حصے ملے`, fieldsFound: (n: number) => `${n} خانے پڑھے گئے`, tooLarge: "فائل 3 MB سے بڑی ہے۔",
    trialNone: "ایک ہفتے کی آزمائش، 25 فائلوں تک، آپ کی فائل کے پہلے کامیاب نتیجے پر شروع ہوتی ہے۔", trialRunning: (left: string) => `آزمائش جاری: ${left} باقی`, filesLeft: (n: number) => ` اور ${n} فائلیں`, trialEnded: "آپ کی آزمائش ختم ہو گئی۔ کچھ وصول نہیں ہوا۔ ادائیگی کی تصدیق کے بعد ایکسپورٹ کھلتا ہے۔", paid: "پلان فعال: ایکسپورٹ کھلا ہے۔",
    exportBtn: "Excel ایکسپورٹ", exportLocked: "ادائیگی کی تصدیق تک ایکسپورٹ بند ہے۔", price: (sar: number) => `آزمائش کے بعد: فی کمپنی ماہانہ ${sar} ریال، 15% ویلیو ایڈڈ ٹیکس سے پہلے۔`, sections: { manpower: "افرادی قوت", equipment: "مشینیں", work: "روزانہ پیش رفت" },
    company: "کمپنی", direct: "براہِ راست", indirect: "بالواسطہ", total: "کل", name: "مشین", quantity: "تعداد", activity: "سرگرمی", unit: "اکائی", planned: "منصوبہ", actual: "مکمل", variance: "فرق",
    fileSays: (stated: number, computed: number) => `فائل ${stated} کہتی ہے، اور قطاروں کا جوڑ ${computed} ہے۔`, problems: "جانچ کے نتائج", none: "کوئی نتیجہ نہیں۔", photos: (n: number) => `فائل میں تصاویر: ${n} (آزمائش میں نہیں دکھائی جاتیں)۔`,
    errors: { PROJECT_OS_ZDE_TRIAL_UNAVAILABLE: "آزمائش ابھی دستیاب نہیں۔", PROJECT_OS_ZDE_TRIAL_ENDED: "آپ کی آزمائش ختم ہو گئی۔ کچھ وصول نہیں ہوا۔", PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT: "ایکسپورٹ کے لیے ادائیگی کی تصدیق درکار ہے۔", PROJECT_OS_ZDE_FILE_TOO_LARGE: "فائل 3 MB سے بڑی ہے۔", PROJECT_OS_ZDE_FILE_EMPTY: "فائل خالی ہے۔", PDF_SCANNED: "ایسی PDF جس میں پڑھنے کے قابل متن نہیں (اسکین شدہ صفحہ)۔ Word فائل یا پروگرام سے محفوظ PDF اپ لوڈ کریں۔", NOT_A_DAILY_REPORT: "روزانہ رپورٹ کے حصے نہیں ملے۔", NOT_A_DOCUMENT: "فائل نہ Word ہے نہ PDF۔", UNREADABLE: "فائل نہیں پڑھی جا سکی۔", TOTAL_MISMATCH: "فائل کا مجموعہ قطاروں سے مختلف", ROW_TOTAL_MISMATCH: "قطار کا مجموعہ اس کے جوڑ سے مختلف", VARIANCE_MISMATCH: "فرق مکمل منفی منصوبہ سے مختلف", PDF_ARABIC_TEXT: "عربی PDF: نام دیکھ لیں", other: "درخواست مکمل نہیں ہو سکی۔" } as Record<string, string>,
  },
};

// D126-ZERO: the four construction documents, their fields and how sure each reading is (server/constructionDocument.ts)
const DOC = {
  ar: {
    kinds: { dailyReport: "تقرير موقع يومي", inspectionRequest: "طلب فحص أعمال (WIR)", invoice: "فاتورة ضريبية", paymentClaim: "مستخلص", unknown: "نوع غير معروف" } as Record<string, string>,
    notRecognised: "لم نتعرّف على نوع الوثيقة. المدعوم الآن: التقرير اليومي وطلب الفحص والفاتورة والمستخلص.",
    fieldsTitle: "الحقول المستخرجة", field: "الحقل", value: "القيمة", confidence: "الثقة", why: "سبب المراجعة", checksTitle: "فحص الحساب", ok: "يطابق", differs: "لا يطابق",
    inDoc: { invoice: "في الفاتورة", paymentClaim: "في المستخلص", inspectionRequest: "في الطلب" } as Record<string, string>,
    said: (computed: string, stated: string, where: string, gap: string | null) => ["المحسوب ", computed, ` والمكتوب ${where} `, stated, ...(gap ? ["، والفرق ", gap] : [])],
    lead: (bad: number, review: number, where: string) => bad ? `${bad === 1 ? "وجدنا خطأً واحداً" : bad === 2 ? "وجدنا خطأين" : `وجدنا ${bad} أخطاء`} في الحساب ${where}. راجِعها قبل أن تدفع أو تسجّلها.` : review ? `الحساب ${where} يطابق، و${review === 1 ? "حقل واحد يحتاج" : `${review} حقول تحتاج`} نظرتك.` : `كل الحساب ${where} يطابق، وكل الحقول مقروءة.`,
    needsReview: (n: number) => (n === 1 ? "حقل واحد يحتاج مراجعة، وهو مميّز في الجدول." : n ? `${n} حقول تحتاج مراجعة، وهي مميّزة في الجدول.` : "كل الحقول مقروءة بثقة عالية."), reviewMark: "راجِع",
    levels: { high: "عالية", medium: "متوسطة", low: "منخفضة" } as Record<string, string>,
    unverified: (names: string) => `لم أستطع التحقق من الحساب بعد${names ? `: لم أقرأ ${names}` : ""}. أدخل ما هو مكتوب في ملفك لأتحقق منه، ولن أقول «يطابق» قبل ذلك.`,
    noArithmetic: (n: number) => `قرأت ${n === 1 ? "حقلاً واحداً" : n === 2 ? "حقلين" : `${n} حقول`}. هذا النوع من المستندات لا حساب فيه لأتحقق منه.`,
    fillTitle: "أدخل ما لم أستطع قراءته", fillHint: "كما هو مكتوب في ملفك", fillCheck: "تحقّق", filledNote: "تحققت بالأرقام التي أدخلتها أنت.",
    uncheckedWhy: { MISSING_FIELDS: "لم أقرأ رقماً يحتاجه هذا الفحص", PART_MISSING: "المجموع لا يُغلق، ولم أجد في الملف جزءاً منه (مثل استرداد الدفعة المقدمة)، فلا أعرف إن كان خطأ أم سطراً لم أره", BASIS_UNCLEAR: "لم أعرف على أي مبلغ حُسبت الضريبة" } as Record<string, string>,
    notDone: "لم يُنفَّذ", source: "مكانه في الملف", row: (n: number) => `السطر ${n}`,
    nextTitle: "الخطوة التالية", subscribe: "اشترك أو اسألنا", subscribeNote: (handle: string) => `الدفع الإلكتروني لم يُربط بعد: راسلنا على ${handle} لنفعّل اشتراكك.`, backToProduct: "العودة إلى صفحة موظف المستندات",
    summaryTitle: "أسطر المستخلص", toDate: "حتى تاريخه", previous: "السابق", thisPeriod: "هذه الفترة", lineWrong: (computed: string) => `الصحيح ${computed}`,
    reasons: { MISSING: "لم أعثر عليه في الملف؛ إن كان مكتوباً فأدخله", UNREADABLE: "وجدت اسمه ولم أستطع قراءة قيمته؛ أدخلها كما هي مكتوبة", LABEL_LOOSE: "طابِق هذه القيمة مع ملفك: اسم الحقل في الـPDF غير واضح، والحساب لا يؤكدها", NOT_A_NUMBER: "ليس رقمًا", NOT_A_DATE: "ليس تاريخًا", BAD_VAT_NUMBER: "الرقم الضريبي ليس 15 رقمًا يبدأ وينتهي بـ3", CHECK_FAILED: "لا يطابق الحساب", VAT_NUMBER_UNSURE: "تأكد أنه رقم البائع: وجدناه بجانب كلمة الضريبة بلا عنوان واضح، أو في الملف أكثر من رقم ضريبي" } as Record<string, string>,
    checks: { VAT_NUMBER: "الرقم الضريبي 15 رقماً يبدأ وينتهي بـ3", LINE_AMOUNT: "الكمية × السعر = المبلغ في كل سطر", INVOICE_LINES: "مجموع الأسطر = المبلغ قبل الضريبة", CLAIM_LINE_PERIOD: "حتى تاريخه − السابق = هذه الفترة في السطر", CLAIM_LINES_PERIOD: "حتى تاريخه − السابق = هذه الفترة في كل سطر", CLAIM_COLUMN_PREVIOUS: "مجموع عمود السابق = صف الإجمالي", CLAIM_COLUMN_THIS_PERIOD: "مجموع عمود هذه الفترة = صف الإجمالي", CLAIM_COLUMN_TO_DATE: "مجموع عمود حتى تاريخه = صف الإجمالي", CLAIM_TABLE_TOTAL: "صف الإجمالي = الرقم المكتوب خارج الجدول", CLAIM_VAT: "ضريبة المستخلص 15%", CLAIM_TOTAL_DUE: "الصافي + الضريبة = الإجمالي المستحق", CLAIM_ITEM_AMOUNT: "الكمية × السعر = المبلغ في البند", CLAIM_ITEM_TO_DATE: "السابق + الحالي = حتى تاريخه في البند", CLAIM_ITEMS: "أسطر البنود", INVOICE_TOTAL: "المبلغ قبل الضريبة + الضريبة = الإجمالي", VAT_15: "الضريبة 15%", CLAIM_THIS_PERIOD: "حتى تاريخه − السابق = الحالي", CLAIM_RETENTION: "المحتجزات = النسبة × الحالي", CLAIM_NET: "الحالي − المحتجزات = الصافي", CLAIM_OVER_CONTRACT: "المنفذ حتى تاريخه أكبر من قيمة العقد", ARITHMETIC_VARIANCE: "إجمالي الغلاف = مجموع الأسطر" } as Record<string, string>,
    fields: { advanceRecovery: "استرداد الدفعة المقدمة", claimVat: "ضريبة القيمة المضافة", totalDue: "الإجمالي المستحق", requestNo: "رقم الطلب", date: "التاريخ", project: "المشروع", contractor: "المقاول", location: "الموقع", activity: "الأعمال", inspectionDate: "موعد الفحص", result: "النتيجة", invoiceNo: "رقم الفاتورة", seller: "المورد", vatNumber: "الرقم الضريبي", subtotal: "قبل الضريبة", vat: "الضريبة", total: "الإجمالي", claimNo: "رقم المستخلص", period: "الفترة", contractValue: "قيمة العقد", toDate: "المنفذ حتى تاريخه", previous: "السابق", thisPeriod: "الحالي", retentionPct: "نسبة المحتجزات", retention: "المحتجزات", net: "الصافي" } as Record<string, string>,
    namesLine: "ملف PDF عربي: الأرقام مقروءة، وقد تأتي بعض حروف الأسماء بترتيب خاطئ، فالأسماء مميّزة للمراجعة.",
    linesTitle: "أسطر البنود", item: "البند", description: "الوصف", unit: "الوحدة", place: "الموقع", qty: "الكمية الحالية", rate: "سعر الوحدة", amount: "المبلغ",
    lineReasons: { LINE_AMOUNT: "الكمية × السعر لا تساوي المبلغ", LINE_TO_DATE: "السابق + الحالي لا يساوي حتى تاريخه", NO_QUANTITY: "لا كمية", NO_RATE: "لا سعر" } as Record<string, string>,
    moneyBtn: "Excel لـ TASLEEM Money", moneyNote: "ملف بقالب TASLEEM Money نفسه، لمراجعة المستخلص مقابل جدول الكميات والاعتمادات.",
  },
  en: {
    kinds: { dailyReport: "Site daily report", inspectionRequest: "Work inspection request (WIR)", invoice: "Tax invoice", paymentClaim: "Payment claim", unknown: "Unknown type" } as Record<string, string>,
    notRecognised: "We couldn't tell what kind of document this is. Supported now: daily report, inspection request, invoice and payment claim.",
    fieldsTitle: "Fields read", field: "Field", value: "Value", confidence: "Confidence", why: "Why to check", checksTitle: "Arithmetic checks", ok: "Matches", differs: "Differs",
    inDoc: { invoice: "on the invoice", paymentClaim: "on the claim", inspectionRequest: "on the request" } as Record<string, string>,
    said: (computed: string, stated: string, where: string, gap: string | null) => ["We count ", computed, ` and ${where} it says `, stated, ...(gap ? [", a difference of ", gap] : [])],
    lead: (bad: number, review: number, where: string) => bad ? `We found ${bad === 1 ? "one error" : `${bad} errors`} in the arithmetic ${where}. Check before you pay or record it.` : review ? `The arithmetic ${where} matches; ${review === 1 ? "1 field needs" : `${review} fields need`} your look.` : `All the arithmetic ${where} matches, and every field was read.`,
    needsReview: (n: number) => (n === 1 ? "1 field needs a look; it is marked in the table." : n ? `${n} fields need a look; they are marked in the table.` : "Every field was read with high confidence."), reviewMark: "Check",
    levels: { high: "High", medium: "Medium", low: "Low" } as Record<string, string>,
    unverified: (names: string) => `I couldn't check the arithmetic yet${names ? `: I didn't read ${names}` : ""}. Enter what your file says and I'll check it; I won't say «matches» before that.`,
    noArithmetic: (n: number) => `I read ${n} ${n === 1 ? "field" : "fields"}. This kind of document has no arithmetic to check.`,
    fillTitle: "Enter what I couldn't read", fillHint: "as written in your file", fillCheck: "Check", filledNote: "Checked with the figures you entered.",
    uncheckedWhy: { MISSING_FIELDS: "A figure this check needs was not read", PART_MISSING: "The sum doesn't close and part of it (such as advance recovery) wasn't found, so I can't tell an error from a line I didn't see", BASIS_UNCLEAR: "I couldn't tell what amount the VAT was worked out on" } as Record<string, string>,
    notDone: "Not done", source: "Where it is in the file", row: (n: number) => `Line ${n}`,
    nextTitle: "Next step", subscribe: "Subscribe or ask us", subscribeNote: (handle: string) => `Online payment isn't linked yet: message us at ${handle} and we'll start your plan.`, backToProduct: "Back to the document employee's page",
    summaryTitle: "Claim lines", toDate: "To date", previous: "Previous", thisPeriod: "This period", lineWrong: (computed: string) => `should be ${computed}`,
    reasons: { MISSING: "I didn't find it in the file; if it is written there, enter it", UNREADABLE: "I found its name but couldn't read its value; enter it as written", LABEL_LOOSE: "Compare this value with your file: the field's name is unclear in the PDF and no check confirms it", NOT_A_NUMBER: "Not a number", NOT_A_DATE: "Not a date", BAD_VAT_NUMBER: "The VAT number is not 15 digits starting and ending with 3", CHECK_FAILED: "Doesn't match the arithmetic", VAT_NUMBER_UNSURE: "Check it is the seller's: it sat beside a tax word with no clear label, or the file holds more than one VAT number" } as Record<string, string>,
    checks: { VAT_NUMBER: "The VAT number is 15 digits from 3 to 3", LINE_AMOUNT: "Quantity × price = amount on each line", INVOICE_LINES: "The lines add up to the amount before VAT", CLAIM_LINE_PERIOD: "To date − previous = this period on the line", CLAIM_LINES_PERIOD: "To date − previous = this period on every line", CLAIM_COLUMN_PREVIOUS: "The previous column adds up to the total row", CLAIM_COLUMN_THIS_PERIOD: "The this-period column adds up to the total row", CLAIM_COLUMN_TO_DATE: "The to-date column adds up to the total row", CLAIM_TABLE_TOTAL: "The total row = the figure written outside the table", CLAIM_VAT: "The claim's VAT is 15%", CLAIM_TOTAL_DUE: "Net + VAT = total due", CLAIM_ITEM_AMOUNT: "Quantity × rate = amount on the item", CLAIM_ITEM_TO_DATE: "Previous + this period = to date on the item", CLAIM_ITEMS: "Item lines", INVOICE_TOTAL: "Before VAT + VAT = total", VAT_15: "VAT is 15%", CLAIM_THIS_PERIOD: "To date − previous = this period", CLAIM_RETENTION: "Retention = rate × this period", CLAIM_NET: "This period − retention = net", CLAIM_OVER_CONTRACT: "Work to date is above the contract value", ARITHMETIC_VARIANCE: "Cover gross = sum of the lines" } as Record<string, string>,
    fields: { advanceRecovery: "Advance recovery", claimVat: "VAT", totalDue: "Total due", requestNo: "Request no.", date: "Date", project: "Project", contractor: "Contractor", location: "Location", activity: "Work", inspectionDate: "Inspection date", result: "Result", invoiceNo: "Invoice no.", seller: "Seller", vatNumber: "VAT number", subtotal: "Before VAT", vat: "VAT", total: "Total", claimNo: "Claim no.", period: "Period", contractValue: "Contract value", toDate: "Work to date", previous: "Previous", thisPeriod: "This period", retentionPct: "Retention rate", retention: "Retention", net: "Net" } as Record<string, string>,
    namesLine: "An Arabic PDF: the figures are read, but some letters of names may come out of order, so the names are marked for a look.",
    linesTitle: "Item lines", item: "Item", description: "Description", unit: "Unit", place: "Location", qty: "Qty this period", rate: "Rate", amount: "Amount",
    lineReasons: { LINE_AMOUNT: "Quantity × rate is not the amount", LINE_TO_DATE: "Previous + this period is not the to-date quantity", NO_QUANTITY: "No quantity", NO_RATE: "No rate" } as Record<string, string>,
    moneyBtn: "Excel for TASLEEM Money", moneyNote: "A file in TASLEEM Money's own template, to review the claim against the bill of quantities and the approvals.",
  },
  ur: {
    kinds: { dailyReport: "سائٹ کی روزانہ رپورٹ", inspectionRequest: "کام کے معائنے کی درخواست (WIR)", invoice: "ٹیکس انوائس", paymentClaim: "ادائیگی کا کلیم", unknown: "نامعلوم قسم" } as Record<string, string>,
    notRecognised: "ہم دستاویز کی قسم نہیں پہچان سکے۔ ابھی معاون: روزانہ رپورٹ، معائنے کی درخواست، انوائس اور ادائیگی کا کلیم۔",
    fieldsTitle: "پڑھے گئے خانے", field: "خانہ", value: "قدر", confidence: "اعتماد", why: "دیکھنے کی وجہ", checksTitle: "حساب کی جانچ", ok: "میل کھاتا ہے", differs: "مختلف",
    inDoc: { invoice: "انوائس میں", paymentClaim: "کلیم میں", inspectionRequest: "درخواست میں" } as Record<string, string>,
    said: (computed: string, stated: string, where: string, gap: string | null) => ["حساب ", computed, ` اور ${where} لکھا `, stated, ...(gap ? ["، فرق ", gap] : [])],
    lead: (bad: number, review: number, where: string) => bad ? `${where} حساب میں ${bad} ${bad === 1 ? "غلطی" : "غلطیاں"} ملیں۔ ادائیگی یا اندراج سے پہلے دیکھ لیں۔` : review ? `${where} حساب درست ہے؛ ${review} خانوں کو دیکھنا ہے۔` : `${where} سارا حساب درست ہے، اور ہر خانہ پڑھا گیا۔`,
    needsReview: (n: number) => (n ? `${n} خانوں کو دیکھنا ہے؛ وہ جدول میں نشان زد ہیں۔` : "ہر خانہ زیادہ اعتماد سے پڑھا گیا۔"), reviewMark: "دیکھیں",
    levels: { high: "زیادہ", medium: "درمیانہ", low: "کم" } as Record<string, string>,
    unverified: (names: string) => `میں ابھی حساب نہیں جانچ سکا${names ? `: میں نے ${names} نہیں پڑھا` : ""}۔ اپنی فائل میں لکھا ہوا درج کریں تو میں جانچوں گا؛ اس سے پہلے «میل کھاتا ہے» نہیں کہوں گا۔`,
    noArithmetic: (n: number) => `میں نے ${n} خانے پڑھے۔ اس قسم کی دستاویز میں جانچنے کو حساب نہیں۔`,
    fillTitle: "جو میں نہیں پڑھ سکا وہ درج کریں", fillHint: "جیسا آپ کی فائل میں لکھا ہے", fillCheck: "جانچیں", filledNote: "آپ کے درج کیے اعداد سے جانچا گیا۔",
    uncheckedWhy: { MISSING_FIELDS: "اس جانچ کا ایک عدد نہیں پڑھا گیا", PART_MISSING: "جوڑ پورا نہیں اور اس کا ایک حصہ (جیسے پیشگی رقم کی واپسی) فائل میں نہیں ملا", BASIS_UNCLEAR: "معلوم نہیں ہوا کہ VAT کس رقم پر لگا" } as Record<string, string>,
    notDone: "نہیں ہوئی", source: "فائل میں اس کی جگہ", row: (n: number) => `سطر ${n}`,
    nextTitle: "اگلا قدم", subscribe: "سبسکرائب کریں یا پوچھیں", subscribeNote: (handle: string) => `آن لائن ادائیگی ابھی منسلک نہیں: ${handle} پر پیغام بھیجیں، ہم آپ کا پلان شروع کریں گے۔`, backToProduct: "دستاویزات کے ملازم کے صفحے پر واپس",
    summaryTitle: "کلیم کی سطریں", toDate: "اب تک", previous: "پچھلا", thisPeriod: "اس مدت", lineWrong: (computed: string) => `درست ${computed}`,
    reasons: { MISSING: "فائل میں نہیں ملا؛ اگر لکھا ہے تو درج کریں", UNREADABLE: "نام ملا مگر قدر نہیں پڑھی جا سکی؛ جیسی لکھی ہے درج کریں", LABEL_LOOSE: "یہ قدر اپنی فائل سے ملا لیں: PDF میں خانے کا نام واضح نہیں اور حساب اس کی تصدیق نہیں کرتا", NOT_A_NUMBER: "عدد نہیں", NOT_A_DATE: "تاریخ نہیں", BAD_VAT_NUMBER: "VAT نمبر 15 ہندسوں کا نہیں جو 3 سے شروع اور ختم ہو", CHECK_FAILED: "حساب سے میل نہیں کھاتا", VAT_NUMBER_UNSURE: "تصدیق کریں کہ یہ بیچنے والے کا نمبر ہے: یہ واضح عنوان کے بغیر ٹیکس کے لفظ کے ساتھ ملا، یا فائل میں ایک سے زیادہ ٹیکس نمبر ہیں" } as Record<string, string>,
    checks: { VAT_NUMBER: "VAT نمبر 15 ہندسوں کا، 3 سے 3 تک", LINE_AMOUNT: "ہر سطر میں مقدار × قیمت = رقم", INVOICE_LINES: "سطروں کا جوڑ = VAT سے پہلے", CLAIM_LINE_PERIOD: "سطر میں اب تک − پچھلا = اس مدت", CLAIM_LINES_PERIOD: "ہر سطر میں اب تک − پچھلا = اس مدت", CLAIM_COLUMN_PREVIOUS: "پچھلا کالم = کل کی سطر", CLAIM_COLUMN_THIS_PERIOD: "اس مدت کا کالم = کل کی سطر", CLAIM_COLUMN_TO_DATE: "اب تک کا کالم = کل کی سطر", CLAIM_TABLE_TOTAL: "کل کی سطر = جدول سے باہر لکھا عدد", CLAIM_VAT: "کلیم کا VAT 15%", CLAIM_TOTAL_DUE: "خالص + VAT = کل واجب", CLAIM_ITEM_AMOUNT: "آئٹم میں مقدار × قیمت = رقم", CLAIM_ITEM_TO_DATE: "آئٹم میں پچھلا + موجودہ = اب تک", CLAIM_ITEMS: "آئٹم کی سطریں", INVOICE_TOTAL: "VAT سے پہلے + VAT = کل", VAT_15: "VAT 15%", CLAIM_THIS_PERIOD: "اب تک − پچھلا = موجودہ", CLAIM_RETENTION: "روکی گئی رقم = شرح × موجودہ", CLAIM_NET: "موجودہ − روکی گئی رقم = خالص", CLAIM_OVER_CONTRACT: "اب تک کا کام معاہدے کی قدر سے زیادہ", ARITHMETIC_VARIANCE: "کور کی کل رقم = سطروں کا مجموعہ" } as Record<string, string>,
    fields: { advanceRecovery: "پیشگی رقم کی واپسی", claimVat: "VAT", totalDue: "کل واجب", requestNo: "درخواست نمبر", date: "تاریخ", project: "منصوبہ", contractor: "ٹھیکیدار", location: "مقام", activity: "کام", inspectionDate: "معائنے کی تاریخ", result: "نتیجہ", invoiceNo: "انوائس نمبر", seller: "فروخت کنندہ", vatNumber: "VAT نمبر", subtotal: "VAT سے پہلے", vat: "ویلیو ایڈڈ ٹیکس", total: "کل", claimNo: "کلیم نمبر", period: "مدت", contractValue: "معاہدے کی قدر", toDate: "اب تک کا کام", previous: "پچھلا", thisPeriod: "موجودہ", retentionPct: "روکنے کی شرح", retention: "روکی گئی رقم", net: "خالص" } as Record<string, string>,
    namesLine: "عربی PDF: اعداد پڑھے جاتے ہیں، مگر ناموں کے کچھ حروف غلط ترتیب میں آ سکتے ہیں، اس لیے نام نشان زد ہیں۔",
    linesTitle: "آئٹم کی سطریں", item: "آئٹم", description: "تفصیل", unit: "اکائی", place: "مقام", qty: "اس مدت کی مقدار", rate: "فی اکائی قیمت", amount: "رقم",
    lineReasons: { LINE_AMOUNT: "مقدار × قیمت رقم کے برابر نہیں", LINE_TO_DATE: "سابقہ + موجودہ مقدار آج تک کی مقدار کے برابر نہیں", NO_QUANTITY: "مقدار نہیں", NO_RATE: "قیمت نہیں" } as Record<string, string>,
    moneyBtn: "TASLEEM Money کے لیے Excel", moneyNote: "TASLEEM Money کے اپنے سانچے میں فائل، تاکہ بل کو مقداروں کی فہرست اور منظوریوں سے ملایا جائے۔",
  },
};

type Access = { state: "unavailable" | "blocked" | "none" | "trial_running" | "trial_ended" | "paid"; trialEndsAt: string | null; exportAllowed: boolean; reason?: string; resultsLeft?: number; messages?: { ar: string; en: string; ur: string } };
const cell = "border-b border-border px-3 py-2 text-start align-top break-words";
const sizeOf = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${Math.round(bytes / 104857.6) / 10} MB`);

type Column<T> = { label: string; value: (row: T) => React.ReactNode; text?: boolean };
/** One section's rows: a table on a wide screen, and on a phone one card per row (label beside value) so nothing is cut or scrolls sideways. */
function Rows<T>({ label, columns, rows, flagged, mark }: { label: string; columns: Array<Column<T>>; rows: T[]; flagged?: (index: number) => boolean; mark?: string }) {
  return (
    <div className="space-y-2">
      <h2 className="text-lg font-semibold">{label}</h2>
      <div className="hidden md:block"><TableScroll label={label}><table className="w-full text-sm"><thead><tr>{columns.map(column => <th key={column.label} scope="col" className={`${cell} font-medium text-muted-foreground`}>{column.label}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i} data-review={flagged?.(i) ? "yes" : undefined} className={flagged?.(i) ? "bg-warning-soft" : undefined}>{columns.map((column, c) => <td key={column.label} className={cell} dir={column.text ? "auto" : undefined}>{c === 0 && flagged?.(i) ? <span className="me-2 rounded-[var(--radius)] border border-warning px-1.5 text-xs font-medium text-warning-soft-foreground">{mark}</span> : null}{column.value(row)}</td>)}</tr>)}</tbody></table></TableScroll></div>
      <ul className="space-y-2 md:hidden" aria-label={label}>{rows.map((row, i) => (
        <li key={i} data-review={flagged?.(i) ? "yes" : undefined} className={flagged?.(i) ? "rounded-[var(--radius)] border border-warning bg-warning-soft p-3" : "rounded-[var(--radius)] border border-border bg-card p-3"}>{flagged?.(i) ? <p className="mb-1 text-xs font-medium text-warning-soft-foreground">{mark}</p> : null}
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">{columns.filter(column => { const value = column.value(row); return value !== null && value !== undefined && value !== ""; }).map(column => <React.Fragment key={column.label}><dt className="text-muted-foreground">{column.label}</dt><dd className="min-w-0 break-words" dir={column.text ? "auto" : undefined}>{column.value(row) ?? ""}</dd></React.Fragment>)}</dl>
        </li>))}</ul>
    </div>
  );
}

export default function ZeroDataEntryTry() {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const d = pickLanguage(language, DOC);
  const utils = trpc.useUtils();
  const accessQuery = trpc.zeroDataEntry.access.useQuery(undefined, { retry: false });
  // A result carries the trial's new state (the week starts at the first one); keep it once the next file is picked and the result is cleared, so the line does not go back to «starts at your first result» (prod test 2026-12-23).
  const preview = trpc.zeroDataEntry.preview.useMutation({ onSuccess: result => { if (result?.access) utils.zeroDataEntry.access.setData(undefined, result.access); } });
  const exporter = trpc.zeroDataEntry.export.useMutation();
  const [file, setFile] = useState<{ name: string; base64: string; size: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // the figures the buyer enters where we could not read one: the checks run again with them, on this screen only (nothing is sent or saved)
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [applied, setApplied] = useState<Record<string, string>>({});
  useEffect(() => { setTyped({}); setApplied({}); }, [preview.data]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);

  const access: Access | undefined = preview.data?.access ?? accessQuery.data;
  const endsAt = access?.trialEndsAt ? Date.parse(access.trialEndsAt) : null;
  const ended = access?.state === "trial_ended" || (access?.state === "trial_running" && endsAt !== null && endsAt <= now);
  useEffect(() => { if (ended && access?.state === "trial_running") void utils.zeroDataEntry.access.invalidate(); }, [ended, access?.state, utils]);
  const errorText = (error: unknown) => { const code = (error as { message?: string })?.message ?? ""; return t.errors[code] ?? t.errors.other; };

  const choose = async (picked: File | null) => {
    if (!picked) return;
    setMessage(null);
    if (picked.size > MAX_BYTES) { setMessage(t.tooLarge); return; }
    // the file is only received here; the person starts the reading with the button, so they see each step happen
    preview.reset?.();
    setFile({ name: picked.name, base64: await toBase64(picked), size: picked.size });
  };
  const read = () => { if (file) { setMessage(null); preview.mutate({ fileName: file.name, fileBase64: file.base64 }, { onError: error => setMessage(errorText(error)) }); } };
  const download = (template?: "money") => {
    if (!file) return;
    exporter.mutate({ fileName: file.name, fileBase64: file.base64, language, ...(template ? { template } : {}) }, {
      onError: error => setMessage(errorText(error)),
      onSuccess: out => { const bytes = Uint8Array.from(atob(out.fileBase64), ch => ch.charCodeAt(0)); const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); const a = document.createElement("a"); a.href = url; a.download = out.fileName; a.click(); URL.revokeObjectURL(url); },
    });
  };

  const view = !ended ? preview.data?.preview ?? undefined : undefined;
  const fieldsRead = !ended ? preview.data?.document ?? undefined : undefined;
  const kind = !ended ? preview.data?.kind : undefined;
  // the arithmetic as it stands with what the buyer entered: the document's own checks again (shared/documentChecks.ts), the table checks as read
  const effective = useMemo(() => {
    if (!fieldsRead) return null;
    const base = { checks: fieldsRead.checks as DocumentCheck[], unchecked: (fieldsRead.unchecked ?? []) as UncheckedCheck[] };
    if (!Object.keys(applied).length || (kind !== "invoice" && kind !== "paymentClaim")) return base;
    const own = new Set(["INVOICE_TOTAL", "VAT_15", "CLAIM_THIS_PERIOD", "CLAIM_RETENTION", "CLAIM_NET", "CLAIM_TOTAL_DUE", "CLAIM_VAT", "CLAIM_OVER_CONTRACT", "VAT_NUMBER"]);
    const numbers = Object.fromEntries(fieldsRead.fields.map(f => [f.key, applied[f.key] !== undefined && f.key !== "vatNumber" ? moneyOf(applied[f.key]) : f.number]));
    const found = new Set(fieldsRead.fields.filter(f => f.value !== null || f.labelFound || applied[f.key] !== undefined).map(f => f.key));
    const again = documentChecks(kind, numbers, found);
    const vatNo = applied.vatNumber ?? fieldsRead.fields.find(f => f.key === "vatNumber")?.value ?? null;
    const vatCheck: DocumentCheck[] = kind === "invoice" && vatNo ? [{ code: "VAT_NUMBER", ok: /^3\d{13}3$/.test(vatNo.replace(/[\s-]/g, "")), detail: vatNo, fields: ["vatNumber"] }] : [];
    const vatOpen: UncheckedCheck[] = kind === "invoice" && !vatNo ? [{ code: "VAT_NUMBER", reason: "MISSING_FIELDS", missing: ["vatNumber"], fields: ["vatNumber"] }] : [];
    return { checks: [...again.checks, ...vatCheck, ...base.checks.filter(c => !own.has(c.code))], unchecked: [...again.unchecked, ...vatOpen, ...base.unchecked.filter(u => !own.has(u.code))] };
  }, [fieldsRead, applied, kind]);
  const verdict = effective ? verdictOf(effective) : null;
  const toFill = effective ? Array.from(new Set(effective.unchecked.flatMap(u => u.missing))) : [];
  const fieldName = (k: string) => d.fields[k] ?? k;
  const problem = (code: string, detail?: string) => `${t.errors[code] ?? code}${detail ? ` (${detail})` : ""}`;
  const blocked = ended || access?.state === "unavailable" || access?.state === "blocked";
  // a person who still has to add (or wait for) the mobile number the shared trial asks for is sent to that one step
  const identityStep = access?.state === "blocked" && /^PROJECT_OS_TRIAL_IDENTITY_(REQUIRED|PENDING)$/.test(access.reason ?? "");
  const resultFor = preview.data && !ended ? preview.data : null;
  const resultLine = (() => {
    if (!resultFor || !kind) return null;
    const failure = view?.errors[0];
    if (kind === "unknown" || failure) return { ok: false, text: `${t.readFailed} ${failure ? problem(failure.code, failure.detail) : d.notRecognised}` };
    const found = fieldsRead ? t.fieldsFound(fieldsRead.fields.filter(field => field.value !== null).length) : t.sectionsFound(view?.found.length ?? 0);
    const review = fieldsRead ? fieldsRead.needsReview : view?.review.length ?? 0;
    return { ok: true, text: t.readDone(d.kinds[kind], found, review) };
  })();
  // a row a problem names is marked; so is every name when an Arabic PDF may have scrambled its letters
  const flaggedIn = (section: string) => (index: number) => Boolean(view?.namesNeedReview || view?.review.some(item => item.section === section && item.row === index));
  const status = !access ? null : access.state === "unavailable" ? t.errors.PROJECT_OS_ZDE_TRIAL_UNAVAILABLE : access.state === "blocked" ? access.messages?.[language] ?? t.errors.PROJECT_OS_ZDE_TRIAL_UNAVAILABLE : access.state === "paid" ? t.paid : ended ? t.trialEnded : access.state === "trial_running" && endsAt ? t.trialRunning(clock(endsAt - now, language) + (typeof access.resultsLeft === "number" ? t.filesLeft(access.resultsLeft) : "")) : t.trialNone;

  // the three steps of handing over a file, lit as each one is done
  const stepState = (n: 1 | 2 | 3) => (n === 1 ? (file ? "is-done" : "is-now") : n === 2 ? (resultFor ? "is-done" : file ? "is-now" : "") : resultLine?.ok ? "is-done" : resultFor ? "is-now" : "");
  const failedChecks = effective ? effective.checks.filter(check => !check.ok).length : view?.errors.length ?? 0;
  const foundCount = fieldsRead ? fieldsRead.fields.filter(field => field.value !== null).length : view?.found.length ?? 0;
  const reviewCount = fieldsRead ? fieldsRead.needsReview : view?.review.length ?? 0;
  // a check said in words, figures left to right («المحسوب 2,750 والمكتوب في الفاتورة 2,760، والفرق 10»), not a bare sum read backwards (buyer check 2026-12-23)
  const saidOf = (check: { code: string; detail: string; computed?: number; stated?: number }) => {
    if (typeof check.computed !== "number" || typeof check.stated !== "number") return /^\d+$/.test(check.detail) ? null : <bdi dir="ltr" className="zl-sum">{check.detail}</bdi>; // a bare count (the lines checked) is said by the check's own name
    const gap = Math.abs(check.computed - check.stated);
    const parts = d.said(formatAmount(check.computed), formatAmount(check.stated), d.inDoc[kind ?? ""] ?? "", gap > 0.005 ? formatAmount(gap) : null);
    return <>{parts.map((part, i) => (i % 2 === 1 ? <bdi key={i} dir="ltr" className="zl-sum">{part}</bdi> : <React.Fragment key={i}>{part}</React.Fragment>))}</>;
  };
  // on a phone the result lands below the three steps: bring it into view when it is ready, so the verdict is the first thing seen
  const boardRef = useRef<HTMLElement | null>(null);
  const hasBoard = Boolean((fieldsRead || view) && kind);
  useEffect(() => {
    if (!hasBoard || !resultFor) return;
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    boardRef.current?.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [hasBoard, resultFor]);
  const manpowerOff = view && view.checks.manpower.stated?.total != null && view.checks.manpower.stated.total !== view.checks.manpower.computed.total;

  return (
    <main className="zl" data-page="zero-data-entry-try">
      <div className="zl-wrap">
        <div className="zl-hero">
          <div className="zl-head">
            <div className="zl-top"><span className="zl-live"><span className="zl-pulse" aria-hidden="true" />{t.eyebrow}</span><LanguageToggle dark /></div>
            <div className="zl-intro"><PageIntro title={t.title} summary={t.lede} /></div>
            <p className="zl-fine">{t.privacy}</p>
            <ul className="zl-formats" aria-label={t.stageTitle}>{(["dailyReport", "invoice", "paymentClaim", "inspectionRequest"] as const).map(k => <li key={k}><b>{d.kinds[k]}</b></li>)}<li>Word · PDF</li></ul>
          </div>
          <section className="zl-stage" data-import aria-label={t.stageTitle}>
            <div className="zl-stage-head">
              <strong>{t.stageTitle}</strong>
              {status ? <p className={blocked ? "zl-chip is-off" : "zl-chip"} role="status" data-trial-state={ended ? "trial_ended" : access?.state}>{status}</p> : null}
            </div>
            {identityStep ? <a className="zl-link" href="/try/zero-data-entry">{t.identityLink}</a> : null}
            <ol className="zl-steps">
              <li className={`zl-step ${stepState(1)}`}><div className="zl-step-body"><span className="zl-step-title">{t.step1}</span>
                <FileButton label={t.choose} showName={false} accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={blocked || preview.isPending} onFile={picked => { void choose(picked); }} />
                <p className="zl-step-note" data-file>{file ? (() => { const [before, middle, after] = t.received("\u0000", "\u0001").split(/[\u0000\u0001]/); return <>{before}<bdi>{file.name}</bdi>{middle}<bdi dir="ltr">{sizeOf(file.size)}</bdi>{after}</>; })() : t.pickFirst}</p></div></li>
              <li className={`zl-step ${stepState(2)}`}><div className="zl-step-body"><span className="zl-step-title">{t.step2}</span>
                <Button className="zl-cta" data-cta="zde-read" onClick={read} disabled={!file || blocked} loading={preview.isPending}>{preview.isPending ? t.reading : resultFor ? t.rereadBtn : t.readBtn}</Button></div></li>
              <li className={`zl-step ${stepState(3)}`}><div className="zl-step-body"><span className="zl-step-title">{t.step3}</span>
                {resultLine ? <p className="zl-result" aria-live="polite" data-result={resultLine.ok ? "done" : "failed"}>{resultLine.text}</p> : null}</div></li>
            </ol>
            {message ? <p className="zl-alert" role="alert">{message}</p> : null}
            {accessQuery.error && !access ? <p className="zl-alert" role="alert">{errorText(accessQuery.error)}</p> : null}
          </section>
        </div>

        {(fieldsRead || view) && kind ? (
          <section className="zl-board" data-board aria-label={t.boardTitle} ref={boardRef} tabIndex={-1}>
            <div className="zl-board-head"><h2>{t.boardTitle}</h2><span className="zl-kind">{d.kinds[kind]}</span></div>
            <div className="zl-kpis">
              <div className="zl-kpi"><b>{foundCount}</b><span>{t.kpiFound}</span></div>
              <div className={reviewCount ? "zl-kpi is-warn" : "zl-kpi"}><b>{reviewCount}</b><span>{t.kpiReview}</span></div>
              <div className={failedChecks || manpowerOff ? "zl-kpi is-bad" : "zl-kpi"}><b>{failedChecks + (manpowerOff ? 1 : 0)}</b><span>{t.kpiChecks}</span></div>
            </div>
            {fieldsRead ? (
              <div className="space-y-5" data-document>
                <p className="zl-lead" role="status" data-lead={verdict === "bad" ? "bad" : verdict === "unverified" ? "unverified" : verdict === "none" ? "none" : fieldsRead.needsReview ? "review" : "ok"}>{verdict === "unverified" ? d.unverified(toFill.map(fieldName).join(language === "en" ? ", " : "، ")) : verdict === "none" ? d.noArithmetic(foundCount) : d.lead(failedChecks, fieldsRead.needsReview, d.inDoc[kind] ?? "")}</p>
                {toFill.length ? (
                  <form className="zl-fill" data-fill onSubmit={event => { event.preventDefault(); setApplied(Object.fromEntries(Object.entries(typed).filter(([k, v]) => v.trim() && (k === "vatNumber" || moneyOf(v) !== null)))); }}>
                    <h2 className="text-lg font-semibold">{d.fillTitle}</h2>
                    {toFill.map(k => <label key={k} className="zl-fill-row"><span>{fieldName(k)}</span><input dir="ltr" inputMode={k === "vatNumber" ? "numeric" : "decimal"} placeholder={d.fillHint} value={typed[k] ?? ""} onChange={event => setTyped(prev => ({ ...prev, [k]: event.target.value }))} /></label>)}
                    <Button type="submit" className="zl-cta" data-cta="zde-fill">{d.fillCheck}</Button>
                  </form>) : null}
                {Object.keys(applied).length ? <p className="text-sm">{d.filledNote}</p> : null}
                <p className="text-sm">{d.needsReview(fieldsRead.needsReview)}</p>
                {effective && (effective.checks.length || effective.unchecked.length) ? (
                  <div className="space-y-2">
                    <h2 className="text-lg font-semibold">{d.checksTitle}</h2>
                    <ul className="zl-verdicts">
                      {effective.checks.map((check, i) => <li key={`${check.code}-${i}`} className={check.ok ? "zl-verdict is-ok" : "zl-verdict"} data-check={check.code}><b>{check.ok ? "=" : "≠"}</b><span>{`${check.ok ? d.ok : d.differs}: ${d.checks[check.code] ?? check.code}${check.item ? ` (${check.item})` : ""}. `}{saidOf(check)}</span></li>)}
                      {effective.unchecked.map((item, i) => <li key={`u-${item.code}-${i}`} className="zl-verdict is-open" data-unchecked={item.code}><b>?</b><span>{`${d.notDone}: ${d.checks[item.code] ?? item.code}. ${d.uncheckedWhy[item.reason] ?? ""}${item.missing.length ? ` (${item.missing.map(fieldName).join(language === "en" ? ", " : "، ")})` : ""}.`}</span></li>)}
                    </ul>
                  </div>) : null}
                <Rows label={d.fieldsTitle} mark={d.reviewMark} rows={fieldsRead.fields} flagged={index => fieldsRead.fields[index].review.length > 0}
                  columns={[{ label: d.field, value: row => d.fields[row.key] ?? row.key }, { label: d.value, value: row => (row.source && row.value !== null ? <details className="zl-src" data-source><summary>{row.value}</summary><span className="zl-src-line">{`${d.source}، ${d.row(row.source.row + 1)}: `}<bdi dir="auto">{row.source.text}</bdi></span></details> : row.value ?? ""), text: true }, { label: d.confidence, value: row => d.levels[row.confidence] }, { label: d.why, value: row => row.review.map(reason => d.reasons[reason] ?? reason).join(language === "en" ? "; " : "، ") }]} />
                {fieldsRead.summaryLines?.length ? (
                  <Rows label={d.summaryTitle} mark={d.reviewMark} flagged={i => fieldsRead.summaryLines[i].review.length > 0} rows={fieldsRead.summaryLines}
                    columns={[{ label: d.item, value: row => row.label, text: true }, { label: d.toDate, value: row => row.toDate ?? "" }, { label: d.previous, value: row => row.previous ?? "" }, { label: d.thisPeriod, value: row => row.thisPeriod ?? "" }, { label: d.why, value: row => (row.review.includes("LINE_PERIOD") && row.toDate !== null && row.previous !== null ? d.lineWrong(formatAmount(row.toDate - row.previous)) : row.review.includes("LINE_UNREADABLE") ? d.reasons.UNREADABLE : "") }]} />) : null}
                {fieldsRead.lines.length ? (
                  <Rows label={d.linesTitle} mark={d.reviewMark} flagged={i => fieldsRead.lines[i].review.length > 0} rows={fieldsRead.lines}
                    columns={[{ label: d.item, value: row => row.code, text: true }, { label: d.description, value: row => row.description ?? "", text: true }, { label: d.unit, value: row => row.unit ?? "", text: true }, { label: d.place, value: row => row.location ?? "", text: true }, { label: d.qty, value: row => row.qty ?? "" }, { label: d.rate, value: row => row.rate ?? "" }, { label: d.amount, value: row => row.amount ?? "" }, { label: d.why, value: row => row.review.map(reason => d.lineReasons[reason] ?? reason).join(language === "en" ? "; " : "، ") }]} />) : null}
              </div>
            ) : null}
            {view ? (
              <div className="space-y-5" data-preview>
                {view.namesNeedReview ? <p className="text-sm text-muted-foreground">{d.namesLine}</p> : null}
                {view.errors.length > 1 ? <ul className="space-y-1 text-sm text-destructive">{view.errors.slice(1).map((e, i) => <li key={i}>{problem(e.code, e.detail)}</li>)}</ul> : null}
                {manpowerOff ? <p className="zl-verdict" role="note"><b>{`${view.checks.manpower.stated!.total} ≠ ${view.checks.manpower.computed.total}`}</b><span>{t.fileSays(view.checks.manpower.stated!.total!, view.checks.manpower.computed.total)}</span></p> : null}
                {view.manpower.length ? <Rows label={t.sections.manpower} mark={d.reviewMark} flagged={flaggedIn("manpower")} rows={view.manpower} columns={[{ label: t.company, value: row => row.company, text: true }, { label: t.direct, value: row => row.direct ?? "" }, { label: t.indirect, value: row => row.indirect ?? "" }, { label: t.total, value: row => row.total ?? "" }]} /> : null}
                {view.equipment.length ? <Rows label={t.sections.equipment} mark={d.reviewMark} flagged={flaggedIn("equipment")} rows={view.equipment} columns={[{ label: t.name, value: row => row.name, text: true }, { label: t.quantity, value: row => row.quantity ?? "" }]} /> : null}
                {view.work.length ? <Rows label={t.sections.work} mark={d.reviewMark} flagged={flaggedIn("work")} rows={view.work} columns={[{ label: t.activity, value: row => row.activity, text: true }, { label: t.unit, value: row => row.unit ?? "", text: true }, { label: t.planned, value: row => row.planned ?? "" }, { label: t.actual, value: row => row.actual ?? "" }, { label: t.variance, value: row => row.variance ?? "" }]} /> : null}
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold">{t.problems}</h2>
                  {view.warnings.length ? <ul className="list-disc space-y-1 ps-5 text-sm">{view.warnings.map((w, i) => <li key={i}>{problem(w.code, w.detail)}</li>)}</ul> : <p className="text-sm text-muted-foreground">{t.none}</p>}
                  {view.photoCount ? <p className="text-sm text-muted-foreground">{t.photos(view.photoCount)}</p> : null}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        <section className="zl-band" aria-label={t.exportBtn}>
          {access?.state !== "paid" ? <div className="zl-price"><b>{ZDE_MONTHLY_SAR}</b><span data-price>{t.price(ZDE_MONTHLY_SAR)}</span></div> : <div className="zl-price"><span>{t.paid}</span></div>}
          <div className="zl-exports">
            <Button className="zl-export" data-cta="zde-export" onClick={() => download()} disabled={!access?.exportAllowed || !file || exporter.isPending}>{t.exportBtn}</Button>
            {fieldsRead?.lines.length ? <Button className="zl-export" onClick={() => download("money")} disabled={!access?.exportAllowed || !file || exporter.isPending} title={d.moneyNote}>{d.moneyBtn}</Button> : null}
            {!access?.exportAllowed ? <span className="zl-locked">{t.exportLocked}</span> : null}
          </div>
        </section>
        {resultFor && access?.state !== "paid" ? (
          <section className="zl-next" data-next aria-label={d.nextTitle}>
            <h2>{d.nextTitle}</h2>
            <p>{d.subscribeNote(STORE_CONTACT.handle)}</p>
            <div className="zl-next-links">
              <a className="zl-cta" data-cta="zde-subscribe" href={STORE_CONTACT.url} target="_blank" rel="noopener noreferrer">{d.subscribe}</a>
              <a className="zl-link" data-cta="zde-back" href="/products/zero-data-entry">{d.backToProduct}</a>
            </div>
          </section>) : null}
      </div>
    </main>
  );
}
