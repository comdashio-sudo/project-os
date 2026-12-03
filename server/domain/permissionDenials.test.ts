import { describe, expect, it } from "vitest";
import { holdsPermission, type AccessGrant } from "./authorization";

// Q-80 (2): a permission taken away from a member on one project (a denial) beats every grant of it there — a company-wide one included — and touches no other project.
const company: AccessGrant = { code: "project.field.manage", scopeType: "company", scopeId: null };
const onA: AccessGrant = { code: "project.field.manage", scopeType: "project", scopeId: "A" };
const deniedOnA = [{ code: "project.field.manage", projectId: "A" }];

describe("permission denials (Q-80 (2))", () => {
  it("a denial on project A refuses the code on A even over a company-wide grant, and leaves project B as it was", () => {
    expect(holdsPermission({ grants: [company], denials: deniedOnA }, "project.field.manage", { type: "project", id: "A" })).toBe(false);
    expect(holdsPermission({ grants: [company], denials: deniedOnA }, "project.field.manage", { type: "project", id: "B" })).toBe(true);
  });
  it("without a requested scope, a grant held only on the denied project counts for nothing; a company-wide one still counts", () => {
    expect(holdsPermission({ grants: [onA], denials: deniedOnA }, "project.field.manage")).toBe(false);
    expect(holdsPermission({ grants: [company], denials: deniedOnA }, "project.field.manage")).toBe(true);
  });
  it("NEGATIVE: a denial of another code changes nothing, and no denials means the old rule", () => {
    expect(holdsPermission({ grants: [onA], denials: [{ code: "project.read", projectId: "A" }] }, "project.field.manage", { type: "project", id: "A" })).toBe(true);
    expect(holdsPermission({ grants: [onA] }, "project.field.manage", { type: "project", id: "A" })).toBe(true);
  });
});
