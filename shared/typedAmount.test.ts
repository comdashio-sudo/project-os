import { describe, expect, it } from "vitest";
import { typedAmount } from "./typedAmount";

describe("an amount as a person types it", () => {
  it.each([
    ["1200", 1200], ["1,200", 1200], [" 1,380.00 ", 1380], ["1,234,567.5", 1234567.5], ["١٢٠٠", 1200], ["١٬٢٠٠٫٥٠", 1200.5], ["۱۲۰۰", 1200], ["1 200", 1200],
    ["1.250,50", 1250.5], ["1200,50", 1200.5], ["0", 0], ["0.5", 0.5], ["‎180", 180],
  ])("reads %s as %d", (typed, value) => expect(typedAmount(typed)).toBe(value));
  it.each([["1.250"], ["1,2000"], ["12,34,567"], ["1k"], ["-20"], ["120-150"], ["١٢٠٠ ريال"], [""], ["."], ["1,200,"], ["0,200"], ["1.2.3"], ["1.255"]])(
    "NEGATIVE: «%s» can mean more than one thing, or nothing, and is not guessed", typed => expect(typedAmount(typed)).toBeNull());
  it("gives back every whole and halala amount it is shown, in the store's own way of writing", () => {
    for (let halalas = 0; halalas < 2_000_000; halalas += 137) {
      const value = halalas / 100;
      expect(typedAmount(value.toLocaleString("en-US", { maximumFractionDigits: 2 }))).toBe(value);
      expect(typedAmount(value.toFixed(2))).toBe(value);
    }
  });
});
