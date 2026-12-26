/**
 * The e-invoice month checker on the buyer's own files (coordinator 2026-12-25, after quality passed freeze 365906ac): ZATCA XML invoices, or PDF/A-3
 * with the XML inside, and QR receipts, checked in memory by server/zatcaMonth.ts and answered as the screen's view. Nothing is written or kept: the
 * files arrive in the request, are read, and are dropped when the answer is sent. Free to try; not on sale (shared/storeCatalog.ts SALE_HELD), and the
 * month's Excel file comes back only to an account whose access allows export.
 */
import { TRPCError } from "@trpc/server";
import { checkMonth, monthView, PdfReaderUnavailable, type MonthView } from "./zatcaMonth";
import { zeroDataEntryAccess } from "./zeroDataEntry";

/** at most 200 files and 25 MB in all, the size of a real month; each file's own limits are the engine's (zatcaMonth FILE_LIMIT, zatcaInvoice XML_LIMIT) */
export const XML_TRY_FILES = 200;
export const XML_TRY_BYTES = 25 * 1024 * 1024;

export async function xmlMonthOf(input: { userId: number; files: Array<{ fileName: string; fileBase64: string }> }): Promise<MonthView & { exportAllowed: boolean }> {
  const files = input.files.map(f => ({ name: f.fileName, bytes: Buffer.from(f.fileBase64, "base64") }));
  if (files.reduce((n, f) => n + f.bytes.length, 0) > XML_TRY_BYTES) throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "PROJECT_OS_XML_MONTH_TOO_BIG" });
  const { report, workbook } = await checkMonth(files).catch((error: unknown) => {
    if (error instanceof PdfReaderUnavailable) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "PROJECT_OS_XML_MONTH_PDF_UNAVAILABLE" });
    throw error;
  });
  const access = await zeroDataEntryAccess({ userId: input.userId }).catch(() => ({ exportAllowed: false }));
  const view = monthView(report, workbook, "zero-data-entry-month.xlsx");
  // the workbook is the paid part: without export it is not sent at all
  return { ...view, workbook: access.exportAllowed ? view.workbook : { fileName: view.workbook.fileName, base64: "" }, exportAllowed: Boolean(access.exportAllowed) };
}
