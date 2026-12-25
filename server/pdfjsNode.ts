/**
 * pdf.js in the server's own process (coordinator, 2026-12-25: the live try-out month showed 0 invoices fine and 6 questions, where the page promises 30
 * and 1). pdf.js 5 creates a DOMMatrix when its module loads, for drawing on a canvas, and takes one from the optional @napi-rs/canvas package when the
 * runtime has none. The server is bundled into one file for Vercel (scripts/build-vercel.mjs) with no node_modules beside it, so that package is not
 * there, the module threw on load, and every PDF/A-3 was read as «no embedded XML» and every JPEG as a picture not read.
 *
 * The server never draws a PDF: it reads a PDF/A-3's attached XML (server/zatcaInvoice.ts embeddedXml), a picture's pixels (server/zatcaMonth.ts) and a
 * page's text (server/dailyReportDocument.ts). So a DOMMatrix that only holds a matrix is enough for the module to load; anything that would draw with it
 * gets the identity and the plain methods below. Imported for its effect, first, by each file that loads pdf.js.
 */
type Init = ArrayLike<number> | undefined;
class NodeDOMMatrix {
  a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
  constructor(init?: Init) { if (init && init.length >= 6) [this.a, this.b, this.c, this.d, this.e, this.f] = Array.from(init).slice(0, 6) as [number, number, number, number, number, number]; }
  get is2D() { return true; }
  get isIdentity() { return this.a === 1 && this.b === 0 && this.c === 0 && this.d === 1 && this.e === 0 && this.f === 0; }
  multiplySelf(m: NodeDOMMatrix) { const { a, b, c, d, e, f } = this; this.a = a * m.a + c * m.b; this.b = b * m.a + d * m.b; this.c = a * m.c + c * m.d; this.d = b * m.c + d * m.d; this.e = a * m.e + c * m.f + e; this.f = b * m.e + d * m.f + f; return this; }
  preMultiplySelf(m: NodeDOMMatrix) { const copy = new NodeDOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]); copy.multiplySelf(this); Object.assign(this, { a: copy.a, b: copy.b, c: copy.c, d: copy.d, e: copy.e, f: copy.f }); return this; }
  translate(x = 0, y = 0) { return new NodeDOMMatrix([this.a, this.b, this.c, this.d, this.e, this.f]).multiplySelf(new NodeDOMMatrix([1, 0, 0, 1, x, y])); }
  scale(x = 1, y = x) { return new NodeDOMMatrix([this.a, this.b, this.c, this.d, this.e, this.f]).multiplySelf(new NodeDOMMatrix([x, 0, 0, y, 0, 0])); }
  invertSelf() { const { a, b, c, d, e, f } = this; const det = a * d - b * c; if (!det) { Object.assign(this, { a: NaN, b: NaN, c: NaN, d: NaN, e: NaN, f: NaN }); return this; } Object.assign(this, { a: d / det, b: -b / det, c: -c / det, d: a / det, e: (c * f - d * e) / det, f: (b * e - a * f) / det }); return this; }
}
const g = globalThis as { DOMMatrix?: unknown };
if (typeof g.DOMMatrix === "undefined") g.DOMMatrix = NodeDOMMatrix;
export {};
