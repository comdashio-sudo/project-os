// The instant designed CV (client/public/cv-now, server/cvNow.ts; owner 2026-12-31): three made-up people walk the page's own questions, and the files are made from what the page would send.
// @vitest-environment node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { PEOPLE, walk } from "../tests/cvNow/people.mjs";
import { cvNowFile, cvNowSheet, visualRuns, type CvNowSheet } from "../server/cvNow";
import { PAGE_PRODUCTS, saleOpen, toolWorkPath } from "./storeCatalog";

const OUT = process.env.CV_NOW_OUT; // where to leave the files, for a person to look at; nothing is written without it
const read = (file: string) => readFileSync(`client/public/${file}`, "utf8");
type Answers = Record<string, (body: any) => unknown>;
/** The page as a phone runs it, with the store's server answered here. */
async function visit(answers: Answers = {}, kept: Record<string, string> = {}, search = "") {
  const dom = new JSDOM(read("cv-now/index.html").replace(/<script[^>]*><\/script>/g, ""), { url: `https://dashio.tasleemsa.com/cv-now${search}`, runScripts: "outside-only", pretendToBeVisual: true }), w = dom.window as any;
  for (const [key, value] of Object.entries(kept)) (key.startsWith("session:") ? w.sessionStorage : w.localStorage).setItem(key.replace("session:", ""), value);
  const pen = new Proxy({ measureText: (s: string) => ({ width: s.length * 18 }) } as any, { get: (o, p) => (p in o ? o[p] : () => undefined), set: (o, p, v) => { o[p] = v; return true; } });
  w.HTMLCanvasElement.prototype.getContext = () => pen; w.scrollTo = () => undefined; Object.defineProperty(w.HTMLElement.prototype, "offsetParent", { get() { return this.parentNode; } });
  const calls: { path: string; body: any }[] = [], downloads: string[] = [];
  w.URL.createObjectURL = () => "blob:cv"; w.URL.revokeObjectURL = () => undefined; w.HTMLAnchorElement.prototype.click = function () { if (this.download) downloads.push(this.download); };
  w.fetch = async (url: string, options: any = {}) => {
    const path = url.replace(/^\/api\/trpc\//, "").replace(/\?.*/, ""), sent = options.body ? JSON.parse(options.body) : undefined, body = sent && !url.startsWith("/api/auth/") ? sent.json : sent; calls.push({ path, body });
    const answer = answers[path] ?? ({ "auth.me": () => null, "storeCommerce.storefront": () => ({ items: [{ sku: "CV_NOW", amountHalalas: 2522 }] }), "storeCommerce.paymentMode": () => ({ mode: "test" }), "storeCommerce.cvNowOpen": () => ({ open: true }) } as Answers)[path];
    let value: any, ok = true; try { value = answer ? await answer(body) : (ok = false, { code: "NOT_FOUND" }); } catch (e) { ok = false; value = { error: { json: { message: (e as Error).message } } }; }
    return { ok, status: ok ? 200 : 403, json: async () => (ok && !url.startsWith("/api/auth/") ? { result: { data: { json: value } } } : value) };
  };
  for (const file of ["free/cv/words.js", "cv-now/more.js", "cv-now/say.js", "cv-now/duties.js", "cv-now/layout.js", "cv-now/app.js"]) w.eval(read(file));
  const $ = (css: string) => w.document.querySelector(css), settle = () => new Promise(resolve => setTimeout(resolve, 20));
  await settle(); const main = $("#main");
  const d = { id: async () => main.getAttribute("data-step"), text: async (css: string) => $(css)?.textContent ?? "", texts: async (css: string) => [...w.document.querySelectorAll(css)].map((e: any) => e.textContent),
    press: async (css: string) => { const e = $(css); if (!e || e.closest("[hidden]")) throw new Error(`nothing to press at ${css} on ${main.getAttribute("data-step")}`); if (e.type === "checkbox") { e.checked = !e.checked; e.dispatchEvent(new w.Event("change")); } else e.click(); await settle(); },
    fill: async (field: string, value: string) => { const e = main.querySelector(`[data-f="${field}"]`); if (!e) throw new Error(`no field ${field} on ${main.getAttribute("data-step")}`); e.value = value; e.dispatchEvent(new w.Event(e.tagName === "SELECT" ? "change" : "input")); },
    chip: async (text: string) => { const e = [...main.querySelectorAll(".chips button")].find((b: any) => b.textContent === text) as any; if (!e) throw new Error(`no choice «${text}» on ${main.getAttribute("data-step")}`); e.click(); },
    level: async (text: string, n: number) => { const row = [...main.querySelectorAll(".f")].find((f: any) => f.firstElementChild.textContent === text) as any; row.querySelectorAll(".chips button")[n].click(); } };
  return { w, $, d, calls, downloads, settle, state: () => JSON.parse(w.localStorage.getItem("dashio-cv-now")) };
}
/** The bought page after a walk: what the page itself sends for each file. */
async function sheets(person: (typeof PEOPLE)[number]) {
  const page = await visit({ "auth.me": () => ({ id: 1 }), "productTrials.access": () => ({ state: "paid" }), "storeCommerce.cvNowFile": () => ({ fileName: "a.pdf", mimeType: "application/pdf", base64: "AA==" }) });
  if (person.ui === "en") await page.d.press("#ui"); const trip = await walk(page.d, person);
  for (const lang of ["ar", "en"]) await page.d.press(`[data-file="pdf-${lang}"]`);
  const sent = page.calls.filter(c => c.path === "storeCommerce.cvNowFile").map(c => { const { kind: _kind, ...sheet } = c.body; return cvNowSheet.parse(sheet); });
  return { page, trip, sent: { ar: sent.find(s => s.lang === "ar")!, en: sent.find(s => s.lang === "en")! } };
}
const wordText = (bytes: Buffer) => { // word/document.xml out of the docx
  for (let at = 0; (at = bytes.indexOf("PK\x03\x04", at, "latin1")) >= 0; at += 4) { const n = bytes.readUInt16LE(at + 26), x = bytes.readUInt16LE(at + 28), name = bytes.toString("utf8", at + 30, at + 30 + n), size = bytes.readUInt32LE(at + 18); if (name !== "word/document.xml") continue; const raw = bytes.subarray(at + 30 + n + x, at + 30 + n + x + size); return (bytes.readUInt16LE(at + 8) === 8 ? inflateRawSync(raw) : raw).toString("utf8").replace(/<[^>]+>/g, " "); } return ""; };

describe("the instant designed CV", () => {
  for (const person of PEOPLE) it(`${person.id}: from the first tap to four files, with nothing in them that was not answered`, async () => {
    const { trip, sent, page } = await sheets(person);
    expect(trip.met.at(-1)).toBe("pay"); expect(sent.ar).toBeTruthy(); expect(sent.en).toBeTruthy();
    // few fields on a screen
    const said = JSON.stringify(person) + JSON.stringify(person.twin) + (person.study.of ?? " 5 "); // 5 is what a GPA is out of unless the person says otherwise
    for (const lang of ["ar", "en"] as const) {
      const k = lang === "en" ? 1 : 0, cv = sent[lang].cv, all = JSON.stringify([cv.name[k], cv.role[k], cv.summary[k], cv.jobs.map(j => [j.title[k], j.at[k] || "—", j.lines.map(l => l[k])]), cv.skills.map(s => s[k]), cv.figs.map(f => [f.n, f.t[k]])]);
      expect(all).not.toMatch(/undefined|null|NaN|[{}]n|\{x|,""/); if (k) expect(all).not.toMatch(/[\u0621-\u064A]/);
      const digits = (s: string) => (s.replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 0x660)).replace(/(\d),(?=\d{3})/g, "$1").match(/\d+/g) ?? []); for (const n of digits(all)) expect(digits(said), `${person.id} ${lang}: ${n}`).toContain(n);
      for (const kind of ["pdf", "word"] as const) {
        const file = await cvNowFile({ ...sent[lang], kind }); expect(file.bytes.subarray(0, 4).toString("latin1")).toBe(kind === "pdf" ? "%PDF" : "PK\x03\x04"); expect(file.fileName).toMatch(kind === "pdf" ? /\.pdf$/ : /\.docx$/);
        if (kind === "pdf") expect(file.bytes.toString("latin1").match(/\/Type \/Page\b/g)).toHaveLength(1); else expect(wordText(file.bytes).replace(/\s+/g, " ")).toContain(cv.name[k]);
        if (OUT) { mkdirSync(OUT, { recursive: true }); writeFileSync(`${OUT}/${person.id}-${lang}.${kind === "pdf" ? "pdf" : "docx"}`, file.bytes); }
      }
    }
    if (OUT) writeFileSync(`${OUT}/${person.id}.json`, JSON.stringify({ trip, sent, state: page.state() }, null, 1));
    expect(page.downloads).toHaveLength(2);
  }, 30_000);

  it("keeps what was typed: a reload brings the person back to the same words, and a failed payment loses nothing", async () => {
    const page = await visit(); await walk(page.d, PEOPLE[1]); const kept = page.w.localStorage.getItem("dashio-cv-now");
    const again = await visit({}, { "dashio-cv-now": kept }); expect(await again.d.text("#main .card .main")).toBe("أكمل من حيث توقفت"); await again.d.press("#main .card .main"); expect(await again.d.id()).toBe("pay"); expect(JSON.stringify(again.state()).replace(/"level":null,?/g, "").replace(/,}/g, "}")).toBe(kept!.replace(/"level":null,?/g, "").replace(/,}/g, "}"));
    const back = await visit({ "auth.me": () => ({ id: 1 }), "productTrials.access": () => ({ state: "identity_required" }) }, { "dashio-cv-now": kept, "session:dashio-cv-now-paid": "1" }, "?paid=1");
    expect(await back.d.id()).toBe("pay"); expect(await back.d.text("#said")).toContain("لم يكتمل الدفع"); expect(await back.d.text("#paynow")).toBe("ادفع (دفع تجريبي)"); expect(back.state().name).toEqual(JSON.parse(kept).name); expect(back.$("[data-file]")).toBeNull();
  }, 30_000);

  it("asks for no money while the sale is held, says so, and shows the price as the store holds it", async () => {
    const page = await visit({ "storeCommerce.cvNowOpen": () => ({ open: false }) }); await walk(page.d, PEOPLE[1]);
    expect(await page.d.text(".soon")).toContain("يُفتح قريباً"); expect(page.$("#paynow, #getcode")).toBeNull(); expect(await page.d.text(".price b")).toBe("29");
    expect(saleOpen("CV_NOW")).toBe(false); expect(toolWorkPath("CV_NOW")).toBe("/cv-now?paid=1"); expect(PAGE_PRODUCTS.CV_NOW.file).toBe("cv-now/index.html");
  }, 30_000);

  it("counts the large figures as Arabic counts, keeps volunteering out of the training entry, and shows the figures of the duties that were tapped", async () => {
    const M = (await visit()).w.CvNowMore; expect([3, 10, 11, 35, 99, 100, 103, 120, 300].map(n => M.noun(n, "زبائن|زبوناً|زبون"))).toEqual(["زبائن", "زبائن", "زبوناً", "زبوناً", "زبوناً", "زبون", "زبائن", "زبوناً", "زبون"]);
    for (const [key, f] of Object.entries(M.FIG) as [string, any[]][]) { expect(f[1][0].split("|"), key).toHaveLength(3); expect(f[2], key).toBeTruthy(); }
    const { sent, trip, page } = await sheets(PEOPLE[0]); expect(sent.ar.cv.jobs.map(j => j.title)).toEqual([["متدربة محاسبة", "Accounting Trainee"], ["عمل تطوعي", "Volunteer work"]]); expect(sent.ar.cv.jobs[0].lines.flat().join(" ")).not.toContain("التطوع");
    expect(sent.ar.cv.figs.map(f => f.n)).toEqual(["4.6", "60"]); expect(sent.ar.cv.figs[1].t[0]).toBe("ساعة تطوع"); expect(page.state().jobs[0].ans["dgraduate.team"].v.n).toBe("4"); expect(trip.met).toContain("twin");
    const cashier = (await sheets(PEOPLE[1])).sent.ar.cv.figs.map(f => `${f.n} ${f.t[0]}`); expect(cashier).toEqual(["110 عمليات بيع في اليوم تقريباً", "120 زبوناً في اليوم تقريباً", "300 صنف في الجرد تقريباً"]);
  }, 30_000);

  it("holds every ready duty in both languages, with and without its figure, for a job still held and one that ended", async () => {
    const w = (await visit()).w, M = w.CvNowMore, W = w.FreeCvWords; expect(Object.keys(M.DUTY_SETS)).toHaveLength(19);
    for (const [set, list] of Object.entries(M.DUTY_SETS) as [string, any[]][]) {
      expect(list.length, set).toBeGreaterThanOrEqual(8); expect(new Set(list.map(q => q.ask.t[0])).size, set).toBe(list.length);
      for (const q of list) for (const n of ["", ...(q.unit ? ["1", "2", "5", "11", "25"] : [])]) for (const past of [false, true]) { const ask = n && q.ask.full ? { ...q.ask, t: q.ask.full } : q.ask, [ar, en] = [0, 1].map(k => W.sentence(ask, n ? { n } : {}, k, past)); expect(ar, q.key).toMatch(/^[\u0600-\u06FF0-9 ،A-Za-z]+\.$/); expect(en, q.key).toMatch(/^[A-Z0-9][A-Za-z0-9 ,’-]+\.$/); if (n && +n > 2) { expect(ar, q.key).toContain(n); expect(en, q.key).toContain(n); } }
    }
    expect([["sales", "كاشير"], ["sales", "بائعة"], ["food", "Barista"], ["food", "شيف حلويات"], ["tech", "فني تكييف"], ["tech", "Electrician"], ["tech", "ميكانيكي سيارات"], ["tech", "فني جوالات"], ["driver", "سائق"]].map(([prof, title]) => M.duties(prof, title)[0].key.split(".")[0])).toEqual(["dcashier", "dsales", "dbarista", "dcook", "dac", "delectric", "dcar", "dtech", "ddriver"]);
  }, 30_000);

  it("writes a tapped duty in both languages at once, moves to the past with the job, and takes it back with a second tap", async () => {
    const page = await visit(), p = PEOPLE[1]; await page.d.press('[data-prof="sales"]'); await page.d.fill("name", p.who.name); await page.d.fill("role", "كاشير"); await page.d.press("#next"); await page.d.fill("phone", "0500000002"); await page.d.press("#next");
    expect(page.$('[data-f="title"]').value).toBe("كاشير"); await page.d.press("#next"); expect(await page.d.id()).toBe("duties:0"); expect((await page.d.texts("[data-duty]")).length).toBe(10); expect(page.$('[data-f="n-dcashier.serve"]')).toBeNull();
    await page.d.press('[data-duty="dcashier.serve"]'); await page.d.fill("n-dcashier.serve", "٨٥"); expect(await page.d.text('[data-duty="dcashier.serve"]')).toBe("خدمة الزبائن والرد على أسئلتهم، نحو 85 زبوناً في اليوم"); await page.d.fill("n-dcashier.serve", "كثير"); expect(await page.d.texts(".hint")).toContain("اكتب رقماً صحيحاً، مثل 45.");
    await page.d.press('[data-duty="dcashier.serve"]'); await new Promise(resolve => setTimeout(resolve, 200)); expect(page.state().jobs[0].ans).toEqual({}); await page.d.press("#back"); expect(await page.d.id()).toBe("job");
  }, 30_000);

  it("tells the person when the years they claim are more than their own dates hold", async () => {
    const page = await visit(); let told = ""; await walk(page.d, { ...PEOPLE[1], sum: { ...PEOPLE[1].sum, y: "15" } }, { onScreen: async (id: string) => { if (id === "look") told = "past"; } }).catch(() => undefined); expect(told).toBe("past");
    await page.d.press("#back"); while (await page.d.id() !== "sum") await page.d.press("#back"); expect(await page.d.text("#years")).toMatch(/نحو \d+ من السنوات/); await page.d.fill("q-y", "2"); await new Promise(resolve => setTimeout(resolve, 200)); expect(await page.d.text("#years")).toBe("");
  }, 30_000);

  it("gives one language alone when the other is skipped, and carries on from the free page's CV", async () => {
    const page = await visit({ "auth.me": () => ({ id: 1 }), "productTrials.access": () => ({ state: "paid" }) }); await walk(page.d, PEOPLE[1], { twin: false }); expect((await page.d.texts("[data-file]")).length).toBe(2);
    const free = { v: 1, ui: "ar", lang: "ar", prof: "sales", name: ["ريم المثالي", ""], role: ["بائعة", "Sales Associate"], phone: "0500000004" };
    const from = await visit({}, { "dashio-free-cv": JSON.stringify(free) }); await from.d.press("#main .card .main"); expect(await from.d.id()).toBe("who"); expect(from.$('[data-f="name"]').value).toBe("ريم المثالي"); expect(from.w.localStorage.getItem("dashio-free-cv")).toBe(JSON.stringify(free));
  }, 30_000);

  it("puts a mixed line in the right order on the paper, and refuses a file without a name or with an unknown field", async () => {
    expect(visualRuns("خبرة 5 سنوات في Excel", true).map(r => r.s.trim()).filter(Boolean)).toEqual(["Excel", "سنوات في", "5", "خبرة"]); expect(visualRuns("+966 50 000 0003", true).map(r => r.s).join("")).toBe("+966 50 000 0003"); expect(visualRuns("(نعم)", true).map(r => r.s)).toEqual(["(", "نعم", ")"]);
    const { sent } = await sheets(PEOPLE[1]), blank: CvNowSheet = { ...sent.ar, cv: { ...sent.ar.cv, name: ["", ""] } };
    await expect(cvNowFile({ ...blank, kind: "pdf" })).rejects.toThrow("PROJECT_OS_CV_NAME_MISSING"); expect(cvNowSheet.safeParse({ ...sent.ar, idNumber: "1" }).success).toBe(false);
  }, 30_000);

  it("puts the visitor's Arabic into English by its own lists, and says nothing when a word is not known", async () => {
    const page = await visit(), M = page.w.CvNowMore, pairs: [string, string, string][] = [
      ["line", "ترتيب الرفوف وخدمة الزبائن على الصندوق", "Arranged shelves and served customers at the till."],
      ["past", "ترتيب البضاعه على الرفوف ومتابعة النواقص", "arranged stock on shelves and followed up on shortages"], 
      ["past", "كنت اشتغل كاشير واقفل الصندوق آخر اليوم", "worked as a cashier and closed the till at the end of the day"], ["ing", "مساء الخميس", "Thursday evenings"], 
      ["ing", "وظيفة خدمة عملاء عن بعد", "a remote customer service representative role"], ["title", "مشرفة مستودع", "Warehouse Supervisor"], ["title", "فني تكييف وتبريد", "Air Conditioning and Refrigeration Technician"],
      ["at", "شركة المثال للتجارة", "Example Trading Co."], ["at", "مكتبة جرير", "Jarir Bookstore"], ["at", "الكليه التقنيه بالدمام", "College of Technology, Dammam"], ["cap", "دورة الإسعافات الأولية", "First aid course"], ["cap", "رخصة قيادة رافعة شوكية", "Forklift driving licence"], ["ing", "ادارة المخازن", "warehouse management"], ["at", "فندق هيلتون جدة", "Hilton Jeddah"], ["at", "جامعة الأمير سطام بن عبدالعزيز", "Prince Sattam bin Abdulaziz University"], ];
    for (const [form, ar, en] of pairs) expect(M.say(ar, form), ar).toBe(en);
    for (const [form, ar, en] of [["cap", "رخصة هيئة التخصصات الصحية", "Saudi Commission for Health Specialties licence"], ["field", "المبيعات وخدمة العملاء", "sales and customer service"], ["strong", "اقنع الزباين", "persuading customers"], ["job", "محاسب عام", "a general accountant role"], ["line", "اصلح الجوالات واغير الشاشات", "Repaired mobile phones and replaced screens."], ["field", "تدريس الفيزياء للمرحلة الثانوية", "teaching physics to secondary school students"]]) expect(M.say(ar, form), ar).toBe(en);
    // what could be read two ways, or says the opposite, gets no English at all
    for (const ar of ["درست محاسبة في الجامعة", "حضرت دورات في المبيعات", "وصلت للمركز الأول في المبيعات", "لم احقق الهدف", "لا احب العمل تحت الضغط", "ايقاف الصيانة الدورية", "ركبت الباص مع الطلاب", "نقل العملاء", "غيرت وظيفتي", "استلمت الراتب"]) for (const form of ["line", "past", "field", "strong", "job"]) expect(M.say(ar, form), `${form} ${ar}`).toBe("");
    // a line that is not made of whole known duties is never put together word by word
    for (const ar of ["إدخال فواتير الموردين في النظام", "كتابة تقرير التدريب وعرضه", "قيادة الرافعة الشوكية وتحميل الشاحنات", "الإشراف على ١٢ عامل في موقع البناء", "الرد على اتصالات العملاء وحل مشاكلهم", "أول وظيفة في قسم المالية", "زيادة مبيعات الفرع 20% خلال سنة", "خدمة 120 زبون في اليوم", "استقبال الزباين ومحاسبتهم على الكاشير"]) expect(M.say(ar, "past"), ar).toBe("");
    for (const ar of ["ترتيب الزعانف في الصندوق", "مسؤول عن كل شيء تقريباً هناك", "فقط"]) expect(M.say(ar, "past"), ar).toBe(""); // one unknown word and the page asks
    expect(M.say("Excel", "ing")).toBe("");
    expect([M.say("شركة المراعي", "at"), M.say("كافيه غيمة", "at"), M.spelling("كافيه غيمة"), M.known("محمد العتيبي"), M.known("فهد التجريبي")]).toEqual(["Almarai", "", "Gheemah Café", true, false]); // a name whose spelling is not settled is offered to its owner, never filled in
    for (const prof of page.w.FreeCvWords.PROFESSIONS) for (const form of ["line", "field", "strong", "job"]) { const ready = M.ready(prof.id, form); expect(ready.length, `${prof.id} ${form}`).toBeGreaterThan(0); for (const [ar, en] of ready) expect(`${ar} ${en}`).toMatch(/^[\u0621-\u064A ]+ [A-Za-z’ -]+\.?$/); }
  }, 30_000);

  it("asks a cashier for nothing but the name in the English copy, keeps the draft in step with the Arabic, and leaves out a line nobody translated", async () => {
    const page = await visit(); let asked = -1; await walk(page.d, { ...PEOPLE[1], twin: {}, picks: [PEOPLE[1].who.name], olderOwn: ["ترتيب الزعانف في المحل"] }, { onScreen: async (id: string) => { if (id === "twin") asked = page.w.document.querySelectorAll(".pairbox").length; } });
    expect(asked).toBe(2); expect(await page.d.texts("#gone li")).toEqual(["ترتيب الزعانف في المحل"]); const s = page.state(); expect(s.twin).toBe("ok"); expect(s.jobs[1].at).toEqual(["مكتبة المثال", "Example Bookshop"]); expect(s.name[1]).toMatch(/^Fahad Nasser Altajr/);
    await page.d.press("#fixtwin"); expect(await page.d.id()).toBe("twin"); expect(page.w.document.querySelectorAll(".pairbox")).toHaveLength(1); const offered = await page.d.texts(".ready"); expect(offered.length).toBeGreaterThan(1); // a line nobody translated comes with ready ones, each with its Arabic
    await page.d.press(".ready"); await page.d.press("#next"); expect(await page.d.id()).toBe("pay"); expect(page.$("#gone")).toBeNull(); const line = page.state().jobs[1].free[0]; expect(line[0]).toBe("ترتيب الزعانف في المحل"); expect(offered[0].endsWith(line[1])).toBe(true);
    await page.d.press("#fixtwin"); await page.d.press(".draft"); expect(page.w.document.querySelectorAll(".pairbox")).toHaveLength(1); await page.d.press("#next"); expect(await page.d.id()).toBe("pay");
    await page.d.press("#back"); while (await page.d.id() !== "sum") await page.d.press("#back"); await page.d.fill("q-w", "وظيفة مشرف مستودع"); expect(page.state() && page.w.document.querySelector('[data-f="q-w"]').value).toBe("وظيفة مشرف مستودع"); await page.d.press("#next"); await page.d.press("#next"); expect(await page.d.id()).toBe("pay"); await new Promise(resolve => setTimeout(resolve, 200)); expect(page.state().sum.v.w).toEqual(["وظيفة مشرف مستودع", "a warehouse supervisor role"]);
  }, 30_000);
});
