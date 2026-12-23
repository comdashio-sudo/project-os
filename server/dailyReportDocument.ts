// «استيراد التقرير اليومي (Word / PDF)» (owner's order 2026-12-20): the site's own daily progress report document read into a typed structure.
//
// The source is a Word file (.docx: word/document.xml — its paragraphs, its tables and the pictures they hold) or a PDF (text with its positions, read with
// pdf.js). Sections are found by their headings, not by their place: English or Arabic, numbered or not, in any letter case, spacing or order; a section that
// is not there is reported missing, an extra one is ignored. Columns are found by their header text, rows by what they hold. «---», «-», «—» and an empty cell
// all mean «nothing». What the file states (a total row, a row's total, the variance) is checked against what its own figures add up to; a difference is a warning.
//
// The PDF gives text only: its pictures are not read (the Word file is the source of the photos), and a cell's text that wraps is put back together from the
// lines around the row. Nothing here touches the database; server/dailyReportDocumentImport.ts maps the result into one report.
import JSZip from "jszip";
import { assertSafeZip } from "./domain/zipGuard";
import { dateFromText } from "./manpowerSheet";
import { normalizeName } from "../shared/manpowerSheet";

export const DOCUMENT_SECTIONS = ["manpower", "equipment", "work", "inspections", "materials", "hse", "constraints", "tomorrow", "photos", "approval"] as const;
export type DocumentSection = (typeof DOCUMENT_SECTIONS)[number];
export type DocumentProblem = { code: string; section?: DocumentSection | "header"; row?: number; detail?: string };
export type DocumentPhoto = { bytes: Buffer; mime: string | null; caption: string | null; name: string };
export type ParsedDailyReportDocument = {
  format: "docx" | "pdf";
  title: string | null;
  header: { projectName: string | null; reportNo: string | null; dateText: string | null; date: string | null; day: string | null; weather: string | null; temperature: string | null; wind: string | null; workingHours: string | null };
  found: DocumentSection[];
  missing: DocumentSection[];
  manpower: Array<{ company: string; direct: number | null; indirect: number | null; total: number | null }>;
  equipment: Array<{ name: string; capacity: string | null; quantity: number | null }>;
  work: Array<{ area: string | null; activity: string; unit: string | null; planned: number | null; actual: number | null; variance: number | null; cumulative: number | null; remarks: string | null }>;
  inspections: Array<{ type: "wir" | "rfi" | "other"; label: string; submitted: number | null; approved: number | null; rejected: number | null; pending: number | null; total: number | null; remarks: string | null }>;
  materials: Array<{ material: string; quantityText: string | null; quantity: number | null; unit: string | null; supplier: string | null; approval: string | null; remarks: string | null }>;
  hse: Array<{ item: string; details: string }>;
  constraints: Array<{ issue: string; impact: string | null; responsible: string | null; action: string | null }>;
  tomorrow: Array<{ area: string | null; activity: string; quantityText: string | null; quantity: number | null; unit: string | null; resources: string | null }>;
  photos: DocumentPhoto[];
  /** names as written in the file: shown in the preview only, never stored */
  approval: Array<{ role: string; name: string }>;
  /** the file's own totals against what its rows add up to */
  checks: {
    manpower: { computed: { direct: number; indirect: number; total: number }; stated: { direct: number | null; indirect: number | null; total: number | null } | null };
    equipment: { computed: number; stated: number | null };
  };
  errors: DocumentProblem[];
  warnings: DocumentProblem[];
};

// ------------------------------------------------------------------------------------------------------------------------------ text helpers

/** «---», «-», «—», «N/A», «nil» and blank all mean «nothing written». */
export const isBlank = (value: string | null | undefined) => !value || /^[\s\-–—_.·•:/\\]*$/.test(value) || /^(n\/?a|nil|null)$/i.test(value.trim());
const clean = (value: string | null | undefined) => { const text = (value ?? "").replace(/\s+/g, " ").trim(); return isBlank(text) ? null : text; };
const digits = (value: string) => value.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06f0)).replace(/[٫]/g, ".").replace(/[٬،]/g, ",");
/** A number written in a cell: «48», «1,234», «12.5», «36 (Lm)» (the number and what follows it); null when the cell holds no number first. */
export function quantityOf(value: string | null | undefined): { value: number; unit: string | null } | null {
  const text = clean(value);
  if (!text) return null;
  const m = /^\(?\s*([+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?|[+-]?\d+(?:\.\d+)?)\s*\)?\s*(.*)$/.exec(digits(text));
  if (!m) return null;
  // «1.234» (a thousand or one and a bit?) and «1.234,56» (European style) are not read here: a figure 1,000 times too small is a wrong fact
  // (hidden check 2026-12-23). Money goes through shared/moneyText.ts, which reads the European style whole.
  if (/^[+-]?\d{1,3}\.\d{3}$/.test(m[1]) || /^[,.]\d/.test(m[2])) return null;
  const unit = m[2].replace(/^[\s(]+|[\s)]+$/g, "").trim();
  return { value: Number(m[1].replace(/,/g, "")), unit: unit && !isBlank(unit) ? unit : null };
}
const numberOf = (value: string | null | undefined) => { const q = quantityOf(value); return q && q.unit === null ? q.value : q?.value ?? null; };
/** The key a heading or a column title is compared by (shared/manpowerSheet normalisation, the section's number and any «(…)» dropped). */
// a section's number may also read «.1» or «-2»: an Arabic heading taken from a PDF in reading order puts the number's dot before it
const keyOf = (value: string) => normalizeName(digits(value).replace(/\([^)]*\)/g, " ").replace(/^\s*(?:section\s*)?(?:[-.)–:]\s*)?[\d]+\s*[-.)–:]?\s*/i, "").replace(/&/g, " and "));
const numbered = (value: string) => /^\s*(?:section\s*)?(?:[-.)–:]\s*)?[\d\u0660-\u0669]+\s*[-.)–:]?\s*\S/i.test(value);
/**
 * Arabic text taken from some PDFs comes back with letter pairs swapped: a ligature drawn as one glyph («لا», «لإ», «ير») is put back the wrong way round when
 * the line is turned into reading order («اإلجمالي» for «الإجمالي», «غري مباشر» for «غير مباشر»). For matching a heading or a column title only, each word is
 * compared by its letters in sorted order, which those swaps do not change; it is tried after the exact comparison fails, never for names or figures.
 */
const looseKey = (key: string) => key.split(" ").map(word => Array.from(word).sort().join("")).join(" ");

