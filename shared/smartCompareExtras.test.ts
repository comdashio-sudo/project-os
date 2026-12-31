// Smart Compare (client/public/tools/smart-compare), 31 Dec 2026: the price a buyer pays is the lines, less the discount, plus the delivery.
// Before, a written discount and a delivery charge were left out, and an ordinary purchase could name the wrong supplier as the cheapest.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Item = { name: string; unit?: string; qty: number; price: number; total: number };
type Proof = { settled: boolean; needStyle?: object; numStyle: string | null; lines: { kind: string; settled?: boolean; read?: Item }[]; unread: number[] };
type Extra = { kind: "disc" | "ship"; pct: number | null; amt: number | null; sure: boolean };
type Meta = { vatIncluded?: boolean; disc?: { pct?: number; amt?: number } | null; ship?: number | null; paymentDays?: number; warrantyMonths?: number };
type Sup = { s: number; goodsEx: number; discEx: number; shipEx: number; totalEx: number; totalInc: number; complete: boolean };
type Result = { sup: Sup[]; single: Sup; practical: { totalEx: number; used: number[]; lostDisc: number[] } };
type Engine = {
  proveQuote: (text: string) => Proof; extrasOf: (pv: Proof, sum: number) => Extra[];
  matchScore: (a: string, b: string) => number; clearMatch: (a: string, b: string) => boolean; unlike: (names: string[], show?: boolean) => string[][]; worthSplit: (r: Result) => boolean;
  align: (sups: { items: Item[] }[]) => object[]; compare: (sups: { name: string; items: Item[]; meta: Meta }[], groups: object[], o: { overhead: number }) => Result;
  insights: (r: Result, lang: string) => { summary: string; insights: { title: string; body: string }[] }; negotiationText: (r: Result, s: number, lang: string) => string;
};
const load = (): Engine => {
  const context: Record<string, unknown> = {};
  context.window = context;
  const run = (file: string) => runInNewContext(readFileSync(file, "utf8"), context, { filename: file });
  context.module = { exports: {} }; run("client/public/tools/smart-compare/kit.js"); context.DK = (context.module as { exports: unknown }).exports; delete context.module;
  run("client/public/tools/smart-compare/engine.js");
  return context.SmartCompareEngine as Engine;
};
const E = load();
const extras = (line: string, sum = 1000, more = "") => E.extrasOf(E.proveQuote(`صنف | 10 | 100 | 1000\n${line}\n${more}`), sum).map(x => [x.kind, x.pct, x.amt, x.sure]);
const plain = (x: unknown) => JSON.parse(JSON.stringify(x));

const CHAIRS = ["شركة الركن الهادئ", "البيان | الكمية | سعر الوحدة | الإجمالي", "كرسي مكتب شبكي بمسند رأس | 12 | 385 | 4,620", "مكتب موظف 140×70 سم | 10 | 640 | 6,400", "طاولة اجتماعات 240 سم | 1 | 2,150 | 2,150", "خزانة ملفات 4 أدراج | 6 | 520 | 3,120", "كرسي انتظار ثلاثي | 4 | 590 | 2,360", "المجموع 18,650", "خصم 5% 932.50", "الصافي 17,717.50"].join("\n");
const HOUSE = ["مؤسسة دار المكاتب", "الأسعار شاملة ضريبة القيمة المضافة", "1) كرسي شبك مكتبي مع سنادة راس  عدد 12  سعر 460  = 5,520", "2) مكتب 140*70 خشب ميلامين  عدد 10  سعر 690  = 6,900", "3) طاولة إجتماعات 2.4 متر  عدد 1  سعر 2,300  = 2,300", "4) دولاب ملفات اربع دروج حديد  عدد 6  سعر 630  = 3,780", "5) كراسي انتظار 3 مقاعد  عدد 4  سعر 720  = 2,880", "الإجمالي 21,380", "توصيل وتركيب مجاني"].join("\n");
const items = (text: string) => E.proveQuote(text).lines.filter(l => l.settled).map(l => l.read as Item);
const office = () => {
  const sups = [{ name: "الركن", items: items(CHAIRS), meta: { vatIncluded: false, disc: { pct: 0.05 }, ship: 450, paymentDays: 0, warrantyMonths: 12 } }, { name: "دار المكاتب", items: items(HOUSE), meta: { vatIncluded: true, disc: null, ship: 0, paymentDays: 30, warrantyMonths: 24 } }];
  return E.compare(sups, E.align(sups), { overhead: 0 });
};

