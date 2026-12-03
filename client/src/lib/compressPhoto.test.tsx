import { describe, expect, it, vi } from "vitest";
import { compressPhoto, fittedSize, PHOTO_MAX_SIDE, type PhotoCodec } from "./compressPhoto";

// Q-73 (3): a site photo is made smaller on the phone before upload (1600 px, WebP 0.8, JPEG where WebP is not possible) — and is sent as taken whenever
// that would not help or cannot be done. The browser's canvas is replaced by a fake codec: what is checked is the decision, not the pixels.
const photo = (bytes: number, type = "image/jpeg", name = "IMG_0001.JPG") => new File([new Uint8Array(bytes)], name, { type, lastModified: 1 });
const codec = (input: { width: number; height: number; webp?: number | "unsupported"; jpeg?: number; fail?: boolean }) => {
  const calls: Array<{ type: string; width: number; height: number; quality: number }> = [];
  const fake: PhotoCodec = {
    decode: async () => { if (input.fail) throw new Error("cannot read"); return { width: input.width, height: input.height, source: {} as CanvasImageSource }; },
    encode: async (_source, width, height, type, quality) => {
      calls.push({ type, width, height, quality });
      if (type === "image/webp") return input.webp === "unsupported" ? new Blob([new Uint8Array(10)], { type: "image/png" }) : new Blob([new Uint8Array(input.webp ?? 100)], { type: "image/webp" });
      return new Blob([new Uint8Array(input.jpeg ?? 100)], { type: "image/jpeg" });
    },
  };
  return { fake, calls };
};

describe("compressPhoto (Q-73 (3))", () => {
  it("fits the longest side into 1600 px, keeping the proportions, and never enlarges", () => {
    expect(fittedSize(4000, 3000)).toEqual({ width: PHOTO_MAX_SIDE, height: 1200, resized: true });
    expect(fittedSize(3000, 4000)).toEqual({ width: 1200, height: PHOTO_MAX_SIDE, resized: true });
    expect(fittedSize(800, 600)).toEqual({ width: 800, height: 600, resized: false });
  });

  it("a large camera photo becomes a WebP of at most 1600 px at quality 0.8, under its own name", async () => {
    const { fake, calls } = codec({ width: 4032, height: 3024, webp: 300_000 });
    const out = await compressPhoto(photo(3_500_000), fake);
    expect(calls).toEqual([{ type: "image/webp", width: 1600, height: 1200, quality: 0.8 }]);
    expect([out.type, out.size, out.name]).toEqual(["image/webp", 300_000, "IMG_0001.webp"]);
  });

  it("a browser that cannot make WebP gets a JPEG", async () => {
    const { fake, calls } = codec({ width: 4032, height: 3024, webp: "unsupported", jpeg: 400_000 });
    const out = await compressPhoto(photo(3_500_000), fake);
    expect(calls.map(call => call.type)).toEqual(["image/webp", "image/jpeg"]);
    expect([out.type, out.name]).toEqual(["image/jpeg", "IMG_0001.jpg"]);
  });

  it("NEGATIVE: a photo already smaller than its compressed copy, an unreadable photo and a HEIC are sent exactly as taken", async () => {
    const small = photo(50_000);
    expect(await compressPhoto(small, codec({ width: 800, height: 600, webp: 60_000 }).fake)).toBe(small);
    const broken = photo(2_000_000);
    expect(await compressPhoto(broken, codec({ width: 0, height: 0, fail: true }).fake)).toBe(broken);
    const heic = photo(2_000_000, "image/heic", "IMG_0002.HEIC");
    const decode = vi.fn();
    expect(await compressPhoto(heic, { decode, encode: vi.fn() } as unknown as PhotoCodec)).toBe(heic);
    expect(decode).not.toHaveBeenCalled();
  });
});
