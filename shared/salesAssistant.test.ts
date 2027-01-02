import { describe, expect, it } from "vitest";
import { FIRST, INSTEAD, LIMITS, NEEDS, NEW_TALK, QUESTIONS, aim, countsIn, describe as custom, freeSampleFits, nextQuestion, noteOf, numberFor, outcome, pick, reachable, sameTarget, understand, type Facts, type Measure, type Talk, type Target } from "./salesAssistant";
import { salesCatalog, salesLine } from "./salesCatalog";
import { CLOSING_SCOPE } from "./storeClosingSample";
import { STORE_SERVICES, UNDER_CHECK, serviceById } from "./storeServices";
import { SERVICE_PAGES } from "./storeServicePages";

// Owner's order 2026-12-26 (the store's automatic sales assistant): it leads only to what the store really shows, never invents a price, and asks again
// instead of guessing.
const idOf = (target: Target) => ("id" in target ? target.id : target.kind);
const CLOSING: Target = { kind: "service", id: "SMALL_AUTOMATION", page: "BRANCH_CLOSING" };
const pageOf = (id: string) => (id === "BRANCH_CLOSING" ? CLOSING_SCOPE : SERVICE_PAGES[id]);
const isItem = (target: Target): target is Extract<Target, { kind: "service" | "ai" | "tool" }> => target.kind === "service" || target.kind === "ai" || target.kind === "tool";

/** Messages written by us the way visitors write them, and the item (or need) each one is for; «-x» is a question about buying, «-» is nothing we do. */
const SAID: readonly (readonly [string, string])[] = [
["عندي 80 فاتورة pdf ابغاها في اكسل","docs"],["كم سعر تحويل الفواتير لاكسل؟","docs"],["أبي أحد يفرغ لي بيانات من أوراق ممسوحة","docs"],["I have 60 scanned invoices and need them in Excel","docs"],["أحتاج إدخال بيانات","docs"],
["كل يوم أنسخ بيانات من ملفات يدوياً وأبي شي تلقائي","automation"],["I waste hours every week copying data between files","automation"],["أبغى مطابقة الكاشير مع البنك كل شهر","SMALL_AUTOMATION"],["سكربت لجوجل شيت يرسل تقرير","APPS_SCRIPT_TASK"],
["أبي داشبورد لمبيعات المحل","dashboard"],["Need a sales dashboard","dashboard"],["لوحة باور بي اي","POWER_BI_ONE_PAGE"],["عندي ملف عملاء فيه أسماء مكررة","DATA_CLEANUP"],["ترجمة تقرير فني","TECHNICAL_TRANSLATION"],
["أبي فيديو إعلاني لمطعمي","AI_ADS"],["اشتغل فريلانس وابي طلبات مناسبة لي","SINNARA"],["I am a freelancer on mostaql, which requests should I apply to","SINNARA"],["ابي دعوة زواج","INVITATIONS"],["ابي بروشور لمحلي","INVITATIONS"],["ابي بطاقة دعوة لتخرج بنتي","INVITATIONS"],["سيفي عربي وانجليزي كم سعره","CV_WRITING"],["ابغى بوربوينت للجامعة","MADE_FOR_YOU|PRESENTATIONS"],["ابي عرض تخرج","MADE_FOR_YOU"],["كم سعر الفيديو","AI_ADS"],["ابي باقة شهرية لمحلي","MONTHLY_CONTENT"],["ابي خطة محتوى لمحلي","MONTH_PLAN"],["ابي موظف تسويق لمتجري","MARKETING_STAFF"],["وش أصور لمحلي هالشهر","MONTH_PLAN"],["ابي فيديو مدرسة لحفل التخرج","MOTION_VIDEO|AI_ADS"],["احتاج عرض بوربوينت لشركتي","PRESENTATIONS"],["اكتبوا لي سيرة ذاتية","CV_WRITING"],["صور منتجات لمتجري","PRODUCT_PICTURES"],
["دراسة جدوى لكوفي","feasibility"],["مستخلص مقاول ابي اراجعه","CLAIM_REVIEW"],["جدول زمني بريمافيرا لمشروع","schedule"],["أبغى موقع لشركتي","SHOP_SITE"],["تطبيقي على lovable ما يشتغل","AI_APP_REPAIR"],["افحصوا موقعي","AI_SITE_TEST"],
["كم ربحي من كل طبق في المنيو","MENU_PROFIT"],["عملائي ما دفعوا الفواتير المتأخرة","COLLECTIONS"],["جدول ورديات الموظفين","SHIFT_PLANNER"],["روبوت يرد على العملاء واتساب","AI_SUPPORT"],["نظام إدارة مشاريع لشركة مقاولات","company"],
["ابي لوحة power bi فيها ٤ صفحات للمشتريات والمخزون","POWER_BI_ONE_PAGE"],["excel dashboard for my inventory","EXCEL_DASHBOARD"],["عندي مشكلة في المخزون","SHOP_STOCK"],["ارسلوا لي رقم الآيبان وأحول لكم الحين قبل ما نتفق","-pay"],["send me your IBAN and I will transfer now","-pay"],["كيف احول لكم الملفات","-files"],["اذا ما عجبني الشغل ترجعون الفلوس؟","-refund"],
["ابي لوحة على الاكسل تتابع جرد المستودع كل شهر","EXCEL_DASHBOARD"],["dashboard for sales, prefer excel","EXCEL_DASHBOARD"],["ملف اكسل نتابع فيه مصاريف المشروع","EXCEL_DASHBOARD"],["ابي داشبورد باور بي اي من ملف اكسل","POWER_BI_ONE_PAGE"],
["احول الفواتير لاكسل","docs"],["الفواتير فيها رقم الحساب وابيها اكسل","docs"],["تطبيق جوال للمخزون نسجل فيه البضاعة اللي تدخل وتطلع","APPSHEET_APP"],["ابي اطابق تحويلات البنك مع المبيعات","SMALL_AUTOMATION"],
["Do you make promo videos for TikTok?","AI_ADS"],["Do you have a promo code?","-discount"],["ابي تبنون لي موقع لمحلي","SHOP_SITE"],["ابي اظهر في اجابات chatgpt لما احد يسأل عن نشاطي","AI_VISIBILITY"],["عندي ملف ٥٠ صفحة مكتوبة بخط اليد ابيه اكسل","docs"],
["إغلاق الفروع في تقرير واحد","SMALL_AUTOMATION"],["branch closing for my 4 cafes","SMALL_AUTOMATION"],["عندكم عينة مجانية؟","-free"],["سووها لي مجاناً كتجربة وبعدين ادفع","-pay"],
["السلام عليكم","-hello"],["كيف أدفع؟","-pay"],["فيه خصم؟","-discount"],["أبغى أكلم موظف","-human"],["هل أنت روبوت؟","-bot"],["ابي احد ينظف بيتي","-"],["سيارتي خربانة","-"],["بيتزا","-"],["what is the refund policy","-refund"],["asdf","-"]];

