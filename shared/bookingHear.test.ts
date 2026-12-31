// A customer's message read into a booking request (client/public/tools/booking-agent/hear.js): what is said is filled in, what fits two readings is asked, nothing is guessed in silence.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the tool is a plain browser script; the shapes are written at the head of hear.js
type Any = any;
const scope: Record<string, Any> = { WeakMap, Date, JSON, Math, console };
for (const file of ["engine", "diary", "hear"]) runInNewContext(readFileSync(new URL(`../client/public/tools/booking-agent/${file}.js`, import.meta.url), "utf8"), scope);
const M = scope.BookingDiary, now = { date: "2026-12-31", min: 600 }; // a Thursday, ten in the morning
const T = M.blank("Example Salon"); for (let d = 0; d < 7; d++) T.hours[d] = [[600, 1320]];
const S: Record<string, string> = {}; for (const [k, name, min] of [["cut", "قص شعر", 45], ["kids", "قص أطفال", 30], ["color", "صبغة", 120], ["beard", "لحية", 20], ["skin", "تنظيف بشرة", 60], ["nails", "مناكير", 45]] as const) S[k] = M.addService(T, name, min, 10, 90).id;
M.addStaff(T, "نورة\nسارة"); const [noura, sara] = T.staff.map((x: Any) => x.id);
const hear = (text: string, at: Any = now, who?: string) => scope.BookingHear(T, text, at, who);
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** One line for a reading: services, day, time, then the questions left. */
const line = (text: string) => { const r = hear(text), name = (id: string) => Object.keys(S).find(k => S[k] === id); return [r.act === "new" ? "" : r.act, r.svc.map(name).join("+"), r.date ?? "", r.part === "exact" ? clock(r.exact) : r.part === "range" ? r.range.map(clock).join("-") : r.part === "any" ? "" : r.part, r.unsure.map((u: Any) => u.k).join(",")].filter(Boolean).join(" "); };

describe("a message that says it all", () => {
  it("reads the service, the day, the time, the name and the number", () => {
    const r = hear("السلام عليكم، ابي موعد قص شعر بكرة الساعة ٥ العصر مع نورة، معك أحمد 0551234567");
    expect([r.act, [...r.svc], r.date, r.part, r.exact, r.staff, r.name, r.phone, r.unsure.length]).toEqual(["new", [S.cut], "2027-01-01", "exact", 1020, noura, "أحمد", "0551234567", 0]);
    const e = hear("Hi, can I book a haircut tomorrow at 5pm? This is John Smith +966 55 123 4567"); expect([[...e.svc], e.date, e.exact, e.name, e.phone, e.lang]).toEqual([[S.cut], "2027-01-01", 1020, "John Smith", "+966551234567", "en"]);
  });
  it("every service, day and hour, said in several ways, is read as said", () => {
    const svc: [string, string][] = [["قص شعر", "cut"], ["صبغة", "color"], ["أصبغ شعري", "color"], ["قص لحية", "beard"], ["بشرة", "skin"], ["مناكير", "nails"], ["قص أطفال", "kids"], ["haircut", "cut"], ["beard trim", "beard"], ["facial", "skin"]];
    const days: [string, string][] = [["بكرة", "2027-01-01"], ["بعد بكرة", "2027-01-02"], ["السبت", "2027-01-02"], ["يوم الأحد", "2027-01-03"], ["الاثنين", "2027-01-04"], ["الثلاثاء", "2027-01-05"], ["يوم الأربعاء", "2027-01-06"], ["5 يناير", "2027-01-05"], ["5/1", "2027-01-05"], ["tomorrow", "2027-01-01"], ["on Monday", "2027-01-04"], ["January 9", "2027-01-09"]];
    const times: [string, number][] = [["الساعة 5", 1020], ["الساعة ٥ ونص", 1050], ["الساعة 6 إلا ربع", 1065], ["5:15 مساء", 1035], ["الساعة خمس العصر", 1020], ["الساعة 11 الصبح", 660], ["٩ بالليل", 1260], ["at 5pm", 1020], ["at 4:30", 990], ["at half past six", 1110], ["11 am", 660]];
    let n = 0; const wrong: string[] = [];
    for (const [s, k] of svc) for (const [d, iso] of days) for (const [t, m] of times) for (const text of [`ابي ${s} ${d} ${t}`, `${d} ${t} ${s} لو سمحت`, `${s}, ${t}, ${d}`]) { const r = hear(text); n++; if (r.svc.join() !== S[k] || r.date !== iso || r.exact !== m || r.unsure.length) wrong.push(`${text} → ${line(text)}`); }
    expect(n).toBe(3960); expect(wrong.slice(0, 5)).toEqual([]);
  });
});

