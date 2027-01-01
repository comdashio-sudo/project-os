// The instant designed CV (owner, 2026-12-31: the buyer pays by card and has the CV that same moment; price his «٢٩», VAT included, the row CV_NOW). The page is
// client/public/cv-now. The visitor's answers stay in their own browser; they reach this server only when a buyer asks for the finished file, which is made here
// from them and handed straight back: nothing of the CV is stored or logged. The files open only on a purchase the server recorded (server/productTrials.ts), so no
// file of the designed CV can be made without paying. No AI, no outside service: layout and templates only, and no word of ours in the CV.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { TRPCError } from "@trpc/server";
import bidiFactory from "bidi-js";
import PDFDocument from "pdfkit";
import { z } from "zod";
import type { Mailer } from "./_core/auth/mailer";
import { createRateLimiter } from "./_core/auth/rateLimiter";
import { assertToolOperation, recordFirstPaidUse } from "./productTrials";
import { saleRefusal } from "./storeSaleGate";
import "../client/public/cv-now/layout.js";
import "../client/public/free/cv/word.js";

type Pair = [string, string];
type Step = { k: "r"; x: number; y: number; w: number; h: number; c: string; r: number } | { k: "t"; s: string; x: number; y: number; z: number; b: number; c: string; a: "l" | "r" | "c" };
type Layout = { layout: (input: Record<string, unknown>) => { pages: Step[][]; scale: number }; DESIGNS: string[]; COLOR: Record<string, { acc: string }> };
const { CvNow, FreeCvWord } = globalThis as unknown as { CvNow: Layout; FreeCvWord: { word: (input: Record<string, unknown>) => Uint8Array } };

const text = (max: number) => z.string().max(max);
const pair = (max: number) => z.tuple([text(max), text(max)]);
const date = z.object({ m: z.number().int().min(1).max(12).nullable(), y: z.number().int().min(1940).max(2100) }).strict().nullable();
const learnt = z.array(z.object({ what: pair(200), at: pair(200), extra: pair(60).optional(), year: pair(60) }).strict()).max(15);
export const cvNowSheet = z.object({
  lang: z.enum(["ar", "en"]),
  design: z.enum(["pillar", "crown", "calm"]),
  color: z.enum(["navy", "green", "wine", "blue", "ink"]),
  order: z.array(z.enum(["summary", "work", "study", "courses", "skills", "tongues"])).min(1).max(6),
  heads: z.object({ summary: pair(80), work: pair(80), study: pair(80), courses: pair(80), skills: pair(80), tongues: pair(80), contact: pair(80), figs: pair(80) }).strict(),
  cv: z.object({
    name: pair(120), role: pair(120), city: pair(80), phone: text(40), mail: text(160), link: text(200), summary: pair(900),
    jobs: z.array(z.object({ title: pair(160), at: pair(160), from: date, to: date, now: z.boolean(), lines: z.array(pair(600)).max(20) }).strict()).max(12),
    studies: learnt, courses: learnt, skills: z.array(pair(80)).max(40),
    tongues: z.array(z.object({ t: pair(60), level: z.number().int().min(0).max(4).nullable() }).strict()).max(12),
    figs: z.array(z.object({ n: text(24), t: pair(80) }).strict()).max(3),
  }).strict(),
}).strict();
export const cvNowInput = cvNowSheet.extend({ kind: z.enum(["pdf", "word"]) }).strict();
export type CvNowInput = z.infer<typeof cvNowInput>;
export type CvNowSheet = z.infer<typeof cvNowSheet>;

const fonts = new Map<string, Buffer>();
/** The CV's letters: IBM Plex Sans Arabic (OFL), the same drawing the page uses; beside the bundled function on Vercel (scripts/build-vercel.mjs copies server/assets/fonts). */
function font(name: string) {
  const known = fonts.get(name); if (known) return known;
  const found = [path.join(path.dirname(new URL(import.meta.url).pathname), "fonts", name), path.resolve(process.cwd(), "server/assets/fonts", name)].find(candidate => existsSync(candidate));
  if (!found) throw new Error("cv font missing");
  const bytes = readFileSync(found); fonts.set(name, bytes); return bytes;
}

