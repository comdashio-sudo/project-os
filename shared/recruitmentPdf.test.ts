import { describe, expect, it } from "vitest";
import "../client/public/tools/recruitment-assistant/pdf.js";

// Reading a CV's PDF from the shapes on its page. The one rule: a word or a figure comes out as it was typed, or the file is refused; never quietly wrong. Made-up people only.
const P = (globalThis as any).CvPdf;
/** Words as they stand on the paper from left to right; an array is a word's shapes, also from left to right (a shape may hold two letters). */
const put = (words: (string | string[])[], y: number, x = 50, gap = 3) => {
  const out: any[] = []; words.forEach(w => { (typeof w === "string" ? [...w] : w).forEach(t => { out.push({ t, x, y, w: 5, s: 10 }); x += 5; }); x += gap; }); return out;
};
/** An Arabic word as it is drawn: its last letter leftmost. */
const ar = (w: string) => [...w].reverse();
const one = (words: (string | string[])[]) => P.page(put([...words], 700).concat(put([ar("السيرة"), ar("الذاتية"), ar("للتجربة"), ar("والمثال"), ar("المهارات"), ar("الشخصية")], 600)))[0];

describe("cv pdf: letters", () => {
  it("keeps two letters drawn as one shape in their own order", () => {
    expect(one([["ة", "بر", "خ"]])).toBe("خبرة");
    expect(one([["ﺕ", "ﻻ", "ﻭ", "ﺎ", "ﻘ", "ﻤ", "ﻠ", "ﻟ"]])).toBe("للمقاولات");
  });
  it("tells a bare waw from one with a hamza of its own", () => {
    const w = [{ t: "ؤ", x: 50, y: 700, w: 5, s: 10, bare: "w" }, { t: "م", x: 55, y: 700, w: 5, s: 10 }];
    const rest = put([ar("السيرة"), ar("الذاتية")], 600);
    expect(P.page([...w, ...rest])[0]).toBe("مو");
    expect(P.page([...w, { t: "ٔ", mark: 1, n: 1, x: 52, y: 707, from: 701, w: 0, s: 10 }, ...rest])[0]).toBe("مؤ");
  });
  it("drops a vowel mark drawn apart and a stroke that stretches a word", () => {
    const l = put([["ا", "ف", "ظ", "ـ", "و", "م"]], 700); l.push({ t: "ً", x: 50, y: 706, w: 5, s: 10 });
    expect(P.page([...l, ...put([ar("كل"), ar("شهر")], 600)])).toEqual(["موظفا", "شهر كل"]);
  });
});

describe("cv pdf: the order of a line", () => {
  it("reads Arabic with Latin words and figures as they were typed", () => {
    expect(one(["Excel", ar("في")])).toBe("في Excel");
    expect(one(["STEP،", "2026", ar("اختبار")])).toBe("اختبار STEP، 2026");
    expect(one(["SQL", "Server", ["و"], "Power", "BI", ar("إجادة")])).toBe("إجادة Power BI و SQL Server");
    expect(one(["PMP", "(Project", "Management)،", ar("شهادة")])).toBe("شهادة PMP (Project Management)،");
  });
  it("keeps every figure whole and on its side", () => {
    expect(one([ar("ريال"), "1,250,000", ar("ميزانية")])).toBe("ميزانية 1,250,000 ريال");
    expect(one(["2019", "،5", ar("من"), "4.2", ar("المعدل")])).toBe("المعدل 4.2 من 5، 2019");
    expect(one([ar("خلال"), "%12", ar("الهدر")])).toBe("الهدر 12% خلال");
    expect(one([ar("خلال"), "12%", ar("الهدر")])).toBe("الهدر 12% خلال");
    expect(one(["2021", "-", "2019"])).toBe("2019 - 2021");
    expect(one(["2019", "-", "2021", ar("من")])).toBe("من 2019 - 2021");
    expect(one(["0500000000", "|", "name@example.com"])).toContain("name@example.com");
  });
  it("does not split a figure by a space that lies on it", () => {
    const l = put(["38,500", ar("استرجاع")], 700); l.push({ t: " ", x: 50, y: 700, w: 3, s: 10 }, { t: " ", x: 46, y: 700, w: 3, s: 10 });
    expect(P.page([...l, ...put([ar("السيرة")], 600)])[0]).toBe("استرجاع 38,500");
  });
});

describe("cv pdf: columns", () => {
  const job = (y: number) => [...put([ar("المثال"), ar("شركة"), ar("محاسب")], y, 380), ...put(["2021", "-", "2019"], y, 50)];
  it("keeps a date beside its job on the job's line", () => {
    const l = P.page([700, 680, 660, 640, 620].flatMap(job)); expect(l).toHaveLength(5); expect(l[0]).toBe("محاسب شركة المثال\t2019 - 2021");
  });
  it("does not lift long dates out of a short page, nor titles away from them", () => {
    const rows = [0, 1, 2].flatMap(k => [...put([ar("محاسب")], 700 - k * 60, 260), ...put(["2021", ar("يناير"), "-", "2019", ar("فبراير")], 700 - k * 60, 50), ...put([ar("متابعة"), ar("الفواتير")], 680 - k * 60, 50)]);
    const l = P.page(rows); expect(l).toHaveLength(6); expect(l.filter((t: string) => t.startsWith("محاسب\t"))).toHaveLength(3);
  });
  it("reads two columns one after the other", () => {
    const main = [ar("محاسب"), ar("مراجع"), ar("مدير"), ar("مشرف"), ar("منسق"), ar("كاتب")], side = [ar("التفاوض"), ar("الحزم"), ar("اللغات"), ar("التنظيم")];
    const l = P.page([...main.flatMap((w, i) => put([ar("المثال"), ar("شركة"), ar("لدى"), ar("سنوات"), ar("بخبرة"), w], 700 - i * 20, 300)), ...side.flatMap((w, i) => put([w], 690 - i * 26, 60))]);
    expect(l).toHaveLength(10); expect(l[0]).toBe("محاسب بخبرة سنوات لدى شركة المثال"); expect(l.slice(6)).toEqual(["التفاوض", "الحزم", "اللغات", "التنظيم"]);
  });
  it("reads a line spread over the width as one sentence", () => {
    const wide = (y: number) => put([ar("المثال"), ar("شركة"), ar("مدير")], y, 50, 200), l = P.page([700, 680, 660, 640].flatMap(wide));
    expect(l).toEqual(Array(4).fill("مدير شركة المثال"));
  });
});

describe("cv pdf: what it refuses", () => {
  it("drops an icon, and keeps a hidden letter visible so that the file is refused", () => {
    expect(one([ar("جدة"), "\ufffd"])).toBe("جدة");
    expect(one([["ة", "\ufffd", "ل", "م", "ع"]])).toBe("عمل\ufffdة");
  });
  it("says when a file holds no text, or hides its letters", () => {
    expect(P.reads([])).toEqual({ ok: false, why: "none" });
    expect(P.reads(["محاسب بخبرة في حسابات الشركات والمقاولات الكبيرة وإعداد التقارير"])).toEqual({ ok: true });
    expect(P.reads(["محاسب بخ\ufffdرة في حسابات الشركات والمقاولات الكبيرة وإعداد التقارير"])).toEqual({ ok: false, why: "broken" });
  });
});
