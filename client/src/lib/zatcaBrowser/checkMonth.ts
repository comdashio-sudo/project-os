/**
 * The free e-invoice month check in the visitor's own browser (coordinator 2026-12-26): no account, and the files never leave the device. It runs the
 * engine's own files, unchanged (server/zatcaInvoice.ts, server/zatcaRules.ts, server/zatcaMonthCore.ts), with a Buffer in place of Node's and the
 * browser's canvas as the PNG reader. The server runs the same layer for the paid month and its workbook; server/zatcaBrowserParity.test.ts holds the
 * two to the same verdicts and figures on every file we have.
 */
import { installBuffer } from "./bufferShim";
import { checkMonthReport, monthViewOf, setPngReader, type MonthView, type PngPixels } from "../../../../server/zatcaMonthCore";

installBuffer();

/** A PNG's own pixels, as written: no colour conversion and no premultiplied alpha, so the QR reader sees what pngjs gives the server. Where the browser
 * has no createImageBitmap, or refuses these options (Safari before 16.4), the picture is decoded by an <img> and drawn on a regular canvas instead
 * (coordinator 2026-12-26: no package); a picture neither way can read is listed by the engine as a picture whose code was not read, never as sound. */
export async function canvasPng(bytes: Uint8Array): Promise<PngPixels> {
  const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "image/png" });
  let source: ImageBitmap | HTMLImageElement | null = null;
  if (typeof createImageBitmap === "function") source = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" }).catch(() => null);
  if (!source) source = await imageOf(blob);
  const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (!width || !height) throw new Error("no picture");
  const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(width, height) : Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!context) throw new Error("no canvas");
  context.drawImage(source, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);
  if ("close" in source) source.close();
  return { data, width, height };
}

/** The picture decoded by the browser's own <img>, from a local object address that is let go once it is read. */
function imageOf(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("picture not decoded")); };
    img.src = url;
  });
}

export type BrowserMonthView = Omit<MonthView, "workbook">;
export type MonthFile = { name: string; bytes: Uint8Array };

/** The month's files in, the screen's view out, all on this device. */
export async function checkMonthHere(files: readonly MonthFile[], readPng: (bytes: Uint8Array) => Promise<PngPixels> = canvasPng): Promise<BrowserMonthView> {
  setPngReader(bytes => readPng(bytes));
  const inputs = files.map(f => ({ name: f.name, bytes: Buffer.from(f.bytes) }));
  return monthViewOf(await checkMonthReport(inputs));
}