describe("what is not clear is asked", () => {
  it.each([
    ["قص شعر يوم الخميس الساعة 7", "cut 2026-12-31 19:00 date"], // today is Thursday: this one or the next
    ["موعد قص السبت 3 يناير الساعة 5", "cut 2027-01-03 17:00 date"], // the third is a Sunday
    ["قص شعر بكرة ٤ أو ٥ العصر", "cut 2027-01-01 16:00"],
    ["الاحد او الاثنين العصر بشرة", "skin 2027-01-03 p2 date"],
    ["قص لحية السبت 9", "beard 2027-01-02 number"], // the ninth is a Saturday too
    ["قص لبنتي بكرة الساعة 4", "2027-01-01 16:00 svc"],
    ["أنا وأختي نبي مناكير السبت الساعة 5", "nails 2027-01-02 17:00 people"],
    ["عندكم مكياج؟ السبت 4 العصر", "2027-01-02 16:00 nosvc"],
    ["يوم 15 رجب الساعة 5 صبغة", "color 17:00 hijri"],
    ["ليلة السبت الساعة 8 قص", "cut 2027-01-02 20:00 date"],
    ["ابي السبت بس مو الصبح، صبغة", "color 2027-01-02 negative"],
    ["Next Saturday at half past four for a facial", "skin 2027-01-02 16:30 date"],
    ["color on 1/5 at 3", "color 2027-05-01 15:00 date"], // the fifth of January, or the first of May
  ])("%s", (text, want) => { expect(line(text)).toBe(want); });
  it("a name that is nobody on the team is asked about, and a relative's name is not taken for the team", () => {
    expect(hear("صبغة مع عبير الاثنين 4 العصر").unsure[0]).toMatchObject({ k: "staff", word: "عبير" }); expect(hear("موعد لزوجتي سارة الاثنين 4 العصر صبغة").staff).toBeNull(); expect(hear("صبغة مع سارة الاثنين 4 العصر").staff).toBe(sara); expect(hear("معك نورة، ابي صبغة بكرة")).toMatchObject({ staff: null, name: "نورة" });
  });
});

describe("times that are not one minute", () => {
  it.each([
    ["من 4 الى 6 العصر يوم الاحد مناكير", "nails 2027-01-03 16:00-18:00"], ["بين 4 و 6 يوم الاثنين صبغة", "color 2027-01-04 16:00-18:00"], ["ابي موعد 4-6 الاحد مناكير", "nails 2027-01-03 16:00-18:00"],
    ["قص الاحد من بعد 7", "cut 2027-01-03 19:00-36:00"], ["before 6 on Monday, haircut", "cut 2027-01-04 00:00-18:00"], ["haircut on Saturday after 5 please, I am Omar", "cut 2027-01-02 17:00-36:00"], ["حوالي الساعة 5 بكرة لحية", "beard 2027-01-01 16:30-17:30"], ["قص بكرة العصر", "cut 2027-01-01 p2"], ["مساء الخير، قص بكرة الصبح", "cut 2027-01-01 p0"],
  ])("%s", (text, want) => { expect(line(text)).toBe(want); });
  it("a prayer time is a usual hour, and says that it is", () => { expect(hear("صبغة السبت بعد المغرب").loose).toBe("maghrib"); expect(hear("صبغة السبت بعد المغرب").range[0]).toBe(1065); expect(hear("صبغة 5/7 بعد المغرب").range[0]).toBe(1140); });
});

describe("messages that do not ask for a new visit", () => {
  it.each([
    ["ابي الغي موعدي بكره", "cancel 2027-01-01"], ["عندي موعد بكرة الساعة 5 بس ما اقدر اجي", "cancel 2027-01-01 17:00"], ["please cancel my booking for tomorrow", "cancel 2027-01-01"],
    ["أبي أغير موعدي من الخميس إلى السبت الساعة 6", "move 2027-01-02 18:00"], ["ما اقدر اجي بكرة، خلوها السبت", "move 2027-01-02"], ["Can we move my appointment from Sunday to Monday at 4?", "move 2027-01-04 16:00"], ["موعدي السبت الساعة 5 ابي اقدمه للساعة 3", "move 2027-01-02 15:00"],
    ["ابي تغيير لون شعري السبت ٦ مساء", "color 2027-01-02 18:00"], ["الموعد حق بكرة الساعة 4 تمام؟", "about 2027-01-01 16:00"], ["شكرا وصلت", "none"],
  ])("%s", (text, want) => { expect(line(text)).toBe(want); });
  it("a question about price, hours or the place is marked as one", () => { expect([...hear("بكم الصبغة؟ وتفتحون الجمعة؟ ووين موقعكم").asks]).toEqual(["price", "open", "where"]); expect([...hear("How much is a facial?").asks]).toEqual(["price"]); });
});

