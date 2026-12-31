// The owner's own conditions, written in their words (client/public/tools/booking-agent/rules.js), and that no booking gets past them (engine.js, diary.js).
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the tool is a plain browser script; the shapes are written at the head of engine.js and diary.js
type Any = any;
const scope: Record<string, Any> = { WeakMap, Date, JSON, Math, console };
for (const file of ["engine", "diary", "hear", "rules"]) runInNewContext(readFileSync(new URL(`../client/public/tools/booking-agent/${file}.js`, import.meta.url), "utf8"), scope);
const M = scope.BookingDiary, R = scope.BookingRules, now = { date: "2027-01-03", min: 600 }; // a Sunday, ten in the morning
function place(services: [string, number, number?, number?][], staff: string, rules: string) {
  const T = M.blank("x"); services.forEach(s => M.addService(T, s[0], s[1], s[2] ?? 0, s[3] ?? 0)); M.addStaff(T, staff); R.apply(T, rules);
  return { T, S: T.services.map((s: Any) => s.id) as string[], P: T.staff.map((s: Any) => s.id) as string[] };
}
const plain = <V,>(v: V): V => JSON.parse(JSON.stringify(v ?? null));
const kept = (services: [string, number][], staff: string, rule: string) => plain(place(services, staff, rule).T.rules.list.map((x: Any) => (x.ok ? x.say[0] : x.info ? "info" : "note")));

describe("conditions read from the owner's words", () => {
  const clinic: [string, number][] = [["تقييم أول", 45], ["علاج طبيعي", 45], ["مساج علاجي", 60]], team = "د. خالد\nنورة";
  it("who takes whom, the last visit, notice, a first visit and a class", () => {
    expect(kept(clinic, team, "د. خالد للرجال ونورة للنساء والأطفال مع أي واحد")).toEqual(["د. خالد: الرجال والأطفال؛ نورة: النساء والأطفال"]);
    expect(kept(clinic, team, "نورة ما تشوف رجال")).toEqual(["نورة: النساء والأطفال"]);
    expect(kept(clinic, team, "آخر حجز قبل الإغلاق بنص ساعة")).toEqual(["آخر موعد يبدأ قبل الإغلاق بـ30 دقيقة"]);
    expect(kept(clinic, team, "الحجز قبل الموعد بساعتين على الأقل\nما نستقبل حجز لنفس اليوم")).toEqual(["الحجز قبل الموعد بساعتين على الأقل", "لا حجز لنفس اليوم"]);
    expect(kept(clinic, team, "أول زيارة لازم تكون تقييم")).toEqual(["أول زيارة لأي عميل: تقييم أول قبل غيرها"]);
    expect(kept(clinic, team, "الخميس للنساء فقط")).toEqual(["الخميس: النساء فقط"]);
    expect(kept([["يوغا", 60]], "سارة\nعمر", "يوغا الأحد والثلاثاء الساعة 6 مساءً مع سارة، 12 مقعد")).toEqual(["يوغا في وقت ثابت: الأحد والثلاثاء 6:00 مساءً، مع سارة، 12 مقعداً"]);
    const en = place([["First assessment", 45], ["Physio session", 45]], "Khalid\nNora", "Men are seen by Khalid, women by Nora, children by either\nLast booking half an hour before closing\nNew patients must book a first assessment");
    expect(plain(en.T.rules.list.map((x: Any) => x.say?.[1]))).toEqual(["Khalid: men and children; Nora: women and children", "The last visit starts 30 minutes before closing", "A customer’s first visit: First assessment before anything else"]);
  });
  it("several in one line are taken apart, and what is not wholly understood stays a note and changes nothing", () => {
    expect(kept(clinic, team, "آخر حجز قبل الإغلاق بنص ساعة ولا نستقبل بدون كمامة")).toEqual(["آخر موعد يبدأ قبل الإغلاق بـ30 دقيقة", "note"]);
    expect(kept([["تنظيف مكيف", 45]], "علي", "نخدم الملقا، النرجس، حطين، ولا نحجز لنفس اليوم")).toEqual(["نصل إلى: الملقا، النرجس، حطين", "لا حجز لنفس اليوم"]);
    const { T } = place(clinic as Any, team, "آخر حجز قبل الإغلاق بساعة إلا الخميس\nخالد آخر حجز عنده 9 مساء\nالنساء من 4 إلى 8 والرجال بعد 8\nما نخدم جنوب الرياض\nالإلغاء قبل 24 ساعة");
    expect(plain([T.rules.last, T.rules.lastAt, T.rules.areas, T.staff.some((x: Any) => x.whom), T.rules.notes.length, T.rules.list[4].info])).toEqual([null, null, [], false, 4, true]);
  });
  it("«على الأقل» is not the team member «علي»", () => {
    const { T, S } = place([["قص", 30]], "علي\nسعد", "الحجز قبل الموعد بساعتين على الأقل"); expect(T.rules.lead).toBe(120);
    expect([scope.BookingHear(T, "ابي قص بكرة على الساعة 5", now).staff, scope.BookingHear(T, "قص مع علي بكرة 5", now).staff, S.length]).toEqual([null, T.staff[0].id, 1]);
  });
});

