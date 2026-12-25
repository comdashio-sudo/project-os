import { describe, expect, it } from "vitest";
import { storeVat, withVat } from "./money";

describe("a store price with its VAT", () => {
  it("adds 15% VAT, rounded to the nearest halala as the server rounds it", () => {
    expect(storeVat(9900)).toBe(1485);
    expect(storeVat(3333)).toBe(500); // 499.95 halalas rounds up
    expect(storeVat(0)).toBe(0);
  });
  it("says the total with VAT in each language", () => {
    expect(withVat(9900, "ar")).toMatch(/113\.85.*شامل الضريبة|شامل الضريبة/);
    expect(withVat(9900, "ar")).toContain("113.85");
    expect(withVat(9900, "en")).toContain("113.85");
    expect(withVat(9900, "en")).toContain("with VAT");
    expect(withVat(3900, "ur")).toContain("44.85");
  });
  it("uses the VAT the server gave when there is one", () => {
    expect(withVat(9900, "en", 1500)).toContain("114");
  });
});
