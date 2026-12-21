// DASHIO Autopilot — core (platform free). Picks up the files that arrive in one mailbox label, keeps a copy of each in one folder, extracts
// and checks the data with the Zero Data Entry engine (ZDE), writes it to one spreadsheet and prepares a follow-up draft (never sent).
// Everything here is synchronous and talks to the outside only through `env` (see gas-adapter.js for Google Apps Script, and the
// fake in test/fake-gas.mjs). The same file runs inside the customer's own Google account and in the tests.

var AP_VERSION = "0.5.0";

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
      regClaims: { name: "سجل المستخلصات", headers: ["رقم المستخلص", "الفترة", "قيمة العقد", "حتى تاريخه", "السابق", "هذه الفترة", "نسبة المحتجزات", "المحتجزات", "الصافي", "حقول للمراجعة", "التنبيهات", "الملف في Drive", "معرّف الرسالة", "إصدار المحرك"] },
    },
    section: { header: "رأس التقرير", manpower: "القوى العاملة", equipment: "المعدات", work: "الإنجاز اليومي", lines: "بنود الفواتير", file: "الملف", message: "الرسالة" },
    field: { invoiceNo: "رقم الفاتورة", date: "التاريخ", supplier: "المورد", amount: "المبلغ" },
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
      folderDaily: "تقارير يومية", folderInvoices: "فواتير", folderOther: "ملفات أخرى", folderNoProject: "عام",
      board: ["آخر تحديث", "ملفات وصلت اليوم", "منها مقروءة سليمة", "منها فيها أخطاء أو تحذيرات", "منها نسخ مكررة (لم تُكتب بياناتها)", "مسودات رد جاهزة اليوم (لم تُرسل)", "كل الملفات منذ البدء", "ما يحتاجك الآن"],
      needsYou: function (n) { return n ? n + " ملف فيه أخطاء: راجع «التنبيهات» والمسودات في Gmail" : "لا شيء: كل ملفات اليوم سليمة"; },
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
      regClaims: { name: "Payment claims", headers: ["Claim no.", "Period", "Contract value", "To date", "Previous", "This period", "Retention %", "Retention", "Net", "Fields to review", "Alerts", "File in Drive", "Message ID", "Engine version"] },
    },
    section: { header: "Report header", manpower: "Manpower", equipment: "Equipment", work: "Daily progress", lines: "Invoice lines", file: "File", message: "Message" },
    field: { invoiceNo: "Invoice no.", date: "Date", supplier: "Supplier", amount: "Amount" },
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
      folderDaily: "Daily reports", folderInvoices: "Invoices", folderOther: "Other files", folderNoProject: "General",
      board: ["Last updated", "Files received today", "Read clean", "With errors or warnings", "Copies of earlier files (data not written)", "Reply drafts ready today (not sent)", "All files since the start", "What needs you now"],
      needsYou: function (n) { return n ? n + " file(s) with errors: check \"Alerts\" and the drafts in Gmail" : "Nothing: all of today's files are clean"; },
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
/** Step 3: what the DASHIO document engine answered, as Autopilot's own issues (the engine's checks, its look at earlier documents, fields to review). */
function apEngineIssues_(answer) {
  var out = [], doc = answer.document || {};
  (doc.checks || []).forEach(function (c) { if (c.ok === false) out.push({ severity: "error", code: c.code, section: "file", line: null, detail: c.detail || null }); });
  (answer.history || []).forEach(function (h) { out.push({ severity: /^DUPLICATE_/.test(h.code) ? "error" : "warn", code: h.code, section: "file", line: null, detail: [h.detail, h.earlier].filter(Boolean).join(" — ") || null }); });
  (doc.fields || []).forEach(function (f) { if (f.review && f.review.length) out.push({ severity: "warn", code: "FIELD_REVIEW", section: "file", line: null, detail: f.key + " (" + f.review.join(", ") + ")" }); });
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
function apUsesEngine_(name, analyzed) {
  if (!/\.(docx|pdf)$/i.test(name)) return false;
  return !(analyzed.status === "READ" && (analyzed.template === "dailyReport" || analyzed.template === "invoices"));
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
function apKeep_(v) { return v == null || v === "" ? "" : "'" + String(v); }
function apNum_(v) { var n = ZDE.num(v); return n == null ? apText_(v) : n; }

/** The keys already in the ledger: "messageId|sha256" (this file in this message) and "sha256" (this file in any message). */
function apLedger_(inboxRows) {
  var byMessage = {}, byFile = {};
  for (var i = 0; i < inboxRows.length; i++) {
    var r = inboxRows[i], id = String(r[1] || "").replace(/^'/, ""), sha = String(r[6] || "").replace(/^'/, "");
    if (!id) continue;
    byMessage[id + "|" + sha] = true;
    if (sha && sha !== "-") byFile[sha] = true;
  }
  return { byMessage: byMessage, byFile: byFile };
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

function apIssueText_(i) {
  var pack = AP_I18N[AP_LANG], t = pack.issue[i.code] || i.code;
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
        var tried = env.engineRead(a.name, bytes, function () { var h = []; for (var kind in AP_REGISTERS) h = h.concat(apHistory_(kind, env.readTab(AP_REGISTERS[kind]))); return h.slice(-500); });
        if (tried && tried.answer && tried.answer.read && AP_REGISTERS[tried.answer.kind]) { engine = tried.answer; engineKind = engine.kind; }
        else if (tried && tried.error) analyzed.issues = analyzed.issues.concat([{ severity: "warn", code: "ENGINE_UNAVAILABLE", section: "file", line: null, detail: tried.error }]);
      }
      if (engine) analyzed = { status: "ENGINE", template: engineKind, issues: apEngineIssues_(engine) };
      var an = sameFile ? { status: "SAME_FILE", template: analyzed.template, issues: [{ severity: "warn", code: "SAME_FILE_EARLIER", section: "file", line: null, detail: null }] } : analyzed;
      var saved = env.saveFile(env.stamp(m.date, "yyyy-MM-dd") + " — " + a.name, bytes, a.contentType, "DASHIO Autopilot: " + m.subject + " — " + m.from, apFilePath_(analyzed, env.stamp(m.date, "yyyy-MM"), engineKind));
      var errCount = an.issues.filter(function (i) { return i.severity === "error"; }).length;
      var warnCount = an.issues.length - errCount;
      var status = an.status === "READ" || an.status === "ENGINE" ? (errCount ? AP_T.readErrors : warnCount ? AP_T.readWarnings : AP_T.readClean) : an.status === "SAME_FILE" ? AP_T.duplicate : apIssueText_(an.issues[0]);
      var tplName = { dailyReport: AP_T.tplDaily, invoices: AP_T.tplInvoices, invoice: AP_T.tplInvoice, inspectionRequest: AP_T.tplWir, paymentClaim: AP_T.tplClaim }[an.template] || "";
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
        var regRow = apRegisterFields_(regTab).map(function (k) { var v = engine.fields ? engine.fields[k] : null; return v == null ? "" : typeof v === "number" ? v : apKeep_(v); });
        data[regTab].push(regRow.concat([(engine.document && engine.document.needsReview) || 0, an.issues.map(apIssueText_).join(" | "), saved.url, apKeep_(m.id), engine.engine || ""]));
        ledger.byFile[sha] = true;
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
        ledger.byFile[sha] = true;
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
