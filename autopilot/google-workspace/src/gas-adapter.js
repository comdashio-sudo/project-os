// DASHIO Autopilot — Google Apps Script side. Runs inside the customer's own Google account: it reads ONLY the threads that carry the
// Autopilot label, writes ONLY to the Autopilot folder and spreadsheet, and creates drafts that a person reviews and sends. It never sends
// mail on its own, except apSendSelfTest(), which a person runs by hand and which mails the account itself.
//
// Menu of functions to run from the editor:
//   apSetup()          once: checks/creates the label, folder and spreadsheet, prepares the tabs, starts the 5-minute trigger
//   apRunNow()         one pass now (the trigger calls apTrigger_)
//   apSendSelfTest()   mails this account a synthetic site report (Word) and labels it, so the next pass picks it up
//   apStop()           removes the trigger

var AP_DEFAULTS = { label: "DASHIO Autopilot", folderId: "", sheetId: "", folderName: "DASHIO Autopilot", sheetName: "DASHIO Autopilot — السجل", everyMinutes: 5, maxThreads: 20 };

function apProps_() { return PropertiesService.getScriptProperties(); }
function apConfig_() {
  var p = apProps_();
  return {
    label: p.getProperty("AP_LABEL") || AP_DEFAULTS.label,
    folderId: p.getProperty("AP_FOLDER_ID") || AP_DEFAULTS.folderId,
    sheetId: p.getProperty("AP_SHEET_ID") || AP_DEFAULTS.sheetId,
    drafts: p.getProperty("AP_DRAFTS") !== "off",
    maxThreads: Number(p.getProperty("AP_MAX_THREADS") || AP_DEFAULTS.maxThreads),
  };
}

function apToSigned_(bytes) { var out = new Array(bytes.length); for (var i = 0; i < bytes.length; i++) out[i] = bytes[i] > 127 ? bytes[i] - 256 : bytes[i]; return out; }
function apToUnsigned_(bytes) { var out = new Uint8Array(bytes.length); for (var i = 0; i < bytes.length; i++) out[i] = bytes[i] & 255; return out; }
function apSha256_(bytes) {
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, apToSigned_(bytes));
  return d.map(function (b) { return ((b & 255) + 256).toString(16).slice(1); }).join("");
}

function apTab_(ss, key) {
  var spec = AP_TABS[key], sh = ss.getSheetByName(spec.name);
  if (!sh) {
    sh = ss.insertSheet(spec.name);
    sh.setRightToLeft(true);
  }
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, spec.headers.length).setValues([spec.headers]).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  return sh;
}

function apGasEnv_(cfg) {
  var ss = SpreadsheetApp.openById(cfg.sheetId), folder = DriveApp.getFolderById(cfg.folderId), tz = Session.getScriptTimeZone();
  return {
    listMessages: function () {
      var label = GmailApp.getUserLabelByName(cfg.label);
      if (!label) return [];
      var out = [], threads = label.getThreads(0, cfg.maxThreads);
      for (var t = 0; t < threads.length; t++) {
        var link = threads[t].getPermalink(), msgs = threads[t].getMessages();
        for (var i = 0; i < msgs.length; i++) {
          var m = msgs[i];
          if (m.isDraft() || m.isInTrash()) continue;
          out.push({
            id: m.getId(), threadId: threads[t].getId(), from: m.getFrom(), subject: m.getSubject(), date: m.getDate(), link: link, gas: m,
            attachments: m.getAttachments({ includeInlineImages: false }).map(function (a) {
              return { name: a.getName(), contentType: a.getContentType(), bytes: function () { return apToUnsigned_(a.getBytes()); } };
            }),
          });
        }
      }
      return out;
    },
    readTab: function (key) { var sh = apTab_(ss, key), n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, AP_TABS[key].headers.length).getValues(); },
    appendRows: function (key, rows) {
      var sh = apTab_(ss, key), w = AP_TABS[key].headers.length;
      var padded = rows.map(function (r) { var x = r.slice(0, w); while (x.length < w) x.push(""); return x; });
      sh.getRange(sh.getLastRow() + 1, 1, padded.length, w).setValues(padded);
    },
    saveFile: function (name, bytes, contentType, description) {
      var f = folder.createFile(Utilities.newBlob(apToSigned_(bytes), contentType || "application/octet-stream", name));
      f.setDescription(description);
      return { id: f.getId(), url: f.getUrl() };
    },
    createDraftReply: function (message, body) { var d = message.gas.createDraftReply(body); return { id: d.getId() }; },
    sha256: apSha256_,
    now: function () { return new Date(); },
    stamp: function (date, fmt) { return Utilities.formatDate(date, tz, fmt || "yyyy-MM-dd HH:mm"); },
  };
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
  for (var key in AP_TABS) apTab_(ss, key);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "apTrigger_") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("apTrigger_").timeBased().everyMinutes(AP_DEFAULTS.everyMinutes).create();
  Logger.log("DASHIO Autopilot " + AP_VERSION + " ready. Label: " + cfg.label + " | Sheet: " + ss.getUrl());
  return { label: cfg.label, folderId: cfg.folderId, sheetUrl: ss.getUrl() };
}

