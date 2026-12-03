// Q-73 (3): a site photo is made smaller on the phone before it is uploaded — its longest side at most 1600 px, encoded as WebP at quality 0.8 (JPEG where
// the browser cannot make WebP). The original is sent as it is when it is already smaller, when it is not a JPEG/PNG/WebP photo (HEIC and others), or when
// the browser cannot read it: compressing may make a photo lighter, never stop it from being sent. The server checks the bytes either way.
export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_QUALITY = 0.8;
const COMPRESSIBLE = new Set(["image/jpeg", "image/png", "image/webp"]);

export type PhotoCodec = {
  /** The photo's pixel size, read by the browser (EXIF orientation applied); throws when it cannot be read. */
  decode(file: File): Promise<{ width: number; height: number; source: CanvasImageSource }>;
  /** The picture drawn at this size and encoded in this type; resolves the blob the browser made (its type says what it could make). */
  encode(source: CanvasImageSource, width: number, height: number, type: "image/webp" | "image/jpeg", quality: number): Promise<Blob | null>;
};

/** The size that keeps the proportions with the longest side at most `max` (never larger than the photo). */
export function fittedSize(width: number, height: number, max = PHOTO_MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), resized: scale < 1 };
}

const browserCodec: PhotoCodec = {
  async decode(file) {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    return { width: bitmap.width, height: bitmap.height, source: bitmap };
  },
  encode(source, width, height, type, quality) {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return Promise.resolve(null);
    context.drawImage(source, 0, 0, width, height);
    return new Promise(resolve => canvas.toBlob(blob => resolve(blob), type, quality));
  },
};

const renamed = (name: string, extension: string) => `${(name || "photo").replace(/\.[^.]+$/, "")}.${extension}`;

export async function compressPhoto(file: File, codec: PhotoCodec = browserCodec): Promise<File> {
  if (!COMPRESSIBLE.has(file.type)) return file;
  try {
    const decoded = await codec.decode(file);
    const size = fittedSize(decoded.width, decoded.height);
    let blob = await codec.encode(decoded.source, size.width, size.height, "image/webp", PHOTO_QUALITY);
    // a browser that cannot make WebP hands back PNG (or nothing): JPEG then
    if (!blob || blob.type !== "image/webp") blob = await codec.encode(decoded.source, size.width, size.height, "image/jpeg", PHOTO_QUALITY);
    if (!blob || (blob.type !== "image/webp" && blob.type !== "image/jpeg")) return file;
    if (blob.size >= file.size) return file; // already smaller as it is: kept as taken
    return new File([blob], renamed(file.name, blob.type === "image/webp" ? "webp" : "jpg"), { type: blob.type, lastModified: file.lastModified });
  } catch {
    return file;
  }
}
