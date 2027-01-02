import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STORE_ITEMS } from "./storeCatalog";
import { STORE_NEEDS, STORE_PITCHES, STORE_ROLES, STORE_SECTORS, say, type Words } from "./storeMarketing";
import { UR, priceName } from "./storeMarketingUr";
import { STAGES } from "./storeStages";
import { TRYOUT_PAGES } from "./storeTryoutPages";

// The language check of the live store (2026-12-23) found the Urdu store half English and its price names in Arabic. Every text the store shows an
// Urdu reader is Urdu: no English word outside the brands and file formats below, never the Arabic text, never the English text. English pages carry no
// Arabic. A store text added without its Urdu (here or in shared/storeMarketingUr.ts) fails this test.

/** The only Latin words an Urdu store text may carry: product and brand names, tools and file formats, and the finance and planning terms kept in Latin. */
const LATIN_ALLOWED = new Set([
  "Zero", "Data", "Entry", "Autopilot", "Dashio", "DASHIO", "Invest", "Profit", "Lens", "TASLEEM", "Money",
  "Excel", "Word", "PDF", "CSV", "xlsx", "PowerPoint", "Gmail", "Google", "Drive", "Sheets", "Apps", "Script", "Power", "BI", "Primavera", "P6",
  "VAT", "IRR", "NPV", "PMO", "A4", "XML", "ZATCA", "UBL", "QR", "EVM", "AppSheet",
]);
/** Letters Arabic writes and Urdu does not (Urdu has ی ک ہ in their place): one of them in an Urdu text means Arabic was shown. */
const ARABIC_ONLY = /[\u0629\u0643\u064A\u0649]/;
const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** The English Coach's own exercise: the sentence being practised is English in every language. */
const EXERCISE = /She is ___ engineer\.|an: «engineer»/g;
const latinWords = (text: string) => text.replace(EXERCISE, "").match(/[A-Za-z][A-Za-z0-9]*/g) ?? [];
/** Unknown Latin words (a single letter, as in a unit code "A-12", is a symbol). */
/** A spreadsheet cell's address (B6, AA12) is a symbol, the same in every language: the Deck Builder names the cell with a problem. */
const CELL = /^[A-Z]{1,3}[0-9]+$/;
const foreign = (text: string) => latinWords(text).filter(word => word.length > 1 && !LATIN_ALLOWED.has(word) && !CELL.test(word));
/** A text made only of allowed Latin names, figures and symbols is the same in every language («IRR», «Gmail», «VAT 15%»). */
const neutral = (text: string) => !ARABIC_SCRIPT.test(text) && foreign(text).length === 0;

type Text = { where: string; words: Words };
const collect = (value: unknown, where: string, out: Text[], depth = 0) => {
  if (!value || typeof value !== "object" || depth > 12) return;
  if (Array.isArray(value)) { value.forEach((entry, index) => collect(entry, `${where}[${index}]`, out, depth + 1)); return; }
  const record = value as Record<string, unknown>;
  if (typeof record.en === "string" && typeof record.ar === "string") out.push({ where, words: record as Words });
  for (const [key, entry] of Object.entries(record)) if (typeof entry === "object") collect(entry, `${where}.${key}`, out, depth + 1);
};

const storeTexts = (): Text[] => {
  const out: Text[] = [];
  collect(STORE_PITCHES, "STORE_PITCHES", out);
  collect(STORE_NEEDS, "STORE_NEEDS", out);
  collect(STORE_ROLES, "STORE_ROLES", out);
  collect(STORE_SECTORS, "STORE_SECTORS", out);
  collect(STAGES, "STAGES", out);
  collect(TRYOUT_PAGES, "TRYOUT_PAGES", out);
  return out;
};

