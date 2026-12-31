// The free CV page (client/public/free/cv; owner 2026-12-27: «سيرة ذاتية مجانية حسب التخصص», then «يجب ان يكون الCv ممتاز»). Its files run as the browser runs them.
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { FREE_CV, freeCvHtml, sitemapXml } from "../scripts/lib/storePages.mjs";
import { FLAT_PRICES } from "./storeServices";

const cvRatingFields = ["liked", "note", "profession", "cvLanguage", "design", "language"]; // server/storeLeads.ts cvRatingInput refuses any other
const dir = "client/public/free/cv", read = (file: string) => readFileSync(`${dir}/${file}`, "utf8");
type Pair = [string, string];
type Blank = { type: "n" | "t" | "pick"; label: Pair; eg?: Pair; options?: { id: string; t: Pair }[]; unit?: string };
type Ask = { b: Record<string, Blank>; need: string[]; t: Pair; q?: Pair };
type Profession = { id: string; name: Pair; titles: Pair[]; heads: Record<string, Pair>; order: string[]; summary: Ask; ask: (Ask & { id: string })[]; skills: Pair[]; courses: Pair[] };
const box: any = { unescape, encodeURIComponent }; box.window = box; createContext(box); for (const file of ["words.js", "word.js"]) runInContext(read(file), box);
const W = box.FreeCvWords as { PROFESSIONS: Profession[]; count: (n: number, thing: string, k: number, about?: boolean) => string; number: (s: string) => number | null; sentence: (ask: Ask, v: Record<string, unknown>, k: number, past?: boolean, more?: Record<string, string>) => string };
const D = box.FreeCvWord as { word: (o: unknown) => Uint8Array; blocks: (o: unknown) => { k: string; t?: string; id?: string }[]; ROOM: unknown[] };
const filled = (ask: Ask) => Object.fromEntries(Object.entries(ask.b).map(([id, b]) => [id, b.type === "n" ? "45" : b.type === "pick" ? b.options![0].id : b.eg]));
const cv = { name: ["ريم المثالي", "Reem Almithali"], role: ["بائعة", "Sales Associate"], city: ["الرياض", "Riyadh"], phone: "0500000000", mail: "reem@example.com", link: "", summary: "نبذة", jobs: [{ title: ["بائعة", "Sales Associate"], at: ["متجر المثال", "Example Shop"], from: { m: 3, y: 2024 }, to: null, lines: ["خدمة نحو 45 زبوناً في اليوم."] }], studies: [{ what: ["ثانوية عامة", "High school"], at: ["", ""], extra: "", year: "2021" }], courses: [], skills: [["الجرد", "Stock counts"]], tongues: [{ t: ["العربية", "Arabic"], level: 4 }] };
const sales = W.PROFESSIONS[0], order = (p: Profession, lang = "ar") => D.blocks({ cv, lang, heads: p.heads, order: p.order }).filter(b => b.k === "head").map(b => b.id);

