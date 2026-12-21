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
  for (const f of ["apSetup", "apRunNow", "apSendSelfTest", "apStop", "apTrigger_", "apRun"]) assert.equal(typeof ctx[f], "function", f);
  assert.equal(typeof ctx.ZDE.extract, "function");
  assert.equal(typeof ctx.extract, "undefined", "engine functions stay inside ZDE");
});

test("setup creates label, folder, spreadsheet with 7 right-to-left tabs and one 5-minute trigger; running it again adds nothing", () => {
  const { g, ctx } = ready();
  assert.ok(g.state.labels["DASHIO Autopilot"]);
  const ss = Object.values(g.state.sheets)[0];
  for (const t of Object.values(ctx.AP_TABS)) { const sh = ss.getSheetByName(t.name); assert.ok(sh, t.name); assert.equal(sh._rtl, true); assert.deepEqual(plain(sh._rows[0]), plain(t.headers)); }
  ctx.apSetup();
  assert.equal(g.state.triggers.length, 1);
  assert.equal(g.state.triggers[0]._every, 5);
  assert.equal(Object.keys(g.state.sheets).length, 1);
  assert.equal(Object.keys(g.state.folders).length, 1);
});

test("the sheet carries DASHIO's logo colours: indigo header with white bold text, aqua on the inbox tab only, amber on alerts, IBM Plex Sans Arabic", () => {
  const { g, ctx } = ready();
  const ss = Object.values(g.state.sheets)[0];
  for (const [key, t] of Object.entries(ctx.AP_TABS)) {
    const sh = ss.getSheetByName(t.name);
    assert.deepEqual(plain(sh._header), { background: "#4338CA", color: "#FFFFFF", weight: "bold" }, t.name);
    assert.equal(sh._font, "IBM Plex Sans Arabic", t.name);
    assert.equal(sh._tabColor, key === "inbox" ? "#2ED3C6" : key === "issues" ? "#F59E0B" : "#4338CA", t.name);
  }
  // a tab that an earlier version made without the identity gets it at the next setup
  const inbox = ss.getSheetByName(ctx.AP_TABS.inbox.name); inbox._header = {}; inbox._tabColor = null;
  ctx.apSetup();
  assert.equal(inbox._header.background, "#4338CA");
  assert.equal(inbox._tabColor, "#2ED3C6");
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
  assert.match(ctx.apStop() === 1 ? g.state.log.at(-1) : "", /^أُوقف الفحص المجدول[\s\S]*شغّل apSetup/);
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
  assert.equal(ctx.apStop(), 1);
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
