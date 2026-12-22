import { describe, expect, it } from "vitest";
import { ibanChecksumOk, storeBankDetails } from "./storeCommerce";

// The bank account a buyer transfers to is the owner's server setting; a malformed or mistyped IBAN is never shown (owner's critique, 2026-12-22).
describe("storeBankDetails", () => {
  const good = "SA8400000000000000012345"; // synthetic, check digits valid
  it("shows a well-formed Saudi IBAN with its holder, spaces and case cleaned", () => {
    expect(storeBankDetails({ STORE_BANK_IBAN: "sa84 0000 0000 0000 0001 2345", STORE_BANK_HOLDER: " شركة اختبار ", STORE_BANK_NAME: "بنك اختبار" } as NodeJS.ProcessEnv))
      .toEqual({ iban: good, holder: "شركة اختبار", bankName: "بنك اختبار" });
    expect(storeBankDetails({ STORE_BANK_IBAN: good, STORE_BANK_HOLDER: "Holder" } as NodeJS.ProcessEnv)?.bankName).toBeNull();
  });
  it("shows nothing until both are set, and never a mistyped or foreign number", () => {
    expect(storeBankDetails({} as NodeJS.ProcessEnv)).toBeNull();
    expect(storeBankDetails({ STORE_BANK_IBAN: good } as NodeJS.ProcessEnv)).toBeNull();
    expect(storeBankDetails({ STORE_BANK_IBAN: "SA8500000000000000012345", STORE_BANK_HOLDER: "x" } as NodeJS.ProcessEnv)).toBeNull(); // one digit off
    expect(storeBankDetails({ STORE_BANK_IBAN: "AE070331234567890123456", STORE_BANK_HOLDER: "x" } as NodeJS.ProcessEnv)).toBeNull();
    expect(storeBankDetails({ STORE_BANK_IBAN: "SA84000000000000000123", STORE_BANK_HOLDER: "x" } as NodeJS.ProcessEnv)).toBeNull();
    expect(ibanChecksumOk(good)).toBe(true);
  });
});
