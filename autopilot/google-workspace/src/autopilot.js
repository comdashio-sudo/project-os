// DASHIO Autopilot — core (platform free). Picks up the files that arrive in one mailbox label, keeps a copy of each in one folder, extracts
// and checks the data with the Zero Data Entry engine (ZDE), writes it to one spreadsheet and prepares a follow-up draft (never sent).
// Everything here is synchronous and talks to the outside only through `env` (see gas-adapter.js for Google Apps Script, and the
// fake in test/fake-gas.mjs). The same file runs inside the customer's own Google account and in the tests.

var AP_VERSION = "0.6.6";

// Owner, 2026-12-21: every product in Arabic AND English. The customer picks the language once (AP_LANG, «ar» or «en», set by apSetLanguage or at
// build time); the tab names, the headings, the statuses, the alerts, the reply draft and every message a person reads follow it.
/** Each tab's columns by key, in order (the same in both languages): the preview hides the ones that only mean something for real mail. */
var AP_COLS = {
  summary: ["item", "value"],
  inbox: ["processedAt", "messageId", "from", "subject", "messageDate", "file", "sha", "template", "status", "errors", "warnings", "driveLink", "gmailLink", "draft"],
  reports: ["date", "reportNo", "project", "labourCounted", "labourInFile", "equipmentCounted", "equipmentInFile", "status", "driveLink", "messageId"],
  manpower: ["date", "reportNo", "company", "direct", "indirect", "total", "driveLink"],
  equipment: ["date", "reportNo", "equipment", "count", "driveLink"],
  work: ["date", "reportNo", "area", "activity", "unit", "planned", "actual", "variance", "driveLink"],
  invoices: ["invoiceNo", "date", "supplier", "description", "qty", "unitPrice", "amount", "vat", "total", "driveLink", "messageId"],
  issues: ["processedAt", "messageId", "file", "severity", "section", "line", "alert", "detail"],
  runs: ["runAt", "how", "messages", "files", "skipped", "drafts", "alerts", "runErrors", "version"],
  // step 3: the registers the document engine fills (field keys as in docs/DOCUMENT_ENGINE.md)
  regInvoices: ["invoiceNo", "date", "seller", "vatNumber", "subtotal", "vat", "total", "needsReview", "alerts", "driveLink", "messageId", "engine"],
  regWir: ["requestNo", "date", "project", "contractor", "location", "activity", "inspectionDate", "result", "needsReview", "alerts", "driveLink", "messageId", "engine"],
  // owner's yes 2026-12-30: one line a month from the registers, so the month's totals need no formula of the customer's own
  month: ["month", "invoices", "subtotal", "vat", "total", "duplicatesOut", "claims", "claimsThisPeriod", "openProblems"],
  regClaims: ["claimNo", "period", "contractValue", "toDate", "previous", "thisPeriod", "retentionPct", "retention", "net", "needsReview", "alerts", "driveLink", "messageId", "engine"],
};
/** Which register each engine kind fills, and the field keys of that register (the first columns, in order). */
var AP_REGISTERS = { invoice: "regInvoices", inspectionRequest: "regWir", paymentClaim: "regClaims" };
function apRegisterFields_(tab) { return AP_COLS[tab].slice(0, AP_COLS[tab].indexOf("needsReview")); }
var AP_I18N = {
  ar: {
    tabs: {
      summary: { name: "لوحة اليوم", headers: ["البند", "القيمة"] },
      inbox: { name: "الوارد", headers: ["وقت المعالجة", "معرّف الرسالة", "المرسل", "الموضوع", "تاريخ الرسالة", "الملف", "بصمة الملف SHA-256", "القالب", "الحالة", "أخطاء", "تحذيرات", "الملف في Drive", "الرسالة في Gmail", "مسودة المتابعة"] },
      reports: { name: "التقارير اليومية", headers: ["التاريخ", "رقم التقرير", "المشروع", "العمالة المحسوبة", "العمالة المكتوبة في الملف", "المعدات المحسوبة", "المعدات المكتوبة في الملف", "الحالة", "الملف في Drive", "معرّف الرسالة"] },
      manpower: { name: "العمالة", headers: ["التاريخ", "رقم التقرير", "الشركة", "مباشر", "غير مباشر", "الإجمالي", "الملف في Drive"] },
      equipment: { name: "المعدات", headers: ["التاريخ", "رقم التقرير", "المعدة", "العدد", "الملف في Drive"] },
      work: { name: "الإنجاز", headers: ["التاريخ", "رقم التقرير", "الموقع", "النشاط", "الوحدة", "المخطط", "الفعلي", "الفرق", "الملف في Drive"] },
      invoices: { name: "الفواتير", headers: ["رقم الفاتورة", "التاريخ", "المورد", "الوصف", "الكمية", "سعر الوحدة", "المبلغ", "الضريبة", "الإجمالي", "الملف في Drive", "معرّف الرسالة"] },
      issues: { name: "التنبيهات", headers: ["وقت المعالجة", "معرّف الرسالة", "الملف", "الخطورة", "القسم", "السطر", "التنبيه", "التفاصيل"] },
      runs: { name: "التشغيلات", headers: ["وقت التشغيل", "طريقة التشغيل", "رسائل عولجت", "ملفات جديدة", "سبق معالجتها (لم تُكرر)", "مسودات", "تنبيهات", "أخطاء التشغيل", "إصدار Autopilot"] },
      regInvoices: { name: "سجل الفواتير", headers: ["رقم الفاتورة", "التاريخ", "البائع", "الرقم الضريبي", "قبل الضريبة", "الضريبة", "الإجمالي", "حقول للمراجعة", "التنبيهات", "الملف في Drive", "معرّف الرسالة", "إصدار المحرك"] },
      regWir: { name: "سجل طلبات الفحص", headers: ["رقم الطلب", "التاريخ", "المشروع", "المقاول", "الموقع", "النشاط", "تاريخ الفحص", "النتيجة", "حقول للمراجعة", "التنبيهات", "الملف في Drive", "معرّف الرسالة", "إصدار المحرك"] },
      month: { name: "ملخص الشهر", headers: ["الشهر", "عدد الفواتير", "قبل الضريبة", "الضريبة", "الإجمالي", "مكررة لم تُحسب", "عدد المستخلصات", "مستخلصات هذه الفترة", "صفوف فيها تنبيه"] },
      regClaims: { name: "سجل المستخلصات", headers: ["رقم المستخلص", "الفترة", "قيمة العقد", "حتى تاريخه", "السابق", "هذه الفترة", "نسبة المحتجزات", "المحتجزات", "الصافي", "حقول للمراجعة", "التنبيهات", "الملف في Drive", "معرّف الرسالة", "إصدار المحرك"] },
    },
    section: { header: "رأس التقرير", manpower: "القوى العاملة", equipment: "المعدات", work: "الإنجاز اليومي", lines: "بنود الفواتير", file: "الملف", message: "الرسالة" },
    field: { invoiceNo: "رقم الفاتورة", date: "التاريخ", supplier: "المورد", amount: "المبلغ" },
    review: { MISSING: "غير موجود في الملف", LABEL_LOOSE: "عنوانه غير مطابق تماماً", NOT_A_NUMBER: "ليس رقماً", NOT_A_DATE: "ليس تاريخاً", BAD_VAT_NUMBER: "رقم ضريبي غير صحيح", CHECK_FAILED: "لا يتفق مع الحساب" },
    issue: {
      TOTAL_MISMATCH: "الإجمالي المكتوب في الملف لا يساوي مجموع الأسطر", ROW_TOTAL_MISMATCH: "إجمالي السطر لا يساوي مجموع خانتيه", DUPLICATE_ROW: "سطر مكرر",
      NO_NAME: "سطر فيه أرقام بلا اسم", BAD_COUNT: "عدد غير صحيح", NOT_A_NUMBER: "قيمة ليست رقماً", VARIANCE_MISMATCH: "الفرق لا يساوي الفعلي ناقص المخطط",
      NO_UNIT: "الوحدة غير مكتوبة", NO_DATE: "تاريخ التقرير غير مكتوب", DATE_UNREADABLE: "تاريخ لا يمكن قراءته", NO_PROJECT: "اسم المشروع غير مكتوب",
      SECTION_MISSING: "قسم ناقص في التقرير", COLUMN_MISSING: "عمود أساسي غير موجود", REQUIRED_EMPTY: "خانة أساسية فارغة", LINE_MATH: "الكمية × سعر الوحدة لا تساوي المبلغ",
      VAT_NOT_15: "الضريبة ليست 15% من المبلغ", TOTAL_MATH: "المبلغ + الضريبة لا يساوي الإجمالي", NO_ATTACHMENT: "الرسالة بلا مرفق",
      PDF_NEXT: "ملف PDF: قراءته الآلية في المرحلة التالية", OLD_FORMAT: "صيغة قديمة (doc أو xls)", UNSUPPORTED: "نوع ملف غير مدعوم", UNREADABLE: "تعذّرت قراءة الملف",
      TOO_LARGE: "الملف أكبر من الحد المسموح", SAME_FILE_EARLIER: "الملف نفسه وصل سابقاً في رسالة أخرى، فلم تُكتب بياناته مرة ثانية",
      INVOICE_TOTAL: "قبل الضريبة + الضريبة لا يساوي الإجمالي", VAT_15: "الضريبة ليست 15%", CLAIM_THIS_PERIOD: "هذه الفترة لا تساوي حتى تاريخه ناقص السابق",
      CLAIM_RETENTION: "المحتجزات لا تطابق نسبتها", CLAIM_NET: "الصافي لا يطابق هذه الفترة ناقص المحتجزات", CLAIM_OVER_CONTRACT: "حتى تاريخه يتجاوز قيمة العقد",
      DUPLICATE_INVOICE: "فاتورة بالرقم والبائع نفسيهما موجودة في السجل", DUPLICATE_REQUEST_NO: "رقم طلب الفحص موجود في السجل", DUPLICATE_REPORT_DATE: "تقرير لليوم نفسه موجود",
      CLAIM_PREVIOUS_DIFFERS: "«السابق» لا يساوي «حتى تاريخه» في المستخلص الذي قبله", CLAIM_NUMBER_GAP: "رقم المستخلص يقفز عن الذي قبله", CLAIM_CONTRACT_VALUE_CHANGED: "قيمة العقد تختلف عن المستخلص السابق",
      FIELD_REVIEW: "حقل يحتاج مراجعة", ENGINE_UNAVAILABLE: "محرك DASHIO لم يُجب، فقُرئ الملف بالقارئ المحلي", NOT_A_KNOWN_DOCUMENT: "لم يُتعرّف على نوع المستند",
    },
    w: {
      noAttachment: "بلا مرفق", message: "الرسالة", warn: "تحذير", error: "خطأ",
      readErrors: "مقروء — فيه أخطاء", readWarnings: "مقروء — فيه تحذيرات", readClean: "مقروء — سليم", duplicate: "مكرر — لم تُكتب بياناته",
      tplDaily: "تقرير موقع يومي", tplInvoices: "فواتير موردين", draftReady: "جاهزة (لم تُرسل)", draftFailed: "تعذّر إنشاؤها",
      howTrigger: "مجدول (كل 5 دقائق)", howManual: "يدوي", line: "السطر ", sep: "، ", and: " و",
      fileSays: function (written, counted) { return "، المكتوب " + written + " ومجموع الأسطر " + counted; },
      reportRef: function (no, date) { return "تقرير الموقع" + (no ? " رقم " + no : "") + (date ? " بتاريخ " + date : ""); },
      hello: "السلام عليكم،", introReport: function (refs) { return "استلمنا " + refs + "، وقبل اعتماده نرجو مراجعة الملاحظات التالية:"; },
      introGeneric: "استلمنا رسالتكم، وقبل اعتماد البيانات نرجو مراجعة الملاحظات التالية:", closing: "نرجو إرسال النسخة المصححة أو تأكيد الأرقام، وشكراً لكم.",
      folderWir: "طلبات فحص", folderClaims: "مستخلصات", tplInvoice: "فاتورة ضريبية", tplWir: "طلب فحص", tplClaim: "مستخلص",
      printedAs: function (x) { return "الرقم كما كُتب في الملف: " + x; },
      dupNotCounted: function (a, b, c) { return "مكررة: لم تُحسب مبالغها في مجموع السجل. في الملف: قبل الضريبة " + a + "، الضريبة " + b + "، الإجمالي " + c; },
      folderDaily: "تقارير يومية", folderInvoices: "فواتير", folderOther: "ملفات أخرى", folderNoProject: "عام",
      board: ["آخر تحديث", "ملفات وصلت اليوم", "منها مقروءة سليمة", "منها فيها أخطاء أو تحذيرات", "منها نسخ مكررة (لم تُكتب بياناتها)", "مسودات رد جاهزة اليوم (لم تُرسل)", "كل الملفات منذ البدء", "ما يحتاجك الآن"],
      needsYou: function (n) { return n ? n + " ملف فيه أخطاء: راجع «التنبيهات» والمسودات في Gmail" : "لا شيء: كل ملفات اليوم سليمة"; },
      morning: {
        files: function (n) { return n === 1 ? "ملف واحد" : n === 2 ? "ملفان" : n >= 3 && n <= 10 ? n + " ملفات" : n + " ملفاً"; },
        subject: function (files, need, failed) { var f = this.files; return "ملخص الصباح: " + f(files) + (need ? "، يحتاجك منها " + need : files ? "، كلها سليمة" : "") + (failed ? "، وتوقف الفحص " + failed + " مرة" : ""); },
        point: function (files, need, failed) { var f = this.files; return (files ? "وصل خلال آخر 24 ساعة " + f(files) + (need === files ? "، وكلها تحتاج مراجعتك." : need ? "، منها " + need + " تحتاج مراجعتك." : "، وكلها سليمة.") : "لم يصل ملف جديد خلال آخر 24 ساعة.") + (failed ? " وتوقف الفحص المجدول بخطأ " + failed + " مرة." : ""); },
        counts: function (files, clean, need, copies, drafts) { return "الملفات: " + files + " · سليمة: " + clean + " · تحتاج مراجعة: " + need + " · نسخ مكررة لم تُكتب: " + copies + " · مسودات رد جاهزة (لم تُرسل): " + drafts; },
        needHead: "ما يحتاجك:", more: function (n) { return "و" + n + " ملف آخر في تبويب «التنبيهات»."; },
        regLine: function (name, n, nos) { return name + ": أُضيف " + n + (nos.length ? " (" + nos.join("، ") + ")" : ""); },
        regHead: "السجلات:", failedLine: function (n, err) { return "توقف الفحص المجدول " + n + " مرة. آخر خطأ: " + err; },
        noAtt: function (n) { return n + " رسالة وصلت بلا مرفق."; },
        next: function (need, drafts, failed) { return "الخطوة التالية: " + (failed ? "شغّل apRunNow لترى الخطأ، " + (need ? "ثم " : "") : "") + (need ? "راجع الملفات أعلاه في «التنبيهات»" + (drafts ? "، ثم أرسل مسودات الرد من Gmail أو احذفها" : "") : failed ? "" : drafts ? "أرسل مسودات الرد من Gmail أو احذفها" : "لا شيء اليوم، الجدول محدّث") + "."; },
        sheet: "الجدول:", footer: "هذا الملخص من DASHIO Autopilot في حسابك، ولا يذهب لأحد غيرك. لتغيير موعده: apSetMorning(7) أو لإيقافه: apSetMorning(\"off\").",
        failSubject: "توقف الفحص المجدول بخطأ", failBody: function (err, url) { return "توقف فحص Autopilot المجدول بخطأ: " + err + "\nالملفات في Gmail لم تضع، وسيُعاد فحصها في الدورة التالية.\nالخطوة التالية: افتح المحرر وشغّل apRunNow لترى الخطأ. إن تكرر فأرسل هذا السطر إلى الدعم.\nالجدول: " + url + "\n(تنبيه واحد في اليوم على الأكثر.)"; },
      },
    },
  },
  en: {
    tabs: {
      summary: { name: "Today", headers: ["Item", "Value"] },
      inbox: { name: "Inbox", headers: ["Processed at", "Message ID", "From", "Subject", "Message date", "File", "File fingerprint SHA-256", "Template", "Status", "Errors", "Warnings", "File in Drive", "Message in Gmail", "Follow-up draft"] },
      reports: { name: "Daily reports", headers: ["Date", "Report no.", "Project", "Labour counted", "Labour written in the file", "Equipment counted", "Equipment written in the file", "Status", "File in Drive", "Message ID"] },
      manpower: { name: "Manpower", headers: ["Date", "Report no.", "Company", "Direct", "Indirect", "Total", "File in Drive"] },
      equipment: { name: "Equipment", headers: ["Date", "Report no.", "Equipment", "Count", "File in Drive"] },
      work: { name: "Progress", headers: ["Date", "Report no.", "Area", "Activity", "Unit", "Planned", "Actual", "Variance", "File in Drive"] },
      invoices: { name: "Invoices", headers: ["Invoice no.", "Date", "Supplier", "Description", "Quantity", "Unit price", "Amount", "VAT", "Total", "File in Drive", "Message ID"] },
      issues: { name: "Alerts", headers: ["Processed at", "Message ID", "File", "Severity", "Section", "Line", "Alert", "Details"] },
      runs: { name: "Runs", headers: ["Run at", "How it ran", "Messages processed", "New files", "Already processed (not repeated)", "Drafts", "Alerts", "Run errors", "Autopilot version"] },
      regInvoices: { name: "Invoice register", headers: ["Invoice no.", "Date", "Seller", "VAT number", "Subtotal", "VAT", "Total", "Fields to review", "Alerts", "File in Drive", "Message ID", "Engine version"] },
      regWir: { name: "Inspection requests", headers: ["Request no.", "Date", "Project", "Contractor", "Location", "Activity", "Inspection date", "Result", "Fields to review", "Alerts", "File in Drive", "Message ID", "Engine version"] },
      month: { name: "Month summary", headers: ["Month", "Invoices", "Subtotal", "VAT", "Total", "Duplicates left out", "Claims", "Claims this period", "Rows with an alert"] },
      regClaims: { name: "Payment claims", headers: ["Claim no.", "Period", "Contract value", "To date", "Previous", "This period", "Retention %", "Retention", "Net", "Fields to review", "Alerts", "File in Drive", "Message ID", "Engine version"] },
    },
    section: { header: "Report header", manpower: "Manpower", equipment: "Equipment", work: "Daily progress", lines: "Invoice lines", file: "File", message: "Message" },
    field: { invoiceNo: "Invoice no.", date: "Date", supplier: "Supplier", amount: "Amount" },
    review: { MISSING: "not in the file", LABEL_LOOSE: "its label is not an exact match", NOT_A_NUMBER: "not a number", NOT_A_DATE: "not a date", BAD_VAT_NUMBER: "not a valid VAT number", CHECK_FAILED: "does not add up" },
    issue: {
      TOTAL_MISMATCH: "The total written in the file does not equal the sum of the rows", ROW_TOTAL_MISMATCH: "The row total does not equal the sum of its two cells", DUPLICATE_ROW: "Duplicate row",
      NO_NAME: "A row with numbers but no name", BAD_COUNT: "Invalid count", NOT_A_NUMBER: "Value is not a number", VARIANCE_MISMATCH: "The variance does not equal actual minus planned",
      NO_UNIT: "The unit is missing", NO_DATE: "The report date is missing", DATE_UNREADABLE: "A date that cannot be read", NO_PROJECT: "The project name is missing",
      SECTION_MISSING: "A section of the report is missing", COLUMN_MISSING: "A required column is missing", REQUIRED_EMPTY: "A required cell is empty", LINE_MATH: "Quantity × unit price does not equal the amount",
      VAT_NOT_15: "VAT is not 15% of the amount", TOTAL_MATH: "Amount + VAT does not equal the total", NO_ATTACHMENT: "The message has no attachment",
      PDF_NEXT: "PDF file: automatic reading comes in the next stage", OLD_FORMAT: "Old format (doc or xls)", UNSUPPORTED: "File type not supported", UNREADABLE: "The file could not be read",
      TOO_LARGE: "The file is larger than the limit", SAME_FILE_EARLIER: "The same file arrived earlier in another message, so its data was not written again",
      INVOICE_TOTAL: "Subtotal + VAT does not equal the total", VAT_15: "VAT is not 15%", CLAIM_THIS_PERIOD: "This period does not equal to-date minus previous",
      CLAIM_RETENTION: "Retention does not match its percentage", CLAIM_NET: "Net does not match this period minus retention", CLAIM_OVER_CONTRACT: "To-date exceeds the contract value",
      DUPLICATE_INVOICE: "An invoice with the same number and seller is already in the register", DUPLICATE_REQUEST_NO: "This inspection request number is already in the register", DUPLICATE_REPORT_DATE: "A report for the same day already exists",
      CLAIM_PREVIOUS_DIFFERS: "\"Previous\" does not equal \"to date\" of the claim before", CLAIM_NUMBER_GAP: "The claim number skips from the one before", CLAIM_CONTRACT_VALUE_CHANGED: "The contract value differs from the previous claim",
      FIELD_REVIEW: "A field needs review", ENGINE_UNAVAILABLE: "The DASHIO engine did not answer, so the file was read by the local reader", NOT_A_KNOWN_DOCUMENT: "The document type was not recognised",
    },
    w: {
      noAttachment: "No attachment", message: "Message", warn: "Warning", error: "Error",
      readErrors: "Read — has errors", readWarnings: "Read — has warnings", readClean: "Read — clean", duplicate: "Duplicate — data not written",
      tplDaily: "Site daily report", tplInvoices: "Supplier invoices", draftReady: "Ready (not sent)", draftFailed: "Could not be created",
      howTrigger: "Scheduled (every 5 minutes)", howManual: "Manual", line: "line ", sep: ", ", and: " and ",
      fileSays: function (written, counted) { return ", the file says " + written + " and the rows add up to " + counted; },
      reportRef: function (no, date) { return "site report" + (no ? " no. " + no : "") + (date ? " dated " + date : ""); },
      hello: "Hello,", introReport: function (refs) { return "We received " + refs + ". Before we approve it, please review the following:"; },
      introGeneric: "We received your message. Before we approve the data, please review the following:", closing: "Please send a corrected copy or confirm the figures. Thank you.",
      folderWir: "Inspection requests", folderClaims: "Payment claims", tplInvoice: "Tax invoice", tplWir: "Inspection request", tplClaim: "Payment claim",
      printedAs: function (x) { return "Number as printed in the file: " + x; },
      dupNotCounted: function (a, b, c) { return "Duplicate: its amounts are left out of the register total. In the file: subtotal " + a + ", VAT " + b + ", total " + c; },
      folderDaily: "Daily reports", folderInvoices: "Invoices", folderOther: "Other files", folderNoProject: "General",
      board: ["Last updated", "Files received today", "Read clean", "With errors or warnings", "Copies of earlier files (data not written)", "Reply drafts ready today (not sent)", "All files since the start", "What needs you now"],
      needsYou: function (n) { return n ? n + " file(s) with errors: check \"Alerts\" and the drafts in Gmail" : "Nothing: all of today's files are clean"; },
      morning: {
        files: function (n) { return n + (n === 1 ? " file" : " files"); },
        subject: function (files, need, failed) { return "Morning summary: " + this.files(files) + (need ? ", " + need + " need you" : files ? ", all clean" : "") + (failed ? ", scheduled check stopped " + failed + (failed === 1 ? " time" : " times") : ""); },
        point: function (files, need, failed) { return (files ? this.files(files) + " came in during the last 24 hours" + (need === files ? ", and all of them need your review." : need ? "; " + need + " need your review." : ", all clean.") : "No new file came in during the last 24 hours.") + (failed ? " The scheduled check stopped with an error " + failed + (failed === 1 ? " time." : " times.") : ""); },
        counts: function (files, clean, need, copies, drafts) { return "Files: " + files + " · clean: " + clean + " · need review: " + need + " · copies not written: " + copies + " · reply drafts ready (not sent): " + drafts; },
        needHead: "What needs you:", more: function (n) { return "And " + n + " more in the \"Alerts\" tab."; },
        regLine: function (name, n, nos) { return name + ": " + n + " added" + (nos.length ? " (" + nos.join(", ") + ")" : ""); },
        regHead: "Registers:", failedLine: function (n, err) { return "The scheduled check stopped " + n + (n === 1 ? " time" : " times") + ". Last error: " + err; },
        noAtt: function (n) { return n + (n === 1 ? " message" : " messages") + " came with no attachment."; },
        next: function (need, drafts, failed) { return "Next step: " + (failed ? "run apRunNow to see the error" + (need ? ", then " : "") : "") + (need ? "review the files above in \"Alerts\"" + (drafts ? ", then send or delete the reply drafts in Gmail" : "") : failed ? "" : drafts ? "send or delete the reply drafts in Gmail" : "nothing today, the sheet is up to date") + "."; },
        sheet: "Sheet:", footer: "This summary comes from DASHIO Autopilot in your account and goes to no one else. To change its time: apSetMorning(7), or to stop it: apSetMorning(\"off\").",
        failSubject: "The scheduled check stopped with an error", failBody: function (err, url) { return "Autopilot's scheduled check stopped with an error: " + err + "\nThe files in Gmail are not lost; the next cycle checks them again.\nNext step: open the editor and run apRunNow to see the error. If it repeats, send this line to support.\nSheet: " + url + "\n(One alert a day at most.)"; },
      },
    },
  },
};
var AP_LANG = "ar", AP_TABS = AP_I18N.ar.tabs, AP_T = AP_I18N.ar.w;
/** «Today» (owner: a premium touch, 2026-12-21): the first tab of the sheet answers at a glance what came in today and what needs the person.
 *  Rebuilt from the inbox tab after every run, so it is always true. inboxRows are the inbox tab's data rows; today is "yyyy-MM-dd". */
