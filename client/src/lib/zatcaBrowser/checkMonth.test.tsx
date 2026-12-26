// @vitest-environment node
// A QR receipt picture the visitor's browser cannot read is listed as a picture whose code was not read: never as a sound invoice, never as «no data» and
// never as a broken XML file (coordinator 2026-12-26). The same holds on the server for a PNG whose code cannot be found.
import { describe, expect, it } from "vitest";
import { PNG } from "pngjs";
import sample from "../../../../server/fixtures/zatca/sample-month.json";
import { checkMonthHere } from "./checkMonth";
import { checkMonth, monthView } from "../../../../server/zatcaMonth";

const files = (sample as { name: string; base64: string }[]).map(f => ({ name: f.name, bytes: new Uint8Array(Buffer.from(f.base64, "base64")) }));
const receipt = files.find(f => f.name.endsWith(".png"))!;

describe("a QR picture the browser cannot read", () => {
  it("is listed as a picture not read, and the rest of the month is answered as on the server", async () => {
    // the server first: in this one test process checkMonthHere's reader replaces the server's own (each has its own copy of the engine in real use)
    const server = monthView((await checkMonth(files.map(f => ({ name: f.name, bytes: Buffer.from(f.bytes) })))).report, Buffer.alloc(0) as never, "x.xlsx");
    const view = await checkMonthHere(files, async () => { throw new Error("this browser decodes no PNG"); });
    const listed = view.none.find(f => f.name === receipt.name);
    expect(listed).toMatchObject({ reason: "PICTURE_NOT_READ", picture: true });
    expect(view.qr.some(f => f.name === receipt.name)).toBe(false);
    expect([...view.faults, ...view.questions].some(f => f.files.includes(receipt.name))).toBe(false);
    expect(view.counts.exact).toBe(server.counts.exact);
    expect(view.qr.length).toBe(server.qr.length - 1);
  });
  it("a PNG with no code in it is a picture not read, in the browser and on the server alike", async () => {
    const blank = new PNG({ width: 40, height: 40 }); blank.data.fill(255);
    const png = { name: "صورة بلا رمز.png", bytes: new Uint8Array(PNG.sync.write(blank)) };
    const here = await checkMonthHere([png], async bytes => { const img = PNG.sync.read(Buffer.from(bytes)); return { data: img.data, width: img.width, height: img.height }; });
    const there = monthView((await checkMonth([{ name: png.name, bytes: Buffer.from(png.bytes) }])).report, Buffer.alloc(0) as never, "x.xlsx");
    expect(here.none).toEqual([expect.objectContaining({ name: png.name, reason: "PICTURE_NOT_READ", picture: true })]);
    expect(there.none).toEqual(here.none);
  });
});
