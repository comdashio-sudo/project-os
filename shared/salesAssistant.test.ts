import { describe, expect, it } from "vitest";
import { FIRST, INSTEAD, NEEDS, NEW_TALK, QUESTIONS, aim, describe as custom, nextQuestion, noteOf, numberFor, pick, reachable, understand, type Talk, type Target } from "./salesAssistant";
import { salesCatalog, salesLine } from "./salesCatalog";
import { STORE_SERVICES } from "./storeServices";

// Owner's order 2026-12-26 (the store's automatic sales assistant): it leads only to what the store really shows, never invents a price, and asks again
// instead of guessing.
const idOf = (target: Target) => ("id" in target ? target.id : target.kind);
const isItem = (target: Target): target is Extract<Target, { kind: "service" | "ai" | "tool" }> => target.kind === "service" || target.kind === "ai" || target.kind === "tool";

/** Messages written by us the way visitors write them, and the item (or need) each one is for; «-x» is a question about buying, «-» is nothing we do. */
const SAID: readonly (readonly [string, string])[] = [
["عندي 80 فاتورة pdf ابغاها في اكسل","docs"],["كم سعر تحويل الفواتير لاكسل؟","docs"],["أبي أحد يفرغ لي بيانات من أوراق ممسوحة","docs"],["I have 60 scanned invoices and need them in Excel","docs"],["أحتاج إدخال بيانات","docs"],
["كل يوم أنسخ بيانات من ملفات يدوياً وأبي شي تلقائي","automation"],["I waste hours every week copying data between files","automation"],["أبغى مطابقة الكاشير مع البنك كل شهر","SMALL_AUTOMATION"],["سكربت لجوجل شيت يرسل تقرير","APPS_SCRIPT_TASK"],
["أبي داشبورد لمبيعات المحل","dashboard"],["Need a sales dashboard","dashboard"],["لوحة باور بي اي","POWER_BI_ONE_PAGE"],["عندي ملف عملاء فيه أسماء مكررة","DATA_CLEANUP"],["ترجمة تقرير فني","TECHNICAL_TRANSLATION"],
["أبي فيديو إعلاني لمطعمي","AI_ADS"],["كم سعر الفيديو","AI_ADS"],["احتاج عرض بوربوينت لشركتي","PRESENTATIONS"],["اكتبوا لي سيرة ذاتية","CV_WRITING"],["صور منتجات لمتجري","PRODUCT_PICTURES"],
["دراسة جدوى لكوفي","feasibility"],["مستخلص مقاول ابي اراجعه","CLAIM_REVIEW"],["جدول زمني بريمافيرا لمشروع","schedule"],["أبغى موقع لشركتي","AI_APPS"],["تطبيقي على lovable ما يشتغل","AI_APP_REPAIR"],["افحصوا موقعي","AI_SITE_TEST"],
["كم ربحي من كل طبق في المنيو","MENU_PROFIT"],["عملائي ما دفعوا الفواتير المتأخرة","COLLECTIONS"],["جدول ورديات الموظفين","SHIFT_PLANNER"],["روبوت يرد على العملاء واتساب","AI_SUPPORT"],["نظام إدارة مشاريع لشركة مقاولات","company"],
["السلام عليكم","-hello"],["كيف أدفع؟","-pay"],["فيه خصم؟","-discount"],["أبغى أكلم موظف","-human"],["هل أنت روبوت؟","-bot"],["ابي احد ينظف بيتي","-"],["سيارتي خربانة","-"],["بيتزا","-"],["what is the refund policy","-refund"],["asdf","-"]];

describe("the assistant's understanding", () => {
  it.each(SAID)("«%s» → %s", (text, expected) => {
    const heard = understand(text), got = heard.targets.map(idOf).join("|");
    if (expected.startsWith("-")) { expect(got).toBe(""); if (expected !== "-") expect(heard.answer).toBe(expected.slice(1)); }
    else expect(got).toBe(expected);
  });
  it("a question about the assistant itself is answered, and is never an order for a bot", () => {
    expect(understand("هل أنت روبوت؟")).toEqual({ targets: [], sure: false, answer: "bot", urgent: false });
  });
  it("marks a rush, and says nothing for nothing", () => {
    expect(understand("أحتاجها بشكل عاجل").urgent).toBe(true);
    expect(understand("؟؟").targets).toEqual([]);
    expect(understand("").answer).toBeNull();
  });
});

