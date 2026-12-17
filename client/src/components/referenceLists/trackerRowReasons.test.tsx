/** @vitest-environment node */
// WO20 check (04-12): uploading a unit-completion matrix through the platform onto a project that already had villas gave 200 refusals shown as the raw code
// «PMC_UNIT_MODEL_CHANGE_BLOCKED»; the matrix's own row codes (MATRIX_…) had no sentence in any language. Every code the matrix and Tracker readers raise is now said
// in the page's language. Fails on the old code: rowProblem returned the codes unchanged.
import { describe, expect, it } from "vitest";
import { rowProblem } from "./ReferenceImports";

const ROW_CODES = ["PMC_UNIT_MODEL_CHANGE_BLOCKED", "MATRIX_UNIT_SERIAL_MISSING", "MATRIX_UNIT_SERIAL_DUPLICATE", "MATRIX_VILLA_CODE_DUPLICATE", "MATRIX_UNIT_LOCATION_MISSING", "MATRIX_VILLA_NUMBER_DUPLICATE", "MATRIX_ORACLE_CODE_NOT_WRITTEN", "MATRIX_VILLA_LABEL_NOT_SET", "IMPORT_TOO_MANY_ROWS"];

describe("Tracker / matrix row reasons are sentences, never codes (WO20 check)", () => {
  it.each(ROW_CODES)("%s is said in Arabic, English and Urdu", code => {
    for (const language of ["ar", "en", "ur"] as const) {
      const said = rowProblem(code, language);
      expect(said, `${code} ${language}`).not.toBe(code);
      expect(said, `${code} ${language}`).not.toMatch(/[A-Z]{3,}_[A-Z_]{3,}/);
    }
    expect(rowProblem(code, "ar")).toMatch(/[؀-ۿ]/);
  });
  it("NEGATIVE: an unknown code is still shown as it is (nothing invented)", () => {
    expect(rowProblem("SOME_UNKNOWN_CODE_X", "ar")).toBe("SOME_UNKNOWN_CODE_X");
  });
});
