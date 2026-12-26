/**
 * The free e-invoice month check in the visitor's own browser (coordinator 2026-12-26): no account, and the files never leave the device. It runs the
 * engine's own files, unchanged (server/zatcaInvoice.ts, server/zatcaRules.ts, server/zatcaMonthCore.ts), with a Buffer in place of Node's and the
 * browser's canvas as the PNG reader. The server runs the same layer for the paid month and its workbook; server/zatcaBrowserParity.test.ts holds the
 * two to the same verdicts and figures on every file we have.
 */
import { installBuffer } from "./bufferShim";
import { checkMonthReport, monthViewOf, setPngReader, type MonthView, type PngPixels } from "../../../../server/zatcaMonthCore";

installBuffer();

/** A PNG's own pixels, as written: no colour conversion and no premultiplied alpha, so the QR reader sees what pngjs gives the server. */
async function canvasPng(bytes: Uint8Array): Promise<PngPixels> {
  const bitmap = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "image/png" }), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(bitmap.width, bitmap.height) : Object.assign(document.createElement("canvas"), { width: bitmap.width, height: bitmap.height });
  const context = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!context) throw new Error("no canvas");
  context.drawImage(bitmap, 0, 0);
  const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
  bitmap.close();
  return { data, width, height };
}

export type BrowserMonthView = Omit<MonthView, "workbook">;
export type MonthFile = { name: string; bytes: Uint8Array };

/** The month's files in, the screen's view out, all on this device. */
export async function checkMonthHere(files: readonly MonthFile[], readPng: (bytes: Uint8Array) => Promise<PngPixels> = canvasPng): Promise<BrowserMonthView> {
  setPngReader(bytes => readPng(bytes));
  const inputs = files.map(f => ({ name: f.name, bytes: Buffer.from(f.bytes) }));
  return monthViewOf(await checkMonthReport(inputs));
}
