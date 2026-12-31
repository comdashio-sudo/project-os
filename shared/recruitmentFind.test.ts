import { describe, expect, it } from "vitest";
import "../client/public/tools/recruitment-assistant/find.js";
import "../client/public/tools/recruitment-assistant/take.js";
import "../client/public/tools/recruitment-assistant/engine.js";
import "../client/public/tools/recruitment-assistant/example.js";

// What a CV says about each need: every answer carries its own line, and what is not written is never a "no". Made-up people only.
const F = (globalThis as any).HireFind, T = (globalThis as any).HireTake, X = (globalThis as any).HireExample, NOW = 2026 * 12 + 11;
const cv = (...l: string[]) => F.open(l.map(t => ({ t, page: 1 })), NOW);
const sales = { id: "n1", kind: "years", want: 4, weight: 5, words: ["مبيعات", "sales"] }, has = (kind: string, ...words: string[]) => ({ id: "n2", kind, want: 1, weight: 3, words });
const span = (t: string) => F.spans(t, NOW).map((s: any) => [s.from.a, s.from.b, s.to.a, s.to.b].map(v => `${Math.floor(v / 12)}-${(v % 12) + 1}`).join(" ") + (s.bad ? " bad" : ""));

describe("cv dates", () => {
  it("reads the ways people write them", () => {
    expect(span("محاسب، شركة المثال\tيناير 2021 - حتى الآن")).toEqual(["2021-1 2021-1 2026-12 2026-12"]);
    expect(span("من أبريل ٢٠٢٠ إلى مارس ٢٠٢٢")).toEqual(["2020-4 2020-4 2022-3 2022-3"]);
    expect(span("15/03/2019 - 20/05/2021")).toEqual(["2019-3 2019-3 2021-5 2021-5"]);
    expect(span("Aug 2020 – present")).toEqual(["2020-8 2020-8 2026-12 2026-12"]);
    expect(span("آب 2019 - تشرين الثاني 2021")).toEqual(["2019-8 2019-8 2021-11 2021-11"]);
  });
  it("keeps years without months open at both ends, and names dates that run backwards", () => {
    expect(span("2016 - 2021")).toEqual(["2016-1 2016-12 2021-1 2021-12"]); expect(span("2023 - 2020")).toEqual(["2023-1 2023-12 2020-1 2020-12 bad"]);
    expect(span("ميزانية 2020 و 2021")).toEqual([]); expect(span("0501234567")).toEqual([]); expect(span("بكالوريوس 2019")).toEqual([]);
  });
});