describe("smart compare: discount and delivery are read from the quote", () => {
  it("counts a plain figure, and one the quote's own totals prove", () => {
    expect(plain(extras("خصم 5%"))).toEqual([["disc", 0.05, null, true]]);
    expect(plain(extras("خصم 50", 1000, "الصافي 950"))).toEqual([["disc", null, 50, true]]);
    expect(plain(extras("رسوم التوصيل 300 ريال"))).toEqual([["ship", null, 300, true]]);
    expect(plain(extras("Free delivery"))).toEqual([["ship", null, 0, true]]);
    expect(plain(extras("الأسعار شاملة التوصيل"))).toEqual([["ship", null, 0, true]]);
  });
  it("NEGATIVE: a condition, or an amount nothing proves, waits for the buyer", () => {
    for (const line of ["خصم 5% عند الدفع النقدي", "خصم 50", "التوصيل 450 ريال داخل الرياض", "توصيل مجاني للطلبات فوق 5000", "shipping 150 per trip"]) expect(extras(line).map(x => x[3]), line).toEqual([false]);
  });
  it("NEGATIVE: days, totals after the discount and goods are not money added to the quote", () => {
    for (const line of ["التوصيل خلال 5 أيام", "ڈیلیوری 7 کاروباری دن", "Delivery 2 weeks", "الإجمالي بعد الخصم 950", "الأسعار لا تشمل التوصيل", "صندوق توصيل 12 حبة 85"]) expect(extras(line), line).toEqual([]);
  });
});

describe("smart compare: the cheapest is the one the buyer pays least", () => {
  it("5% off and 450 delivery turn an office order round, to the halala", () => {
    const r = office();
    expect(r.sup[0].goodsEx).toBeCloseTo(18650, 6); expect(r.sup[1].goodsEx).toBeCloseTo(21380 / 1.15, 6);
    expect(r.sup[1].goodsEx).toBeLessThan(r.sup[0].goodsEx); // on the lines alone the second looked cheaper
    expect(r.single.s).toBe(0); expect(r.single.totalInc).toBeCloseTo((18650 * 0.95 + 450) * 1.15, 6);
    const said = E.insights(r, "ar");
    expect(said.summary).toContain("«الركن»"); expect(said.insights.some(i => i.title.includes("غيّرا الأرخص"))).toBe(true);
    expect(said.insights.some(i => i.title.includes("«دار المكاتب» أغلى") && i.body.includes("24 شهراً"))).toBe(true);
    expect(E.negotiationText(r, 0, "ar")).toContain("توصيل مجاني");
  });
  it("a discount on the whole quote is not counted when only part of it is bought, and delivery is paid once per supplier used", () => {
    const it2 = (name: string, price: number): Item => ({ name, unit: "حبة", qty: 1, price, total: price });
    const sups = [{ name: "أ", items: [it2("كرسي", 1000), it2("طاولة", 1000)], meta: { disc: { amt: 300 }, ship: 100 } }, { name: "ب", items: [it2("كرسي", 700), it2("طاولة", 1500)], meta: { ship: 50 } }];
    const r = E.compare(sups, E.align(sups), { overhead: 0 });
    expect(r.sup[0].totalEx).toBe(1800); expect(r.sup[1].totalEx).toBe(2250); // 2,000 less 300 plus 100; 2,200 plus 50
    expect(r.practical.totalEx).toBe(1800); expect(r.practical.used.length).toBe(1); // split: 700 + 1,000 + 150 = 1,850, dearer once the discount goes
  });
  it("a split that saves under 2% is not recommended", () => {
    expect(E.worthSplit({ single: { totalEx: 18167.5 }, practical: { used: [0, 1], saving: 193 } } as unknown as Result)).toBe(false);
    expect(E.worthSplit({ single: { totalEx: 18167.5 }, practical: { used: [0, 1], saving: 400 } } as unknown as Result)).toBe(true);
  });
});

