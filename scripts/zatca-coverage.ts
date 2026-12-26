/** Prints the coverage table of ZATCA's business rules (server/zatcaRules.ts RULES) as Markdown, with the test cases of each rule, the second source
 *  (ZATCA's own validation file) and UBL 2.1's layer under them.
 *   npx tsx scripts/zatca-coverage.ts > COVERAGE.md */
import { readFileSync } from "node:fs";
import { RULES } from "../server/zatcaRules";
import { CASES, UBL_FIRST, VARIANTS } from "./zatca-cases";

const SCH: Record<string, { flag: string; text: string }> = JSON.parse(readFileSync(new URL("../server/fixtures/zatca/schematron-rules.json", import.meta.url), "utf8"));
const label = { built: "built", question: "asked as a question", "not-covered": "not covered" } as const;
const counts = RULES.reduce<Record<string, number>>((a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }), {});
const ours = new Set(RULES.map(r => r.id));
// the validation file splits the field-length rule into 40 (BR-KSA-F-06-C1 to C40); here it is one row, BR-KSA-F-06, checking all 40 fields
const LENGTHS = Object.keys(SCH).filter(id => /^BR-KSA-F-06-C\d+$/.test(id));
if (LENGTHS.length) SCH["BR-KSA-F-06"] = { flag: SCH[LENGTHS[0]].flag, text: "field lengths, C1 to C40" };
const onlyInSch = Object.keys(SCH).filter(id => !ours.has(id) && !LENGTHS.includes(id));
const onlyOurs = RULES.filter(r => !SCH[r.id]).map(r => r.id);
const warnBuilt = RULES.filter(r => SCH[r.id]?.flag === "warning" && r.status === "built").map(r => r.id);

/** where the standard as read (the PDF) and ZATCA's validation file differ in what they cover, and what we did */
const DIFFERENCES: Array<[string, string]> = [
  ["BR-KSA-84", "The PDF reads as 15% only for a standard-rated line; the validation file also accepts 5%. 5% was the standard rate before 1 July 2020 and stands today only for a supply that dates from before then, under the transitional rules. We now ask at 5%, with that date rule worded for the accountant, and call any other rate a fault."],
  ["BR-KSA-EN16931-06", "The PDF's wording on a charge in the item price reads two ways; the validation file says plainly that the price carries no charge. Built as a fault."],
  ["BR-KSA-16, BR-CL-03, BR-CL-04, BR-CL-06", "The PDF's code lists were cut off or not reproduced; the validation file holds them whole (payment means, currencies, allowance and charge reasons). Built from it; before, these were questions."],
  ["BR-KSA-83", "The published standard asks the exemption reason's text to be the one that goes with its code (paragraph 11.2.4); in the validation file that exact-text check is switched off and only the reason's presence is checked. Where the validation file is looser than the published standard, the standard's rule is kept as a question: a missing text is a fault, a text that doesn't read as its code's (or reads as another code's) is asked, never called fine."],
  ["BR-KSA-26", "The published standard asks for the previous invoice hash as a base64 SHA-256 hash; the validation file checks only base64 and text/plain. Both are kept: not base64 or not text/plain is a fault, a value that doesn't decode to a SHA-256 hash (32 bytes, or its 64 hexadecimal characters) is asked, never called fine."],
  ["BR-KSA-08", "The PDF reads the seller's other identifier as optional in places; the validation file requires it. Built as a fault when missing."],
  ["BR-KSA-60", "Both require the cryptographic stamp on a simplified invoice. The stamp has two parts in the standard (the signature in UBLExtensions and the cac:Signature block); a simplified invoice missing either is now a fault. Whether the signature itself is valid is not checked."],
  ["BR-KSA-F-03 onward, 85 to 99", "Pages 68 to 72 of the PDF were not readable here. The validation file holds those rules: field forms and lengths (F-04 to F-13), contact forms (85, 86), the exchange rate (87 to 90), government buyers (91, 92), foreign-currency VAT totals (97), an empty buyer VAT number (99). All built, except 92 (asked) and 98 (24-hour reporting, which needs the submission time: not covered). There is no F-03 in either source."],
  ["InvoiceTypeCode name", "The PDF shows a 7-character transaction code; the validation file's length rule allows 9. Both accepted."],
  ["Rule of thumb", "Where the two sources differ, the stricter one is kept: as a fault where the file provably breaks it, as a question where the file alone can't show it. No rule of the published standard is dropped because the validation file doesn't check it."],
  ["Warnings", `The validation file marks ${warnBuilt.length} of the rules we build as warnings, not errors. We still call a file that provably breaks one of them wrong, because the figure on it is wrong for the buyer either way. Its own "please recheck" rules (F-07 to F-13, F-C-01) are questions here. The flag is in the table.`],
];

