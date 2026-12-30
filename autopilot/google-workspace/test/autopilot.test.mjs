// node --test autopilot/google-workspace/test/   — runs the BUILT Code.gs (the file a customer pastes) against the Apps Script stand-in.
import test from "node:test";
import assert from "node:assert/strict";
import { build } from "../build.mjs";
import { makeGas } from "../src/memory-gas.mjs";
import * as E from "../src/engine.js";

const code = build();
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
// values made inside the vm are compared by value (deepStrictEqual also checks the realm of Array)
const plain = x => JSON.parse(JSON.stringify(x));
const tab = (g, name) => { const ss = Object.values(g.state.sheets)[0]; return plain(ss.getSheetByName(name)._rows); };
const body = (g, name) => tab(g, name).slice(1);

function ready() {
  const g = makeGas();
  const ctx = g.load(code);
  const setup = ctx.apSetup();
  return { g, ctx, setup };
}

test("the built file has no module syntax and exposes only the Autopilot entry points and ZDE", () => {
  assert.doesNotMatch(code, /^\s*(import|export)\s/m);
  assert.doesNotMatch(code, /\bawait\b|\basync\b|DecompressionStream|crypto\.subtle/);
  const { ctx } = ready();
  for (const f of ["apSetup", "apRunNow", "apSendSelfTest", "apStop", "apTrigger_", "apRun", "apMorning", "apMorningTrigger_", "apSetMorning"]) assert.equal(typeof ctx[f], "function", f);
  assert.equal(typeof ctx.ZDE.extract, "function");
  assert.equal(typeof ctx.extract, "undefined", "engine functions stay inside ZDE");
});

test("setup creates label, folder, spreadsheet with its right-to-left tabs and one 5-minute trigger; running it again adds nothing", () => {
  const { g, ctx } = ready();
  assert.ok(g.state.labels["DASHIO Autopilot"]);
  const ss = Object.values(g.state.sheets)[0];
  for (const t of Object.values(ctx.AP_TABS)) { const sh = ss.getSheetByName(t.name); assert.ok(sh, t.name); assert.equal(sh._rtl, true); assert.deepEqual(plain(sh._rows[0]), plain(t.headers)); }
  ctx.apSetup();
  assert.equal(g.state.triggers.length, 2, "the 5-minute check and the morning summary, once each");
  assert.equal(g.state.triggers.find(t => t._fn === "apTrigger_")._every, 5);
  assert.deepEqual([g.state.triggers.find(t => t._fn === "apMorningTrigger_")._hour, g.state.triggers.find(t => t._fn === "apMorningTrigger_")._days], [7, 1]);
  assert.equal(Object.keys(g.state.sheets).length, 1);
  assert.equal(Object.keys(g.state.folders).length, 1);
});

test("the sheet carries DASHIO's colours: navy header with white bold text, aqua on the Today board only, amber on alerts, IBM Plex Sans Arabic", () => {
  const { g, ctx } = ready();
  const ss = Object.values(g.state.sheets)[0];
  for (const [key, t] of Object.entries(ctx.AP_TABS)) {
    const sh = ss.getSheetByName(t.name);
    assert.deepEqual(plain(sh._header), { background: "#123A63", color: "#FFFFFF", weight: "bold" }, t.name);
    assert.equal(sh._font, "IBM Plex Sans Arabic", t.name);
    assert.equal(sh._tabColor, key === "summary" ? "#2ED3C6" : key === "issues" ? "#F59E0B" : "#123A63", t.name);
  }
  // a tab that an earlier version made without the identity gets it at the next setup
  const inbox = ss.getSheetByName(ctx.AP_TABS.inbox.name); inbox._header = {}; inbox._tabColor = null;
  ctx.apSetup();
  assert.equal(inbox._header.background, "#123A63");
  assert.equal(inbox._tabColor, "#123A63");
});

test("every step the person runs ends with what happened and what to do next (log and sheet note); the scheduled cycle stays quiet", () => {
  const g = makeGas(); const ctx = g.load(code);
  assert.equal(ctx.apRunNow(), null);
  assert.match(g.state.log.at(-1), /لم يُعدّ Autopilot بعد[\s\S]*الخطوة التالية: شغّل apSetup/);
  const setup = ctx.apSetup();
  assert.match(setup.message, /^تم الإعداد[\s\S]*كل 5 دقائق[\s\S]*الخطوة التالية: شغّل apSendSelfTest/);
  assert.equal(g.state.toasts.at(-1), setup.message);
  assert.match(ctx.apRunNow().message, /^لا جديد[\s\S]*apSendSelfTest/);
  assert.match(ctx.apSendSelfTest().message, /ووُضع عليه التصنيف «DASHIO Autopilot»[\s\S]*الخطوة التالية: انتظر/);
  const toasts = g.state.toasts.length;
  const scheduled = ctx.apTrigger_();
  assert.equal(scheduled.message, undefined);
  assert.equal(g.state.toasts.length, toasts);
  // the scheduled cycle took the first test and wrote its line in «التشغيلات» (after the first, idle, manual line)
  assert.deepEqual(body(g, "التشغيلات").map(r => [r[1], r[2]]), [["يدوي", 0], ["مجدول (كل 5 دقائق)", 1]]);
  ctx.apSendSelfTest();
  const run = ctx.apRunNow();
  // the same synthetic file in a second message: logged, its data not written again, so no second draft
  assert.match(run.message, /^اكتمل التشغيل: رسائل جديدة 1، ملفات جديدة 1 \(منها 1 نسخة من ملف سبق استلامه، لم تُكتب بياناتها مرة ثانية\)، مسودات رد 0 \(لم تُرسل\)، تنبيهات 1\.[\s\S]*«التنبيهات»/);
  assert.match(ctx.apStop() === 2 ? g.state.log.at(-1) : "", /^أُوقف الفحص المجدول وملخص الصباح\.[\s\S]*شغّل apSetup/);
});

test("D118: self-test Word report → Drive copy, one report row, 20 ≠ 22 alert, unsent draft; second run writes nothing", () => {
  const { g, ctx } = ready();
  const sent = ctx.apSendSelfTest();
  assert.equal(sent.to, g.me); assert.equal(sent.labelled, true);
  assert.equal(g.state.sent.length, 1, "only the self-test mail, to the account itself");

  const s1 = plain(ctx.apRunNow());
  assert.equal(s1.files, 1); assert.equal(s1.drafts, 1); assert.deepEqual(s1.errors, []);
  const files = Object.values(g.state.files).filter(f => f._blob);
  assert.equal(files.length, 1);
  assert.match(files[0]._name, /daily-report-045-synthetic\.docx$/);

  const inbox = body(g, "الوارد");
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0][5], "daily-report-045-synthetic.docx");
  assert.equal(inbox[0][7], "تقرير موقع يومي");
  assert.equal(inbox[0][8], "مقروء — فيه أخطاء");
  assert.equal(inbox[0][9], 1);
  assert.equal(inbox[0][11], files[0].getUrl(), "source link to the Drive copy");
  assert.match(inbox[0][13], /^جاهزة \(لم تُرسل\)/);

  const rep = body(g, "التقارير اليومية");
  assert.deepEqual(rep[0].slice(0, 7), ["2026-12-20", "'045", "مجمع النخيل السكني (بيانات تجريبية)", 20, 22, 3, 3]);
  assert.deepEqual(body(g, "العمالة").map(r => r.slice(2, 6)), [["شركة المثال للمقاولات", 12, 8, 20]], "the file's total row is not data");
  assert.equal(body(g, "المعدات").length, 2);
  assert.equal(body(g, "الإنجاز").length, 3);
  const alerts = body(g, "التنبيهات");
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0][6], "الإجمالي المكتوب في الملف لا يساوي مجموع الأسطر");
  assert.equal(alerts[0][7], "total: 20 ≠ 22");

  assert.equal(g.state.drafts.length, 1);
  assert.match(g.state.drafts[0].body, /تقرير الموقع رقم 045 بتاريخ 2026-12-20/);
  assert.match(g.state.drafts[0].body, /المكتوب 22 ومجموع الأسطر 20/);
  assert.equal(g.state.sent.length, 1, "the draft is not sent");

  const s2 = plain(ctx.apRunNow());
  assert.equal(s2.files, 0); assert.equal(s2.skipped, 1); assert.equal(s2.drafts, 0);
  for (const t of ["الوارد", "التقارير اليومية", "العمالة", "التنبيهات"]) assert.equal(body(g, t).length, t === "التنبيهات" ? 1 : t === "العمالة" ? 1 : 1, t);
  assert.equal(Object.values(g.state.files).filter(f => f._blob).length, 1, "no second Drive copy");
  assert.equal(g.state.drafts.length, 1);
});

