// Vendored from the Zero Data Entry demo engine (same rules, same tests). Edit here and keep the demo in step.
// Zero Data Entry demo engine — reads Word (.docx), Excel (.xlsx) and CSV files in the browser, finds the tables a business keeps
// re-typing (site daily report, supplier invoices), maps their columns, checks them and builds the export. Pure functions only:
// the same file runs in the page and in Node (tests). No network, no storage. Synthetic sample files are generated here too.

// ------------------------------------------------------------------------------------------------ zip (read + write)
const td = new TextDecoder("utf-8");
const te = new TextEncoder();
const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

async function inflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Reads a zip archive's entries: { name: Uint8Array }. Throws "NOT_ZIP" when the bytes are not a zip. */
export async function unzip(bytes) {
  bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (u32(bytes, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("NOT_ZIP");
  const count = u16(bytes, eocd + 10);
  let p = u32(bytes, eocd + 16);
  const out = {};
  for (let n = 0; n < count; n++) {
    if (u32(bytes, p) !== 0x02014b50) throw new Error("BAD_ZIP");
    const method = u16(bytes, p + 10), csize = u32(bytes, p + 20), nlen = u16(bytes, p + 28), xlen = u16(bytes, p + 30), clen = u16(bytes, p + 32), local = u32(bytes, p + 42);
    const name = td.decode(bytes.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (name.endsWith("/")) continue;
    const start = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
    const data = bytes.subarray(start, start + csize);
    if (method === 0) out[name] = data.slice();
    else if (method === 8) out[name] = await inflateRaw(data);
    // other methods are not used by Office files; skipped
  }
  return out;
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** Writes a zip (stored, no compression): files = [[name, string | Uint8Array]]. */
export function zip(files) {
  const parts = [], central = [];
  let offset = 0;
  const w16 = (a, v) => a.push(v & 0xff, (v >>> 8) & 0xff);
  const w32 = (a, v) => a.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff);
  for (const [name, content] of files) {
    const data = typeof content === "string" ? te.encode(content) : content;
    const nameBytes = te.encode(name), crc = crc32(data);
    const h = []; w32(h, 0x04034b50); w16(h, 20); w16(h, 0x0800); w16(h, 0); w16(h, 0); w16(h, 0x21); w32(h, crc); w32(h, data.length); w32(h, data.length); w16(h, nameBytes.length); w16(h, 0);
    parts.push(new Uint8Array(h), nameBytes, data);
    const c = []; w32(c, 0x02014b50); w16(c, 20); w16(c, 20); w16(c, 0x0800); w16(c, 0); w16(c, 0); w16(c, 0x21); w32(c, crc); w32(c, data.length); w32(c, data.length); w16(c, nameBytes.length); w16(c, 0); w16(c, 0); w16(c, 0); w16(c, 0); w32(c, 0); w32(c, offset);
    central.push(new Uint8Array(c), nameBytes);
    offset += h.length + nameBytes.length + data.length;
  }
  const csize = central.reduce((s, b) => s + b.length, 0);
  const e = []; w32(e, 0x06054b50); w16(e, 0); w16(e, 0); w16(e, files.length); w16(e, files.length); w32(e, csize); w32(e, offset); w16(e, 0);
  const all = [...parts, ...central, new Uint8Array(e)], out = new Uint8Array(all.reduce((s, b) => s + b.length, 0));
  let p = 0; for (const b of all) { out.set(b, p); p += b.length; }
  return out;
}

// ------------------------------------------------------------------------------------------------ text helpers
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export const unxml = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()]);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
/** Arabic-Indic digits to Latin, Arabic separators to Latin ones. */
export const latin = s => String(s ?? "").replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x0660).replace(/[\u06F0-\u06F9]/g, d => d.charCodeAt(0) - 0x06f0).replace(/٫/g, ".").replace(/[٬،]/g, ",");
/** The key a heading or column title is compared by: lower case, Arabic letter variants folded, numbering and punctuation dropped. */
export function keyOf(s) {
  return latin(s).toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/\([^)]*\)/g, " ").replace(/^\s*(?:section\s*)?\d+\s*[-.)–:]?\s*/, "").replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}
