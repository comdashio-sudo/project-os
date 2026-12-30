// The frozen comparison set v1 (dashio-autopilot/benchmark/v1: CASES.md, truth.json), run through Autopilot the way a customer's account sees it:
// 12 files on day 1, 6 on day 2, the in-memory Google runtime and the real engine handler on 127.0.0.1. Made-up shop and numbers only.
// It prints, per file, what the registers hold and which alerts were raised, then the scored misses against truth.json. Claims no win.
//   ENGINE_URL=http://127.0.0.1:4791/api/engine/documents/read ENGINE_SECRET=… LOCAL_ENGINE=1 TRUTH=…/truth.json npx tsx autopilot/google-workspace/benchmark-v1.ts
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { build } from "./build.mjs";
import { makeGas } from "./src/memory-gas.mjs";
import * as E from "./src/engine.js";
import { buildLabelledDocx, type FixtureRow } from "../../server/testing/constructionDocumentFixture";

const url = process.env.ENGINE_URL ?? "", secret = process.env.ENGINE_SECRET ?? "", truth = JSON.parse(readFileSync(process.env.TRUTH ?? "", "utf8"));
if (!/^http:\/\/127\.0\.0\.1:\d+\/api\/engine\/documents\/read$/.test(url) || secret.length < 16) { console.error("local engine only: ENGINE_URL=http://127.0.0.1:<port>/… and ENGINE_SECRET"); process.exit(2); }
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const dir = mkdtempSync(join(tmpdir(), "autopilot-bench-")), headers = join(dir, "headers");
writeFileSync(headers, `Authorization: Bearer ${secret}\n`, { mode: 0o600 });
const engine = (req: { url: string; body: unknown }) => {
  const body = join(dir, "body.json"); writeFileSync(body, JSON.stringify(req.body), { mode: 0o600 });
  const out = execFileSync("curl", ["-sS", "-X", "POST", req.url, "-H", "content-type: application/json", "-H", `@${headers}`, "--data-binary", `@${body}`, "--max-time", "60", "-w", "\n%{http_code}"], { encoding: "utf8" });
  const cut = out.lastIndexOf("\n"); let json = {}; try { json = JSON.parse(out.slice(0, cut)); } catch { /* not JSON */ }
  return { status: Number(out.slice(cut + 1)), body: json };
};

const AI = "٠١٢٣٤٥٦٧٨٩";
const arabicDigits = (s: string) => s.replace(/\d/g, d => AI[Number(d)]).replace(/,/g, "٬").replace(/\./g, "٫");
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const invoiceRows = (v: any, date: string): FixtureRow[] => [["رقم الفاتورة", v.number], ["تاريخ الفاتورة", date], ["المورد", v.seller], ["الرقم الضريبي", v.sellerVat],
  ["المبلغ قبل الضريبة", money(v.subtotal)], ["ضريبة القيمة المضافة", money(v.vat)], ["الإجمالي شامل الضريبة", money(v.total)]];
const invoiceDocx = async (v: any, date: string, digits = false) => new Uint8Array(await buildLabelledDocx("فاتورة ضريبية", invoiceRows(v, date).map(([k, x]) => [k, digits ? arabicDigits(x) : x]), { rtl: true }));
const invoicePdf = (v: any, date: string, note = "") => new Promise<Uint8Array>(resolve => {
  const doc = new PDFDocument({ size: "A4", info: { CreationDate: new Date(Date.UTC(2026, 11, note ? 2 : 1)) } }); const parts: Buffer[] = [];
  doc.on("data", (c: Buffer) => parts.push(c)); doc.on("end", () => resolve(new Uint8Array(Buffer.concat(parts))));
  doc.fontSize(16).text("Tax Invoice"); doc.fontSize(11);
  for (const [k, x] of [["Invoice No.", v.number], ["Invoice Date", date], ["Seller", v.seller], ["VAT Number", v.sellerVat], ["Subtotal", money(v.subtotal)], ["VAT (15%)", money(v.vat)], ["Total", money(v.total)]]) doc.text(`${k}: ${x}`);
  if (note) doc.text(note); doc.end();
});
const wir = (v: any) => buildLabelledDocx("طلب فحص أعمال", [["رقم الطلب", v.number], ["التاريخ", v.date.split("-").reverse().join("/")], ["المشروع", "مشروع الريان"], ["المقاول", "مؤسسة الريان للمقاولات"], ["الموقع", v.location], ["الأعمال المطلوب فحصها", "حديد تسليح"], ["موعد الفحص", v.date.split("-").reverse().join("/")], ["النتيجة", "قيد الانتظار"]], { rtl: true });
const claim = (v: any) => buildLabelledDocx("مستخلص جاري", [["رقم المستخلص", v.number], ["نهاية الفترة", "30/12/2026"], ["قيمة العقد", money(v.contractValue)], ["الأعمال المنفذة حتى تاريخه", money(v.cumulative)],
  ["المستخلصات السابقة", money(v.previous)], ["قيمة المستخلص الحالي", money(v.thisClaim)], ["نسبة المحتجزات", "0%"], ["مبلغ المحتجزات", "0"], ["صافي المستحق", money(v.thisClaim)]], { rtl: true });