describe("the free CV: questions by profession", () => {
  it("has eleven professions and one for any other job, each in two languages with its own questions", () => {
    expect(W.PROFESSIONS.map(p => p.id)).toEqual(["sales", "teacher", "nurse", "accountant", "driver", "admin", "support", "food", "tech", "guard", "graduate", "other"]);
    for (const p of W.PROFESSIONS) {
      expect(p.ask.length, p.id).toBeGreaterThanOrEqual(5);
      expect([...p.order].sort(), p.id).toEqual(["courses", "skills", "study", "summary", "tongues", "work"]);
      for (const pair of [p.name, ...p.titles, ...p.skills, ...p.courses, ...Object.values(p.heads), ...p.ask.map(a => a.q!)]) { expect(pair, p.id).toHaveLength(2); expect(pair[0] && pair[1], p.id).toBeTruthy(); expect(pair[1], p.id).not.toMatch(/[\u0600-\u06FF]/); }
    }
  });

  it("writes a line only from the visitor's own answer: nothing before every needed blank is filled, then no blank left open", () => {
    for (const p of W.PROFESSIONS) for (const ask of [p.summary, ...p.ask]) for (const k of [0, 1]) {
      const all = filled(ask), more = { role: k ? "Nurse" : "ممرضة" };
      expect(W.sentence(ask, {}, k, false, more)).toBe("");
      for (const id of ask.need) expect(W.sentence(ask, { ...all, [id]: undefined }, k, false, more), `${p.id} ${id}`).toBe("");
      for (const past of [false, true]) { const line = W.sentence(ask, all, k, past, more); expect(line, p.id).toMatch(/\.$/); expect(line).not.toMatch(/[{}<>[\]|\u0000]|undefined|null|\.\./); if (k) expect(line).not.toMatch(/[\u0600-\u06FF]/); }
    }
  });

  it("states no figure of ours: a sentence without its blanks has no digit", () => {
    for (const p of W.PROFESSIONS) for (const ask of [p.summary, ...p.ask]) for (const text of ask.t) expect(text.replace(/\{[^}]*\}/g, "")).not.toMatch(/\d/);
  });

  it("counts in correct Arabic, and reads Arabic digits", () => {
    expect([1, 2, 3, 10, 11, 45, 100, 103, 1200].map(n => W.count(n, "customer", 0))).toEqual(["زبون واحد", "زبونين", "3 زبائن", "10 زبائن", "11 زبوناً", "45 زبوناً", "100 زبون", "103 زبائن", "1,200 زبون"]);
    expect(W.count(45, "customer", 1, true)).toBe("about 45 customers"); expect(W.count(1, "customer", 1)).toBe("1 customer"); expect([1, 2, 3].map(n => W.count(n, "time", 1))).toEqual(["once", "twice", "3 times"]);
    expect(W.number("٤٥")).toBe(45); expect(W.number("1,200")).toBe(1200); expect(W.number("45 تقريباً")).toBeNull(); expect(W.number("")).toBeNull();
    // two of a thing, where the sentence asks for the subject's form
    const two = (p: string, ask: string) => W.sentence(W.PROFESSIONS.find((x: any) => x.id === p)!.ask.find((x: any) => x.id === ask)!, { n: "2", x: "س" }, 0);
    expect([two("sales", "month"), two("sales", "till"), two("nurse", "beds"), two("graduate", "hours")]).toEqual(["بيع ما قيمته ريالان في الشهر.", "العمل على الصندوق ومطابقته آخر الوردية، عمليتا بيع في اليوم.", "العمل في قسم سعته سريران.", "ساعتان من التطوع في س."]);
    const serve = sales.ask.find(a => a.id === "serve")!; expect(W.sentence(serve, { n: "٤٥" }, 0)).toBe("خدمة نحو 45 زبوناً في اليوم."); expect(W.sentence(serve, { n: "45" }, 1, true)).toBe("Served about 45 customers a day."); expect(W.sentence(serve, { n: "45" }, 1, false)).toBe("Serve about 45 customers a day.");
  });
});

