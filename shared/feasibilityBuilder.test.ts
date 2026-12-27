// Feasibility Builder (client/public/tools/feasibility-builder): the study worked out here a second way, from the rules in words, and compared with what the
// tool shows; its limits tried on both sides; and the Excel and Word files made of formulas and words, never of a figure that can't be traced.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { STAGES } from "./storeStages";

/* eslint-disable @typescript-eslint/no-explicit-any */
const at = "client/public/tools/", box: any = { console };
box.globalThis = box;
const load = (file: string, need?: unknown) => { const module = { exports: {} as any }; runInNewContext(`(function(module,exports,require){${readFileSync(at + file, "utf8")}\n})`, box)(module, module.exports, () => need); return module.exports; };
const DK = load("kit/kit.js"), E = load("feasibility-builder/engine.js", DK); box.FeasEngine = E;
const office = load("feasibility-builder/office.js"); box.FeasOffice = office;
const book = load("feasibility-builder/book.js"), study = load("feasibility-builder/study.js");

let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)], between = (a: number, b: number) => Math.round(a + rnd() * (b - a));
function invented() {
  const S = E.preset(pick(E.ACTIVITIES));
  S.items = Array.from({ length: between(1, 8) }, (_, i) => ({ label: `line ${i}`, amount: between(500, 90000) })); S.reserveMonths = between(0, 6);
  S.fixed = { rent: between(0, 25000), salaries: between(0, 40000), gosi: 9, utilities: between(0, 5000), subscriptions: 300, maintenance: 200, other: 0 };
  S.useMix = rnd() < 0.5; S.mix = Array.from({ length: between(1, 5) }, () => ({ price: between(5, 300), cost: between(1, 120), perDay: between(1, 60) })); S.unit = { ticket: between(10, 400), varPct: between(0, 70), perDay: between(1, 150), days: between(20, 30) };
  S.rampMonths = between(0, 12); S.growth = pick([0, 8, -10]); S.rentEvery = pick([1, 3, 6, 12]); S.rentFirst = pick(["startup", "month1"]); S.useSeason = rnd() < 0.5; S.season = Array.from({ length: 12 }, () => between(50, 160)); S.openMonth = between(1, 12);
  S.loan = rnd() < 0.4 ? { amount: 0, rate: 0, years: 0 } : { amount: between(10000, 500000), rate: pick([0, 6, 11]), years: between(1, 8), grace: pick([0, 3, 6]) };
  return S;
}
/** The cash of ten years from the words: what comes in, less materials, less every cost but rent, less the rent handed over, less the instalment. */
function again(S: any) {
  const list = S.useMix ? S.mix : [{ price: S.unit.ticket, cost: S.unit.ticket * S.unit.varPct / 100, perDay: S.unit.perDay }], F = S.fixed, other = F.salaries * 1.09 + F.utilities + F.subscriptions + F.maintenance + F.other;
  const n = Math.max(1, S.loan.years * 12), g = Math.min(S.loan.grace ?? 0, n - 1), i = S.loan.rate / 1200, L = S.loan.amount; let pay = 0; if (L) { let grow = 0; for (let k = 0; k < n - g; k++) grow = (grow + 1) / (1 + i); pay = L / grow; }
  const spend = S.items.reduce((t: number, x: any) => t + x.amount, 0), reserve = S.reserveMonths * (F.rent + other + pay), own = Math.max(0, spend + reserve - L); let cash = reserve + Math.max(0, L - spend - reserve), pos = -own, owe = L, low = cash, under = 0;
  for (let m = 1; m <= 120; m++) {
    const pace = (S.rampMonths ? Math.min(1, m / S.rampMonths) : 1) * (1 + S.growth / 100) ** Math.floor((m - 1) / 12) * (S.useSeason ? S.season[(S.openMonth + m - 2) % 12] / 100 : 1), days = S.unit.days * pace;
    const came = list.reduce((t: number, x: any) => t + x.perDay * days * (x.price - x.cost), 0), rent = (m - 1) % S.rentEvery === 0 && !(m === 1 && S.rentEvery > 1 && S.rentFirst === "startup") ? F.rent * S.rentEvery : 0;
    const interest = m <= n ? owe * i : 0, principal = m <= g || m > n ? 0 : m === n ? owe : pay - interest; owe -= principal; const move = came - other - rent - interest - principal; cash += move; pos += move; if (m <= 36) low = Math.min(low, cash); if (pos < -1e-6) under = m;
  }
  return { own, low, payback: own <= 0 ? 0 : under === 120 ? null : under + 1, pay };
}

