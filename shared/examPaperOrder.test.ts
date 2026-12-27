import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it } from "vitest";

/* 2026-12-26: «3/5 ÷ 1/2» was printed as «1/2 ÷ 3/5» in the Arabic Word file, so the key marked a right answer wrong. The words were right and their places were not, and every check compared words.
   Here: between two left-to-right items of an Arabic line (a fraction, a percent, Latin letters) a sign or a comma never stands without a right-to-left mark beside it. */
type Question = { ar: string; en: string; choices: { ar: string[]; en: string[] } };
type Exam = { build(plan: object): Question[][]; spread(chapters: unknown, count: number): object; SCOPES: { chapters: unknown }[]; MARK: object };
type Paper = { papers(order: object): Uint8Array; key(order: object): Uint8Array };
const box: Record<string, unknown> = { unescape, encodeURIComponent }; box.window = box; createContext(box);
for (const file of ["figures.js", "bank-1.js", "bank-2.js", "engine.js", "paper.js"]) runInContext(readFileSync(`client/public/tools/exam-builder/${file}`, "utf8"), box);
const E = box.ExamEngine as Exam, W = box.ExamPaper as Paper;

const lines = (file: Uint8Array) => Buffer.from(file).toString("utf8").split("</w:p>").map(p => [...p.matchAll(/<w:t [^>]*>([^<]*)</g)].map(m => m[1]).join("").replace(/&lt;/g, "<").replace(/&gt;/g, ">"));
const swaps = (line: string) => /\u200E[^\u0621-\u064A\u200F\u200E]*[،؛•|·÷×+−=<>:][^\u0621-\u064A\u200F\u200E]*\u200E/.test(line);
const ask = (text: string): Question => ({ ar: text, en: text, choices: { ar: ["1", "2", "3", "4"], en: ["1", "2", "3", "4"] } });
const file = (versions: Question[][], more: object) => W.papers({ versions, info: { school: "Al Noor School", date: "2026/12/26" }, title: "", code: "AB12", picture: null, lang: "ar", east: false, ...more });

describe("exam builder: the printed order of an Arabic line", () => {
  it("holds a pair of fractions, an ordering list, a mixed number and percents in the order they are written", () => {
    for (const east of [false, true]) for (const text of ["ما ناتج 3/5 ÷ 1/2؟", "ما ناتج 3/4 − 1/7؟", "رتّب من الأصغر إلى الأكبر: 9/10، 2/3، 5/8.", "ما ناتج 6_1/8 − 2_3/7؟", "رتّب: 25%، 40%، 61%."]) {
      const line = lines(file([[ask(text)]], { east })).find(l => l.includes("⁄") || /[%٪]/.test(l))!; expect(line, text).toBeTruthy(); expect(swaps(line), text).toBe(false); if (!east || line.includes("⁄")) expect(line.split("\u200F").length, text).toBeGreaterThan(2); // «٢٥٪» needs none
    }
  });
  it("does so in every question and choice of the bank, on the papers and on the key, in both digit styles", () => {
    let seen = 0;
    for (const scope of E.SCOPES) for (const seed of [1, 2]) { const versions = E.build({ seed, versions: 4, hard: 1, total: 0, fit: false, marks: E.MARK, mix: E.spread(scope.chapters, 30) }); for (const east of [false, true]) for (const part of [file(versions, { east }), W.key({ versions, info: {}, title: "", code: "AB12", picture: null, lang: "ar", east })]) for (const line of lines(part)) { seen += 1; expect(swaps(line), line).toBe(false); } }
    expect(seen).toBeGreaterThan(5000);
  });
  it("puts no such mark in an English paper", () => expect(lines(file([[ask("Find 3/5 ÷ 1/2")]], { lang: "en" })).join("")).not.toContain("\u200F"));
});