describe("years in a kind of work", () => {
  it("a table with a column for each end, a town between the employer and the dates, and dates written other ways", () => {
    expect(F.look(cv("الخبرات", "المسمى الوظيفي\tالشركة\tمن\tإلى", "مندوب مبيعات\tشركة أ\t2018\t2020", "مشرف مبيعات\tشركة ب\t2020\t2024"), sales).months).toEqual([52, 84]); expect(F.look(cv("الخبرات", "المسمى الوظيفي\tالشركة\tمن\tإلى", "مندوب مبيعات\tشركة أ\t2018\t2020"), sales).lines).toEqual([2]);
    const town = F.look(cv("Work History", "Sales Manager", "ABC Trading", "Riyadh, KSA", "Jan 2020 to Present", "• Led a team"), sales); expect([town.state, town.months, town.lines]).toEqual(["found", [84, 84], [1, 2, 3, 4]]);
    const y = (a: string, b: string) => [`${a}-1 ${a}-12 ${b}-1 ${b}-12`]; for (const t of ["عام 2018 إلى عام 2020", "2018 ← 2020", "Q1 2018 - Q3 2020", "2018-20"]) expect(span(t), t).toEqual(y("2018", "2020"));
    expect(span("03-2019 / 05-2021")).toEqual(["2019-3 2019-3 2021-5 2021-5"]); expect(span("من 01-02-2018 الى 30-06-2020")).toEqual(["2018-2 2018-2 2020-6 2020-6"]); expect(span("2018 – الوقت الحالي")).toEqual(["2018-1 2018-12 2026-12 2026-12"]); expect(span("2019-05 to 2020-06")).toEqual(["2019-5 2019-5 2020-6 2020-6"]);
  });
  it("volunteering and helping someone who does the work are asked about, never added", () => {
    for (const t of ["Assistant to the Sales Manager, ABC\tJan 2018 - Dec 2023", "متطوع مبيعات خيرية، جمعية البر\tيناير 2015 - ديسمبر 2020", "Pre-Sales Engineer, ABC\tJan 2020 - Dec 2023"]) { const o = F.look(cv("الخبرات", t), sales); expect([o.state, o.why, o.months], t).toEqual(["unclear", "helps", [0, 0]]); expect(F.look(cv("الخبرات", t), sales, { jobs: { 0: true } }).state, t).not.toBe("unclear"); }
  });
  it("a thing not finished, not valid any more or marked low is never taken as held", () => {
    const say = (w: string, l: string) => { const o = F.look(cv("سالم أحمد العتيبي", "المهارات", l), has("word", w)); return [o.state, o.why || ""]; };
    expect([["PMP", "PMP expected June 2027"], ["PMP", "PMP (expired 2022)"], ["CMA", "CMA part 1 passed"], ["Excel", "Excel: 2/5"], ["Excel", "Excel ★★☆☆☆"], ["بكالوريوس", "طالب بكالوريوس سنة ثالثة"], ["بكالوريوس", "بكالوريوس محاسبة (لم يكتمل)"]].map(([w, l]) => say(w, l))).toEqual([["unclear", "hope"], ["unclear", "not"], ["unclear", "hope"], ["unclear", "weak"], ["unclear", "weak"], ["unclear", "hope"], ["unclear", "hope"]]);
    expect([["Excel", "Excel: 4/5"], ["Excel", "Excel ★★★★☆"], ["PMP", "PMP® certified, 2021"], ["Excel", "Raised sales 30% with weekly Excel reports"]].map(([w, l]) => say(w, l)[0])).toEqual(["found", "found", "found", "found"]);
  });
  it("adds only the jobs whose title says so, a shared month once", () => {
    const c = cv("الخبرة العملية", "مشرف مبيعات، شركة المثال\tيناير 2022 - ديسمبر 2024", "• متابعة الفريق", "مندوب مبيعات، مؤسسة العينة\tيناير 2021 - يونيو 2022", "أمين مستودع، شركة النموذج\tيناير 2015 - ديسمبر 2020"), o = F.look(c, sales);
    expect(o.months).toEqual([48, 48]); expect(o.state).toBe("found"); expect(o.lines).toEqual([1, 3]); expect(o.rows.map((r: any) => r.counts)).toEqual([true, true, false]);
  });
  it("does not take a duty, or a duty that stands above the next job, for a title", () => {
    const o = F.look(cv("الخبرة", "منسق مشتريات، شركة المثال\tيناير 2015 - حتى الآن", "• أعمل مع مدير المبيعات"), sales); expect([o.state, o.why, o.lines]).toEqual(["unclear", "duty", [2]]);
    const c = cv("الخبرة", "محاسب، شركة المثال", "2020 - 2022", "خفض مرتجعات المبيعات", "منسق مشاريع، مجموعة العينة", "2015 - 2019"); expect(c.jobs[1].names).toEqual([4, 5]);
  });
  it("finds a title that stands above its employer", () => {
    const o = F.look(cv("Experience", "Sales Manager", "Sample Foods Company", "2016 - 2021"), sales); expect(o.lines).toEqual([1, 2, 3]); expect(o.months).toEqual([50, 72]); expect(o.state).toBe("found");
  });
  it("learns from the first job where the titles stand, so a plain duty is never read as one", () => {
    const c = cv("Work experience", "January 2025 - now", "Math Teacher, Trial Group", "Managed a budget of 250,000", "June 2024 - November 2024", "Senior Sales Executive, Model Hospital"), o = F.look(c, sales);
    expect(c.jobs.map((j: any) => j.names)).toEqual([[1, 2], [4, 5]]); expect(o).toMatchObject({ state: "less", months: [6, 6], lines: [4, 5] });
  });
  it("reads a date that touches the employer's name, and never takes a duty for the job's name", () => {
    expect(span("مدير فرع، مركز الرعاية الأولسبتمبر 2023 - حتى الآن")).toEqual(["2023-9 2023-9 2026-12 2026-12"]); expect(span("Accountant, First Care CenterJuly 2024 - present")).toEqual(["2024-7 2024-7 2026-12 2026-12"]);
    const c = cv("Experience", "Sales Manager, Sample Ltd", "October 2023 - present", "Accountant, Example Trading Co.", "October 2022 - March 2023", "Handled sales reports"); expect(c.jobs.map((j: any) => j.names)).toEqual([[1, 2], [3, 4]]);
    expect(cv("الخبرة", "محاسب أول، مركز العينة\tأكتوبر 2024 - حتى الآن", "تقارير مبيعات الفرع").jobs[0].names).toEqual([1]);
    expect(cv("الخبرة", "محاسب، شركة المثال\t2020 - 2022", "• مشروع 2019 - 2021 في الدمام").jobs).toHaveLength(1);
  });
  it("leaves to the person what the dates can't settle", () => {
    expect(F.look(cv("الخبرة", "مدير مبيعات، شركة المثال\t2017 - 2021"), sales)).toMatchObject({ state: "unclear", why: "years", months: [38, 60] });
    expect(F.look(cv("الخبرة", "مدير مبيعات، شركة المثال\t2023 - 2020"), sales)).toMatchObject({ state: "unclear", why: "dates" });
    expect(F.look(cv("نبذة", "خبرة 7 سنوات في المبيعات"), sales)).toMatchObject({ state: "unclear", why: "says", lines: [1] });
  });
  it("does not count years of study as work, and counts a job the person picks", () => {
    const c = cv("الخبرة", "محاسب، شركة المثال\tيناير 2020 - ديسمبر 2024", "المؤهلات", "بكالوريوس إدارة مبيعات، جامعة العينة\t2010 - 2014");
    expect(c.jobs).toHaveLength(1); expect(F.look(c, sales).state).toBe("none"); expect(F.look(c, sales, { jobs: { 0: true } })).toMatchObject({ state: "found", months: [60, 60] });
  });
});

