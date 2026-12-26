// @vitest-environment node
// The browser's Buffer (bufferShim.ts) against Node's, method by method, on the bytes the e-invoice engine reads: a QR's base64 (padded, unpadded,
// url-safe, with spaces), UTF-8 with and without a byte-order mark, Arabic text, latin1 heads of PDF files, and random bytes.
import { describe, expect, it } from "vitest";
import { BrowserBuffer } from "./bufferShim";

const random = (n: number, seed: number) => { let s = seed; return Uint8Array.from({ length: n }, () => (s = (s * 1103515245 + 12345) & 0x7fffffff) & 0xff); };
const qr = Buffer.from([1, 5, ...Array.from(Buffer.from("مؤسسة")), 2, 15, ...Array.from(Buffer.from("310000000000003")), 4, 6, ...Array.from(Buffer.from("115.00"))]).toString("base64");

describe("the browser's Buffer reads bytes as Node's does", () => {
  for (const text of [qr, qr.replace(/=+$/, ""), qr.replace(/\+/g, "-").replace(/\//g, "_"), ` ${qr.slice(0, 10)}\n${qr.slice(10)} `, "AQ", "A", "", "QQ==QQ=="])
    it(`base64 ${JSON.stringify(text.slice(0, 12))}`, () => {
      expect(Array.from(BrowserBuffer.from(text, "base64"))).toEqual(Array.from(Buffer.from(text, "base64")));
    });
  for (const bytes of [Buffer.from("\uFEFF<?xml version=\"1.0\"?><Invoice/>"), Buffer.from("فاتورة ضريبية 15%"), Buffer.from("%PDF-1.7\n"), Buffer.from(random(5000, 3))])
    it(`utf8, latin1, base64 and hex of ${bytes.length} bytes`, () => {
      const b = BrowserBuffer.from(new Uint8Array(bytes)) as BrowserBuffer;
      for (const enc of ["utf8", "latin1", "base64", "hex"] as const) expect(b.toString(enc)).toBe(bytes.toString(enc));
      expect((b.subarray(0, 5) as BrowserBuffer).toString("latin1")).toBe(bytes.subarray(0, 5).toString("latin1"));
      expect((BrowserBuffer.from(bytes.toString("latin1"), "latin1") as BrowserBuffer).equals(bytes)).toBe(true);
    });
  it("concat, equals, readUInt16BE and from a string", () => {
    const parts = [BrowserBuffer.from("%PDF-1.7\n"), BrowserBuffer.from([0xff, 0xd8, 0x01, 0x02])] as BrowserBuffer[];
    expect(Array.from(BrowserBuffer.concat(parts))).toEqual(Array.from(Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.from([0xff, 0xd8, 0x01, 0x02])])));
    expect(parts[1].readUInt16BE(0)).toBe(Buffer.from([0xff, 0xd8]).readUInt16BE(0));
    expect(parts[1].equals(Buffer.from([0xff, 0xd8, 0x01, 0x02]))).toBe(true);
    expect((parts[1].subarray(0, 2) as BrowserBuffer).equals(BrowserBuffer.from([0xff, 0xd8]))).toBe(true);
  });
});
