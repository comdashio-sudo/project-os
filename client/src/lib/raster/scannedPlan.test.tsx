// @vitest-environment node
// Owner's order 06-12 13:23: a master plan that is a PICTURE inside a PDF («print to PDF»), small filled villas turned with the street, a faint line between
// neighbours, numbers of one to three digits, and a legend whose boxes repeat villa numbers. Everything here is drawn by this file: no real drawing.
// The same plan read 25 numbers of 390 before (and as a PDF, none: its image strips were taken for 3,407 vector «shapes» and pdf.js banded the picture).
import { createRequire } from "node:module";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { Canvas, DOMMatrix } from "@napi-rs/canvas";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { matchDrawingToUnits } from "@/lib/dxf/dxfMatch";
import { cropLabel } from "./labelCrop";
import { createOcrWorker } from "./ocrWorker";
import { readPdfVector } from "./pdfVector";
import { acceptReads, analyseRaster } from "./rasterAnalysis";
import { reduceDetail, rgbaToGray, type GrayImage, type RasterShape } from "./rasterCore";
import { readPdfPage } from "./rasterFile";
import { detectPlanShapes } from "./shapeDetector";

const require = createRequire(import.meta.url);
const LANG_PATH = path.join(path.dirname(require.resolve("@tesseract.js-data/eng/package.json")), "4.0.0_best_int");
const LEGACY_BUILD = require.resolve("pdfjs-dist/legacy/build/pdf.mjs");
const LEGACY_WORKER = require.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs");
const loadLegacyPdfJs = (): Promise<typeof import("pdfjs-dist")> => import(/* @vite-ignore */ LEGACY_BUILD);
const toPgm = (image: GrayImage) => Buffer.concat([Buffer.from(`P5\n${image.width} ${image.height}\n255\n`), Buffer.from(image.data)]);

// The plan: COLS by ROWS villas, each a pale filled quadrilateral turned 14 degrees, a faint grey line between neighbours, a dark number, and a legend box
// far larger than a villa that carries the number of a villa.
const COLS = 12, ROWS = 5, VILLAS = COLS * ROWS, W = 3200, H = 1800;
const CODES = Array.from({ length: VILLAS }, (_unused, index) => String(index + 1));
function drawPlan(): Canvas {
  const canvas = new Canvas(W, H); const c = canvas.getContext("2d");
  c.fillStyle = "#ffffff"; c.fillRect(0, 0, W, H);
  c.save(); c.translate(520, 260); c.rotate((14 * Math.PI) / 180);
  const cw = 170, ch = 150;
  c.fillStyle = "#f5c8a8"; c.fillRect(0, 0, COLS * cw, ROWS * ch);
  c.strokeStyle = "#c9c9c9"; c.lineWidth = 2;
  for (let col = 0; col <= COLS; col++) { c.beginPath(); c.moveTo(col * cw, 0); c.lineTo(col * cw, ROWS * ch); c.stroke(); }
  for (let row = 0; row <= ROWS; row++) { c.beginPath(); c.moveTo(0, row * ch); c.lineTo(COLS * cw, row * ch); c.stroke(); }
  c.fillStyle = "#333333"; c.font = "44px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
  for (let index = 0; index < VILLAS; index++) {
    const x = (index % COLS) * cw + cw / 2, y = Math.floor(index / COLS) * ch + ch / 2;
    c.save(); c.translate(x, y); c.rotate((-14 * Math.PI) / 180); c.fillText(CODES[index], 0, 0); c.restore(); // numbers are written upright, as on the plan
  }
  c.restore();
  // the legend: a count that happens to be a villa's number, in a box three times a villa
  c.fillStyle = "#f5c8a8"; c.fillRect(60, 1300, 380, 240); c.fillStyle = "#333333"; c.font = "44px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("42", 250, 1420);
  return canvas;
}
const grayOf = (canvas: Canvas): GrayImage => { const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height); return rgbaToGray(pixels.data as unknown as Uint8ClampedArray, canvas.width, canvas.height); };

