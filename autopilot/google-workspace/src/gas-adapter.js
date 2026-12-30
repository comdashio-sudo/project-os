// DASHIO Autopilot — Google Apps Script side. Runs inside the customer's own Google account: it reads ONLY the threads that carry the
// Autopilot label, writes ONLY to the Autopilot folder and spreadsheet, and creates drafts that a person reviews and sends. It never sends
// mail to anyone else: apSendSelfTest(), the morning summary and the alert on a stopped scheduled check go to the account itself only.
//
// Menu of functions to run from the editor:
//   apSetup()          once: checks/creates the label, folder and spreadsheet, prepares the tabs, starts the 5-minute trigger
//   apRunNow()         one pass now (the trigger calls apTrigger_)
//   apSendSelfTest()   mails this account a synthetic site report (Word) and labels it, so the next pass picks it up
//   apStop()           removes the trigger
//   apSetIntake("a@x.com, b@y.com", "daily report, تقرير")   also pick up documents from these senders or with these words in the subject, no label needed
//   apMakeEngineKey()  makes a new engine key in this account and turns the engine on; the key shows once in the execution log, for Vercel
//   apCheckEngine()    sends DASHIO's engine one synthetic invoice and says whether it answered (the scheduled check does it hourly until it works)
//   apSetEngine("https://<DASHIO address>/api/engine/documents/read", "<secret>")   reads invoices, inspection requests, payment claims and PDFs with DASHIO's engine
//   apSetLanguage("en") or apSetLanguage("ar")   the language of the sheet, the alerts, the drafts and these messages (Arabic by default)
//   apMorning()        mails this account the morning summary now (apSetup schedules it every day at 7; apSetMorning(8) or apSetMorning("off") changes that)

var AP_ENGINE_URL_DEFAULT = "https://dashio.tasleemsa.com/api/engine/documents/read";
var AP_DEFAULTS = { label: "DASHIO Autopilot", folderId: "", sheetId: "", folderName: "DASHIO Autopilot", sheetName: "DASHIO Autopilot — السجل / Log", everyMinutes: 5, maxThreads: 20, lang: "ar", morningHour: 7 };

function apProps_() { return PropertiesService.getScriptProperties(); }
function apConfig_() {
  var p = apProps_();
  return {
    label: p.getProperty("AP_LABEL") || AP_DEFAULTS.label,
    folderId: p.getProperty("AP_FOLDER_ID") || AP_DEFAULTS.folderId,
    sheetId: p.getProperty("AP_SHEET_ID") || AP_DEFAULTS.sheetId,
    drafts: p.getProperty("AP_DRAFTS") !== "off",
    maxThreads: Number(p.getProperty("AP_MAX_THREADS") || AP_DEFAULTS.maxThreads),
    lang: apUseLanguage_(p.getProperty("AP_LANG") || AP_DEFAULTS.lang),
    senders: apList_(p.getProperty("AP_SENDERS")), words: apList_(p.getProperty("AP_WORDS")),
    engineUrl: p.getProperty("AP_ENGINE_URL") || "", engineSecret: p.getProperty("AP_ENGINE_SECRET") || "",
    morningHour: p.getProperty("AP_MORNING_HOUR") === "off" ? "off" : Number(p.getProperty("AP_MORNING_HOUR") || AP_DEFAULTS.morningHour),
  };
}