describe("the customer's own days and hours, and more than one visit", () => {
  it.each([
    ["عندي مناسبة السبت ابغى صبغة الجمعة الساعة 4", "color 2027-01-01 16:00"], ["قص اليوم الساعة 5 لاني مسافر بكرة", "cut 2026-12-31 17:00"], ["haircut tomorrow, I finish work at 5", "cut 2027-01-01 17:00-36:00"], ["دوامي يخلص ٥ ابي قص بكرة", "cut 2027-01-01 17:00-36:00"],
    ["قص شعر الاحد ٦ إلا عشر", "cut 2027-01-03 17:50"], ["مناكير السبت بين المغرب والعشا", "nails 2027-01-02 17:45-19:30"], ["مناكير نفس اليوم الاثنين الساعة 5", "nails 2027-01-04 17:00"],
    ["كنسلي موعد السبت وحطيني الاحد الساعة ٤", "move 2027-01-03 16:00"],
  ])("%s", (text, want) => { expect(line(text)).toBe(want); });
  it("a wedding on Saturday is not the day of the visit until the owner says so", () => { expect(hear("عندي زواج السبت ابي صبغة").unsure).toMatchObject([{ k: "date", of: ["2027-01-01", "2027-01-02"] }]); });
  it("«the 10th or the 11th» is two days, not a day and an hour", () => { const r = hear("صبغة يوم 10 او 11"); expect(r.part).toBe("any"); expect(r.unsure).toMatchObject([{ k: "date", of: ["2027-01-10", "2027-01-11"] }]); });
  it("two services on two days: the first is read, the words of the second are given back", () => { const r = hear("قص السبت الساعة ٤ وصبغة الأحد الساعة ٥"); expect(line("قص السبت الساعة ٤ وصبغة الأحد الساعة ٥")).toContain("cut 2027-01-02 16:00"); expect(r.unsure).toMatchObject([{ k: "visits" }]); expect(r.unsure[0].word).toBe("وصبغة الأحد الساعة 5"); });
  it("a change from one service to another is said, not added up", () => { const r = hear("أبغى أغير الخدمة من قص إلى صبغة"); expect(r.act).toBe("move"); expect(r.unsure).toMatchObject([{ k: "swap" }]); expect(r.svc).toHaveLength(1); });
  it("«its Lina» is a name, «its Sunday» is not", () => { expect(hear("hi its Lina, haircut Sunday 5pm").name).toBe("Lina"); expect(hear("its Sunday, I'm off at 5").name).toBe(""); });
});

