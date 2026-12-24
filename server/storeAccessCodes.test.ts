import { describe, expect, it } from "vitest";
import { ACCESS_CODE_ALPHABET, accessCodeHash, accessEnd, newAccessCode, normaliseAccessCode, writtenAccessCode } from "./storeAccessCodes";

describe("the owner's free-access codes: the code itself and its length (2026-12-24)", () => {
  it("makes random 12-character codes with no letter a person can misread, and reads them back however they are typed", () => {
    const made = new Set(Array.from({ length: 2000 }, newAccessCode));
    expect(made.size).toBe(2000);
    for (const code of Array.from(made)) expect(code).toMatch(/^[A-HJKMNP-Z2-9]{12}$/);
    expect(ACCESS_CODE_ALPHABET).not.toMatch(/[ILO01]/);
    // every letter of the alphabet is used: a code is not drawn from a corner of it (31^12 is about 59 bits)
    expect(new Set(Array.from(made).join("")).size).toBe(ACCESS_CODE_ALPHABET.length);
    const code = "ABCDEFGHJKMN";
    expect(writtenAccessCode(code)).toBe("ABCD-EFGH-JKMN");
    for (const typed of ["ABCD-EFGH-JKMN", " abcd efgh jkmn ", "abcdefghjkmn", "ABCD–EFGH–JKMN"]) expect(normaliseAccessCode(typed)).toBe(code);
    for (const wrong of ["", "ABCD-EFGH", "ABCD-EFGH-JKMN-P", "ABCD-EFGH-JKM0", "أبجد"]) expect(normaliseAccessCode(wrong)).toBeNull();
    expect(accessCodeHash(code)).toMatch(/^[0-9a-f]{64}$/);
    expect(accessCodeHash(code)).not.toBe(accessCodeHash("ABCDEFGHJKMP"));
  });

  it("counts days exactly and months on Riyadh's calendar, with the last day of a shorter month", () => {
    const at = (text: string) => new Date(text);
    expect(accessEnd(at("2026-12-24T12:00:00.000Z"), 7, "day").toISOString()).toBe("2026-12-31T12:00:00.000Z");
    expect(accessEnd(at("2026-12-24T12:00:00.000Z"), 1, "month").toISOString()).toBe("2027-01-24T12:00:00.000Z");
    expect(accessEnd(at("2027-01-31T09:30:00.000Z"), 1, "month").toISOString()).toBe("2027-02-28T09:30:00.000Z");
    expect(accessEnd(at("2027-12-31T09:30:00.000Z"), 2, "month").toISOString()).toBe("2028-02-29T09:30:00.000Z");
    // 22:30 UTC on 31 January is already 1 February in Riyadh, so a month later is 1 March there
    expect(accessEnd(at("2027-01-31T22:30:00.000Z"), 1, "month").toISOString()).toBe("2027-02-28T22:30:00.000Z");
    expect(accessEnd(at("2026-12-24T12:00:00.000Z"), 24, "month").toISOString()).toBe("2028-12-24T12:00:00.000Z");
  });
});