function apList_(text) { return String(text || "").split(/[,،\n]/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 30); }
/** The Gmail search for documents that need no label (step 2): any of the senders, or any of the words in the subject, with an attachment, from the last 14 days. */
function apIntakeQuery_(cfg) {
  var terms = cfg.senders.map(function (x) { return "from:" + x.replace(/[\s{}()"]/g, ""); }).concat(cfg.words.map(function (w) { return 'subject:"' + w.replace(/"/g, "") + '"'; }));
  return terms.length ? "has:attachment newer_than:14d {" + terms.join(" ") + "}" : null;
}
function apToSigned_(bytes) { var out = new Array(bytes.length); for (var i = 0; i < bytes.length; i++) out[i] = bytes[i] > 127 ? bytes[i] - 256 : bytes[i]; return out; }
function apToUnsigned_(bytes) { var out = new Uint8Array(bytes.length); for (var i = 0; i < bytes.length; i++) out[i] = bytes[i] & 255; return out; }
function apSha256_(bytes) {
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, apToSigned_(bytes));
  return d.map(function (b) { return ((b & 255) + 256).toString(16).slice(1); }).join("");
}

// DASHIO's identity in the customer's sheet (owner, 2026-12-21: the logo's colours and nothing else): the header row in DASHIO navy with white
// bold text, the one accent (the logo's aqua) on the «Today» board only, amber on the alerts tab (warnings are the one place for a warning colour), and
// the platform's Arabic font, IBM Plex Sans Arabic (a Google font, so Sheets has it).
// owner, 2026-12-22 20:47: DASHIO is navy + turquoise (no indigo): the brand navy for headers and tabs, the night navy for the mail heading
var AP_BRAND = { navy: "#123A63", night: "#0B1A2E", aqua: "#2ED3C6", white: "#FFFFFF", amber: "#F59E0B", font: "IBM Plex Sans Arabic" };
function apBrandTab_(sh, key) {
  var spec = AP_TABS[key];
  sh.getRange(1, 1, Math.max(1, sh.getMaxRows()), spec.headers.length).setFontFamily(AP_BRAND.font);
  sh.getRange(1, 1, 1, spec.headers.length).setBackground(AP_BRAND.navy).setFontColor(AP_BRAND.white).setFontWeight("bold");
  sh.setTabColor(key === "summary" ? AP_BRAND.aqua : key === "issues" ? AP_BRAND.amber : AP_BRAND.navy);
}

function apTab_(ss, key) {
  var spec = AP_TABS[key], sh = ss.getSheetByName(spec.name);
  if (!sh) {
    // «Today» is the first tab the person sees; the others follow in order
    sh = key === "summary" ? ss.insertSheet(spec.name, 0) : ss.insertSheet(spec.name);
    sh.setRightToLeft(true);
  }
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, spec.headers.length).setValues([spec.headers]);
    sh.setFrozenRows(1);
    apBrandTab_(sh, key);
  }
  return sh;
}

function apGasEnv_(cfg) {
  var ss = SpreadsheetApp.openById(cfg.sheetId), folder = DriveApp.getFolderById(cfg.folderId), tz = Session.getScriptTimeZone();
  return {
    listMessages: function () {
      var label = GmailApp.getUserLabelByName(cfg.label), query = apIntakeQuery_(cfg);
      var threads = label ? label.getThreads(0, cfg.maxThreads) : [], seen = {};
      threads.forEach(function (t) { seen[t.getId()] = true; });
      if (query) GmailApp.search(query, 0, cfg.maxThreads).forEach(function (t) { if (!seen[t.getId()]) { seen[t.getId()] = true; threads.push(t); } });
      var out = [];
      for (var t = 0; t < threads.length; t++) {
        var link = threads[t].getPermalink(), msgs = threads[t].getMessages();
        for (var i = 0; i < msgs.length; i++) {
          var m = msgs[i];
          if (m.isDraft() || m.isInTrash()) continue;
          out.push({
            id: m.getId(), threadId: threads[t].getId(), thread: threads[t], from: m.getFrom(), subject: m.getSubject(), date: m.getDate(), link: link, gas: m,
            attachments: m.getAttachments({ includeInlineImages: false }).map(function (a) {
              return { name: a.getName(), contentType: a.getContentType(), bytes: function () { return apToUnsigned_(a.getBytes()); } };
            }),
          });
        }
      }
      return out;
    },
    /** Rewrites the «Today» board from the inbox tab (values, not formulas, so the figures are the ones the tests check). */
    writeBoard: function (nowDate) {
      var rows = apBoardRows_(this.readTab("inbox"), this.stamp(nowDate, "yyyy-MM-dd HH:mm"), this.stamp(nowDate, "yyyy-MM-dd"));
      apTab_(ss, "summary").getRange(2, 1, rows.length, 2).setValues(rows);
    },
    /** Rewrites «ملخص الشهر» from the registers (values, so the figures are the ones the tests check); rows left over from a longer table are blanked. */
    writeMonth: function () {
      var rows = apMonthRows_(this.readTab("regInvoices"), this.readTab("regClaims")), sh = apTab_(ss, "month"), w = AP_TABS.month.headers.length;
      var keep = Math.max(rows.length, sh.getLastRow() - 1), out = rows.slice();
      while (out.length < keep) { var blank = []; for (var i = 0; i < w; i++) blank.push(""); out.push(blank); }
      if (out.length) sh.getRange(2, 1, out.length, w).setValues(out);
    },
    readTab: function (key) { var sh = apTab_(ss, key), n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, AP_TABS[key].headers.length).getValues(); },
    appendRows: function (key, rows) {
      var sh = apTab_(ss, key), w = AP_TABS[key].headers.length;
      var padded = rows.map(function (r) { var x = r.slice(0, w); while (x.length < w) x.push(""); return x; });
      sh.getRange(sh.getLastRow() + 1, 1, padded.length, w).setValues(padded);
    },
    /** Step 3: one file to the DASHIO document engine (read in memory there, nothing kept). Null when it is not set up; {error} when it did not answer. */
    engineRead: cfg.engineUrl && cfg.engineSecret ? function (name, bytes, history) {
      try {
        var res = UrlFetchApp.fetch(cfg.engineUrl, { method: "post", contentType: "application/json", muteHttpExceptions: true, headers: { Authorization: "Bearer " + cfg.engineSecret },
          payload: JSON.stringify({ fileName: name, fileBase64: Utilities.base64Encode(apToSigned_(bytes)), history: history() }) });
        var code = res.getResponseCode(), json = {};
        try { json = JSON.parse(res.getContentText()); } catch (e) { /* not JSON */ }
        return code === 200 ? { answer: json } : { error: String(code) + (json.code ? " " + json.code : "") };
      } catch (e) { return { error: String(e && e.message || e).slice(0, 120) }; }
    } : null,
    markTaken: function (message) { var l = GmailApp.getUserLabelByName(cfg.label) || GmailApp.createLabel(cfg.label); if (message.thread) message.thread.addLabel(l); },
    saveFile: function (name, bytes, contentType, description, path) {
      var target = folder;
      // project / type / month under the Autopilot folder, made on first use
      (path || []).forEach(function (part) { var it = target.getFoldersByName(part); target = it.hasNext() ? it.next() : target.createFolder(part); });
      var f = target.createFile(Utilities.newBlob(apToSigned_(bytes), contentType || "application/octet-stream", name));
      f.setDescription(description);
      return { id: f.getId(), url: f.getUrl() };
    },
    createDraftReply: function (message, body) { var d = message.gas.createDraftReply(body); return { id: d.getId() }; },
    sha256: apSha256_,
    now: function () { return new Date(); },
    stamp: function (date, fmt) { return Utilities.formatDate(date, tz, fmt || "yyyy-MM-dd HH:mm"); },
  };
}

