// DASHIO Autopilot — core (platform free). Picks up the files that arrive in one mailbox label, keeps a copy of each in one folder, extracts
// and checks the data with the Zero Data Entry engine (ZDE), writes it to one spreadsheet and prepares a follow-up draft (never sent).
// Everything here is synchronous and talks to the outside only through `env` (see gas-adapter.js for Google Apps Script, and the
// fake in test/fake-gas.mjs). The same file runs inside the customer's own Google account and in the tests.

var AP_VERSION = "0.2.0";

/** The spreadsheet tabs and their headings. The inbox tab is also the ledger that stops a file from being processed twice. */
var AP_TABS = {
  inbox: { name: "الوارد", headers: ["وقت المعالجة", "معرّف الرسالة", "المرسل", "الموضوع", "تاريخ الرسالة", "الملف", "بصمة الملف SHA-256", "القالب", "الحالة", "أخطاء", "تحذيرات", "الملف في Drive", "الرسالة في Gmail", "مسودة المتابعة"] },
  reports: { name: "التقارير اليومية", headers: ["التاريخ", "رقم التقرير", "المشروع", "العمالة المحسوبة", "العمالة المكتوبة في الملف", "المعدات المحسوبة", "المعدات المكتوبة في الملف", "الحالة", "الملف في Drive", "معرّف الرسالة"] },
  manpower: { name: "العمالة", headers: ["التاريخ", "رقم التقرير", "الشركة", "مباشر", "غير مباشر", "الإجمالي", "الملف في Drive"] },
  equipment: { name: "المعدات", headers: ["التاريخ", "رقم التقرير", "المعدة", "العدد", "الملف في Drive"] },
  work: { name: "الإنجاز", headers: ["التاريخ", "رقم التقرير", "الموقع", "النشاط", "الوحدة", "المخطط", "الفعلي", "الفرق", "الملف في Drive"] },
  invoices: { name: "الفواتير", headers: ["رقم الفاتورة", "التاريخ", "المورد", "الوصف", "الكمية", "سعر الوحدة", "المبلغ", "الضريبة", "الإجمالي", "الملف في Drive", "معرّف الرسالة"] },
  issues: { name: "التنبيهات", headers: ["وقت المعالجة", "معرّف الرسالة", "الملف", "الخطورة", "القسم", "السطر", "التنبيه", "التفاصيل"] },
  runs: { name: "التشغيلات", headers: ["وقت التشغيل", "طريقة التشغيل", "رسائل عولجت", "ملفات جديدة", "سبق معالجتها (لم تُكرر)", "مسودات", "تنبيهات", "أخطاء التشغيل", "إصدار Autopilot"] },
};
/** A run is written to «التشغيلات» when it did something, failed, or when an hour passed since the last line (so a scheduled trigger leaves a trace). */
var AP_HEARTBEAT_MINUTES = 60;
function apRunRow_(summary, how, when) {
  return [when, how === "trigger" ? "مجدول (كل 5 دقائق)" : "يدوي", summary.messages, summary.files, summary.skipped, summary.drafts, summary.issues, summary.errors.join(" | "), AP_VERSION];
}
function apShouldLogRun_(summary, lastLoggedMs, nowMs) {
  return summary.messages > 0 || summary.files > 0 || summary.errors.length > 0 || !lastLoggedMs || nowMs - lastLoggedMs >= AP_HEARTBEAT_MINUTES * 60000;
}