const isBlank = v => v == null || /^[\s\-–—_.·•:/\\]*$/.test(String(v)) || /^(n\/?a|nil|null)$/i.test(String(v).trim());
export function num(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (isBlank(v)) return null;
  const m = /^\(?\s*(-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?)\s*\)?\s*(?:sar|ر\.?س\.?|ريال|%)?\s*$/i.exec(latin(v).trim());
  return m ? Number(m[1].replace(/,/g, "")) : null;
}
/** A date written as 2026-12-20, 20/12/2026, 20-12-2026 or an Excel serial number; ISO string or null. */
export function dateOf(v) {
  if (v == null || v === "") return null;
  if (typeof v === "number" && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000); return d.toISOString().slice(0, 10); }
  const s = latin(v).trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(s);
  if (m) return valid(+m[3], +m[2], +m[1]);
  if (/^\d{5}$/.test(s)) return dateOf(Number(s));
  return null;
}
function valid(y, mo, d) { const t = new Date(Date.UTC(y, mo - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null; }

// ------------------------------------------------------------------------------------------------ readers
const textOfRuns = xml => unxml((xml.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>|<w:tab\/>|<w:br\/>/g) || []).map(t => t.startsWith("<w:t") && !t.startsWith("<w:tab") ? t.replace(/<[^>]+>/g, "") : " ").join("")).replace(/\s+/g, " ").trim();

/** A Word document as an ordered list of blocks: { kind:"p", text } and { kind:"table", rows:[[cell text]] }. */
export function readDocxXml(xml) {
  const body = (/<w:body>([\s\S]*)<\/w:body>/.exec(xml) || [, xml])[1];
  const blocks = [];
  let i = 0;
  while (i < body.length) {
    const t = body.indexOf("<w:tbl>", i), tb = body.indexOf("<w:tbl ", i);
    const tblAt = [t, tb].filter(x => x >= 0).sort((a, b) => a - b)[0] ?? -1;
    const segment = body.slice(i, tblAt < 0 ? body.length : tblAt);
    for (const p of segment.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || []) { const text = textOfRuns(p); if (text) blocks.push({ kind: "p", text }); }
    if (tblAt < 0) break;
    // the matching </w:tbl>, nested tables counted
    let depth = 0, j = tblAt, end = -1;
    const re = /<w:tbl[\s>]|<\/w:tbl>/g; re.lastIndex = tblAt;
    for (let m; (m = re.exec(body));) { if (m[0][1] === "/") { if (--depth === 0) { end = re.lastIndex; break; } } else depth++; j = re.lastIndex; }
    if (end < 0) end = body.length;
    const tbl = body.slice(tblAt, end);
    const rows = (tbl.match(/<w:tr[\s>][\s\S]*?<\/w:tr>/g) || []).map(tr => (tr.match(/<w:tc[\s>][\s\S]*?<\/w:tc>/g) || []).map(tc => {
      const span = Number((/<w:gridSpan w:val="(\d+)"/.exec(tc) || [, 1])[1]);
      const text = (tc.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || []).map(textOfRuns).filter(Boolean).join(" ");
      return span > 1 ? [text, ...Array(span - 1).fill("")] : [text];
    }).flat());
    blocks.push({ kind: "table", rows });
    i = end;
  }
  return blocks;
}

export async function readDocx(bytes) {
  const files = await unzip(bytes);
  const doc = files["word/document.xml"];
  if (!doc) throw new Error("NOT_DOCX");
  return readDocxXml(td.decode(doc));
}

const colIndex = ref => { const letters = /^[A-Z]+/.exec(ref)[0]; let n = 0; for (const c of letters) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
/** The first worksheet of an .xlsx as rows of values (numbers stay numbers). */
export async function readXlsx(bytes) {
  const files = await unzip(bytes);
  const shared = files["xl/sharedStrings.xml"] ? (td.decode(files["xl/sharedStrings.xml"]).match(/<si>[\s\S]*?<\/si>/g) || []).map(si => unxml((si.match(/<t(?:\s[^>]*)?>[^<]*<\/t>/g) || []).map(t => t.replace(/<[^>]+>/g, "")).join(""))) : [];
  let sheetName = "xl/worksheets/sheet1.xml";
  if (files["xl/workbook.xml"] && files["xl/_rels/workbook.xml.rels"]) {
    const rid = (/<sheet\b[^>]*r:id="([^"]+)"/.exec(td.decode(files["xl/workbook.xml"])) || [])[1];
    const target = rid && (new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(td.decode(files["xl/_rels/workbook.xml.rels"])) || new RegExp(`<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${rid}"`).exec(td.decode(files["xl/_rels/workbook.xml.rels"])) || [])[1];
    if (target) sheetName = target.startsWith("/") ? target.slice(1) : "xl/" + target.replace(/^\.\//, "");
  }
  const sheet = files[sheetName] || files[Object.keys(files).find(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n))];
  if (!sheet) throw new Error("NOT_XLSX");
  const rows = [];
  for (const row of td.decode(sheet).match(/<row\b[\s\S]*?<\/row>|<row\b[^>]*\/>/g) || []) {
    const r = Number((/\br="(\d+)"/.exec(row) || [, rows.length + 1])[1]) - 1;
    const cells = [];
    for (const c of row.match(/<c\b[^>]*\/>|<c\b[\s\S]*?<\/c>/g) || []) {
      const ref = (/\br="([A-Z]+\d+)"/.exec(c) || [])[1];
      const type = (/\bt="(\w+)"/.exec(c) || [])[1];
      const v = (/<v>([^<]*)<\/v>/.exec(c) || [])[1];
      let value = null;
      if (type === "s") value = shared[Number(v)] ?? null;
      else if (type === "inlineStr") value = unxml((c.match(/<t(?:\s[^>]*)?>[^<]*<\/t>/g) || []).map(t => t.replace(/<[^>]+>/g, "")).join(""));
      else if (type === "str" || type === "e") value = v == null ? null : unxml(v);
      else if (type === "b") value = v === "1";
      else if (v != null) value = Number(v);
      cells[ref ? colIndex(ref) : cells.length] = value;
    }
    rows[r] = Array.from(cells, x => x ?? null);
  }
  return Array.from(rows, x => x ?? []);
}

/** CSV (comma, semicolon or tab separated; quoted fields; BOM). */
export function readCsv(text) {
  text = text.replace(/^\uFEFF/, "");
  const first = text.split(/\r?\n/, 1)[0];
  const sep = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ""));
}

