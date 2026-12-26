// D127-COLLECT: the Collections Agent's server side, against a product layer in memory plugged into its own seam. Every name and figure is made up.
import { afterEach, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { collectionsAccess, exportCollections, previewCollections, riyadhDay, startCollections, useCollectionsAccessProvider, COLLECTIONS_MAX_DEBTORS, COLLECTIONS_PRODUCT } from "./collectionsAgent";
import type { ProductAccess, ProductAccessProvider } from "./zeroDataEntry";
import { buildLabelledDocx, INVOICE_EN } from "./testing/constructionDocumentFixture";

function memoryLayer() {
  const started = new Map<string, number>(), paid = new Set<number>(), calls: string[] = [];
  const key = (userId: number, product: string) => `${userId}:${product}`;
  const read = (userId: number, product: string, now: Date): ProductAccess => {
    if (paid.has(userId)) return { state: "paid" };
    const s = started.get(key(userId, product));
    if (s == null) return { state: "none" };
    return now.getTime() < s + 30 * 60_000 ? { state: "trial_running", trialEndsAt: new Date(s + 30 * 60_000) } : { state: "trial_ended", trialEndsAt: new Date(s + 30 * 60_000) };
  };
  const provider: ProductAccessProvider = {
    async get({ userId, product, now }) { calls.push(`get:${product}`); return read(userId, product, now); },
    async startTrial({ userId, product, now }) { calls.push(`start:${product}`); if (!started.has(key(userId, product))) started.set(key(userId, product), now.getTime()); return read(userId, product, now); },
    async recordUse({ userId, product }) { calls.push(`use:${product}:${userId}`); },
  };
  useCollectionsAccessProvider(provider);
  return { started, paid, calls };
}
afterEach(() => useCollectionsAccessProvider(null));
// 09:00 in Riyadh on Monday 21 December 2026
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 21, 6, 0) + minutes * 60_000);

async function workbook(rows: unknown[][], extraSheet = true) {
  const book = new ExcelJS.Workbook();
  if (extraSheet) book.addWorksheet("Notes").addRow(["Prepared by the accounts team"]);
  const ws = book.addWorksheet("AR");
  for (const row of rows) ws.addRow(row);
  return Buffer.from(await book.xlsx.writeBuffer()).toString("base64");
}
const SHEET_ROWS = [
  ["Invoice No", "Customer", "Due Date", "Amount", "Paid", "Email", "WhatsApp"],
  ["INV-1", "Example Trading", new Date(Date.UTC(2026, 10, 1)), 12000, 2000, "ap@client.example.test", "0500000001"],
  ["INV-2", "Example Trading", new Date(Date.UTC(2026, 11, 10)), 3000, 0, "ap@client.example.test", ""],
  ["INV-3", "Example Builders", new Date(Date.UTC(2027, 0, 15)), 8000, 0, "", "0500000002"],
  ["INV-4", "Paid Example", new Date(Date.UTC(2026, 11, 1)), 500, 500, "", ""],
];

