// Route B's check (owner's Master Order V7.0, section 3: AI to read, our code to check). An AI reader returns the document's figures as JSON
// (route-b/PROMPT.md, route-b/FORMAT.md); this script decides what may be shown. A figure is kept only when it is printed in the file and on the line the
// reader named; our strict parser (shared/moneyText.ts) gives its number, never the reader; our fixed rules (shared/documentChecks.ts) then recompute
// every relation. Anything else becomes a question for the buyer. Nothing is sent anywhere: the file and the reading are read from disk.
//   npx tsx scripts/zde-route-b-check.ts <file.docx|file.pdf> <reading.json>          one file, a readable report
//   npx tsx scripts/zde-route-b-check.ts --dir <folder>                               every sub-folder holding one file and its reading.json
//   add --json for the machine-readable result
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { documentRows } from "../server/dailyReportDocument";
import { documentChecks, verdictOf, type DocumentCheck, type UncheckedCheck } from "../shared/documentChecks";
import { moneyOf, percentOf } from "../shared/moneyText";
import { normalizeName } from "../shared/manpowerSheet";

const KEYS: Record<string, string[]> = {
  invoice: ["invoiceNo", "date", "seller", "vatNumber", "subtotal", "vat", "total"],
  paymentClaim: ["claimNo", "toDate", "previous", "thisPeriod", "retentionPct", "retention", "advanceRecovery", "claimVat", "net", "totalDue"],
  dailyReport: ["manpowerTotal"],
  inspectionRequest: ["requestNo", "date", "activity"],
};
const TEXT = new Set(["invoiceNo", "date", "seller", "vatNumber", "claimNo", "requestNo", "activity"]);
const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 0.0005);
const squash = (t: string) => normalizeName(t).replace(/\s+/g, "");
// the letters of each word in order: a PDF can store Arabic letters out of order («اإلجمالي»), which a reader may print the right way («الإجمالي»)
const words = (t: string) => normalizeName(t).split(" ").filter(Boolean).map(w => Array.from(w).sort().join(""));

type Figure = { written?: unknown; number?: unknown; line?: unknown };
export type Decision = { key: string; kept: boolean; why?: "NOT_PRINTED" | "NOT_ON_THAT_LINE" | "NOT_A_FIGURE" | "NUMBER_DIFFERS" | "READER_UNSURE"; written?: string; number?: number | null; row?: number };