// Owner, 2026-12-21: every step a person runs ends with one clear message, saying what happened and what to do next. It goes to the execution log
// (the panel under the editor) and, when the sheet is open in the browser, as a note in its corner too.
function apSay_(text, sheetId) {
  Logger.log(text);
  try { if (sheetId) SpreadsheetApp.openById(sheetId).toast(text, "DASHIO Autopilot", 15); } catch (e) { /* the note is a courtesy; the log has the message */ }
  return text;
}
// What a person reads after each step, in both languages (AP_LANG picks one). Each says what happened, then the next step.
var AP_SAY = {
  ar: {
    failed: function (e) { return "توقّف التشغيل بخطأ: " + e + "\nالخطوة التالية: شغّل apRunNow مرة أخرى. إن تكرر الخطأ فأرسل هذا السطر إلى الدعم."; },
    nothing: function (label) { return "لا جديد: لا توجد رسالة جديدة عليها التصنيف «" + label + "».\nالخطوة التالية: ضع التصنيف على رسالة فيها ملف Word أو Excel أو CSV، أو شغّل apSendSelfTest لتجربة بتقرير اصطناعي."; },
    done: function (s, url) { return "اكتمل التشغيل: رسائل جديدة " + s.messages + "، ملفات جديدة " + s.files + (s.sameFile ? " (منها " + s.sameFile + " نسخة من ملف سبق استلامه، لم تُكتب بياناتها مرة ثانية)" : "") + "، مسودات رد " + s.drafts + " (لم تُرسل)، تنبيهات " + s.issues + ".\nالخطوة التالية: افتح الجدول وراجع تبويب «" + AP_I18N.ar.tabs.inbox.name + "» ثم «" + AP_I18N.ar.tabs.issues.name + "»، والمسودات في Gmail: " + url; },
    setup: function (label, minutes, url) { return "تم الإعداد (DASHIO Autopilot " + AP_VERSION + "). سيفحص Autopilot الرسائل التي عليها التصنيف «" + label + "» كل " + minutes + " دقائق، وجدولك: " + url + "\nالخطوة التالية: شغّل apSendSelfTest لترسل لنفسك تقريراً اصطناعياً، ثم انتظر حتى " + minutes + " دقائق أو شغّل apRunNow."; },
    morningAt: function (h) { return h === "off" ? "ملخص الصباح موقوف.\nلتشغيله: شغّل apSetMorning(7)." : "سيصلك ملخص الصباح على بريدك هذا كل يوم الساعة " + h + ":00: ما وصل خلال 24 ساعة وما يحتاجك. لا يُرسل لأحد غيرك، ولا يُرسل في يوم بلا جديد.\nلتغيير الموعد: apSetMorning(8)، ولإيقافه: apSetMorning(\"off\")."; },
    morningSent: function (me) { return "أُرسل ملخص الصباح إلى " + me + " (بريدك أنت فقط).\nالخطوة التالية: افتحه في Gmail وراجع ما يحتاجك."; },
    morningNothing: "لا جديد خلال آخر 24 ساعة، فلم يُرسل ملخص.\nالخطوة التالية: شغّل apSendSelfTest ثم apRunNow لتجربة الملخص.",
    morningBadHour: "الساعة يجب أن تكون من 0 إلى 23، أو \"off\". لم يتغير شيء.\nمثال: apSetMorning(7).",
    busy: "تشغيل آخر جارٍ الآن.\nالخطوة التالية: انتظر دقيقة ثم شغّل apRunNow مرة أخرى.",
    notSetUp: "لم يُعدّ Autopilot بعد.\nالخطوة التالية: شغّل apSetup أولاً ووافق على أذونات Google.",
    stopped: "أُوقف الفحص المجدول وملخص الصباح. بياناتك في الجدول وDrive باقية كما هي.\nللتشغيل مرة أخرى: شغّل apSetup.",
    notRunning: "لم يكن هناك فحص مجدول يعمل.\nللتشغيل: شغّل apSetup.",
    testSent: function (me, label, minutes) { return "أُرسل تقرير اصطناعي إلى بريدك (" + me + ") ووُضع عليه التصنيف «" + label + "».\nالخطوة التالية: انتظر حتى " + minutes + " دقائق أو شغّل apRunNow، ثم افتح تبويب «" + AP_I18N.ar.tabs.inbox.name + "» في الجدول: ستجد صف التقرير وتنبيه «20 ≠ 22» ومسودة رد غير مرسلة."; },
    testNotFound: function (me, label) { return "أُرسل تقرير اصطناعي إلى بريدك (" + me + ") لكنه لم يظهر في البريد بعد.\nالخطوة التالية: شغّل apSendSelfTest مرة أخرى بعد دقيقة، أو ضع التصنيف «" + label + "» على الرسالة بيدك."; },
    language: "صارت لغة Autopilot العربية: الرسائل والتنبيهات والمسودات وأسماء التبويبات الجديدة.\nالخطوة التالية: شغّل apSetup لتُنشأ تبويبات بالعربية (التبويبات الحالية تبقى كما هي).",
    intakeOn: function (senders, words, label) { return "سيلتقط Autopilot أيضاً المرفقات من " + (senders.length ? "المرسلين: " + senders.join("، ") : "") + (senders.length && words.length ? "، و" : "") + (words.length ? "الرسائل التي في عنوانها: " + words.join("، ") : "") + "، بلا تصنيف يدوي، ويضع عليها التصنيف «" + label + "» بعد معالجتها.\nالخطوة التالية: شغّل apRunNow أو انتظر الفحص المجدول، ثم راجع «لوحة اليوم»."; },
    intakeOff: function (label) { return "يلتقط Autopilot الآن الرسائل التي عليها التصنيف «" + label + "» فقط.\nلإضافة مرسلين أو كلمات: شغّل apSetIntake."; },
    engineOn: "صار Autopilot يقرأ الفواتير الضريبية وطلبات الفحص والمستخلصات وملفات PDF بمحرك DASHIO، ويكتبها في «سجل الفواتير» و«سجل طلبات الفحص» و«سجل المستخلصات» مع ما يحتاج مراجعة. الملف يُقرأ في الذاكرة ولا يُحفظ عند DASHIO.\nالخطوة التالية: شغّل apRunNow أو انتظر الفحص المجدول.",
    engineOff: "أُوقف محرك DASHIO: يقرأ Autopilot التقارير اليومية وجداول الفواتير بالقارئ المحلي فقط.\nلتشغيله: شغّل apSetEngine بالعنوان والمفتاح.",
    keyMade: function (url) { return "صُنع مفتاح محرك جديد وحُفظ في هذا الحساب، وشُغّل المحرك على " + url + ".\nالخطوة التالية: انسخ المفتاح الظاهر في السطر التالي من السجل إلى Vercel (مشروع dashio، متغير DOCUMENT_ENGINE_SECRET)، ثم أعد النشر. بعدها يفحص Autopilot المحرك وحده كل ساعة حتى يعمل، ويكتب النتيجة في «التشغيلات»."; },
    keyLine: function (k) { return "مفتاح المحرك (يظهر هنا مرة واحدة، لا ترسله لأحد): " + k; },
    checkOk: function (no) { return "المحرك يعمل: قرأ فاتورة اصطناعية رقم " + no + ". صار Autopilot يملأ السجلات الثلاثة من ملفات Word وPDF.\nالخطوة التالية: شغّل apSendSelfTest أو انتظر الفحص المجدول."; },
    checkNoKey: "لا يوجد مفتاح محرك في هذا الحساب.\nالخطوة التالية: شغّل apMakeEngineKey.",
    checkAuth: "رفض المحرك المفتاح (403): المفتاح في Vercel لا يطابق مفتاح هذا الحساب، أو لم يُعد النشر بعد حفظه.\nالخطوة التالية: الصق المفتاح في DOCUMENT_ENGINE_SECRET، ثم Redeploy، ثم شغّل apCheckEngine مرة أخرى.",
    checkFail: function (e) { return "لم يقرأ المحرك الفاتورة الاصطناعية: " + e + "\nالخطوة التالية: شغّل apCheckEngine بعد دقيقة، وإن تكرر فأرسل هذا السطر إلى الدعم."; },
    checkHow: function (r) { return "فحص المحرك: " + r; },
    engineBadUrl: "العنوان يجب أن يبدأ بـ https://، فلم يُحفظ شيء.\nالخطوة التالية: شغّل apSetEngine بالعنوان الصحيح والمفتاح.",
    testSubject: "اختبار آلي", testBody: "تقرير موقع يومي اصطناعي لاختبار DASHIO Autopilot. كل البيانات مختلقة.",
  },
  en: {
    failed: function (e) { return "The run stopped with an error: " + e + "\nNext step: run apRunNow again. If the error repeats, send this line to support."; },
    nothing: function (label) { return "Nothing new: no new message carries the label \"" + label + "\".\nNext step: put the label on a message with a Word, Excel or CSV file, or run apSendSelfTest to try a synthetic report."; },
    done: function (s, url) { return "Run complete: " + s.messages + " new message(s), " + s.files + " new file(s)" + (s.sameFile ? " (" + s.sameFile + " a copy of a file received earlier, data not written twice)" : "") + ", " + s.drafts + " reply draft(s) (not sent), " + s.issues + " alert(s).\nNext step: open the sheet and check the \"" + AP_I18N.en.tabs.inbox.name + "\" tab, then \"" + AP_I18N.en.tabs.issues.name + "\", and the drafts in Gmail: " + url; },
    setup: function (label, minutes, url) { return "Setup complete (DASHIO Autopilot " + AP_VERSION + "). Autopilot checks messages labelled \"" + label + "\" every " + minutes + " minutes. Your sheet: " + url + "\nNext step: run apSendSelfTest to send yourself a synthetic report, then wait up to " + minutes + " minutes or run apRunNow."; },
    morningAt: function (h) { return h === "off" ? "The morning summary is off.\nTo turn it on: run apSetMorning(7)." : "You will get the morning summary at this address every day at " + h + ":00: what came in during 24 hours and what needs you. It goes to no one else, and it is not sent on a day with nothing new.\nTo change the time: apSetMorning(8); to stop it: apSetMorning(\"off\")."; },
    morningSent: function (me) { return "The morning summary was sent to " + me + " (your own address only).\nNext step: open it in Gmail and check what needs you."; },
    morningNothing: "Nothing new in the last 24 hours, so no summary was sent.\nNext step: run apSendSelfTest, then apRunNow, to try the summary.",
    morningBadHour: "The hour must be 0 to 23, or \"off\". Nothing changed.\nExample: apSetMorning(7).",
    busy: "Another run is in progress.\nNext step: wait a minute, then run apRunNow again.",
    notSetUp: "Autopilot is not set up yet.\nNext step: run apSetup first and approve Google's permissions.",
    stopped: "Scheduled checks and the morning summary are stopped. Your data in the sheet and in Drive stays as it is.\nTo start again: run apSetup.",
    notRunning: "No scheduled check was running.\nTo start: run apSetup.",
    testSent: function (me, label, minutes) { return "A synthetic report was sent to your mailbox (" + me + ") and labelled \"" + label + "\".\nNext step: wait up to " + minutes + " minutes or run apRunNow, then open the \"" + AP_I18N.en.tabs.inbox.name + "\" tab: you will find the report row, the \"20 ≠ 22\" alert and an unsent reply draft."; },
    testNotFound: function (me, label) { return "A synthetic report was sent to your mailbox (" + me + ") but it has not appeared yet.\nNext step: run apSendSelfTest again in a minute, or put the label \"" + label + "\" on the message by hand."; },
    language: "Autopilot now works in English: messages, alerts, drafts and the names of new tabs.\nNext step: run apSetup to create the English tabs (existing tabs stay as they are).",
    intakeOn: function (senders, words, label) { return "Autopilot will also pick up attachments from " + (senders.length ? "senders: " + senders.join(", ") : "") + (senders.length && words.length ? ", and " : "") + (words.length ? "messages with these words in the subject: " + words.join(", ") : "") + ", with no label needed, and labels them \"" + label + "\" once processed.\nNext step: run apRunNow or wait for the scheduled check, then look at the \"Today\" tab."; },
    intakeOff: function (label) { return "Autopilot now picks up only messages labelled \"" + label + "\".\nTo add senders or words: run apSetIntake."; },
    engineOn: "Autopilot now reads tax invoices, inspection requests, payment claims and PDFs with the DASHIO engine, and writes them to \"Invoice register\", \"Inspection requests\" and \"Payment claims\" with what needs review. The file is read in memory and not kept at DASHIO.\nNext step: run apRunNow or wait for the scheduled check.",
    engineOff: "The DASHIO engine is off: Autopilot reads daily reports and invoice sheets with the local reader only.\nTo turn it on: run apSetEngine with the address and the key.",
    keyMade: function (url) { return "A new engine key was made and saved in this account, and the engine is on at " + url + ".\nNext step: copy the key in the next log line to Vercel (project dashio, variable DOCUMENT_ENGINE_SECRET), redeploy. Autopilot then checks the engine by itself every hour until it works, and writes the result in \"Runs\"."; },
    keyLine: function (k) { return "Engine key (shown here once, send it to no one): " + k; },
    checkOk: function (no) { return "The engine works: it read synthetic invoice " + no + ". Autopilot now fills the three registers from Word and PDF files.\nNext step: run apSendSelfTest or wait for the scheduled check."; },
    checkNoKey: "There is no engine key in this account.\nNext step: run apMakeEngineKey.",
    checkAuth: "The engine refused the key (403): the key in Vercel does not match this account's key, or production was not redeployed after saving it.\nNext step: paste the key into DOCUMENT_ENGINE_SECRET, Redeploy, then run apCheckEngine again.",
    checkFail: function (e) { return "The engine did not read the synthetic invoice: " + e + "\nNext step: run apCheckEngine again in a minute; if it repeats, send this line to support."; },
    checkHow: function (r) { return "Engine check: " + r; },
    engineBadUrl: "The address must start with https://, so nothing was saved.\nNext step: run apSetEngine with the right address and the key.",
    testSubject: "automatic test", testBody: "A synthetic site daily report for testing DASHIO Autopilot. All data is invented.",
  },
};
function apSays_() { return AP_SAY[AP_LANG] || AP_SAY.ar; }
function apRunMessage_(summary, cfg, sheetUrl) {
  var say = apSays_();
  if (summary.errors.length) return say.failed(summary.errors.join(" | "));
  if (!summary.messages) return say.nothing(cfg.label);
  return say.done(summary, sheetUrl);
}

