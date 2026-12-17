import { describe, expect, it } from "vitest";
import { checkedImageDataUrl, imageKind, MAX_PROFILE_IMAGE_BYTES } from "./userProfile";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.from([0, 0, 0, 0]), Buffer.from("WEBP")]);
const url = (type: string, bytes: Buffer) => `data:image/${type};base64,${bytes.toString("base64")}`;
const code = (run: () => unknown) => { try { run(); } catch (error) { return (error as Error).message; } return null; };

describe("profile pictures", () => {
  it("reads the kind from the bytes: PNG, JPEG and WebP only", () => {
    expect(imageKind(PNG)).toBe("png");
    expect(imageKind(JPEG)).toBe("jpeg");
    expect(imageKind(WEBP)).toBe("webp");
    expect(imageKind(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(imageKind(Buffer.from("GIF89a......"))).toBeNull();
  });
  it("keeps a good picture unchanged", () => {
    for (const [type, bytes] of [["png", PNG], ["jpeg", JPEG], ["webp", WEBP]] as const) expect(checkedImageDataUrl(url(type, bytes))).toBe(url(type, bytes));
  });
  it("refuses what is not a picture, whatever it says it is", () => {
    expect(code(() => checkedImageDataUrl(url("png", Buffer.from("<svg onload=alert(1)>"))))).toBe("PROJECT_OS_PROFILE_IMAGE_INVALID");
    expect(code(() => checkedImageDataUrl(url("jpeg", PNG)))).toBe("PROJECT_OS_PROFILE_IMAGE_INVALID");
    expect(code(() => checkedImageDataUrl(`data:image/svg+xml;base64,${PNG.toString("base64")}`))).toBe("PROJECT_OS_PROFILE_IMAGE_INVALID");
    expect(code(() => checkedImageDataUrl("https://example.test/a.png"))).toBe("PROJECT_OS_PROFILE_IMAGE_INVALID");
    expect(code(() => checkedImageDataUrl("data:image/png;base64,@@@"))).toBe("PROJECT_OS_PROFILE_IMAGE_INVALID");
  });
  it("refuses a picture over the limit", () => {
    const big = Buffer.concat([PNG, Buffer.alloc(MAX_PROFILE_IMAGE_BYTES)]);
    expect(code(() => checkedImageDataUrl(url("png", big)))).toBe("PROJECT_OS_PROFILE_IMAGE_TOO_LARGE");
  });
});
