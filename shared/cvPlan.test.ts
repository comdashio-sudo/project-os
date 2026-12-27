import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

// CV Studio's list of what the job asks for and the CV does not prove (client/public/tools/cv-studio/plan.js). A plain AI chat gave this advice better (quality, 2026-12-26).
type Two = [string, string];
type Want = { id: string; text: string[]; must: boolean };
type Gap = { want: Want; at: number; sort: string; line: Two | null; has: Two | null; miss: Two; ask: Two | null; step: Two | null; when: "answer" | "write" | "time" };
type Row = { want: Want; kind: string; short: boolean };
type Cv = { jobs: { points: { id: string; t: Two }[] }[]; skills: unknown[]; studies: { what: Two }[] };
type Engine = { sample: () => { cv: Cv; jobs: { wants: Want[] }[]; now: number; picks: Record<string, string> }; wants: (ad: string) => Want[]; match: (cv: Cv, job: { wants: Want[] }, picks: Record<string, string>, now: number) => { rows: Row[]; score: number }; warn: (want: { text: Two }, line: string) => { id: string; word: string }[] };
type Plan = { gaps: (E: Engine, r: { rows: Row[] }, cv: Cv, mine?: Record<string, string>) => Gap[]; sort: (E: Engine, want: { text: Two }) => string; T: Record<string, unknown> };
const box: Record<string, unknown> = {}; box.window = box;
for (const file of ["engine.js", "plan.js"]) runInNewContext(readFileSync(`client/public/tools/cv-studio/${file}`, "utf8"), box);
const E = box.CvEngine as Engine, G = box.CvPlan as Plan, now = 2026 * 12 + 12;
const AD = "المتطلبات:\n- بكالوريوس هندسة\n- خبرة 12 سنة في المحاسبة\n- نظام SAP\n- شهادة PMP سارية\n- اللغة الألمانية\n- العمل تحت الضغط\n- إدارة المشاريع\n- الإقفال الشهري\n- Power BI\nيفضل:\n- التسويق";
const { cv } = E.sample(), wants = E.wants(AD), match = (picks: Record<string, string> = {}) => E.match(cv, { wants }, picks, now), by = (list: Gap[], text: string) => list.find(gap => gap.want.text[0].includes(text))!;
const strings = (value: unknown): string[] => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : []);

