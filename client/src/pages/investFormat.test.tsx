import { describe, expect, it } from "vitest";
import { investAmount, investSigned } from "./investFormat";

// A negative amount in an Arabic line is drawn with its minus after the digits unless it is isolated; a positive one needs nothing.
describe("Dashio Invest amounts", () => {
  it("isolates an amount only when it carries a minus", () => {
    expect(investAmount(16_310_668.4)).toBe("16,310,668");
    expect(investAmount(-16_310_668.4)).toBe("\u2066-16,310,668\u2069");
    expect(investAmount(-0.4)).toBe("0");
  });
  it("prints a change with its sign, isolated, and nothing for no change", () => {
    expect(investSigned(-3_978_000)).toBe("\u2066−3,978,000\u2069");
    expect(investSigned(1_200)).toBe("\u2066+1,200\u2069");
    expect(investSigned(0.3)).toBe("0");
  });
});
