// DASHIO Invest, step 6 of the feasibility analyst: the figures of a study the buyer already has (Excel, CSV or PDF), read and proposed for the form, so
// nothing is typed twice. Pure and shared: the server turns the file into rows (server/investExtract.ts); this matches each row's label to a field of the
// simulator, in Arabic or English, and takes the number beside it. Nothing is computed or stored here, and nothing is applied without the buyer: every
// proposal carries where it was found and whether it needs a look.
import { BOUNDS, parseTypedNumber, type InvestField } from "./investFeasibility";

export type ExtractNumber = { value: number; percent: boolean; million: boolean; ref: string };
export type ExtractRow = { label: string; numbers: ExtractNumber[]; source: string };
export type ExtractField = Exclude<InvestField, `stress.${string}`>;
export type Proposal = { field: ExtractField; value: number; label: string; source: string; check: "ok" | "converted" | "look" };
export type Extraction = { proposals: Proposal[]; missing: ExtractField[]; rowsRead: number };

const PROSE_LENGTH = 120;
const PERCENT_FIELDS: ExtractField[] = ["softCostPercent", "debtPercent", "annualRatePercent", "financingFeePercent", "targetMarginPercent"];
/** Label patterns, most specific first; a row is taken by the first field whose pattern it matches. Arabic letters are compared after folding (see fold). */
const PATTERNS: [ExtractField, RegExp][] = [
  ["sellableArea", /(المساحه (القابله للبيع|البيعيه)|مساحه (البيع|بيعيه)|صافي المساحه|sellable|saleable|\bnsa\b|net (sales|selling) area)/],
  ["builtArea", /(مسطح(ات)? البناء|المساحه المبنيه|مساحه البناء|اجمالي البناء|built[- ]?up|\bbua\b|\bgfa\b|gross (floor|built|building) area)/],
  ["landArea", /(مساحه الارض|مساحه القطعه|land area|plot area|site area)/],
  ["landPrice", /(ثمن الارض|قيمه الارض|سعر الارض|تكلفه الارض|land (price|cost|value)|plot (price|cost)|acquisition)/],
  ["constructionCostPerM2", /(تكلفه (البناء|الانشاء|التنفيذ)|تكاليف (البناء|الانشاء)|construction cost|build(ing)? cost|hard cost)/],
  ["softCostPercent", /(غير المباشره|التكاليف الناعمه|soft cost|indirect cost)/],
  ["salePricePerM2", /(سعر (البيع|بيع المتر|المتر)|متوسط سعر البيع|sale price|selling price|sales price|price per (m2|sqm|square))/],
  ["financingFeePercent", /(رسوم (التمويل|القرض|الترتيب)|arrangement fee|financing fee|loan fee|upfront fee)/],
  ["annualRatePercent", /(معدل (الفائده|التمويل|العائد على القرض)|نسبه الفائده|سعر الفائده|تكلفه التمويل السنويه|interest rate|financing rate|loan rate|\bapr\b)/],
  ["debtPercent", /(نسبه (التمويل|القرض|الدين)|التمويل البنكي|\bltc\b|loan[- ]to[- ](cost|value)|debt (share|ratio|percent)|gearing)/],
  ["targetMarginPercent", /(الهامش المستهدف|هامش الربح المستهدف|target (margin|profit))/],
  ["durationMonths", /(مده (المشروع|التطوير|التنفيذ)|المده|project duration|development (period|duration)|duration|project period)/],
];

/** Rows that report a result of the study (a maximum, a break-even, a stress or sensitivity case) rather than one of its inputs. */
const DERIVED = /(اقصي|الحد الاعلي|\bmax(imum)?\b|break[- ]?even|التعادل|تعادل|stress|الضغط|sensitivity|الحساسيه|scenario|سيناريو)/;

/** Arabic folded the way people spell it (alef forms, teh marbuta, alef maqsura, harakat and tatweel ignored), Latin in lower case. */
export function fold(text: string): string {
  return text.normalize("NFKC").toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[إأآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/\s+/g, " ").trim();
}

/** Numbers written in a piece of text (a PDF line or a text cell): Arabic-Indic digits read, «%» and «مليون / million / m» noted. */
export function numbersIn(text: string, ref: string): ExtractNumber[] {
  const out: ExtractNumber[] = [];
  // no spaces inside a number (two figures side by side in a PDF line stay two), and no bare «m» for million (it is also metres)
  const pattern = /(-?[\d٠-٩۰-۹][\d٠-٩۰-۹,٬.٫]*[\d٠-٩۰-۹]|[\d٠-٩۰-۹])\s*(%|٪)?\s*(مليون|million|mn\b)?/gi;
  for (const match of Array.from(text.matchAll(pattern))) {
    const value = parseTypedNumber(match[1].replace(/\s+/g, ""));
    if (!Number.isFinite(value)) continue;
    out.push({ value, percent: Boolean(match[2]), million: Boolean(match[3]), ref });
  }
  return out;
}

const plausible = (field: ExtractField, value: number) => { const [min, max, exclusive] = BOUNDS[field]; return exclusive ? value > min && value <= max : value >= min && value <= max; };

export function extractInvestFields(rows: ExtractRow[]): Extraction {
  const taken = new Map<ExtractField, Proposal>();
  for (const row of rows) {
    const label = fold(row.label);
    if (!label || DERIVED.test(label)) continue;
    if (label.length > PROSE_LENGTH) continue; // a sentence that explains the method, not a row of the study
    // one row can carry two figures of two fields («construction cost + soft costs: 2,100 per m² + 12%»): each field takes a figure the row has not given yet
    const hits = PATTERNS.filter(([field, pattern]) => !taken.has(field) && pattern.test(label));
    const used = new Set<number>();
    const total = /(اجمالي|الاجمالي|total|overall)/.test(label);
    for (const [field] of hits) for (let index = 0; index < row.numbers.length; index += 1) {
      const n = row.numbers[index];
      if (used.has(index)) continue;
      let value = n.million ? n.value * 1_000_000 : n.value;
      let check: Proposal["check"] = "ok";
      if (PERCENT_FIELDS.includes(field)) {
        if (!n.percent && value > 0 && value <= 1) { value = Math.round(value * 1e6) / 1e4; check = "converted"; } // a spreadsheet keeps 50% as 0.5
      } else if (n.percent) continue; // a percentage beside an area or a price is not that figure
      if ((field === "salePricePerM2" || field === "constructionCostPerM2") && total) continue; // a total, not a price per square metre
      if (field === "durationMonths" && /(سن(ه|وات)|years?)/.test(label) && value <= 20) { value = value * 12; check = "converted"; }
      if (!plausible(field, value)) continue;
      if (field === "durationMonths" && !Number.isInteger(value)) check = "look";
      taken.set(field, { field, value, label: row.label.trim().slice(0, 80), source: n.ref || row.source, check });
      used.add(index);
      break;
    }
  }
  // a sellable area larger than the built one is a misread pair: keep both, flag both
  const built = taken.get("builtArea"), sellable = taken.get("sellableArea");
  if (built && sellable && sellable.value > built.value) { built.check = "look"; sellable.check = "look"; }
  const order = Object.keys(BOUNDS).filter(f => !f.startsWith("stress.")) as ExtractField[];
  const proposals = order.map(f => taken.get(f)).filter((p): p is Proposal => Boolean(p));
  return { proposals, missing: order.filter(f => !taken.has(f)), rowsRead: rows.length };
}