describe("CV Studio: what is missing and one step for it", () => {
  it("has one gap for every need that is not proved, main ones first, and none for a need the person proved", () => {
    const r = match({ "الإقفال الشهري": "p1" }), list = G.gaps(E, r, cv);
    expect(list.map(gap => gap.want.id).sort()).toEqual(r.rows.filter(row => row.kind !== "shown").map(row => row.want.id).sort());
    expect(r.rows.some(row => row.kind === "shown")).toBe(true); expect(list.map(gap => gap.want.must)).toEqual([...list.map(gap => gap.want.must)].sort((a, b) => Number(b) - Number(a)));
    for (const gap of list) { expect(gap.line ?? gap.has, gap.want.text[0]).toBeTruthy(); expect(gap.miss[0] && gap.miss[1], gap.want.text[0]).toBeTruthy(); expect(gap.step ?? gap.ask, gap.want.text[0]).toBeTruthy(); }
  });
  it("knows what kind of thing is asked for, so the step fits it", () => {
    const kinds: [Two, string][] = [[["بكالوريوس هندسة", "BSc in engineering"], "degree"], [["شهادة PMP سارية", "Valid PMP certificate"], "paper"], [["رخصة قيادة", "Driving licence"], "paper"], [["إجادة اللغة الإنجليزية", "Fluent English"], "tongue"], [["Excel", "Excel"], "tool"], [["قيادة فريق", "Leading a team"], "work"], [["القدرة على العمل تحت الضغط", "Work under pressure"], "soft"]];
    for (const [text, kind] of kinds) expect(G.sort(E, { text }), text[0]).toBe(kind);
  });
  it("asks the person when the CV is silent, and the step follows the answer", () => {
    const r = match(), before = by(G.gaps(E, r, cv), "SAP"), yes = by(G.gaps(E, r, cv, { "نظام SAP": "yes" }), "SAP"), no = by(G.gaps(E, r, cv, { "نظام SAP": "no" }), "SAP");
    const pmp = G.gaps(E, r, cv, { "شهادة PMP سارية": "no" });
    if (before.ask) { expect(before.when).toBe("answer"); expect(yes.when).toBe("write"); expect(no.when).toBe("time"); }
    expect(by(pmp, "PMP").when).toBe("time"); expect(by(pmp, "PMP").step![0]).toContain("لا تكتبها قبل أن تحملها");
    const degree = by(G.gaps(E, r, cv), "هندسة"); expect(degree.line).toEqual(cv.studies[0].what); // the qualification they do have stands beside the one asked for
  });
  it("says how much time is missing from the CV's own dates, and never offers to stretch one", () => {
    const years = by(G.gaps(E, match(), cv), "12 سنة"); expect(years.when).toBe("time"); expect(years.has![1]).toBe("The dates of all your jobs add up to 7 years and 8 months"); expect(years.miss[1]).toBe("At least 4 years and 4 months"); expect(years.step![1]).toContain("stretch no date");
  });
  it("puts the line that names a licence beside the need for it, lapsed or not, before a line about the same work", () => {
    const one = { ...cv, jobs: [{ id: "j", title: ["معلمة", ""], at: ["", ""], from: 2021 * 12 + 9, to: null, points: [{ id: "p", t: ["درّست الرياضيات 18 حصة أسبوعياً في 4 فصول.", ""] }] }], studies: [], skills: [], tongues: [], summary: ["", ""], courses: [{ id: "c", what: ["الرخصة المهنية للمعلمين (انتهت في مارس 2025)", ""], at: ["", ""], year: null }] } as unknown as Cv;
    const row = E.match(one, { wants: E.wants("الرخصة المهنية للمعلمين سارية") }, {}, now).rows[0] as unknown as { kind: string; line: { id: string }; warn: { id: string }[][] }; expect([row.kind, row.line.id, row.warn.flat().map(flag => flag.id)]).toEqual(["ask", "c", ["expired"]]);
  });
  // quality, 2026-12-26 (26i): a lapsed membership among the skills was asked «have you worked with it in a job?»
  it("gives a lapsed, unfinished or suspended certificate its own question and step, never the one for a program", () => {
    const listed = (need: string, line: string, mine: Record<string, string> = {}) => { const ar = /[\u0621-\u064a]/.test(line), one = { ...cv, jobs: [], studies: [], courses: [], tongues: [], summary: ["", ""], skills: [{ id: "s", t: ar ? [line, ""] : ["", line] }] } as unknown as Cv; return G.gaps(E, E.match(one, { wants: E.wants(need) }, {}, now), one, mine)[0]; };
    for (const [need, line, ask, no] of [["عضوية الهيئة السعودية للمهندسين", "عضوية الهيئة السعودية للمهندسين (منتهية)", "هل جددتها؟", "لا تكتب «قيد التجديد»"], ["Driving licence", "Driving licence, expired 2024", "Have you renewed it?", "Do not write “renewal in progress”"], ["SOCPA", "SOCPA: passed part 1 of 3", "Have you completed it", "Write only what you have passed"], ["زمالة SOCPA", "زمالة SOCPA، اجتزت الجزء الأول من 3", "هل أكملتها", "اكتب ما اجتزته فقط"], ["شهادة PMP", "دورة PMP قيد الإكمال", "هل اكتملت", "لم تكتمل"], ["رخصة مزاولة المهنة", "رخصة مزاولة المهنة موقوفة", "هل عادت سارية؟", "لا تقدّمها كأنها قائمة"]]) {
      const i = /[\u0621-\u064a]/.test(line) ? 0 : 1, first = listed(need, line), after = listed(need, line, { [need]: "no" }); expect(first.ask![i], line).toContain(ask); expect(first.when, line).toBe("answer"); expect(after.step![i], line).toContain(no); expect(after.when, line).toBe("time");
    }
    for (const line of ["Familiar with AutoCAD", "AutoCAD (beginner)", "أساسيات AutoCAD", "إلمام ببرنامج AutoCAD"]) { const g = listed("AutoCAD", line), i = /[\u0621-\u064a]/.test(line) ? 0 : 1; expect(g.ask, line).toBeNull(); expect(g.step![i], line).toContain(["اترك مستواك كما كتبته", "Leave your level as you wrote it"][i]); } // the line already says the level: no question
    expect(listed("AutoCAD", "AutoCAD").ask![1]).toContain("worked with it");
    expect(listed("Excel", "Excel").ask![1]).toContain("worked with it"); expect(listed("شهادة PMP", "شهادة PMP").ask![0]).toContain("معك الآن وسارية"); // a program is worked with; a certificate is held
  });
  it("NEGATIVE: names no course, provider, price or duration, and an answer here proves nothing and adds nothing to the CV", () => {
    for (const text of strings(G.T)) { expect(text).not.toMatch(/[0-9٠-٩]|أسبوع|شهر|ساعة|ريال|كورسيرا|يوديمي|دروب|\b(?:weeks?|months?|hours?|SAR|Coursera|Udemy|LinkedIn Learning)\b/i); expect(text).not.toMatch(/[—–]/); }
    const was = JSON.stringify(cv), r = match(), score = r.score, all = Object.fromEntries(wants.map(want => [want.text[0], "yes"]));
    G.gaps(E, r, cv, all); expect(JSON.stringify(cv)).toBe(was); expect(match().score).toBe(score); expect(G.gaps(E, match(), cv, all).length).toBe(G.gaps(E, match(), cv).length);
  });
  it("sees a turning word that is joined to «و» or «ف», and leaves plain lines alone", () => {
    const ids = (line: string, need: string) => E.warn({ text: [need, need] }, line).map(flag => flag.id);
    for (const [line, need, id] of [["بعت لنحو 40 عميلاً وساعدت في إعداد تقارير Excel", "Excel", "part"], ["حصلت على الرخصة وانتهت في 2023", "رخصة قيادة", "expired"], ["استقبلت المتقدمين وساهمت في التوظيف", "التوظيف", "part"], ["عملت في المبيعات ولم أعمل في التسويق", "التسويق", "not"]]) expect(ids(line, need), line).toContain(id);
    for (const [line, need] of [["قدت فريقاً من 6 ووزعت العمل عليهم", "قيادة فريق"], ["أعددت العقود والفواتير وغير ذلك من المستندات", "إدارة العقود"], ["وظفت 12 موظفاً ودربتهم", "التوظيف"], ["فاوضت الموردين ووفرت 12% من التكلفة", "التفاوض"]]) expect(ids(line, need), line).toEqual([]);
  });
});
