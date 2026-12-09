// A SCANNED PDF page painted from its own images (owner's order 06-12 13:23, the Asala master plan).
// «Print to PDF» of a picture stores it as thousands of thin strips (that file: 3,329 strips of 9450 by 4 pixels). pdf.js paints each strip on its own,
// anti-aliased, so at any size but the original every strip edge comes out as a faint light line — the page is banded, and the bands cut every villa into
// slices (982 «shapes», 18 numbers read). The picture is whole only if the strips are put back edge to edge. So for a page that is mostly images, each
// image is taken from pdf.js as it is and drawn here at a destination whose edges are rounded to whole pixels: two strips that touch in the file share one
// pixel edge on the canvas, with nothing between them.
// Only a plain scan is handled (upright images, no rotation or skew); anything else returns false and the caller lets pdf.js paint the page.
import { SCANNED_PAGE_IMAGE_SHARE } from "./pdfVector";

type PdfJs = typeof import("pdfjs-dist");
type Page = Awaited<ReturnType<Awaited<ReturnType<PdfJs["getDocument"]>["promise"]>["getPage"]>>;
type Viewport = ReturnType<Page["getViewport"]>;
type Matrix = [number, number, number, number, number, number];
type ImageObject = { bitmap?: CanvasImageSource; data?: Uint8Array | Uint8ClampedArray; width: number; height: number; kind?: number };

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const multiply = (m: Matrix, n: Matrix): Matrix => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];

/** pdf.js image kinds (ImageKind): 1 = one bit a pixel, 2 = RGB bytes, 3 = RGBA bytes. */
function toRgba(image: ImageObject): Uint8ClampedArray | null {
  const { data, width, height, kind } = image;
  if (!data) return null;
  const pixels = width * height;
  if (kind === 3 && data.length >= pixels * 4) return new Uint8ClampedArray(data.buffer, data.byteOffset, pixels * 4);
  const out = new Uint8ClampedArray(pixels * 4);
  if (kind === 2 && data.length >= pixels * 3) {
    for (let i = 0, s = 0, d = 0; i < pixels; i++, s += 3, d += 4) { out[d] = data[s]; out[d + 1] = data[s + 1]; out[d + 2] = data[s + 2]; out[d + 3] = 255; }
    return out;
  }
  if (kind === 1) {
    const rowBytes = (width + 7) >> 3;
    if (data.length < rowBytes * height) return null;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const on = (data[y * rowBytes + (x >> 3)] >> (7 - (x & 7))) & 1; const d = (y * width + x) * 4; out[d] = out[d + 1] = out[d + 2] = on ? 255 : 0; out[d + 3] = 255; }
    return out;
  }
  return null;
}

/** Paints the page's images onto `context` (already white) at `viewport`'s size. True when the page was a scan and is now painted; false = not handled. */
export async function paintScannedPage(pdfjs: PdfJs, page: Page, viewport: Viewport, context: CanvasRenderingContext2D): Promise<boolean> {
  const operators = await page.getOperatorList();
  const OPS = pdfjs.OPS;
  const placed: Array<{ id: string | null; inline: ImageObject | null; ctm: Matrix }> = [];
  let ctm: Matrix = IDENTITY;
  const stack: Matrix[] = [];
  let area = 0;
  for (let index = 0; index < operators.fnArray.length; index++) {
    const fn = operators.fnArray[index]; const args = operators.argsArray[index] as unknown[];
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() ?? IDENTITY;
    else if (fn === OPS.transform) ctm = multiply(ctm, args as unknown as Matrix);
    else if (fn === OPS.paintFormXObjectBegin) { stack.push(ctm); const matrix = args?.[0]; if (matrix && typeof (matrix as ArrayLike<number>).length === "number" && (matrix as ArrayLike<number>).length === 6) ctm = multiply(ctm, Array.from(matrix as ArrayLike<number>) as Matrix); }
    else if (fn === OPS.paintFormXObjectEnd) ctm = stack.pop() ?? IDENTITY;
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
      // only an upright image, as a scan is: any turn or skew is left to pdf.js
      if (Math.abs(ctm[1]) > 1e-6 || Math.abs(ctm[2]) > 1e-6 || ctm[0] <= 0 || ctm[3] <= 0) return false;
      placed.push(fn === OPS.paintImageXObject ? { id: String(args[0]), inline: null, ctm } : { id: null, inline: args[0] as ImageObject, ctm });
      area += ctm[0] * ctm[3];
    } else if (fn === OPS.paintImageXObjectRepeat || fn === OPS.paintImageMaskXObject || fn === OPS.paintImageMaskXObjectGroup || fn === OPS.paintImageMaskXObjectRepeat) return false;
  }
  const [left, bottom, right, top] = page.view;
  if (!placed.length || area < Math.abs((right - left) * (top - bottom)) * SCANNED_PAGE_IMAGE_SHARE) return false;

  const resolve = (id: string) => new Promise<ImageObject>(done => { const store = id.startsWith("g_") ? page.commonObjs : page.objs; (store as unknown as { get: (id: string, callback: (value: ImageObject) => void) => void }).get(id, done); });
  let strip: HTMLCanvasElement | null = null;
  for (const item of placed) {
    const image = item.inline ?? (await resolve(item.id!));
    if (!image || !image.width || !image.height) return false;
    const [ax, ay] = viewport.convertToViewportPoint(item.ctm[4], item.ctm[5]);
    const [bx, by] = viewport.convertToViewportPoint(item.ctm[4] + item.ctm[0], item.ctm[5] + item.ctm[3]);
    const x0 = Math.round(Math.min(ax, bx)), x1 = Math.round(Math.max(ax, bx)), y0 = Math.round(Math.min(ay, by)), y1 = Math.round(Math.max(ay, by));
    if (x1 <= x0 || y1 <= y0) continue; // thinner than a pixel at this size: its neighbours cover the row
    let source: CanvasImageSource;
    if (image.bitmap) source = image.bitmap;
    else {
      const rgba = toRgba(image);
      if (!rgba) return false;
      if (!strip) strip = document.createElement("canvas");
      if (strip.width !== image.width || strip.height !== image.height) { strip.width = image.width; strip.height = image.height; }
      const stripContext = strip.getContext("2d");
      if (!stripContext) return false;
      const pixels = stripContext.createImageData(image.width, image.height);
      pixels.data.set(rgba);
      stripContext.putImageData(pixels, 0, 0);
      source = strip;
    }
    context.drawImage(source, 0, 0, image.width, image.height, x0, y0, x1 - x0, y1 - y0);
  }
  return true;
}