describe("a word, a language, a city", () => {
  it("quotes the line, and asks when the line denies, wishes or is weak", () => {
    const c = cv("سالم المثال", "الرياض | a@example.com", "المهارات", "إكسل متقدم، لا أجيد SAP", "أرغب في تعلم Power BI", "اللغات", "الإنجليزية: مبتدئ");
    expect(F.look(c, has("word", "Excel", "إكسل")).why).toBe("not"); expect(F.look(c, has("word", "Power BI")).why).toBe("hope"); expect(F.look(c, has("tongue", "الإنجليزية"))).toMatchObject({ state: "unclear", why: "weak", lines: [6] });
    expect(F.look(c, has("word", "AutoCAD"))).toMatchObject({ state: "none", lines: [] }); expect(F.worth(has("word", "x"), { state: "none" })).toBeUndefined();
  });
  it("takes a city from where they live only", () => {
    expect(F.look(cv("سالم المثال", "الرياض | a@example.com", "الخبرة", "محاسب"), has("city", "الرياض")).state).toBe("found");
    expect(F.look(cv("سالم المثال", "جدة", "الخبرة", "محاسب، فرع الرياض"), has("city", "الرياض"))).toMatchObject({ state: "unclear", why: "place" });
  });
  it("matches whole words, with the prefixes of Arabic", () => {
    expect(F.holds("خبرة في المبيعات والتسويق", "مبيعات")).toBe(true); expect(F.holds("Excellent results", "Excel")).toBe(false); expect(F.holds("ربط الأنظمة", "نظام")).toBe(false);
  });
});

describe("fair to the person", () => {
  it("refuses a need about who someone is", () => { for (const t of ["أنثى", "سعودي الجنسية", "العمر أقل من 30", "single", "good looking"]) expect(F.barred(t)).toBe(true); for (const t of ["إدارة", "management", "SAP", "ذكاء الأعمال"]) expect(F.barred(t)).toBe(false); });
  it("covers the name, the contacts and what is private", () => {
    const c = cv("سالم المثال", "جدة | a@example.com | 0500000001", "الجنسية: مثال", "المهارات", "Excel"); const s = c.lines.map((l: any) => F.cover(c, l.i, "×")); expect(s).toEqual(["×", "جدة | × | ×", "×", "المهارات", "Excel"]);
  });
  it("notices one person in two files", () => { const a = { cv: cv("سالم المثال", "a@example.com | 0500000001") }, b = { cv: cv("Salem", "+966 50 000 0001") }, c = { cv: cv("نورة المثال", "0500000002") }; expect(F.twins([a, b, c])).toEqual([[0, 1]]); });
});

