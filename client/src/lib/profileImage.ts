// Shrinks a picture the person chose to a small one the server keeps (server/userProfile.ts: PNG, JPEG or WebP, at most 150 KB). A photo becomes a square JPEG
// cropped from the middle; a signature file keeps its transparency as a PNG. The size is checked on the result, not guessed from the original.
export const PROFILE_IMAGE_LIMIT = 140 * 1024;

const bytesOf = (dataUrl: string) => Math.floor(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4);

async function load(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") return createImageBitmap(file);
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error("image")); image.src = url; });
  } finally { URL.revokeObjectURL(url); }
}

/** A square photo, `side` pixels, JPEG. Returns null when the file is not a picture the browser can read. */
export async function photoDataUrl(file: Blob, side = 256): Promise<string | null> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return null;
  let source: ImageBitmap | HTMLImageElement;
  try { source = await load(file); } catch { return null; }
  const width = "naturalWidth" in source ? source.naturalWidth : source.width;
  const height = "naturalHeight" in source ? source.naturalHeight : source.height;
  if (!width || !height) return null;
  const canvas = document.createElement("canvas"); canvas.width = side; canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const crop = Math.min(width, height);
  context.fillStyle = "#fff"; context.fillRect(0, 0, side, side);
  context.drawImage(source, (width - crop) / 2, (height - crop) / 2, crop, crop, 0, 0, side, side);
  for (const quality of [0.9, 0.8, 0.7, 0.6, 0.5]) {
    const out = canvas.toDataURL("image/jpeg", quality);
    if (bytesOf(out) <= PROFILE_IMAGE_LIMIT) return out;
  }
  return null;
}

/** A signature picture: at most `width` pixels wide, PNG (transparency kept). Returns null when it cannot be read or stays too large. */
export async function signatureDataUrl(file: Blob, width = 600): Promise<string | null> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return null;
  let source: ImageBitmap | HTMLImageElement;
  try { source = await load(file); } catch { return null; }
  const w = "naturalWidth" in source ? source.naturalWidth : source.width;
  const h = "naturalHeight" in source ? source.naturalHeight : source.height;
  if (!w || !h) return null;
  const scale = Math.min(1, width / w);
  const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const out = canvas.toDataURL("image/png");
  return bytesOf(out) <= PROFILE_IMAGE_LIMIT ? out : null;
}