/** Reads any supported file into blocks. kind: docx | xlsx | csv. */
export async function readFile(name, bytes) {
  const ext = (/\.([a-z0-9]+)$/i.exec(name) || [, ""])[1].toLowerCase();
  if (ext === "docx") return { kind: "docx", blocks: await readDocx(bytes) };
  if (ext === "xlsx") return { kind: "xlsx", blocks: [{ kind: "table", rows: await readXlsx(bytes) }] };
  if (ext === "csv" || ext === "txt") return { kind: "csv", blocks: [{ kind: "table", rows: readCsv(td.decode(bytes)) }] };
  if (ext === "pdf") throw new Error("PDF_NEXT");
  if (ext === "doc" || ext === "xls") throw new Error("OLD_FORMAT");
  throw new Error("UNSUPPORTED");
}

// ------------------------------------------------------------------------------------------------ templates (what is extracted)
const A = list => list.map(keyOf);
export const TEMPLATES = {
  dailyReport: {
    sections: {
      manpower: { aliases: A(["manpower", "man power", "labour", "labor", "workforce", "القوى العاملة", "العمالة"]), columns: {
        company: A(["company", "contractor", "subcontractor", "trade", "الشركة", "المقاول", "مقاول الباطن"]), direct: A(["direct", "مباشر", "مباشرة", "المباشرة"]), indirect: A(["indirect", "غير مباشر", "غير مباشرة", "غير المباشرة"]), total: A(["total", "الإجمالي", "المجموع"]) } },
      equipment: { aliases: A(["equipment", "equipment used", "machinery", "plant and equipment", "المعدات", "المعدات المستخدمة", "الآليات"]), columns: {
        name: A(["equipment", "description", "item", "المعدة", "الوصف", "البند"]), quantity: A(["quantity", "qty", "no", "number", "العدد", "الكمية"]) } },
      work: { aliases: A(["daily work progress", "work progress", "progress", "work done", "الإنجاز اليومي", "الإنجاز", "الأعمال المنفذة"]), columns: {
        area: A(["area", "location", "zone", "الموقع", "المنطقة"]), activity: A(["activity", "description", "work item", "النشاط", "البند", "الوصف"]), unit: A(["unit", "الوحدة"]), planned: A(["planned", "plan", "المخطط"]), actual: A(["actual", "done", "achieved", "الفعلي", "المنفذ"]), variance: A(["variance", "difference", "الفرق", "الانحراف"]) } },
    },
    header: { project: A(["project", "project name", "المشروع", "اسم المشروع"]), date: A(["date", "report date", "التاريخ", "تاريخ التقرير"]), reportNo: A(["report no", "report number", "رقم التقرير"]) },
  },
  invoices: { columns: {
    invoiceNo: A(["invoice no", "invoice number", "invoice", "inv no", "رقم الفاتورة", "الفاتورة"]), date: A(["date", "invoice date", "التاريخ", "تاريخ الفاتورة"]), supplier: A(["supplier", "vendor", "المورد", "اسم المورد"]),
    description: A(["description", "item", "الوصف", "البند"]), qty: A(["qty", "quantity", "الكمية"]), unitPrice: A(["unit price", "rate", "price", "سعر الوحدة", "السعر"]),
    amount: A(["amount", "net", "subtotal", "line total", "المبلغ", "الصافي", "قبل الضريبة"]), vat: A(["vat", "vat 15", "tax", "الضريبة", "ضريبة القيمة المضافة"]), total: A(["total", "gross", "total incl vat", "الإجمالي", "الإجمالي شامل الضريبة"]) },
    required: ["invoiceNo", "date", "supplier", "amount"] },
};
const isTotalLabel = v => /^(grand )?total$|^الاجمالي( الكلي)?$|^المجموع$/.test(keyOf(v ?? ""));