// quality's unseen week for a men's barber, 31 Dec 2026: what it missed then
describe("a barber who sells cut, beard, and the two together", () => {
  const B = M.blank("Example Barber"); for (let d = 0; d < 7; d++) B.hours[d] = [[840, 1380]];
  const P: Record<string, string> = {}; for (const [k, name] of [["cut", "قص شعر"], ["beard", "حلاقة ذقن"], ["both", "قص + ذقن"], ["kids", "قص أطفال"], ["color", "صبغة"], ["skin", "تنظيف بشرة"]] as const) P[k] = M.addService(B, name, 30, 5, 50).id;
  M.addStaff(B, "أبو فهد\nسامي\nKarim"); const who = Object.fromEntries(B.staff.map((x: Any) => [x.id, x.name])), at = { date: "2027-01-03", min: 860 };
  const say = (text: string, now: Any = at) => { const r = scope.BookingHear(B, text, now), name = (id: string) => Object.keys(P).find(k => P[k] === id); return [r.svc.map(name).join("+"), r.staff ? who[r.staff] : "", ...r.unsure.map((u: Any) => u.k + ":" + u.of.map((x: string) => name(x) ?? who[x] ?? x).join("/"))].filter(Boolean).join(" "); };
  it.each([
    ["قص بكرة الساعة 9 بالليل", "cut"], ["قص وذقن بكرا الساعه 6 المغرب مع ابو فهد", "both أبو فهد"], ["beard trim tomorrow at 7pm", "beard"], ["haircut + beard tomorrow at 9:30 pm with Sami", "both سامي"], ["تنظيف بشره بكرة ٨ بالليل مع كريم", "skin Karim"],
    ["cut with kareem tomorrow at 8pm", "cut Karim"], ["cut and beard with Abu Fahd tomorrow at 8pm", "both أبو فهد"], ["احلق شعري ودقني بكرة ٩ بالليل", "both"], ["قص ذقن بكرة ٩ بالليل", "beard"], ["قص اطفال بكرة ٨ بالليل", "kids"],
    ["قص اطفال لولدي 15 سنه بكرة ٨ بالليل", "staffless svc:cut/kids"], ["قص لولدي عمره 8 سنين بكرة ٨ بالليل", "kids"], ["cut with Sam tomorrow at 8pm", "cut staff:سامي/أبو فهد/Karim"], ["move my beard trim to Tuesday same time", "beard"],
  ])("%s", (text, want) => { expect(say(text)).toBe(want.replace("staffless ", "")); });
  it("«النهارده», «الحين», a slip of one letter", () => {
    const r = scope.BookingHear(B, "عايز احجز قص النهارده بعد الماغرب", at); expect([r.date, r.range[0], r.unsure.length]).toEqual(["2027-01-03", 1065, 0]);
    const n = scope.BookingHear(B, "عندكم مكان الحين؟", { date: "2027-01-07", min: 1358 }); expect([n.date, [...n.range]]).toEqual(["2027-01-07", [1360, 1478]]);
    expect(scope.BookingHear(B, "في الجامعة بكرة", at).date).toBe("2027-01-04");
  });
  it("a Hijri date is read by the Umm al-Qura calendar, and asked about where the day does not agree", () => {
    expect(scope.BookingHear(B, "قص يوم ١ رمضان الساعة ٩ مساء", at)).toMatchObject({ date: "2027-02-08", hijri: true, unsure: [] });
    expect(scope.BookingHear(B, "قص بكره ٢٣ جماد الآخر الساعه ٩ مساء", { date: "2027-01-08", min: 1110 }).unsure).toMatchObject([{ k: "hijri", off: "2027-01-09" }]);
  });
  it("how long is not how much, and every week is said", () => { expect([...scope.BookingHear(B, "كم ياخذ الصبغة وقت؟", at).asks]).toEqual(["long"]); expect([...scope.BookingHear(B, "كم الصبغة؟", at).asks]).toEqual(["price"]); expect(say("قص كل خميس الساعة 9 مساء")).toBe("cut weekly:"); expect(say("قص لثلاث اشخاص بكرة الساعة 6")).toBe("cut people:"); });
});

// quality's second unseen week, a dental clinic
describe("a clinic with two doctors", () => {
  const C = M.blank("Example Clinic"); for (let d = 0; d < 7; d++) C.hours[d] = [[540, 1260]]; const fill = M.addService(C, "حشوة", 45, 5, 300).id, exam = M.addService(C, "كشف", 20, 5, 150).id; M.addStaff(C, "د. سارة\nDr. Omar"); const [sara2, omar] = C.staff.map((x: Any) => x.id), at = { date: "2027-01-14", min: 950 }, say = (t: string) => scope.BookingHear(C, t, at);
  it("a title before the name, in either script", () => { expect(say("ابي اركب حشوه بكره الساعه 10 مع د عمر")).toMatchObject({ staff: omar, svc: [fill], date: "2027-01-15", unsure: [] }); expect(say("checkup with Dr Sara tomorrow at 5pm")).toMatchObject({ staff: sara2, svc: [exam], unsure: [] }); expect(say("كشف مع الدكتورة سارة بكرة ٥ مساء").staff).toBe(sara2); });
  it("«مع دكتورة» is asked about, with the word they wrote", () => { expect(say("كشف مع دكتورة بكرة ٥ مساء").unsure).toMatchObject([{ k: "staff", title: "دكتوره" }]); });
  it("«in like 20 min» and «خلال ساعة» are today, from about then", () => { const r = say("hi is there anything free in like 20 min? checkup"); expect([r.date, r.range[0]]).toEqual(["2027-01-14", 970]); const h = say("كشف خلال ساعة ممكن؟"); expect([h.date, ...h.range]).toEqual(["2027-01-14", 950, 1010]); });
  it.each(["معليش غيري موعدي لبكرة نفس الوقت", "انقلي موعدي لبكرة", "اجليه لبكرة موعدي", "قدمي موعدي ساعة"])("«%s» is a move", t => { expect(say(t).act).toBe("move"); });
});