function apRunNow(how) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { Logger.log("Another run is in progress."); return null; }
  try {
    var cfg = apConfig_();
    if (!cfg.sheetId || !cfg.folderId) throw new Error("Run apSetup() first.");
    var env = apGasEnv_(cfg), summary;
    try { summary = apRun(env, cfg); }
    catch (e) { summary = { messages: 0, files: 0, written: 0, skipped: 0, sameFile: 0, drafts: 0, issues: 0, errors: [String(e && e.message || e)] }; }
    var p = apProps_(), now = env.now(), last = Number(p.getProperty("AP_LAST_RUN_LOGGED") || 0);
    if (apShouldLogRun_(summary, last, now.getTime())) {
      env.appendRows("runs", [apRunRow_(summary, how === "trigger" ? "trigger" : "manual", env.stamp(now, "yyyy-MM-dd HH:mm:ss"))]);
      p.setProperty("AP_LAST_RUN_LOGGED", String(now.getTime()));
    }
    Logger.log(JSON.stringify(summary));
    return summary;
  } finally { lock.releaseLock(); }
}
/** Called by the time-driven trigger that apSetup installs. */
function apTrigger_() { return apRunNow("trigger"); }

function apStop() {
  var n = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "apTrigger_") { ScriptApp.deleteTrigger(t); n++; } });
  Logger.log("Triggers removed: " + n);
  return n;
}

/** Mails this account a synthetic Arabic site report (labour 12 + 8 = 20, file says 22) and labels it. Only to the account itself. */
function apSendSelfTest() {
  var cfg = apConfig_(), me = Session.getEffectiveUser().getEmail();
  var subject = "DASHIO Autopilot — اختبار آلي " + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss") + " #" + Utilities.getUuid().slice(0, 8);
  var docx = Utilities.newBlob(apToSigned_(ZDE.sampleDailyReport("ar")), "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "daily-report-045-synthetic.docx");
  GmailApp.sendEmail(me, subject, "تقرير موقع يومي اصطناعي لاختبار DASHIO Autopilot. كل البيانات مختلقة.", { attachments: [docx], name: "DASHIO Autopilot test" });
  var label = GmailApp.getUserLabelByName(cfg.label) || GmailApp.createLabel(cfg.label);
  var found = GmailApp.search('subject:"' + subject + '"', 0, 1);
  if (found.length) found[0].addLabel(label);
  Logger.log("Self-test sent to " + me + (found.length ? " and labelled." : " (not found yet: run apSendSelfTest again in a minute or label it by hand)."));
  return { to: me, subject: subject, labelled: found.length > 0 };
}
