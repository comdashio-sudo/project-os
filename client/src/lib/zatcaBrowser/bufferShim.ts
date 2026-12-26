/**
 * The few Buffer methods the e-invoice engine uses (server/zatcaInvoice.ts and server/zatcaRules.ts are frozen and use Node's Buffer), on a Uint8Array,
 * so the same files run in the visitor's browser (coordinator 2026-12-26: no new package). Only what the engine calls is here, each with Node's own
 * behaviour where it matters: UTF-8 keeps a byte-order mark as Node does, base64 accepts what Node accepts from a QR (url-safe letters, no padding, spaces).
 * client/src/lib/zatcaBrowser/bufferShim.test.ts holds every method to Node's Buffer on the same bytes.
 */
type Encoding = "utf8" | "utf-8" | "latin1" | "binary" | "base64" | "hex";
const utf8 = new TextDecoder("utf-8", { ignoreBOM: true });
const encoder = new TextEncoder();

function fromBase64(text: string): Uint8Array {
  let clean = text.replace(/-/g, "+").replace(/_/g, "/").replace(/[^A-Za-z0-9+/=]/g, "");
  const pad = clean.indexOf("=");
  if (pad >= 0) clean = clean.slice(0, pad); // Node stops at the first padding sign
  const whole = clean.length - (clean.length % 4 === 1 ? 1 : 0); // a lone last letter carries no full byte, and Node drops it
  const padded = clean.slice(0, whole) + "=".repeat((4 - (whole % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// @ts-expect-error -- Buffer.from takes an encoding where Uint8Array.from takes a map function; the engine calls only Buffer's form
export class BrowserBuffer extends Uint8Array {
  static from(value: string | ArrayLike<number> | ArrayBufferLike | Iterable<number>, encoding: Encoding = "utf8"): BrowserBuffer {
    if (typeof value === "string") {
      const bytes = encoding === "base64" ? fromBase64(value)
        : encoding === "latin1" || encoding === "binary" ? Uint8Array.from(value, ch => ch.charCodeAt(0) & 0xff)
        : encoding === "hex" ? Uint8Array.from(value.match(/[0-9a-f]{2}/gi) ?? [], h => parseInt(h, 16))
        : encoder.encode(value);
      return new BrowserBuffer(bytes.buffer as ArrayBuffer, bytes.byteOffset, bytes.byteLength);
    }
    if (value instanceof ArrayBuffer) return new BrowserBuffer(value);
    const items = Array.isArray(value) || ArrayBuffer.isView(value) ? (value as ArrayLike<number>) : Array.from(value as Iterable<number>);
    const copy = new BrowserBuffer(items.length);
    copy.set(items);
    return copy;
  }
  static concat(parts: readonly Uint8Array[]): BrowserBuffer {
    const out = new BrowserBuffer(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }
  static isBuffer(value: unknown): value is BrowserBuffer { return value instanceof BrowserBuffer; }
  static alloc(size: number): BrowserBuffer { return new BrowserBuffer(size); }
  toString(encoding: Encoding = "utf8"): string {
    if (encoding === "latin1" || encoding === "binary") { let s = ""; for (let i = 0; i < this.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(this.subarray(i, i + 0x8000))); return s; }
    if (encoding === "base64") return btoa(this.toString("latin1"));
    if (encoding === "hex") return Array.from(this, b => b.toString(16).padStart(2, "0")).join("");
    return utf8.decode(this);
  }
  equals(other: Uint8Array): boolean { return this.length === other.length && this.every((b, i) => b === other[i]); }
  readUInt16BE(offset: number): number { if (offset + 2 > this.length) throw new RangeError("out of range"); return (this[offset] << 8) | this[offset + 1]; }
}

/** Puts it in place of Buffer when the page has none (a browser); on the server, Node's own stays. */
export function installBuffer() {
  const g = globalThis as { Buffer?: unknown };
  if (typeof g.Buffer === "undefined") g.Buffer = BrowserBuffer;
}
