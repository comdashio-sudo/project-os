// Browser-only: decodes a PNG, JPEG or one page of a PDF into grey pixels. The file stays in the browser.
// Images longer than MAX_RASTER_SIDE pixels are scaled down so detection stays within memory.
import { paintScannedPage } from "./pdfScan";
import { reduceDetail, rgbaToGray, type GrayImage, type RasterDetail } from "./rasterCore";

export const MAX_RASTER_SIDE = 3000;
/** Owner's order 06-12 13:23: labels are read from a DETAIL image twice the detection image (a villa number a few pixels tall cannot be read). The page is
 *  painted ONCE, at the detail size, and the detection image and the picture under the shapes are both made from that painting. The detail canvas stays
 *  under MAX_DETAIL_PIXELS, the largest canvas every browser paints (a phone's limit is 16.7 million pixels), and is read back in tiles as grey bytes. */
export const DETAIL_FACTOR = 2;
export const MAX_DETAIL_PIXELS = 16_000_000;
const DETAIL_TILE = 2000;
/** An image at least this long is worth a detail image; a smaller one has no more pixels to give. */
const DETAIL_MIN_SIDE = 3600;

/** The detail size for a picture of `width` by `height` natural units: as large as `limit` (long side) and MAX_DETAIL_PIXELS allow, both sides even. */
export function detailSize(width: number, height: number, limit: number): { width: number; height: number } {
  const zoom = Math.min(limit / Math.max(width, height), Math.sqrt(MAX_DETAIL_PIXELS / (width * height)));
  return { width: Math.max(2, 2 * Math.floor((width * zoom) / 2)), height: Math.max(2, 2 * Math.floor((height * zoom) / 2)) };
}

export function rasterKind(fileName: string): "image" | "pdf" | null {
  const name = fileName.toLowerCase();
  if (/\.(png|jpe?g)$/.test(name)) return "image";
  if (name.endsWith(".pdf")) return "pdf";
  return null;
}

export async function readRasterImage(file: File): Promise<GrayImage & { detail?: RasterDetail }> {
  const bitmap = await createImageBitmap(file);
  try {
    if (Math.max(bitmap.width, bitmap.height) >= DETAIL_MIN_SIDE) {
      const size = detailSize(bitmap.width, bitmap.height, Math.min(Math.max(bitmap.width, bitmap.height), MAX_RASTER_SIDE * DETAIL_FACTOR));
      const painted = await paintDetail(size.width, size.height, context => { context.drawImage(bitmap, 0, 0, size.width, size.height); });
      return { ...reduceDetail(painted.image, DETAIL_FACTOR), detail: { image: { width: size.width, height: size.height, data: painted.image.data }, scale: DETAIL_FACTOR } };
    }
    const scale = Math.min(1, MAX_RASTER_SIDE / Math.max(bitmap.width, bitmap.height));
    return await drawToGray(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale), context => {
      context.drawImage(bitmap, 0, 0, Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
    });
  } finally {
    bitmap.close();
  }
}

/** A scanned page is put together from its own image strips (pdfScan.ts: pdf.js leaves a light line at every strip edge); any other page is painted by pdf.js. */
async function paintPage(pdfjs: PdfJs, page: PdfPage, viewport: ReturnType<PdfPage["getViewport"]>, context: CanvasRenderingContext2D): Promise<void> {
  const scanned = await paintScannedPage(pdfjs, page, viewport, context).catch(() => false);
  if (scanned) return;
  context.fillStyle = "#ffffff"; // design-rules: allow hardcoded-colour — the white page again, in case a scan was begun and given up
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  await page.render({ canvasContext: context, viewport, canvas: context.canvas }).promise;
}

/** One painting at the detail size, read back tile by tile (one 100 MB pixel array is never asked of the browser). The canvas is returned for the preview. */
async function paintDetail(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void | Promise<void>): Promise<{ image: GrayImage; canvas: HTMLCanvasElement }> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is not available");
  context.fillStyle = "#ffffff"; // design-rules: allow hardcoded-colour — a canvas pixel needs a real colour: the white page behind a transparent drawing
  context.fillRect(0, 0, width, height);
  await draw(context);
  const data = new Uint8Array(width * height), tint = new Uint8Array(width * height);
  for (let y = 0; y < height; y += DETAIL_TILE) {
    for (let x = 0; x < width; x += DETAIL_TILE) {
      const w = Math.min(DETAIL_TILE, width - x), h = Math.min(DETAIL_TILE, height - y);
      const tile = rgbaToGray(context.getImageData(x, y, w, h).data, w, h);
      for (let row = 0; row < h; row++) {
        data.set(tile.data.subarray(row * w, (row + 1) * w), (y + row) * width + x);
        tint.set(tile.tint!.subarray(row * w, (row + 1) * w), (y + row) * width + x);
      }
    }
  }
  return { image: { width, height, data, tint }, canvas };
}

