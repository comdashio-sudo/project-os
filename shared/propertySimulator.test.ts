// Property Simulator (client/public/tools/property-simulator): the home worked out here a second way, from the rules in words, and compared with what the tool
// shows; its limits tried on both sides; what it asks for and refuses; and an Excel file made of formulas, never of a figure that can't be traced.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

/* eslint-disable @typescript-eslint/no-explicit-any */
const at = "client/public/tools/", box: any = { console };
box.globalThis = box;
const load = (file: string) => { const module = { exports: {} as any }; runInNewContext(`(function(module,exports){${readFileSync(at + file, "utf8")}\n})`, box)(module, module.exports); return module.exports; };
const E = load("property-simulator/engine.js"); box.PropertyEngine = E; box.FeasOffice = load("feasibility-builder/office.js"); const book = load("property-simulator/book.js");

let seed = 23; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)], between = (a: number, b: number) => Math.round(a + rnd() * (b - a));
function invented() {
  const price = between(200, 3000) * 1000, cash = rnd() < 0.25, down = pick([10, 20, 30, 50]), years = between(5, 25), loan = price * (1 - down / 100);
  return Object.assign(E.blank(), { price, buy: pick([0, 5, 7.5]), extra: pick(["", 20000]), cash, down, rateKind: "rate", rate: pick([0, 3.5, 4.5, 6.25]), pay: Math.round(loan / years / 12 * 1.5), years, early: pick(["", 3]), rent: Math.round(price * pick([0.03, 0.05, 0.08]) / 12), rentEvery: pick([1, 3, 6, 12]), wait: pick(["", 2, 5]), empty: pick([0, 1, 1.5, 2]), upkeep: pick([5, 10]), fees: pick(["", 2500]), rentUp: pick(["", 2, -1]), hold: between(1, 30), priceUp: pick([0, 2, -2]), sell: pick(["", 2.5]) });
}
/** The money year by year from the words, with the loan in closed form instead of walked. */
function again(h: any, alt: number) {
  const z = (v: any) => (typeof v === "number" ? v : 0), D = h.cash ? 1 : h.down / 100, L = h.price * (1 - D), n = h.cash ? 0 : h.years * 12, i = z(h.rate) / 1200; let grow = 0; for (let k = 0; k < n; k++) grow = (grow + 1) / (1 + i);
  const pay = n ? L / grow : 0, own = h.price * (D + h.buy / 100) + z(h.extra), k = Math.min(n, 12 * h.hold), owe = n ? Math.max(0, i ? L * (1 + i) ** k - pay * ((1 + i) ** k - 1) / i : L - pay * k) : 0;
  const sale = h.price * (1 + h.priceUp / 100) ** h.hold * (1 - z(h.sell) / 100) - owe - owe * i * z(h.early), net = Array.from({ length: h.hold }, (_, y) => h.rent * (1 + z(h.rentUp) / 100) ** y * Math.max(0, 12 - h.empty - (y ? 0 : z(h.wait))) * (1 - h.upkeep / 100) - z(h.fees) - pay * Math.max(0, Math.min(12, n - 12 * y)));
  return { own, pay, sale, net, gain: net.reduce((a, b) => a + b, 0) + sale - own, here: net.reduce((a, b) => a * (1 + alt) + b, 0) + sale, there: own * (1 + alt) ** h.hold };
}
const near = (a: number, b: number) => Math.abs(a - b) <= 0.02 + Math.abs(b) * 1e-8;