/** The server's price names as the migrations write them (store_prices: sku, name_ar, name_en, …). */
const priceNames = () => {
  const folder = new URL("../drizzle/", import.meta.url);
  const rows: { sku: string; ar: string; en: string }[] = [];
  for (const file of readdirSync(folder).filter(name => /^\d{4}_.*\.sql$/.test(name))) {
    const sql = readFileSync(new URL(file, folder), "utf8");
    for (const insert of sql.split(/INSERT INTO "store_prices"/).slice(1)) {
      const values = insert.split(/;\s*$/m)[0];
      for (const row of values.matchAll(/\(\s*'([A-Z0-9_]+)',\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)'/g)) rows.push({ sku: row[1], ar: row[2].replace(/''/g, "'"), en: row[3].replace(/''/g, "'") });
    }
  }
  return rows;
};

const urduProblems = (urdu: string, words: { ar: string; en: string }) => {
  const problems: string[] = [];
  const unknown = foreign(urdu);
  if (unknown.length) problems.push(`English words: ${unknown.join(", ")}`);
  if (ARABIC_ONLY.test(urdu)) problems.push("Arabic letters");
  if (!neutral(urdu) && urdu === words.ar) problems.push("the Arabic text");
  if (!neutral(urdu) && urdu === words.en) problems.push("the English text");
  return problems;
};

describe("the Urdu store", () => {
  it("every store text, offer, section, filter and moving picture reads in Urdu", () => {
    const texts = storeTexts();
    expect(texts.length).toBeGreaterThan(400);
    const failures = texts.flatMap(({ where, words }) => { const problems = urduProblems(say(words, "ur"), words); return problems.length ? [`${where}: «${words.en}» → ${problems.join("; ")}`] : []; });
    expect(failures).toEqual([]);
  });

  it("every catalogue name and line the store shows reads in Urdu", () => {
    const failures = STORE_ITEMS.flatMap(item => [["name", item.name], ["benefit", item.benefit]] as const).flatMap(([field, words]) => {
      const problems = urduProblems(words.ur, words);
      return problems.length ? [`${field}: «${words.en}» → ${problems.join("; ")}`] : [];
    });
    expect(failures).toEqual([]);
  });

  it("every price name from the server reads in Urdu, never in Arabic", () => {
    const rows = priceNames();
    expect(rows.map(row => row.sku)).toEqual(expect.arrayContaining(["DOCS_EMPLOYEE", "DASHIO_THREE", "COLLECTIONS", "PROFIT_LENS", "CASHFLOW_SIMULATOR"]));
    const failures = rows.flatMap(row => { const problems = urduProblems(priceName(row, "ur"), row); return problems.length ? [`${row.sku}: «${row.en}» → ${problems.join("; ")}`] : []; });
    expect(failures).toEqual([]);
    expect(priceName({ ar: "اسم", en: "Report Factory" }, "ar")).toBe("اسم");
    expect(priceName({ ar: "اسم", en: "Report Factory" }, "en")).toBe("Report Factory");
  });

  it("a store text with no Urdu is caught (the check itself works)", () => {
    expect(urduProblems(say({ ar: "نص جديد", en: "A brand new line" }, "ur"), { ar: "نص جديد", en: "A brand new line" })).not.toEqual([]);
    expect(urduProblems("فاتورة ضريبية", { ar: "فاتورة ضريبية", en: "Tax invoice" })).not.toEqual([]);
    expect(urduProblems(say({ ar: "فاتورة ضريبية", en: "Tax invoice" }, "ur"), { ar: "فاتورة ضريبية", en: "Tax invoice" })).toEqual([]);
  });

  it("the Urdu dictionary holds no English or Arabic of its own", () => {
    const failures = Object.entries(UR).flatMap(([en, urdu]) => { const problems = urduProblems(urdu, { ar: "", en }); return problems.length ? [`«${en}» → ${problems.join("; ")}`] : []; });
    expect(failures).toEqual([]);
  });

  it("English store pages carry no Arabic", () => {
    const english = [
      ...storeTexts().map(({ where, words }) => [where, say(words, "en")]),
      ...STORE_ITEMS.flatMap(item => [[item.id, item.name.en], [item.id, item.benefit.en]]),
      ...priceNames().map(row => [row.sku, priceName(row, "en")]),
    ];
    expect(english.filter(([, text]) => ARABIC_SCRIPT.test(text)).map(([where, text]) => `${where}: ${text}`)).toEqual([]);
  });
});