describe("Feasibility Builder", () => {
  it("agrees with a second calculation on 400 invented studies: rent in advance, seasons, several products, grace months", () => {
    for (let k = 0; k < 400; k++) { const S = invented(), r = E.compute(S), a = again(S); expect(r.startup.owner).toBeCloseTo(a.own, 3); expect(r.minCash.value).toBeCloseTo(a.low, 3); expect(r.payback).toBe(a.payback); expect(r.loan.payment).toBeCloseTo(a.pay, 5);
      const paid = r.months.reduce((t: number, m: any) => t + m.rentPaid, 0) + (S.rentEvery > 1 && S.rentFirst === "startup" ? S.fixed.rent * S.rentEvery : 0); expect(paid).toBeCloseTo(S.fixed.rent * 36, 3); }
  });
  it("a cheaper price does not make the materials cheaper", () => {
    const S = E.sample(), base = E.compute(S), less = E.compute(E.scenario(S, "price")); expect(less.inputs.unitCost).toBeCloseTo(base.inputs.unitCost, 9); expect(base.full.operating - less.full.operating).toBeCloseTo(base.full.revenue * 0.1, 6);
  });
  it("its limits hold: at the limit the verdict is «viable», one step past it is not", () => {
    const steps: Record<string, number> = { rent: 10, startup: 100 }; let tried = 0;
    for (let k = 0; k < 120; k++) { const S = invented(), l = E.limits(S); if (!l) continue;
      for (const key of ["price", "perDay", "rent", "startup"]) { const v = l[key].limit; if (v === null || v === Infinity) continue; tried++; const test = (x: number) => { const s = JSON.parse(JSON.stringify(S)); s.k = {}; if (key === "price") s.k.price = x / l.price.now; else if (key === "perDay") s.k.volume = x / l.perDay.now; else if (key === "rent") s.fixed.rent = x; else s.items = [{ amount: x }]; return E.compute(s).verdict === "viable"; };
        const step = steps[key] ?? ((key === "price" ? l.price.now < 100 : l.perDay.now < 10) ? 0.1 : 1), more = key === "rent" || key === "startup"; expect(test(v), `${key} ${v}`).toBe(true); expect(test(more ? v + step * 1.01 : v - step * 1.01), `${key} past ${v}`).toBe(false); } }
    expect(tried).toBeGreaterThan(150);
  });
  it("never guesses a figure", () => {
    for (const [t, v] of [["1,250", 1250], ["١٬٢٥٠٫٥", 1250.5], ["1.250", 1250], ["45 ر.س", 45], ["1,2,5", null], ["1.250,5.0", null], ["12 or 13", null], ["-5", null], ["1,25", 1.25]] as const) expect(E.amount(t), t).toBe(v);
  });
  it("an owner's own study: no verdict on a gap, 0 only when typed, and every figure says where it comes from", () => {
    const S = E.blank("ar"); expect(E.compute(S).verdict).toBe("empty"); expect(S.city.ar).toBe("");
    S.items[0].amount = 60000; Object.assign(S.fixed, { rent: 5000, salaries: 9000 }); Object.assign(S.unit, { ticket: 40, perDay: 35 });
    expect(E.compute(S).verdict).toBe("empty"); expect(E.missing(S)).toEqual(["unit.varPct"]); expect(E.read(S, "ar", E.compute(S)).summary).toContain("التكلفة المتغيرة من السعر");
    S.unit.varPct = 30; const r = E.compute(S), text = E.read(S, "ar", r).insights.map((x: any) => x.title).join(" | "); expect(r.verdict).toBe("viable"); expect(text).toContain("خانات لم تكتبها وحُسبت صفراً: 10"); expect(text).not.toContain("كل الأرقام أرقامك");
    expect([E.source(S, "unit.ticket"), E.source(S, "unit.days"), E.source(S, "openMonth"), E.source(S, "fixed.other"), E.source(E.sample(), "fixed.rent")]).toEqual(["yours", "assumed", "assumed", "none", "example"]);
    const sheet = Buffer.from(book.book({ S, lang: "ar", name: "x", city: "", unit: "عملية" })).toString("utf8").split("<worksheet")[2]; expect(sheet.match(/<v>لم يُكتب: محسوب صفراً<\/v>/g)).toHaveLength(10); expect(sheet.match(/<v>افتراض من الأداة[^<]*<\/v>/g)).toHaveLength(5);
    expect(Buffer.from(book.book({ S, lang: "ar", name: "x", city: "", unit: "عملية" })).toString("utf8").split("<worksheet")[1]).toMatch(/COUNTIF[^<]*<\/f><v>15<\/v>/); // the summary counts what the owner has not typed
    E.skipped(S).forEach((p: string) => { const m = /^items\.(\d+)/.exec(p); if (m) S.items[+m[1]].amount = 0; else S.fixed[p.split(".")[1]] = 0; }); expect(E.skipped(S)).toEqual([]); expect(E.compute(S).verdict).toBe("viable"); // a typed 0 is an answer
    // whichever way the study started: any box the verdict needs, emptied in any example, takes the verdict away and is named
    const boxes = ["fixed.rent", "fixed.salaries", "unit.ticket", "unit.varPct", "unit.perDay", "unit.days", "rampMonths", "reserveMonths", "loan.rate", "loan.years"];
    for (const activity of E.ACTIVITIES) for (const p of boxes) { const s = E.preset(activity); s.loan = { amount: 50000, rate: 5, years: 3 }; expect(E.compute(s).verdict, activity).not.toBe("empty"); const [a, b] = p.split("."); if (b) s[a][b] = ""; else s[a] = ""; const q = E.compute(s); expect(q.verdict, `${activity} ${p}`).toBe("empty"); expect(E.missing(s)).toEqual([p]); for (const l of ["ar", "en"]) { expect(E.NEED[l][p], p).toBeTruthy(); expect(E.read(s, l, q).summary).toContain(E.NEED[l][p]); } expect(E.limits(s)).toBeNull(); }
    { const s = E.preset("coffee"); s.items.forEach((x: any) => { x.amount = ""; }); expect(E.compute(s).verdict).toBe("empty"); const z = E.preset("coffee"); z.loan = { amount: 50000, rate: 5, years: 0 }; expect(E.missing(z)).toEqual(["loan.years"]); const m = E.preset("coffee"); m.useSeason = true; m.season = Array(12).fill(100); expect(E.missing(m)).toEqual([]); m.season[3] = ""; expect(E.compute(m).verdict).toBe("empty"); }
    S.useMix = true; S.mix = [{ price: 10, cost: "", perDay: 5 }]; expect(E.missing(S)).toEqual(["mix"]);
  });
  it("the store's moving example is the tool's own example", () => {
    const r = E.compute(E.sample()), rows = STAGES.FEASIBILITY_BUILDER.rows!.map(row => row.value); expect(rows).toEqual([String(E.ceilCount(r.be.cashPerDay)), String(r.payback), `−${Math.round(-r.minCash.value).toLocaleString("en-US")}`]); expect(r.verdict).toBe("tight");
  });
  it("Excel: every worked-out cell is a formula, in both languages; Word: the owner's own words arrive whole", () => {
    for (const lang of ["ar", "en"]) {
      const S = invented(); S.items[0].label = "A & B <sign>"; const text = Buffer.from(book.book({ S, lang, name: "Corner", city: "Riyadh", unit: "sale" })).toString("utf8"), sheets = text.split("<worksheet").slice(1); expect(sheets).toHaveLength(6); expect(text).toContain("A &amp; B &lt;sign&gt;"); expect(text).not.toMatch(/NaN|undefined|Infinity/);
      for (const n of [0, 2, 3, 5]) expect((sheets[n].match(/<c [^>]*><v>/g) ?? []).length, `typed figures on sheet ${n + 1}`).toBeLessThanOrEqual(n === 5 ? 120 : n === 2 ? 36 : 0); // only the months' own numbers are typed there
      if (lang === "en") expect(sheets.map(sheet => sheet.split("</worksheet>")[0]).join("")).not.toMatch(/[\u0600-\u06FF]/);
    }
    const doc = Buffer.from(study.word({ lang: "ar", note: "", foot: "x", blocks: [{ t: "title", v: "مقهى A&B" }, { t: "p", v: "الرصيد −14,622 ر.س في الشهر 5. ثم يزيد" }, { t: "table", head: ["أ", "ب"], rows: [["سطر", { v: "نعم", tone: "good" }]] }] })).toString("utf8");
    expect(doc).toContain("\u200E−14,622"); expect(doc).toContain("A&amp;B"); expect(doc.replace(/<[^>]+>/g, "")).toContain("في الشهر 5. ثم يزيد");
  });
});