export async function checkReading(bytes: Buffer, reading: any) {
  const rows = (await documentRows(bytes)).rows;
  const text = squash(rows.map(r => r.join(" ")).join(" "));
  const rowKeys = rows.map(r => squash(r.join(" ")));
  const rowWords = rows.map(r => words(r.join(" ")));
  /** the row the figure is printed on, among those the reader's line matches (half or more of its words, in any order) */
  const place = (written: string, line: unknown): { row: number } | "NOT_PRINTED" | "NOT_ON_THAT_LINE" => {
    const w = squash(written);
    if (!w || !text.includes(w)) return "NOT_PRINTED";
    const holding = rowKeys.map((k, i) => (k.includes(w) ? i : -1)).filter(i => i >= 0);
    if (typeof line !== "string" || !line.trim()) return holding.length === 1 ? { row: holding[0] } : "NOT_ON_THAT_LINE";
    // the words of the reader's line other than figures (its label), three in four of them on the row that holds the figure, or on that row and the
    // one beside it (a PDF can break a label over two lines): a figure taken from another line under this field's label is refused
    const said = words(line.replace(/\|/g, " ")).filter(x => !/^[0-9٠-٩]+$/.test(x));
    for (const i of holding) for (const span of [[i], [i - 1, i], [i, i + 1]]) {
      const pool = span.filter(j => j >= 0 && j < rows.length).flatMap(j => rowWords[j]);
      const joined = span.filter(j => j >= 0 && j < rows.length).map(j => rowKeys[j]).join("");
      // a word the PDF glued to its neighbour («T-110رقم») still counts when its letters stand in the row in order
      const hits = said.filter((x, k) => pool.includes(x) || joined.includes(squash(normalizeName(line.replace(/\|/g, " ")).split(" ").filter(w => !/^[0-9٠-٩]+$/.test(w))[k] ?? ""))).length;
      if (!said.length ? holding.length === 1 : hits / said.length >= 0.75) return { row: i };
    }
    return "NOT_ON_THAT_LINE";
  };
  const kind: string = reading?.kind;
  if (!kind || kind === "unreadable" || !KEYS[kind]) return { kind: kind === "unreadable" ? "unreadable" : "unknown", decisions: [] as Decision[], checks: [] as DocumentCheck[], unchecked: [] as UncheckedCheck[], verdict: "refused" as const, values: {} as Record<string, string | number> };
  const decisions: Decision[] = [];
  const numbers: Record<string, number | null> = {}; const found = new Set<string>(); const values: Record<string, string | number> = {};
  const unsure = new Set<string>(Array.isArray(reading.unsure) ? reading.unsure : []);
  const fields = (reading.fields ?? {}) as Record<string, Figure>;
  for (const key of KEYS[kind]) {
    const f = fields[key];
    if (unsure.has(key)) { decisions.push({ key, kept: false, why: "READER_UNSURE" }); found.add(key); numbers[key] = null; continue; }
    if (!f) continue;
    const written = String(f.written ?? "").trim();
    const at = place(written, f.line);
    if (at === "NOT_PRINTED" || at === "NOT_ON_THAT_LINE") { decisions.push({ key, kept: false, why: at, written }); found.add(key); numbers[key] = null; continue; }
    found.add(key);
    if (TEXT.has(key)) { values[key] = written; numbers[key] = null; decisions.push({ key, kept: true, written, row: at.row }); continue; }
    const n = key === "retentionPct" ? percentOf(written) : moneyOf(written);
    if (n === null) { decisions.push({ key, kept: false, why: "NOT_A_FIGURE", written }); numbers[key] = null; continue; }
    if (typeof f.number === "number" && !near(n, f.number)) { decisions.push({ key, kept: false, why: "NUMBER_DIFFERS", written, number: n }); numbers[key] = null; continue; }
    numbers[key] = n; values[key] = n; decisions.push({ key, kept: true, written, number: n, row: at.row });
  }
  const checks: DocumentCheck[] = []; const unchecked: UncheckedCheck[] = [];
  if (kind === "invoice" || kind === "paymentClaim") { const r = documentChecks(kind, numbers, found); checks.push(...r.checks); unchecked.push(...r.unchecked); }
  // the item lines, each figure under the same rule
  const lineFigure = (line: any, column: string) => { const f = line?.[column] as Figure | undefined; if (!f) return null; const w = String(f.written ?? "").trim(); const at = place(w, f.line); return typeof at === "object" ? moneyOf(w) : null; };
  const lines: any[] = Array.isArray(reading.lines) ? reading.lines : [];
  if (kind === "invoice") {
    if (typeof values.vatNumber === "string") checks.push({ code: "VAT_NUMBER", ok: /^3\d{13}3$/.test(values.vatNumber.replace(/[\s-]/g, "").replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))), detail: values.vatNumber, fields: ["vatNumber"] });
    else unchecked.push({ code: "VAT_NUMBER", reason: "MISSING_FIELDS", missing: ["vatNumber"], fields: ["vatNumber"] });
    let sum = 0, all = lines.length > 0;
    for (const line of lines) {
      const [q, p, a] = [lineFigure(line, "qty"), lineFigure(line, "price"), lineFigure(line, "amount")];
      if (a === null) { all = false; } else sum += a;
      if (q === null || p === null || a === null) { unchecked.push({ code: "LINE_AMOUNT", reason: "MISSING_FIELDS", missing: [], fields: [] }); continue; }
      if (!near(q * p, a)) checks.push({ code: "LINE_AMOUNT", ok: false, item: String(line.item?.written ?? ""), detail: `${q} × ${p} / ${a}`, fields: [], computed: q * p, stated: a });
    }
    if (all && numbers.subtotal != null) checks.push({ code: "INVOICE_LINES", ok: near(sum, numbers.subtotal), detail: `${sum} / ${numbers.subtotal}`, fields: ["subtotal"], computed: sum, stated: numbers.subtotal });
  }
  if (kind === "paymentClaim") {
    const sums = { toDate: 0, previous: 0, thisPeriod: 0 }; let all = lines.length > 0;
    for (const line of lines) {
      const [t, p, c] = [lineFigure(line, "toDate"), lineFigure(line, "previous"), lineFigure(line, "thisPeriod")];
      if (t === null || p === null || c === null) { all = false; unchecked.push({ code: "CLAIM_LINES_PERIOD", reason: "MISSING_FIELDS", missing: [], fields: [] }); continue; }
      sums.toDate += t; sums.previous += p; sums.thisPeriod += c;
      if (!near(t - p, c)) checks.push({ code: "CLAIM_LINE_PERIOD", ok: false, item: String(line.item?.written ?? ""), detail: `${t} − ${p} / ${c}`, fields: [], computed: t - p, stated: c });
    }
    if (all) for (const k of ["toDate", "previous", "thisPeriod"] as const) if (numbers[k] != null) checks.push({ code: `CLAIM_COLUMN_${k === "thisPeriod" ? "THIS_PERIOD" : k === "toDate" ? "TO_DATE" : "PREVIOUS"}`, ok: near(sums[k], numbers[k]!), detail: `${sums[k]} / ${numbers[k]}`, fields: [k], computed: sums[k], stated: numbers[k]! });
  }
  if (kind === "dailyReport") {
    const stated = numbers.manpowerTotal ?? null;
    const counts = lines.map(line => lineFigure(line, "count"));
    if (stated === null || !counts.length || counts.some(c => c === null)) unchecked.push({ code: "MANPOWER_TOTAL", reason: "MISSING_FIELDS", missing: stated === null ? ["manpowerTotal"] : [], fields: [] });
    else { const sum = (counts as number[]).reduce((a, b) => a + b, 0); checks.push({ code: "MANPOWER_TOTAL", ok: sum === stated, detail: `${sum} / ${stated}`, fields: ["manpowerTotal"], computed: sum, stated }); }
  }
  return { kind, decisions, values, checks, unchecked, verdict: kind === "inspectionRequest" ? ("none" as const) : verdictOf({ checks, unchecked }) };
}