describe("messages copied out of WhatsApp", () => {
  it("the sender, the number and the day it was sent are read from the copy", () => {
    expect(hear("[31/12/2026, 9:14:33 م] +966 55 123 4567: ابي اصبغ بكره")).toMatchObject({ phone: "+966551234567", date: "2027-01-01" }); expect(hear("[30/12, 9:14 AM] أم خالد: ابي اصبغ بعد بكره الساعه 5")).toMatchObject({ name: "أم خالد", date: "2027-01-01", exact: 1020 });
    expect(hear("[28/12, 9:14 AM] نوف: ابي اصبغ بكره الساعه 5")).toMatchObject({ date: null, unsure: [{ k: "gone" }] });
  });
  it("two senders: it asks who the customer is, then reads only that one", () => {
    const text = "[31/12, 9:14 AM] صالون المثال: قص شعر السبت الساعة 9؟\n[31/12, 9:20 AM] نوف: لا، الاحد الساعة 5"; expect([...hear(text).unsure[0].of]).toEqual(["صالون المثال", "نوف"]); expect(hear(text, now, "نوف")).toMatchObject({ date: "2027-01-03", exact: 1020, name: "نوف" });
  });
  it("«I am …» is a name only where a name can stand", () => { for (const t of ["انا بجي بكرة الساعة 5", "I'm available after 5 on Sunday", "I'm looking for a haircut", "انا ابي قص"]) expect(hear(t).name, t).toBe(""); expect(hear("قص بكرة، انا ريم").name).toBe("ريم"); expect(hear("معكم ابو سعد نبغى حجز").name).toBe("ابو سعد"); });
  it("nothing in it breaks the reading", () => { for (const t of ["", "   ", "؟", "9999999999999999", "[", "الساعة 99", "31/31", "<b>قص</b>", "a".repeat(9000)]) expect(() => hear(t)).not.toThrow(); });
});

describe("a women's salon: henna, people who come together, one more service, not with someone", () => {
  const W = M.blank("Example"); for (let d = 0; d < 7; d++) W.hours[d] = [[660, 1380]]; W.hours[5] = [[960, 1380]];
  const V: Record<string, string> = {}; for (const [k, name, min] of [["cut", "قص", 45], ["color", "صبغة", 120], ["mani", "مناكير", 40], ["pedi", "باديكير", 50], ["henna", "حناء", 60]] as const) V[k] = M.addService(W, name, min, 0, 100).id;
  M.addStaff(W, "نورة\nLina\nهيا"); const [n, l, h] = W.staff.map((x: Any) => x.id); for (const x of W.staff) if (x.id !== h) x.does = x.does.filter((i: string) => i !== V.henna);
  const at = (day: string, min: number) => ({ date: day, min }), read = (t: string, w: Any = at("2027-01-16", 725)) => scope.BookingHear(W, t, w), people = (t: string) => read(t).unsure.find((u: Any) => u.k === "people")?.n ?? 0;
  it("«حنا» and henna are the service", () => { for (const t of ["ابغى حنا يوم الاحد", "ابي حنة الاحد", "Is henna available on Sunday?"]) expect([...read(t).svc], t).toEqual([V.henna]); });
  it("a service done yesterday is not asked for again", () => { expect([...read("الحمدلله خلصنا الحنا امس شكرا. ابي احجز لبنتي قص الاحد").svc]).toEqual([V.cut]); });
  it("counts who comes", () => { expect(["قص لي ولاختي واختي الثانية الساعة 6", "ابغى حنا لي وبنتي الاحد", "haircut for me and my sister", "قص لثلاثة اشخاص", "قص ل 4 اشخاص", "قص لشخصين بكرة", "ابي قص لبنتي", "ابي قص بكرة"].map(people)).toEqual([3, 2, 2, 3, 4, 2, 0, 0]); });
  it("«٥ ونص بدال ٥» moves to 5:30", () => { expect(read("سوري تأخرت ممكن ٥ ونص بدال ٥؟")).toMatchObject({ act: "move", exact: 1050 }); expect(read("6 بدل 5 الا ربع")).toMatchObject({ act: "move", exact: 1080 }); });
  it("«not with Lina» leaves her out and asks nothing", () => { const r = read("can I book a haircut sunday 3pm but not with lina pls"); expect([...r.avoid]).toEqual([l]); expect(r.unsure.length).toBe(0); expect(r.staff).toBeNull(); });
  it("one more service on a visit they have", () => {
    const X = JSON.parse(JSON.stringify(W)), w = at("2027-01-18", 555), b = M.book(X, { date: "2027-01-19", start: 1200, staff: l }, [V.mani], { name: "لمى" }, w); expect(read("حجزي يوم الثلاثاء 8 المسا مناكير مع لينا اضيفي عليه باديكير", w)).toMatchObject({ act: "about", adds: true });
    expect(M.longer(X, b, [V.pedi], w)).toMatchObject({ min: 90, price: 200 }); expect(M.longer(X, b, [V.henna], w)).toBeNull(); expect(M.longer(X, b, [V.mani], w)).toBeNull();
    M.book(X, { date: "2027-01-19", start: 1260, staff: l }, [V.cut], { name: "ب" }, w); expect(M.longer(X, b, [V.pedi], w)).toBeNull(); expect(M.extend(X, b.id, [V.pedi], w)).toBeNull(); expect(b.min).toBe(40);
  });
  it("three at one time, or one after the other, and never on top of a visit", () => {
    const X = JSON.parse(JSON.stringify(W)), w = at("2027-01-21", 750), q = { svc: [V.cut], date: "2027-01-21", from: 1080, to: 1080 };
    expect(JSON.parse(JSON.stringify(M.party(X, q, 3, w)))).toEqual({ places: [n, l, h].map(staff => ({ date: "2027-01-21", start: 1080, staff })), together: true, moved: false }); M.book(X, { date: "2027-01-21", start: 1080, staff: n }, [V.color], { name: "أ" }, w);
    const r = M.party(X, q, 3, w); expect(r.together).toBe(false); expect(r.places.map((p: Any) => p.start)).toEqual([1080, 1080, 1125]); for (const p of r.places) expect(M.book(X, p, q.svc, { name: "ج" }, w)).not.toBeNull();
    expect(M.party(X, { svc: [V.henna], date: "2027-01-24", from: 1170, to: 2160 }, 2, w).places.map((p: Any) => [p.start, p.staff])).toEqual([[1170, h], [1230, h]]); expect(M.party(X, { ...q, date: "2027-01-22", from: 1370, to: 1370 }, 3, w)).toMatchObject({ moved: true, together: true });
  });
  it("now means the soonest place", () => { const w = at("2027-01-17", 1245); expect(M.soon(W, { svc: [V.cut], date: "2027-01-17", from: 1245, to: 1365 }, w).map((p: Any) => [p.start, p.staff])).toEqual([[1245, n], [1245, l], [1245, h]]); });
  it("the one who alone does henna is kept for it where two suit equally", () => { expect(M.ask(W, { svc: [V.color], date: "2027-01-18", from: 1060, to: 1060 }, at("2027-01-17", 700)).offer.staff).not.toBe(h); });
});