describe("the example and Word files", () => {
  it("reads the example alike in both languages, every answer with a line", () => {
    const states = [false, true].map(en => X.files(en).filter((f: any) => f.lines).map((f: any) => { const c = F.open(f.lines, X.now); return X.job(en).needs.map((n: any) => { const o = F.look(c, n); if (o.state !== "none") expect(o.lines.length).toBeGreaterThan(0); return o.state; }); }));
    expect(states[0]).toEqual(states[1]); expect(states[0][2][0]).toBe("unclear");
  });
  it("reads a Word body: a table's row on one line, hidden and deleted writing left out", () => {
    const p = (t: string, r = "") => `<w:p><w:r><w:rPr>${r}</w:rPr><w:t>${t}</w:t></w:r></w:p>`;
    expect(T.paragraphs(`<w:body>${p("أحمد")}<w:tbl><w:tr><w:tc>${p("محاسب &amp; مدقق")}</w:tc><w:tc>${p("2019 - 2021")}</w:tc></w:tr></w:tbl>${p("مخفي", "<w:vanish/>")}<w:del w:id="1">${p("محذوف")}</w:del>${p("SAP")}</w:body>`)).toEqual(["أحمد", "محاسب & مدقق\t2019 - 2021", "SAP"]);
  });
  it("loses nothing beside or inside a Word text box, and knows when something was lost", () => {
    const p = (t: string) => `<w:p>${t}</w:p>`, r = (t: string) => `<w:r><w:t>${t}</w:t></w:r>`, inside = `<w:txbxContent>${["المهارات", "Excel"].map(t => p(r(t))).join("")}</w:txbxContent>`;
    const xml = `<w:body>${p(r("محاسب عام") + `<w:r><mc:AlternateContent><mc:Choice>${inside}</mc:Choice><mc:Fallback>${inside}</mc:Fallback></mc:AlternateContent></w:r>` + r(" في الرياض"))}${p(r("SAP"))}</w:body>`;
    expect(T.paragraphs(xml)).toEqual(["محاسب عام في الرياض", "المهارات", "Excel", "SAP"]); expect(T.whole(xml, T.paragraphs(xml))).toBe(true); expect(T.whole(xml, ["SAP"])).toBe(false);
  });
});

describe("shapes people really write", () => {
  const acc = { id: "n1", kind: "years", want: 4, weight: 5, words: ["محاسب", "accountant"] };
  it("reads Hijri years and '19", () => {
    expect(span("محاسب، شركة أفق | 1441 - 1444 هـ")).toEqual(["2019-9 2020-8 2022-7 2023-7"]); expect(span("Auditor Sep '19 - Aug '22")).toEqual(["2019-9 2019-9 2022-8 2022-8"]);
    expect(span("Nurse, Example Clinic, Mar 19 - Apr 21")).toEqual(["2019-3 2019-3 2021-4 2021-4"]); expect(span("Cashier 03/19 – 04/21")).toEqual(["2019-3 2019-3 2021-4 2021-4"]); expect(span("محاسب يناير 18 - مارس 20")).toEqual(["2018-1 2018-1 2020-3 2020-3"]); expect(span("Teacher Sep 98 - Jun 04")).toEqual(["1998-9 1998-9 2004-6 2004-6"]);
    expect(span("Driver Jan 20 to present").length).toBe(1); expect(span("Course Mar 19 - Mar 21, 2020").every(x => !x.startsWith("2019"))).toBe(true); expect(span("Score 10/12 - 11/12")).toEqual([]);
    expect(span("مبيعات 1400 - 1450")).toEqual([]);
  });
  it("finds a labelled title, and one alone above «employer, dates»", () => {
    const c = cv("Position: Chief Accountant", "Company: Rose Co.", "Period: 01.2020 - 06.2026", "Position: Clerk", "Company: Rose Co.", "Period: 05.2015 - 12.2019"), o = F.look(c, acc); expect(o.months).toEqual([78, 78]); expect(o.lines).toEqual([0, 1, 2]);
    const d = cv("Experience", "Accountant", "Big Books LLP Sep 2019 - Aug 2022", "Office Manager", "Home Foods Sept 2022 to date"); expect(d.jobs.map((j: any) => j.names)).toEqual([[1, 2], [3, 4]]);
  });
  it("training is shown and asked about, never counted by itself", () => {
    const o = F.look(cv("الخبرات", "محاسب، شركة المثال يناير 2023 - ديسمبر 2025", "متدرب محاسبة، مكتب العينة يناير 2021 - ديسمبر 2022"), acc); expect([o.months, o.state, o.why]).toEqual([[36, 36], "unclear", "train"]);
  });
  it("never says «less» while a job of this kind stands unread", () => {
    const o = F.look(cv("الخبرات", "محاسب، شركة المثال يناير 2025 - ديسمبر 2025", "محاسب، مكتب العينة من 19 حتى 24"), acc); expect([o.state, o.why, o.lines]).toEqual(["unclear", "nodate", [2]]);
  });
  it("a certificate not finished and a beginner's level are asked about", () => {
    expect(F.look(cv("Certifications", "SOCPA (in progress), CMA part 1"), has("word", "SOCPA")).why).toBe("hope");
    const c = cv("اسم تجريبي", "المهارات", "إكسل متقدم، SAP (مبتدئ)"); expect([F.look(c, has("word", "SAP")).state, F.look(c, has("word", "إكسل")).state]).toEqual(["unclear", "found"]);
  });
});