const out = [
  "# ZATCA e-invoice rules: coverage", "",
  "## Sources", "",
  "1. ZATCA, *Electronic Invoice XML Implementation Standard*, 19 May 2023 (vF), section 13, as readable from zatca.gov.sa here: the copy ends on page 68 of 72.",
  "2. ZATCA's own validation file, `20210819_ZATCA_E-invoice_Validation_Rules.xsl`, carrying ZATCA's header, from ZATCA's e-invoicing SDK 3.4.8. Two copies from two public places were identical after line endings. 248 rules, each with ZATCA's error or warning flag. Read as data only: nothing in it was run, and the SDK's terms were not accepted.", "",
  `${RULES.length} rows: ${counts.built ?? 0} built, ${counts.question ?? 0} asked as a question, ${counts["not-covered"] ?? 0} not covered. ${onlyInSch.length ? `Rules in the validation file with no row here: ${onlyInSch.join(", ")}.` : `Every rule of the validation file has a row here (its ${LENGTHS.length} field-length rules, BR-KSA-F-06-C1 to C${LENGTHS.length}, are the one row BR-KSA-F-06).`} Rows that are not in the validation file: ${onlyOurs.join(", ") || "none"} (BR-O-13 and BR-KSA-46 are in the PDF; the others are our own checks: the VAT law's rate, the line-rounding question, the QR's content against the XML, and the stamp's validity, not covered).`, "",
  "A rule *asked as a question* is one where the file alone can't show it is wrong: the file is not called wrong for it, and the buyer is shown what to check. A rule *not covered* is named on every file it touches, and the month's first line says «فُحصت بكل قواعد الهيئة عدا صحة التوقيع الرقمي وترتيب العناصر», never «فُحصت بالكامل».", "",
  "Every figure is held against what it should be, worked out from the deepest level the file gives (each line's quantity, price and allowances), never from the file's other totals, so one wrong total can't hide another. VAT worked out line by line that stands within the halalas such rounding gives is a question, never a fault.", "",
  "## Where the two sources differ", "",
  ...DIFFERENCES.map(([k, v]) => `- **${k}:** ${v}`), "",
  "## UBL 2.1's layer, before ZATCA's rules", "",
  "Each file is first held against UBL 2.1, the structure ZATCA's standard is built on. A file that breaks it is refused before any of ZATCA's rules runs, and the refusal names the invoice, the field and what is wrong with it. This layer checks:", "",
  "- **Required attributes:** every amount carries its currency code (currencyID) and every attached file its type (mimeCode), the two attributes UBL 2.1 requires on the fields an invoice uses.",
  "- **Required elements:** the ones UBL 2.1 requires (the invoice's ID, issue date, seller, buyer and totals; an amount in every tax total and subtotal and a category in every subtotal; a tax scheme in every tax category; an indicator and an amount in every allowance or charge; a price amount in every price; a code in every payment means; an ID in every party identification, document reference and signature), plus the tax scheme's ID, which ZATCA's standard fixes as VAT.",
  "- **Data types:** amounts, quantities, rates and percentages are numbers; dates are YYYY-MM-DD; times are hh:mm:ss; indicators are true or false.",
  "- **Once-only fields:** a field ZATCA's standard allows once (the invoice's ID, dates, currencies, parties and totals, and the fields of a line, a price, a tax category or an allowance) given twice is refused.", "",
  "**Not checked yet:** the order of elements, and the rest of the UBL 2.1 schema. The official schema files (docs.oasis-open.org) can't be reached from here; they come in a later version. So a file this layer passes is described as checked against UBL 2.1's required fields and data types, never as accepted by ZATCA.", "",
  `Broken files whose fault UBL's layer refuses first, before the ZATCA rule that also covers it: ${UBL_FIRST.join(", ")}. Each is still refused, by field.`, "",
  "Tests, on every kind of right invoice: every element removed in turn (only those optional in UBL 2.1 and in ZATCA's standard for that kind may be left out and stay fine, and the test lists them), every currency code and file type removed or emptied in turn, every typed value broken in turn, once-only fields given twice. None ends as fine.", "",
  "## The table", "",
  "| Rule | What it requires | ZATCA's flag | Status | How | Broken files (kind, level) |", "|---|---|---|---|---|---|",
  ...RULES.map(r => `| ${r.id} | ${r.what} | ${SCH[r.id]?.flag ?? "not in the file"} | ${label[r.status]} | ${r.how.replace(/\|/g, "/")} | ${CASES.filter(c => c.rule === r.id).map(c => `${c.variant} ${c.level}`).join("; ") || (r.status === "not-covered" ? "—" : "shares the check of its sibling rule")} |`),
  "", `Right files: ${Object.keys(VARIANTS).length} kinds (${Object.keys(VARIANTS).join(", ")}), each passing with no fault. Broken files: ${CASES.length}, each named by its rule at its level, or refused by UBL's layer as listed above. Pairs of faults in one file: every pair of edits on the same kind of invoice, each fault still named.`,
];
console.log(out.join("\n"));
