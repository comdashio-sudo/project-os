// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { startLogin } from "./const";

const assign = vi.fn();
const original = window.location;
Object.defineProperty(window, "location", { configurable: true, value: { ...original, pathname: "/products/invest", search: "?x=1", assign } });
afterEach(() => assign.mockClear());

describe("startLogin", () => {
  it("returns to the page the visitor was on when no destination is given", () => {
    startLogin();
    expect(assign).toHaveBeenCalledWith(`/login?next=${encodeURIComponent("/products/invest?x=1")}`);
  });
  it("returns to the destination the button names, such as a tool's trial screen", () => {
    startLogin("/try/invest");
    expect(assign).toHaveBeenCalledWith(`/login?next=${encodeURIComponent("/try/invest")}`);
  });
  it("never sends the visitor off this site, whatever destination is passed", () => {
    startLogin("https://evil.example.test/x");
    expect(assign).toHaveBeenCalledWith("/login");
    startLogin("//evil.example.test");
    expect(assign).toHaveBeenLastCalledWith("/login");
  });
});
