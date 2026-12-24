// The Zero Data Entry scene's figures (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»): the store shows the product at work, so every field, check
// and amount on the scene is the product's own answer, not a picture. Three made-up tax invoices are written as Word files (one right, one whose stated
// total is 20 riyals over its amount + VAT: the store's 1,200 + 180 / 1,400 example, one whose VAT is 10% and whose VAT number is a digit short), each in
// Arabic and in English. Each file goes through the product's own path: server/zeroDataEntry.ts readConstructionFile (recogniseKind, then
// readConstructionDocument) for the fields and the checks, and exportZeroDataEntry (with a paid stand-in for the product layer, nothing kept) for the
// Excel file the person gets after subscribing; the scene draws that workbook's own «Fields» sheet, cell by cell, and each value's cell address.
// Every seller, invoice number and VAT number is invented; the VAT numbers are visibly synthetic (3, zeros, 3).
// Written to shared/storeScenes/zeroDataEntry.ts; zeroDataEntryScene.test.ts runs it again and compares.
//   node scripts/store-scenes/zero-data-entry.mjs            write the file
//   node scripts/store-scenes/zero-data-entry.mjs --print    print it
import { writeFileSync } from "node:fs";

const w = (ar, en) => ({ ar, en });
// the labels a Saudi tax invoice prints (the reader knows them by name), in the document's language
const LABELS = {
  ar: { title: "فاتورة ضريبية", invoiceNo: "رقم الفاتورة", date: "تاريخ الفاتورة", seller: "المورد", vatNumber: "الرقم الضريبي", subtotal: "المبلغ قبل الضريبة", vat: "ضريبة القيمة المضافة", total: "الإجمالي شامل الضريبة" },
  en: { title: "Tax Invoice", invoiceNo: "Invoice No.", date: "Invoice Date", seller: "Seller", vatNumber: "VAT Number", subtotal: "Amount before VAT", vat: "VAT (15%)", total: "Total" },
};
export const INVOICES = [
  { id: "ok", file: w("فاتورة-1", "invoice-1"), invoiceNo: "EX-1041", date: "14/12/2026", seller: w("مؤسسة المثال للتوريدات", "Example Supplies Est."), vatNumber: "300000000000003", subtotal: "2,400.00", vat: "360.00", total: "2,760.00" },
  { id: "total", file: w("فاتورة-2", "invoice-2"), invoiceNo: "EX-2207", date: "16/12/2026", seller: w("مصنع المثال للبلوك", "Example Block Factory"), vatNumber: "311111111111113", subtotal: "1,200.00", vat: "180.00", total: "1,400.00" },
  { id: "vat", file: w("فاتورة-3", "invoice-3"), invoiceNo: "EX-3315", date: "18/12/2026", seller: w("ورشة المثال للألمنيوم", "Example Aluminium Workshop"), vatNumber: "30000000000003", subtotal: "3,000.00", vat: "300.00", total: "3,300.00" },
];
const KEYS = ["invoiceNo", "date", "seller", "vatNumber", "subtotal", "vat", "total"];

/** The product's own modules. Under vitest they load as they are; from the command line tsx is registered first (see the end of this file). */
export async function loadProduct(root = new URL("../../", import.meta.url)) {
  const at = path => new URL(path, root).href;
  const [{ readConstructionFile, exportZeroDataEntry, useProductAccessProvider }, { documentRows }, { buildLabelledDocx }, ExcelJS] = await Promise.all([
    import(at("server/zeroDataEntry.ts")), import(at("server/dailyReportDocument.ts")), import(at("server/testing/constructionDocumentFixture.ts")), import("exceljs"),
  ]);
  return { readConstructionFile, exportZeroDataEntry, useProductAccessProvider, documentRows, buildLabelledDocx, Excel: ExcelJS.default ?? ExcelJS };
}

const r2 = x => Math.round(x * 100) / 100;
const fail = message => { throw new Error(`zero-data-entry scene: ${message}`); };
/** The figure the reader computed, out of its own check line («1200 + 180 = 1380 / 1400» → 1380, 1400). */
const computedOf = detail => { const m = /=\s*(-?[\d.]+)\s*\/\s*(-?[\d.]+)$/.exec(detail); if (!m) fail(`unreadable check «${detail}»`); return { computed: Number(m[1]), stated: Number(m[2]) }; };

