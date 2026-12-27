import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { paragraphs, printed, swaps } from "./printedOrder";

/* Every tool that writes an Arabic Word file passes here: its words are compared elsewhere, their places on the printed page are compared here. A new one adds its file to the list below. */
const load = (tool: string, files: string[], name: string) => { const box: Record<string, unknown> = { unescape, encodeURIComponent }; box.window = box; createContext(box); for (const file of files) runInContext(readFileSync(`client/public/tools/${tool}/${file}`, "utf8"), box); return box[name]; };
const wrong = (file: Uint8Array) => paragraphs(file).flatMap(line => swaps(line).map(pair => `${pair.join(" / ")} in ${line}`));
// what a person really types: Latin names side by side, lists of figures, a range, a negative, a date, a unit
const TYPED = ["POS • iPad", "Oven، Fridge، Mixer", "استخدمت SAP، Excel، Odoo في العمل", "2 kg، 5 kg، 12 kg", "111، 222، 333", "بين 2019 - 2021 في الفرع", "نسب 41%، 63%", "خسارة −500، −700 ريال", "Node.js (Express)، Vue", "التاريخ 2026/12/26، 2027/01/03"];

describe("where the words of a right-to-left line stand once printed", () => {
  // each line as Chromium 2026-12 set it, from left to right; the same function agreed with it on 8,000 lines made at random
  it("agrees with the browser", () => {
    for (const [line, seen] of [["ما \u200E3⁄5\u200E ÷ \u200E1⁄2\u200E", "3⁄5 ÷ 1⁄2 ام"], ["Odoo • Excel", "Odoo • Excel"], ["Odoo\u200F • Excel", "Excel • Odoo"], ["12، 34، 56", "56 ،34 ،12"], ["SAP 2019 - 2021", "SAP 2019 - 2021"], ["من 9:30 إلى 17:00", "17:00 ىلإ 9:30 نم"], ["س(3Y)23ب2•", "•2ب23)3Y(س"], ["\u2068abc\u2069، \u2068def\u2069", "def ،abc"]]) expect(printed(line), line).toBe(seen);
  });
  it("names a pair that changed places, and only that", () => {
    expect(swaps("ما ناتج \u200E3⁄5\u200E ÷ \u200E1⁄2\u200E الآن")).toEqual([["3⁄5", "1⁄2"]]); expect(swaps("Odoo • Excel • SAP")).toEqual([["Odoo", "Excel"], ["Excel", "SAP"]]); expect(swaps("خسارة \u200E−500، \u200E−700")).toEqual([["500", "700"]]);
    for (const fine of ["Odoo\u200F • Excel", "12، 34، 56", "بين 2019 - 2021", "Power BI", "25%، 40%", "2026/12/26، 2027/1/3", "\u2068Kafka\u2069، \u2068Redis\u2069"]) expect(swaps(fine), fine).toEqual([]);
  });
});

describe("the Arabic Word files", () => {
  it("Feasibility Builder's study: whatever the owner types, in every kind of block", () => {
    const box = load("feasibility-builder", ["office.js", "study.js"], "FeasStudy") as { word(o: object): Uint8Array };
    for (const v of TYPED) { const file = box.word({ lang: "ar", note: v, foot: v, blocks: [...["title", "sub", "h1", "h2", "p", "small"].map(t => ({ t, v })), { t: "li", lead: v, v }, { t: "box", v, tone: "good" }, { t: "table", head: [v, v], rows: [[v, { v, tone: "bad" }]] }] }); expect(paragraphs(file).length).toBeGreaterThan(12); expect(wrong(file), v).toEqual([]); }
  });
  it("CV Studio's CV and letter: whatever the person types, in every look", () => {
    const box = load("cv-studio", ["cvdoc.js"], "CvDoc") as { word(o: object): Uint8Array };
    for (const v of TYPED) { const t = [v, v], cv = { name: t, role: t, city: ["Riyadh", ""], phone: "0500000000", mail: "omar@example.com", link: "linkedin.com/in/omar", summary: t, jobs: [{ title: t, at: ["Example Market", ""], from: 24260, to: null, points: [{ t }] }], studies: [{ what: ["CMA", ""], at: ["IMA", ""], year: 2019 }], courses: [{ what: t, at: ["", ""], year: 2021 }], skills: ["Odoo", "Excel", "ISO 9001", "المحاسبة", "Slack"].map(s => ({ t: [s, s] })), tongues: [{ t: ["IELTS", ""], level: null }, { t: ["TOEFL", ""], level: 2 }] };
      for (const more of [{ look: "plain" }, { look: "band" }, { look: "side" }, { look: "plain", letter: `${v}\n• ${v}`, note: v }]) { const file = box.word({ cv, lang: "ar", color: "navy", ...more }); expect(paragraphs(file).length).toBeGreaterThan(4); expect(wrong(file), v).toEqual([]); } }
  });
  it("Exam Builder's papers and key: every question of the bank, in both digit styles", () => {
    type Exam = { build(plan: object): unknown[][]; spread(chapters: unknown, count: number): object; SCOPES: { chapters: unknown }[]; MARK: object }; type Paper = { papers(o: object): Uint8Array; key(o: object): Uint8Array };
    const box: Record<string, unknown> = { unescape, encodeURIComponent }; box.window = box; createContext(box); for (const file of ["figures.js", "bank-1.js", "bank-2.js", "engine.js", "paper.js"]) runInContext(readFileSync(`client/public/tools/exam-builder/${file}`, "utf8"), box); const E = box.ExamEngine as Exam, W = box.ExamPaper as Paper; let seen = 0;
    for (const scope of E.SCOPES) { const versions = E.build({ seed: 3, versions: 6, hard: 1, total: 0, fit: false, marks: E.MARK, mix: E.spread(scope.chapters, 30) }); for (const east of [false, true]) for (const file of [W.papers({ versions, info: { title: "Term 1، Unit 2", school: "Al Noor، Branch 2", date: "2026/12/26" }, code: "AB12-CD", total: 40, picture: null, lang: "ar", east }), W.key({ versions, info: {}, code: "AB12-CD", picture: null, lang: "ar", east })]) { seen += paragraphs(file).length; expect(wrong(file)).toEqual([]); } }
    expect(seen).toBeGreaterThan(3000);
  });
});