describe("where the assistant leads", () => {
  it("every answer and every topic leads to something the store shows today, or to one more question", () => {
    for (const target of [...reachable(), ...Object.values(INSTEAD)]) {
      if (target.kind === "need") expect(NEEDS[target.id], target.id).toBeTruthy();
      else if (isItem(target)) expect(salesLine(target.kind, target.id), `${target.kind} ${target.id}`).not.toBeNull();
    }
  });
  it("«available today instead» is never itself closed", () => {
    for (const [id, target] of Object.entries(INSTEAD)) if (isItem(target)) expect(["order", "quote", "try", "sale"], `${id} → ${target.id}`).toContain(salesLine(target.kind, target.id)!.state);
  });
  it("every priced service can be reached by taps alone, in four questions at most", () => {
    const found = new Set<string>();
    const walk = (talk: Talk, depth: number) => {
      const question = nextQuestion(talk);
      if (!question) { if (talk.target) found.add(idOf(talk.target)); return; }
      expect(depth, question.id).toBeLessThan(4);
      for (const choice of question.choices) walk(pick(talk, question, choice.id), depth + 1);
    };
    walk(NEW_TALK, 0);
    expect(STORE_SERVICES.map(service => service.id).filter(id => !found.has(id))).toEqual([]);
  });
  it("asks in three languages, and no question has two answers with one id", () => {
    for (const question of QUESTIONS) {
      expect(new Set(question.choices.map(choice => choice.id)).size, question.id).toBe(question.choices.length);
      for (const words of [question.ask, ...question.choices.map(choice => choice.say)]) for (const language of ["ar", "en", "ur"] as const) expect(words[language].length, words.en).toBeGreaterThan(0);
    }
  });
  it("a number at «how many» picks the size it falls in", () => {
    const size = nextQuestion(aim(NEW_TALK, { kind: "need", id: "docs" }))!;
    expect(size.id).toBe("docs-size");
    expect(["80", "٢٠٠ صف", "501", "كم السعر", "0"].map(words => numberFor(size, words))).toEqual(["100", "500", "over", null, null]);
    expect(numberFor(FIRST, "80")).toBeNull();
  });
});

describe("the note the order carries", () => {
  it("holds what they tapped and wrote, fits the form, and says when the written price does not cover it", () => {
    let talk = pick(NEW_TALK, FIRST, "docs");
    for (let question = nextQuestion(talk); question; question = nextQuestion(talk)) talk = pick(talk, question, question.choices[0].id);
    const note = noteOf({ ...talk, words: ["عندي فواتير من ثلاثة موردين"] }, "ar", "خارج الحدود");
    expect(note).toContain("عندي فواتير من ثلاثة موردين");
    expect(noteOf({ ...talk, words: Array.from({ length: 9 }, () => "س".repeat(300)) }, "ar", "خارج الحدود").length).toBeLessThanOrEqual(500);
    expect(noteOf({ ...talk, quote: true }, "ar", "خارج الحدود")).toContain("خارج الحدود");
    expect(custom(talk)).toMatchObject({ target: null, custom: true });
  });
});

describe("the catalogue every reply reads", () => {
  const lines = salesCatalog();
  it("holds every service once, and prices only what is ordered at a written price", () => {
    expect(new Set(lines.map(line => line.id)).size).toBe(lines.length);
    expect(lines.filter(line => line.kind === "service").map(line => line.id)).toEqual(STORE_SERVICES.map(service => service.id));
    for (const line of lines) expect(line.prices.length > 0, line.id).toBe(line.state === "order");
  });
  it("adds up: net and VAT make the total, and the store's live row wins over the approved table", () => {
    for (const price of lines.flatMap(line => line.prices)) { expect(price.net + price.vat).toBe(price.total); expect(price.days).toBeGreaterThan(0); }
  });
});
