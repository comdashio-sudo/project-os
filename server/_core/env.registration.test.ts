import { afterEach, describe, expect, it, vi } from "vitest";

// Owner's order 2026-12-22 («افتح التسجيل»): registration is open unless REGISTRATION says otherwise. invite-only closes it again.
const original = process.env.REGISTRATION;
const read = async (value: string | undefined) => {
  if (value === undefined) delete process.env.REGISTRATION; else process.env.REGISTRATION = value;
  vi.resetModules();
  return (await import("./env")).ENV.registrationOpen;
};
afterEach(() => { if (original === undefined) delete process.env.REGISTRATION; else process.env.REGISTRATION = original; vi.resetModules(); });

describe("REGISTRATION switch", () => {
  it("is open when unset, empty or open", async () => {
    expect(await read(undefined)).toBe(true);
    expect(await read("")).toBe(true);
    expect(await read(" Open ")).toBe(true);
  });
  it("NEGATIVE: invite-only, or any other word, closes it", async () => {
    expect(await read("invite-only")).toBe(false);
    expect(await read("closed")).toBe(false);
  });
});
