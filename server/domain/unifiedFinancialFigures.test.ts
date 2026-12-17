import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { unifiedFinancialFigures } from "./unifiedFinancialFigures";
import { unapprovedExcluded } from "./cashFlow";
import { operationalRoleDefinitions } from "./operationalRoles";
import { classifyQuestion } from "../../shared/productAgent";

describe("unified financial figures (proposal, not enabled)", () => {
  const costs = [{ amount: 100, status: "posted" }, { amount: 70, status: "draft" }];
  it("an approved commitment of 40 stays in the commitments total; the draft 70 is shown apart and joins neither approved number", () => {
    const figures = unifiedFinancialFigures({ costs, commitments: [{ amount: 40, status: "approved" }] });
    expect(figures.approvedActual).toBe(100);
    expect(figures.approvedCommitments).toBe(40);
    expect(figures.drafts).toEqual({ costCount: 1, costAmount: 70, commitmentCount: 0, commitmentAmount: 0 });
  });
  it("NEGATIVE: the same 40 as a draft commitment is excluded from the approved number and shown in the drafts", () => {
    const figures = unifiedFinancialFigures({ costs, commitments: [{ amount: 40, status: "draft" }] });
    expect(figures.approvedCommitments).toBe(0);
    expect(figures.drafts.commitmentAmount).toBe(40);
  });
  it("the drafts it reports are the very drafts the dashboard already reports (no second rule)", () => {
    const commitments = [{ amount: 40, status: "draft" }, { amount: 15.5, status: "approved" }];
    expect(unifiedFinancialFigures({ costs, commitments }).drafts).toEqual(unapprovedExcluded({ costs, commitments }));
  });
  it("rounds to the halala and refuses a non-finite amount", () => {
    expect(unifiedFinancialFigures({ costs: [{ amount: 0.1, status: "posted" }, { amount: 0.2, status: "posted" }], commitments: [] }).approvedActual).toBe(0.3);
    expect(() => unifiedFinancialFigures({ costs: [{ amount: Number.NaN, status: "posted" }], commitments: [] })).toThrow(RangeError);
  });
});

// docs/DECISIONS_2026-12-13.md says nothing in it is enabled until the owner decides (docs/OWNER_ACTIONS.md §26). These fail the day one of them is enabled
// without the decision, its own tests and this file being updated in the same pull request.
describe("docs/DECISIONS_2026-12-13.md: nothing is enabled (BLOCKED_BY_OWNER, OWNER_ACTIONS §26)", () => {
  const root = path.resolve(import.meta.dirname, "../..");
  const sources = (dir: string): string[] => readdirSync(path.join(root, dir), { recursive: true, encoding: "utf8" })
    .filter(file => /\.(ts|tsx|mjs)$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.includes("node_modules"))
    .map(file => path.join(dir, file));
  it("decision 2: no source outside its own test imports unifiedFinancialFigures (not wired into any screen, report or router)", () => {
    const importers = ["server", "client/src", "shared", "scripts"].flatMap(sources)
      .filter(file => !file.endsWith(path.join("domain", "unifiedFinancialFigures.ts")))
      .filter(file => /unifiedFinancialFigures/.test(readFileSync(path.join(root, file), "utf8")));
    expect(importers).toEqual([]);
  });
  it("decision 1 (NEGATIVE until decided): neither PMO_LEAD nor EXECUTIVE holds project.pmc.read; the templates that do are unchanged", () => {
    const holds = (code: string) => (operationalRoleDefinitions.find(role => role.code === code)!.permissions as readonly string[]).includes("project.pmc.read");
    expect(holds("PMO_LEAD")).toBe(false);
    expect(holds("EXECUTIVE")).toBe(false);
    expect(holds("SITE_ENGINEER")).toBe(true);
    expect(holds("PROJECT_PLANNING_ENGINEER")).toBe(true);
  });
  it("decision 3: the agent still does not understand the two journeys; the nearby send request is only an action draft", () => {
    for (const question of ["اشرح لي سبب انخفاض الإنتاجية", "Explain why productivity dropped", "جهّز متابعة لانخفاض الإنتاجية", "Prepare a follow-up on the productivity drop"]) expect(classifyQuestion(question), question).toEqual({ kind: "unknown" });
    expect(classifyQuestion("أرسل متابعة للمقاول")).toEqual({ kind: "action", action: "send_message" });
  });
});