/** Matches a header row's cells to the field names; returns { field: columnIndex } and the cells left unmatched. */
export function mapColumns(header, columns) {
  const keys = header.map(h => keyOf(h ?? ""));
  const map = {}, used = new Set();
  // exact names first, then a header that starts with an alias («Total (No.)»), longest alias first so «indirect» beats «direct»
  for (const pass of ["exact", "prefix"]) for (const [field, aliases] of Object.entries(columns)) {
    if (field in map) continue;
    const sorted = [...aliases].sort((a, b) => b.length - a.length);
    const i = keys.findIndex((k, idx) => !used.has(idx) && k && sorted.some(a => pass === "exact" ? k === a : k.startsWith(a + " ")));
    if (i >= 0) { map[field] = i; used.add(i); }
  }
  return { map, unmatched: header.map((h, i) => used.has(i) || isBlank(h) ? null : String(h)).filter(Boolean) };
}
const sectionOf = text => {
  if (!text || text.length > 80) return null;
  const k = keyOf(text);
  for (const [name, s] of Object.entries(TEMPLATES.dailyReport.sections)) if (s.aliases.includes(k)) return name;
  return null;
};

// ------------------------------------------------------------------------------------------------ extract + validate
/** Picks the template a file fits and extracts it. Returns { template, header, sections:{name:{columns, rows}}, issues, mapping }. */
export function extract(read) {
  const tables = read.blocks.filter(b => b.kind === "table");
  // invoices: one table whose header names at least three invoice fields
  for (const t of tables) {
    const hi = t.rows.findIndex(r => mapColumns(r, TEMPLATES.invoices.columns).map && Object.keys(mapColumns(r, TEMPLATES.invoices.columns).map).length >= 3);
    if (hi >= 0 && read.kind !== "docx") return extractInvoices(t.rows, hi);
  }
  return extractDailyReport(read.blocks);
}

function extractDailyReport(blocks) {
  const T = TEMPLATES.dailyReport, out = { template: "dailyReport", header: { project: null, date: null, dateText: null, reportNo: null }, sections: {}, mapping: {}, issues: [] };
  let current = null;
  for (const b of blocks) {
    if (b.kind === "p") {
      const s = sectionOf(b.text);
      if (s) { current = s; continue; }
      const m = /^([^:：]{2,40})[:：]\s*(.+)$/.exec(b.text);
      if (m) for (const [field, aliases] of Object.entries(T.header)) if (aliases.includes(keyOf(m[1])) && !out.header[field]) out.header[field] = m[2].trim();
      continue;
    }
    // a table whose first row is a section heading («Manpower» merged across) also names its section
    let rows = b.rows.filter(r => r.some(c => !isBlank(c)));
    const first = rows[0]?.filter(c => !isBlank(c)) ?? [];
    if (first.length === 1 && sectionOf(first[0])) { current = sectionOf(first[0]); rows = rows.slice(1); }
    if (!current) {
      // header key/value table («Project | …», «Date | …»)
      for (const r of rows) for (let i = 0; i + 1 < r.length; i += 2) for (const [field, aliases] of Object.entries(T.header)) if (aliases.includes(keyOf(r[i] ?? "")) && !out.header[field]) out.header[field] = String(r[i + 1] ?? "").trim() || null;
      continue;
    }
    if (out.sections[current]) continue;
    const { map, unmatched } = mapColumns(rows[0] ?? [], T.sections[current].columns);
    out.mapping[current] = { map, header: rows[0] ?? [], unmatched };
    out.sections[current] = { rows: rows.slice(1).map((r, i) => ({ line: i + 1, cells: Object.fromEntries(Object.entries(map).map(([f, idx]) => [f, r[idx] ?? null])) })) };
    current = null;
  }
  if (out.header.date) { out.header.dateText = out.header.date; out.header.date = dateOf(out.header.date); }
  validateDailyReport(out);
  return out;
}

