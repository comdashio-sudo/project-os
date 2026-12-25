// Zero Data Entry's e-invoice month checker on the buyer's own files (server/zatcaTry.ts): open through its own gate (ZDE_XML), not on sale, the files
// read in memory, and the month's workbook held back from an account without export. Made-up invoices only.
import { describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { ownFileOpen, saleOpen } from "../shared/storeCatalog";
import { zatcaInvoice } from "../scripts/zatca-generate";

const caller = appRouter.createCaller({ user: { id: 7, openId: "zde-xml", name: "t", email: "t@example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() } } as unknown as TrpcContext);
const s = { seller: "مؤسسة الاختبار", sellerVat: "310000000000003", buyerVat: "300000000000003" };
const file = (icv: number, fault: string | null = null) => ({ fileName: `${s.sellerVat}_2026_T-${icv}.xml`, fileBase64: Buffer.from(zatcaInvoice(fault, icv, { ...s, icv, id: `T-${icv}` }).xml).toString("base64") });

describe("the e-invoice month checker on the buyer's own files", () => {
  it("is open through its own gate and not on sale; the reader of PDF and Word files stays closed", () => {
    expect(ownFileOpen("ZDE_XML")).toBe(true); expect(saleOpen("ZDE_XML")).toBe(false); expect(ownFileOpen("ZERO_DATA_ENTRY")).toBe(false);
  });
  it("checks the files sent and answers the month; without export the workbook is not sent", async () => {
    const view = await caller.zeroDataEntry.xmlMonth({ files: [file(100), file(101, "vatAmount"), file(102)] });
    expect(view.counts.exact).toBe(3);
    expect(view.faults.some(f => f.files[0].includes("T-101"))).toBe(true);
    expect(view.exportAllowed).toBe(false); expect(view.workbook.base64).toBe("");
  });
  it("NEGATIVE: more than 200 files is refused before anything is read", async () => {
    await expect(caller.zeroDataEntry.xmlMonth({ files: Array.from({ length: 201 }, (_, i) => file(i)) })).rejects.toThrow();
  });
});