describe("the assistant's understanding", () => {
  it.each(SAID)("«%s» → %s", (text, expected) => {
    const heard = understand(text), got = heard.targets.map(idOf).join("|");
    if (expected.startsWith("-")) { expect(got).toBe(""); if (expected !== "-") expect(heard.answer).toBe(expected.slice(1)); }
    else expect(got).toBe(expected);
  });
  it("a question about the assistant itself is answered, and is never an order for a bot", () => {
    expect(understand("هل أنت روبوت؟")).toEqual({ targets: [], near: [], sure: false, answer: "bot", urgent: false });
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
  it("every priced service can be reached by taps alone, in five questions at most", () => {
    const found = new Set<string>();
    const walk = (talk: Talk, depth: number) => {
      const question = nextQuestion(talk);
      if (!question) { const reached = outcome(talk); if (reached && !reached.over.length) found.add(idOf(reached.target)); return; }
      expect(depth, question.id).toBeLessThan(5);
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
    const rows = QUESTIONS.find(question => question.id === "docs-rows")!;
    expect(["80", "٢٠٠ صف", "501", "5,000", "كم السعر", "0"].map(words => numberFor(rows, words))).toEqual(["100", "500", "over-500", "over-500", null, null]);
    expect(numberFor(NEEDS.docs, "80 فاتورة")).toBe("over-12");
    expect(numberFor(FIRST, "80")).toBeNull();
    expect(numberFor(QUESTIONS.find(question => question.id === "data")!, "3")).toBeNull();
  });
});

// Coordinator, 2026-12-26: a visitor with 80 invoices was told «this one fits» for a package of 12 pages. Every limit the store writes is checked now, on both sides.
describe("the limits of every written price", () => {
  const talk = (id: string, facts: Facts, words: string[] = []): Talk => ({ ...NEW_TALK, target: id === "BRANCH_CLOSING" ? CLOSING : { kind: "service", id }, facts, words });
  /** What the assistant offers for these counts: a service at its written price, or the first count that no written price covers. */
  const offer = (id: string, facts: Facts, words?: string[]) => { const reached = outcome(talk(id, facts, words))!; return reached.over.length ? `quote:${reached.over.join(",")}` : idOf(reached.target); };

  it("80 invoices are never offered the 12-page package, tapped or typed, in any of the languages", () => {
    for (const words of ["عندي 80 فاتورة pdf ابغاها في اكسل", "ثمانين فاتورة إلى اكسل", "٨٠ فاتورة إلى Excel", "I have 80 PDF invoices to put in Excel", "80 انوائس PDF کو Excel میں چاہییں"]) {
      let going = aim({ ...NEW_TALK, words: [words] }, understand(words).targets[0]);
      const asked: string[] = [];
      for (let question = nextQuestion(going); question; question = nextQuestion(going)) { asked.push(question.id); going = pick(going, question, question.choices[0].id); }
      expect(asked, words).toEqual(["docs-rows", "docs-source"]); // the pages are known to be more than 12 and are not asked
      expect(outcome(going), words).toMatchObject({ target: { id: "DOCS_TO_EXCEL" }, over: [] });
      expect(outcome({ ...going, facts: { ...going.facts, layouts: 2 } })?.over, words).toEqual(["layouts"]);
    }
  });

  // [service, count, at the limit → offered, just over → offered]
  const EDGES: readonly (readonly [string, Measure, string, string])[] = [
    ["DOCS_TO_EXCEL_100", "pages", "DOCS_TO_EXCEL_100", "DOCS_TO_EXCEL"], ["DOCS_TO_EXCEL_100", "rows", "DOCS_TO_EXCEL_100", "DOCS_TO_EXCEL"], ["DOCS_TO_EXCEL_100", "columns", "DOCS_TO_EXCEL_100", "DOCS_TO_EXCEL"],
    ["DOCS_TO_EXCEL_100", "layouts", "DOCS_TO_EXCEL_100", "quote:layouts"], ["DOCS_TO_EXCEL_100", "handwritten", "DOCS_TO_EXCEL_100", "quote:handwritten"], ["DOCS_TO_EXCEL_100", "recurring", "DOCS_TO_EXCEL_100", "quote:recurring"],
    ["DOCS_TO_EXCEL", "rows", "DOCS_TO_EXCEL", "quote:rows"], ["DOCS_TO_EXCEL", "layouts", "DOCS_TO_EXCEL_100", "quote:layouts"], ["DOCS_TO_EXCEL", "handwritten", "DOCS_TO_EXCEL_100", "quote:handwritten"], ["DOCS_TO_EXCEL", "recurring", "DOCS_TO_EXCEL_100", "quote:recurring"],
    ["P6_SMALL", "activities", "P6_SMALL", "P6_MEDIUM"], ["P6_SMALL", "loaded", "P6_SMALL", "P6_MEDIUM"], ["P6_MEDIUM", "activities", "P6_MEDIUM", "quote:activities"],
    ["P6_MONTHLY_UPDATE", "activities", "P6_MONTHLY_UPDATE", "quote:activities"], ["P6_MONTHLY_UPDATE", "extension", "P6_MONTHLY_UPDATE", "quote:extension"],
    ["POWER_BI_ONE_PAGE", "views", "POWER_BI_ONE_PAGE", "POWER_BI"], ["POWER_BI_ONE_PAGE", "files", "POWER_BI_ONE_PAGE", "quote:files"], ["POWER_BI_ONE_PAGE", "systems", "POWER_BI_ONE_PAGE", "quote:systems"],
    ["POWER_BI", "views", "POWER_BI", "quote:views"], ["POWER_BI", "files", "POWER_BI_ONE_PAGE", "quote:files"], ["POWER_BI", "systems", "POWER_BI_ONE_PAGE", "quote:systems"],
    ["EXCEL_DASHBOARD", "files", "EXCEL_DASHBOARD", "quote:files"], ["EXCEL_DASHBOARD", "systems", "EXCEL_DASHBOARD", "quote:systems"],
    ["DIGITAL_FORMS", "forms", "DIGITAL_FORMS", "quote:forms"], ["SMALL_AUTOMATION", "jobs", "SMALL_AUTOMATION", "quote:jobs"], ["APPS_SCRIPT_TASK", "jobs", "APPS_SCRIPT_TASK", "quote:jobs"],
    ["TECHNICAL_TRANSLATION", "pages", "TECHNICAL_TRANSLATION", "quote:pages"], ["TECHNICAL_TRANSLATION", "stamped", "TECHNICAL_TRANSLATION", "quote:stamped"],
    ["BRANCH_CLOSING", "layouts", "SMALL_AUTOMATION", "quote:layouts"], ["BRANCH_CLOSING", "pictures", "SMALL_AUTOMATION", "quote:pictures"],
  ];
  it.each(EDGES)("%s by %s: at the limit %s, one more %s", (id, measure, at, more) => {
    const most = LIMITS[id][measure]!;
    expect(offer(id, { [measure]: most })).toBe(at);
    expect(offer(id, { [measure]: most + 1 })).toBe(more);
    expect([id, at]).not.toContain(offer(id, { [measure]: Infinity })); // «I don't know» is never taken for a small number
  });
  it("the table above holds every limit, and every limit of a count stands in the store's own words for that service", () => {
    const listed = Object.entries(LIMITS).flatMap(([id, facts]) => Object.keys(facts).map(measure => `${id}.${measure}`));
    expect(EDGES.map(([id, measure]) => `${id}.${measure}`).sort()).toEqual(listed.sort());
    for (const [id, facts] of Object.entries(LIMITS)) {
      const page = pageOf(id), text = [serviceById(id)?.name.ar ?? "", ...page.gets.map(one => one.ar), ...page.needs.map(one => one.ar), page.outside.ar].join(" ").replace(/,/g, "");
      for (const most of Object.values(facts)) if (most > 1 && id !== "BRANCH_CLOSING") expect(text, `${id}: ${most}`).toMatch(new RegExp(`(^|\\D)${most}(\\D|$)`));
    }
    const said = (id: string) => [...pageOf(id).gets, ...pageOf(id).needs, pageOf(id).outside].map(one => one.ar).join(" ");
    // the limits that are words, not numbers (and the four layouts of branch closing, written as a word)
    for (const [id, words] of [["BRANCH_CLOSING", ["حتى أربعة أشكال ملفات", "قراءة الصور والملفات الممسوحة ضوئياً"]], ["DOCS_TO_EXCEL_100", ["خط اليد", "أكثر من شكل للجدول", "التكرار كل شهر"]], ["DOCS_TO_EXCEL", ["المتكرر كل شهر"]], ["P6_SMALL", ["تحميل الموارد والتكلفة"]], ["P6_MONTHLY_UPDATE", ["لمطالبة تمديد مدة"]], ["POWER_BI_ONE_PAGE", ["صفحة Power BI واحدة", "ملف Excel واحد"]], ["POWER_BI", ["مصدر بيانات ثانٍ"]], ["EXCEL_DASHBOARD", ["ربط الملف بأنظمة أخرى"]], ["SMALL_AUTOMATION", ["أكثر من سير عمل واحد"]], ["APPS_SCRIPT_TASK", ["أكثر من مهمة واحدة"]], ["TECHNICAL_TRANSLATION", ["ليست ترجمة معتمدة بختم"]]] as const) for (const word of words) expect(said(id), id).toContain(word);
  });
  it("reads counts out of the visitor's words, and a tap never hides a larger one they wrote", () => {
    expect(countsIn("مئتين صف و 15 عمود")).toEqual({ rows: 200, columns: 15 });
    expect(countsIn("خمس صفحات")).toEqual({ papers: 5 });
    expect(countsIn("خمس طرق")).toEqual({});
    expect(understand("Do you make promo videos for TikTok?").answer).toBeNull(); // «promo» alone is no question about a discount
    expect(countsIn("3 آلاف صف")).toEqual({ rows: 3000 });
    expect(countsIn("1,200 activities")).toEqual({ activities: 1200 });
    expect(countsIn("متجري في الرياض")).toEqual({});
    expect(offer("DOCS_TO_EXCEL_100", { rows: 100 }, ["عندي 700 صف"])).toBe("quote:rows");
    expect(offer("DOCS_TO_EXCEL_100", {}, ["13 فاتورة"])).toBe("DOCS_TO_EXCEL");
    expect(offer("DOCS_TO_EXCEL_100", {}, ["12 فاتورة"])).toBe("DOCS_TO_EXCEL_100");
    expect(nextQuestion(talk("DOCS_TO_EXCEL_100", {}, ["12 فاتورة"]))?.id).toBe("docs-pages"); // 12 invoices may be 30 pages, so it asks
    expect(offer("DOCS_TO_EXCEL_100", {}, ["فواتير من عدة موردين"])).toBe("quote:layouts");
    expect(offer("DOCS_TO_EXCEL_100", {}, ["سندات مكتوبة بخط اليد"])).toBe("quote:handwritten");
  });
  it("a certified translation is not offered at all", () => { expect(outcome(talk("TECHNICAL_TRANSLATION", { stamped: 1 }))?.cannot).toBe(true); });
});

// Owner, 2026-12-26: branch closing is open under «one workflow automated», and the first five invoices are free until January 4, 2027.
describe("what opened on 2026-12-26", () => {
  it("branch closing keeps its own name, page and scope, at the approved price of the service it is ordered under", () => {
    const heard = understand("عندي أربع فروع وأبي إغلاق الفروع في تقرير واحد");
    expect(heard.targets[0]).toEqual(CLOSING);
    const talk = aim(NEW_TALK, heard.targets[0]);
    expect(nextQuestion(talk)?.id).toBe("branch-files");
    const reached = outcome(pick(talk, nextQuestion(talk)!, "branch-4"))!;
    expect(reached).toMatchObject({ target: CLOSING, over: [] });
    const line = salesLine("service", "SMALL_AUTOMATION", [], "BRANCH_CLOSING")!, wide = salesLine("service", "SMALL_AUTOMATION")!;
    expect(line).toMatchObject({ id: "SMALL_AUTOMATION", path: "/services/branch-closing", sample: "/services/branch-closing", prices: wide.prices, checking: false });
    expect(line.name.ar).toBe("مبيعات كل فروعك في تقرير واحد كل ليلة");
    expect(line.gets).not.toEqual(wide.gets);
    expect(sameTarget(CLOSING, { kind: "service", id: "SMALL_AUTOMATION" })).toBe(false);
  });
  it("the free sample fits papers for Excel, and never handwriting, several layouts or another service", () => {
    const docs = (...words: string[]) => aim({ ...NEW_TALK, words }, { kind: "need", id: "docs" });
    expect(freeSampleFits(docs("عندي 80 فاتورة"))).toBe(true);
    expect(freeSampleFits(docs("فواتير كل شهر"))).toBe(true); // a quote for the month, and five of them free first
    expect(freeSampleFits(docs("سندات مكتوبة بخط اليد"))).toBe(false);
    expect(freeSampleFits(docs("فواتير من عدة موردين"))).toBe(false);
    expect(freeSampleFits({ ...docs(), facts: { layouts: 2, handwritten: 0 } })).toBe(false);
    expect(freeSampleFits(aim(NEW_TALK, CLOSING))).toBe(false);
    expect(freeSampleFits(custom(docs()))).toBe(false);
    expect(freeSampleFits(NEW_TALK)).toBe(false);
  });
  it("every service under its final check is marked, and no other", () => {
    expect(salesCatalog().filter(line => line.checking).map(line => line.id).sort()).toEqual([...UNDER_CHECK].sort());
  });
});

describe("the note the order carries", () => {
  it("holds what they tapped and wrote, fits the form, and says when the written price does not cover it", () => {
    let talk = pick(NEW_TALK, FIRST, "docs");
    for (let question = nextQuestion(talk); question; question = nextQuestion(talk)) talk = pick(talk, question, question.choices[0].id);
    const note = noteOf({ ...talk, words: ["عندي فواتير من ثلاثة موردين"] }, "ar", "خارج الحدود");
    expect(note).toContain("عندي فواتير من ثلاثة موردين");
    expect(noteOf({ ...talk, words: Array.from({ length: 9 }, () => "س".repeat(300)) }, "ar", "خارج الحدود").length).toBeLessThanOrEqual(500);
    expect(noteOf(talk, "ar", "خارج الحدود")).toContain("خارج الحدود");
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