const d1 = truth.day1, d2 = truth.day2;
const day1: [string, string, Uint8Array, string][] = [
  ["D1-01", "inv-1001.docx", await invoiceDocx(d1["D1-01"], "01/12/2026"), DOCX],
  ["D1-02", "inv-1002.pdf", await invoicePdf(d1["D1-02"], "01/12/2026"), "application/pdf"],
  ["D1-03", "inv-1003.docx", await invoiceDocx(d1["D1-03"], "01/12/2026", true), DOCX],
  ["D1-04", "inv-1004.docx", await invoiceDocx(d1["D1-04"], "01/12/2026"), DOCX],
  ["D1-05", "inv-1005.docx", await invoiceDocx(d1["D1-05"], "01/12/2026"), DOCX],
  ["D1-06", "inv-1006.docx", await invoiceDocx(d1["D1-06"], "01/12/2026"), DOCX],
  ["D1-07", "wir-0045.docx", new Uint8Array(await wir(d1["D1-07"])), DOCX],
  ["D1-08", "wir-0046.docx", new Uint8Array(await wir(d1["D1-08"])), DOCX],
  ["D1-09", "claim-07.docx", new Uint8Array(await claim(d1["D1-09"])), DOCX],
  ["D1-10", "daily-2026-12-01.docx", E.sampleDailyReport("ar"), DOCX],
  ["D1-11", "broken.docx", new Uint8Array([80, 75, 3, 4, 1, 2, 3, 4, 5, 6, 7, 8, 9]), DOCX],
];
day1.push(["D1-12", "inv-1001-copy.docx", day1[0][2], DOCX]);
const day2: [string, string, Uint8Array, string][] = [
  ["D2-01", "inv-1007.docx", await invoiceDocx(d2["D2-01"], "02/12/2026"), DOCX],
  ["D2-02", "inv-1002-resent.pdf", await invoicePdf(d1["D1-02"], "01/12/2026", "Copy"), "application/pdf"],
  ["D2-03", "inv-1009.docx", await invoiceDocx(d2["D2-03"], "02/12/2026"), DOCX],
  ["D2-04", "claim-08.docx", new Uint8Array(await claim(d2["D2-04"])), DOCX],
  ["D2-05", "wir-0047.docx", new Uint8Array(await wir(d2["D2-05"])), DOCX],
  ["D2-06", "photo-site.jpg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]), "image/jpeg"],
];

try {
  const g = makeGas({ engine }); const ctx = g.load(build()); ctx.apSetup();
  g.state.props.AP_ENGINE_URL = url; g.state.props.AP_ENGINE_SECRET = secret;
  const send = (list: typeof day1) => { for (const [id, name, bytes, type] of list) g.deliver({ from: "synthetic@example.test", subject: id, attachments: [[name, bytes, type]], labelName: "DASHIO Autopilot" }); ctx.apRunNow(); };
  send(day1); send(day2);
  // EXTRA_DIGITS=1 (not in the frozen set): invoice 1003 again in Latin digits (a duplicate of D1-03, printed in Arabic digits), and a different invoice 1013 in Arabic digits
  if (process.env.EXTRA_DIGITS === "1") send([
    ["X-01", "inv-1003-latin.docx", await invoiceDocx(d1["D1-03"], "01/12/2026"), DOCX],
    ["X-02", "inv-1013.docx", await invoiceDocx({ ...d1["D1-03"], number: "1013" }, "03/12/2026", true), DOCX],
  ]);
  const ss = Object.values(g.state.sheets)[0] as any;
  const tab = (n: string) => ss.getSheetByName(n)?._rows ?? [];
  const out: Record<string, unknown> = {};
  for (const n of ["الوارد", "سجل الفواتير", "سجل طلبات الفحص", "سجل المستخلصات", "التقارير اليومية", "التنبيهات", "ملخص الشهر"]) out[n] = tab(n).map((r: unknown[]) => r.map(x => (x instanceof Date ? x.toISOString().slice(0, 10) : x)));
  writeFileSync(process.env.OUT ?? join(dir, "out.json"), JSON.stringify(out, null, 1));
  console.log("written", process.env.OUT);
} finally { rmSync(dir, { recursive: true, force: true }); }