const bidi = bidiFactory();
const ARABIC = /[\u0600-\u06FF\u200C\u200D]/;
type Run = { s: string; f: "ar" | "la"; at: number };
/** A line with no Arabic letter in it (a phone number, an address) reads left to right on an Arabic page too, so «+966…» keeps its plus in front. A line cut into runs of one font and one direction, each with its place in the reading order, in the order they stand on the paper from left to right. */
export function visualRuns(line: string, rtl: boolean): Run[] {
  const levels = bidi.getEmbeddingLevels(line, rtl && ARABIC.test(line) ? "rtl" : "ltr");
  const order = Array.from({ length: line.length }, (_v, i) => i);
  for (const [a, b] of bidi.getReorderSegments(line, levels)) order.splice(a, b - a + 1, ...order.slice(a, b + 1).reverse());
  const runs: Array<{ ix: number[]; f: "ar" | "la"; rtl: boolean }> = [];
  for (const i of order) {
    if (line[i] === "\u200E") continue; // a direction mark: it has done its work above and has no shape
    const back = levels.levels[i] % 2 === 1, last = runs.at(-1);
    const f = ARABIC.test(line[i]) || (line[i] === " " && last?.f === "ar") ? "ar" as const : "la" as const;
    if (last && last.f === f && last.rtl === back) last.ix.push(i); else runs.push({ ix: [i], f, rtl: back });
  }
  return runs.map(run => ({
    // an Arabic run goes to the font in reading order (the font lays it out right to left itself); signs and brackets inside right-to-left text are placed and mirrored here
    s: run.f === "ar" ? [...run.ix].sort((a, b) => a - b).map(i => line[i]).join("") : run.ix.map(i => (run.rtl ? bidi.getMirroredCharacter(line[i]) ?? line[i] : line[i])).join(""),
    f: run.f, at: Math.min(...run.ix),
  }));
}

// with a feature list, even an empty one, the font lays a run out whole; without it pdfkit takes it word by word from left to right and an Arabic phrase comes out reversed
// kerning stays off (and in the page's preview): a pair the font pushes apart («ري», «يو») is read by machines as two words
const WHOLE = { features: { kern: false } as unknown as PDFKit.Mixins.OpenTypeFeatures[] };
const NO_MARKS = /[\u064C-\u0652\u0670]/g; // a vowel mark is a shape of its own, and a machine that reads the PDF puts it in the wrong place; the Word file keeps what they wrote

export async function cvNowPdf(input: CvNowSheet): Promise<Buffer> {
  const rtl = input.lang === "ar", k = rtl ? 0 : 1;
  const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: false, info: { Title: `${input.cv.name[k]}${rtl ? "، سيرة ذاتية" : ", CV"}`, Author: input.cv.name[k], Producer: "", Creator: "" }, lang: rtl ? "ar" : "en" });
  const chunks: Buffer[] = []; doc.on("data", chunk => chunks.push(chunk)); const ended = new Promise(resolve => doc.on("end", resolve));
  for (const f of ["ar", "la"]) for (const weight of [400, 600, 700]) doc.registerFont(`${f}${weight}`, font(`plex-${f}-${weight}.woff`) as unknown as string);
  const use = (f: "ar" | "la", weight: number) => doc.font(`${f}${weight}`);
  const width = (run: Run, size: number, weight: number) => { use(run.f, weight); doc.fontSize(size); return doc.widthOfString(run.s, WHOLE); };
  const measure = (value: string, size: number, weight: number) => visualRuns(value.replace(NO_MARKS, ""), rtl).reduce((sum, run) => sum + width(run, size, weight), 0);
  const { pages } = CvNow.layout({ ...input, measure });
  for (const steps of pages) {
    doc.addPage();
    for (const step of steps) {
      if (step.k === "r") { if (step.r) doc.roundedRect(step.x, step.y, step.w, step.h, step.r).fill(step.c); else doc.rect(step.x, step.y, step.w, step.h).fill(step.c); continue; }
      const runs = visualRuns(step.s.replace(NO_MARKS, ""), rtl).map(run => ({ ...run, w: width(run, step.z, step.b) })), all = runs.reduce((sum, run) => sum + run.w, 0);
      let x = step.a === "l" ? step.x : step.a === "r" ? step.x - all : step.x - all / 2;
      const placed = runs.map(run => { const here = { ...run, x }; x += run.w; return here; });
      doc.fillColor(step.c);
      // written in reading order, each at its own place, so a person who copies the text or a machine that reads it gets the sentence as written
      for (const run of placed.sort((a, b) => a.at - b.at)) { use(run.f, step.b); doc.fontSize(step.z).text(run.s, run.x, step.y, { ...WHOLE, lineBreak: false, baseline: "alphabetic" } as PDFKit.Mixins.TextOptions); }
    }
  }
  // the font draws some pairs of letters as one shape («بر», «في», «لا»); a reader turns right-to-left text round letter by letter, so such a pair is listed the other
  // way round and comes out as written («خبرة», not «خربة»). The tanween is drawn over its letter and left out of the text that is read
  for (const used of Array.from(new Set(Object.values((doc as unknown as { _fontFamilies: Record<string, { unicode?: number[][] }> })._fontFamilies)))) {
    if (used.unicode) used.unicode = used.unicode.map(points => (!points ? points : points.length > 1 && points.some(point => point >= 0x600 && point < 0x700) ? [...points].reverse() : points.length === 1 && points[0] === 0x64B ? [0x200D] : points));
  }
  doc.end(); await ended;
  return Buffer.concat(chunks);
}