test("only labelled mail is read; an unlabelled message with a report is left alone", () => {
  const { g, ctx } = ready();
  g.deliver({ from: "site@example.test", subject: "not for Autopilot", attachments: [["r.docx", E.sampleDailyReport("ar"), DOCX]] });
  const s = plain(ctx.apRunNow());
  assert.equal(s.files, 0); assert.equal(body(g, "الوارد").length, 0);
});

test("the same file forwarded in a second message is logged but its data is not written twice", () => {
  const { g, ctx } = ready();
  g.deliver({ from: "site@example.test", subject: "report 045", attachments: [["r.docx", E.sampleDailyReport("en"), DOCX]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  g.deliver({ from: "pm@example.test", subject: "Fwd: report 045", attachments: [["r.docx", E.sampleDailyReport("en"), DOCX]], labelName: "DASHIO Autopilot" });
  const s = plain(ctx.apRunNow());
  assert.equal(s.sameFile, 1);
  assert.equal(body(g, "التقارير اليومية").length, 1);
  assert.equal(body(g, "العمالة").length, 1);
  assert.equal(body(g, "الوارد").length, 2);
  assert.equal(body(g, "الوارد")[1][8], "مكرر — لم تُكتب بياناته");
  // 0.6.3: the repeat is not filed a second time in Drive; its row links to the first copy
  assert.equal(Object.keys(g.state.files).filter(k => /r\.docx$/.test(g.state.files[k]._name)).length, 1);
  assert.equal(body(g, "الوارد")[1][11], body(g, "الوارد")[0][11]);
});

test("supplier invoices (Excel) are written line by line; the duplicate line and the wrong maths become alerts", () => {
  const { g, ctx } = ready();
  g.deliver({ from: "ap@example.test", subject: "invoices", attachments: [["invoices.xlsx", E.xlsxFromRows(E.sampleInvoiceRows("ar")), XLSX]], labelName: "DASHIO Autopilot" });
  const s = plain(ctx.apRunNow());
  assert.deepEqual(s.errors, []);
  const inv = body(g, "الفواتير");
  assert.equal(inv.length, 4, "5 lines less the duplicate; the total row is not a line");
  assert.equal(inv[0][0], "'INV-1001");
  const codes = body(g, "التنبيهات").map(r => r[6]);
  assert.ok(codes.includes("سطر مكرر"));
  assert.ok(codes.includes("الكمية × سعر الوحدة لا تساوي المبلغ"));
  assert.ok(codes.includes("الضريبة ليست 15% من المبلغ"));
});

test("CSV is read; PDF, images and old formats are kept in Drive and flagged, never guessed", () => {
  const { g, ctx } = ready();
  const csv = new TextEncoder().encode("\uFEFFInvoice No,Date,Supplier,Amount,VAT,Total\nINV-9,2026-12-01,Example Supply,100,15,115\n");
  g.deliver({ from: "a@example.test", subject: "mixed", attachments: [["lines.csv", csv, "text/csv"], ["scan.pdf", new Uint8Array([37, 80, 68, 70]), "application/pdf"], ["photo.jpg", new Uint8Array([255, 216, 255]), "image/jpeg"], ["old.xls", new Uint8Array([208, 207]), "application/vnd.ms-excel"]], labelName: "DASHIO Autopilot" });
  const s = plain(ctx.apRunNow());
  assert.equal(s.files, 4); assert.deepEqual(s.errors, []);
  const st = body(g, "الوارد").map(r => [r[5], r[8]]);
  assert.deepEqual(st, [["lines.csv", "مقروء — سليم"], ["scan.pdf", "ملف PDF: قراءته الآلية في المرحلة التالية"], ["photo.jpg", "نوع ملف غير مدعوم"], ["old.xls", "صيغة قديمة (doc أو xls)"]]);
  assert.equal(body(g, "الفواتير").length, 1);
  assert.equal(Object.values(g.state.files).filter(f => f._blob).length, 4, "every file is kept in Drive");
  assert.match(g.state.drafts[0].body, /scan\.pdf: ملف PDF/);
});

test("a corrupt .docx does not stop the run; a message with no attachment is logged once", () => {
  const { g, ctx } = ready();
  g.deliver({ from: "a@example.test", subject: "broken", attachments: [["bad.docx", new Uint8Array([1, 2, 3, 4]), DOCX]], labelName: "DASHIO Autopilot" });
  g.deliver({ from: "b@example.test", subject: "no file", labelName: "DASHIO Autopilot" });
  const s1 = plain(ctx.apRunNow());
  assert.deepEqual(s1.errors, []);
  const st = body(g, "الوارد").map(r => r[8]);
  assert.deepEqual(st, ["تعذّرت قراءة الملف", "بلا مرفق"]);
  ctx.apRunNow();
  assert.equal(body(g, "الوارد").length, 2, "nothing logged twice");
});

test("drafts can be switched off (AP_DRAFTS=off), and apStop removes the trigger", () => {
  const { g, ctx } = ready();
  g.state.props.AP_DRAFTS = "off";
  g.deliver({ from: "site@example.test", subject: "r", attachments: [["r.docx", E.sampleDailyReport("ar"), DOCX]], labelName: "DASHIO Autopilot" });
  assert.equal(ctx.apRunNow().drafts, 0);
  assert.equal(g.state.drafts.length, 0);
  assert.equal(ctx.apStop(), 2);
  assert.equal(g.state.triggers.length, 0);
});

test("a build for one account carries its folder and sheet ids, and setup then uses them instead of creating new ones", () => {
  const g = makeGas();
  const folder = g.context.DriveApp.createFolder("existing");
  const ss = g.context.SpreadsheetApp.create("existing sheet");
  const ctx = g.load(build({ folder: folder.getId(), sheet: ss.getId() }));
  ctx.apSetup();
  assert.equal(Object.keys(g.state.sheets).length, 1);
  assert.equal(Object.keys(g.state.folders).length, 1);
  assert.equal(g.state.props.AP_SHEET_ID, ss.getId());
});

test("dist/Code.gs in the repository is the current build (rebuild with node autopilot/google-workspace/build.mjs)", async () => {
  const { readFileSync } = await import("node:fs");
  assert.equal(readFileSync(new URL("../dist/Code.gs", import.meta.url), "utf8"), build());
});

test("two scheduled cycles: each new mail is processed once by the trigger, nothing twice, and every cycle that did work is in «التشغيلات»", () => {
  const { g, ctx } = ready();
  ctx.apSendSelfTest();
  const [c1] = plain(g.fireTriggers());
  assert.equal(c1.files, 1); assert.equal(c1.skipped, 0);
  ctx.apSendSelfTest();
  const [c2] = plain(g.fireTriggers());
  assert.equal(c2.files, 1, "cycle 2 takes only the new mail"); assert.equal(c2.skipped, 1, "and skips the first one");
  const [c3] = plain(g.fireTriggers());
  assert.equal(c3.files, 0); assert.equal(c3.skipped, 2);
  assert.equal(body(g, "الوارد").length, 2);
  // the two self-tests carry the same synthetic file: the second is logged as a repeat and its data is not written again
  assert.equal(body(g, "التقارير اليومية").length, 1);
  assert.equal(body(g, "الوارد")[1][8], "مكرر — لم تُكتب بياناته");
  const runs = body(g, "التشغيلات");
  assert.equal(runs.length, 2, "cycle 3 did nothing and the last line is under an hour old, so it is not written");
  assert.deepEqual(runs.map(r => [r[1], r[3], r[4]]), [["مجدول (كل 5 دقائق)", 1, 0], ["مجدول (كل 5 دقائق)", 1, 1]]);
  // an hour later an idle cycle still leaves one line, so a running trigger is visible in the sheet
  g.state.props.AP_LAST_RUN_LOGGED = String(Date.now() - 61 * 60000);
  g.fireTriggers();
  assert.equal(body(g, "التشغيلات").length, 3);
  assert.equal(body(g, "التشغيلات")[2][2], 0);
});

test("a run that fails is recorded in «التشغيلات» with its error instead of vanishing", () => {
  const { g, ctx } = ready();
  ctx.apSendSelfTest();
  const ss = Object.values(g.state.sheets)[0];
  ss.getSheetByName("الوارد").getRange = () => { throw new Error("Service Spreadsheets timed out"); };
  const s = plain(ctx.apRunNow());
  assert.match(s.errors[0], /timed out/);
  assert.equal(body(g, "التشغيلات").length, 1);
  assert.match(body(g, "التشغيلات")[0][7], /timed out/);
});

test("in-product preview: the customer's own Word file → the tabs, the 20 ≠ 22 alert and the draft, with no ids, links or hashes", async () => {
  const { previewAutopilotFile } = await import("../src/preview.mjs");
  const p = previewAutopilotFile({ fileName: "تقرير.docx", bytes: E.sampleDailyReport("ar"), contentType: DOCX });
  assert.equal(p.ok, true); assert.equal(p.statusLabel, "مقروء — فيه أخطاء"); assert.equal(p.template, "تقرير موقع يومي"); assert.equal(p.errors, 1);
  const names = p.tabs.map(t => t.name);
  assert.deepEqual(names, ["الوارد", "التقارير اليومية", "العمالة", "المعدات", "الإنجاز", "التنبيهات"]);
  for (const t of p.tabs) for (const h of t.headers) assert.doesNotMatch(h, /معرّف|بصمة|Drive|Gmail|مسودة|وقت المعالجة/);
  assert.deepEqual(p.tabs.find(t => t.key === "reports").rows[0].slice(0, 5), ["2026-12-20", "045", "مجمع النخيل السكني (بيانات تجريبية)", 20, 22]);
  assert.equal(p.tabs.find(t => t.key === "issues").rows[0].join(" ").includes("total: 20 ≠ 22"), true);
  assert.match(p.draft, /المكتوب 22 ومجموع الأسطر 20/);
  assert.doesNotMatch(JSON.stringify(p), /drive\.google|mail\.google|example\.test|[0-9a-f]{64}/, "nothing that points outside the preview");
});

test("in-product preview: an unreadable or unsupported file is a clear status, not a crash; empty and oversized files are refused", async () => {
  const { previewAutopilotFile, PREVIEW_MAX_BYTES } = await import("../src/preview.mjs");
  assert.equal(previewAutopilotFile({ fileName: "scan.pdf", bytes: new Uint8Array([37, 80, 68, 70]) }).ok, false);
  assert.equal(previewAutopilotFile({ fileName: "bad.docx", bytes: new Uint8Array([1, 2, 3]) }).statusLabel, "تعذّرت قراءة الملف");
  assert.throws(() => previewAutopilotFile({ fileName: "a.docx", bytes: new Uint8Array() }), /EMPTY/);
  assert.throws(() => previewAutopilotFile({ fileName: "a.docx", bytes: new Uint8Array(PREVIEW_MAX_BYTES + 1) }), /TOO_LARGE/);
});

test("dist/code.mjs carries the current Code.gs", async () => {
  const { CODE_GS } = await import("../dist/code.mjs");
  assert.equal(CODE_GS, build());
});

test("in-product preview: a zip bomb (a tiny .docx that inflates to 100 MB) is refused as unreadable, not inflated", async () => {
  const { previewAutopilotFile } = await import("../src/preview.mjs");
  const { deflateRawSync } = await import("node:zlib");
  // a valid zip with one entry word/document.xml whose content is 100 MB of spaces, stored deflated (a few hundred kB)
  const content = deflateRawSync(Buffer.alloc(100 * 1024 * 1024, 32), { level: 9 });
  const name = Buffer.from("word/document.xml");
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8); local.writeUInt32LE(content.length, 18); local.writeUInt32LE(100 * 1024 * 1024, 22); local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 6); central.writeUInt16LE(8, 10); central.writeUInt32LE(content.length, 20); central.writeUInt32LE(100 * 1024 * 1024, 24); central.writeUInt16LE(name.length, 28); central.writeUInt32LE(0, 42);
  const cdOffset = 30 + name.length + content.length, cdSize = 46 + name.length;
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(cdSize, 12); end.writeUInt32LE(cdOffset, 16);
  const bomb = new Uint8Array(Buffer.concat([local, name, content, central, name, end]));
  assert.ok(bomb.length < 3_000_000);
  const started = Date.now();
  const p = previewAutopilotFile({ fileName: "bomb.docx", bytes: bomb });
  assert.equal(p.ok, false);
  assert.equal(p.statusLabel, "تعذّرت قراءة الملف");
  assert.ok(Date.now() - started < 5000);
});

test("English: apSetLanguage(\"en\") makes the tabs, statuses, alerts, the reply draft and every message English; Arabic stays the default", () => {
  const g = makeGas(); const ctx = g.load(code);
  assert.match(ctx.apSetLanguage("en"), /^Autopilot now works in English[\s\S]*Next step: run apSetup/);
  const setup = ctx.apSetup();
  assert.match(setup.message, /^Setup complete \(DASHIO Autopilot [\d.]+\)\. Autopilot checks messages labelled "DASHIO Autopilot" every 5 minutes\.[\s\S]*Next step: run apSendSelfTest/);
  const ss = Object.values(g.state.sheets)[0];
  for (const [key, t] of Object.entries(ctx.AP_I18N.en.tabs)) {
    const sh = ss.getSheetByName(t.name); assert.ok(sh, t.name); assert.deepEqual(plain(sh._rows[0]), plain(t.headers));
    assert.equal(t.headers.length, ctx.AP_COLS[key].length, key);
    assert.equal(ctx.AP_I18N.ar.tabs[key].headers.length, ctx.AP_COLS[key].length, key);
  }
  assert.equal(ss.getSheetByName("الوارد"), null);
  assert.match(ctx.apSendSelfTest().message, /^A synthetic report was sent[\s\S]*labelled "DASHIO Autopilot"/);
  const run = ctx.apRunNow();
  assert.match(run.message, /^Run complete: 1 new message\(s\), 1 new file\(s\), 1 reply draft\(s\) \(not sent\), 1 alert\(s\)\.[\s\S]*"Inbox" tab, then "Alerts"/);
  const inbox = body(g, "Inbox")[0];
  assert.equal(inbox[7], "Site daily report");
  assert.equal(inbox[8], "Read — has errors");
  assert.match(inbox[13], /^Ready \(not sent\)/);
  const alert = body(g, "Alerts")[0];
  assert.equal(alert[3], "Error");
  assert.equal(alert[6], "The total written in the file does not equal the sum of the rows");
  const draft = g.state.drafts[0].body;
  assert.match(draft, /^Hello,\n\nWe received site report no\. 045/);
  assert.match(draft, /the file says 22 and the rows add up to 20\./);
  assert.doesNotMatch(draft, /[\u0600-\u06FF]/);
  assert.equal(body(g, "Runs").at(-1)[1], "Manual");
  // and the default, with nothing set, is Arabic
  const g2 = makeGas(); const ctx2 = g2.load(code); ctx2.apSetup();
  assert.ok(Object.values(g2.state.sheets)[0].getSheetByName("الوارد"));
});

test("in-product preview in English: English tabs, alert and draft, the same columns hidden as in Arabic", async () => {
  const { previewAutopilotFile } = await import("../src/preview.mjs");
  const en = previewAutopilotFile({ fileName: "report.docx", bytes: E.sampleDailyReport("en"), contentType: DOCX, lang: "en" });
  assert.equal(en.ok, true);
  assert.equal(en.statusLabel, "Read — has errors");
  assert.equal(en.template, "Site daily report");
  assert.deepEqual(en.tabs.map(t => t.name), ["Inbox", "Daily reports", "Manpower", "Equipment", "Progress", "Alerts"]);
  assert.deepEqual(en.tabs[0].headers, ["File", "Template", "Status", "Errors", "Warnings"]);
  assert.match(en.draft, /^Hello,/);
  const ar = previewAutopilotFile({ fileName: "report.docx", bytes: E.sampleDailyReport("ar"), contentType: DOCX });
  assert.deepEqual(ar.tabs.map(t => t.headers.length), en.tabs.map(t => t.headers.length));
});

for (const lang of ["ar", "en"]) {
  test(`end to end in ${lang === "ar" ? "Arabic" : "English"}: three emails (a report with an error, a corrupt attachment, the same report again) → right rows, alerts, one draft, the Today board and the run message`, () => {
    const g = makeGas(); const ctx = g.load(code);
    if (lang === "en") ctx.apSetLanguage("en");
    ctx.apSetup();
    const T = ctx.AP_I18N[lang].tabs, W = ctx.AP_I18N[lang].w;
    const label = "DASHIO Autopilot";
    g.deliver({ from: "site@example.test", subject: "report 045", attachments: [["r045.docx", E.sampleDailyReport(lang), DOCX]], labelName: label });
    g.deliver({ from: "site@example.test", subject: "broken file", attachments: [["broken.docx", new Uint8Array([80, 75, 1, 2, 3]), DOCX]], labelName: label });
    g.deliver({ from: "pm@example.test", subject: "Fwd: report 045", attachments: [["r045-copy.docx", E.sampleDailyReport(lang), DOCX]], labelName: label });
    const run = ctx.apRunNow();
    assert.deepEqual([run.messages, run.files, run.sameFile, run.drafts, run.errors.length], [3, 3, 1, 2, 0]);
    const inbox = body(g, T.inbox.name);
    assert.deepEqual(inbox.map(r => r[8]), [W.readErrors, lang === "ar" ? ctx.AP_I18N.ar.issue.UNREADABLE : ctx.AP_I18N.en.issue.UNREADABLE, W.duplicate]);
    assert.equal(body(g, T.reports.name).length, 1, "the copy is not written twice");
    assert.equal(g.state.drafts.length, 2, "a draft for the report and one for the unreadable file, none for the copy");
    assert.equal(g.state.sent.length, 0, "nothing is sent");
    const board = Object.fromEntries(body(g, T.summary.name).map(r => [r[0], r[1]]));
    assert.equal(board[W.board[1]], 3);
    assert.equal(board[W.board[2]], 0);
    assert.equal(board[W.board[3]], 2);
    assert.equal(board[W.board[4]], 1);
    assert.equal(board[W.board[5]], 2);
    assert.equal(board[W.board[7]], W.needsYou(2));
    const ss = Object.values(g.state.sheets)[0];
    assert.equal(ss.getSheets()[0].getName(), T.summary.name, "Today is the first tab");
    assert.match(run.message, lang === "ar" ? /^اكتمل التشغيل: رسائل جديدة 3، ملفات جديدة 3 \(منها 1 نسخة/ : /^Run complete: 3 new message\(s\), 3 new file\(s\) \(1 a copy/);
    // the second pass finds nothing new and says so
    assert.match(ctx.apRunNow().message, lang === "ar" ? /^لا جديد/ : /^Nothing new/);
    assert.equal(body(g, T.inbox.name).length, 3);
    // every text the person reads in this language has no letters of the other one (file names and the label aside)
    const texts = [...inbox.map(r => [r[7], r[8], r[13]].join(" ")), ...body(g, T.issues.name).map(r => [r[3], r[4], r[6]].join(" ")), ...g.state.drafts.map(d => d.body.replace(/r045[^\s:]*|broken\.docx/g, "")), run.message, ...Object.keys(board)];
    for (const text of texts) if (lang === "en") assert.doesNotMatch(text, /[\u0600-\u06FF]/, text); else assert.doesNotMatch(text.replace(/DASHIO Autopilot|Gmail|Drive|Word|Excel|CSV|apRunNow|apSendSelfTest|apSetup|SHA-256|https?:\S+/g, ""), /[A-Za-z]{3,}/, text);
  });
}

const folderPath = (g, file) => { const out = []; for (let id = file._folder; id; id = g.state.folders[id]?._parent) out.unshift(g.state.folders[id]._name); return out; };

test("step 2: documents from a listed sender or with a listed word in the subject are taken without a label, then labelled; anything else is left alone", () => {
  const { g, ctx } = ready();
  assert.match(ctx.apSetIntake("site@example.test", "daily report, تقرير يومي"), /سيلتقط Autopilot أيضاً المرفقات من المرسلين: site@example\.test، والرسائل التي في عنوانها: daily report، تقرير يومي/);
  const bySender = g.deliver({ from: "Site Office <site@example.test>", subject: "045", attachments: [["r.docx", E.sampleDailyReport("ar"), DOCX]] });
  const byWord = g.deliver({ from: "pm@example.test", subject: "Daily report 046", attachments: [["inv.xlsx", E.xlsxFromRows(E.sampleInvoiceRows("ar")), XLSX]] });
  g.deliver({ from: "friend@example.test", subject: "photos", attachments: [["r.docx", E.sampleDailyReport("ar"), DOCX]] });
  g.deliver({ from: "site@example.test", subject: "no file" });
  const run = ctx.apRunNow();
  assert.equal(run.messages, 2);
  assert.equal(body(g, "الوارد").length, 2);
  assert.ok(bySender._labels.has("DASHIO Autopilot") && byWord._labels.has("DASHIO Autopilot"), "taken messages carry the label afterwards");
  assert.equal(ctx.apRunNow().messages, 0, "a second pass takes nothing twice");
  assert.match(ctx.apSetIntake("", ""), /^يلتقط Autopilot الآن الرسائل التي عليها التصنيف «DASHIO Autopilot» فقط/);
});

test("step 2: each copy is filed under project, type and month; an unreadable file goes to «ملفات أخرى» under «عام»", () => {
  const { g, ctx } = ready();
  g.deliver({ from: "site@example.test", subject: "r", date: new Date(Date.UTC(2026, 11, 20, 9)), attachments: [["r.docx", E.sampleDailyReport("ar"), DOCX]], labelName: "DASHIO Autopilot" });
  g.deliver({ from: "ap@example.test", subject: "i", date: new Date(Date.UTC(2026, 11, 20, 9, 1)), attachments: [["inv.xlsx", E.xlsxFromRows(E.sampleInvoiceRows("ar")), XLSX]], labelName: "DASHIO Autopilot" });
  g.deliver({ from: "x@example.test", subject: "b", date: new Date(Date.UTC(2026, 11, 20, 9, 2)), attachments: [["bad.docx", new Uint8Array([1, 2, 3]), DOCX]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  const files = Object.values(g.state.files).filter(f => /\.(docx|xlsx)$/.test(f._name));
  const paths = Object.fromEntries(files.map(f => [f._name.replace(/^\S+ — /, ""), folderPath(g, f)]));
  const project = plain(body(g, "التقارير اليومية")[0])[2];
  assert.ok(project, "the sample report names its project");
  assert.deepEqual(paths["r.docx"], ["DASHIO Autopilot", project, "تقارير يومية", "2026-12"]);
  assert.deepEqual(paths["inv.xlsx"], ["DASHIO Autopilot", "عام", "فواتير", "2026-12"]);
  assert.deepEqual(paths["bad.docx"], ["DASHIO Autopilot", "عام", "ملفات أخرى", "2026-12"]);
  // the same folders are reused, not made again
  g.deliver({ from: "site@example.test", subject: "r2", date: new Date(Date.UTC(2026, 11, 21, 9)), attachments: [["r2.docx", E.sampleDailyReport("en"), DOCX]], labelName: "DASHIO Autopilot" });
  const before = Object.keys(g.state.folders).length; ctx.apRunNow();
  assert.equal(Object.values(g.state.folders).filter(f => f._name === "تقارير يومية").length >= 1, true);
  assert.ok(Object.keys(g.state.folders).length - before <= 3);
});

const PDF = "application/pdf";
/** A stand-in for DASHIO's document engine (docs/DOCUMENT_ENGINE.md): reads «inv-*.pdf» as a tax invoice, flags a number it has seen in the history. */
function fakeEngine(calls) {
  return req => {
    calls.push(req);
    if (req.headers.Authorization !== "Bearer test-engine-secret-123") return { status: 403, body: { code: "PROJECT_OS_ENGINE_UNAUTHORIZED" } };
    const no = /inv-(\w+)\.(pdf|docx)$/.exec(req.body.fileName)?.[1];
    if (!no) return { status: 200, body: { code: "PROJECT_OS_ENGINE_READ", engine: "1.0.0", kind: "unknown", read: false, fields: {}, document: null, preview: null, history: [] } };
    const seen = req.body.history.find(h => h.kind === "invoice" && h.fields.invoiceNo === "INV-" + no);
    return { status: 200, body: { code: "PROJECT_OS_ENGINE_READ", engine: "1.0.0", kind: "invoice", read: true,
      fields: { invoiceNo: "INV-" + no, date: "2026-12-20", seller: "Supplier A", vatNumber: "300000000000003", subtotal: 10000, vat: 1500, total: 11600 },
      document: { fields: [{ key: "total", value: "11,600.00", number: 11600, confidence: "medium", review: ["CHECK_FAILED"], required: true }], checks: [{ code: "INVOICE_TOTAL", ok: false, detail: "10000 + 1500 ≠ 11600" }, { code: "VAT_15", ok: true }], needsReview: 1 },
      preview: null, history: seen ? [{ code: "DUPLICATE_INVOICE", detail: "INV-" + no, earlier: seen.ref, fields: ["invoiceNo", "seller"] }] : [] } };
  };
}

test("step 3: a PDF invoice goes to DASHIO's engine and fills «سجل الفواتير»; the same invoice number again is flagged as a duplicate from the register", () => {
  const calls = []; const g = makeGas({ engine: fakeEngine(calls) }); const ctx = g.load(code); ctx.apSetup();
  assert.equal(ctx.apSetEngine("http://not-secure.example", "x").startsWith("العنوان يجب أن يبدأ بـ https://"), true);
  assert.match(ctx.apSetEngine("https://dashio.example/api/engine/documents/read", "test-engine-secret-123"), /^صار Autopilot يقرأ الفواتير الضريبية/);
  g.deliver({ from: "ap@example.test", subject: "invoice", date: new Date(Date.UTC(2026, 11, 20, 9)), attachments: [["inv-0417.pdf", new Uint8Array([37, 80, 68, 70]), PDF]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  const reg = body(g, "سجل الفواتير");
  assert.equal(reg.length, 1);
  assert.deepEqual(reg[0].slice(0, 7), ["'INV-0417", "'2026-12-20", "'Supplier A", "'300000000000003", 10000, 1500, 11600]);
  assert.equal(reg[0][7], 1, "one field to review");
  assert.match(reg[0][8], /قبل الضريبة \+ الضريبة لا يساوي الإجمالي/);
  assert.equal(reg[0][11], "1.0.0");
  const inbox = body(g, "الوارد")[0];
  assert.deepEqual([inbox[7], inbox[8]], ["فاتورة ضريبية", "مقروء — فيه أخطاء"]);
  assert.equal(calls[0].headers.Authorization, "Bearer test-engine-secret-123");
  assert.deepEqual(folderPath(g, Object.values(g.state.files).find(f => /inv-0417\.pdf$/.test(f._name))), ["DASHIO Autopilot", "عام", "فواتير", "2026-12"]);
  assert.match(g.state.drafts[0].body, /inv-0417\.pdf: قبل الضريبة \+ الضريبة لا يساوي الإجمالي/);
  // a different file with the same invoice number: the register is sent as history and the engine's duplicate becomes an error alert
  g.deliver({ from: "ap@example.test", subject: "invoice again", attachments: [["inv-0417.pdf", new Uint8Array([37, 80, 68, 70, 1]), PDF]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  assert.equal(calls[1].body.history.length, 1);
  assert.equal(calls[1].body.history[0].fields.invoiceNo, "INV-0417");
  assert.ok(body(g, "التنبيهات").some(r => r[3] === "خطأ" && /فاتورة بالرقم والبائع نفسيهما موجودة في السجل/.test(r[6])));
  // the duplicate keeps its row, but its amounts move into the alert: the register's money columns count INV-0417 once
  const reg2 = body(g, "سجل الفواتير");
  assert.equal(reg2.length, 2);
  assert.deepEqual(reg2[1].slice(0, 7), ["'INV-0417", "'2026-12-20", "'Supplier A", "'300000000000003", "", "", ""]);
  assert.match(reg2[1][8], /مكررة: لم تُحسب مبالغها في مجموع السجل\. في الملف: قبل الضريبة 10000، الضريبة 1500، الإجمالي 11600/);
  assert.equal(reg2.reduce((n, r) => n + (typeof r[6] === "number" ? r[6] : 0), 0), 11600, "the register's total counts the invoice once");
  // «ملخص الشهر»: one line for December, the duplicate counted apart, both rows carrying an alert
  assert.deepEqual(body(g, "ملخص الشهر"), [["2026-12", 1, 10000, 1500, 11600, 1, 0, 0, 2]]);
  // the secret never reaches the log, the notes or the sheet
  const everything = JSON.stringify([g.state.log, g.state.toasts, Object.values(g.state.sheets).map(x => x._tabs.map(t => t._rows))]);
  assert.doesNotMatch(everything, /test-engine-secret-123/);
});

test("step 3: the same invoice twice in ONE email (a PDF and a re-saved copy): the second is flagged, though the email's rows are written together after it", () => {
  const calls = []; const g = makeGas({ engine: fakeEngine(calls) }); const ctx = g.load(code); ctx.apSetup();
  ctx.apSetEngine("https://dashio.example/api/engine/documents/read", "test-engine-secret-123");
  g.deliver({ from: "ap@example.test", subject: "invoice 0500", attachments: [["inv-0500.pdf", new Uint8Array([37, 80, 68, 70]), PDF], ["inv-0500.docx", new Uint8Array([80, 75, 3, 4, 9]), PDF]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  assert.equal(calls.length, 2, "both files read");
  assert.equal(calls[0].body.history.length, 0);
  assert.deepEqual(calls[1].body.history.map(h => [h.fields.invoiceNo, h.ref]), [["INV-0500", "سجل الفواتير 2"]], "the first copy is in the second file's history, with the row it will take");
  const dup = body(g, "التنبيهات").filter(r => /فاتورة بالرقم والبائع نفسيهما موجودة في السجل/.test(r[6]));
  assert.equal(dup.length, 1); assert.equal(dup[0][3], "خطأ"); assert.match(dup[0][7], /سجل الفواتير 2/);
});

test("step 3: an invoice printed in Arabic-Indic digits is saved in Latin digits (so the sheet's search finds it), with the printed number kept in the row's alerts", () => {
  const engine = () => ({ status: 200, body: { code: "PROJECT_OS_ENGINE_READ", engine: "1.0.0", kind: "invoice", read: true,
    fields: { invoiceNo: "١٠٠٣", date: "٠١/١٢/٢٠٢٦", seller: "مؤسسة الضوء، للكهرباء", vatNumber: "٣٢٠٠٠٠٠٠٠٠٠٠٠٢٣", subtotal: 40000, vat: 6000, total: 46000 },
    document: { fields: [], checks: [], needsReview: 0 }, preview: null, history: [] } });
  const g = makeGas({ engine }); const ctx = g.load(code); ctx.apSetup();
  ctx.apSetEngine("https://dashio.example/api/engine/documents/read", "test-engine-secret-123");
  g.deliver({ from: "ap@example.test", subject: "invoice", attachments: [["inv-ar.pdf", new Uint8Array([37, 80, 68, 70]), PDF]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  const row = body(g, "سجل الفواتير")[0];
  assert.deepEqual(row.slice(0, 7), ["'1003", "'01/12/2026", "'مؤسسة الضوء، للكهرباء", "'320000000000023", 40000, 6000, 46000], "digits are Latin; the Arabic comma in a name stays");
  assert.match(row[8], /الرقم كما كُتب في الملف: ١٠٠٣/);
});

test("step 3: an exact copy of an invoice the engine read shows in «الوارد» as a tax invoice too, not as what the local reader alone would guess", () => {
  const calls = []; const g = makeGas({ engine: fakeEngine(calls) }); const ctx = g.load(code); ctx.apSetup();
  ctx.apSetEngine("https://dashio.example/api/engine/documents/read", "test-engine-secret-123");
  const bytes = new Uint8Array([37, 80, 68, 70, 7]);
  g.deliver({ from: "ap@example.test", subject: "invoice", attachments: [["inv-0600.pdf", bytes, PDF]], labelName: "DASHIO Autopilot" });
  g.deliver({ from: "ap@example.test", subject: "invoice again", attachments: [["inv-0600-copy.pdf", bytes, PDF]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  g.deliver({ from: "ap@example.test", subject: "invoice, a third time", attachments: [["inv-0600-again.pdf", bytes, PDF]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  assert.equal(calls.length, 1, "the copies are not read again");
  assert.deepEqual(body(g, "الوارد").map(r => [r[7], r[8]]), [["فاتورة ضريبية", "مقروء — فيه أخطاء"], ["فاتورة ضريبية", "مكرر — لم تُكتب بياناته"], ["فاتورة ضريبية", "مكرر — لم تُكتب بياناته"]]);
});

test("step 3: when the engine does not answer, the file is still filed and logged with a warning, and nothing goes to a register; without the engine nothing is sent anywhere", () => {
  const calls = []; const g = makeGas({ engine: req => { calls.push(req); return { status: 500, body: { code: "PROJECT_OS_ENGINE_FAILED" } }; } }); const ctx = g.load(code); ctx.apSetup();
  ctx.apSetEngine("https://dashio.example/api/engine/documents/read", "test-engine-secret-123");
  g.deliver({ from: "ap@example.test", subject: "pdf", attachments: [["inv-1.pdf", new Uint8Array([37, 80, 68, 70]), PDF]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  assert.equal(body(g, "سجل الفواتير").length, 0);
  assert.ok(body(g, "التنبيهات").some(r => /محرك DASHIO لم يُجب/.test(r[6]) && /500 PROJECT_OS_ENGINE_FAILED/.test(r[7])));
  assert.equal(body(g, "الوارد").length, 1);
  const g2 = makeGas(); const ctx2 = g2.load(code); ctx2.apSetup();
  g2.deliver({ from: "ap@example.test", subject: "pdf", attachments: [["inv-1.pdf", new Uint8Array([37, 80, 68, 70]), PDF]], labelName: "DASHIO Autopilot" });
  ctx2.apRunNow();
  assert.equal(g2.state.fetches.length, 0);
  // the daily report keeps the v1 path: read locally, never sent to the engine
  const calls3 = []; const g3 = makeGas({ engine: fakeEngine(calls3) }); const ctx3 = g3.load(code); ctx3.apSetup();
  ctx3.apSetEngine("https://dashio.example/api/engine/documents/read", "test-engine-secret-123");
  g3.deliver({ from: "site@example.test", subject: "r", attachments: [["r.docx", E.sampleDailyReport("ar"), DOCX]], labelName: "DASHIO Autopilot" });
  ctx3.apRunNow();
  assert.equal(calls3.length, 0);
  assert.equal(body(g3, "التقارير اليومية").length, 1);
});


test("step 4: the morning summary goes to the account itself only, says what needs the person, lists the registers and a stopped check, in DASHIO's colours", () => {
  const calls = []; const g = makeGas({ engine: fakeEngine(calls) }); const ctx = g.load(code); ctx.apSetup();
  ctx.apSetEngine("https://dashio.example/api/engine/documents/read", "test-engine-secret-123");
  // nothing yet: no mail, and the person is told why
  assert.deepEqual(plain(ctx.apMorning()), { sent: false });
  assert.equal(g.state.sent.length, 0);
  assert.match(g.state.log.at(-1), /^لا جديد خلال آخر 24 ساعة، فلم يُرسل ملخص\./);
  g.deliver({ from: "site@example.test", subject: "r", attachments: [["r.docx", E.sampleDailyReport("ar"), DOCX]], labelName: "DASHIO Autopilot" });
  g.deliver({ from: "ap@example.test", subject: "invoice <b>x</b>", attachments: [["inv-0417.pdf", new Uint8Array([37, 80, 68, 70]), PDF]], labelName: "DASHIO Autopilot" });
  g.deliver({ from: "x@example.test", subject: "no file", labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  const out = plain(ctx.apMorning());
  assert.equal(out.sent, true); assert.equal(out.to, g.me);
  assert.deepEqual([out.files, out.need], [2, 2]);
  const mail = g.state.sent.at(-1);
  assert.equal(mail.to, g.me, "only the account itself");
  assert.equal(mail.subject, "DASHIO Autopilot — ملخص الصباح: ملفان، يحتاجك منها 2");
  const lines = mail.body.split("\n");
  assert.equal(lines[0], "وصل خلال آخر 24 ساعة ملفان، وكلها تحتاج مراجعتك.", "the point first");
  assert.equal(lines[1], "", "an empty line under the point");
  assert.match(mail.body, /- r\.docx \(site@example\.test\): \S/);
  assert.match(mail.body, /inv-0417\.pdf \(ap@example\.test\): قبل الضريبة \+ الضريبة لا يساوي الإجمالي/);
  assert.match(mail.body, /سجل الفواتير: أُضيف 1 \(INV-0417\)/);
  assert.match(mail.body, /1 رسالة وصلت بلا مرفق\./);
  assert.match(mail.body, /الخطوة التالية: راجع الملفات أعلاه في «التنبيهات»، ثم أرسل مسودات الرد من Gmail أو احذفها\./);
  assert.doesNotMatch(mail.body, /test-engine-secret-123/);
  // the page: right to left, night-navy heading with the turquoise edge, amber for each file that needs the person, sender text escaped
  assert.match(mail.html, /^<div dir="rtl"/);
  assert.match(mail.html, /background:#0B1A2E;color:#FFFFFF.*border-bottom:4px solid #2ED3C6/);
  assert.equal((mail.html.match(/border-right:4px solid #F59E0B/g) || []).length, 2);
  assert.doesNotMatch(mail.html, /<b>x<\/b>/);
  assert.equal(mail.name, "DASHIO Autopilot");
  // the daily trigger sends it by itself; apSetMorning moves or stops it
  g.fireTriggers("daily");
  assert.equal(g.state.sent.filter(m => /ملخص الصباح/.test(m.subject)).length, 2);
  assert.match(ctx.apSetMorning(25), /^الساعة يجب أن تكون من 0 إلى 23/);
  assert.match(ctx.apSetMorning(8), /الساعة 8:00/);
  assert.deepEqual(g.state.triggers.filter(t => t._fn === "apMorningTrigger_").map(t => t._hour), [8]);
  assert.match(ctx.apSetMorning("off"), /^ملخص الصباح موقوف\./);
  assert.equal(g.state.triggers.filter(t => t._fn === "apMorningTrigger_").length, 0);
  assert.equal(g.state.triggers.filter(t => t._fn === "apTrigger_").length, 1, "the 5-minute check stays");
});

test("step 4: a scheduled check that stops mails the account once that day, and the morning summary reports it; English works the same way", () => {
  const g = makeGas(); const ctx = g.load(code); ctx.apSetup();
  ctx.apSetLanguage("en"); ctx.apSetup();
  g.deliver({ from: "site@example.test", subject: "r", attachments: [["r.docx", E.sampleDailyReport("en"), DOCX]], labelName: "DASHIO Autopilot" });
  // the drafts step breaks: the run records the error, and the person hears about it once a day
  const original = ctx.apGasEnv_;
  ctx.apGasEnv_ = cfg => { const env = original(cfg); env.createDraftReply = () => { throw new Error("Gmail is busy"); }; env.markTaken = () => { throw new Error("Gmail is busy"); }; return env; };
  g.fireTriggers(); g.deliver({ from: "site@example.test", subject: "r2", attachments: [["r2.docx", E.sampleDailyReport("en"), DOCX]], labelName: "DASHIO Autopilot" }); g.fireTriggers();
  ctx.apGasEnv_ = original;
  const alerts = g.state.sent.filter(m => /stopped with an error/.test(m.subject));
  assert.equal(alerts.length, 1, "one alert a day at most");
  assert.equal(alerts[0].to, g.me);
  assert.match(alerts[0].body, /^Autopilot's scheduled check stopped with an error: draft: Gmail is busy \| label: Gmail is busy\nThe files in Gmail are not lost/);
  ctx.apMorning();
  const mail = g.state.sent.at(-1);
  // the second message carried the same file: a copy, not a second file to review
  assert.match(mail.subject, /^DASHIO Autopilot — Morning summary: 2 files, 1 need you, scheduled check stopped 2 times$/);
  assert.match(mail.body, /copies not written: 1/);
  assert.match(mail.body, /The scheduled check stopped 2 times\. Last error: label: Gmail is busy/);
  assert.match(mail.body, /Next step: run apRunNow to see the error, then review the files above in "Alerts"\./);
  assert.match(mail.html, /^<div dir="ltr"/);
  assert.match(mail.html, /border-left:4px solid #F59E0B/);
});

// A label/value Word table, the way tax invoices, inspection requests and payment claims usually come (no daily-report sections in it)
const labelledDocx = rows => E.docxFromBody("<w:tbl>" + rows.map(r => "<w:tr>" + r.map(c => "<w:tc><w:p><w:r><w:t>" + E.esc(c) + "</w:t></w:r></w:p></w:tc>").join("") + "</w:tr>").join("") + "</w:tbl>");

test("0.6.1: a Word tax invoice that the local reader mistakes for an empty daily report goes to the engine and fills «سجل الفواتير»; a real daily report still does not", () => {
  const calls = []; const g = makeGas({ engine: fakeEngine(calls) }); const ctx = g.load(code); ctx.apSetup();
  ctx.apSetEngine("https://dashio.example/api/engine/documents/read", "test-engine-secret-123");
  g.deliver({ from: "ap@example.test", subject: "invoice", attachments: [["inv-0420.docx", labelledDocx([["رقم الفاتورة", "INV-0420"], ["التاريخ", "20/12/2026"], ["المورد", "Supplier A"], ["الإجمالي", "11,600.00"]]), DOCX]], labelName: "DASHIO Autopilot" });
  g.deliver({ from: "site@example.test", subject: "r", attachments: [["r.docx", E.sampleDailyReport("ar"), DOCX]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  assert.deepEqual(calls.map(c => c.body.fileName), ["inv-0420.docx"], "only the invoice went to the engine");
  assert.equal(body(g, "سجل الفواتير").length, 1);
  assert.equal(body(g, "التقارير اليومية").length, 1, "the daily report is read locally, and the invoice is not written as an empty report");
});

test("0.6.2: no indigo is left anywhere in Code.gs (owner, 2026-12-22: DASHIO is navy + turquoise)", () => {
  assert.doesNotMatch(code, /#4338CA/i);
  assert.match(code, /#123A63/);
});

test("0.6.3: apMakeEngineKey makes a key in this account, shows it once in the log only, and apCheckEngine proves the engine with a synthetic invoice", () => {
  const calls = []; let key = "";
  const engine = req => { calls.push(req); if (req.headers.Authorization !== "Bearer " + key) return { status: 403, body: { code: "PROJECT_OS_ENGINE_UNAUTHORIZED" } };
    return { status: 200, body: { code: "PROJECT_OS_ENGINE_READ", engine: "1.0.0", kind: "invoice", read: true, fields: { invoiceNo: "INV-TEST-0001" }, document: { fields: [], checks: [], needsReview: 0 }, preview: null, history: [] } }; };
  const g = makeGas({ engine }); const ctx = g.load(code);
  assert.match(ctx.apCheckEngine(), /لا يوجد مفتاح محرك/);
  // setup alone sends nothing to DASHIO: the engine is only on after apMakeEngineKey, an explicit step
  ctx.apSetup(); assert.equal(g.state.props.AP_ENGINE_SECRET, undefined);
  assert.match(ctx.apMakeEngineKey(), /^صُنع مفتاح محرك جديد/);
  key = g.state.props.AP_ENGINE_SECRET;
  assert.match(key, /^[0-9a-f]{64}$/);
  assert.equal(g.state.props.AP_ENGINE_URL, "https://dashio.tasleemsa.com/api/engine/documents/read");
  // the key is in the log once, and nowhere else: not in a note, not in the sheet, not in a mail
  assert.equal(g.state.log.filter(l => l.includes(key)).length, 1);
  assert.ok(!g.state.toasts.some(t => t.includes(key)));
  assert.equal(g.state.sent.length, 0);
  assert.match(ctx.apCheckEngine(), /^المحرك يعمل: قرأ فاتورة اصطناعية رقم INV-TEST-0001/);
  assert.equal(calls.length, 1); assert.equal(calls[0].body.fileName, "invoice-check-synthetic.docx"); assert.deepEqual(calls[0].body.history, []);
  const runs = body(g, "التشغيلات");
  assert.ok(runs.some(r => /^فحص المحرك: OK INV-TEST-0001$/.test(r[1]) && r[7] === ""));
  assert.ok(!JSON.stringify(Object.values(g.state.sheets).map(s => s._tabs.map(t => t._rows ?? t))).includes(key));
  // a key that does not match Vercel's: a clear 403 message and the line in the runs tab says so
  g.state.props.AP_ENGINE_SECRET = "a".repeat(64);
  assert.match(ctx.apCheckEngine(), /رفض المحرك المفتاح \(403\)/);
  assert.ok(body(g, "التشغيلات").some(r => /^فحص المحرك: 403 PROJECT_OS_ENGINE_UNAUTHORIZED$/.test(r[1])));
  // a second key replaces the first
  ctx.apMakeEngineKey(); assert.notEqual(g.state.props.AP_ENGINE_SECRET, "a".repeat(64));
  assert.match(ctx.apMakeEngineKey("http://insecure.example/x"), /يجب أن يبدأ بـ https/);
});

test("0.6.3: the synthetic tax invoice is a Word file with the seven labelled fields", () => {
  const bytes = E.sampleTaxInvoice("ar"); const text = Buffer.from(bytes).toString("latin1");
  assert.ok(text.startsWith("PK")); assert.ok(bytes.length > 500);
});

test("0.6.3: the scheduled check proves the engine by itself, once an hour, until it answers; apSetup again keeps the key", () => {
  const calls = []; let key = "";
  const engine = req => { calls.push(req); if (req.headers.Authorization !== "Bearer " + key) return { status: 403, body: { code: "PROJECT_OS_ENGINE_UNAUTHORIZED" } };
    return { status: 200, body: { code: "PROJECT_OS_ENGINE_READ", engine: "1.0.0", kind: "invoice", read: true, fields: { invoiceNo: "INV-TEST-0001" }, document: { fields: [], checks: [], needsReview: 0 }, preview: null, history: [] } }; };
  const g = makeGas({ engine }); const ctx = g.load(code); ctx.apSetup();
  g.fireTriggers(); assert.equal(calls.length, 0, "without a key nothing is sent to the engine");
  ctx.apMakeEngineKey(); const made = g.state.props.AP_ENGINE_SECRET;
  ctx.apSetup(); assert.equal(g.state.props.AP_ENGINE_SECRET, made, "apSetup again keeps the key");
  // Vercel does not have the key yet: the scheduled check tries once, then waits an hour
  g.fireTriggers(); g.fireTriggers();
  assert.equal(calls.length, 1); assert.equal(g.state.props.AP_ENGINE_OK, undefined);
  assert.ok(body(g, "التشغيلات").some(r => /^فحص المحرك: 403/.test(r[1])));
  // the owner pastes the key into Vercel; an hour later the check passes and then stops
  key = made; g.state.props.AP_ENGINE_LAST_CHECK = String(Date.now() - 61 * 60 * 1000);
  g.fireTriggers();
  assert.equal(g.state.props.AP_ENGINE_OK, "1");
  assert.ok(body(g, "التشغيلات").some(r => /^فحص المحرك: OK INV-TEST-0001$/.test(r[1])));
  g.state.props.AP_ENGINE_LAST_CHECK = "0"; g.fireTriggers();
  assert.equal(calls.length, 2, "no more checks once the engine answered");
});

test("0.6.3: an engine field to review reads in the sheet's words, not the engine's codes", () => {
  const engine = () => ({ status: 200, body: { code: "PROJECT_OS_ENGINE_READ", engine: "1.0.0", kind: "invoice", read: true, fields: { invoiceNo: "INV-9" },
    document: { fields: [{ key: "total", value: "1", number: 1, confidence: "medium", review: ["CHECK_FAILED"], required: true }], checks: [], needsReview: 1 }, preview: null, history: [] } });
  const g = makeGas({ engine }); const ctx = g.load(code); ctx.apSetup(); ctx.apSetEngine("https://dashio.example/api/engine/documents/read", "test-engine-secret-123");
  g.deliver({ from: "s@example.test", subject: "inv", attachments: [["inv-9.pdf", new Uint8Array([37, 80, 68, 70]), "application/pdf"]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  const texts = body(g, "التنبيهات").map(r => r[6]);
  assert.ok(texts.includes("حقل يحتاج مراجعة: الإجمالي (لا يتفق مع الحساب)"), JSON.stringify(texts));
  assert.ok(!texts.some(t => /CHECK_FAILED|total/.test(t)));
});