describe("the free CV: the Word file", () => {
  it("orders the sections for the profession: a graduate's study before the training, a nurse's registration first", () => {
    const full = { ...cv, courses: [{ what: ["دورة", "Course"], at: ["", ""], year: "" }] }, ids = (id: string) => { const p = W.PROFESSIONS.find(x => x.id === id)!; return D.blocks({ cv: full, lang: "ar", heads: p.heads, order: p.order }).filter(b => b.k === "head").map(b => b.id); };
    expect(ids("graduate").slice(0, 3)).toEqual(["summary", "study", "work"]); expect(ids("nurse").slice(0, 3)).toEqual(["summary", "courses", "work"]);
    expect(order(sales)).not.toContain("courses"); // an empty section leaves no heading
  });

  it("is one column of real text a job site can read: headings and lists, no table, text box or picture, and no hidden mark anywhere", () => {
    for (const lang of ["ar", "en"]) for (let room = 0; room < D.ROOM.length; room++) {
      const text = Buffer.from(D.word({ cv, lang, color: "navy", room, air: 80, heads: sales.heads, order: sales.order })).toString("utf8");
      expect(text.slice(0, 2)).toBe("PK"); expect(text).toContain("word/document.xml"); expect(text).not.toMatch(/<w:tbl>|<w:drawing|<w:pict|txbx/);
      expect(text).toContain('<w:pStyle w:val="Heading1"/>'); expect(text).toContain('<w:pStyle w:val="ListBullet"/>'); expect(text).not.toMatch(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/); expect(text).toContain(">0500000000</w:t>"); expect(text).toContain(">reem@example.com</w:t>"); expect(text).toContain(lang === "ar" ? ">ريم المثالي</w:t>" : ">Reem Almithali</w:t>");
      expect(text.includes("<w:bidi/>")).toBe(lang === "ar");
    }
  });
});

