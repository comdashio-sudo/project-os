import { describe, expect, it } from "vitest";
import { storeLogin } from "./Login";

// Coordinator's buyer check 2026-12-23: every «جرّب» button opened the platform's white sign-in page. A sign-in that returns to a store page wears the store.
describe("the sign-in page knows when it serves the store", () => {
  it("names the tool when it returns to a try-out", () => {
    expect(storeLogin("?next=%2Ftry%2Fprofit-lens")?.item?.id).toBe("PROFIT_LENS");
    expect(storeLogin("?next=%2Fzero-data-entry%2Ftry")?.item?.id).toBe("ZERO_DATA_ENTRY");
    expect(storeLogin("?next=%2Fcollections%2Ftry")?.item?.id).toBe("COLLECTIONS");
  });
  it("is the store, with no tool, for the store's pages and the card payment page", () => {
    expect(storeLogin("?next=%2Fproducts")).toEqual({ item: null });
    expect(storeLogin("?next=%2Fpay%2Fabc")).toEqual({ item: null });
  });
  it("stays the platform's own page for everything else", () => {
    for (const search of ["", "?next=%2F", "?next=%2Fprojects%2Fx", "?next=%2F%2Fevil.example%2Ftry%2Fx", "?next=https%3A%2F%2Fevil.example%2Ftry%2Fx"]) expect(storeLogin(search), search).toBeNull();
  });
});