const SECTION_ALIASES: Record<DocumentSection, string[]> = {
  manpower: ["manpower", "man power", "labour", "labor", "workforce", "manpower on site", "القوى العامله", "العماله", "القوي العامله"],
  equipment: ["equipment used", "equipment", "equipments", "machinery", "plant and equipment", "المعدات", "المعدات المستخدمه", "الاليات"],
  work: ["daily work progress", "work progress", "progress", "work done", "works executed", "daily progress", "الانجاز", "الانجاز اليومي", "سير العمل", "سير العمل اليومي", "الاعمال المنفذه", "الاعمال المنجزه"],
  inspections: ["inspections", "inspection", "inspection requests", "wir rfi", "الفحوصات", "طلبات الفحص", "الفحوصات والاستفسارات"],
  materials: ["materials received today", "materials received", "materials delivered", "material received", "materials", "المواد المستلمه", "المواد المستلمه اليوم", "المواد الوارده", "المواد"],
  hse: ["health safety and environment", "health safety environment", "hse", "safety", "health and safety", "السلامه", "السلامه والصحه المهنيه", "الصحه والسلامه والبيئه", "السلامه والصحه والبيئه"],
  constraints: ["constraints", "obstacles", "issues", "constraints and issues", "delays and constraints", "المعوقات", "العوائق", "المعوقات والمشاكل"],
  tomorrow: ["next day planned activities", "next day plan", "planned activities for next day", "plan for tomorrow", "tomorrow plan", "look ahead", "خطه الغد", "اعمال الغد", "الاعمال المخططه لليوم التالي", "خطه اليوم التالي"],
  photos: ["photos", "photographs", "site photos", "progress photos", "pictures", "الصور", "صور الموقع"],
  approval: ["approval", "approvals", "sign off", "signatures", "الاعتماد", "التوقيعات", "الاعتمادات"],
};
const ALIAS_KEYS = Object.fromEntries(DOCUMENT_SECTIONS.map(section => [section, SECTION_ALIASES[section].map(alias => normalizeName(alias))])) as Record<DocumentSection, string[]>;
/** The section a heading names, or null. A numbered heading may say more after the name («2. Equipment Used on site»); an unnumbered one must be the name itself. */
export function sectionOfHeading(text: string): DocumentSection | null {
  if (!text || text.length > 120) return null;
  const key = keyOf(text);
  if (!key) return null;
  const isNumbered = numbered(text);
  let best: { section: DocumentSection; length: number } | null = null;
  for (const section of DOCUMENT_SECTIONS) for (const alias of ALIAS_KEYS[section]) {
    const hit = key === alias || (isNumbered && (key.startsWith(`${alias} `) || key.startsWith(alias) && alias.length >= 6 && key.length <= alias.length + 30));
    if (hit && (!best || alias.length > best.length)) best = { section, length: alias.length };
  }
  if (best) return best.section;
  const loose = looseKey(key);
  for (const section of DOCUMENT_SECTIONS) for (const alias of ALIAS_KEYS[section]) {
    const a = looseKey(alias);
    if ((loose === a || (isNumbered && loose.startsWith(`${a} `))) && (!best || alias.length > best.length)) best = { section, length: alias.length };
  }
  return best?.section ?? null;
}

type Column = string;
// the columns of each table, by what their header says (checked in this order, so «indirect» is not taken for «direct», «cumulative to date» not for «today»)
const COLUMNS: Record<DocumentSection | "header", Array<[Column, string[]]>> = {
  header: [["item", ["item", "field", "البند", "الحقل"]], ["details", ["details", "detail", "value", "التفاصيل", "القيمة", "البيان"]]],
  manpower: [["company", ["company", "contractor", "subcontractor", "trade", "الشركة", "المقاول", "المهنة", "الحرفة"]], ["indirect", ["indirect", "غير مباشر", "غير المباشرة", "غير مباشرة"]], ["direct", ["direct", "مباشر", "المباشرة", "مباشرة"]], ["total", ["total", "الاجمالي", "المجموع", "العدد", "count", "number", "no"]]],
  equipment: [["capacity", ["capacity", "size", "السعة", "الحجم"]], ["name", ["equipment", "machine", "plant", "المعدة", "المعدات", "الآلية"]], ["quantity", ["quantity", "qty", "count", "no", "number", "العدد", "الكمية"]]],
  work: [["area", ["area", "villa", "location", "zone", "المنطقة", "الموقع", "الفيلا", "المكان"]], ["activity", ["activity", "description", "work", "النشاط", "البند", "العمل"]], ["unit", ["unit", "uom", "الوحدة"]], ["cumulative", ["cumulative", "to date", "التراكمي", "حتى تاريخه"]], ["planned", ["planned", "plan", "المخطط"]], ["actual", ["actually", "actual", "today", "done", "executed", "الفعلي", "المنفذ"]], ["variance", ["variance", "difference", "الفرق", "الانحراف"]], ["remarks", ["remarks", "notes", "comments", "ملاحظات", "الملاحظات"]]],
  inspections: [["type", ["type", "النوع"]], ["submitted", ["submitted", "المقدم", "المقدمه"]], ["approved", ["approved", "المعتمد", "المعتمده"]], ["rejected", ["rejected", "المرفوض", "المرفوضه"]], ["pending", ["pending", "open", "المعلق", "المعلقه", "قيد"]], ["total", ["total", "الاجمالي", "المجموع"]], ["remarks", ["reference", "remarks", "المراجع", "ملاحظات"]]],
  materials: [["approval", ["approval", "request", "status", "الاعتماد", "طلب"]], ["material", ["material", "item", "المادة", "المواد"]], ["quantity", ["quantity", "qty", "الكمية"]], ["supplier", ["supplier", "vendor", "المورد"]], ["remarks", ["remarks", "notes", "ملاحظات"]]],
  hse: [["item", ["item", "البند"]], ["details", ["count", "details", "العدد", "التفاصيل"]]],
  constraints: [["issue", ["issue", "constraint", "obstacle", "المعوق", "المشكله", "العائق"]], ["impact", ["impact", "التاثير", "الاثر"]], ["responsible", ["responsible", "by", "المسؤول", "الجهه"]], ["action", ["action", "target", "date", "الاجراء", "التاريخ"]]],
  tomorrow: [["area", ["area", "villa", "location", "المنطقة", "الموقع", "الفيلا"]], ["activity", ["activity", "description", "النشاط", "العمل"]], ["resources", ["resources", "manpower", "equipment", "الموارد"]], ["quantity", ["quantity", "qty", "planned", "الكمية"]]],
  photos: [],
  approval: [["role", ["role", "position", "الصفة", "الدور"]], ["name", ["name", "الاسم"]], ["signature", ["signature", "التوقيع"]]],
};
/** The column that names a row, which a table starts with (on the right in an Arabic table). */
const KEY_COLUMN: Record<DocumentSection | "header", Column | null> = { header: "item", manpower: "company", equipment: "name", work: "area", inspections: "type", materials: "material", hse: "item", constraints: "issue", tomorrow: "area", photos: null, approval: "role" };
const columnOf = (section: DocumentSection | "header", title: string): Column | null => {
  const key = normalizeName(digits(title).replace(/[()]/g, " "));
  if (!key) return null;
  const fits = (k: string, a: string) => k === a || k.startsWith(`${a} `) || k.endsWith(` ${a}`) || k.includes(` ${a} `);
  const loose = looseKey(key);
  // in the columns' order, so «غري مباشر» (a swapped «غير مباشر») is still «indirect» and not «direct» by its last word
  for (const [column, aliases] of COLUMNS[section]) for (const alias of aliases) if (fits(key, normalizeName(alias)) || fits(loose, looseKey(normalizeName(alias)))) return column;
  return null;
};
const TOTAL_LABELS = ["total", "grand total", "الاجمالي", "المجموع", "الاجمالي الكلي"].map(label => looseKey(normalizeName(label)));
const isTotalLabel = (value: string | null) => Boolean(value) && (/^(grand )?total$|^الاجمالي$|^المجموع$|^الاجمالي الكلي$/.test(normalizeName(value!)) || TOTAL_LABELS.includes(looseKey(normalizeName(value!))));

// ------------------------------------------------------------------------------------------------------------------------------ the common shape both readers produce

type Cell = { text: string; images: string[]; lines: string[] };
type Block = { kind: "p"; text: string; images: string[] } | { kind: "table"; rows: Cell[][] };

// ------------------------------------------------------------------------------------------------------------------------------ the Word reader

