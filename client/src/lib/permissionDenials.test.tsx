import { describe, expect, it } from "vitest";
import { summaryAllows } from "./permissions";

// Q-80 (2): the screen follows the server — a code taken away on one project is not offered there (the link disappears), and nothing changes elsewhere.
const summary = { member: true, products: ["PROJECT"], permissions: ["project.read", "project.field.manage"], scopes: [{ scopeType: "project", scopeId: "A" }, { scopeType: "project", scopeId: "B" }], denied: [{ code: "project.field.manage", projectId: "A" }] };

describe("the access summary with a denial (Q-80 (2))", () => {
  it("the denied code is refused on its project and still allowed on another", () => {
    expect(summaryAllows(summary, "project.field.manage", "A")).toBe(false);
    expect(summaryAllows(summary, "project.field.manage", "B")).toBe(true);
  });
  it("NEGATIVE: other codes on the same project are untouched", () => {
    expect(summaryAllows(summary, "project.read", "A")).toBe(true);
  });
});
