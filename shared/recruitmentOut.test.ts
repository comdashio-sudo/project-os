import { describe, expect, it } from "vitest";
import "../client/public/tools/feasibility-builder/office.js";
import "../client/public/tools/feasibility-builder/study.js";
import "../client/public/tools/recruitment-assistant/engine.js";
import "../client/public/tools/recruitment-assistant/find.js";
import "../client/public/tools/recruitment-assistant/store.js";
import "../client/public/tools/recruitment-assistant/out.js";
import "../client/public/tools/recruitment-assistant/example.js";
import { STAGES } from "./storeStages";

// What leaves the page: an interview sheet for each person on the shortlist, and a book of everyone whose totals are formulas. Made-up people only.
const G = globalThis as any, W = G.HireOut, F = G.HireFind, S = G.HireStore, text = (b: Uint8Array) => new TextDecoder().decode(b);
const need = (o: object) => ({ name: "Excel", kind: "word", want: 1, wantText: "مذكور", weight: 3, must: false, words: ["Excel"], ...o });
const cell = (o: object) => ({ state: "found", own: false, value: true, st: "مذكور", read: "", quotes: [{ t: "• تقارير أسبوعية في Excel", at: "صفحة 1، السطر 4" }], ...o });
const person = (o: object) => ({ rank: 1, label: "المتقدم 1", name: "سلمى المثال", mail: "s@example.com", tel: "0500000001", file: "a.pdf", listed: true, hand: false, score: 1, below: 0, cells: [cell({})], ...o });
const work = (o: object) => ({ lang: "ar", note: "", job: "محاسب", day: "28 ديسمبر 2026", needs: [need({})], unread: [], people: [person({})], ...o });
const plain = (b: Uint8Array) => { const t = text(b), at = t.indexOf("<w:document"); return t.slice(at).replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "").replace(/[\u200e\u200f]/g, ""); };

describe("interview sheets", () => {
  it("holds only the people on the shortlist, each with their own proof", () => {
    const t = plain(W.word(work({ people: [person({}), person({ label: "المتقدم 2", name: "", listed: false, mail: "other@example.com" })] })));
    expect(t).toContain("سلمى المثال"); expect(t).toContain("تقارير أسبوعية في Excel (صفحة 1، السطر 4)"); expect(t).not.toContain("المتقدم 2"); expect(t).not.toContain("other@example.com");
  });
  it("asks about what is not written and never calls it a no", () => {
    const none = cell({ state: "none", value: undefined, quotes: [], st: "غير مكتوب، اسأله" });
    expect(W.question(need({}), none, true)).toContain("لا تذكر «Excel»"); expect(W.question(need({ name: "Driving licence" }), none, false)).toContain("may we see the document");
    expect(W.question(need({ kind: "years", name: "المبيعات", wantText: "4 سنوات فأكثر" }), cell({ state: "less", read: "سنتان", quotes: [{ t: "بائع\t2022 - 2024", at: "" }] }), true)).toContain("تجمع سنتان، والمطلوب 4 سنوات فأكثر");
    expect(W.question(need({ kind: "years" }), cell({ state: "unclear", why: "years", quotes: [{ t: "محاسب\t2020 - 2023", at: "" }] }), true)).toContain("في أي شهر بدأ");
  });
  it("gives every kind of need and every state a whole question in both languages", () => {
    for (const ar of [true, false]) for (const kind of ["years", "word", "tongue", "city"]) for (const name of ["Excel", "رخصة قيادة", "بكالوريوس"]) for (const [state, why] of [["found"], ["less"], ["none"], ["no"], ["unclear", "years"], ["unclear", "dates"], ["unclear", "nodate"], ["unclear", "duty"], ["unclear", "says"], ["unclear", "not"], ["unclear", "hope"], ["unclear", "weak"], ["unclear", "place"]]) for (const quotes of [[], [{ t: "سطر", at: "" }]]) {
      const q = W.question(need({ kind, name }), cell({ state, why, quotes, read: "سنة" }), ar); expect(q).not.toMatch(/undefined|null|«»|“”/); expect(q).toMatch(/[.؟?]$/);
    }
  });
});

describe("the book", () => {
  it("writes totals and the order as formulas over the weights, and names what was not read", () => {
    const t = text(W.book(work({ needs: [need({}), need({ kind: "years", name: "محاسب", want: 3, must: true })], people: [person({ cells: [cell({}), cell({ value: 47 / 12, state: "found" })] })], unread: [{ file: "صورة.pdf", why: "صورة" }] })));
    expect(t).toContain("SUMPRODUCT("); expect(t).toContain("MIN(1,F8/F$6)"); expect(t).toContain("IF(E8=&quot;نعم&quot;,1,0)*E$5"); expect(t).toContain("صورة.pdf"); expect(t).not.toMatch(/undefined|NaN/);
  });
  it("keeps the name of anyone off the shortlist out of it", () => { expect(text(W.book(work({ people: [person({ listed: false, name: "" })] })))).not.toContain("سلمى المثال"); });
});

describe("around them", () => {
  it("finds how to reach a person, and takes no date or identity number for a mobile", () => {
    const c = F.open(["سلمى المثال", "الرياض | salma@example.com | +966 50 000 0001", "رقم الهوية: 1000000008"].map(t => ({ t, page: 1 })), 24323); expect(F.reach(c)).toEqual({ mail: "salma@example.com", tel: "+966 50 000 0001" });
    expect(F.reach(F.open([{ t: "رقم الهوية: 1000000008", page: 1 }, { t: "01/2019 - 05/2021", page: 1 }], 24323))).toEqual({ mail: "", tel: "" }); expect(F.reach(F.open([], 24323))).toEqual({ mail: "", tel: "" });
  });
  it("throws away work left for thirty days", () => { const d = 864e5; expect(S.fresh({ v: 1, at: 0 }, 29 * d)).toBe(true); expect(S.fresh({ v: 1, at: 0 }, 30 * d)).toBe(false); expect(S.fresh(null, 0)).toBe(false); expect(S.fresh({ at: 0 }, 0)).toBe(false); });
});

describe("the store's picture", () => {
  it("shows the three first places of the page's own example, in both languages", () => {
    const X = G.HireExample, E = G.HireEngine;
    for (const en of [false, true]) {
      const needs = X.job(en).needs, people = X.files(en).filter((f: any) => f.lines).map((f: any, i: number) => { const cv = F.open(f.lines, X.now), has: any = {}; for (const n of needs) { const v = F.worth(n, F.look(cv, n)); if (v !== undefined) has[n.id] = v; } return { id: String(i + 1), pay: 0, start: 0, has }; });
      const top = E.rank({ needs: needs.map((n: any) => ({ ...n, kind: n.kind === "years" ? "years" : "yes" })) }, people).slice(0, 3), bars = STAGES.RECRUITMENT_ASSISTANT.bars!;
      expect(bars.map(b => [b.label.en, b.value])).toEqual(top.map((x: any) => [`Applicant ${x.id}`, Math.round(x.score * 100)])); expect(top[1].ask).toEqual(["n5"]);
    }
  });
});
