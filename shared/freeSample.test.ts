import { describe, expect, it } from "vitest";
import { FREE_SAMPLE, FREE_SAMPLE_TERMS, freeSampleOpen, freeSampleService } from "./freeSample";

describe("the free sample, five invoices for ten shops (owner, 2026-12-26)", () => {
  it("is on through January 4, 2027 in Riyadh and over the moment January 5 begins there, with nobody touching it", () => {
    expect(freeSampleOpen(new Date("2026-12-27T10:00:00Z"))).toBe(true);
    expect(freeSampleOpen(new Date("2027-01-04T20:59:59Z"))).toBe(true); // 23:59:59 in Riyadh
    expect(freeSampleOpen(new Date("2027-01-04T21:00:00Z"))).toBe(false);
  });
  it("closes earlier by one setting on the server, whatever its case, and by nothing else", () => {
    const day = new Date("2026-12-28T00:00:00Z");
    expect(freeSampleOpen(day, { STORE_FREE_SAMPLE: " OFF " })).toBe(false);
    for (const value of [undefined, "", "on"]) expect(freeSampleOpen(day, { STORE_FREE_SAMPLE: value })).toBe(true);
  });
  it("states the same conditions in each language and leads to the service at its normal price", () => {
    for (const language of ["ar", "en", "ur"] as const) {
      const terms = FREE_SAMPLE_TERMS[language].join(" ");
      expect(FREE_SAMPLE_TERMS[language]).toHaveLength(5);
      for (const part of [String(FREE_SAMPLE.invoices), String(FREE_SAMPLE.shops), "2027", "4"]) expect(terms, language).toContain(part);
    }
    expect(freeSampleService().id).toBe("DOCS_TO_EXCEL_100");
  });
});
