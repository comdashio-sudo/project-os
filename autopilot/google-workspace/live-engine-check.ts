// D126 step 3, live: the Autopilot's Code.gs (built from this repository) runs in the in-memory Apps Script runtime, but its UrlFetchApp
// reaches the REAL DASHIO document engine over HTTPS. Four made-up Word files (an Arabic tax invoice, an English inspection request, an
// Arabic payment claim, then the same invoice number again) must land in the three registers, with the repeat flagged from the register.
//
// Run by .github/workflows/engine-secret.yml (mode "check"):  ENGINE_URL=https://…/api/engine/documents/read ENGINE_SECRET=… npx tsx autopilot/google-workspace/live-engine-check.ts
// Prints counts and codes only: never the secret, never a file's content. Every company, number and amount is invented.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "./build.mjs";
import { makeGas } from "./src/memory-gas.mjs";
import { buildLabelledDocx, CLAIM_AR, INVOICE_AR, WIR_EN } from "../../server/testing/constructionDocumentFixture";

const url = process.env.ENGINE_URL ?? "", secret = process.env.ENGINE_SECRET ?? "", bypass = process.env.BYPASS_SECRET ?? "";
// LOCAL_ENGINE=1 lets a developer point it at a local server on 127.0.0.1 (plain http); anything else must be https
const local = process.env.LOCAL_ENGINE === "1" && /^http:\/\/127\.0\.0\.1:\d+\/api\/engine\/documents\/read$/.test(url);
if (!local && !/^https:\/\/[^/]+\/api\/engine\/documents\/read$/.test(url)) { console.error("ENGINE_URL must be https://<host>/api/engine/documents/read"); process.exit(2); }
if (secret.length < 16) { console.error("ENGINE_SECRET is missing or shorter than 16 characters"); process.exit(2); }

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const dir = mkdtempSync(join(tmpdir(), "engine-live-"));
// the secret goes to curl in a header file (mode 600), never on the command line, and the folder is removed at the end
const headers = join(dir, "headers");
writeFileSync(headers, `Authorization: Bearer ${secret}\n` + (bypass ? `x-vercel-protection-bypass: ${bypass}\n` : ""), { mode: 0o600 });
const calls: { status: number; code: string; kind: string }[] = [];

// Apps Script's UrlFetchApp is synchronous, so the real request is made with curl and its answer handed back as the runtime expects
const engine = (req: { url: string; body: unknown }) => {
  const body = join(dir, "body.json");
  writeFileSync(body, JSON.stringify(req.body), { mode: 0o600 });
  const out = execFileSync("curl", ["-sS", "-X", "POST", req.url, "-H", "content-type: application/json", "-H", `@${headers}`, "--data-binary", `@${body}`, "--max-time", "60", "-w", "\n%{http_code}"], { encoding: "utf8" });
  const cut = out.lastIndexOf("\n"), status = Number(out.slice(cut + 1));
  let json: { code?: string; kind?: string } = {};
  try { json = JSON.parse(out.slice(0, cut)); } catch { /* not JSON */ }
  calls.push({ status, code: json.code ?? "", kind: json.kind ?? "" });
  return { status, body: json };
};

let failed = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) failed++; };
try {
  const g = makeGas({ engine });
  const ctx = g.load(build());
  ctx.apSetup();
  if (local) { g.state.props.AP_ENGINE_URL = url; g.state.props.AP_ENGINE_SECRET = secret; }
  else check(/^صار Autopilot يقرأ/.test(ctx.apSetEngine(url, secret)), "apSetEngine accepted the address");
  const files: [string, string, Uint8Array][] = [
    ["invoice", "فاتورة-INV-2026-0418.docx", new Uint8Array(await buildLabelledDocx("فاتورة ضريبية", INVOICE_AR, { rtl: true }))],
    ["inspection", "WIR-ST-0231.docx", new Uint8Array(await buildLabelledDocx("Work Inspection Request", WIR_EN))],
    ["claim", "مستخلص-08.docx", new Uint8Array(await buildLabelledDocx("مستخلص جاري", CLAIM_AR, { rtl: true }))],
  ];
  for (const [subject, name, bytes] of files) g.deliver({ from: "synthetic@example.test", subject, attachments: [[name, bytes, DOCX]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();
  // the same invoice number in a different file: the register goes with it and the engine must flag the repeat
  g.deliver({ from: "synthetic@example.test", subject: "invoice again", attachments: [["فاتورة-مكررة.docx", new Uint8Array(await buildLabelledDocx("فاتورة ضريبية — نسخة", INVOICE_AR, { rtl: true })), DOCX]], labelName: "DASHIO Autopilot" });
  ctx.apRunNow();

  const ss = Object.values(g.state.sheets)[0] as { getSheetByName(n: string): { _rows: unknown[][] } | null };
  const rows = (name: string) => (ss.getSheetByName(name)?._rows ?? []).slice(1);
  const alerts = rows("التنبيهات").map(r => String(r[6]));
  console.log("engine answers:", JSON.stringify(calls));
  check(calls.length === 4 && calls.every(c => c.status === 200 && c.code === "PROJECT_OS_ENGINE_READ"), "the live engine answered all four files with PROJECT_OS_ENGINE_READ");
  check(JSON.stringify(calls.map(c => c.kind)) === JSON.stringify(["invoice", "inspectionRequest", "paymentClaim", "invoice"]), "kinds: invoice, inspection request, payment claim, invoice");
  check(rows("سجل الفواتير").length === 2, "«سجل الفواتير» has the two invoices");
  check(rows("سجل طلبات الفحص").length === 1, "«سجل طلبات الفحص» has the inspection request");
  check(rows("سجل المستخلصات").length === 1, "«سجل المستخلصات» has the payment claim");
  check(alerts.some(a => a.includes("فاتورة بالرقم والبائع نفسيهما موجودة في السجل")), "the repeated invoice number is flagged from the register");
  check(!JSON.stringify([g.state.log, g.state.toasts, Object.values(g.state.sheets).map((x: any) => x._tabs.map((t: any) => t._rows))]).includes(secret), "the secret is not in the log, the notes or the sheet");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
