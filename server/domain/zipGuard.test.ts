import { readFileSync } from "node:fs";
import path from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { MAX_WORKBOOK_UNCOMPRESSED_BYTES } from "./excelWorkbook";
import { parseManpowerWorkbook } from "../manpowerSheet";
import { documentRows } from "../dailyReportDocument";
import { assertSafeZip, UnsafeZipError } from "./zipGuard";

const reasonOf = (work: () => void) => { try { work(); return "passed"; } catch (error) { return error instanceof UnsafeZipError ? error.reason : String(error); } };
const MB = 1024 * 1024;
/** One part of `megabytes` spaces, packed to a few kilobytes (written by hand: JSZip takes seconds to pack this much). */
async function swelling(name: string, megabytes: number) {
  const raw = Buffer.alloc(megabytes * MB, 0x20); const data = deflateRawSync(raw, { level: 9 }); const label = Buffer.from(name);
  const common = Buffer.alloc(26); common.writeUInt16LE(20, 0); common.writeUInt16LE(8, 4); common.writeUInt32LE(crc32(raw), 10); common.writeUInt32LE(data.length, 14); common.writeUInt32LE(raw.length, 18); common.writeUInt16LE(label.length, 22);
  const local = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), common, label, data]);
  const central = Buffer.concat([Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), common, Buffer.alloc(14), label]);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(central.length, 12); end.writeUInt32LE(local.length, 16);
  return Buffer.concat([local, central, end]);
}
/** The same archive claiming its parts unpack to 10 bytes each. */
function lying(bytes: Buffer) {
  const copy = Buffer.from(bytes);
  for (let at = 0; (at = copy.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), at)) >= 0; at += 46) copy.writeUInt32LE(10, at + 24);
  return copy;
}

describe("a small file that unpacks into a huge one is stopped before it is opened", () => {
  it("POSITIVE: a real workbook and a real document pass", async () => {
    const book = new ExcelJS.Workbook(); book.addWorksheet("One").addRow(["a", 1]);
    expect(reasonOf(() => assertSafeZip(new Uint8Array(0)))).toBe("passed");
    const bytes = Buffer.from(await book.xlsx.writeBuffer()); expect(reasonOf(() => assertSafeZip(bytes))).toBe("passed");
    expect(reasonOf(() => assertSafeZip(readFileSync(path.resolve("server/testing/fixtures/daily-report-ar-libreoffice.pdf"))))).toBe("passed");
  });
  it("NEGATIVE: past the ceiling it is refused, even when the file lies about its size", async () => {
    const bytes = await swelling("word/document.xml", 130);
    expect(bytes.length).toBeLessThan(MB);
    expect(reasonOf(() => assertSafeZip(bytes))).toBe("too_large"); expect(reasonOf(() => assertSafeZip(lying(bytes)))).toBe("too_large");
    expect(reasonOf(() => assertSafeZip(lying(bytes), MAX_WORKBOOK_UNCOMPRESSED_BYTES))).toBe("passed");
  });
  it("NEGATIVE: a cut or a rearranged archive is refused, never read past its end", async () => {
    const bytes = await swelling("a.txt", 1);
    expect(reasonOf(() => assertSafeZip(bytes.subarray(0, 60)))).toBe("malformed");
    const moved = Buffer.from(bytes); moved.writeUInt32LE(0x7fffffff, moved.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])) + 16); expect(reasonOf(() => assertSafeZip(moved))).toBe("malformed");
  });
  it("NEGATIVE: the readers of the site documents refuse it with their ordinary answer", async () => {
    expect((await parseManpowerWorkbook(await swelling("xl/workbook.xml", 130))).errors.map(error => error.code)).toEqual(["NOT_XLSX"]);
    await expect(documentRows(await swelling("word/document.xml", 130))).rejects.toThrow("UNSAFE_ZIP_too_large");
  });
});