describe("property simulator on the visitor's own figures", () => {
  it("400 invented homes: own money, instalment, each year, the sale, the gain and the other place are the same worked out a second way", () => {
    for (let t = 0; t < 400; t++) {
      const h = invented(), alt = pick([0, 0.04, 0.07]), r = E.run(E.plan(h, alt * 100)), a = again(h, alt), say = JSON.stringify(h);
      for (const k of ["own", "sale", "gain", "here", "there"] as const) expect(near(r[k], a[k]), `${k} ${r[k]} ${a[k]} ${say}`).toBe(true);
      if (!h.cash) expect(near(r.pay, a.pay), say).toBe(true); r.years.forEach((y: any, i: number) => expect(near(y.net, a.net[i]), `year ${i + 1} ${say}`).toBe(true));
      if (r.irr !== null) expect(Math.abs(E.npv(r.irr, r.flows)), say).toBeLessThan(Math.max(1, a.own * 1e-6));
      expect(near(r.months.at(-1).cash, a.net.reduce((x, y) => x + y, 0)), `the months add up to the years ${say}`).toBe(true); expect(near(-r.low, Math.max(0, ...r.months.map((m: any) => -m.cash))), say).toBe(true);
    }
  });
  it("a bank's instalment gives back the rate it was made of, and one that can't clear the loan is refused", () => {
    for (const rate of [0, 0.02, 0.045, 0.0625, 0.12]) expect(E.rateOf(448000, E.pmt(448000, rate, 240), 240)).toBeCloseTo(rate, 6);
    const h = { ...invented(), cash: false, price: 750000, down: 30, years: 20, rateKind: "pay" }; expect(E.plan({ ...h, pay: 2000 }, 4).bad).toBe("payLow"); expect(E.plan({ ...h, pay: 90000 }, 4).bad).toBe("payHigh"); expect(E.plan({ ...h, downKind: "sar", down: 800000 }, 4).bad).toBe("down");
  });
  it("each limit holds on its own side and breaks one step past it", () => {
    let seen = 0; for (let t = 0; t < 60; t++) {
      const p = E.plan(invented(), 4), x = E.limits(p), win = (ch: object) => E.run({ ...p, worth0: p.price, ...ch }).edge >= 0;
      for (const [k, step] of [["price", 1000], ["rent", -10], ["empty", 0.1], ["rate", 0.0005], ["priceUp", -0.001]] as const) if (typeof x[k] === "number" && Number.isFinite(x[k])) { seen++; expect(win({ [k]: x[k] }), `${k} ${x[k]}`).toBe(true); expect(win({ [k]: x[k] + step * 1.01 }), `${k} past ${x[k]}`).toBe(false); }
    } expect(seen).toBeGreaterThan(80);
  });
  it("NEGATIVE: an empty box is asked for, never taken for 0; what is counted as 0 is named; an unclear figure is not read", () => {
    expect(E.missing(E.blank())).toEqual(["price", "buy", "down", "rate", "years", "rent", "empty", "upkeep", "hold"]); expect(E.missing({ ...E.blank(), cash: true })).toEqual(["price", "buy", "rent", "empty", "upkeep", "hold"]);
    expect(E.skipped({ ...E.blank(), cash: true })).toEqual(["extra", "wait", "fees", "rentUp", "priceUp", "sell"]); for (const t of ["48.000.5", "1,2,3", "abc", "12-3", ""]) expect(E.amount(t), t).toBeNull(); expect(E.amount("٧٥٠٬٠٠٠")).toBe(750000); expect(E.amount("640,000 ر.س")).toBe(640000);
  });
  it("with no loan the dearer finance is nobody's worry, and a falling plan is not made better by «never rises»", () => {
    const cash = E.plan({ ...invented(), cash: true, priceUp: -2 }, 4); expect(E.rank(cash).map((f: any) => f.id)).not.toContain("rate"); expect(E.rank(cash).every((f: any) => f.gain <= 1e-6)).toBe(true);
  });
  it("the Excel file: every figure outside the first sheet and the yellow cells is a formula, and a second home fills its own column", () => {
    const text = Buffer.from(book.book({ homes: [invented(), invented()], names: ["A", "B"], alt: 4, lang: "ar", note: "", chosen: 1 })).toString("utf8"), sheets = text.split("<worksheet ").slice(1).map(s => s.slice(0, s.indexOf("</worksheet>")));
    expect(sheets).toHaveLength(6); const bare = (s: string) => (s.match(/<c r="[A-Z]+\d+" s="\d+"><v>/g) ?? []).length; // a number with no formula
    expect(bare(sheets[0])).toBe(1); // the home chosen
    expect(bare(sheets[2])).toBe(5); // the five worries' strength
    expect(bare(sheets[3])).toBe(30); expect(bare(sheets[4])).toBe(720); expect(bare(sheets[5])).toBe(24 + 31); // the counters of years, months and homes
    expect(text).not.toMatch(/NaN|undefined|Infinity/);
  });
});

