import { describe, expect, it } from "vitest";
import { isPlatformPath, isStoreRoute, isWorkspaceMember, platformHome } from "./platformHome";

// Owner, 2026-12-27: «لا اريد للي داخل المنصة ان يروا المتجر ابداً». The platform's home is never the site's root, which is the store.
describe("the platform's home (owner, 2026-12-27)", () => {
  it("is the workspace when signed in and the platform's own page when not, never the store", () => {
    expect(platformHome(true)).toBe("/workspace");
    expect(platformHome(false)).toBe("/dashio");
    expect([platformHome(true), platformHome(false)]).not.toContain("/");
  });
  it("counts as a member only a signed-in person, other than the platform owner, active in a company", () => {
    expect(isWorkspaceMember({ role: "user" }, [{ status: "active" }])).toBe(true);
    expect(isWorkspaceMember({ role: "user" }, [{ status: "invited" }, { status: "active" }])).toBe(true);
    // a store buyer with an account and no company keeps the store
    expect(isWorkspaceMember({ role: "user" }, [])).toBe(false);
    expect(isWorkspaceMember({ role: "user" }, undefined)).toBe(false);
    // a membership that is not active (suspended, left, invited) is not one
    expect(isWorkspaceMember({ role: "user" }, [{ status: "suspended" }, { status: "invited" }])).toBe(false);
    // the platform owner keeps the store, member or not
    expect(isWorkspaceMember({ role: "admin" }, [{ status: "active" }])).toBe(false);
    // signed out: nobody to ask about
    expect(isWorkspaceMember(null, [{ status: "active" }])).toBe(false);
  });
  it("tells a platform address from a store one", () => {
    for (const path of ["/workspace", "/dashio", "/projects/t", "/projects/t/p/controls/x", "/levels/t/company", "/m/t/p", "/my-work/t", "/invite/accept", "/profile"]) expect(isPlatformPath(path), path).toBe(true);
    for (const path of ["/", "/products", "/products/zero-data-entry", "/services/cv", "/policies", "/assistant", "/try/x", "/pay/x", "/no-such-page", "/projectsx", "/mx"]) expect(isPlatformPath(path), path).toBe(false);
  });
  it("still names the store's own signed-in pages as before", () => {
    for (const path of ["/try/profit-lens", "/redeem", "/pay/intent", "/zero-data-entry/try", "/zero-data-entry/xml", "/collections/try"]) expect(isStoreRoute(path), path).toBe(true);
    for (const path of ["/workspace", "/projects/t", "/products", "/"]) expect(isStoreRoute(path), path).toBe(false);
  });
});