/** Step 2: documents from these senders, or with these words in the subject, are picked up without a label (comma-separated; empty turns it off). */
function apSetIntake(senders, words) {
  var p = apProps_();
  p.setProperty("AP_SENDERS", apList_(senders).join(", ")); p.setProperty("AP_WORDS", apList_(words).join(", "));
  var cfg = apConfig_();
  return apSay_(cfg.senders.length || cfg.words.length ? apSays_().intakeOn(cfg.senders, cfg.words, cfg.label) : apSays_().intakeOff(cfg.label), cfg.sheetId);
}

/** Step 3: the address of DASHIO's document engine and its secret (kept in this project's properties, never in the code or the log). Empty turns it off. */
function apSetEngine(url, secret) {
  var p = apProps_(), u = String(url || "").trim(), k = String(secret || "").trim();
  if (u && !/^https:\/\//.test(u)) { apConfig_(); return apSay_(apSays_().engineBadUrl); }
  p.setProperty("AP_ENGINE_URL", u); p.setProperty("AP_ENGINE_SECRET", k);
  var cfg = apConfig_();
  return apSay_(u && k ? apSays_().engineOn : apSays_().engineOff, cfg.sheetId);
}

/** Picks the language of everything Autopilot writes and says: "ar" (Arabic, the default) or "en" (English). */
function apSetLanguage(lang) {
  var next = lang === "en" ? "en" : "ar";
  apProps_().setProperty("AP_LANG", next);
  apUseLanguage_(next);
  return apSay_(apSays_().language, apConfig_().sheetId);
}

function apSetup() {
  var p = apProps_(), cfg = apConfig_();
  if (!GmailApp.getUserLabelByName(cfg.label)) GmailApp.createLabel(cfg.label);
  if (!cfg.folderId) { cfg.folderId = DriveApp.createFolder(AP_DEFAULTS.folderName).getId(); }
  if (!cfg.sheetId) {
    var created = SpreadsheetApp.create(AP_DEFAULTS.sheetName);
    DriveApp.getFileById(created.getId()).moveTo(DriveApp.getFolderById(cfg.folderId));
    cfg.sheetId = created.getId();
  }
  p.setProperty("AP_LABEL", cfg.label); p.setProperty("AP_FOLDER_ID", cfg.folderId); p.setProperty("AP_SHEET_ID", cfg.sheetId);
  var ss = SpreadsheetApp.openById(cfg.sheetId);
  // a tab made by an earlier version gets the identity too (setup only; a run never re-styles)
  for (var key in AP_TABS) apBrandTab_(apTab_(ss, key), key);
  var env0 = apGasEnv_(cfg); env0.writeBoard(new Date()); env0.writeMonth();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "apTrigger_") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("apTrigger_").timeBased().everyMinutes(AP_DEFAULTS.everyMinutes).create();
  apMorningSchedule_(cfg.morningHour);
  var message = apSay_(apSays_().setup(cfg.label, AP_DEFAULTS.everyMinutes, ss.getUrl()) + "\n" + apSays_().morningAt(cfg.morningHour), cfg.sheetId);
  return { label: cfg.label, folderId: cfg.folderId, sheetUrl: ss.getUrl(), message: message };
}