describe("a car wash: services whose names share words, cars counted like people, English for Arabic names", () => {
  const W = M.blank("Example wash"); for (let d = 0; d < 7; d++) W.hours[d] = [[480, 1440]];
  const [out, full, polish, nano] = [["غسيل خارجي", 20], ["غسيل داخلي وخارجي", 40], ["تلميع", 120], ["نانو سيراميك", 240]].map(([n, m]) => M.addService(W, n, m, 0, 50).id); M.addStaff(W, "1\n2"); const w = { date: "2027-01-28", min: 450 }, svc = (t: string) => [...scope.BookingHear(W, t, w).svc];
  it.each([["ابي غسيل داخلي وخارجي بعد ساعة", [full]], ["غسيل خارجي الحين", [out]], ["فاضين الحين؟ غسيل بس من برا", [out]], ["full wash inside out tomorrow", [full]], ["wash outside only", [out]], ["Need nano ceramic, how much and how long?", [nano]], ["كم تلميع وغسيل داخلي مع بعض؟", [full, polish]], ["ابي غسيل بكره", []]])("«%s»", (t, want) => { expect(svc(t).sort()).toEqual([...want].sort()); });
  it("asks which wash when the message fits both", () => { expect(scope.BookingHear(W, "ابي غسيل بكره", w).unsure.map((u: Any) => [u.k, u.of.length])).toEqual([["svc", 2]]); });
  it("counts cars", () => { expect(["عندي سيارتين ابي غسيل خارجي", "wash outside for 3 cars", "غسيل خارجي للسيارة"].map(t => scope.BookingHear(W, t, w).unsure.find((u: Any) => u.k === "people")?.n ?? 0)).toEqual([2, 3, 0]); });
  it("«كم تلميع» asks the price", () => { expect([...scope.BookingHear(W, "كم تلميع وغسيل داخلي مع بعض؟", w).asks]).toContain("price"); });
  it("«after asr» is the prayer", () => { expect([...scope.BookingHear(W, "polish tomorrow after asr", w).range]).toEqual([945, 2160]); });
  it("now, when it is too late today, is the next opening", () => { const late = { date: "2027-01-28", min: 1430 }; expect(M.soon(W, { svc: [out], date: late.date, from: 1430, to: 1550 }, late)[0]).toMatchObject({ date: "2027-01-29", start: 480 }); });
  it("after a time: the first places from then on, an hour apart", () => { const a = M.ask(W, { svc: [out], date: "2027-01-29", from: 945, to: 2160, early: true }, w); expect([a.offer, ...a.more].map((p: Any) => p.start)).toEqual([945, 1005, 1065]); });
});