describe("figures in words and an advertisement", () => {
  it.each([["750 ألف", 750000], ["1.2 مليون", 1200000], ["مليون و200 ألف", 1200000], ["مليون ونص", 1500000], ["نص مليون", 500000], ["مليونين", 2000000], ["85 الف ريال", 85000], ["750k", 750000], ["1.25 million", 1250000], ["٩٢٠ ألف", 920000]])("«%s» is %d", (t, n) => { expect(E.amount(t)).toBe(n); });
  it.each(["ألف", "m", "مليون ومئتين", "750 ألف و", "2 3 ألف", "1.200 ألف مليون"])("«%s» is not guessed", t => { expect(E.amount(t)).toBeNull(); });
  it.each([
    ["شقة للبيع في حي النرجس\nالمساحة 145 متر\n3 غرف، الدور الثاني\nالسعر 850 ألف ريال\nمؤجرة بـ 48 ألف سنوياً\nرقم الترخيص 7200123456\nللتواصل 0551234567", { price: 850000, rent: 48000, rentKind: "year", kind: "flat", place: "حي النرجس" }],
    ["فيلا للبيع بحي العارض، المطلوب مليون و٦٥٠ ألف، غير مؤجرة", { price: 1650000, kind: "villa", place: "حي العارض" }],
    ["عمارة للبيع حي ظهرة لبن السعر 3.2 مليون الدخل 210 الف", { price: 3200000, rent: 210000, rentKind: "year", kind: "building", place: "حي ظهرة لبن" }],
    ["Apartment for sale, 130 sqm, SAR 780,000, rented at 4,200 a month", { price: 780000, rent: 4200, rentKind: "month", kind: "flat" }],
    ["شقة تمليك سعر المتر 5,500 المساحة 140 السعر 770,000 الدفعة الأولى 77,000 القسط 3,900 شهري", { price: 770000, kind: "flat" }],
  ])("an advertisement gives what stands beside its word: %s", (t, want) => { expect(E.ad(t)).toEqual({ left: [], ...want }); });
  it("a bid is not the asking price, a rent is not a price, and a metre's price needs one area", () => {
    expect(E.ad("السوم وصل ٢ مليون و٣٥٠ الف\nالبيع على ٢ مليون و٤٠٠ الف")).toEqual({ left: [], price: 2400000, bid: 2350000 });
    expect(E.ad("شقة السوم 600 الف")).toEqual({ left: ["600 الف"], kind: "flat" });
    expect(E.ad("محل تجاري للبيع مؤجر بعقد 5 سنوات بمبلغ 85 ألف سنوي والبيع بـ 1.1 مليون")).toEqual({ left: [], price: 1100000, rent: 85000, rentKind: "year", kind: "shop" });
    expect(E.ad("دور أرضي للبيع بحي طويق، 250 متر، سعر المتر 3,200 ريال")).toEqual({ left: [], price: 800000, by: [250, 3200], kind: "floor", place: "حي طويق" });
    expect(E.ad("أرض وفيلا 300 متر و 420 متر سعر المتر 3,200").price).toBe(undefined);
    expect(E.ad("السعر: 1,250,000\nكان 1,400,000\nمؤجرة 5,800 شهريا حتى 2027")).toEqual({ left: [], price: 1250000, rent: 5800, rentKind: "month" });
    expect(E.ad("شقة للبيع 3 غرف. السعر من 650 الف الى 700 الف حسب الدور")).toEqual({ left: ["650 الف", "700 الف"], kind: "flat" });
    expect(E.ad("شقة. قيمة التقييم 900 ألف. المطلوب 840 ألف")).toEqual({ left: [], price: 840000, kind: "flat" });
  });
  it("two prices, or a rent with no period beside no price, are handed back and not chosen", () => { expect(E.ad("شقة للبيع بسعر 600 الف والحد 650 الف مؤجرة 36000")).toEqual({ left: ["600 الف", "650 الف", "36000"], kind: "flat" }); expect(E.ad("دور للبيع بسعر 750 مؤجر 40")).toEqual({ left: [], kind: "floor" }); });
});