async function readOne(P, invoice, lang) {
  const L = LABELS[lang];
  const value = key => (key === "seller" ? invoice.seller[lang] : invoice[key]);
  const bytes = await P.buildLabelledDocx(L.title, KEYS.map(key => [L[key], value(key)]), { rtl: lang === "ar" });
  const fileName = `${invoice.file[lang]}.docx`;
  const reading = await P.readConstructionFile(bytes, fileName);
  if (reading.kind !== "invoice" || !reading.read) fail(`${fileName} was not read as an invoice (${reading.kind})`);
  const rows = (await P.documentRows(bytes)).rows;
  // the Excel file the person downloads once subscribed: the product's own export, the paid state given by a stand-in for the product layer
  P.useProductAccessProvider({ get: async () => ({ state: "paid" }), startTrial: async () => ({ state: "paid" }) });
  let out;
  try { out = await P.exportZeroDataEntry({ userId: 1, fileName, fileBase64: bytes.toString("base64"), language: lang }); } finally { P.useProductAccessProvider(null); }
  const book = new P.Excel.Workbook();
  await book.xlsx.load(Buffer.from(out.fileBase64, "base64"));
  const sheet = book.worksheets[0];
  const text = cell => { const v = cell.value; return v === null || v === undefined ? null : typeof v === "object" ? String(v.result ?? v.text ?? "") : v; };
  const grid = [];
  sheet.eachRow((row, r) => { grid.push({ r, cells: [1, 2, 3, 4, 5, 6].map(c => text(row.getCell(c))) }); });
  const [heading, ...body] = grid;
  // the scene shows columns B (field), C (value as written), D (the number) and E (confidence) of the «Fields» sheet; A is the kind, F the review codes
  const sheetRows = body.map(({ r, cells }) => ({ r, key: cells[1], value: cells[2], number: cells[3], confidence: cells[4] }));
  // one line per field, in the document's order: the label and value as the reader found them on the page, and where the export put them (row r:
  // the value as written in C, its number in D, the confidence in words in E)
  const fields = reading.document.fields;
  if (sheetRows.map(row => row.key).join() !== KEYS.join()) fail(`${out.fileName}: unexpected field rows`);
  const lines = KEYS.map(key => {
    const field = fields.find(one => one.key === key);
    const on = rows.filter(row => row.slice(1).includes(field.value));
    if (on.length !== 1) fail(`${fileName}: ${key} is not on exactly one line`);
    const cell = sheetRows.find(row => row.key === key);
    if (cell.value !== field.value || (cell.number ?? null) !== field.number) fail(`${out.fileName}: ${key} differs from the reading`);
    return { key, label: on[0][0], value: field.value, number: field.number, confidence: cell.confidence, level: field.confidence, r: cell.r };
  });
  return {
    reading,
    view: { file: fileName, title: rows[0][0], workbook: out.fileName, tabs: book.worksheets.map(one => one.name), head: { B: heading.cells[1], C: heading.cells[2], D: heading.cells[3], E: heading.cells[4] }, lines },
  };
}

/** The figures and checks of one invoice, the same in both languages (the script stops if the Arabic and the English file read differently). */
function factsOf(reading, invoice) {
  const fields = Object.fromEntries(reading.document.fields.map(field => [field.key, field]));
  const n = key => fields[key].number;
  const check = code => reading.document.checks.find(one => one.code === code) ?? fail(`${invoice.id}: no ${code} check`);
  const vat15 = check("VAT_15"); const sum = check("INVOICE_TOTAL");
  const v = computedOf(vat15.detail); const s = computedOf(sum.detail);
  if (v.stated !== n("vat") || s.stated !== n("total") || r2(n("subtotal") * 0.15) !== v.computed || r2(n("subtotal") + n("vat")) !== s.computed) fail(`${invoice.id}: check lines do not follow the fields`);
  const digits = String(fields.vatNumber.value).replace(/[\s-]/g, "");
  return {
    subtotal: n("subtotal"), vat: n("vat"), total: n("total"),
    checks: {
      vat15: { ok: vat15.ok, expected: v.computed, stated: v.stated, gap: r2(v.stated - v.computed) },
      total: { ok: sum.ok, computed: s.computed, stated: s.stated, gap: r2(s.stated - s.computed) },
      vatNumber: { ok: !fields.vatNumber.review.includes("BAD_VAT_NUMBER"), digits: digits.length, edges: digits.startsWith("3") && digits.endsWith("3") },
    },
    review: reading.document.fields.filter(field => field.review.length).map(field => field.key),
    needsReview: reading.document.needsReview,
  };
}

export async function zeroDataEntryScene(product) {
  const P = product ?? (await loadProduct());
  const invoices = [];
  for (const invoice of INVOICES) {
    const ar = await readOne(P, invoice, "ar");
    const en = await readOne(P, invoice, "en");
    const facts = factsOf(ar.reading, invoice);
    if (JSON.stringify(facts) !== JSON.stringify(factsOf(en.reading, invoice))) fail(`${invoice.id}: the Arabic and the English file read differently`);
    invoices.push({ id: invoice.id, seller: invoice.seller, invoiceNo: invoice.invoiceNo, ...facts, ar: ar.view, en: en.view });
  }
  return { fieldsPerInvoice: KEYS.length, invoices };
}

const banner = "// Written by scripts/store-scenes/zero-data-entry.mjs from Zero Data Entry's own reader and Excel export, run on three made-up invoices: do not edit by hand (zeroDataEntryScene.test.ts).\n";
export const render = scene => `${banner}export const ZERO_DATA_ENTRY_SCENE = ${JSON.stringify(scene, null, 2)} as const;\n`;
if (import.meta.url === `file://${process.argv[1]}`) {
  const { register } = await import("tsx/esm/api");
  register();
  const text = render(await zeroDataEntryScene());
  if (process.argv.includes("--print")) process.stdout.write(text); else writeFileSync("shared/storeScenes/zeroDataEntry.ts", text);
}
