import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { DELIVERIES, deliveryFile } from "./storeDeliveries";
import { SAMPLE_PATHS, STORE_SERVICES } from "./storeServices";

const onDisk = (path: string) => `client/public${path}`;
describe("the delivery samples on the services' cards", () => {
  const all = Object.entries(DELIVERIES);
  it("leave no service without a sample of what it delivers (owner, 2026-12-25)", () => {
    for (const service of STORE_SERVICES) expect(Boolean(DELIVERIES[service.id]) !== Boolean(SAMPLE_PATHS[service.id]), service.id).toBe(true);
  });
  it("belong to services the store sells, and to none that has a sample page of its own", () => {
    for (const [id] of all) { expect(STORE_SERVICES.some(service => service.id === id), id).toBe(true); expect(SAMPLE_PATHS[id], id).toBeUndefined(); }
  });
  it("have every file they link, in Arabic and in English, with the picture at the size the card keeps for it", () => {
    for (const [id, delivery] of all) for (const language of ["ar", "en"] as const) {
      const picture = readFileSync(onDisk(deliveryFile(delivery, language, "webp")));
      // a lossy WebP keeps its width and height, 14 bits each, right after the frame's start code
      const at = picture.indexOf(Buffer.from([0x9d, 0x01, 0x2a]));
      expect([picture.readUInt16LE(at + 3) & 0x3fff, picture.readUInt16LE(at + 5) & 0x3fff], id).toEqual([...delivery.size]);
      expect(picture.length, id).toBeLessThan(80_000);
      expect(readFileSync(onDisk(deliveryFile(delivery, language, "pdf"))).subarray(0, 5).toString(), id).toBe("%PDF-");
      expect(statSync(onDisk(deliveryFile(delivery, language, "pdf"))).size, id).toBeLessThan(700_000);
      expect(existsSync(onDisk(deliveryFile(delivery, language, "xlsx"))), id).toBe(Boolean(delivery.xlsx));
    }
  });
  it("hold every formula's result inside the Excel files: a phone's preview calculates nothing and showed the totals empty", async () => {
    const folder = "client/public/store/samples/delivery", books = [...readdirSync(folder).filter(name => name.endsWith(".xlsx")).map(name => `${folder}/${name}`), "client/public/store/samples/decks/cafe-numbers.xlsx"];
    expect(books.length).toBeGreaterThan(14);
    for (const book of books) {
      const zip = await JSZip.loadAsync(readFileSync(book));
      for (const name of Object.keys(zip.files).filter(file => /^xl\/worksheets\/[^/]+\.xml$/.test(file))) {
        const cells = (await zip.file(name)!.async("string")).match(/<c [^>]*><f[\s\S]*?<\/c>/g) ?? [];
        expect(cells.filter(cell => !cell.includes('t="str"') && !/<v>[^<]+<\/v>/.test(cell)), `${book} ${name}`).toEqual([]);
      }
    }
  });
  it("say in each language that the example is made up", () => {
    for (const [id, { line }] of all) { expect(line.ar, id).toMatch(/مختلق/); expect(line.en, id).toMatch(/made-up/); expect(line.ur, id).toMatch(/فرضی/); }
  });
});
