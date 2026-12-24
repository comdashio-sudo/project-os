import fixtureDb from "./testing/pgCompat";
import { readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { whileOwnFileClosed } from "./testing/whileOwnFileClosed";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { buildReportDocx } from "./testing/dailyReportDocumentFixture";
import { buildClaimWithLinesDocx, CLAIM_AR, CLAIM_LINES_AR, CLAIM_LINES_AR_HEADER } from "./testing/constructionDocumentFixture";
import { useProductAccessProvider, ZERO_DATA_ENTRY_PRODUCT, type ProductAccess, type ProductAccessProvider } from "./zeroDataEntry";

// D126-ZERO (owner's order 2026-12-21): the Zero Data Entry trial through the real router, on a real database, to prove that a preview writes nothing at
// all (every table counted before and after). Trial and payment belong to the shared product layer (D126-STORE); here a stand-in that keeps its rules
// (one trial per person per product, 30 minutes from the first successful result, paid only when the layer says so) plugs in through the same seam.
// Every company, name and figure in the files is made up (GPT-D113's report: labour 12 + 8 = 20 against the file's 22).
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number) => appRouter.createCaller({ user: { id: userId, openId: `zde-${userId}`, name: `ZDE ${userId}`, email: `zde-${userId}@zde.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const anonymous = appRouter.createCaller({ user: null } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const fixture = (name: string) => readFileSync(new URL(`./testing/fixtures/${name}`, import.meta.url)).toString("base64");
const THIRTY_MINUTES = 30 * 60_000;

/** The shared layer's rules, kept in memory: what the store agent's module answers on the server. */
function standInLayer(clock: { now: number }) {
  const trials = new Map<number, number>(); const paid = new Set<number>(); const starts: number[] = [];
  const read = (userId: number, product: string): ProductAccess => {
    if (product !== ZERO_DATA_ENTRY_PRODUCT) return { state: "none" };
    if (paid.has(userId)) return { state: "paid" };
    const started = trials.get(userId);
    if (started === undefined) return { state: "none" };
    const endsAt = new Date(started + THIRTY_MINUTES);
    return { state: clock.now < endsAt.getTime() ? "trial_running" : "trial_ended", trialEndsAt: endsAt };
  };
  const layer: ProductAccessProvider = {
    get: async ({ userId, product }) => read(userId, product),
    startTrial: async ({ userId, product, now }) => { if (!trials.has(userId) && !paid.has(userId)) { trials.set(userId, now.getTime()); starts.push(userId); } return read(userId, product); },
  };
  return { layer, paid, starts };
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Zero Data Entry trial preview (D126-ZERO)", () => {
  let connection: fixtureDb.Connection;
  let tables: string[] = [];
  const clock = { now: Date.UTC(2026, 11, 22, 7, 0, 0) };
  const realNow = Date.now;
  const { layer, paid, starts } = standInLayer(clock);
  const ahmed = callerFor(990_001); const sara = callerFor(990_002);
  let word = ""; const pdf = fixture("daily-report-ar-libreoffice.pdf"); const scanned = fixture("daily-report-scanned.pdf");

  /** Every row of every table in the database, so «writes nothing» covers tables nobody thought of. */
  const snapshot = async () => {
    const counts: Record<string, number> = {};
    for (const table of tables) counts[table] = Number((await connection.query<{ n: number }[]>(`SELECT COUNT(*) AS n FROM "${table}"`))[0][0].n);
    return counts;
  };

  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    const [rows] = await connection.query<{ table_name: string }[]>("SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'");
    tables = rows.map(row => row.table_name).sort();
    word = (await buildReportDocx()).toString("base64");
    Date.now = () => clock.now;
  });
  afterAll(async () => { Date.now = realNow; useProductAccessProvider(null); await connection?.end(); });

  it("refuses everything while no product layer is plugged in: no trial opens by mistake", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    useProductAccessProvider(null);
    expect(await code(ahmed.zeroDataEntry.preview({ fileName: "report.pdf", fileBase64: pdf }))).toBe("PROJECT_OS_ZDE_TRIAL_UNAVAILABLE");
    expect(await ahmed.zeroDataEntry.access()).toEqual({ state: "unavailable", trialEndsAt: null, exportAllowed: false });
    expect(await code(anonymous.zeroDataEntry.preview({ fileName: "report.pdf", fileBase64: pdf }))).toMatch(/login|UNAUTHORIZED|10001/i);
  }));

  it("previews an Arabic PDF and a Word file without writing a single row; a refused file does not start the trial; the first good one does", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    useProductAccessProvider(layer);
    const before = await snapshot();
    // a scanned page: refused as such, and the 30 minutes have not started
    const refused = await ahmed.zeroDataEntry.preview({ fileName: "scan.pdf", fileBase64: scanned });
    expect(refused.preview.errors).toEqual([{ code: "PDF_SCANNED" }]);
    expect(refused.access).toEqual({ state: "none", trialEndsAt: null, exportAllowed: false });
    // the D113 Arabic PDF: 12 + 8 = 20 against the file's 22, the trial starts now
    const first = await ahmed.zeroDataEntry.preview({ fileName: "تقرير.pdf", fileBase64: pdf });
    expect(first.preview.errors).toEqual([]);
    expect(first.preview.checks.manpower).toEqual({ computed: { direct: 12, indirect: 8, total: 20 }, stated: { direct: 12, indirect: 8, total: 22 } });
    expect(first.preview.warnings).toContainEqual({ code: "TOTAL_MISMATCH", section: "manpower", detail: "total: 20 ≠ 22" });
    expect(first.access).toEqual({ state: "trial_running", trialEndsAt: new Date(clock.now + THIRTY_MINUTES).toISOString(), exportAllowed: false });
    // the Word file, and the same file twice: same answer, the timer does not move, still nothing written
    clock.now += 5 * 60_000;
    const docx = await ahmed.zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word });
    expect(docx.preview.format).toBe("docx");
    expect(docx.preview.photoCount).toBe(2);
    expect(docx.preview).not.toHaveProperty("photos");
    expect(docx.preview).not.toHaveProperty("approval");
    expect(await ahmed.zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word })).toEqual(docx);
    expect(docx.access.trialEndsAt).toBe(first.access.trialEndsAt);
    expect(starts).toEqual([990_001]);
    expect(await snapshot()).toEqual(before);
  }));

  it("export, download and raw data stay closed during the trial; the trial ends on the server's clock, with no charge, and does not start again", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    expect(await code(ahmed.zeroDataEntry.export({ fileName: "daily.docx", fileBase64: word }))).toBe("PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT");
    clock.now += 25 * 60_000 + 1; // 30 minutes and a millisecond after the first result
    expect(await ahmed.zeroDataEntry.access()).toEqual({ state: "trial_ended", trialEndsAt: expect.any(String), exportAllowed: false });
    expect(await code(ahmed.zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word }))).toBe("PROJECT_OS_ZDE_TRIAL_ENDED");
    expect(await code(ahmed.zeroDataEntry.export({ fileName: "daily.docx", fileBase64: word }))).toBe("PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT");
    expect(paid.has(990_001)).toBe(false);
    expect(starts).toEqual([990_001]);
  }));

  it("a second person has their own trial; the first person's state is not theirs", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    expect(await sara.zeroDataEntry.access()).toEqual({ state: "none", trialEndsAt: null, exportAllowed: false });
    const hers = await sara.zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word });
    expect(hers.access.state).toBe("trial_running");
    expect(await code(ahmed.zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word }))).toBe("PROJECT_OS_ZDE_TRIAL_ENDED");
  }));

  it("once the layer says paid, export gives the rows as read (20, not the file's 22) and still writes nothing", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    const before = await snapshot();
    paid.add(990_001);
    const out = await ahmed.zeroDataEntry.export({ fileName: "تقرير.pdf", fileBase64: pdf });
    expect(out.fileName).toBe("تقرير.xlsx");
    const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from(out.fileBase64, "base64"));
    expect(book.getWorksheet("Manpower")!.getRow(2).values).toEqual([undefined, expect.any(String), 12, 8, 20]);
    expect(book.getWorksheet("Checks")!.getSheetValues().flat()).toContain("TOTAL_MISMATCH");
    expect(await code(ahmed.zeroDataEntry.export({ fileName: "scan.pdf", fileBase64: scanned }))).toBe("PROJECT_OS_ZDE_FILE_NOT_READ:PDF_SCANNED");
    expect(await code(sara.zeroDataEntry.export({ fileName: "daily.docx", fileBase64: word }))).toBe("PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT");
    expect(await snapshot()).toEqual(before);
  }));

  it("an Arabic invoice PDF is recognised as an invoice, its fields come with a confidence, it starts the trial, and still nothing is written", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    const before = await snapshot();
    const omar = callerFor(990_003);
    const out = await omar.zeroDataEntry.preview({ fileName: "فاتورة.pdf", fileBase64: fixture("invoice-ar-libreoffice.pdf") });
    expect(out.kind).toBe("invoice");
    expect(out.preview).toBeNull();
    expect(out.document!.fields.find(f => f.key === "total")).toMatchObject({ number: 11500, confidence: expect.stringMatching(/high|medium/) });
    expect(out.document!.checks.every(c => c.ok)).toBe(true);
    expect(out.access.state).toBe("trial_running");
    expect((await omar.zeroDataEntry.preview({ fileName: "report.pdf", fileBase64: pdf })).kind).toBe("dailyReport");
    paid.add(990_003);
    const book = new ExcelJS.Workbook(); await book.xlsx.load(Buffer.from((await omar.zeroDataEntry.export({ fileName: "فاتورة.pdf", fileBase64: fixture("invoice-ar-libreoffice.pdf") })).fileBase64, "base64"));
    expect(book.getWorksheet("Fields")!.getSheetValues().flat()).toEqual(expect.arrayContaining(["invoice", "vatNumber", "310123456700003"]));
    // the same workbook in Arabic: Arabic sheet names and headings, sheets read right to left
    const arabic = new ExcelJS.Workbook(); await arabic.xlsx.load(Buffer.from((await omar.zeroDataEntry.export({ fileName: "فاتورة.pdf", fileBase64: fixture("invoice-ar-libreoffice.pdf"), language: "ar" })).fileBase64, "base64"));
    expect(arabic.worksheets.map(ws => ws.name)).toEqual(["الحقول", "الفحوص"]);
    expect(arabic.getWorksheet("الحقول")!.getRow(1).values).toEqual([undefined, "المستند", "الحقل", "القيمة", "الرقم", "الثقة", "للمراجعة"]);
    expect(arabic.getWorksheet("الحقول")!.views[0]).toMatchObject({ rightToLeft: true });
    expect(await snapshot()).toEqual(before);
  }));

  it("a payment claim with its item lines: the lines are read and checked, and once paid it comes out in TASLEEM Money's own template; nothing is written", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    const before = await snapshot();
    const salma = callerFor(990_006);
    const fileBase64 = Buffer.from(await buildClaimWithLinesDocx("مستخلص جاري", CLAIM_AR, CLAIM_LINES_AR_HEADER, CLAIM_LINES_AR, { rtl: true })).toString("base64");
    const out = await salma.zeroDataEntry.preview({ fileName: "مستخلص-08.docx", fileBase64 });
    expect(out.kind).toBe("paymentClaim");
    expect(out.document!.lines.map(line => [line.code, line.qty, line.rate, line.amount])).toEqual([["A100", 250, 1000, 250000], ["B200", 100, 1500, 150000]]);
    expect(out.document!.checks.find(check => check.code === "ARITHMETIC_VARIANCE")).toMatchObject({ ok: true });
    await expect(salma.zeroDataEntry.export({ fileName: "مستخلص-08.docx", fileBase64, template: "money" })).rejects.toThrow("PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT");
    paid.add(990_006);
    const money = new ExcelJS.Workbook(); await money.xlsx.load(Buffer.from((await salma.zeroDataEntry.export({ fileName: "مستخلص-08.docx", fileBase64, template: "money" })).fileBase64, "base64"));
    expect(money.worksheets.map(ws => ws.name)).toEqual(["العقد", "البنود", "المستخلصات", "أسطر المستخلصات"]);
    expect(money.getWorksheet("أسطر المستخلصات")!.rowCount).toBe(3);
    const plain = new ExcelJS.Workbook(); await plain.xlsx.load(Buffer.from((await salma.zeroDataEntry.export({ fileName: "مستخلص-08.docx", fileBase64, language: "ar" })).fileBase64, "base64"));
    expect(plain.worksheets.map(ws => ws.name)).toEqual(["الحقول", "الفحوص", "الأسطر"]);
    // a claim without an item table has no TASLEEM Money file
    const bare = Buffer.from(await buildClaimWithLinesDocx("مستخلص جاري", CLAIM_AR, ["ملاحظات"], [["لا شيء"]], { rtl: true })).toString("base64");
    await expect(salma.zeroDataEntry.export({ fileName: "x.docx", fileBase64: bare, template: "money" })).rejects.toThrow("PROJECT_OS_ZDE_NO_CLAIM_LINES");
    expect(await snapshot()).toEqual(before);
  }));

  it("a person the shared layer refuses (no approved identity yet): the screen's access read answers with the reason, the preview stays refused", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    const { TRPCError } = await import("@trpc/server");
    const refusing: ProductAccessProvider = { get: async () => { throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_TRIAL_IDENTITY_REQUIRED" }); }, startTrial: async () => { throw new Error("not reached"); } };
    useProductAccessProvider(refusing);
    expect(await sara.zeroDataEntry.access()).toMatchObject({ state: "blocked", reason: "PROJECT_OS_TRIAL_IDENTITY_REQUIRED", exportAllowed: false, messages: { ar: expect.any(String), en: expect.any(String), ur: expect.any(String) } });
    expect(await code(sara.zeroDataEntry.preview({ fileName: "daily.docx", fileBase64: word }))).toBe("PROJECT_OS_TRIAL_IDENTITY_REQUIRED");
    useProductAccessProvider(layer);
  }));

  it("refuses an empty file, a file over 3 MB and fields it does not know", whileOwnFileClosed("ZERO_DATA_ENTRY", async () => {
    expect(await code(sara.zeroDataEntry.preview({ fileName: "x.pdf", fileBase64: "" }))).toMatch(/too_small|String must contain/i);
    expect(await code(sara.zeroDataEntry.preview({ fileName: "x.pdf", fileBase64: Buffer.alloc(3 * 1024 * 1024 + 1).toString("base64") }))).toMatch(/PROJECT_OS_ZDE_FILE_TOO_LARGE|too_big/);
    expect(await code(sara.zeroDataEntry.preview({ fileName: "x.pdf", fileBase64: pdf, tenantId: "x" } as never))).toMatch(/unrecognized/i);
  }));
});