function apRunNow(how) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { apConfig_(); apSay_(apSays_().busy); return null; }
  try {
    var cfg = apConfig_();
    if (!cfg.sheetId || !cfg.folderId) { apSay_(apSays_().notSetUp); return null; }
    var env = apGasEnv_(cfg), summary;
    try { summary = apRun(env, cfg); }
    catch (e) { summary = { messages: 0, files: 0, written: 0, skipped: 0, sameFile: 0, drafts: 0, issues: 0, errors: [String(e && e.message || e)] }; }
    var p = apProps_(), now = env.now(), last = Number(p.getProperty("AP_LAST_RUN_LOGGED") || 0);
    if (apShouldLogRun_(summary, last, now.getTime())) {
      env.appendRows("runs", [apRunRow_(summary, how === "trigger" ? "trigger" : "manual", env.stamp(now, "yyyy-MM-dd HH:mm:ss"))]);
      p.setProperty("AP_LAST_RUN_LOGGED", String(now.getTime()));
    }
    try { env.writeBoard(now); } catch (e) { summary.errors.push("board: " + (e && e.message || e)); }
    try { env.writeMonth(); } catch (e) { summary.errors.push("month: " + (e && e.message || e)); }
    Logger.log(JSON.stringify(summary));
    // a scheduled check that stopped tells the person the same day, once (the morning summary repeats it); a manual run answers on screen
    if (how === "trigger" && summary.errors.length && p.getProperty("AP_LAST_FAIL_ALERT") !== env.stamp(now, "yyyy-MM-dd")) {
      try {
        GmailApp.sendEmail(Session.getEffectiveUser().getEmail(), "DASHIO Autopilot — " + AP_T.morning.failSubject, AP_T.morning.failBody(summary.errors.join(" | ").slice(0, 200), SpreadsheetApp.openById(cfg.sheetId).getUrl()), { name: "DASHIO Autopilot" });
        p.setProperty("AP_LAST_FAIL_ALERT", env.stamp(now, "yyyy-MM-dd"));
      } catch (e) { Logger.log("fail alert: " + (e && e.message || e)); }
    }
    // the scheduled cycle writes its line in «التشغيلات» and stays quiet; a run the person starts answers them
    if (how !== "trigger") summary.message = apSay_(apRunMessage_(summary, cfg, SpreadsheetApp.openById(cfg.sheetId).getUrl()), cfg.sheetId);
    return summary;
  } finally { lock.releaseLock(); }
}
/** Called by the time-driven trigger that apSetup installs. */
function apTrigger_() { apAutoEngineCheck_(); return apRunNow("trigger"); }
/** Until the engine has answered once, the scheduled check tries it itself: at most once an hour, 48 times, so nobody has to run apCheckEngine. */
function apAutoEngineCheck_() {
  var p = apProps_();
  if (!p.getProperty("AP_ENGINE_SECRET") || p.getProperty("AP_ENGINE_OK") === "1") return;
  var last = Number(p.getProperty("AP_ENGINE_LAST_CHECK") || 0), tries = Number(p.getProperty("AP_ENGINE_CHECKS") || 0), now = new Date().getTime();
  if (tries >= 48 || now - last < 55 * 60 * 1000) return;
  p.setProperty("AP_ENGINE_LAST_CHECK", String(now)); p.setProperty("AP_ENGINE_CHECKS", String(tries + 1));
  try { apCheckEngine(); } catch (e) { /* a failed check never stops the scheduled run */ }
}