describe("smart compare: fewer questions, none of them guessed", () => {
  it("a line's own arithmetic, or a total grouped with commas, says how the quote writes its numbers", () => {
    expect(E.proveQuote("كرسي عدد 12 سعر 460 = 5,520\nالإجمالي 5,520").settled).toBe(true);
    expect(E.proveQuote("كرسي مكتب 12 حبة 350 = 4,200").lines[0].read).toMatchObject({ qty: 12, price: 350, total: 4200 });
    expect(E.proveQuote("4 pcs HP M404 laser printer, unit price 1,190 total 4,760").lines[0].read).toMatchObject({ name: "HP M404 laser printer", qty: 4, price: 1190 });
  });
  it("NEGATIVE: dots that read two ways are still asked", () => {
    for (const q of ["Tile | 120 m2 | 1.250 | 150.000\nTotal 150.000", "Sand | 2.5 m3 | 1.200 | 3.000\nTotal 3.000"]) { const r = E.proveQuote(q); expect(r.needStyle, q).toBeTruthy(); expect(r.settled, q).toBe(false); }
  });
  it("a date or phone line is the quote's heading, goods that open with the same word are not", () => {
    expect(E.proveQuote("جوال 0551234567").lines[0].kind).toBe("doc"); expect(E.proveQuote("جوال سامسونج 5 حبة 600").lines[0].kind).toBe("cand"); expect(E.proveQuote("Date syrup 10 kg 45").lines[0].kind).toBe("cand");
  });
});

describe("smart compare: the same item in other words", () => {
  it("office goods, sizes in other units and numbers in words match", () => {
    for (const [a, b] of [["طاولة اجتماعات 240 سم", "طاولة إجتماعات 2.4 متر"], ["خزانة ملفات 4 أدراج", "دولاب ملفات اربع دروج"], ["كرسي مكتب بمسند رأس", "كرسي مكتبي مع سنادة رأس"], ["كرسي انتظار ثلاثي", "كراسي انتظار 3 مقاعد"], ["شاشة 24 بوصة", "Monitor 24 inch"]]) expect(E.clearMatch(a, b), `${a} | ${b}`).toBe(true);
  });
  it("NEGATIVE: another size, colour or material is never confirmed with the clear ones", () => {
    for (const [a, b] of [["خزانة ملفات 4 أدراج", "خزانة ملفات 3 أدراج"], ["مكتب 140×70 سم", "مكتب 140×80 سم"], ["كرسي مكتب شبكي", "كرسي مكتب جلد"], ["حبر طابعة أسود", "حبر طابعة أزرق"], ["مكيف سبليت 18000", "مكيف سبليت 24000"], ["كرسي مكتب", "كرسي مكتب 2 متر"]]) { expect(E.clearMatch(a, b), `${a} | ${b}`).toBe(false); }
    expect(E.matchScore("كرسي مكتب شبكي", "كرسي مكتب جلد")).toBeLessThan(0.5);
  });
});

