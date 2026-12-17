import { describe, expect, it } from "vitest";
import { operationalPermissionCatalog } from "../server/domain/operationalRoles";
import { MEMBER_PAGE_CODES, MEMBER_PAGE_ROWS, ROLE_ONLY_CODES, overridesFor, viewCodeOpensPage } from "./memberPagePermissions";

describe("member page permissions map (Q-80 (3))", () => {
  it("every «sees» code is one the page's own gate accepts, and every code is a catalogue project code", () => {
    for (const row of MEMBER_PAGE_ROWS) expect(viewCodeOpensPage(row), row.page).toBe(true);
    const catalogue = new Set(operationalPermissionCatalog.map(entry => entry.code));
    // a switchable code must be one the server overrides (the catalogue); the rest are listed as role-only and the screen locks them
    for (const code of MEMBER_PAGE_CODES) expect(catalogue.has(code) !== ROLE_ONLY_CODES.includes(code), code).toBe(true);
  });
  it("overrides: what the role lacks is granted, what is taken from the role is revoked, the rest untouched", () => {
    expect(overridesFor(["project.read", "project.field.manage"], new Set(["project.read", "project.qc.receive"]))).toEqual({ grants: ["project.qc.receive"], revokes: ["project.field.manage"] });
  });
  it("NEGATIVE: the role exactly as it is gives no override", () => {
    expect(overridesFor(["project.read"], new Set(["project.read"]))).toEqual({ grants: [], revokes: [] });
  });
});
