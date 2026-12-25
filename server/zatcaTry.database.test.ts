import fixtureDb from "./testing/pgCompat";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { useProductAccessProvider, ZERO_DATA_ENTRY_PRODUCT, type ProductAccessProvider } from "./zeroDataEntry";
import { zatcaInvoice } from "../scripts/zatca-generate";

// The e-invoice month checker through the real router, on a real database (coordinator 2026-12-25, after quality passed freeze 365906ac): a visitor's own
// XML month and the made-up try-out month are checked without writing a single row anywhere, and the month's Excel file is sent only to an account whose
// access allows export. Every seller, number and figure is made up.
const isUrl = (value: string | undefined) => { try { const url = new URL(value ?? ""); return /^postgres(?:ql)?:$/.test(url.protocol) && Boolean(url.hostname); } catch { return false; } };
const callerFor = (userId: number) => appRouter.createCaller({ user: { id: userId, openId: `zx-${userId}`, name: `ZX ${userId}`, email: `zx-${userId}@zx.example.test`, loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const seller = { seller: "مؤسسة الاختبار", sellerVat: "310000000000003", buyerVat: "300000000000003" };
const file = (icv: number, fault: string | null = null) => ({ fileName: `${seller.sellerVat}_2026_T-${icv}.xml`, fileBase64: Buffer.from(zatcaInvoice(fault, icv, { ...seller, icv, id: `T-${icv}` }).xml).toString("base64") });

describe.skipIf(!isUrl(process.env.TEST_DATABASE_URL))("the e-invoice month checker on a real database", () => {
  let connection: fixtureDb.Connection;
  let tables: string[] = [];
  const paid = new Set<number>();
  const layer: ProductAccessProvider = {
    get: async ({ userId, product }) => (product === ZERO_DATA_ENTRY_PRODUCT && paid.has(userId) ? { state: "paid" } : { state: "none" }),
    startTrial: async ({ userId, product }) => (product === ZERO_DATA_ENTRY_PRODUCT && paid.has(userId) ? { state: "paid" } : { state: "none" }),
  };
  const snapshot = async () => {
    const counts: Record<string, number> = {};
    for (const table of tables) counts[table] = Number((await connection.query<{ n: number }[]>(`SELECT COUNT(*) AS n FROM "${table}"`))[0][0].n);
    return counts;
  };
  beforeAll(async () => {
    connection = await fixtureDb.createConnection(process.env.TEST_DATABASE_URL!);
    const [rows] = await connection.query<{ table_name: string }[]>("SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'");
    tables = rows.map(row => row.table_name).sort();
    useProductAccessProvider(layer);
  });
  afterAll(async () => { useProductAccessProvider(null); await connection?.end(); });

  it("checks a visitor's own month and the try-out month without writing a row, and holds the workbook back from an account without export", async () => {
    const before = await snapshot();
    const own = await callerFor(990_101).zeroDataEntry.xmlMonth({ files: [file(100), file(101, "vatAmount"), file(102)] });
    expect(own.counts.exact).toBe(3);
    expect(own.faults.some(f => f.files[0].includes("T-101"))).toBe(true);
    expect(own.exportAllowed).toBe(false); expect(own.workbook.base64).toBe("");
    const sample = await callerFor(990_101).zeroDataEntry.xmlSampleMonth();
    expect(sample.counts.exact + sample.counts.qr + sample.counts.none + sample.counts.pictures + sample.counts.broken).toBe(40);
    expect(await snapshot()).toEqual(before);
  });

  it("sends the month's workbook to an account whose access allows export, still writing nothing", async () => {
    paid.add(990_102);
    const before = await snapshot();
    const view = await callerFor(990_102).zeroDataEntry.xmlMonth({ files: [file(200), file(201)] });
    expect(view.exportAllowed).toBe(true);
    expect(Buffer.from(view.workbook.base64, "base64").subarray(0, 2).toString()).toBe("PK"); // an .xlsx is a zip
    expect(await snapshot()).toEqual(before);
  });
});
