// The whole Autopilot path with made-up documents, the way a customer's account would see it: a mailed document → the right Drive folder →
// read (locally, or by DASHIO's engine over HTTP) → a row in the right tab → a mistake flagged → a repeat skipped. 12 files in Arabic and
// English, three of them broken on purpose. The Apps Script runs in the in-memory runtime; the engine is real (the production handler on
// 127.0.0.1 with LOCAL_ENGINE=1, or production itself). Prints counts and codes only, never the secret or a file's content.
//   ENGINE_URL=http://127.0.0.1:4791/api/engine/documents/read ENGINE_SECRET=… LOCAL_ENGINE=1 npx tsx autopilot/google-workspace/full-path-check.ts
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "./build.mjs";
import { makeGas } from "./src/memory-gas.mjs";
import * as E from "./src/engine.js";
import { buildLabelledDocx, CLAIM_AR, CLAIM_EN, INVOICE_AR, INVOICE_EN, WIR_AR, WIR_EN } from "../../server/testing/constructionDocumentFixture";

const url = process.env.ENGINE_URL ?? "", secret = process.env.ENGINE_SECRET ?? "";
const local = process.env.LOCAL_ENGINE === "1" && /^http:\/\/127\.0\.0\.1:\d+\/api\/engine\/documents\/read$/.test(url);
if (!local && !/^https:\/\/[^/]+\/api\/engine\/documents\/read$/.test(url)) { console.error("ENGINE_URL must be https://<host>/api/engine/documents/read"); process.exit(2); }
if (secret.length < 16) { console.error("ENGINE_SECRET is missing or shorter than 16 characters"); process.exit(2); }

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document", XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const dir = mkdtempSync(join(tmpdir(), "autopilot-path-")), headers = join(dir, "headers");
writeFileSync(headers, `Authorization: Bearer ${secret}\n`, { mode: 0o600 });
const calls: { file: string; status: number; code: string; kind: string }[] = [];
const engine = (req: { url: string; body: { fileName: string } }) => {
  const body = join(dir, "body.json");
  writeFileSync(body, JSON.stringify(req.body), { mode: 0o600 });
  const out = execFileSync("curl", ["-sS", "-X", "POST", req.url, "-H", "content-type: application/json", "-H", `@${headers}`, "--data-binary", `@${body}`, "--max-time", "60", "-w", "\n%{http_code}"], { encoding: "utf8" });
  const cut = out.lastIndexOf("\n"), status = Number(out.slice(cut + 1));
  let json: { code?: string; kind?: string } = {};
  try { json = JSON.parse(out.slice(0, cut)); } catch { /* not JSON */ }
  calls.push({ file: req.body.fileName, status, code: json.code ?? "", kind: json.kind ?? "" });
  return { status, body: json };
};

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) failed++; };
try {
  const g = makeGas({ engine }); const ctx = g.load(build()); ctx.apSetup();
  g.state.props.AP_ENGINE_URL = url; g.state.props.AP_ENGINE_SECRET = secret;
  const label = "DASHIO Autopilot";
  const wrongTotal = INVOICE_AR.map(([k, v]) => [k, k === "الإجمالي شامل الضريبة" ? "11,600.00" : v] as [string, string]);
  const invoiceAr = new Uint8Array(await buildLabelledDocx("فاتورة ضريبية", INVOICE_AR, { rtl: true }));
  const docs: [string, string, Uint8Array, string][] = [
    ["فاتورة مورد", "فاتورة-INV-2026-0418.docx", invoiceAr, DOCX],
    ["Supplier invoice", "INV-2026-0417.docx", new Uint8Array(await buildLabelledDocx("Tax Invoice", INVOICE_EN)), DOCX],
    ["فاتورة بإجمالي خاطئ", "فاتورة-خطأ-الإجمالي.docx", new Uint8Array(await buildLabelledDocx("فاتورة ضريبية", wrongTotal, { rtl: true }).then(b => b)), DOCX],
    ["Inspection request", "WIR-ST-0231.docx", new Uint8Array(await buildLabelledDocx("Work Inspection Request", WIR_EN)), DOCX],
    ["طلب فحص", "WIR-AR-0232.docx", new Uint8Array(await buildLabelledDocx("طلب فحص أعمال", WIR_AR, { rtl: true })), DOCX],
    ["مستخلص", "مستخلص-08.docx", new Uint8Array(await buildLabelledDocx("مستخلص جاري", CLAIM_AR, { rtl: true })), DOCX],
    ["Payment claim", "IPC-07.docx", new Uint8Array(await buildLabelledDocx("Interim Payment Certificate", CLAIM_EN)), DOCX],
    ["تقرير يومي", "daily-report-045.docx", E.sampleDailyReport("ar"), DOCX],
    ["جدول فواتير", "invoices-dec.xlsx", E.xlsxFromRows(E.sampleInvoiceRows("ar")), XLSX],
    ["ملف تالف", "broken.docx", new Uint8Array([80, 75, 3, 4, 1, 2, 3, 4, 5, 6, 7, 8, 9]), DOCX],
  ];
  for (const [subject, name, bytes, type] of docs) g.deliver({ from: "synthetic@example.test", subject, attachments: [[name, bytes, type]], labelName: label });
  ctx.apRunNow();
  // second pass: the exact same invoice file again (must be skipped), and a different file with the same invoice number (must be flagged)
  g.deliver({ from: "synthetic@example.test", subject: "نفس الملف مرة ثانية", attachments: [["فاتورة-INV-2026-0418.docx", invoiceAr, DOCX]], labelName: label });
  g.deliver({ from: "synthetic@example.test", subject: "الفاتورة نفسها بملف آخر", attachments: [["فاتورة-مكررة.docx", new Uint8Array(await buildLabelledDocx("فاتورة ضريبية — نسخة", INVOICE_AR, { rtl: true })), DOCX]], labelName: label });
  ctx.apRunNow();

  const ss = Object.values(g.state.sheets)[0] as { getSheetByName(n: string): { _rows: unknown[][] } | null };
  const rows = (name: string) => (ss.getSheetByName(name)?._rows ?? []).slice(1);
  const alerts = rows("التنبيهات").map(r => String(r[6]) + " " + String(r[7]));
  const folders = g.state.folders as Record<string, { _id: string; _name: string; _parent: string | null }>;
  const pathOf = (fid: string): string => { const f = folders[fid]; return f ? (f._parent ? pathOf(f._parent) + "/" : "") + f._name : "?"; };
  const files = Object.values(g.state.files as Record<string, { _name: string; _folder: string }>).filter(f => f._folder && folders[f._folder]?._parent);
  const where = (part: string) => files.filter(f => f._name.includes(part)).map(f => pathOf(f._folder));
  console.log("engine answers:", JSON.stringify(calls.map(c => [c.file, c.status, c.kind])));
  console.log("folders:", JSON.stringify(files.map(f => [f._name.replace(/^\d{4}-\d\d-\d\d — /, ""), pathOf(f._folder).split("/").slice(1).join("/")])));

  check(calls.every(c => c.status === 200 && c.code === "PROJECT_OS_ENGINE_READ"), "every engine call answered 200 PROJECT_OS_ENGINE_READ");
  check(!calls.some(c => /daily-report|invoices-dec/.test(c.file)), "the daily report and the invoice sheet stay with the local reader (not sent to the engine)");
  check(rows("سجل الفواتير").length === 4, `«سجل الفواتير» has 4 invoices (AR, EN, wrong total, same number) — got ${rows("سجل الفواتير").length}`);
  check(rows("سجل طلبات الفحص").length === 2, `«سجل طلبات الفحص» has 2 (EN, AR) — got ${rows("سجل طلبات الفحص").length}`);
  check(rows("سجل المستخلصات").length === 2, `«سجل المستخلصات» has 2 (AR, EN) — got ${rows("سجل المستخلصات").length}`);
  check(rows("التقارير اليومية").length === 1, "«التقارير اليومية» has the daily report");
  check(alerts.some(a => /20/.test(a) && /22/.test(a)), "the daily report's 20 ≠ 22 is flagged");
  const totalAlerts = rows("التنبيهات").filter(r => String(r[2]).includes("خطأ-الإجمالي")).map(r => String(r[3]) + ": " + String(r[6]) + " " + String(r[7]));
  console.log("wrong-total alerts:", JSON.stringify(totalAlerts));
  check(totalAlerts.some(a => /11[,.]?600/.test(a) || /الإجمالي/.test(a)), "the wrong invoice total is flagged on that file");
  check(alerts.some(a => a.includes("فاتورة بالرقم والبائع نفسيهما موجودة في السجل")), "the same invoice number in another file is flagged from the register");
  check(alerts.filter(a => /INV-1002|مكرر/.test(a)).length > 0, "the duplicated line in the invoice sheet is flagged");
  const inbox = rows("الوارد");
  check(inbox.length === 12, `«الوارد» has one row per file (12) — got ${inbox.length}`);
  check(inbox.filter(r => /مكرر/.test(String(r[8]))).length === 1 && files.length === 11, "the exact same file sent again is skipped: not written twice and not filed again in Drive");
  check(inbox.some(r => /broken\.docx/.test(String(r[5])) && !/^مقروء|READ$/.test(String(r[8]))), "the broken file is filed and marked, the run does not stop");
  check(where("INV-2026-0418")[0]?.includes("فواتير") ?? false, "invoices go to the invoices folder");
  check(where("WIR-ST-0231")[0]?.includes("طلبات") ?? false, "inspection requests go to their folder");
  check(where("مستخلص-08")[0]?.includes("مستخلص") ?? false, "payment claims go to their folder");
  check(where("daily-report-045")[0]?.includes("مجمع النخيل") ?? false, "the daily report goes under its project's folder");
  check(rows("التشغيلات").every(r => String(r[7]) === ""), "no run ended with an error");
  check(!JSON.stringify([g.state.log, g.state.toasts, Object.values(g.state.sheets).map((x: any) => x._tabs.map((t: any) => t._rows))]).includes(secret), "the secret is not in the log, the notes or the sheet");
  check(g.state.sent.length === 0, "no mail was sent");
  console.log("statuses:", JSON.stringify(inbox.map(r => [String(r[5]).replace(/^\d{4}-\d\d-\d\d — /, ""), String(r[8])])));
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