// pdf.js is loaded only when a PDF is chosen. Its worker is served from /ocr (copied at build by vite.config.ts).
// Reads one page (1-based) and reports how many pages the PDF has, so the caller can offer the others.
// The Node test passes pdf.js's legacy build, the one pdf.js recommends for Node; the browser uses the default build.
type PdfJs = typeof import("pdfjs-dist");
type PdfPage = Awaited<ReturnType<Awaited<ReturnType<PdfJs["getDocument"]>["promise"]>["getPage"]>>;
// `withDetail`: paint the page once at the detail size for the label reader, and make the detection image (reduceDetail keeps the faint line between two
// filled villas) and the picture under the shapes from that one painting. Off for a caller that only wants the picture back.
export async function readPdfPage(bytes: Uint8Array, pageNumber: number, loadPdfJs: () => Promise<PdfJs> = () => import("pdfjs-dist"), withDetail = false): Promise<{ image: GrayImage; pageCount: number; preview: string | null; detail?: RasterDetail }> {
  const pdfjs = await loadPdfJs();
  pdfjs.GlobalWorkerOptions.workerSrc = "/ocr/pdf.worker.min.mjs";
  const loading = pdfjs.getDocument({ data: bytes });
  const pdf = await loading.promise;
  try {
    const pageCount = pdf.numPages;
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pageCount) {
      throw new RangeError(`PDF page ${pageNumber} is outside 1 to ${pageCount}`);
    }
    const page = await pdf.getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    if (withDetail) {
      const size = detailSize(base.width, base.height, Math.min(MAX_RASTER_SIDE * DETAIL_FACTOR, Math.max(base.width, base.height) * 4 * DETAIL_FACTOR));
      const detailViewport = page.getViewport({ scale: size.width / base.width });
      const painted = await paintDetail(size.width, size.height, async context => {
        await paintPage(pdfjs, page, detailViewport, context);
      });
      const image = reduceDetail(painted.image, DETAIL_FACTOR);
      // the picture under the shapes, at the detection size, drawn from the same painting
      const small = document.createElement("canvas");
      small.width = image.width; small.height = image.height;
      small.getContext("2d")?.drawImage(painted.canvas, 0, 0, image.width, image.height);
      return { image, pageCount, preview: canvasPreview(small), detail: { image: { width: size.width, height: size.height, data: painted.image.data }, scale: DETAIL_FACTOR } };
    }
    const scale = Math.min(MAX_RASTER_SIDE / Math.max(base.width, base.height), 4);
    const viewport = page.getViewport({ scale });
    const width = Math.round(viewport.width);
    const height = Math.round(viewport.height);
    // awaited, so the document is not destroyed while the page is still rendering
    let preview: string | null = null;
    const image = await drawToGray(width, height, async context => {
      await paintPage(pdfjs, page, viewport, context);
      preview = canvasPreview(context.canvas);
    });
    return { image, pageCount, preview };
  } finally {
    await loading.destroy();
  }
}

async function drawToGray(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void | Promise<void>): Promise<GrayImage> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is not available");
  context.fillStyle = "#ffffff"; // design-rules: allow hardcoded-colour — a canvas pixel needs a real colour: the white page behind a transparent drawing
  context.fillRect(0, 0, width, height);
  await draw(context);
  const pixels = context.getImageData(0, 0, width, height);
  return rgbaToGray(pixels.data, width, height);
}

// The coloured page shown under the shapes (Q-7). A canvas that cannot export (no canvas support in a test) gives no picture rather than an error.
function canvasPreview(canvas: HTMLCanvasElement): string | null {
  try {
    const url = canvas.toDataURL("image/jpeg", 0.85);
    return url.startsWith("data:image/") ? url : null;
  } catch {
    return null;
  }
}