describe("collections.preview (D127)", () => {
  it("is refused while no product layer is plugged in, and the screen hears «unavailable»", async () => {
    await expect(previewCollections({ userId: 1, pasted: "Customer,Amount,Due Date\nExample,100,2026-12-01", now: at(0) })).rejects.toThrow("PROJECT_OS_COLLECTIONS_TRIAL_UNAVAILABLE");
    expect(await collectionsAccess({ userId: 1 })).toEqual({ state: "unavailable", trialEndsAt: null, exportAllowed: false });
  });

  it("reads the right sheet of an Excel file, says how many were imported and why the rest were not, and starts the 30 minutes", async () => {
    const m = memoryLayer();
    const out = await previewCollections({ userId: 7, sheet: { fileName: "receivables.xlsx", fileBase64: await workbook(SHEET_ROWS) }, sender: "Example Co", now: at(0) });
    expect(out.import.imported).toBe(3);
    expect(out.import.files[0]).toMatchObject({ name: "receivables.xlsx", kind: "sheet", sheetName: "AR", imported: 3, skipped: 1, headerRow: 1 });
    expect(out.import.skipped).toEqual([{ source: "receivables.xlsx", row: 5, reason: "ALREADY_PAID", number: "INV-4" }]);
    expect(out.access).toEqual({ state: "trial_running", trialEndsAt: at(30).toISOString(), exportAllowed: false });
    expect(m.calls.filter(c => c.startsWith("start"))).toEqual([`start:${COLLECTIONS_PRODUCT}`]);
    const plan = out.plan!;
    expect(plan.today).toBe("2026-12-21");
    expect(plan.totals).toMatchObject({ open: 21000, overdue: 13000, debtors: 2 });
    // Example Trading: 50 days late on INV-1 → firm, both channels, a draft in each language with working links
    expect(plan.board.remind).toEqual([{ key: "example trading", debtor: "Example Trading", stage: "firm", amount: 13000, currency: "SAR", channels: ["email", "whatsapp"], reason: "days_overdue" }]);
    const en = plan.drafts.find(d => d.language === "en")!;
    expect(en.links.email).toMatch(/^mailto:ap%40client\.example\.test\?/);
    expect(en.links.whatsapp).toMatch(/^https:\/\/wa\.me\/966500000001\?text=/);
    expect(plan.art132.sources.map(s => s.url)).toEqual(["https://www.uqn.gov.sa/decisions-and-regulations/4002573", "https://www.mof.gov.sa/en/w/minister-of-finance-approves-the-implementing-regulations-of-the-government-tenders-and-procurement-law"]);
  });

  it("takes a Google Sheet pasted as text and the person's own events (a payment and a promise) into the plan", async () => {
    memoryLayer();
    const pasted = "رقم الفاتورة\tالعميل\tتاريخ الاستحقاق\tالمبلغ\n101\tشركة المثال\t01/12/2026\t5000\n102\tشركة أخرى\t05/12/2026\t2000";
    const out = await previewCollections({ userId: 8, pasted, events: [
      { type: "paid", itemId: "p2-101", amount: 1000, date: "2026-12-20" },
      { type: "promise", itemId: "p3-102", date: "2026-12-24", at: "2026-12-21T05:00:00Z" },
    ], now: at(0) });
    expect(out.import.imported).toBe(2);
    expect(out.plan!.totals.open).toBe(6000);
    expect(out.plan!.debtors.find(d => d.debtor === "شركة أخرى")!.paused).toBe("promised");
    expect(out.plan!.forecast.weeks[0].expected).toBeGreaterThan(0);
  });

  it("reads an invoice document through the document employee, with the debtor the person typed", async () => {
    memoryLayer();
    const doc = (await buildLabelledDocx("Tax Invoice", INVOICE_EN)).toString("base64");
    const out = await previewCollections({ userId: 9, documents: [{ fileName: "inv.docx", fileBase64: doc, debtor: "Example Client", dueDate: "2026-12-01", email: "ap@client.example.test" }], now: at(0) });
    expect(out.import.imported).toBe(1);
    const item = out.plan!.debtors[0].items[0];
    expect([item.number, item.amount, item.dueDate, item.debtor]).toEqual(["INV-2026-0417", 13800, "2026-12-01", "Example Client"]);
    const noDebtor = await previewCollections({ userId: 9, documents: [{ fileName: "inv.docx", fileBase64: doc, debtor: " " }], now: at(1) });
    expect(noDebtor.import.skipped.map(s => s.reason)).toEqual(["NO_DEBTOR"]);
  });

  it("keeps the plan to 300 debtors: later debtors are left out with their reason, and a known debtor's later invoice still comes in", async () => {
    memoryLayer();
    const name = (n: number) => `Example Debtor ${String(n).padStart(3, "0")}`;
    const rows = Array.from({ length: 302 }, (_, i) => `INV-${i + 1},${name(i + 1)},2026-12-01,100`);
    rows.push("INV-9001,example  debtor 001,2026-12-01,50"); // the first debtor again, other spaces and case
    const out = await previewCollections({ userId: 12, pasted: ["Invoice No,Customer,Due Date,Amount", ...rows].join("\n"), now: at(0) });
    expect(COLLECTIONS_MAX_DEBTORS).toBe(300);
    expect(out.import.imported).toBe(301);
    expect(out.import.skipped.filter(s => s.reason === "TOO_MANY_DEBTORS").map(s => s.number)).toEqual(["INV-301", "INV-302"]);
    expect(out.plan!.debtors).toHaveLength(300);
    expect(out.plan!.debtors.find(d => d.debtor === name(1))!.items.map(i => i.number)).toEqual(["INV-1", "INV-9001"]);
  });

  it("a file that imports nothing does not start the trial", async () => {
    const m = memoryLayer();
    const out = await previewCollections({ userId: 10, pasted: "Name,Role\nExample,Engineer", now: at(0) });
    expect([out.import.imported, out.plan, out.access.state]).toEqual([0, null, "none"]);
    expect(out.import.files).toEqual([{ name: "pasted", kind: "pasted", imported: 0, skipped: 0, reason: "NO_HEADER" }]);
    expect(m.started.size).toBe(0);
  });

  it("a second file ten minutes later keeps the same window; after 30 minutes the preview is refused and nothing is read", async () => {
    memoryLayer();
    const file = { fileName: "ar.xlsx", fileBase64: await workbook(SHEET_ROWS) };
    const a = await previewCollections({ userId: 11, sheet: file, now: at(0) });
    const b = await previewCollections({ userId: 11, sheet: file, now: at(10) });
    expect(b.access.trialEndsAt).toBe(a.access.trialEndsAt);
    await expect(previewCollections({ userId: 11, sheet: file, now: at(30) })).rejects.toThrow("PROJECT_OS_COLLECTIONS_TRIAL_ENDED");
    expect(await collectionsAccess({ userId: 11, now: at(31) })).toMatchObject({ state: "trial_ended", exportAllowed: false });
  });

  it("refuses an empty request, an empty file, more than 3 MB and a file that is not a spreadsheet", async () => {
    memoryLayer();
    await expect(previewCollections({ userId: 12, now: at(0) })).rejects.toThrow("PROJECT_OS_COLLECTIONS_NOTHING_TO_READ");
    await expect(previewCollections({ userId: 12, sheet: { fileName: "a.xlsx", fileBase64: "" }, now: at(0) })).rejects.toThrow("PROJECT_OS_COLLECTIONS_FILE_EMPTY");
    await expect(previewCollections({ userId: 12, sheet: { fileName: "a.xlsx", fileBase64: Buffer.alloc(3 * 1024 * 1024 + 1, 1).toString("base64") }, now: at(0) })).rejects.toThrow("PROJECT_OS_COLLECTIONS_FILE_TOO_LARGE");
    await expect(previewCollections({ userId: 12, sheet: { fileName: "a.xlsx", fileBase64: Buffer.from("not a workbook").toString("base64") }, now: at(0) })).rejects.toThrow("PROJECT_OS_COLLECTIONS_SHEET_UNREADABLE");
  });
});