/** Step 4: the morning summary, to this account only, from what the sheet holds for the last 24 hours. Quiet when nothing happened. */
function apMorning(how) {
  var cfg = apConfig_();
  if (!cfg.sheetId || !cfg.folderId) { apSay_(apSays_().notSetUp); return null; }
  var env = apGasEnv_(cfg), now = env.now(), since = env.stamp(new Date(now.getTime() - 24 * 3600000)), tabs = {};
  ["inbox", "issues", "runs", "regInvoices", "regWir", "regClaims"].forEach(function (k) {
    tabs[k] = env.readTab(k).map(function (r) { var x = r.slice(); if (x[0] instanceof Date && (k === "inbox" || k === "issues" || k === "runs")) x[0] = env.stamp(x[0]); return x; });
  });
  var url = SpreadsheetApp.openById(cfg.sheetId).getUrl(), mail = apMorning_(tabs, since, url);
  if (!mail) { if (how !== "trigger") apSay_(apSays_().morningNothing, cfg.sheetId); return { sent: false }; }
  var me = Session.getEffectiveUser().getEmail();
  GmailApp.sendEmail(me, mail.subject, mail.text, { htmlBody: mail.html, name: "DASHIO Autopilot" });
  apProps_().setProperty("AP_LAST_MORNING", env.stamp(now));
  if (how !== "trigger") apSay_(apSays_().morningSent(me), cfg.sheetId);
  return { sent: true, to: me, subject: mail.subject, files: mail.files, need: mail.need, failed: mail.failed };
}
/** Called every morning by the trigger that apSetup installs. */
function apMorningTrigger_() { return apMorning("trigger"); }
function apMorningSchedule_(hour) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "apMorningTrigger_") ScriptApp.deleteTrigger(t); });
  if (hour !== "off") ScriptApp.newTrigger("apMorningTrigger_").timeBased().atHour(hour).everyDays(1).create();
}
/** apSetMorning(8) sends the summary every day at 8 (the script's time zone); apSetMorning("off") stops it. */
function apSetMorning(hour) {
  var cfg = apConfig_(), h = hour === "off" ? "off" : Math.floor(Number(hour));
  if (h !== "off" && !(h >= 0 && h <= 23)) return apSay_(apSays_().morningBadHour, cfg.sheetId);
  apProps_().setProperty("AP_MORNING_HOUR", String(h));
  apMorningSchedule_(h);
  return apSay_(apSays_().morningAt(h), cfg.sheetId);
}