async function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const pairs: Array<[string, string]> = [];
  if (args[0] === "--dir") {
    for (const sub of readdirSync(args[1])) {
      const dir = join(args[1], sub);
      if (!statSync(dir).isDirectory()) continue;
      const file = readdirSync(dir).find(f => /\.(docx|pdf)$/i.test(f));
      if (file && existsSync(join(dir, "reading.json"))) pairs.push([join(dir, file), join(dir, "reading.json")]);
    }
  } else pairs.push([args[0], args[1]]);
  const out = [];
  for (const [file, readingPath] of pairs) {
    const result = await checkReading(readFileSync(file), JSON.parse(readFileSync(readingPath, "utf8")));
    out.push({ file, ...result });
    if (!json) {
      console.log(`\n${file}: ${result.kind}, verdict ${result.verdict}`);
      for (const d of result.decisions) console.log(`  ${d.kept ? "kept    " : "refused "} ${d.key}${d.written ? ` «${d.written}»` : ""}${d.why ? ` (${d.why})` : ""}${d.row !== undefined ? ` row ${d.row + 1}` : ""}`);
      for (const c of result.checks) console.log(`  ${c.ok ? "=" : "≠"} ${c.code}${c.item ? ` [${c.item}]` : ""} ${c.detail}`);
      for (const u of result.unchecked) console.log(`  ? ${u.code} not done (${u.reason}${u.missing.length ? `: ${u.missing.join(", ")}` : ""})`);
    }
  }
  if (json) console.log(JSON.stringify(out, null, 1));
}
if (process.argv[1]?.endsWith("zde-route-b-check.ts")) void main();