describe("one tap never joins two things that differ in a word (quality, 2026-12-31)", () => {
  it.each([
    ["كرسي مكتب شبكي بمسند رأس", "كرسي مكتب شبكي"],
    ["كرسي مكتب دوار", "كرسي مكتب ثابت"],
    ["كرسي مكتب بمساند يد", "كرسي مكتب بدون مساند يد"],
    ["طابعة ليزر ملونة", "طابعة ليزر أبيض وأسود"],
    ["مكتب 140×70 خشب ميلامين", "مكتب 140×70 خشب طبيعي"],
    ["سرير طبي كهربائي", "سرير طبي يدوي"],
    ["دولاب ملفات 4 أدراج حديد", "خزانة ملفات 4 أدراج"],
    ["مكيف سبليت 18000 بارد", "مكيف سبليت 18000 حار بارد"],
    ["مكيف سبليت 18000 انفرتر", "مكيف سبليت 18000"],
    ["لابتوب ديل i5 8 جيجا", "لابتوب ديل i7 8 جيجا"],
    ["لابتوب ديل 15 بوصة", "لابتوب اتش بي 15 بوصة"],
    ["اسمنت بورتلاندي 50 كجم", "اسمنت مقاوم 50 كجم"],
    ["دهان داخلي 18 لتر", "دهان خارجي 18 لتر"],
    ["دهان داخلي مطفي 18 لتر", "دهان داخلي لامع 18 لتر"],
    ["بلاط 60×60 درجة أولى", "بلاط 60×60 درجة ثانية"],
    ["بلاط 60×60 درجة أولى", "بلاط 60×60"],
    ["طاولة قابلة للطي 180 سم", "طاولة 180 سم"],
    ["كرسي بعجلات", "كرسي بدون عجلات"],
    ["كيبل نحاس 4 مم2", "كيبل ألمنيوم 4 مم2"],
    ["ورق A4 80 جرام", "ورق A4 70 جرام"],
    ["ورق A4 80 جرام", "ورق A3 80 جرام"],
    ["حبر أصلي HP 12A", "حبر متوافق HP 12A"],
    ["باب خشب 90 سم مع إطار", "باب خشب 90 سم"],
    ["شاشة 24 بوصة لمس", "شاشة 24 بوصة"],
    ["كاميرا مراقبة لاسلكية 4 ميجا", "كاميرا مراقبة سلكية 4 ميجا"],
    ["Office chair with armrests", "Office chair without armrests"],
    ["Laser printer color", "Laser printer mono"],
    ["Split AC 18000 BTU inverter", "Split AC 18000 BTU"],
    ["Steel cabinet 4 drawers", "Wooden cabinet 4 drawers"],
    ["LED light 12W dimmable", "LED light 12W"],
    ["زيت محرك 5W30 4 لتر", "زيت محرك 5W40 4 لتر"],
    ["ثلاجة 12 قدم", "ثلاجة 14 قدم"],
    ["كرسي غير قابل للتعديل", "كرسي قابل للتعديل"],
    ["دفتر 100 ورقة", "دفتر 200 ورقة"],
    ["مروحة سقف", "مروحة عمودية"],
    ["حليب كامل الدسم 1 لتر", "حليب خالي الدسم 1 لتر"],
    ["كرسي بمسند", "كرسي بمساند يد"],
    ["باب خارجي", "باب داخلي"],
    ["كرسي طلابي", "كرسي طالب خشبي"],
    ["طاولة بيضاء", "طاولة بيضاوية"],
    ["مكتب مدير", "مكتب مديرين فاخر"],
    ["خزانة حديدية", "خزانة خشبية"],
    ["مضخة ماء 1 حصان", "مضخة هواء 1 حصان"],
    ["كيبل كهرباء 4 مم2", "كيبل شبكة 4 مم2"],
  ])("%s is not joined with %s", (a, b) => { expect(E.clearMatch(a, b)).toBe(false); expect(E.clearMatch(b, a)).toBe(false); });
  it("says what each quote leaves out, in the other quote's words, and not across languages", () => {
    expect(E.unlike(["كرسي مكتب شبكي بمسند رأس", "كرسي مكتب شبكي"])).toEqual([[], ["بمسند", "رأس"]]);
    expect(E.unlike(["كرسي مكتب", "Office chair black"], true)).toEqual([[], []]);
  });
  it("recommends nothing while a card waits: the page holds the decision and the exports", () => {
    const app = readFileSync("client/public/tools/smart-compare/app.js", "utf8");
    expect(app).toContain("st.groups.some(g => !g.ok)) { const w = st.groups.filter(g => !g.ok).length; hold.push(F('holdCards', w)); }");
    expect(app.match(/holdCards:/g)).toHaveLength(3);
  });
});