const issue = (out, severity, code, section, line, detail) => out.issues.push({ severity, code, section, line: line ?? null, detail: detail ?? null });

function validateDailyReport(out) {
  if (!out.header.dateText) issue(out, "warn", "NO_DATE", "header");
  else if (!out.header.date) issue(out, "warn", "DATE_UNREADABLE", "header", null, out.header.dateText);
  if (!out.header.project) issue(out, "warn", "NO_PROJECT", "header");
  for (const s of Object.keys(TEMPLATES.dailyReport.sections)) if (!out.sections[s]) issue(out, "warn", "SECTION_MISSING", s);
  const mp = out.sections.manpower;
  if (mp) {
    const seen = new Map();
    let stated = null;
    const data = [];
    for (const r of mp.rows) {
      const c = r.cells, d = num(c.direct), ind = num(c.indirect), tot = num(c.total);
      if (isTotalLabel(c.company)) { stated = { direct: d, indirect: ind, total: tot, line: r.line }; r.isTotal = true; continue; }
      if (isBlank(c.company)) { if (d != null || ind != null) issue(out, "error", "NO_NAME", "manpower", r.line); continue; }
      for (const v of [d, ind, tot]) if (v != null && (!Number.isInteger(v) || v < 0)) issue(out, "error", "BAD_COUNT", "manpower", r.line, String(v));
      if (tot != null && (d ?? 0) + (ind ?? 0) !== tot) issue(out, "error", "ROW_TOTAL_MISMATCH", "manpower", r.line, `${(d ?? 0) + (ind ?? 0)} ≠ ${tot}`);
      const k = keyOf(c.company);
      if (seen.has(k)) issue(out, "warn", "DUPLICATE_ROW", "manpower", r.line, `${c.company} = ${seen.get(k)}`); else seen.set(k, r.line);
      data.push({ d: d ?? 0, i: ind ?? 0 });
    }
    const computed = { direct: data.reduce((s, x) => s + x.d, 0), indirect: data.reduce((s, x) => s + x.i, 0) };
    computed.total = computed.direct + computed.indirect;
    mp.computed = computed; mp.stated = stated;
    if (stated) for (const k of ["direct", "indirect", "total"]) if (stated[k] != null && stated[k] !== computed[k]) issue(out, "error", "TOTAL_MISMATCH", "manpower", stated.line, `${k}: ${computed[k]} ≠ ${stated[k]}`);
  }
  const eq = out.sections.equipment;
  if (eq) {
    let stated = null, computed = 0;
    for (const r of eq.rows) {
      const q = num(r.cells.quantity);
      if (isTotalLabel(r.cells.name)) { stated = q; r.isTotal = true; eq.statedLine = r.line; continue; }
      if (isBlank(r.cells.name)) continue;
      if (r.cells.quantity != null && !isBlank(r.cells.quantity) && q == null) issue(out, "error", "NOT_A_NUMBER", "equipment", r.line, String(r.cells.quantity));
      computed += q ?? 0;
    }
    eq.computed = computed; eq.stated = stated;
    if (stated != null && stated !== computed) issue(out, "error", "TOTAL_MISMATCH", "equipment", eq.statedLine, `${computed} ≠ ${stated}`);
  }
  const wk = out.sections.work;
  if (wk) for (const r of wk.rows) {
    const c = r.cells;
    if (isBlank(c.activity)) { if (!isBlank(c.planned) || !isBlank(c.actual)) issue(out, "error", "NO_NAME", "work", r.line); continue; }
    const p = num(c.planned), a = num(c.actual), v = num(c.variance);
    if (v != null && p != null && a != null && Math.abs(a - p - v) > 1e-6 && Math.abs(p - a - v) > 1e-6) issue(out, "error", "VARIANCE_MISMATCH", "work", r.line, `${a} − ${p} ≠ ${v}`);
    if (isBlank(c.unit)) issue(out, "warn", "NO_UNIT", "work", r.line);
  }
}