function apStop() {
  var n = 0, cfg = apConfig_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "apTrigger_" || t.getHandlerFunction() === "apMorningTrigger_") { ScriptApp.deleteTrigger(t); n++; } });
  apSay_(n ? apSays_().stopped : apSays_().notRunning, cfg.sheetId);
  return n;
}

/** Makes a new random engine key in this account (Script Properties), turns the engine on at DASHIO's address, and shows the key ONCE in the
 *  execution log for the owner to paste into Vercel. The key goes nowhere else: not to the sheet, not to a note, not by mail. */
function apMakeEngineKey(url) {
  var u = String(url || AP_ENGINE_URL_DEFAULT).trim();
  if (!/^https:\/\//.test(u)) { apConfig_(); return apSay_(apSays_().engineBadUrl); }
  var k = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
  var p = apProps_(); p.setProperty("AP_ENGINE_URL", u); p.setProperty("AP_ENGINE_SECRET", k);
  p.deleteProperty("AP_ENGINE_OK"); p.deleteProperty("AP_ENGINE_CHECKS"); p.deleteProperty("AP_ENGINE_LAST_CHECK");
  var message = apSay_(apSays_().keyMade(u), apConfig_().sheetId);
  Logger.log(apSays_().keyLine(k));
  return message;
}

/** Sends DASHIO's engine one synthetic tax invoice and says whether it read it. Writes one line to the runs tab (the result, never the key). */
function apCheckEngine() {
  var cfg = apConfig_(), t = apSays_();
  if (!cfg.engineUrl || !cfg.engineSecret) return apSay_(t.checkNoKey, cfg.sheetId);
  var env = apGasEnv_(cfg), res = env.engineRead("invoice-check-synthetic.docx", ZDE.sampleTaxInvoice(AP_LANG), function () { return []; });
  var no = res && res.answer && res.answer.fields ? (res.answer.fields.invoiceNo || "") : "";
  var ok = !!(res && res.answer && res.answer.kind === "invoice" && res.answer.read);
  var message = ok ? t.checkOk(no || "INV-TEST-0001") : res && res.error && /^403/.test(res.error) ? t.checkAuth : t.checkFail(res && res.error ? res.error : (res && res.answer ? "kind " + res.answer.kind : "no answer"));
  var p = apProps_(); if (ok) p.setProperty("AP_ENGINE_OK", "1"); else p.deleteProperty("AP_ENGINE_OK");
  try { env.appendRows("runs", [[env.stamp(new Date()), t.checkHow(ok ? "OK " + (no || "INV-TEST-0001") : (res && res.error) || "not read"), "", "", "", "", "", "", AP_VERSION]]); } catch (e) { /* the log has the message */ }
  return apSay_(message, cfg.sheetId);
}

/** Mails this account a synthetic Arabic site report (labour 12 + 8 = 20, file says 22) and labels it. Only to the account itself. */
function apSendSelfTest() {
  var cfg = apConfig_(), me = Session.getEffectiveUser().getEmail();
  var subject = "DASHIO Autopilot — " + apSays_().testSubject + " " + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss") + " #" + Utilities.getUuid().slice(0, 8);
  var docx = Utilities.newBlob(apToSigned_(ZDE.sampleDailyReport(AP_LANG)), "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "daily-report-045-synthetic.docx");
  GmailApp.sendEmail(me, subject, apSays_().testBody, { attachments: [docx], name: "DASHIO Autopilot test" });
  var label = GmailApp.getUserLabelByName(cfg.label) || GmailApp.createLabel(cfg.label);
  var found = GmailApp.search('subject:"' + subject + '"', 0, 1);
  if (found.length) found[0].addLabel(label);
  var message = apSay_(found.length ? apSays_().testSent(me, cfg.label, AP_DEFAULTS.everyMinutes) : apSays_().testNotFound(me, cfg.label), cfg.sheetId);
  return { to: me, subject: subject, labelled: found.length > 0, message: message };
}