type XmlNode = { name: string; attrs: Record<string, string>; children: XmlNode[]; text: string };
const decodeEntities = (value: string) => value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity: string) => {
  const e = entity.toLowerCase();
  if (e === "amp") return "&"; if (e === "lt") return "<"; if (e === "gt") return ">"; if (e === "quot") return "\""; if (e === "apos") return "'";
  const code = e.startsWith("#x") ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return Number.isFinite(code) ? String.fromCodePoint(code) : "";
});
/** A small XML reader for WordprocessingML: elements, attributes and text; comments, processing instructions and CDATA are skipped. */
function parseXml(source: string): XmlNode {
  const root: XmlNode = { name: "#root", attrs: {}, children: [], text: "" };
  const stack: XmlNode[] = [root];
  const tag = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<![^>]*>/g;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = tag.exec(source))) {
    const top = stack[stack.length - 1];
    if (m.index > last) top.text += decodeEntities(source.slice(last, m.index));
    last = tag.lastIndex;
    if (m[5] !== undefined) { top.text += m[5]; continue; }
    if (!m[2]) continue;
    if (m[1]) { if (stack.length > 1) stack.pop(); continue; }
    const attrs: Record<string, string> = {};
    for (const a of Array.from(m[3].matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))) attrs[a[1]] = decodeEntities(a[2] ?? a[3] ?? "");
    const node: XmlNode = { name: m[2], attrs, children: [], text: "" };
    top.children.push(node);
    if (!m[4]) stack.push(node);
  }
  return root;
}
const find = (node: XmlNode, name: string): XmlNode | undefined => { for (const child of node.children) { if (child.name === name) return child; const deeper = find(child, name); if (deeper) return deeper; } return undefined; };

/** The text and the pictures (relationship ids) of a run container, in reading order. A deleted run, a field's code and a fallback drawing are not read. */
function inline(node: XmlNode, into: { text: string; images: string[] }) {
  for (const child of node.children) {
    switch (child.name) {
      case "w:t": into.text += child.text; break;
      case "w:tab": into.text += " "; break;
      case "w:br": case "w:cr": into.text += "\n"; break;
      case "w:noBreakHyphen": into.text += "-"; break;
      case "a:blip": if (child.attrs["r:embed"]) into.images.push(child.attrs["r:embed"]); break;
      case "v:imagedata": if (child.attrs["r:id"]) into.images.push(child.attrs["r:id"]); break;
      case "w:del": case "w:instrText": case "mc:Fallback": case "w:delText": case "w:pPr": case "w:rPr": break;
      default: inline(child, into);
    }
  }
}
function paragraph(node: XmlNode) { const out = { text: "", images: [] as string[] }; inline(node, out); return out; }
function cellOf(tc: XmlNode): Cell {
  const lines: string[] = []; const images: string[] = [];
  const walk = (node: XmlNode) => {
    for (const child of node.children) {
      if (child.name === "w:p") { const p = paragraph(child); images.push(...p.images); for (const piece of p.text.split("\n")) if (piece.trim()) lines.push(piece.trim()); }
      else if (child.name === "w:tbl") for (const row of tableOf(child)) for (const cell of row) { lines.push(...cell.lines); images.push(...cell.images); }
      else if (child.name !== "w:tcPr") walk(child);
    }
  };
  walk(tc);
  return { text: lines.join(" "), images, lines };
}
function tableOf(tbl: XmlNode): Cell[][] {
  const rows: Cell[][] = [];
  const rowsOf = (node: XmlNode): XmlNode[] => node.children.flatMap(child => (child.name === "w:tr" ? [child] : child.name === "w:sdt" || child.name === "w:sdtContent" || child.name === "w:customXml" ? rowsOf(child) : []));
  for (const tr of rowsOf(tbl)) {
    const row: Cell[] = [];
    const cellsOf = (node: XmlNode): XmlNode[] => node.children.flatMap(child => (child.name === "w:tc" ? [child] : child.name === "w:sdt" || child.name === "w:sdtContent" || child.name === "w:customXml" ? cellsOf(child) : []));
    for (const tc of cellsOf(tr)) {
      const span = Number(find(tc, "w:gridSpan")?.attrs["w:val"] ?? 1) || 1;
      const vMerge = tc.children.find(child => child.name === "w:tcPr")?.children.find(child => child.name === "w:vMerge");
      const continued = vMerge && vMerge.attrs["w:val"] !== "restart";
      row.push(continued ? { text: "", images: [], lines: [] } : cellOf(tc));
      for (let i = 1; i < Math.min(span, 30); i++) row.push({ text: "", images: [], lines: [] });
    }
    rows.push(row);
  }
  return rows;
}
function bodyBlocks(body: XmlNode): Block[] {
  const blocks: Block[] = [];
  for (const child of body.children) {
    if (child.name === "w:p") { const p = paragraph(child); blocks.push({ kind: "p", text: p.text.replace(/\s+/g, " ").trim(), images: p.images }); }
    else if (child.name === "w:tbl") blocks.push({ kind: "table", rows: tableOf(child) });
    else if (child.name === "w:sdt" || child.name === "w:sdtContent" || child.name === "w:customXml") blocks.push(...bodyBlocks(child));
  }
  return blocks;
}
const mimeOf = (name: string) => { const ext = name.toLowerCase().split(".").pop() ?? ""; return ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : ext === "gif" ? "image/gif" : ext === "emf" ? "image/emf" : ext === "wmf" ? "image/wmf" : null; };