function extractInvoices(rows, hi) {
  const T = TEMPLATES.invoices, out = { template: "invoices", header: {}, sections: {}, mapping: {}, issues: [] };
  const { map, unmatched } = mapColumns(rows[hi], T.columns);
  out.mapping.lines = { map, header: rows[hi], unmatched };
  const lines = rows.slice(hi + 1).filter(r => r && r.some(c => !isBlank(c))).map((r, i) => ({ line: i + 1, cells: Object.fromEntries(Object.entries(map).map(([f, idx]) => [f, r[idx] ?? null])) }));
  out.sections.lines = { rows: lines };
  for (const f of T.required) if (!(f in map)) issue(out, "error", "COLUMN_MISSING", "lines", null, f);
  const seen = new Map();
  let sum = { amount: 0, vat: 0, total: 0 }, stated = null;
  for (const r of lines) {
    const c = r.cells;
    const first = Object.values(c).find(v => !isBlank(v));
    if (isTotalLabel(c.invoiceNo) || isTotalLabel(c.supplier) || isTotalLabel(c.description) || isTotalLabel(first)) { r.isTotal = true; stated = { amount: num(c.amount), vat: num(c.vat), total: num(c.total), line: r.line }; continue; }
    for (const f of T.required) if (f in map && isBlank(c[f])) issue(out, "error", "REQUIRED_EMPTY", "lines", r.line, f);
    if (!isBlank(c.date) && !dateOf(c.date)) issue(out, "error", "DATE_UNREADABLE", "lines", r.line, String(c.date));
    const q = num(c.qty), p = num(c.unitPrice), amt = num(c.amount), vat = num(c.vat), tot = num(c.total);
    if (q != null && p != null && amt != null && Math.abs(q * p - amt) > 0.011) issue(out, "error", "LINE_MATH", "lines", r.line, `${q} × ${p} = ${round2(q * p)} ≠ ${amt}`);
    if (amt != null && vat != null && Math.abs(amt * 0.15 - vat) > 0.011) issue(out, "warn", "VAT_NOT_15", "lines", r.line, `${round2(amt * 0.15)} ≠ ${vat}`);
    if (amt != null && vat != null && tot != null && Math.abs(amt + vat - tot) > 0.011) issue(out, "error", "TOTAL_MATH", "lines", r.line, `${round2(amt + vat)} ≠ ${tot}`);
    const key = [keyOf(c.supplier ?? ""), keyOf(String(c.invoiceNo ?? "")), keyOf(String(c.description ?? "")), amt].join("|");
    if (!isBlank(c.invoiceNo) && seen.has(key)) { issue(out, "error", "DUPLICATE_ROW", "lines", r.line, String(seen.get(key))); r.duplicateOf = seen.get(key); }
    else seen.set(key, r.line);
    if (!r.duplicateOf) { sum.amount += amt ?? 0; sum.vat += vat ?? 0; sum.total += tot ?? 0; }
  }
  out.sections.lines.computed = { amount: round2(sum.amount), vat: round2(sum.vat), total: round2(sum.total) };
  out.sections.lines.stated = stated;
  if (stated) for (const k of ["amount", "vat", "total"]) if (stated[k] != null && Math.abs(stated[k] - out.sections.lines.computed[k]) > 0.011) issue(out, "error", "TOTAL_MISMATCH", "lines", stated.line, `${k}: ${out.sections.lines.computed[k]} ≠ ${stated[k]}`);
  return out;
}
const round2 = x => Math.round(x * 100) / 100;

