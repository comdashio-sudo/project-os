import { inflateRawSync } from "node:zlib";

// Security review 2026-12-23 (owner's order «راجع موضوع حماية المنصة من الهكر والاختراق»): Word and Excel files are ZIP archives, and a file of a few
// kilobytes can be made to unpack into gigabytes — enough to stop the server that opens it. The size a ZIP DECLARES is written by whoever made the file, so it
// proves nothing: every part is really unpacked here once, under a hard ceiling that zlib enforces while it works, before any reader touches the file.
export const ZIP_MAX_ENTRIES = 5_000;
/** For the store's tools and the site documents (files of a few megabytes). */
export const SMALL_FILE_MAX_UNPACKED_BYTES = 120 * 1024 * 1024;

export class UnsafeZipError extends Error { constructor(readonly reason: "too_large" | "malformed") { super(`UNSAFE_ZIP_${reason}`); this.name = "UnsafeZipError"; } }

const END = 0x06054b50; const CENTRAL = 0x02014b50; const LOCAL = 0x04034b50;
export const isZip = (bytes: Uint8Array) => bytes.length > 3 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;

/** Throws UnsafeZipError when the archive unpacks past `maxBytes`, or is not laid out as an archive. Anything that is not a ZIP passes (its own reader decides). */
export function assertSafeZip(input: Uint8Array, maxBytes = SMALL_FILE_MAX_UNPACKED_BYTES): void {
  if (!isZip(input)) return;
  const bytes = Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  const malformed = () => new UnsafeZipError("malformed");
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || end + 22 > bytes.length || bytes.readUInt32LE(end) !== END) throw malformed();
  const count = bytes.readUInt16LE(end + 10); let at = bytes.readUInt32LE(end + 16);
  // 0xffff / 0xffffffff mean «see the ZIP64 record»: an archive over 4 GB or 65,534 parts, which no file accepted here is
  if (count > ZIP_MAX_ENTRIES || at === 0xffffffff) throw new UnsafeZipError("too_large");
  let left = maxBytes;
  for (let index = 0; index < count; index += 1) {
    if (at + 46 > bytes.length || bytes.readUInt32LE(at) !== CENTRAL) throw malformed();
    const method = bytes.readUInt16LE(at + 10); const packed = bytes.readUInt32LE(at + 20); const local = bytes.readUInt32LE(at + 42);
    if (local + 30 > bytes.length || bytes.readUInt32LE(local) !== LOCAL) throw malformed();
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    if (start + packed > bytes.length) throw malformed();
    if (method === 0) left -= packed;
    else if (method === 8) {
      try { left -= inflateRawSync(bytes.subarray(start, start + packed), { maxOutputLength: Math.max(1, left) }).length; }
      catch (error) { throw (error as { code?: string }).code === "ERR_BUFFER_TOO_LARGE" ? new UnsafeZipError("too_large") : malformed(); }
    } else throw malformed();
    if (left < 0) throw new UnsafeZipError("too_large");
    at += 46 + bytes.readUInt16LE(at + 28) + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32);
  }
}