describe("a photo studio's words (31 Dec, quality's week 5)", () => {
  const P = M.blank("Studio"); for (let d = 0; d < 5; d++) P.hours[d] = [[600, 780], [960, 1320]]; P.hours[6] = [[960, 1320]]; P.hours[5] = [];
  const [self, family, newborn, product] = ([["صور شخصية", 30], ["صور عائلية", 60], ["صور مولود", 90], ["صور منتجات", 60]] as const).map(([n, m]) => M.addService(P, n, m, 0, 100).id); M.addStaff(P, "مازن\nLulu");
  const at = { date: "2027-01-30", min: 1200 }, svc = (t: string) => [...scope.BookingHear(P, t, at).svc];
  it.each([["newborn shoot for my baby, tuesday 11?", newborn], ["can i book personal photos at 11 tomorrow", self], ["how much is product photography", product], ["family pictures on monday", family], ["ابي تصوير عائلي بكره", family], ["حجزت مولود لولدي", newborn]])("«%s»", (t, want) => { expect(svc(t)).toEqual([want]); });
  it("a word of another trade is not held up as a missing service", () => { expect(scope.BookingHear(T, "ابي صبغه بكره وبرسل لك صوره", now).unsure.map((u: Any) => u.k)).not.toContain("nosvc"); });
  it("counts a family of eight", () => { expect(scope.BookingHear(P, "صور عائلية لنا ٨ اشخاص بكره ٥", at).unsure.find((u: Any) => u.k === "people")).toMatchObject({ n: 0, all: 8 }); });
  it("too late today: the next opening's choices stand apart", () => { const l = M.soon(P, { svc: [self], date: "2027-02-04", from: 1300, to: 1420 }, { date: "2027-02-04", min: 1300 }); expect(l.map((x: Any) => [x.date, x.start])).toEqual([["2027-02-06", 960], ["2027-02-06", 1005], ["2027-02-06", 1050]]); });
});

describe("a vet clinic: whose animal it is names no service, animals are counted, one message can cancel and rebook (31 Dec, quality's week 6)", () => {
  const V = M.blank("Vet"); for (let d = 0; d < 7; d++) V.hours[d] = [[540, 1260]];
  const [check, vaccine, nails, cats, dogs] = ([["كشف", 20], ["تطعيم", 15], ["تنظيف وقص أظافر", 30], ["تعقيم قطط", 60], ["تعقيم كلاب", 90]] as const).map(([n, m]) => M.addService(V, n, m, 0, 100).id); M.addStaff(V, "هالة\nKen");
  const at = { date: "2027-02-16", min: 720 }, h = (t: string) => scope.BookingHear(V, t, at);
  it.each([["vaccine for my cat at 9 please, and nails trimming too", [vaccine, nails]], ["بكره الصبح تطعيم لكلبي", [vaccine]], ["ابي كشف الحين ضروري كلبي اكل شوكولاته", [check]], ["my dog needs neutering", [dogs]], ["ابي اعقم قطتي", [cats]], ["bath for my dog tomorrow", []]] as [string, string[]][])("%s", (t, want) => { expect([...h(t).svc].sort()).toEqual([...want].sort()); });
  it("counts the animals", () => { expect(["عندي ٣ قطط ابي تطعيم لهم", "تطعيم لقطتين", "vaccine for two dogs", "تطعيم لقطتي"].map(t => h(t).unsure.find((u: Any) => u.k === "people")?.n ?? 0)).toEqual([3, 2, 2, 0]); });
  it("«cancel Wednesday and put it on Thursday» is another day, not a cancellation", () => { expect(h("ألغِ موعد قطتي يوم الأربعاء وخلّه الخميس نفس الساعة")).toMatchObject({ act: "move", was: "2027-02-17", date: "2027-02-18", same: true }); expect(h("الغي موعدي يوم الاربعاء").act).toBe("cancel"); });
  it("a question only the clinic can answer is handed over", () => { expect(h("كم سعر تعقيم القطط وهل يحتاج صيام قبله؟").odd).toContain("صيام"); expect(h("هل عندكم موعد بكره؟").odd).toBeUndefined(); });
});