// ------------------------------------------------------------------------------------------------ export
/** The clean records an export holds: total rows and duplicate rows left out, numbers as numbers, dates as ISO. */
export function records(result) {
  const out = {};
  for (const [name, s] of Object.entries(result.sections)) out[name] = s.rows.filter(r => !r.isTotal && !r.duplicateOf).map(r => Object.fromEntries(Object.entries(r.cells).map(([k, v]) => [k, ["date"].includes(k) ? (dateOf(v) ?? v) : num(v) ?? (isBlank(v) ? null : v)])));
  return out;
}
export function toCsv(rows) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const q = v => v == null ? "" : /[",\n\r;]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
  return "\uFEFF" + [cols.join(","), ...rows.map(r => cols.map(c => q(r[c])).join(","))].join("\r\n");
}
export const toTsv = rows => rows.length ? [Object.keys(rows[0]).join("\t"), ...rows.map(r => Object.keys(rows[0]).map(c => String(r[c] ?? "").replace(/[\t\n]/g, " ")).join("\t"))].join("\n") : "";
const colName = i => { let s = ""; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
/** An .xlsx with one sheet per section (stored zip, inline strings). */
export function toXlsx(sheets) {
  const names = Object.keys(sheets);
  const sheetXml = rows => {
    const cols = rows.length ? Object.keys(rows[0]) : [];
    const all = [cols, ...rows.map(r => cols.map(c => r[c]))];
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${all.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => v == null || v === "" ? "" : typeof v === "number" ? `<c r="${colName(ci)}${ri + 1}"><v>${v}</v></c>` : `<c r="${colName(ci)}${ri + 1}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`).join("")}</row>`).join("")}</sheetData></worksheet>`;
  };
  return zip([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${esc(n.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`],
    ...names.map((n, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheets[n])]),
  ]);
}

// ------------------------------------------------------------------------------------------------ synthetic samples (made-up companies, no real data)
const P = (text, opts = {}) => `<w:p>${opts.rtl ? "<w:pPr><w:bidi/></w:pPr>" : ""}<w:r>${opts.bold ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
const TBL = (rows, rtl) => `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/>${rtl ? "<w:bidiVisual/>" : ""}<w:tblBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>${rows.map(r => `<w:tr>${r.map(c => `<w:tc>${P(String(c), { rtl })}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`;
export function docxFromBody(bodyXml) {
  return zip([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
    ["word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${bodyXml}<w:sectPr/></w:body></w:document>`],
  ]);
}

/** The site daily report sample (order D113): labour 12 direct + 8 indirect = 20, but the file's total row says 22. */
export function sampleDailyReport(lang = "ar") {
  const ar = lang === "ar", rtl = ar;
  const body = ar ? [
    P("تقرير الموقع اليومي", { bold: true, rtl }), P("المشروع: مجمع النخيل السكني (بيانات تجريبية)", { rtl }), P("التاريخ: 2026-12-20", { rtl }), P("رقم التقرير: 045", { rtl }),
    P("1. القوى العاملة", { bold: true, rtl }), TBL([["الشركة", "مباشر", "غير مباشر", "الإجمالي"], ["شركة المثال للمقاولات", 12, 8, 20], ["الإجمالي", 12, 8, 22]], rtl),
    P("2. المعدات", { bold: true, rtl }), TBL([["المعدة", "العدد"], ["حفار", 2], ["رافعة شوكية", 1], ["الإجمالي", 3]], rtl),
    P("3. الإنجاز اليومي", { bold: true, rtl }), TBL([["الموقع", "النشاط", "الوحدة", "المخطط", "الفعلي", "الفرق"], ["المبنى A", "صب خرسانة الأسقف", "م3", 40, 36, -4], ["المبنى B", "أعمال البلوك", "م2", 120, 125, 5], ["المبنى C", "تمديدات كهربائية", "م.ط", 300, 280, -20]], rtl),
  ] : [
    P("Site daily report", { bold: true }), P("Project: Palm Residences (synthetic data)"), P("Date: 20/12/2026"), P("Report No: 045"),
    P("1. Manpower", { bold: true }), TBL([["Company", "Direct", "Indirect", "Total"], ["Example Contracting Co.", 12, 8, 20], ["Total", 12, 8, 22]]),
    P("2. Equipment", { bold: true }), TBL([["Equipment", "Quantity"], ["Excavator", 2], ["Forklift", 1], ["Total", 3]]),
    P("3. Daily work progress", { bold: true }), TBL([["Area", "Activity", "Unit", "Planned", "Actual", "Variance"], ["Block A", "Roof slab concrete", "m3", 40, 36, -4], ["Block B", "Blockwork", "m2", 120, 125, 5], ["Block C", "Electrical conduits", "lm", 300, 280, -20]]),
  ];
  return docxFromBody(body.join(""));
}

/** A synthetic tax invoice (made-up seller and numbers) for apCheckEngine: label rows the DASHIO engine reads as an invoice. */
export function sampleTaxInvoice(lang = "ar") {
  const ar = lang === "ar", rtl = ar;
  const rows = ar
    ? [["رقم الفاتورة", "INV-TEST-0001"], ["تاريخ الفاتورة", "20/12/2026"], ["المورد", "شركة المثال للخرسانة (بيانات تجريبية)"], ["الرقم الضريبي", "310123456700003"], ["المبلغ قبل الضريبة", "10,000.00"], ["ضريبة القيمة المضافة", "1,500.00"], ["الإجمالي شامل الضريبة", "11,500.00"]]
    : [["Invoice No", "INV-TEST-0001"], ["Invoice date", "20/12/2026"], ["Seller", "Example Concrete Co. (synthetic data)"], ["VAT number", "310123456700003"], ["Amount before VAT", "10,000.00"], ["VAT", "1,500.00"], ["Total including VAT", "11,500.00"]];
  return docxFromBody(P(ar ? "فاتورة ضريبية" : "Tax invoice", { bold: true, rtl }) + TBL(rows, rtl));
}

/** Supplier invoice lines sample: one duplicated line, one line whose qty × price is wrong, one with VAT not 15%. */
export function sampleInvoiceRows(lang = "ar") {
  const h = lang === "ar" ? ["رقم الفاتورة", "التاريخ", "المورد", "الوصف", "الكمية", "سعر الوحدة", "المبلغ", "ضريبة القيمة المضافة", "الإجمالي"] : ["Invoice No", "Date", "Supplier", "Description", "Qty", "Unit Price", "Amount", "VAT", "Total"];
  const s1 = lang === "ar" ? "مؤسسة المثال للتوريد" : "Example Supply Est.", s2 = lang === "ar" ? "شركة العينة للخرسانة" : "Sample Concrete Co.";
  const d = lang === "ar" ? ["حديد تسليح 16 مم (طن)", "خرسانة جاهزة C35 (م3)", "بلوك 20 سم (حبة)", "أسمنت (كيس)"] : ["Rebar 16 mm (t)", "Ready-mix C35 (m3)", "Block 20 cm (pc)", "Cement (bag)"];
  return [h,
    ["INV-1001", "2026-12-01", s1, d[0], 5, 2450, 12250, 1837.5, 14087.5],
    ["INV-1002", "2026-12-03", s2, d[1], 30, 265, 7950, 1192.5, 9142.5],
    ["INV-1003", "2026-12-05", s1, d[2], 2000, 3.2, 6800, 960, 7760],
    ["INV-1002", "2026-12-03", s2, d[1], 30, 265, 7950, 1192.5, 9142.5],
    ["INV-1004", "2026-12-08", s1, d[3], 400, 17, 6800, 1000, 7800],
    [lang === "ar" ? "الإجمالي" : "Total", "", "", "", "", "", 33800, 4990, 38790]];
}
export function xlsxFromRows(rows) {
  const recs = rows.slice(1).map(r => Object.fromEntries(rows[0].map((h, i) => [h, r[i] === "" ? null : r[i]])));
  return toXlsx({ Sheet1: recs });
}

/** SHA-256 hex of the bytes (same file = same fingerprint). */
export async function fingerprint(bytes) {
  const h = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// ------------------------------------------------------------------------------------------------ demo licence (test mode only)
/** A test-mode checkout result applied to the licence. Each payment id is applied once (a repeated notice changes nothing). */
export function applyPayment(licence, payment, now = Date.now()) {
  const l = { plan: null, expires: 0, applied: [], ...licence };
  if (l.applied.includes(payment.id)) return { licence: l, changed: false, reason: "DUPLICATE_NOTICE" };
  if (payment.status !== "paid") return { licence: { ...l, applied: [...l.applied, payment.id] }, changed: false, reason: payment.status === "failed" ? "PAYMENT_FAILED" : "PAYMENT_CANCELLED" };
  const days = payment.plan === "monthly" ? 30 : 1;
  return { licence: { plan: payment.plan, expires: Math.max(l.expires, now) + days * 86400000, applied: [...l.applied, payment.id] }, changed: true, reason: "ACTIVATED" };
}
export const canExport = (licence, now = Date.now()) => Boolean(licence && licence.plan && licence.expires > now);