describe("smart compare: two kinds on one card, and what a total says about VAT", () => {
  const X = E as unknown as { variants: (n: string[]) => number[][] | null; prefer: (g: object[], gi: number, keep: number[]) => { members: Record<string, number>; alt: Record<string, number> }[]; unprefer: (g: object) => { members: object; alt: object }; contents: (i: object) => { c: Record<string, number> }; parseQuote: (t: string) => { meta: Meta }; compare: Engine["compare"]; memo: (r: Result, l: string) => string[] };
  it.each([
    [["قفازات نيتريل بدون بودرة M علبة 100", "قفازات لاتكس مقاس M (100 قطعة)", "قفازات نيتريل بدون بودرة مقاس M علبة 100"], [[0, 2], [1]]],
    [["سرير فحص طبي ثابت", "سرير فحص كهربائي"], [[0], [1]]],
    [["شاش معقم 10×10 علبة 100", "شاش طبي معقم 10x10 سم (100)"], null], // one only says less than the other
    [["كرسي مكتب", "Office chair black"], null],
  ])("kinds of %j", (names, want) => { expect(plain(X.variants(names))).toEqual(want); });
  it("keeps the other kind on the card with its price, in no total, and says so in three languages", () => {
    const it1 = (name: string, qty: number, price: number): Item => ({ name, qty, price, total: qty * price }), sups = [
      { name: "أ", items: [it1("سرير فحص ثابت", 2, 1850), it1("كمامة", 10, 14)], meta: { vatIncluded: false } }, { name: "ب", items: [it1("سرير فحص كهربائي", 2, 3900), it1("كمامة", 10, 15)], meta: { vatIncluded: false } }];
    const g = [{ members: { 0: 0, 1: 0 }, conf: {} }, { members: { 0: 1, 1: 1 }, conf: {} }], one = X.prefer(g, 0, [0]), r = X.compare(sups, one, { overhead: 0 });
    expect(plain(one[0].alt)).toEqual({ 1: 0 }); expect(r.sup[0].totalEx).toBe(3840); expect(r.sup[1].totalEx).toBe(150); expect(r.single.s).toBe(0);
    for (const L of ["ar", "en", "ur"]) expect(X.memo(r, L).join(" ")).toContain("سرير فحص كهربائي");
    expect(plain(X.unprefer(one[0]).members)).toEqual({ 0: 0, 1: 0 });
  });
  it("reads 70% as a strength and not as seventy litres", () => { expect(X.contents({ name: "معقم كحولي 70% لتر" }).c.l).toBeUndefined(); expect(X.contents({ name: "محلول كحولي 70% 1 لتر" }).c.l).toBe(1); });
  it("a discount for paying in cash is not a payment term, and its whole line is shown", () => {
    const t = "صنف | 10 | 100 | 1000\nخصم 3% عند الدفع نقداً"; expect(X.parseQuote(t).meta.paymentDays).toBeUndefined(); expect(X.parseQuote("الدفع نقداً").meta.paymentDays).toBe(0);
    expect(E.extrasOf(E.proveQuote(t), 1000)[0]).toMatchObject({ kind: "disc", sure: false, say: "خصم 3% عند الدفع نقداً" });
  });
  it.each([["الإجمالي شامل الضريبة", true, false], ["الإجمالي بعد الضريبة", true, false], ["الإجمالي قبل الضريبة", false, true], ["Total excl. VAT", false, true], ["الإجمالي غير شامل الضريبة", false, true], ["المجموع", false, false], ["Total incl. VAT", true, false], ["Total before VAT", false, true]])("a total named «%s»", (w, inc, ex) => {
    expect(E.proveQuote(`البيان | الكمية | سعر الوحدة | الإجمالي\nصنف | 10 | 100 | 1000\nثان | 2 | 50 | 100\n${w} | 1100`)).toMatchObject({ total: { basis: "same", inc, ex } });
  });
});