var AP_SECTION_AR = { header: "رأس التقرير", manpower: "القوى العاملة", equipment: "المعدات", work: "الإنجاز اليومي", lines: "بنود الفواتير", file: "الملف", message: "الرسالة" };
var AP_FIELD_AR = { invoiceNo: "رقم الفاتورة", date: "التاريخ", supplier: "المورد", amount: "المبلغ" };
var AP_ISSUE_AR = {
  TOTAL_MISMATCH: "الإجمالي المكتوب في الملف لا يساوي مجموع الأسطر",
  ROW_TOTAL_MISMATCH: "إجمالي السطر لا يساوي مجموع خانتيه",
  DUPLICATE_ROW: "سطر مكرر",
  NO_NAME: "سطر فيه أرقام بلا اسم",
  BAD_COUNT: "عدد غير صحيح",
  NOT_A_NUMBER: "قيمة ليست رقماً",
  VARIANCE_MISMATCH: "الفرق لا يساوي الفعلي ناقص المخطط",
  NO_UNIT: "الوحدة غير مكتوبة",
  NO_DATE: "تاريخ التقرير غير مكتوب",
  DATE_UNREADABLE: "تاريخ لا يمكن قراءته",
  NO_PROJECT: "اسم المشروع غير مكتوب",
  SECTION_MISSING: "قسم ناقص في التقرير",
  COLUMN_MISSING: "عمود أساسي غير موجود",
  REQUIRED_EMPTY: "خانة أساسية فارغة",
  LINE_MATH: "الكمية × سعر الوحدة لا تساوي المبلغ",
  VAT_NOT_15: "الضريبة ليست 15% من المبلغ",
  TOTAL_MATH: "المبلغ + الضريبة لا يساوي الإجمالي",
  NO_ATTACHMENT: "الرسالة بلا مرفق",
  PDF_NEXT: "ملف PDF: قراءته الآلية في المرحلة التالية",
  OLD_FORMAT: "صيغة قديمة (doc أو xls)",
  UNSUPPORTED: "نوع ملف غير مدعوم",
  UNREADABLE: "تعذّرت قراءة الملف",
  TOO_LARGE: "الملف أكبر من الحد المسموح",
  SAME_FILE_EARLIER: "الملف نفسه وصل سابقاً في رسالة أخرى، فلم تُكتب بياناته مرة ثانية",
};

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
  var t = AP_ISSUE_AR[i.code] || i.code;
  if (i.code === "SECTION_MISSING") t += ": " + (AP_SECTION_AR[i.section] || i.section);
  if ((i.code === "COLUMN_MISSING" || i.code === "REQUIRED_EMPTY") && i.detail) t += ": " + (AP_FIELD_AR[i.detail] || i.detail);
  return t;
}

/** One line of the follow-up draft for an issue, in plain words, with the numbers. */
function apIssueLine_(i, fileName) {
  var where = [];
  if (i.section && AP_SECTION_AR[i.section] && i.code !== "SECTION_MISSING") where.push(AP_SECTION_AR[i.section]);
  if (i.line) where.push("السطر " + i.line);
  var detail = "";
  if (i.code === "TOTAL_MISMATCH" && i.detail) {
    var m = /^(?:(\w+): )?(-?[\d.]+) ≠ (-?[\d.]+)$/.exec(i.detail);
    if (m) detail = "، المكتوب " + m[3] + " ومجموع الأسطر " + m[2];
  } else if (i.detail && i.code !== "COLUMN_MISSING" && i.code !== "REQUIRED_EMPTY" && i.code !== "UNREADABLE") detail = " (" + i.detail + ")";
  return "- " + fileName + ": " + apIssueText_(i) + (where.length ? " — " + where.join("، ") : "") + detail + ".";
}

/** The follow-up draft for one message, or null when nothing needs the sender. Written to be read and edited by a person before sending. */
function apDraftBody_(perFile) {
  var lines = [], reportRefs = [];
  for (var f = 0; f < perFile.length; f++) {
    var x = perFile[f];
    if (x.analysis && x.analysis.result && x.analysis.result.template === "dailyReport") {
      var h = x.analysis.result.header;
      reportRefs.push("تقرير الموقع" + (h.reportNo ? " رقم " + h.reportNo : "") + (h.date ? " بتاريخ " + h.date : ""));
    }
    var errs = (x.issues || []).filter(function (i) { return i.severity === "error" || /^(SECTION_MISSING|NO_DATE|NO_PROJECT|PDF_NEXT|OLD_FORMAT|UNSUPPORTED|NO_ATTACHMENT)$/.test(i.code); });
    for (var k = 0; k < errs.length; k++) lines.push(apIssueLine_(errs[k], x.name));
  }
  if (!lines.length) return null;
  var intro = reportRefs.length ? "استلمنا " + reportRefs.join(" و") + "، وقبل اعتماده نرجو مراجعة الملاحظات التالية:" : "استلمنا رسالتكم، وقبل اعتماد البيانات نرجو مراجعة الملاحظات التالية:";
  return ["السلام عليكم،", "", intro, ""].concat(lines).concat(["", "نرجو إرسال النسخة المصححة أو تأكيد الأرقام، وشكراً لكم."]).join("\n");
}