describe("the free CV: the page", () => {
  it("sends nothing of the CV anywhere and asks for nothing: no sign-in, no follow; the one road out is the yes or no after the download", () => {
    const app = read("app.js"), html = read("index.html"), road = /XMLHttpRequest|WebSocket|EventSource|\.innerHTML/;
    for (const file of [read("words.js"), read("word.js")]) expect(file).not.toMatch(/\bfetch\(|sendBeacon/); for (const file of [app, read("words.js"), read("word.js")]) expect(file).not.toMatch(road);
    expect(app.match(/\bfetch\(/g)).toHaveLength(1); expect(app.match(/\.sendBeacon\(/g)).toHaveLength(1); expect(app).toContain("fetch(RATE,"); expect(app).toContain(".sendBeacon(RATE, body)"); expect(app).toContain("var RATE = '/api/trpc/store.rateFreeCv'");
    const body = app.match(/function rateBody\(\) \{.*\}/)![0]; expect(body.match(/\bS\.\w+/g)).toEqual(["S.ui"]); // the page's language, and nothing the visitor wrote in the CV
    for (const field of cvRatingFields) expect(body).toContain(`${field}:`);
    expect(html + app).not.toMatch(/تابعنا|تابع حساب|follow us|sign up to|سجّل حساب/i); expect(html).not.toMatch(/<script(?![^>]*\ssrc=)/); // the store's policy runs no inline script
    expect(html).not.toMatch(/(?:src|href)="https?:\/\/(?!dashio\.tasleemsa\.com)/);
  });

  it("says it is free on the title and the download, links to the store, and keeps DASHIO's name out of the visitor's own file (owner, 2026-12-27)", () => {
    const html = read("index.html"), app = read("app.js"); expect(html).toMatch(/<h1[^>]*>[^<]*مجاناً/); expect(app).toContain("take: 'نزّلها مجاناً'"); expect(app).toContain("take: 'Download it free'"); expect(html.match(/href="\/products"[^>]*data-cta="store/g)).toHaveLength(2);
    expect(Buffer.from(D.word({ cv, lang: "ar", color: "navy", room: 1, heads: sales.heads, order: sales.order })).toString("utf8")).not.toMatch(/dashio|داشيو|tasleem/i);
  });

  it("draws the name area as three paragraphs with the same borders (or a word processor leaves white gaps in it), and sets a long name smaller", () => {
    const text = Buffer.from(D.word({ cv, lang: "ar", color: "navy", room: 1, heads: sales.heads, order: sales.order })).toString("utf8"), borders = ["Title", "Subtitle", "Contact"].map(id => text.match(new RegExp(`w:styleId="${id}">.*?(<w:pBdr>.*?</w:pBdr>)`))![1]);
    expect(new Set(borders).size).toBe(1); const size = (box.FreeCvWord as any).nameSize, room = D.ROOM[0]; expect(size("ريم المثالي", "ar", room)).toBe((room as any).name); expect(size("عبدالرحمن بن محمد بن عبدالعزيز المثالي", "ar", room)).toBeLessThan((room as any).name);
  });

  it("offers a friend the page's link in WhatsApp with nothing from the CV in it, after the download and never as a condition", () => {
    const app = read("app.js"); expect(app).toContain("'https://wa.me/?text=' + encodeURIComponent(L.tellMsg + '\\n' + PAGE)"); expect(app).toContain("أرسلها لصديق يبحث عن وظيفة"); expect(app).not.toMatch(/wa\.me\/\d/);
  });

  it("names the paid CV service only when the build opens it", () => {
    const html = read("index.html"); expect(html).toContain('data-cv-service="closed"'); expect(freeCvHtml(html, false)).toBe(html); expect(freeCvHtml(html, true)).toContain('data-cv-service="open"');
    expect(() => freeCvHtml("<html>", true)).toThrow(); expect(read("app.js")).toContain("getAttribute('data-cv-service') === 'open'"); expect(read("app.js")).toContain("utm_source=free-tool&utm_campaign=cv");
    // once under the title and once after the download, at the price the CV page asks (coordinator, 2026-12-31)
    const price = String(FLAT_PRICES.find(item => item.id === "CV_ONE_LANGUAGE")!.totalHalalas / 100), said = [...read("app.js").matchAll(/paidQ: '([^']+)'/g)].map(match => match[1]);
    expect(said).toHaveLength(2); for (const line of [...said, /data-t="paidQ">([^<]+)</.exec(html)![1]]) expect(line.match(/\d+/g)).toEqual([price]);
    expect(html).toContain('id="paid-top"'); expect(read("cv.css")).toContain("html:not([data-cv-service=open]) .paid{display:none}"); expect(read("app.js").match(/paidTo\(\)/g)!.length).toBe(3);
  });

  it("labels a job's first date «من» and the store's link «من متجر داشيو», one name each (seen live 2026-12-28: one name twice, the second label won)", () => {
    const app = read("app.js"), start = app.indexOf("var T = ") + 8, labels = new Function(`return ${app.slice(start, app.indexOf("\n  };", start) + 4)}`)() as Record<string, Record<string, string>>;
    expect([labels.ar.from, labels.ar.fromShop, labels.en.from, labels.en.fromShop]).toEqual(["من", "من متجر داشيو", "From", "From the DASHIO store"]);
    for (const [, key] of read("index.html").matchAll(/data-t="([^"]+)"/g)) expect(typeof labels.ar[key], key).toBe("string");
  });

  it("starts the CV in the language the visitor reads the page in, and never changes it once a profession is chosen", () => {
    expect(read("app.js")).toContain("if (!S.prof) S.lang = S.ui; S.prof = q.id;");
  });

  it("names a job that began and ended in one month by that month alone, not «من أكتوبر إلى أكتوبر»", () => {
    const month = { y: 2022, m: 10 }, text = (to: unknown, lang: string) => D.blocks({ cv: { ...cv, jobs: [{ ...cv.jobs[0], from: month, to }] }, lang, heads: sales.heads, order: sales.order }).map(b => [b.t, ...((b as { parts?: string[] }).parts ?? [])].join(" ")).join("\n");
    expect(text(month, "ar")).toContain("أكتوبر 2022"); expect(text(month, "ar")).not.toContain("إلى أكتوبر"); expect(text(month, "en")).not.toContain("October 2022 to"); expect(text({ y: 2022, m: 12 }, "en")).toContain("October 2022 to December 2022");
  });

  // count.js run as the browser runs it, on a made-up page: what goes into Vercel's queue is all that can leave
  const visit = (href: string) => {
    const at = new URL(href), presses: ((event: unknown) => void)[] = [], added: { src?: string }[] = [];
    const page: any = { URL, URLSearchParams, location: { hostname: at.hostname, href }, document: { createElement: () => ({}), head: { appendChild: (x: { src?: string }) => added.push(x) }, addEventListener: (_: string, on: (event: unknown) => void) => presses.push(on) } };
    page.window = page; createContext(page); runInContext(read("count.js"), page);
    const press = (attributes: Record<string, string>) => presses.forEach(on => on({ target: { closest: () => ({ hasAttribute: (x: string) => x in attributes, getAttribute: (x: string) => attributes[x] ?? null }) } }));
    return { page, added, press, queue: () => JSON.parse(JSON.stringify(page.vaq ?? [])) as unknown[][] };
  };

  it("is counted on the live address only, and before the page's own files touch the address", () => {
    const live = visit("https://dashio.tasleemsa.com/free/cv"); expect(live.added.map(x => x.src)).toEqual(["/_vercel/insights/script.js"]); expect(live.page.vaq[0][0]).toBe("beforeSend"); expect(live.page.vaq[0][1]).toBe(live.page.FreeCvCount.before);
    for (const href of ["http://127.0.0.1:3000/free/cv", "http://localhost/free/cv", "https://dashio.tasleemsa.com.evil.example/free/cv"]) { const other = visit(href); expect(other.added, href).toHaveLength(0); expect(other.page.va, href).toBe(undefined); }
    const html = read("index.html"); expect(html.indexOf("/free/cv/count.js")).toBeGreaterThanOrEqual(0); expect(html.indexOf("/free/cv/count.js") < html.indexOf("/free/cv/app.js")).toBe(true);
  });

  it("never lets a CV carried in the address, a name or anything typed leave with the count", () => {
    const secret = Buffer.from(JSON.stringify({ name: "Reem Almithali", phone: "0500000000" })).toString("base64url"), href = `https://dashio.tasleemsa.com/free/cv?lang=en&utm_source=tiktok&utm_campaign=cv-1&name=Reem&utm_term=0500%20000#cv=${secret}`;
    const { page, press, queue } = visit(href), sent = page.FreeCvCount.before({ type: "pageview", url: href });
    expect(JSON.parse(JSON.stringify(sent))).toEqual({ type: "pageview", url: "https://dashio.tasleemsa.com/free/cv?utm_source=tiktok&utm_campaign=cv-1" });
    expect(page.FreeCvCount.before({ url: "not an address" })).toBe(null);
    press({ download: "CV-Reem-Almithali.docx", href: "blob:x" }); press({ "data-cta": "store-top" }); press({ "data-cta": "Reem 0500" });
    expect(queue().slice(1)).toEqual([["event", { name: "cta", data: { cta: "free-cv-word", path: "/free/cv" } }], ["event", { name: "cta", data: { cta: "store-top", path: "/free/cv" } }]]);
    expect(JSON.stringify(queue())).not.toMatch(/Reem|0500|cv=/);
    const code = read("count.js"); for (const word of ["localStorage", "sessionStorage", "document.cookie", ".value", "innerText", "textContent", "fetch(", "sendBeacon"]) expect(code.includes(word), word).toBe(false);
  });

  it("has one address and a short one, and is in the site map once", () => {
    expect(FREE_CV).toEqual({ path: "/free/cv", file: "free/cv/index.html", short: "/cv" });
    const xml = sitemapXml(["/"], ["ar", "en"], (path: string, language: string) => `https://x.test${path}${language === "ar" ? "" : `?lang=${language}`}`, [FREE_CV.path]); expect(xml.match(/<loc>https:\/\/x\.test\/free\/cv<\/loc>/g)).toHaveLength(1);
    const build = readFileSync("scripts/build-vercel.mjs", "utf8"); expect(build).toContain("dest: `/${FREE_CV.file}`"); expect(build).toContain("Location: FREE_CV.path");
  });
});