describe("no booking gets past them", () => {
  it("a man is never put with the women's therapist, and a new customer starts with the assessment", () => {
    const { T, S, P } = place([["تقييم", 45], ["علاج طبيعي", 45, 15]], "خالد\nنورة", "خالد للرجال ونورة للنساء والأطفال مع أي واحد\nأول زيارة لازم تكون تقييم"), at = (staff: string) => ({ date: "2027-01-04", start: 960, staff });
    expect(plain(M.needs(T, { svc: [S[1]] }))).toEqual(["who", "first"]);
    expect(M.ask(T, { svc: [S[1]], date: "2027-01-04", from: 960, to: 960, who: "m", first: false }, now).offer.staff).toBe(P[0]);
    expect(M.ask(T, { svc: [S[1]], date: "2027-01-04", who: "m", first: true }, now).why).toBe("must");
    expect([M.book(T, at(P[1]), [S[1]], { name: "أ" }, now), M.book(T, at(P[1]), [S[1]], { name: "أ", who: "m", first: false }, now)]).toEqual([null, null]);
    const b = M.book(T, at(P[1]), [S[1]], { name: "هند", who: "w", first: false }, now); expect(b.who).toBe("w");
    expect(M.options(T, b.id, now).every((o: Any) => o.place.staff === P[1])).toBe(true); expect(M.move(T, b.id, { date: "2027-01-04", start: 1080, staff: P[0] }, now)).toBeNull();
  });
  it("a class keeps its time, its places and its teacher", () => {
    const { T, S, P } = place([["يوغا", 60], ["تدريب شخصي", 60]], "سارة\nعمر", "يوغا الأحد والثلاثاء الساعة 6 مساءً مع سارة، 2 مقعد"), six = { date: "2027-01-05", start: 1080, staff: P[0] };
    expect(plain(M.ask(T, { svc: [S[0]], date: "2027-01-04" }, now).near[0])).toEqual(six); expect(M.why(T, { ...six, start: 1020 }, [S[0]], now)).toBe("fixed");
    M.book(T, six, [S[0]], { name: "أ" }, now); M.book(T, six, [S[0]], { name: "ب" }, now);
    expect([M.why(T, six, [S[0]], now), M.why(T, { ...six, start: 1050 }, [S[1]], now), M.why(T, { ...six, start: 1050, staff: P[1] }, [S[1]], now), M.broken(T, now).length]).toEqual(["full", "busy", "", 0]);
  });
  it("visits at customers' homes: the district, the road between two, and each piece counted", () => {
    const { T, S, P } = place([["تنظيف مكيف سبليت", 45, 0, 100], ["تنظيف مكيف شباك", 30, 0, 70]], "علي", "زياراتنا منزلية\nنخدم الملقا والنرجس\nنص ساعة للطريق بين كل زيارتين\nالسعر والمدة لكل مكيف");
    expect(plain([M.needs(T, { svc: [S[0]] }), M.needs(T, { svc: [S[0]], area: "العليا" }), M.needs(T, { svc: [S[0]], area: "حي الملقا" })])).toEqual([["area"], ["far"], []]);
    const b = M.book(T, { date: "2027-01-04", start: 720, staff: P[0] }, [S[0], S[0], S[0]], { name: "أ", area: "الملقا" }, now); expect([b.min, b.price]).toEqual([135, 300]);
    expect([660, 665, 870, 885].map(start => M.why(T, { date: "2027-01-04", start, staff: P[0] }, [S[1]], now))).toEqual(["", "road", "road", ""]);
    const say = (text: string) => { const r = scope.BookingHear(T, text, now); return plain([r.svc, r.units, r.area, r.exact]); };
    expect([say("I need 3 split ACs cleaned in Al Narjis tomorrow at 4"), say("عندي مكيفين شباك"), say("ثلاث مكيفات سبليت بكرة 5")]).toEqual([[[S[0]], 3, "النرجس", 960], [[S[1]], 2, "", null], [[S[0]], 3, "", 1020]]);
    expect(plain(scope.BookingHear(T, "تنظيف مكيفات", now).unsure)).toEqual([{ k: "svc", of: S }]);
  });
  it("two thousand bookings under random conditions are each judged again by a second, plain reading", () => {
    let seed = 11, made = 0; const wrong: string[] = [], rnd = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
    for (let z = 0; z < 120; z++) {
      const on = Array.from({ length: 6 }, () => rnd(2)), rules = [on[0] && "خالد للرجال ونورة للنساء والأطفال مع أي واحد", on[1] && "آخر حجز قبل الإغلاق بساعة", on[2] && "يوغا الأحد والثلاثاء الساعة 6 مساءً مع نورة، 3 مقاعد", on[3] && "تنظيف مكيف في بيت العميل\nنص ساعة للطريق بين كل زيارتين", on[4] && "الحجز قبل الموعد بساعتين على الأقل", on[5] && "الخميس للنساء فقط"].filter(Boolean).join("\n");
      const { T, S, P } = place([["قص", 30], ["علاج", 45, 15], ["يوغا", 60], ["تنظيف مكيف", 30]], "خالد\nنورة", rules), at = { date: now.date, min: 600 + rnd(600) }; if (T.rules.notes.length) wrong.push(`not read: ${T.rules.notes}`);
      for (let k = 0; k < 20; k++) { const s = S[rnd(4)], who = ["m", "w", "k"][rnd(3)], q: Any = { svc: Array(s === S[3] ? 1 + rnd(3) : 1).fill(s), who, date: M.add(now.date, rnd(6)) }; if (rnd(2)) q.from = q.to = 600 + 5 * rnd(140); const a = M.ask(T, q, at), p = a.offer ?? a.near[0]; if (!p) continue; if (!M.book(T, p, q.svc, { name: `n${k}`, who }, at)) wrong.push("offered, then refused"); else made++; }
      for (const b of T.bookings) {
        const day = new Date(`${b.date}T00:00Z`).getUTCDay(), yoga = on[2] && b.svc[0] === S[2], [from, to] = T.hours[day][0], end = b.start + b.min;
        if (yoga ? ![0, 2].includes(day) || b.start !== 1080 || b.staff !== P[1] || T.bookings.filter((o: Any) => o.svc[0] === S[2] && o.date === b.date).length > 3 : b.start < from || end > to || (on[1] && b.start > to - 60)) wrong.push("time");
        if ((on[0] && ((b.who === "m" && b.staff === P[1]) || (b.who === "w" && b.staff === P[0]))) || (on[5] && day === 4 && b.who !== "w")) wrong.push("whom");
        if ((M.num(b.date) - M.num(at.date)) * 1440 + b.start - at.min < (on[4] ? 120 : 0)) wrong.push("notice");
        for (const o of T.bookings) if (o !== b && o.staff === b.staff && o.date === b.date && !(yoga && o.svc[0] === S[2]) && o.start >= b.start && o.start < end + b.tidy + (on[3] && (b.svc[0] === S[3] || o.svc[0] === S[3]) ? 30 : 0)) wrong.push("overlap");
      }
    }
    expect(wrong).toEqual([]); expect(made).toBeGreaterThan(2000);
  });
});