/** The copy for job sites: one column, usual headings, real text (the free page's own writer, client/public/free/cv/word.js, tested on readers), in the buyer's colour. */
export function cvNowWord(input: CvNowSheet): Buffer {
  const k = input.lang === "en" ? 1 : 0, cv = input.cv, some = (value: Pair) => Boolean(value[k].trim());
  const heads = Object.fromEntries(["summary", "work", "study", "courses", "skills", "tongues"].map(id => [id, input.heads[id as keyof typeof input.heads]]));
  const load = cv.jobs.reduce((sum, job) => sum + 2 + job.lines.filter(some).length, 0) + cv.studies.length + cv.courses.length + Math.ceil(cv.summary[k].length / 95) * 1.2;
  const order = [...input.order]; for (const id of ["skills", "study", "courses", "tongues"] as const) if (!order.includes(id)) order.push(id);
  return Buffer.from(FreeCvWord.word({
    lang: input.lang, color: input.color === "blue" ? "navy" : input.color, look: "soft", room: load < 13 ? 0 : load < 19 ? 1 : load < 26 ? 2 : 3, heads, order,
    cv: { ...cv, skills: cv.skills.map(([ar, en]): Pair => [/[\u0600-\u06FF]/.test(ar) ? ar : `${ar}\u200F`, en]), // «Excel، Word» stays in the order it was chosen
      studies: cv.studies.map(study => study.at.some(at => at.trim()) ? { ...study, at: study.at.map((at, i) => [at, study.extra?.[i] ?? ""].filter(x => x.trim()).join(i ? ", " : "، ") + (study.year[i]!.trim() ? ` (${study.year[i]})` : "")) as Pair, extra: ["", ""] as Pair, year: ["", ""] as Pair } : { ...study, year: study.year.map(year => (year.trim() ? `(${year})` : year)) as Pair }), jobs: cv.jobs.map(job => ({ ...job, from: job.from?.m ? job.from : null, to: job.now || !job.to?.m ? null : job.to })) },
  }));
}

const MIME = { pdf: "application/pdf", word: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" } as const;
export async function cvNowFile(input: CvNowInput) {
  const k = input.lang === "en" ? 1 : 0, name = input.cv.name[k].trim();
  if (!name) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_CV_NAME_MISSING" });
  const bytes = input.kind === "pdf" ? await cvNowPdf(input) : cvNowWord(input);
  const safe = name.replace(/[\\/:*?"<>|\s\u0000-\u001F]+/g, "-").slice(0, 60);
  return { fileName: `${k ? "CV" : "سيرة"}-${safe}${input.kind === "word" ? (k ? "-job-sites" : "-لمواقع-التوظيف") : ""}.${input.kind === "pdf" ? "pdf" : "docx"}`, mimeType: MIME[input.kind], bytes };
}

/** Whether a buyer can pay for it in this environment: held from sale until the owner's yes (SALE_HELD in shared/storeCatalog.ts). */
export const cvNowOnSale = (env: NodeJS.ProcessEnv = process.env) => saleRefusal(["CV_NOW"], env) === null;

// a file is about a third of a second of work: generous for a person who edits and downloads again, closed to a script
const files = createRateLimiter({ windowMs: 10 * 60_000, max: 60 }), mails = createRateLimiter({ windowMs: 60 * 60_000, max: 6 });
const tooMany = () => new TRPCError({ code: "TOO_MANY_REQUESTS", message: "PROJECT_OS_STORE_LEAD_TOO_MANY" });

/** A finished file for a buyer: refused without a recorded purchase, again as often as they like after it. The first one stamps the purchase as used (the refund rule). */
export async function cvNowFileForBuyer(userId: number, input: CvNowInput) {
  await assertToolOperation(userId, "CV_NOW", "download");
  if (!files.hit(String(userId))) throw tooMany();
  const { bytes, ...file } = await cvNowFile(input);
  await recordFirstPaidUse(userId, "CV_NOW");
  return { ...file, base64: bytes.toString("base64") };
}

/** The same files to the buyer's own account address and to no other, for a phone app that blocks downloads. */
export async function cvNowMailToBuyer(user: { id: number; email: string | null }, sheets: CvNowSheet[], mailer: Mailer | null) {
  await assertToolOperation(user.id, "CV_NOW", "download");
  if (!mailer || !user.email) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "PROJECT_OS_CV_MAIL_OFF" });
  if (!mails.hit(String(user.id))) throw tooMany();
  const attachments: { filename: string; content: Buffer; contentType: string }[] = [];
  for (const sheet of sheets) for (const kind of ["pdf", "word"] as const) { const file = await cvNowFile({ ...sheet, kind }); attachments.push({ filename: file.fileName, content: file.bytes, contentType: file.mimeType }); }
  const ar = "سيرتك الذاتية من متجر داشيو مرفقة بهذه الرسالة. لمواقع التوظيف ارفع ملف Word، وللأشخاص أرسل PDF. تستطيع تعديلها وتنزيلها من جديد من الصفحة نفسها.";
  const en = "Your CV from the DASHIO store is attached. For job sites, upload the Word file; to send it to people, send the PDF. You can change it and download it again from the same page.";
  await mailer.send({ to: user.email, subject: "سيرتك الذاتية من داشيو | Your CV from DASHIO", text: `${ar}\n\n${en}`, html: `<p dir="rtl" lang="ar">${ar}</p><p dir="ltr" lang="en">${en}</p>`, attachments });
  await recordFirstPaidUse(user.id, "CV_NOW");
  return { to: user.email };
}
