import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DOCS_SAMPLE, rowBox, rowFlag, SAMPLE_PAGES } from "./storeDocsSample";

const cents = (value: number) => Math.round(value * 100);
describe("the worked sample of documents to Excel", () => {
  it("every page's rows add up to the total printed on it", () => {
    for (const page of SAMPLE_PAGES.filter(item => !item.copyOf)) expect(page.rows.reduce((sum, row) => sum + cents(row[4]), 0), String(page.page)).toBe(cents(page.printed));
  });
  it("marks exactly the rows that need the buyer: a price under the stamp, a missing quantity, two totals that do not multiply, and a copy", () => {
    const flags = SAMPLE_PAGES.flatMap(page => page.rows.map(row => rowFlag(row)).filter(flag => flag !== null));
    expect(flags).toEqual([{ kind: "total", works: 368 }, { kind: "total", works: 1080.75 }, { kind: "price", works: 87 }, { kind: "quantity", works: 15 }]);
    expect(flags.length + SAMPLE_PAGES.filter(page => page.copyOf).length).toBe(DOCS_SAMPLE.questions);
  });
  it("places each row inside its scan, one under the other", () => {
    for (const page of SAMPLE_PAGES) page.rows.forEach((_, index) => {
      const box = rowBox(page, index);
      for (const [x, y] of box) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(DOCS_SAMPLE.scan.width); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(DOCS_SAMPLE.scan.height); }
      expect(box[3][1]).toBeGreaterThan(box[0][1] + 60);
    });
  });
  it("the buyer can open the scans and the file", () => {
    const at = (name: string) => `client/public/store/samples/${name}`;
    for (const name of ["documents-to-excel.xlsx", "documents-scans.pdf", ...SAMPLE_PAGES.map(page => `documents-scan-${page.page}.webp`)]) expect(existsSync(at(name)), name).toBe(true);
    for (const page of SAMPLE_PAGES) expect(statSync(at(`documents-scan-${page.page}.webp`)).size).toBeLessThan(45_000);
  });
});