/**
 * One pass over the label. env: listMessages(), readTab(key), appendRows(key, rows), saveFile(name, bytes, contentType, description),
 * createDraftReply(message, body), sha256(bytes), now(), stamp(date). Returns a summary for the log.
 */
function apRun(env, cfg) {
  cfg = cfg || {};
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
        inbox.push([now, apKeep_(m.id), m.from, m.subject, when, "", "-", "", "بلا مرفق", 0, 1, "", m.link || "", ""]);
        issues.push([now, apKeep_(m.id), "", "تحذير", AP_SECTION_AR.message, "", apIssueText_(noAtt), ""]);
        perFile.push({ name: "الرسالة", issues: [noAtt] });
        ledger.byMessage[m.id + "|-"] = true;
      } else summary.skipped++;
    }
    for (var ai = 0; ai < atts.length; ai++) {
      var a = atts[ai], bytes = a.bytes(), sha = env.sha256(bytes);
      if (ledger.byMessage[m.id + "|" + sha]) { summary.skipped++; continue; }
      summary.files++;
      var saved = env.saveFile(env.stamp(m.date, "yyyy-MM-dd") + " — " + a.name, bytes, a.contentType, "DASHIO Autopilot: " + m.subject + " — " + m.from);
      var sameFile = !!ledger.byFile[sha];
      var an = sameFile ? { status: "SAME_FILE", template: null, issues: [{ severity: "warn", code: "SAME_FILE_EARLIER", section: "file", line: null, detail: null }] } : apAnalyze_(a.name, bytes);
      var errCount = an.issues.filter(function (i) { return i.severity === "error"; }).length;
      var warnCount = an.issues.length - errCount;
      var status = an.status === "READ" ? (errCount ? "مقروء — فيه أخطاء" : warnCount ? "مقروء — فيه تحذيرات" : "مقروء — سليم") : an.status === "SAME_FILE" ? "مكرر — لم تُكتب بياناته" : apIssueText_(an.issues[0]);
      inbox.push([now, apKeep_(m.id), m.from, m.subject, when, a.name, apKeep_(sha), an.template === "dailyReport" ? "تقرير موقع يومي" : an.template === "invoices" ? "فواتير موردين" : "", status, errCount, warnCount, saved.url, m.link || "", ""]);
      for (var ii = 0; ii < an.issues.length; ii++) {
        var is = an.issues[ii];
        issues.push([now, apKeep_(m.id), a.name, is.severity === "error" ? "خطأ" : "تحذير", AP_SECTION_AR[is.section] || is.section || "", is.line || "", apIssueText_(is), is.detail || ""]);
      }
      summary.issues += an.issues.length;
      if (sameFile) summary.sameFile++;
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
      try { var d = env.createDraftReply(m, body); inbox[inbox.length - 1][13] = d && d.id ? "جاهزة (لم تُرسل) " + d.id : "جاهزة (لم تُرسل)"; summary.drafts++; }
      catch (e) { inbox[inbox.length - 1][13] = "تعذّر إنشاؤها"; summary.errors.push("draft: " + (e && e.message || e)); }
    }
    // data first, the ledger row last: if a run stops half way the file is processed again rather than lost
    for (var key in data) if (data[key].length) env.appendRows(key, data[key]);
    if (issues.length) env.appendRows("issues", issues);
    env.appendRows("inbox", inbox);
    summary.written += inbox.length;
  }
  return summary;
}
