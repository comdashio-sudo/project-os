// node --test autopilot/google-workspace/test/   — runs the BUILT Code.gs (the file a customer pastes) against the Apps Script stand-in.
import test from "node:test";
import assert from "node:assert/strict";
import { build } from "../build.mjs";
import { makeGas } from "./fake-gas.mjs";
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