describe("six more trades of my own (31 Dec)", () => {
  const at = { date: "2027-02-16", min: 720 }, shop = (l: [string, number][]) => { const X = M.blank("Shop"); for (let d = 0; d < 7; d++) X.hours[d] = [[540, 1320]]; const id = Object.fromEntries(l.map(([n, m]) => [M.addService(X, n, m, 0, 50).id, n])); M.addStaff(X, "سارة\nأحمد"); return (t: string) => { const h = scope.BookingHear(X, t, at); return { ...h, names: h.svc.map((i: string) => id[i]).sort(), ks: h.unsure.map((u: Any) => u.k) }; }; };
  const garage = shop([["تغيير زيت", 30], ["فحص كمبيوتر", 30], ["فحمات", 60], ["ترصيص وميزان", 45], ["بطارية", 20], ["تغيير كفرات", 40]]), spa = shop([["مساج استرخاء", 60], ["مساج رياضي", 90], ["حمام مغربي", 75], ["بدكير ومنكير", 60]]), clean = shop([["تنظيف شقة", 180], ["تنظيف كنب", 90], ["غسيل سجاد", 60], ["تنظيف مكيفات", 45]]), tutor = shop([["رياضيات", 60], ["إنجليزي", 45]]);
  it("changing the oil is a service, not another time", () => { expect(garage("oil change and check engine light tomorrow 9")).toMatchObject({ act: "new", names: ["تغيير زيت", "فحص كمبيوتر"] }); expect(garage("ابي اغير بطارية بكره").act).toBe("new"); expect(garage("ابي اغير الموعد لبكره").act).toBe("move"); expect(garage("زيت كامري 2020 كم؟").asks).toContain("price"); });
  it("the massage that lasts as long as they wrote", () => { expect(spa("مساج ٩٠ دقيقة بكره").names).toEqual(["مساج رياضي"]); expect(spa("relaxing massage tonight").names).toEqual(["مساج استرخاء"]); expect(spa("moroccan bath and mani pedi saturday").names).toEqual(["بدكير ومنكير", "حمام مغربي"]); expect(spa("couples massage friday 8pm").ks).toContain("people"); });
  it("what is cleaned tells the cleaning apart, and rooms are not an hour", () => { expect(clean("ابي تنظيف شقة وكنب نفس اليوم").names).toEqual(["تنظيف شقة", "تنظيف كنب"]); const r = clean("شقتي ٣ غرف ابي تنظيف الجمعة الصبح"); expect(r.names).toEqual(["تنظيف شقة"]); expect(r.ks).not.toContain("stray"); expect(clean("deep clean before we move in, thursday").act).toBe("new"); });
  it("two children, and twice a week", () => { expect(tutor("بنتي وولدي يبون انجليزي مع بعض").unsure.find((u: Any) => u.k === "people")?.n).toBe(2); expect(tutor("math twice a week from sunday").ks).toContain("weekly"); });
});

describe("two times, one lesson for two, the length they want, and who can do it", () => {
  it("«at 4 or 5» is read as both, the first standing first", () => { const r = hear("haircut tomorrow at 4 or 5 pm"); expect([r.exact, [...r.alts], r.unsure.length]).toEqual([960, [960, 1020], 0]); });
  it("two children in the same visit are one visit for two", () => {
    for (const x of ["عندي ولدين ابي لهم قص شعر مع بعض في نفس الموعد بكرة ٥ العصر", "haircut for my twins in one visit tomorrow 5 pm"]) expect(hear(x).unsure.filter((u: Any) => u.k === "people")).toMatchObject([{ n: 2, one: true }]);
    expect(hear("طفلين قص شعر بكرة ٥ العصر").unsure.filter((u: Any) => u.k === "people")[0].one).toBe(undefined);
  });
  it("a length is not a time of day", () => { for (const [x, n] of [["قص شعر بكرة ٥ العصر نص ساعة بس", 30], ["haircut tomorrow 5 pm, 20 min?", 20]] as [string, number][]) { const r = hear(x); expect([r.mins, r.exact, r.unsure.length]).toEqual([n, 1020, 0]); } expect(hear("بعد نص ساعة قص شعر").mins).toBe(undefined); expect(hear("بتأخر ١٠ دقايق").mins).toBe(undefined); });
  it("«can Noura do it?» is a question that can be answered", () => { const r = hear("بكم الصبغة؟ وهل تقدر نورة؟"); expect([...r.asks]).toEqual(["price", "can"]); expect(r.odd).toBe(undefined); expect([...hear("can I book a haircut with نورة tomorrow at 5 pm").asks]).toEqual([]); });
  it("two visits are said, and one of two services is asked", () => { expect(hear("ابي موعدين قص شعر بكرة ٥ العصر").unsure).toMatchObject([{ k: "pair" }]); expect(hear("قص لحية او صبغة بكرة ٥ العصر").unsure).toMatchObject([{ k: "svc" }]); });
});