async function readDocx(bytes: Buffer): Promise<{ blocks: Block[]; image: (id: string) => Promise<{ bytes: Buffer; name: string; mime: string | null } | null> }> {
  assertSafeZip(bytes);
  const zip = await JSZip.loadAsync(bytes);
  const documentXml = await zip.file("word/document.xml")?.async("string");
  if (!documentXml) throw new Error("NOT_A_WORD_DOCUMENT");
  const rels = await zip.file("word/_rels/document.xml.rels")?.async("string");
  const targets = new Map<string, string>();
  for (const m of Array.from((rels ?? "").matchAll(/<Relationship\b[^>]*>/g))) {
    const id = /\bId="([^"]+)"/.exec(m[0])?.[1]; const target = /\bTarget="([^"]+)"/.exec(m[0])?.[1]; const external = /TargetMode="External"/.test(m[0]);
    if (id && target && !external) targets.set(id, target.startsWith("/") ? target.slice(1) : `word/${target}`.replace(/\/\.\//g, "/"));
  }
  const body = find(parseXml(documentXml), "w:body");
  if (!body) throw new Error("NOT_A_WORD_DOCUMENT");
  return {
    blocks: bodyBlocks(body),
    image: async id => {
      const path = targets.get(id);
      const file = path ? zip.file(path.replace(/[^/]+\/\.\.\//g, "")) : null;
      if (!path || !file) return null;
      const name = path.split("/").pop() ?? "photo";
      return { bytes: await file.async("nodebuffer"), name, mime: mimeOf(name) };
    },
  };
}

// ------------------------------------------------------------------------------------------------------------------------------ the PDF reader

type Item = { text: string; x: number; right: number; y: number; size: number; page: number };
/** rtl: a line written right to left (more Arabic letters than Latin ones): its items are in reading order, the rightmost first. */
type Line = { items: Item[]; y: number; size: number; page: number; text: string; rtl?: boolean };
const ARABIC_LETTER = "\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF";
const ARABIC_ALL = new RegExp(`[${ARABIC_LETTER}]`, "g");
const HAS_ARABIC = new RegExp(`[${ARABIC_LETTER}]`);
const isRtlText = (text: string) => (text.match(ARABIC_ALL)?.length ?? 0) > (text.match(/[A-Za-z]/g)?.length ?? 0);
/**
 * The order a line's runs are read in. Left to right, unless the line is Arabic: then right to left (by the run's right edge), except that a run of numbers
 * («20», «-», «12», «-», «2026») keeps its own left-to-right order, as numbers do inside Arabic text.
 */
function readingOrder(items: Item[], rtl: boolean): Item[] {
  const ltr = [...items].sort((a, b) => a.x - b.x);
  if (!rtl) return ltr;
  const byRight = [...items].sort((a, b) => b.right - a.right || b.x - a.x);
  const isNumberPart = (text: string) => !HAS_ARABIC.test(text) && /^[\d\u0660-\u0669\s.,٫٬%°+\-–/]+$/.test(text);
  const out: Item[] = [];
  for (let i = 0; i < byRight.length;) {
    if (!isNumberPart(byRight[i].text)) { out.push(byRight[i]); i += 1; continue; }
    // only runs that sit next to each other («20», «-», «12»): figures in separate table columns stay apart
    let j = i + 1; while (j < byRight.length && isNumberPart(byRight[j].text) && byRight[j - 1].x - byRight[j].right < Math.max(byRight[j - 1].size, byRight[j].size)) j += 1;
    out.push(...byRight.slice(i, j).reverse());
    i = j;
  }
  return out;
}
/** The PDF's lines (text runs with their positions, top to bottom, page after page); the page's footer «Page 1 / 4» is dropped. */
/**
 * pdf.js builds a few matrices when its module loads (DOMMatrix). In the test run the optional canvas package provides one; in the bundled server function it is
 * not there, so a plain 2-D matrix stands in. Only text is read here (no rendering), which never needs more than this.
 */
class PlainMatrix {
  a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
  constructor(init?: ArrayLike<number>) { if (init && init.length >= 6) [this.a, this.b, this.c, this.d, this.e, this.f] = Array.from(init).slice(0, 6); }
  get is2D() { return true; }
  get isIdentity() { return this.a === 1 && this.b === 0 && this.c === 0 && this.d === 1 && this.e === 0 && this.f === 0; }
  private set6(a: number, b: number, c: number, d: number, e: number, f: number) { this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f; return this; }
  multiplySelf(m: Partial<PlainMatrix> = {}) { const o = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, ...m }; return this.set6(this.a * o.a + this.c * o.b, this.b * o.a + this.d * o.b, this.a * o.c + this.c * o.d, this.b * o.c + this.d * o.d, this.a * o.e + this.c * o.f + this.e, this.b * o.e + this.d * o.f + this.f); }
  preMultiplySelf(m: Partial<PlainMatrix> = {}) { const o = new PlainMatrix([m.a ?? 1, m.b ?? 0, m.c ?? 0, m.d ?? 1, m.e ?? 0, m.f ?? 0]); o.multiplySelf(this); return this.set6(o.a, o.b, o.c, o.d, o.e, o.f); }
  multiply(m?: Partial<PlainMatrix>) { return new PlainMatrix([this.a, this.b, this.c, this.d, this.e, this.f]).multiplySelf(m); }
  translateSelf(x = 0, y = 0) { return this.multiplySelf({ a: 1, b: 0, c: 0, d: 1, e: x, f: y }); }
  translate(x = 0, y = 0) { return this.multiply({ a: 1, b: 0, c: 0, d: 1, e: x, f: y }); }
  scaleSelf(x = 1, y = x) { return this.multiplySelf({ a: x, b: 0, c: 0, d: y, e: 0, f: 0 }); }
  scale(x = 1, y = x) { return this.multiply({ a: x, b: 0, c: 0, d: y, e: 0, f: 0 }); }
  invertSelf() { const det = this.a * this.d - this.b * this.c; if (!det) return this.set6(NaN, NaN, NaN, NaN, NaN, NaN); return this.set6(this.d / det, -this.b / det, -this.c / det, this.a / det, (this.c * this.f - this.d * this.e) / det, (this.b * this.e - this.a * this.f) / det); }
  inverse() { return new PlainMatrix([this.a, this.b, this.c, this.d, this.e, this.f]).invertSelf(); }
  transformPoint(p: { x?: number; y?: number } = {}) { const x = p.x ?? 0; const y = p.y ?? 0; return { x: this.a * x + this.c * y + this.e, y: this.b * x + this.d * y + this.f, z: 0, w: 1 }; }
}

export async function readPdfLines(bytes: Buffer): Promise<Line[]> {
  const host = globalThis as unknown as { DOMMatrix?: unknown };
  if (typeof host.DOMMatrix === "undefined") host.DOMMatrix = PlainMatrix;
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // the worker's code in this process (no worker thread): pdf.js uses globalThis.pdfjsWorker when it is there, which also holds once the server is bundled
  const g = globalThis as unknown as { pdfjsWorker?: unknown };
  // @ts-expect-error -- the worker module ships no type declarations; only its WorkerMessageHandler is read, by pdf.js itself
  if (!g.pdfjsWorker) g.pdfjsWorker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: false, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
  const lines: Line[] = [];
  try {
    for (let p = 1; p <= Math.min(pdf.numPages, 40); p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const items: Item[] = [];
      for (const raw of content.items as Array<{ str?: string; transform?: number[]; width?: number; height?: number }>) {
        if (!raw.str || !raw.str.trim() || !raw.transform) continue;
        const size = Math.abs(raw.transform[3]) || raw.height || 10;
        items.push({ text: raw.str.normalize("NFKC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ""), x: raw.transform[4], right: raw.transform[4] + (raw.width ?? 0), y: raw.transform[5], size, page: p });
      }
      items.sort((a, b) => b.y - a.y || a.x - b.x);
      const pageLines: Line[] = [];
      for (const item of items) {
        const line = pageLines.find(candidate => Math.abs(candidate.y - item.y) <= Math.max(1.5, 0.35 * Math.min(candidate.size, item.size)));
        if (line) line.items.push(item); else pageLines.push({ items: [item], y: item.y, size: item.size, page: p, text: "" });
      }
      for (const line of pageLines) {
        line.rtl = isRtlText(line.items.map(item => item.text).join(" "));
        line.items = readingOrder(line.items, line.rtl);
        // runs that touch are one word group («Daily», «Progress» drawn as separate runs); in an Arabic line the next run in reading order sits to the left
        const merged: Item[] = [];
        for (const item of line.items) {
          const prev = merged[merged.length - 1];
          const space = prev ? Math.max(item.x - prev.right, prev.x - item.right) : Infinity;
          if (prev && space < 0.6 * Math.min(prev.size, item.size)) { prev.text += (space > 0.15 * item.size && !prev.text.endsWith(" ") ? " " : "") + item.text; prev.x = Math.min(prev.x, item.x); prev.right = Math.max(prev.right, item.right); }
          else merged.push({ ...item });
        }
        // in an Arabic line a negative figure reads «4-»: it is −4
        line.items = merged.map(item => ({ ...item, text: item.text.replace(/\s+/g, " ").trim() })).map(item => (line.rtl && /^[\d\u0660-\u0669][\d\u0660-\u0669.,٫٬]*\s*-$/.test(item.text) ? { ...item, text: `-${item.text.slice(0, -1).trim()}` } : item)).filter(item => item.text);
        line.text = line.items.map(item => item.text).join(" ");
      }
      lines.push(...pageLines.filter(line => line.text && !/^(page|صفحه|صفحة)\s*\d+\s*(\/|of|من)\s*\d+$/i.test(line.text.trim())));
      page.cleanup();
    }
  } finally { await pdf.destroy(); }
  return lines;
}

/**
 * A table drawn in a PDF, back as rows of cells: the columns come from the header's text runs (their horizontal extent), every run of the lines below is put in
 * the column its middle falls in, and the lines are grouped into rows — a new row starts after a wide vertical gap, or when its first column is written while the
 * row being built already has it (two lines that both name a company are two rows). A wrapped cell's lines above and below its row's middle stay in that row.
 */
function pdfTable(section: DocumentSection | "header", lines: Line[]): Cell[][] | null {
  // the header: the first line (or two or three close lines) with at least two column titles
  let headerStart = -1;
  for (let i = 0; i < lines.length && headerStart < 0; i++) {
    const titles = new Set(lines[i].items.map(item => columnOf(section, item.text)).filter(Boolean));
    if (titles.size >= 2 || (titles.size >= 1 && lines[i].items.length === 1 && i + 1 < lines.length && new Set(lines[i + 1].items.map(item => columnOf(section, item.text)).filter(Boolean)).size >= 2)) headerStart = i;
  }
  if (headerStart < 0) return null;
  const gap = (a: Line, b: Line) => (a.page === b.page ? a.y - b.y : 3 * a.size);
  let headerEnd = headerStart;
  // a title written over two or three lines («Actually» / «(Today)»): the lines that follow closely and hold no figure
  while (headerEnd + 1 < lines.length && gap(lines[headerEnd], lines[headerEnd + 1]) < 1.45 * lines[headerEnd].size && lines[headerEnd + 1].items.every(item => !/^\d/.test(digits(item.text)))) headerEnd += 1;
  const headerItems = lines.slice(headerStart, headerEnd + 1).flatMap(line => line.items);
  const columns: Array<{ left: number; right: number; title: string }> = [];
  for (const item of [...headerItems].sort((a, b) => a.x - b.x)) {
    const overlapping = columns.find(column => item.x < column.right - 1 && item.right > column.left + 1);
    if (overlapping) { overlapping.left = Math.min(overlapping.left, item.x); overlapping.right = Math.max(overlapping.right, item.right); overlapping.title += ` ${item.text}`; }
    else columns.push({ left: item.x, right: item.right, title: item.text });
  }
  // a table drawn right to left (an Arabic report's) has its first column on the right: known by where its name column is (the company, the machine, the
  // item…), or, when that title is not there, by the direction of the lines under the header
  columns.sort((a, b) => a.left - b.left);
  const keyColumn = columns.findIndex(column => columnOf(section, column.title) === KEY_COLUMN[section]);
  const body = lines.slice(headerEnd + 1);
  const rtl = keyColumn >= 0 ? columns.length > 1 && keyColumn === columns.length - 1 : body.filter(line => line.rtl).length > body.length / 2;
  if (rtl) columns.reverse();
  // a first column with no title (the approval's «(Prepared by)» rows): the text that ends before the first titled column (left of it, or right of it in Arabic)
  const before = lines.slice(headerEnd + 1).flatMap(line => line.items).filter(item => columns.length && (rtl ? item.x > columns[0].right + 2 : item.right < columns[0].left - 2));
  if (before.length) columns.unshift({ left: Math.min(...before.map(item => item.x)), right: Math.max(...before.map(item => item.right)), title: "" });
  const centres = columns.map(column => (column.left + column.right) / 2);
  const columnFor = (item: Item) => {
    const middle = (item.x + item.right) / 2;
    const inside = columns.findIndex(column => middle >= column.left - 2 && middle <= column.right + 2);
    if (inside >= 0) return inside;
    let best = 0; for (let i = 1; i < centres.length; i++) if (Math.abs(centres[i] - middle) < Math.abs(centres[best] - middle)) best = i;
    return best;
  };
  const rows: Array<{ parts: string[][]; lines: Line[] }> = [];
  for (let i = 0; i < body.length; i++) {
    const line = body[i];
    const cells = columns.map(() => [] as string[]);
    for (const item of line.items) cells[columnFor(item)].push(item.text);
    const current = rows[rows.length - 1];
    const previous = body[i - 1];
    const wide = previous ? gap(previous, line) > 1.8 * Math.max(previous.size, line.size) : true;
    // after a narrow gap, the first column written again starts a row only when the line also brings a figure into a column where the row already has one
    // («Total 20 38 58» under a company's figures); first-column text alone, or with more text, is that cell wrapping («Work Inspection» / «Requests»)
    const isFigure = (text: string) => /^[-+]?\d/.test(digits(text.trim()));
    const figureAgain = current && cells.some((cell, c) => c > 0 && cell.some(isFigure) && current.parts[c].some(isFigure));
    const keyAgain = current && cells[0].length > 0 && current.parts[0].length > 0 && (figureAgain || gap(previous!, line) > 1.45 * Math.max(previous!.size, line.size));
    // a line that writes only a column the row already has, after a narrow gap, continues that cell (a wrapped text)
    if (!current || wide || keyAgain) rows.push({ parts: cells.map(cell => [cell.join(" ")].filter(Boolean)), lines: [line] });
    else { cells.forEach((cell, c) => { if (cell.length) current.parts[c].push(cell.join(" ")); }); current.lines.push(line); }
  }
  // a row whose first column is empty and that came right after a wide gap is the upper half of a wrapped row: joined to the row below when that one is close
  const merged: typeof rows = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]; const next = rows[i + 1];
    if (next && row.parts[0].length === 0 && next.parts[0].length > 0 && gap(row.lines[row.lines.length - 1], next.lines[0]) < 1.45 * row.lines[0].size) {
      next.parts = next.parts.map((part, c) => [...row.parts[c], ...part]); next.lines = [...row.lines, ...next.lines]; continue;
    }
    merged.push(row);
  }
  const header: Cell[] = columns.map(column => ({ text: column.title, images: [], lines: [column.title] }));
  return [header, ...merged.map(row => row.parts.map(part => ({ text: part.join(" "), images: [], lines: part })))];
}

async function readPdf(bytes: Buffer): Promise<{ blocks: Block[]; arabic: boolean; scanned: boolean }> {
  const lines = await readPdfLines(bytes);
  // no text at all: a page scanned or photographed into a PDF, which only OCR could read
  if (!lines.length) return { blocks: [], arabic: false, scanned: true };
  // the sections by their heading lines; what comes before the first is the title and the header table
  const blocks: Block[] = [];
  const starts = lines.map((line, index) => ({ index, section: line.items.length <= 2 ? sectionOfHeading(line.text) : null })).filter(entry => entry.section && numbered(lines[entry.index].text));
  const regions: Array<{ section: DocumentSection | "header"; lines: Line[]; heading: string | null }> = [];
  regions.push({ section: "header", lines: lines.slice(0, starts[0]?.index ?? lines.length), heading: null });
  starts.forEach((start, i) => regions.push({ section: start.section!, lines: lines.slice(start.index + 1, starts[i + 1]?.index ?? lines.length), heading: lines[start.index].text }));
  for (const region of regions) {
    if (region.heading) blocks.push({ kind: "p", text: region.heading, images: [] });
    const table = region.section === "photos" ? null : pdfTable(region.section, region.lines);
    if (region.section === "header") {
      // the title and anything above the header table
      const firstTable = region.lines.findIndex(line => new Set(line.items.map(item => columnOf("header", item.text)).filter(Boolean)).size >= 2);
      for (const line of region.lines.slice(0, firstTable < 0 ? region.lines.length : firstTable)) blocks.push({ kind: "p", text: line.text, images: [] });
      if (table) blocks.push({ kind: "table", rows: table });
      else blocks.push({ kind: "table", rows: region.lines.map(line => {
        // «Date: 13/12/2026» in one line, or its label and value as separate runs; a colon run of its own is not part of the value
        const m = /^([^:：]{2,40})\s*[:：]\s*(.+)$/.exec(line.text);
        // an Arabic line can come as one run with its colon pushed to the end («المشروع مجمع … :()»): the label is the header name it starts with
        const glued = !m && line.items.length === 1 ? HEADER_KEYS.flatMap(([, aliases]) => aliases).filter(alias => line.text.startsWith(`${alias} `)).sort((a, b) => b.length - a.length)[0] : undefined;
        const [label, value] = m ? [m[1].trim(), m[2].trim()]
          : glued ? [glued, line.text.slice(glued.length).replace(/[\s:：()]+$/, "").trim()]
          : [line.items[0]?.text ?? "", line.items.slice(1).map(item => item.text).join(" ").replace(/^[:：]\s*/, "")];
        return [{ text: label, images: [], lines: [] }, { text: value, images: [], lines: [] }];
      }) });
    } else if (table) blocks.push({ kind: "table", rows: table });
    else for (const line of region.lines) blocks.push({ kind: "p", text: line.text, images: [] });
  }
  return { blocks, arabic: lines.some(line => line.rtl), scanned: false };
}

// ------------------------------------------------------------------------------------------------------------------------------ from blocks to the report

const HEADER_KEYS: Array<[keyof ParsedDailyReportDocument["header"], string[]]> = [
  ["projectName", ["project name", "project", "اسم المشروع", "المشروع"]],
  ["reportNo", ["report no", "report number", "report", "رقم التقرير"]],
  ["dateText", ["date", "report date", "التاريخ", "تاريخ التقرير"]],
  ["day", ["day", "اليوم"]],
  ["weather", ["weather", "weather condition", "الطقس", "حاله الطقس"]],
  ["temperature", ["temperature", "temp", "درجه الحراره", "الحراره"]],
  ["wind", ["wind speed", "wind", "سرعه الرياح", "الرياح"]],
  ["workingHours", ["working hours", "work hours", "hours", "ساعات العمل"]],
];
const headerKeyOf = (label: string) => {
  const key = normalizeName(digits(label).replace(/\([^)]*\)/g, " ").replace(/[°]/g, " "));
  for (const [field, aliases] of HEADER_KEYS) if (aliases.some(alias => key === normalizeName(alias))) return field;
  for (const [field, aliases] of HEADER_KEYS) if (aliases.some(alias => looseKey(key) === looseKey(normalizeName(alias)))) return field;
  return null;
};
/** A date as the report writes it: 13/Dec/2026, 13-12-2026, 2026-12-13, «13 December 2026». */
export function documentDate(text: string | null): string | null {
  if (!text) return null;
  const value = digits(text);
  return dateFromText(value) ?? dateFromText(value.replace(/[/.,]/g, "-")) ?? dateFromText(value.replace(/[/.,-]/g, " "));
}

type Mapped = { columns: Array<Column | null>; rows: Cell[][] };
/** The section's table rows under their columns: the header row is the first row with two or more column titles; a table without one continues the previous. */
function mapTables(section: DocumentSection, tables: Cell[][][]): Mapped | null {
  let columns: Array<Column | null> | null = null;
  const rows: Cell[][] = [];
  for (const table of tables) {
    const headerIndex = table.findIndex(row => new Set(row.map(cell => columnOf(section, cell.text)).filter(Boolean)).size >= 2);
    if (headerIndex >= 0) {
      // a title written over two header rows («Actually» above «(Today)») is read from both
      const next = table[headerIndex + 1];
      const titles = table[headerIndex].map((cell, c) => columnOf(section, cell.text) ?? (next && !next.some(other => quantityOf(other.text)) ? columnOf(section, next[c]?.text ?? "") : null));
      // a title that appears twice keeps its first column
      const seen = new Set<string>();
      columns = titles.map(title => (title && !seen.has(title) ? (seen.add(title), title) : null));
      rows.push(...table.slice(headerIndex + 1).filter(row => !row.every(cell => !cell.text || columnOf(section, cell.text))));
    } else if (columns) rows.push(...table);
  }
  return columns ? { columns, rows } : null;
}
const get = (mapped: Mapped, row: Cell[], column: Column) => { const index = mapped.columns.indexOf(column); return index >= 0 ? clean(row[index]?.text) : null; };
/** A row with nothing in it (every cell blank). */
const emptyRow = (row: Cell[]) => row.every(cell => isBlank(cell.text) && cell.images.length === 0);

export const DOCUMENT_MAX_BYTES = 20 * 1024 * 1024;
const MAX_ROWS = 300;

/** Reads a daily report document (the bytes of a .docx or a .pdf). Never throws on a malformed document: what is wrong is in `errors`, what is doubtful in `warnings`. */
export async function parseDailyReportDocument(bytes: Buffer | Uint8Array, fileName = ""): Promise<ParsedDailyReportDocument> {
  const buffer = Buffer.from(bytes);
  const isZip = buffer.length > 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
  const isPdf = buffer.subarray(0, 1024).toString("latin1").includes("%PDF-");
  const result: ParsedDailyReportDocument = {
    format: isPdf ? "pdf" : "docx", title: null,
    header: { projectName: null, reportNo: null, dateText: null, date: null, day: null, weather: null, temperature: null, wind: null, workingHours: null },
    found: [], missing: [], manpower: [], equipment: [], work: [], inspections: [], materials: [], hse: [], constraints: [], tomorrow: [], photos: [], approval: [],
    checks: { manpower: { computed: { direct: 0, indirect: 0, total: 0 }, stated: null }, equipment: { computed: 0, stated: null } },
    errors: [], warnings: [],
  };
  if (!isZip && !isPdf) { result.errors.push({ code: "NOT_A_DOCUMENT", detail: fileName.slice(-60) || undefined }); result.missing = [...DOCUMENT_SECTIONS]; return result; }
  let blocks: Block[] = []; let image: ((id: string) => Promise<{ bytes: Buffer; name: string; mime: string | null } | null>) | null = null;
  try {
    if (isPdf) {
      let arabic = false; let scanned = false;
      ({ blocks, arabic, scanned } = await readPdf(buffer));
      if (scanned) { result.errors.push({ code: "PDF_SCANNED" }); result.missing = [...DOCUMENT_SECTIONS]; return result; }
      // the letters of an Arabic name taken from a PDF may come out of order (see looseKey): the figures are right, the names are worth a look
      if (arabic) result.warnings.push({ code: "PDF_ARABIC_TEXT", section: "header" });
    }
    else ({ blocks, image } = await readDocx(buffer));
  } catch { result.errors.push({ code: "UNREADABLE" }); result.missing = [...DOCUMENT_SECTIONS]; return result; }

  // the sections: a heading paragraph (or a one-cell row at the top of a table) opens one; the tables and paragraphs that follow belong to it
  const parts: Array<{ section: DocumentSection | "header"; tables: Cell[][][]; paragraphs: Array<{ text: string; images: string[] }> }> = [{ section: "header", tables: [], paragraphs: [] }];
  for (const block of blocks) {
    if (block.kind === "p") {
      const section = block.text && (numbered(block.text) || block.text.length <= 60) ? sectionOfHeading(block.text) : null;
      if (section) { parts.push({ section, tables: [], paragraphs: [] }); continue; }
      parts[parts.length - 1].paragraphs.push(block);
      if (!result.title && /daily\s*(progress\s*)?(site\s*)?report|التقرير اليومي|تقرير يومي/i.test(block.text)) result.title = block.text;
      continue;
    }
    // a heading kept in a table row of its own
    let rows = block.rows;
    while (rows.length) {
      const filled = rows[0].filter(cell => cell.text.trim());
      const section = filled.length === 1 && rows[0].every(cell => !cell.text.trim() || cell === filled[0]) && numbered(filled[0].text) ? sectionOfHeading(filled[0].text) : null;
      if (!section) break;
      parts.push({ section, tables: [], paragraphs: [] });
      rows = rows.slice(1);
    }
    // a table whose first heading cell names its section («القوى العاملة | العدد» over a row per trade): the section opens there and that cell is the
    // table's key column (quality set 2026-12-23: a manpower table of this shape was not read, so its wrong total was never checked)
    if (rows.length > 1) {
      const first = rows[0].find(cell => cell.text.trim());
      const section = first && rows[0].filter(cell => cell.text.trim()).length >= 2 ? sectionOfHeading(first.text) : null;
      const keyColumn = section ? KEY_COLUMN[section] : null;
      if (section && keyColumn && section !== parts[parts.length - 1].section) {
        const synonym = COLUMNS[section].find(([column]) => column === keyColumn)?.[1][0] ?? keyColumn;
        parts.push({ section, tables: [[rows[0].map(cell => (cell === first ? { ...cell, text: synonym } : cell)), ...rows.slice(1)]], paragraphs: [] });
        continue;
      }
    }
    if (rows.length) parts[parts.length - 1].tables.push(rows);
  }
  for (const part of parts) if (part.section !== "header" && !result.found.includes(part.section)) result.found.push(part.section);
  result.missing = DOCUMENT_SECTIONS.filter(section => !result.found.includes(section));

  // the header: «Item | Details» rows (or «Key: value» paragraphs) before the first section
  const header = parts[0];
  for (const table of header.tables) for (const row of table) {
    const cells = row.filter(cell => cell.text.trim());
    if (cells.length < 2) continue;
    const field = headerKeyOf(cells[0].text);
    if (field && result.header[field] === null) result.header[field] = clean(cells.slice(1).map(cell => cell.text).join(" "));
  }
  for (const p of header.paragraphs) {
    const m = /^([^:：]{2,40})[:：]\s*(.+)$/.exec(p.text);
    const field = m ? headerKeyOf(m[1]) : null;
    if (m && field && result.header[field] === null) result.header[field] = clean(m[2]);
  }
  if (!result.title) result.title = header.paragraphs.find(p => p.text)?.text ?? null;
  if (!result.header.reportNo && result.title) { const m = /(?:no\.?|number|رقم)\s*[:#]?\s*([\d\u0660-\u0669]+)/i.exec(result.title); if (m) result.header.reportNo = digits(m[1]); }
  else if (result.header.reportNo) result.header.reportNo = digits(result.header.reportNo);
  result.header.date = documentDate(result.header.dateText);
  if (!result.header.dateText) result.warnings.push({ code: "NO_DATE", section: "header" });
  else if (!result.header.date) result.warnings.push({ code: "DATE_UNREADABLE", section: "header", detail: result.header.dateText });
  if (result.header.date && result.header.day) {
    const weekday = new Date(`${result.header.date}T00:00:00Z`).getUTCDay();
    const names = [["sunday", "الاحد"], ["monday", "الاثنين"], ["tuesday", "الثلاثاء"], ["wednesday", "الاربعاء"], ["thursday", "الخميس"], ["friday", "الجمعه"], ["saturday", "السبت"]];
    const said = normalizeName(result.header.day);
    const whole = names.findIndex(pair => pair.some(name => said.startsWith(name)));
    const index = whole >= 0 ? whole : names.findIndex(pair => said.length >= 3 && pair[0].startsWith(said.slice(0, 3)));
    if (index >= 0 && index !== weekday) result.warnings.push({ code: "DAY_MISMATCH", section: "header", detail: result.header.day });
  }

  const tablesOf = (section: DocumentSection) => parts.filter(part => part.section === section).flatMap(part => part.tables);
  const paragraphsOf = (section: DocumentSection) => parts.filter(part => part.section === section).flatMap(part => part.paragraphs);
  const sectionRows = (section: DocumentSection) => {
    if (!result.found.includes(section)) return null;
    const mapped = mapTables(section, tablesOf(section));
    if (!mapped) { if (section !== "photos") result.warnings.push({ code: "SECTION_NO_TABLE", section }); return null; }
    const rows = mapped.rows.filter(row => !emptyRow(row));
    if (rows.length > MAX_ROWS) result.warnings.push({ code: "TOO_MANY_ROWS", section, detail: String(rows.length) });
    return { mapped, rows: rows.slice(0, MAX_ROWS) };
  };

  // 1. manpower: a row per company, its direct, indirect and total; the «Total» row is the file's own total
  const manpower = sectionRows("manpower");
  if (manpower) {
    manpower.rows.forEach((row, index) => {
      const company = get(manpower.mapped, row, "company");
      const values = { direct: numberOf(get(manpower.mapped, row, "direct")), indirect: numberOf(get(manpower.mapped, row, "indirect")), total: numberOf(get(manpower.mapped, row, "total")) };
      if (isTotalLabel(company)) { result.checks.manpower.stated = values; return; }
      if (!company) { if (values.direct !== null || values.indirect !== null) result.warnings.push({ code: "ROW_WITHOUT_NAME", section: "manpower", row: index + 1 }); return; }
      for (const value of [values.direct, values.indirect, values.total]) if (value !== null && (!Number.isInteger(value) || value < 0)) result.errors.push({ code: "BAD_COUNT", section: "manpower", row: index + 1, detail: String(value) });
      result.manpower.push({ company, ...values });
      if (values.total !== null && (values.direct !== null || values.indirect !== null) && (values.direct ?? 0) + (values.indirect ?? 0) !== values.total) result.warnings.push({ code: "ROW_TOTAL_MISMATCH", section: "manpower", row: index + 1, detail: `${company}: ${(values.direct ?? 0) + (values.indirect ?? 0)} ≠ ${values.total}` });
    });
    const computed = { direct: result.manpower.reduce((s, r) => s + (r.direct ?? 0), 0), indirect: result.manpower.reduce((s, r) => s + (r.indirect ?? 0), 0), total: 0 };
    // a table of counts only (a row per trade with its number) adds up its own column
    computed.total = result.manpower.reduce((s, r) => s + (r.total ?? (r.direct ?? 0) + (r.indirect ?? 0)), 0);
    result.checks.manpower.computed = computed;
    const stated = result.checks.manpower.stated;
    if (stated) for (const key of ["direct", "indirect", "total"] as const) if (stated[key] !== null && stated[key] !== computed[key]) result.warnings.push({ code: "TOTAL_MISMATCH", section: "manpower", detail: `${key}: ${computed[key]} ≠ ${stated[key]}` });
  }

  // 2. equipment
  const equipment = sectionRows("equipment");
  if (equipment) {
    equipment.rows.forEach((row, index) => {
      const name = get(equipment.mapped, row, "name");
      const quantity = numberOf(get(equipment.mapped, row, "quantity"));
      // the «Total» label may sit in the name column or (merged cells) in the capacity column
      if (isTotalLabel(name) || (!name && isTotalLabel(get(equipment.mapped, row, "capacity")))) { result.checks.equipment.stated = quantity; return; }
      if (!name) { if (quantity !== null) result.warnings.push({ code: "ROW_WITHOUT_NAME", section: "equipment", row: index + 1 }); return; }
      if (quantity !== null && (!Number.isInteger(quantity) || quantity < 0)) result.errors.push({ code: "BAD_COUNT", section: "equipment", row: index + 1, detail: String(quantity) });
      result.equipment.push({ name, capacity: get(equipment.mapped, row, "capacity"), quantity });
    });
    result.checks.equipment.computed = result.equipment.reduce((s, r) => s + (r.quantity ?? 0), 0);
    if (result.checks.equipment.stated !== null && result.checks.equipment.stated !== result.checks.equipment.computed) result.warnings.push({ code: "TOTAL_MISMATCH", section: "equipment", detail: `${result.checks.equipment.computed} ≠ ${result.checks.equipment.stated}` });
  }

  // 3. the work done
  const work = sectionRows("work");
  if (work) work.rows.forEach((row, index) => {
    const activity = get(work.mapped, row, "activity");
    const area = get(work.mapped, row, "area");
    if (!activity && !area) return;
    const planned = numberOf(get(work.mapped, row, "planned")); const actual = numberOf(get(work.mapped, row, "actual"));
    const variance = numberOf(get(work.mapped, row, "variance")); const cumulative = numberOf(get(work.mapped, row, "cumulative"));
    for (const [label, value] of [["planned", planned], ["actual", actual], ["cumulative", cumulative]] as const) if (value !== null && value < 0) result.errors.push({ code: "BAD_QUANTITY", section: "work", row: index + 1, detail: `${label}: ${value}` });
    if (variance !== null && planned !== null && actual !== null && Math.abs(actual - planned - variance) > 1e-6 && Math.abs(planned - actual - variance) > 1e-6) result.warnings.push({ code: "VARIANCE_MISMATCH", section: "work", row: index + 1, detail: `${actual} − ${planned} ≠ ${variance}` });
    result.work.push({ area, activity: activity ?? area!, unit: get(work.mapped, row, "unit"), planned, actual, variance, cumulative, remarks: get(work.mapped, row, "remarks") });
  });

  // 4. inspections (compared with the platform's own count; never written)
  const inspections = sectionRows("inspections");
  if (inspections) inspections.rows.forEach(row => {
    const label = get(inspections.mapped, row, "type") ?? clean(row[0]?.text);
    if (!label) return;
    const key = normalizeName(label);
    const type = /wir|work inspection|inspection request|طلبات الفحص|طلب فحص/.test(key) ? "wir" : /rfi|request for information|requests for information|استفسار/.test(key) ? "rfi" : "other";
    const n = (column: Column) => numberOf(get(inspections.mapped, row, column));
    result.inspections.push({ type, label, submitted: n("submitted"), approved: n("approved"), rejected: n("rejected"), pending: n("pending"), total: n("total"), remarks: get(inspections.mapped, row, "remarks") });
  });

  // 5. materials received
  const materials = sectionRows("materials");
  if (materials) materials.rows.forEach((row, index) => {
    const material = get(materials.mapped, row, "material");
    if (!material) return;
    const quantityText = get(materials.mapped, row, "quantity");
    const quantity = quantityOf(quantityText);
    if (quantityText && !quantity) result.warnings.push({ code: "QUANTITY_UNREADABLE", section: "materials", row: index + 1, detail: quantityText });
    result.materials.push({ material, quantityText, quantity: quantity?.value ?? null, unit: quantity?.unit ?? null, supplier: get(materials.mapped, row, "supplier"), approval: get(materials.mapped, row, "approval"), remarks: get(materials.mapped, row, "remarks") });
  });

  // 6. HSE: a row per item; an item with nothing written is not an event
  const hse = sectionRows("hse");
  if (hse) hse.rows.forEach(row => {
    const item = get(hse.mapped, row, "item") ?? clean(row[0]?.text);
    const details = get(hse.mapped, row, "details");
    if (item && details) result.hse.push({ item, details });
  });

  // 7. constraints: «No constraints» (or «none», «لا يوجد») is not a constraint
  const constraints = sectionRows("constraints");
  if (constraints) constraints.rows.forEach(row => {
    const issue = get(constraints.mapped, row, "issue");
    const rest = { impact: get(constraints.mapped, row, "impact"), responsible: get(constraints.mapped, row, "responsible"), action: get(constraints.mapped, row, "action") };
    if (!issue || (/^(no|none|nothing|لا|لايوجد|لا يوجد|لا توجد)\b/.test(normalizeName(issue)) && !rest.impact && !rest.responsible && !rest.action)) return;
    result.constraints.push({ issue, ...rest });
  });

  // 8. the next day's plan
  const tomorrow = sectionRows("tomorrow");
  if (tomorrow) tomorrow.rows.forEach(row => {
    const activity = get(tomorrow.mapped, row, "activity"); const area = get(tomorrow.mapped, row, "area");
    if (!activity && !area) return;
    const quantityText = get(tomorrow.mapped, row, "quantity"); const quantity = quantityOf(quantityText);
    result.tomorrow.push({ area, activity: activity ?? area!, quantityText, quantity: quantity?.value ?? null, unit: quantity?.unit ?? null, resources: get(tomorrow.mapped, row, "resources") });
  });

  // 9. photos (Word only): every picture of the section with the text of its own cell, or of the cell under it when that holds text only
  if (result.found.includes("photos")) {
    if (result.format === "pdf") result.warnings.push({ code: "PDF_PHOTOS_NOT_READ", section: "photos" });
    else if (image) {
      const pictures: Array<{ id: string; caption: string | null }> = [];
      for (const table of tablesOf("photos")) table.forEach((row, r) => row.forEach((cell, c) => {
        if (!cell.images.length) return;
        const below = table[r + 1]?.[c];
        const caption = clean(cell.text) ?? (below && !below.images.length ? clean(below.text) : null);
        for (const id of cell.images) pictures.push({ id, caption });
      }));
      const paragraphs = paragraphsOf("photos");
      paragraphs.forEach((p, i) => { for (const id of p.images) pictures.push({ id, caption: clean(p.text) ?? (paragraphs[i + 1] && !paragraphs[i + 1].images.length ? clean(paragraphs[i + 1].text) : null) }); });
      for (const picture of pictures) {
        const file = await image(picture.id);
        if (!file) { result.warnings.push({ code: "PHOTO_MISSING", section: "photos" }); continue; }
        result.photos.push({ bytes: file.bytes, mime: file.mime, caption: picture.caption, name: file.name });
      }
    }
  }

  // 10. approval: names for the preview only
  const approval = sectionRows("approval");
  if (approval) approval.rows.forEach(row => {
    const name = get(approval.mapped, row, "name");
    const role = get(approval.mapped, row, "role") ?? clean(row.find((cell, c) => approval.mapped.columns[c] === null && clean(cell.text))?.text) ?? "";
    if (name) result.approval.push({ role: role.replace(/^\(|\)$/g, ""), name });
  });

  const anything = result.found.length + Object.values(result.header).filter(Boolean).length;
  if (result.found.length < 2 && !(result.header.dateText && result.found.length >= 1)) result.errors.push({ code: anything ? "NOT_A_DAILY_REPORT" : "NOT_A_DAILY_REPORT", detail: result.found.join(",") || undefined });
  return result;
}

/** D126-ZERO: the text of any Word or PDF document as rows of cells, for recognising what kind of document it is (server/constructionDocument.ts).
 * A Word paragraph is a row of one cell and a table row a row of its cells; a PDF line is a row of its text runs in reading order. Pictures are not read. */
export async function documentRows(bytes: Buffer | Uint8Array): Promise<{ format: "docx" | "pdf"; rows: string[][] }> {
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  if (buffer.subarray(0, 1024).toString("latin1").includes("%PDF-")) return { format: "pdf", rows: (await readPdfLines(buffer)).map(line => line.items.map(item => item.text)) };
  const { blocks } = await readDocx(buffer);
  const rows: string[][] = [];
  for (const block of blocks) {
    if (block.kind === "p") { if (block.text.trim()) rows.push([block.text.trim()]); }
    else for (const row of block.rows) { const cells = row.map(cell => cell.text.replace(/\s+/g, " ").trim()); if (cells.some(Boolean)) rows.push(cells); }
  }
  return { format: "docx", rows };
}