/** The picture as «print to PDF» stores it: horizontal strips of `stripHeight` pixels, each its own image under its own clip rectangle. */
function stripPdf(canvas: Canvas, stripHeight: number, pageWidth: number): Uint8Array {
  const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  const scale = pageWidth / canvas.width; const pageHeight = canvas.height * scale;
  const strips = Math.ceil(canvas.height / stripHeight);
  const chunks: Buffer[] = []; const offsets: number[] = []; let length = 0;
  const push = (data: Buffer | string) => { const buffer = typeof data === "string" ? Buffer.from(data, "latin1") : data; chunks.push(buffer); length += buffer.length; };
  const object = (id: number, head: string, stream?: Buffer) => { offsets[id] = length; push(`${id} 0 obj\n${head}`); if (stream) { push("\nstream\n"); push(stream); push("\nendstream"); } push("\nendobj\n"); };
  push("%PDF-1.4\n");
  let content = "";
  for (let index = 0; index < strips; index++) {
    const y0 = index * stripHeight, rows = Math.min(stripHeight, canvas.height - y0);
    const rgb = Buffer.alloc(canvas.width * rows * 3);
    for (let i = 0, s = y0 * canvas.width * 4; i < rgb.length; i += 3, s += 4) { rgb[i] = pixels[s]; rgb[i + 1] = pixels[s + 1]; rgb[i + 2] = pixels[s + 2]; }
    const data = deflateSync(rgb);
    object(5 + index, `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${rows} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${data.length} >>`, data);
    const bottom = pageHeight - (y0 + rows) * scale;
    content += `q 0 ${bottom.toFixed(4)} ${pageWidth} ${(rows * scale).toFixed(4)} re W n ${pageWidth} 0 0 ${(rows * scale).toFixed(4)} 0 ${bottom.toFixed(4)} cm /I${index} Do Q\n`;
  }
  const stream = Buffer.from(content, "latin1");
  object(4, `<< /Length ${stream.length} >>`, stream);
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight.toFixed(2)}] /Contents 4 0 R /Resources << /XObject << ${Array.from({ length: strips }, (_u, index) => `/I${index} ${5 + index} 0 R`).join(" ")} >> >> >>`);
  object(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const xref = length; const count = 5 + strips;
  push(`xref\n0 ${count}\n0000000000 65535 f \n${Array.from({ length: count - 1 }, (_u, index) => `${String(offsets[index + 1]).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Uint8Array(Buffer.concat(chunks));
}

let plan: Canvas;
beforeAll(async () => {
  plan = drawPlan();
  (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = await import(/* @vite-ignore */ LEGACY_WORKER);
  vi.stubGlobal("DOMMatrix", DOMMatrix);
}, 60_000);

describe("a scanned master plan: small filled villas, faint lines, short numbers, a legend", () => {
  it("the detection image made from the detail keeps the faint line between villas: every villa is its own shape (a plain shrink merges them)", () => {
    const detail = grayOf(plan);
    const kept = detectPlanShapes(reduceDetail(detail, 2));
    expect(kept.length).toBeGreaterThanOrEqual(VILLAS); // the villas, and the legend box
    expect(kept.length).toBeLessThanOrEqual(VILLAS + 1);
  });

  it("reads every number from inside its own villa and links all the villas; the legend's «42» does not take villa 42", async () => {
    const detail = grayOf(plan);
    const image = reduceDetail(detail, 2);
    const ocr = await createOcrWorker({ langPath: LANG_PATH, cachePath: LANG_PATH }, toPgm, "0123456789");
    try {
      const analysis = await analyseRaster(image, ocr.recognize, undefined, { detail: { image: detail, scale: 2 }, knownCodes: CODES });
      const report = matchDrawingToUnits(analysis.drawing, CODES.map(code => ({ id: `villa-${code}`, code })));
      expect(report.ambiguous).toEqual([]);
      expect(report.linked.length).toBeGreaterThanOrEqual(Math.ceil(VILLAS * 0.95)); // 58 of 60 here; a number not read is left for the reviewer, never guessed
      expect(new Set(report.linked.map(link => link.code)).size).toBe(report.linked.length);
      // villa 42's link is the villa-sized shape, not the legend box
      const usual = analysis.drawing.polygons.map(polygon => { const xs = polygon.points.map(p => p.x), ys = polygon.points.map(p => p.y); return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)); }).sort((a, b) => a - b)[VILLAS >> 1];
      const link42 = report.linked.find(link => link.code === "42");
      if (link42) { const polygon = analysis.drawing.polygons.find(item => item.id === link42.polygonId)!; const xs = polygon.points.map(p => p.x), ys = polygon.points.map(p => p.y); expect((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))).toBeLessThan(usual * 2); }
    } finally { await ocr.terminate(); }
  }, 120_000);

  it("NEGATIVE: without the project's codes a one- or two-digit read is still refused (no project to check it against), and a low-confidence read never passes", () => {
    const shapes: RasterShape[] = [1, 2].map(n => ({ id: `s${n}`, points: [], x: 0, y: 0, width: 40, height: 40 }));
    expect(acceptReads(shapes, [{ polygonId: "s1", text: "7", confidence: 95 }, { polygonId: "s2", text: "42", confidence: 95 }])).toEqual([]);
    expect(acceptReads(shapes, [{ polygonId: "s1", text: "7", confidence: 95 }, { polygonId: "s2", text: "42", confidence: 30 }], ["7", "42"])).toEqual([{ polygonId: "s1", text: "7" }]);
  });

  it("one code, one shape: the same code read on two shapes stays on the one of the usual size", () => {
    const shapes: RasterShape[] = [{ id: "villa", points: [], x: 0, y: 0, width: 40, height: 40 }, { id: "other", points: [], x: 0, y: 0, width: 42, height: 40 }, { id: "legend", points: [], x: 0, y: 0, width: 160, height: 90 }];
    const kept = acceptReads(shapes, [{ polygonId: "legend", text: "42", confidence: 96 }, { polygonId: "villa", text: "42", confidence: 80 }, { polygonId: "other", text: "43", confidence: 80 }], ["42", "43"]);
    expect(kept).toEqual([{ polygonId: "villa", text: "42" }, { polygonId: "other", text: "43" }]);
  });

  it("a shape with no ink gives no crop (nothing is invented), and a boundary stroke alone is not a label", () => {
    const blank: GrayImage = { width: 80, height: 80, data: new Uint8Array(6400).fill(215) };
    const shape: RasterShape = { id: "s", points: [{ x: 5, y: 5 }, { x: 75, y: 5 }, { x: 75, y: 75 }, { x: 5, y: 75 }], x: 5, y: 5, width: 70, height: 70 };
    expect(cropLabel(blank, shape)).toBeNull();
    const stroke: GrayImage = { width: 80, height: 80, data: new Uint8Array(6400).fill(215) };
    for (let i = 0; i < 80; i++) { stroke.data[i * 80 + i] = 40; if (i < 79) stroke.data[i * 80 + i + 1] = 40; } // a diagonal line through the whole shape
    expect(cropLabel(stroke, shape)).toBeNull();
  });
});

describe("the same plan as a «print to PDF» file: thousands of image strips", () => {
  it("is not taken for a vector drawing (its strips' clip rectangles are not shapes), and its picture is put back whole: the villas are found and linked", async () => {
    vi.stubGlobal("document", { createElement: () => new Canvas(1, 1) });
    const bytes = stripPdf(plan, 4, 1190);
    expect(await readPdfVector(bytes.slice(), 1, loadLegacyPdfJs)).toBeNull();
    const page = await readPdfPage(bytes.slice(), 1, loadLegacyPdfJs, true);
    expect(page.detail?.scale).toBe(2);
    expect(page.detail!.image.width).toBe(page.image.width * 2);
    const shapes = detectPlanShapes(page.image);
    // banded by strip seams this was hundreds of slivers; whole, it is the villas (and the legend box)
    expect(shapes.length).toBeGreaterThanOrEqual(VILLAS - 1);
    expect(shapes.length).toBeLessThanOrEqual(VILLAS + 2);
    vi.unstubAllGlobals(); vi.stubGlobal("DOMMatrix", DOMMatrix);
  }, 120_000);
});
