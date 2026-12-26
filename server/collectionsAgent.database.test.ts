import fixtureDb from "./testing/pgCompat";
import ExcelJS from "exceljs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { whileOwnFileClosed } from "./testing/whileOwnFileClosed";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { COLLECTIONS_PRODUCT, useCollectionsAccessProvider } from "./collectionsAgent";
import type { ProductAccess, ProductAccessProvider } from "./zeroDataEntry";

// D127-COLLECT (owner's order 2026-12-21): the Collections Agent through the real router, on a real database, to prove that a preview and an export
// write nothing at all (every table counted before and after), that the router refuses what it must, and that trial and payment follow the shared
// product layer's rules through the agent's own seam. Every company, name and figure is made up.
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number) => appRouter.createCaller({ user: { id: userId, openId: `col-${userId}`, name: `COL ${userId}`, email: `col-${userId}@col.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { headers: {} }, res: { clearCookie: () => undefined, cookie: () => undefined } } as unknown as TrpcContext);
const anonymous = appRouter.createCaller({ user: null } as unknown as TrpcContext);
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");
const THIRTY_MINUTES = 30 * 60_000;

function standInLayer(clock: { now: number }) {
  const trials = new Map<number, number>(); const paid = new Set<number>();
  const read = (userId: number, product: string): ProductAccess => {
    if (product !== COLLECTIONS_PRODUCT) return { state: "none" };
    if (paid.has(userId)) return { state: "paid" };
    const started = trials.get(userId);
    if (started === undefined) return { state: "none" };
    const endsAt = new Date(started + THIRTY_MINUTES);
    return { state: clock.now < endsAt.getTime() ? "trial_running" : "trial_ended", trialEndsAt: endsAt };
  };
  const layer: ProductAccessProvider = {
    get: async ({ userId, product }) => read(userId, product),
    startTrial: async ({ userId, product, now }) => { if (!trials.has(userId) && !paid.has(userId)) trials.set(userId, now.getTime()); return read(userId, product); },
  };
  return { layer, paid };
}

async function receivables() {
  const book = new ExcelJS.Workbook();
  const ws = book.addWorksheet("الذمم");
  ws.addRow(["رقم الفاتورة", "العميل", "تاريخ الاستحقاق", "المبلغ", "المدفوع", "البريد", "الجوال"]);
  ws.addRow(["INV-1", "شركة المثال", "01/11/2026", 12000, 2000, "ap@client.example.test", "0500000001"]);
  ws.addRow(["INV-2", "Example Builders", "10/12/2026", 3000, 0, "", "0500000002"]);
  return Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
}

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("Collections Agent (D127-COLLECT)", () => {
  let connection: fixtureDb.Connection;
  let tables: string[] = [];
  const clock = { now: Date.UTC(2026, 11, 21, 6, 0, 0) };
  const realNow = Date.now;
  const { layer, paid } = standInLayer(clock);
  const owner = callerFor(991_001); const other = callerFor(991_002);
  let sheet = "";

  const snapshot = async () => {
    const counts: Record<string, number> = {};
    for (const table of tables) counts[table] = Number((await connection.query<{ n: number }[]>(`SELECT COUNT(*) AS n FROM "${table}"`))[0][0].n);
    return counts;
  };

  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    const [rows] = await connection.query<{ table_name: string }[]>("SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'");
    tables = rows.map(row => row.table_name).sort();
    sheet = await receivables();
    Date.now = () => clock.now;
  });
  afterAll(async () => { Date.now = realNow; useCollectionsAccessProvider(null); await connection?.end(); });

  it("refuses everything while no product layer is plugged in, and refuses a visitor who is not signed in", whileOwnFileClosed("COLLECTIONS", async () => {
    useCollectionsAccessProvider(null);
    expect(await code(owner.collections.preview({ sheet: { fileName: "ar.xlsx", fileBase64: sheet } }))).toBe("PROJECT_OS_COLLECTIONS_TRIAL_UNAVAILABLE");
    expect(await owner.collections.access()).toEqual({ state: "unavailable", trialEndsAt: null, exportAllowed: false });
    expect(await code(anonymous.collections.preview({ sheet: { fileName: "ar.xlsx", fileBase64: sheet } }))).toMatch(/login|UNAUTHORIZED|10001/i);
  }));

  it("imports and plans without writing a single row, with the person's own events; the trial starts at that first import", whileOwnFileClosed("COLLECTIONS", async () => {
    useCollectionsAccessProvider(layer);
    const before = await snapshot();
    const out = await owner.collections.preview({ sheet: { fileName: "ar.xlsx", fileBase64: sheet }, sender: "شركة المثال للمقاولات",
      events: [{ type: "reminded", debtor: "شركة المثال", stage: "firm", channel: "email", date: "2026-12-21" }] });
    expect(out.import.imported).toBe(2);
    expect(out.access).toEqual({ state: "trial_running", trialEndsAt: new Date(clock.now + THIRTY_MINUTES).toISOString(), exportAllowed: false });
    const plan = out.plan!;
    expect(plan.debtors.find(d => d.debtor === "شركة المثال")!.nextReminder).toBe("2026-12-27"); // reminded today at the firm stage: 5 days, Saturday → Sunday
    expect(plan.board.remind.map(r => r.debtor)).toEqual(["Example Builders"]);
    expect(await snapshot()).toEqual(before);
  }));

  it("refuses an event the screen could not have made and a field it does not know", whileOwnFileClosed("COLLECTIONS", async () => {
    useCollectionsAccessProvider(layer);
    expect(await code(owner.collections.preview({ sheet: { fileName: "ar.xlsx", fileBase64: sheet }, events: [{ type: "paid", itemId: "x", amount: -5, date: "2026-12-21" }] as never }))).toMatch(/too_small|greater than 0|Number must be/i);
    expect(await code(owner.collections.preview({ sheet: { fileName: "ar.xlsx", fileBase64: sheet }, events: [{ type: "reminded", debtor: "x", stage: "angry", channel: "email", date: "2026-12-21" }] as never }))).toMatch(/invalid_value|invalid_enum_value|Invalid enum|Invalid option/i);
    expect(await code(owner.collections.preview({ sheet: { fileName: "ar.xlsx", fileBase64: sheet }, send: true } as never))).toMatch(/unrecognized_keys|Unrecognized key/i);
  }));

  it("ends after 30 minutes of server time; export is refused until paid, then comes back without writing anything; another person has their own trial", whileOwnFileClosed("COLLECTIONS", async () => {
    useCollectionsAccessProvider(layer);
    const file = { fileName: "ar.xlsx", fileBase64: sheet };
    expect(await code(owner.collections.export({ sheet: file }))).toBe("PROJECT_OS_COLLECTIONS_EXPORT_NEEDS_PAYMENT");
    clock.now += THIRTY_MINUTES + 1;
    expect(await code(owner.collections.preview({ sheet: file }))).toBe("PROJECT_OS_COLLECTIONS_TRIAL_ENDED");
    expect(await owner.collections.access()).toMatchObject({ state: "trial_ended", exportAllowed: false });
    expect((await other.collections.preview({ sheet: file })).access.state).toBe("trial_running");
    paid.add(991_001);
    const before = await snapshot();
    const out = await owner.collections.export({ sheet: file, language: "en" });
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(Buffer.from(out.fileBase64, "base64") as unknown as ArrayBuffer);
    expect(book.worksheets.map(ws => ws.name)).toEqual(["Today", "Debtors", "Invoices and claims", "Cash forecast"]);
    expect(await snapshot()).toEqual(before);
  }));
});