function apBoardRows_(inboxRows, nowStamp, today) {
  var t = AP_T, day = 0, clean = 0, flagged = 0, copies = 0, drafts = 0, files = 0;
  for (var i = 0; i < inboxRows.length; i++) {
    var r = inboxRows[i], sha = String(r[6] || "").replace(/^'/, ""), at = r[0] instanceof Date ? apIso_(r[0]) : String(r[0] || "");
    if (sha && sha !== "-") files++;
    if (at.slice(0, 10) !== today) continue;
    if (!sha || sha === "-") continue;
    day++;
    var status = String(r[8] || "");
    if (status === AP_I18N.ar.w.readClean || status === AP_I18N.en.w.readClean) clean++;
    else if (status === AP_I18N.ar.w.duplicate || status === AP_I18N.en.w.duplicate) copies++;
    else flagged++;
    if (String(r[13] || "")) drafts++;
  }
  return [[t.board[0], nowStamp], [t.board[1], day], [t.board[2], clean], [t.board[3], flagged], [t.board[4], copies], [t.board[5], drafts], [t.board[6], files], [t.board[7], t.needsYou(flagged)]];
}
/** Step 4 (owner: a document employee that reports to the person, 2026-12-21): the morning summary, built only from the sheet.
 *  tabs: rows of inbox, issues, runs and the three registers; since: "yyyy-MM-dd HH:mm" (24 hours back). Null when nothing happened. */
function apStamp_(v) { if (v instanceof Date) { var p = function (n) { return (n < 10 ? "0" : "") + n; }; return apIso_(v) + " " + p(v.getHours()) + ":" + p(v.getMinutes()); } return String(v == null ? "" : v).replace(/^'/, ""); }
function apIs_(value, key) { return value === AP_I18N.ar.w[key] || value === AP_I18N.en.w[key]; }
function apEsc_(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function apMorning_(tabs, since, sheetUrl) {
  var t = AP_T.morning, inWin = function (r) { return apStamp_(r[0]) >= since; };
  var files = 0, clean = 0, copies = 0, drafts = 0, noAtt = 0, need = [], ids = {};
  (tabs.inbox || []).forEach(function (r) {
    if (!inWin(r)) return;
    var sha = apStamp_(r[6]), status = String(r[8] || ""), id = apStamp_(r[1]);
    ids[id] = true;
    if (String(r[13] || "").indexOf(AP_I18N.ar.w.draftReady) === 0 || String(r[13] || "").indexOf(AP_I18N.en.w.draftReady) === 0) drafts++;
    if (!sha || sha === "-") { noAtt++; return; }
    files++;
    if (apIs_(status, "readClean")) clean++;
    else if (apIs_(status, "duplicate")) copies++;
    else need.push({ id: id, file: String(r[5] || ""), from: String(r[2] || ""), status: status, link: String(r[11] || "") });
  });
  need.forEach(function (n) {
    var hit = (tabs.issues || []).filter(function (r) { return inWin(r) && apStamp_(r[1]) === n.id && String(r[2] || "") === n.file; });
    var err = hit.filter(function (r) { return apIs_(String(r[3]), "error"); })[0] || hit[0];
    n.alert = err ? String(err[6] || "") : n.status;
  });
  var regs = [];
  for (var kind in AP_REGISTERS) {
    var tab = AP_REGISTERS[kind], at = AP_COLS[tab].indexOf("messageId"), rows = (tabs[tab] || []).filter(function (r) { return ids[apStamp_(r[at])]; });
    if (rows.length) regs.push({ name: AP_TABS[tab].name, n: rows.length, nos: rows.slice(0, 5).map(function (r) { return apStamp_(r[0]); }).filter(Boolean) });
  }
  var failedRows = (tabs.runs || []).filter(function (r) { return inWin(r) && String(r[7] || ""); }), failed = failedRows.length;
  if (!files && !noAtt && !failed) return null;
  var lastErr = failed ? String(failedRows[failed - 1][7]).slice(0, 160) : "", shown = need.slice(0, 10);
  var lines = [t.point(files, need.length, failed), "", t.counts(files, clean, need.length, copies, drafts)];
  if (shown.length) { lines.push("", t.needHead); shown.forEach(function (n) { lines.push("- " + n.file + " (" + n.from + "): " + n.alert + (n.link ? " " + n.link : "")); }); if (need.length > shown.length) lines.push(t.more(need.length - shown.length)); }
  if (regs.length) { lines.push("", t.regHead); regs.forEach(function (g) { lines.push("- " + t.regLine(g.name, g.n, g.nos)); }); }
  if (failed) lines.push("", t.failedLine(failed, lastErr));
  if (noAtt) lines.push("", t.noAtt(noAtt));
  lines.push("", t.next(need.length, drafts, failed), t.sheet + " " + sheetUrl, "", t.footer);
  // the same, as a page in DASHIO's colours: night-navy heading, turquoise accent, amber for what needs the person, red for a stopped check
  var dir = AP_LANG === "ar" ? "rtl" : "ltr", P = function (x, style) { return "<p style=\"margin:0 0 10px;" + (style || "") + "\">" + x + "</p>"; };
  var h = ["<div dir=\"" + dir + "\" style=\"font-family:'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif;color:#0F172A;max-width:640px;margin:0 auto;line-height:1.6\">",
    "<div style=\"background:" + AP_BRAND.night + ";color:#FFFFFF;padding:16px 20px;border-bottom:4px solid " + AP_BRAND.aqua + ";border-radius:12px 12px 0 0\"><div style=\"font-size:13px;opacity:.85\">DASHIO Autopilot</div><div style=\"font-size:18px;font-weight:700\">" + apEsc_(t.point(files, need.length, failed)) + "</div></div>",
    "<div style=\"padding:16px 20px;border:1px solid #E2E8F0;border-top:0;border-radius:0 0 12px 12px\">", P(apEsc_(t.counts(files, clean, need.length, copies, drafts)), "color:#475569;font-size:14px")];
  if (shown.length) { h.push(P("<b>" + apEsc_(t.needHead) + "</b>")); shown.forEach(function (n) { h.push("<div style=\"border-" + (dir === "rtl" ? "right" : "left") + ":4px solid " + AP_BRAND.amber + ";padding:6px 10px;margin:0 0 8px;background:#FFFBEB\"><b>" + apEsc_(n.file) + "</b> <span style=\"color:#64748B\">(" + apEsc_(n.from) + ")</span><br>" + apEsc_(n.alert) + (/^https:\/\/(drive|docs)\.google\.com\//.test(n.link) ? " · <a href=\"" + apEsc_(n.link) + "\" style=\"color:" + AP_BRAND.navy + "\">Drive</a>" : "") + "</div>"); }); if (need.length > shown.length) h.push(P(apEsc_(t.more(need.length - shown.length)))); }
  if (regs.length) { h.push(P("<b>" + apEsc_(t.regHead) + "</b>")); regs.forEach(function (g) { h.push(P(apEsc_(t.regLine(g.name, g.n, g.nos)))); }); }
  if (failed) h.push(P(apEsc_(t.failedLine(failed, lastErr)), "color:#B91C1C;font-weight:600"));
  if (noAtt) h.push(P(apEsc_(t.noAtt(noAtt)), "color:#64748B"));
  h.push(P("<b>" + apEsc_(t.next(need.length, drafts, failed)) + "</b>"), P("<a href=\"" + apEsc_(sheetUrl) + "\" style=\"display:inline-block;background:" + AP_BRAND.navy + ";color:#FFFFFF;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600\">" + apEsc_(t.sheet.replace(/:$/, "")) + "</a>"), P(apEsc_(t.footer), "color:#94A3B8;font-size:12px"), "</div></div>");
  return { subject: "DASHIO Autopilot — " + t.subject(files, need.length, failed), text: lines.join("\n"), html: h.join(""), files: files, need: need.length, failed: failed };
}
/** Step 3: what the DASHIO document engine answered, as Autopilot's own issues (the engine's checks, its look at earlier documents, fields to review). */
function apEngineIssues_(answer) {
  var out = [], doc = answer.document || {};
  (doc.checks || []).forEach(function (c) { if (c.ok === false) out.push({ severity: "error", code: c.code, section: "file", line: null, detail: c.detail || null }); });
  (answer.history || []).forEach(function (h) { out.push({ severity: /^DUPLICATE_/.test(h.code) ? "error" : "warn", code: h.code, section: "file", line: null, detail: [h.detail, h.earlier].filter(Boolean).join(" — ") || null }); });
  (doc.fields || []).forEach(function (f) { if (f.review && f.review.length) out.push({ severity: "warn", code: "FIELD_REVIEW", section: "file", line: null, field: f.key, reasons: f.review, detail: null }); });
  return out;
}
/** What the register already holds for this kind, sent with the file so the engine can see duplicates and gaps (the last 200 rows). */
function apHistory_(kind, rows) {
  var tab = AP_REGISTERS[kind], keys = apRegisterFields_(tab), start = Math.max(0, rows.length - 200), out = [];
  for (var i = start; i < rows.length; i++) {
    var fields = {};
    keys.forEach(function (k, j) { var v = rows[i][j]; fields[k] = v === "" || v == null ? null : typeof v === "number" ? v : String(v).replace(/^'/, ""); });
    out.push({ kind: kind, ref: AP_TABS[tab].name + " " + (i + 2), fields: fields });
  }
  return out;
}
// A Word file the local reader "reads" as a daily report with none of its sections (labour, equipment, work) is not a daily report: it is
// a tax invoice, an inspection request or a payment claim, and goes to the engine (found by the live check against the real engine, 0.6.1).
function apLocalReadIsReal_(analyzed) {
  if (analyzed.status !== "READ") return false;
  if (analyzed.template === "invoices") return true;
  if (analyzed.template !== "dailyReport") return false;
  var s = (analyzed.result && analyzed.result.sections) || {};
  return !!(s.manpower || s.equipment || s.work);
}
function apUsesEngine_(name, analyzed) {
  return /\.(docx|pdf)$/i.test(name) && !apLocalReadIsReal_(analyzed);
}

/** Where a file goes under the Autopilot folder: [project or «General», type, month]. A file that could not be read goes to «Other files». */
function apFilePath_(analyzed, month, engineKind) {
  var r = analyzed && analyzed.status === "READ" ? analyzed.result : null, t = AP_T;
  var type = engineKind === "invoice" ? t.folderInvoices : engineKind === "inspectionRequest" ? t.folderWir : engineKind === "paymentClaim" ? t.folderClaims
    : r && r.template === "dailyReport" ? t.folderDaily : r && r.template === "invoices" ? t.folderInvoices : t.folderOther;
  var project = r && r.template === "dailyReport" && r.header && r.header.project ? String(r.header.project).replace(/[\\/:*?"<>|]/g, " ").trim().slice(0, 80) : "";
  return [project || t.folderNoProject, type, month];
}
function apIso_(d) { var p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }

/** Switches every text to one language (unknown values fall back to Arabic). */
function apUseLanguage_(lang) { AP_LANG = AP_I18N[lang] ? lang : "ar"; AP_TABS = AP_I18N[AP_LANG].tabs; AP_T = AP_I18N[AP_LANG].w; return AP_LANG; }
function apSection_(key) { return AP_I18N[AP_LANG].section[key]; }

/** A run is written to the runs tab when it did something, failed, or when an hour passed since the last line (so a scheduled trigger leaves a trace). */
var AP_HEARTBEAT_MINUTES = 60;
function apRunRow_(summary, how, when) {
  return [when, how === "trigger" ? AP_T.howTrigger : AP_T.howManual, summary.messages, summary.files, summary.skipped, summary.drafts, summary.issues, summary.errors.join(" | "), AP_VERSION];
}
function apShouldLogRun_(summary, lastLoggedMs, nowMs) {
  return summary.messages > 0 || summary.files > 0 || summary.errors.length > 0 || !lastLoggedMs || nowMs - lastLoggedMs >= AP_HEARTBEAT_MINUTES * 60000;
}

var AP_MAX_BYTES = 10 * 1024 * 1024;

function apText_(v) { return v == null ? "" : String(v); }
/** A value Sheets must keep as text (leading zeros, ids, hashes): written with a leading apostrophe. */
/** The month of a register date («01/12/2026», «2026-12-01», a Date) as «2026-12»; «—» when there is none. */
function apMonthOf_(v) {
  if (v instanceof Date) return v.getFullYear() + "-" + ("0" + (v.getMonth() + 1)).slice(-2);
  var s = apLatinDigits_(String(v || "").replace(/^'/, "")), m;
  if ((m = /^(\d{4})-(\d{1,2})-\d{1,2}/.exec(s))) return m[1] + "-" + ("0" + m[2]).slice(-2);
  if ((m = /^\d{1,2}[\/.-](\d{1,2})[\/.-](\d{4})/.exec(s))) return m[2] + "-" + ("0" + m[1]).slice(-2);
  return "—";
}
/**
 * «ملخص الشهر»: one row a month, newest first, from the invoice and claim registers. A duplicate (its amounts moved into its alert) is counted apart,
 * not in the totals. «Rows with an alert» counts register rows whose alerts hold more than the printed-number note. Files that could not be read are
 * not in a register: they stay in «التنبيهات».
 */
function apMonthRows_(invRows, claimRows) {
  var cols = AP_COLS.regInvoices, cc = AP_COLS.regClaims, by = {}, note = AP_T.printedAs("");
  var real = function (alerts) { return String(alerts || "").split(" | ").filter(function (a) { return a && a.indexOf(note) !== 0; }).length > 0; };
  var row = function (m) { return by[m] || (by[m] = { invoices: 0, subtotal: 0, vat: 0, total: 0, dup: 0, claims: 0, claimsThis: 0, open: 0 }); };
  var n = function (v) { return typeof v === "number" ? v : 0; };
  (invRows || []).forEach(function (r) {
    var x = row(apMonthOf_(r[cols.indexOf("date")])), total = r[cols.indexOf("total")];
    if (typeof total === "number") { x.invoices++; x.subtotal += n(r[cols.indexOf("subtotal")]); x.vat += n(r[cols.indexOf("vat")]); x.total += total; } else x.dup++;
    if (real(r[cols.indexOf("alerts")]) || n(r[cols.indexOf("needsReview")]) > 0) x.open++;
  });
  (claimRows || []).forEach(function (r) {
    var x = row(apMonthOf_(r[cc.indexOf("period")]));
    x.claims++; x.claimsThis += n(r[cc.indexOf("thisPeriod")]);
    if (real(r[cc.indexOf("alerts")]) || n(r[cc.indexOf("needsReview")]) > 0) x.open++;
  });
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  return Object.keys(by).sort().reverse().map(function (m) { var x = by[m]; return [m, x.invoices, r2(x.subtotal), r2(x.vat), r2(x.total), x.dup, x.claims, r2(x.claimsThis), x.open]; });
}
function apKeep_(v) { return v == null || v === "" ? "" : "'" + String(v); }
/** Arabic-Indic and Persian digits to Latin, and ٬ ٫ between digits to , . — so the sheet's own search, filter and sort find «١٠٠٣» as 1003. */
function apLatinDigits_(v) {
  return String(v).replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }).replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06f0); })
    .replace(/(\d)٬(?=\d)/g, "$1,").replace(/(\d)٫(?=\d)/g, "$1.");
}
function apNum_(v) { var n = ZDE.num(v); return n == null ? apText_(v) : n; }

/** The keys already in the ledger: "messageId|sha256" (this file in this message) and "sha256" (this file in any message). */
function apLedger_(inboxRows) {
  var byMessage = {}, byFile = {}, tplByFile = {};
  for (var i = 0; i < inboxRows.length; i++) {
    var r = inboxRows[i], id = String(r[1] || "").replace(/^'/, ""), sha = String(r[6] || "").replace(/^'/, "");
    if (!id) continue;
    byMessage[id + "|" + sha] = true;
    // the first copy's Drive link, so a repeat points to it instead of filing a second copy
    if (sha && sha !== "-" && !byFile[sha]) byFile[sha] = String(r[11] || "") || true;
    // and its kind as first read, so the repeat's row names it the same (the local reader alone took an invoice copy for a daily report)
    if (sha && sha !== "-" && !tplByFile[sha] && r[7]) tplByFile[sha] = String(r[7]);
  }
  return { byMessage: byMessage, byFile: byFile, tplByFile: tplByFile };
}

/** Reads and checks one attachment. Never throws: unreadable or unsupported files come back as an issue. */
function apAnalyze_(name, bytes) {
  if (bytes.length > AP_MAX_BYTES) return { status: "TOO_LARGE", template: null, issues: [{ severity: "error", code: "TOO_LARGE", section: "file", line: null, detail: String(bytes.length) }] };
  var read;
  try { read = ZDE.readFile(name, bytes); }
  catch (e) {
    var code = /^(PDF_NEXT|OLD_FORMAT|UNSUPPORTED)$/.test(e && e.message) ? e.message : "UNREADABLE";
    return { status: code, template: null, issues: [{ severity: code === "UNREADABLE" ? "error" : "warn", code: code, section: "file", line: null, detail: code === "UNREADABLE" ? String(e && e.message || e) : null }] };
  }
  var result = ZDE.extract(read);
  return { status: "READ", template: result.template, result: result, records: ZDE.records(result), issues: result.issues };
}

/** An engine field's name as the register's own column calls it (invoiceNo → «رقم الفاتورة»), in the sheet's language. */
function apFieldName_(key) {
  for (var tab in AP_COLS) { var at = AP_COLS[tab].indexOf(key); if (at >= 0 && /^reg/.test(tab) && AP_TABS[tab]) return AP_TABS[tab].headers[at]; }
  return key;
}
function apIssueText_(i) {
  var pack = AP_I18N[AP_LANG], t = pack.issue[i.code] || i.code;
  if (i.code === "FIELD_REVIEW" && i.field) return t + ": " + apFieldName_(i.field) + " (" + (i.reasons || []).map(function (r) { return pack.review[r] || r; }).join(pack.w.sep) + ")";
  if (i.code === "FIELD_REVIEW" && i.detail) return t + ": " + i.detail;
  if (i.code === "SECTION_MISSING") t += ": " + (pack.section[i.section] || i.section);
  if ((i.code === "COLUMN_MISSING" || i.code === "REQUIRED_EMPTY") && i.detail) t += ": " + (pack.field[i.detail] || i.detail);
  return t;
}

/** One line of the follow-up draft for an issue, in plain words, with the numbers. */
function apIssueLine_(i, fileName) {
  var where = [];
  if (i.section && apSection_(i.section) && i.code !== "SECTION_MISSING") where.push(apSection_(i.section));
  if (i.line) where.push(AP_T.line + i.line);
  var detail = "";
  if (i.code === "TOTAL_MISMATCH" && i.detail) {
    var m = /^(?:(\w+): )?(-?[\d.]+) ≠ (-?[\d.]+)$/.exec(i.detail);
    if (m) detail = AP_T.fileSays(m[3], m[2]);
  } else if (i.detail && i.code !== "COLUMN_MISSING" && i.code !== "REQUIRED_EMPTY" && i.code !== "UNREADABLE") detail = " (" + i.detail + ")";
  return "- " + fileName + ": " + apIssueText_(i) + (where.length ? " — " + where.join(AP_T.sep) : "") + detail + ".";
}

/** The follow-up draft for one message, or null when nothing needs the sender. Written to be read and edited by a person before sending. */
function apDraftBody_(perFile) {
  var lines = [], reportRefs = [];
  for (var f = 0; f < perFile.length; f++) {
    var x = perFile[f];
    if (x.analysis && x.analysis.result && x.analysis.result.template === "dailyReport") {
      var h = x.analysis.result.header;
      reportRefs.push(AP_T.reportRef(h.reportNo, h.date));
    }
    var errs = (x.issues || []).filter(function (i) { return i.severity === "error" || /^(SECTION_MISSING|NO_DATE|NO_PROJECT|PDF_NEXT|OLD_FORMAT|UNSUPPORTED|NO_ATTACHMENT)$/.test(i.code); });
    for (var k = 0; k < errs.length; k++) lines.push(apIssueLine_(errs[k], x.name));
  }
  if (!lines.length) return null;
  var intro = reportRefs.length ? AP_T.introReport(reportRefs.join(AP_T.and)) : AP_T.introGeneric;
  return [AP_T.hello, "", intro, ""].concat(lines).concat(["", AP_T.closing]).join("\n");
}

/**
 * One pass over the label. env: listMessages(), readTab(key), appendRows(key, rows), saveFile(name, bytes, contentType, description),
 * createDraftReply(message, body), sha256(bytes), now(), stamp(date). Returns a summary for the log.
 */
function apRun(env, cfg) {
  cfg = cfg || {};
  apUseLanguage_(cfg.lang);
  var ledger = apLedger_(env.readTab("inbox"));
  var summary = { messages: 0, files: 0, written: 0, skipped: 0, sameFile: 0, drafts: 0, issues: 0, errors: [] };
  var messages = env.listMessages();
  for (var mi = 0; mi < messages.length; mi++) {
    var m = messages[mi];
    var now = env.stamp(env.now()), when = env.stamp(m.date);
    var inbox = [], issues = [], perFile = [], data = { reports: [], manpower: [], equipment: [], work: [], invoices: [] };
    var atts = m.attachments || [];
    if (!atts.length) {
      if (!ledger.byMessage[m.id + "|-"]) {
        var noAtt = { severity: "warn", code: "NO_ATTACHMENT", section: "message", line: null, detail: null };
        inbox.push([now, apKeep_(m.id), m.from, m.subject, when, "", "-", "", AP_T.noAttachment, 0, 1, "", m.link || "", ""]);
        issues.push([now, apKeep_(m.id), "", AP_T.warn, apSection_("message"), "", apIssueText_(noAtt), ""]);
        perFile.push({ name: AP_T.message, issues: [noAtt] });
        ledger.byMessage[m.id + "|-"] = true;
      } else summary.skipped++;
    }
    for (var ai = 0; ai < atts.length; ai++) {
      var a = atts[ai], bytes = a.bytes(), sha = env.sha256(bytes);
      if (ledger.byMessage[m.id + "|" + sha]) { summary.skipped++; continue; }
      summary.files++;
      var sameFile = !!ledger.byFile[sha];
      // read first, so the copy is filed where a person would look for it: project, then type, then month (step 2 of the document employee)
      var analyzed = apAnalyze_(a.name, bytes);
      // step 3: a Word file the local reader does not know, or a PDF, goes to the one DASHIO engine (when it is set up); its kinds fill the registers
      var engine = null, engineKind = null;
      if (!sameFile && env.engineRead && apUsesEngine_(a.name, analyzed)) {
        // the history holds this message's own rows too: the same invoice twice in one email (a PDF and a Word copy, written together after the message) is a duplicate
        var tried = env.engineRead(a.name, bytes, function () { var h = []; for (var kind in AP_REGISTERS) h = h.concat(apHistory_(kind, env.readTab(AP_REGISTERS[kind]).concat(data[AP_REGISTERS[kind]] || []))); return h.slice(-500); });
        if (tried && tried.answer && tried.answer.read && AP_REGISTERS[tried.answer.kind]) { engine = tried.answer; engineKind = engine.kind; }
        else if (tried && tried.error) analyzed.issues = analyzed.issues.concat([{ severity: "warn", code: "ENGINE_UNAVAILABLE", section: "file", line: null, detail: tried.error }]);
      }
      if (engine) analyzed = { status: "ENGINE", template: engineKind, issues: apEngineIssues_(engine) };
      var an = sameFile ? { status: "SAME_FILE", template: analyzed.template, issues: [{ severity: "warn", code: "SAME_FILE_EARLIER", section: "file", line: null, detail: null }] } : analyzed;
      // a file already received is not filed again (it would be a second copy, in a folder chosen without its reading): the row links to the first copy
      var saved = sameFile ? { url: typeof ledger.byFile[sha] === "string" ? ledger.byFile[sha] : "" }
        : env.saveFile(env.stamp(m.date, "yyyy-MM-dd") + " — " + a.name, bytes, a.contentType, "DASHIO Autopilot: " + m.subject + " — " + m.from, apFilePath_(analyzed, env.stamp(m.date, "yyyy-MM"), engineKind));
      var errCount = an.issues.filter(function (i) { return i.severity === "error"; }).length;
      var warnCount = an.issues.length - errCount;
      var status = an.status === "READ" || an.status === "ENGINE" ? (errCount ? AP_T.readErrors : warnCount ? AP_T.readWarnings : AP_T.readClean) : an.status === "SAME_FILE" ? AP_T.duplicate : apIssueText_(an.issues[0]);
      var tplName = { dailyReport: AP_T.tplDaily, invoices: AP_T.tplInvoices, invoice: AP_T.tplInvoice, inspectionRequest: AP_T.tplWir, paymentClaim: AP_T.tplClaim }[an.template] || "";
      if (sameFile && ledger.tplByFile[sha] !== undefined) tplName = ledger.tplByFile[sha];
      else if (!sameFile && sha && !(sha in ledger.tplByFile)) ledger.tplByFile[sha] = tplName;
      inbox.push([now, apKeep_(m.id), m.from, m.subject, when, a.name, apKeep_(sha), tplName, status, errCount, warnCount, saved.url, m.link || "", ""]);
      for (var ii = 0; ii < an.issues.length; ii++) {
        var is = an.issues[ii];
        issues.push([now, apKeep_(m.id), a.name, is.severity === "error" ? AP_T.error : AP_T.warn, apSection_(is.section) || is.section || "", is.line || "", apIssueText_(is), is.detail || ""]);
      }
      summary.issues += an.issues.length;
      if (sameFile) summary.sameFile++;
      if (engine) {
        var regTab = AP_REGISTERS[engineKind];
        if (!data[regTab]) data[regTab] = [];
        var printed = {};
        var regRow = apRegisterFields_(regTab).map(function (k) { var v = engine.fields ? engine.fields[k] : null; if (v == null) return ""; if (typeof v === "number") return v; var l = apLatinDigits_(v); if (l !== String(v)) printed[k] = String(v); return apKeep_(l); });
        var regAlerts = an.issues.map(apIssueText_);
        // the number as printed stays readable next to it, in the row's alerts
        var firstKey = apRegisterFields_(regTab)[0];
        if (printed[firstKey]) regAlerts.push(AP_T.printedAs(printed[firstKey]));
        // an invoice the register already holds (same number and seller) keeps its row and its alert, but its amounts move into the alert, so a
        // total of the register's money columns counts that invoice once (owner's yes, 2026-12-26: 459,000 had been summed for 344,000)
        if (engineKind === "invoice" && (engine.history || []).some(function (h) { return h.code === "DUPLICATE_INVOICE"; })) {
          var keys = apRegisterFields_(regTab), money = ["subtotal", "vat", "total"].map(function (k) { var i = keys.indexOf(k), v = regRow[i]; regRow[i] = ""; return v === "" ? "—" : String(v).replace(/^'/, ""); });
          regAlerts.push(AP_T.dupNotCounted(money[0], money[1], money[2]));
        }
        data[regTab].push(regRow.concat([(engine.document && engine.document.needsReview) || 0, regAlerts.join(" | "), saved.url, apKeep_(m.id), engine.engine || ""]));
        ledger.byFile[sha] = saved.url || true;
      }
      if (an.status === "READ") {
        var r = an.result, rec = an.records;
        if (r.template === "dailyReport") {
          var h = r.header, mp = r.sections.manpower, eq = r.sections.equipment;
          data.reports.push([h.date || h.dateText || "", apKeep_(h.reportNo), h.project || "", mp ? mp.computed.total : "", mp && mp.stated ? mp.stated.total : "", eq ? eq.computed : "", eq && eq.stated != null ? eq.stated : "", status, saved.url, apKeep_(m.id)]);
          (rec.manpower || []).forEach(function (x) { data.manpower.push([h.date || "", apKeep_(h.reportNo), x.company, x.direct, x.indirect, x.total, saved.url]); });
          (rec.equipment || []).forEach(function (x) { data.equipment.push([h.date || "", apKeep_(h.reportNo), x.name, x.quantity, saved.url]); });
          (rec.work || []).forEach(function (x) { data.work.push([h.date || "", apKeep_(h.reportNo), x.area, x.activity, x.unit, x.planned, x.actual, x.variance, saved.url]); });
        } else if (r.template === "invoices") {
          (rec.lines || []).forEach(function (x) { data.invoices.push([apKeep_(x.invoiceNo), x.date, x.supplier, x.description, x.qty, x.unitPrice, x.amount, x.vat, x.total, saved.url, apKeep_(m.id)]); });
        }
        ledger.byFile[sha] = saved.url || true;
      }
      ledger.byMessage[m.id + "|" + sha] = true;
      perFile.push({ name: a.name, analysis: an, issues: sameFile ? [] : an.issues });
    }
    if (!inbox.length) continue;
    summary.messages++;
    var body = cfg.drafts === false ? null : apDraftBody_(perFile);
    if (body) {
      try { var d = env.createDraftReply(m, body); inbox[inbox.length - 1][13] = d && d.id ? AP_T.draftReady + " " + d.id : AP_T.draftReady; summary.drafts++; }
      catch (e) { inbox[inbox.length - 1][13] = AP_T.draftFailed; summary.errors.push("draft: " + (e && e.message || e)); }
    }
    // data first, the ledger row last: if a run stops half way the file is processed again rather than lost
    for (var key in data) if (data[key].length) env.appendRows(key, data[key]);
    if (issues.length) env.appendRows("issues", issues);
    env.appendRows("inbox", inbox);
    summary.written += inbox.length;
    // a document picked up by the sender or word rules gets the label too, so the person sees in Gmail what Autopilot took
    if (env.markTaken) { try { env.markTaken(m); } catch (e) { summary.errors.push("label: " + (e && e.message || e)); } }
  }
  return summary;
}