describe("smart compare: quotes laid out in ways it had not met (31 Dec), proven by their own figures or not at all", () => {
  const got = (t: string) => { const p = E.proveQuote(t); return { ok: p.settled, l: p.lines.filter(x => x.settled).map(x => [x.read!.name, x.read!.qty, Math.round(x.read!.price * 1e4) / 1e4, x.read!.total]) }; };
  it("«– 80 pax @ SAR 102.00 ... SAR 8,160.00»", () => { expect(got("Lunch buffet (6 mains) – 80 pax @ SAR 102.00 ... SAR 8,160.00\nWaiters – 4 @ SAR 300.00 ... SAR 1,200.00\nSubtotal SAR 9,360.00")).toEqual({ ok: true, l: [["Lunch buffet (6 mains)", 80, 102, 8160], ["Waiters", 4, 300, 1200]] }); });
  it("one under the other: Qty, Price, Total", () => { expect(got("Laptop stand\nQty: 15\nPrice: 89.00\nTotal: 1,335.00\nMouse\nQty: 15\nPrice: 55.00\nTotal: 825.00\nGrand Total: 2,160.00")).toEqual({ ok: true, l: [["Laptop stand", 15, 89, 1335], ["Mouse", 15, 55, 825]] }); });
  it("two figures a line, proven by the printed total in one way only", () => {
    expect(got("ثلاجة عرض - 1 - 4,800.00\nطاولة ستانلس 180×70 - 3 - 890.00\nالإجمالي قبل الضريبة 7,470.00")).toEqual({ ok: true, l: [["ثلاجة عرض", 1, 4800, 4800], ["طاولة ستانلس 180×70", 3, 890, 2670]] });
    expect(got("كروت شخصية 1000 كرت 180 ريال\nرول أب عدد 3 السعر 160 للحبة\nالمجموع بدون ضريبة: 660")).toEqual({ ok: true, l: [["كروت شخصية", 1000, 0.18, 180], ["رول أب", 3, 160, 480]] });
    // the second line says its own price for one; the first still says nothing of whether 180 is for one card or for all
    expect(got("كروت شخصية 1000 كرت 180 ريال\nرول أب عدد 3 السعر 160 للحبة\nالمجموع بدون ضريبة: 700").l).toEqual([["رول أب", 3, 160, 480]]);
  });
  it("NEGATIVE: two readings that both reach the total are asked, not chosen", () => { expect(got("قلم 2 حبة 10\nدفتر 2 حبة 10\nالإجمالي 30").l).toEqual([]); });
  it("a discount of its own on each row, and a pasted CSV", () => { expect(got('م,الصنف,الكمية,الوحدة,السعر,الخصم,الصافي\n1,ورق A4,50,كرتون,95,5%,"4,512.50"\n2,أقلام,20,علبة,18,,360\n,,,,,المجموع,"4,872.50"')).toEqual({ ok: true, l: [["ورق A4", 50, 90.25, 4512.5], ["أقلام", 20, 18, 360]] }); });
  it("Eastern digits drop no line, a price said first, and an optional row outside the total", () => {
    const p = E.proveQuote("البلك ٢٠ سم ٣ ريال الحبة العدد ٢٠٠٠"); expect(p.lines[0].kind).toBe("cand"); expect(got("الاسمنت ب ١٦ ريال الكيس تبغى ٢٠٠ كيس = ٣٢٠٠").l).toEqual([["الاسمنت", 200, 16, 3200]]);
    expect(got("Item | Qty | Price | Total\nPolo | 60 | 38 | 2,280\nLogo (optional) | 60 | 8 | 480\nTotal without optional: 2,280.00")).toEqual({ ok: true, l: [["Polo", 60, 38, 2280]] });
  });
});