describe("collections.start: the browser agent's week (2026-12-25)", () => {
  it("starts once, at the first confirmed sheet, answers a running week as it is, and is refused after the end", async () => {
    const m = memoryLayer();
    expect(await startCollections({ userId: 21, lines: 9, now: at(0) })).toEqual({ state: "trial_running", trialEndsAt: at(30).toISOString(), exportAllowed: false });
    expect((await startCollections({ userId: 21, lines: 4, now: at(10) })).trialEndsAt).toBe(at(30).toISOString());
    expect(m.calls.filter(c => c.startsWith("start"))).toHaveLength(1); // a second file uses none of the try-out's results
    await expect(startCollections({ userId: 21, lines: 4, now: at(31) })).rejects.toThrow("PROJECT_OS_COLLECTIONS_TRIAL_ENDED");
    m.paid.add(21); expect(await startCollections({ userId: 21, lines: 4, now: at(40) })).toMatchObject({ state: "paid", exportAllowed: true });
  });
  it("a sheet with nothing in it starts nothing", async () => {
    const m = memoryLayer(); await expect(startCollections({ userId: 22, lines: 0, now: at(0) })).rejects.toThrow("PROJECT_OS_COLLECTIONS_NOTHING_TO_READ"); expect(m.calls.filter(c => c.startsWith("start"))).toHaveLength(0);
  });
});

describe("collections.export (D127)", () => {
  it("is refused during the trial and after it, and gives an Arabic workbook right to left once paid", async () => {
    const m = memoryLayer();
    const file = { fileName: "ar.xlsx", fileBase64: await workbook(SHEET_ROWS) };
    await previewCollections({ userId: 13, sheet: file, now: at(0) });
    await expect(exportCollections({ userId: 13, sheet: file, now: at(5) })).rejects.toThrow("PROJECT_OS_COLLECTIONS_EXPORT_NEEDS_PAYMENT");
    await expect(exportCollections({ userId: 13, sheet: file, now: at(40) })).rejects.toThrow("PROJECT_OS_COLLECTIONS_EXPORT_NEEDS_PAYMENT");
    m.paid.add(13);
    const out = await exportCollections({ userId: 13, sheet: file, language: "ar", now: at(40) });
    expect(out.fileName).toBe("collections-2026-12-21.xlsx");
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(Buffer.from(out.fileBase64, "base64") as unknown as ArrayBuffer);
    expect(book.worksheets.map(ws => ws.name)).toEqual(["اليوم", "المدينون", "الفواتير والمستخلصات", "توقع التحصيل"]);
    expect(book.worksheets[0].views[0]).toMatchObject({ rightToLeft: true });
    expect(book.getWorksheet("اليوم")!.getRow(2).values).toEqual([undefined, "أرسل التذكير", "Example Trading", "حازم", 13000, "SAR"]);
  });
});

describe("the customer's day", () => {
  it("is Riyadh's date, not the server's UTC date", () => {
    expect(riyadhDay(new Date(Date.UTC(2026, 11, 21, 21, 30)))).toBe("2026-12-22"); // 00:30 in Riyadh
    expect(riyadhDay(new Date(Date.UTC(2026, 11, 21, 20, 59)))).toBe("2026-12-21");
  });

  it("a paid buyer's import and export are a use of what they bought (the refund rule, drizzle/0087); a trial's import and an empty paste are not", async () => {
    const layer = memoryLayer();
    layer.paid.add(21);
    const pasted = "Customer,Amount,Due Date\nExample Co,100,2026-12-01";
    await previewCollections({ userId: 20, pasted, now: at(0) });
    await previewCollections({ userId: 21, pasted: "nothing here", now: at(0) });
    expect(layer.calls.filter(call => call.startsWith("use:"))).toEqual([]);
    await previewCollections({ userId: 21, pasted, now: at(0) });
    await exportCollections({ userId: 21, pasted, now: at(0) });
    expect(layer.calls.filter(call => call.startsWith("use:"))).toEqual([`use:${COLLECTIONS_PRODUCT}:21`, `use:${COLLECTIONS_PRODUCT}:21`]);
  });
});
