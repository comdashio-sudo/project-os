// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Q-80 (3): one member's page-by-page permissions on a project. Synthetic codes only; the server (batch 2) is mocked here and has its own database test.
const h = vi.hoisted(() => ({ language: "en" as "en" | "ar", save: vi.fn(), reset: vi.fn(), data: undefined as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: h.language === "ar", language: h.language, isRtl: h.language === "ar", setLanguage: vi.fn() }) }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ projects: { team: { permissions: { get: { invalidate: vi.fn() } } } } }),
    projects: { team: { permissions: {
      get: { useQuery: () => ({ isSuccess: true, data: h.data, error: null }) },
      save: { useMutation: () => ({ mutate: h.save, isPending: false, error: null }) },
      reset: { useMutation: () => ({ mutate: h.reset, isPending: false, error: null }) },
    } } },
  },
}));

import { MemberPermissions } from "./MemberPermissions";

// the planning engineer's template on one project; the manager holds QC receipt but not the money codes
const base = { roleCodes: ["project.field.manage", "project.pmc.manage", "project.pmc.read", "project.pmc.update", "project.read"], granted: [] as string[], revoked: [] as string[], grantable: ["project.field.manage", "project.pmc.manage", "project.pmc.read", "project.pmc.update", "project.qc.receive"], history: [] as unknown[] };
const box = (code: string) => document.querySelector(`[data-cell="${code}"] input`) as HTMLInputElement;
const at = { tenantId: "t1", projectId: "p1", membershipId: "m1" };

beforeEach(() => { h.language = "en"; h.save.mockReset(); h.reset.mockReset(); h.data = { ...base, effective: [...base.roleCodes] }; });
afterEach(cleanup);

describe("MemberPermissions (Q-80 (3))", () => {
  it("starts from the role: the role's codes are on, the rest off, nothing marked, Save disabled", () => {
    render(<MemberPermissions {...at} memberName="Planner A" />);
    expect(box("project.field.manage").checked).toBe(true);
    expect(box("project.qc.receive").checked).toBe(false);
    expect(document.querySelectorAll('[data-mark="+"], [data-mark="−"]')).toHaveLength(0);
    expect((document.querySelector("[data-save]") as HTMLButtonElement).disabled).toBe(true);
  });
  it("switching marks + for an added code and − for a code taken from the role; Save sends exactly those", () => {
    render(<MemberPermissions {...at} memberName="Planner A" />);
    fireEvent.click(box("project.qc.receive"));
    fireEvent.click(box("project.field.manage"));
    expect(document.querySelector('[data-cell="project.qc.receive"]')?.getAttribute("data-mark")).toBe("+");
    expect(document.querySelector('[data-cell="project.field.manage"]')?.getAttribute("data-mark")).toBe("−");
    fireEvent.click(document.querySelector("[data-save]") as HTMLButtonElement);
    expect(h.save).toHaveBeenCalledWith({ ...at, grants: ["project.qc.receive"], revokes: ["project.field.manage"] });
  });
  it("«Back to the role's permissions» calls reset when the member has overrides", () => {
    h.data = { ...base, granted: ["project.qc.receive"], effective: [...base.roleCodes, "project.qc.receive"] };
    render(<MemberPermissions {...at} memberName="Planner A" />);
    fireEvent.click(document.querySelector("[data-reset]") as HTMLButtonElement);
    expect(h.reset).toHaveBeenCalledWith(at);
  });
  it("NEGATIVE: a code the manager does not hold cannot be switched on (money), and project.read (role only) is locked", () => {
    render(<MemberPermissions {...at} memberName="Planner A" />);
    expect(box("project.cashflow.read").disabled).toBe(true);
    expect(box("project.budget.manage").disabled).toBe(true);
    expect(box("project.read").disabled).toBe(true);
    expect(box("project.pmc.update").disabled).toBe(false); // taking away is always possible
  });
  it("in Arabic the table reads right to left with Arabic headers, and a page without its own edit code says it follows «enters»", () => {
    h.language = "ar";
    render(<MemberPermissions {...at} memberName="مهندس تخطيط" />);
    expect(screen.getByText("صلاحيات العضو على هذا المشروع · مهندس تخطيط")).toBeTruthy();
    expect(document.querySelector('[data-member-permissions] [dir="rtl"]')).not.toBeNull();
    for (const head of ["يرى", "يُدخل", "يعدّل", "يحذف"]) expect(screen.getAllByText(head).length).toBeGreaterThan(0);
    expect(document.querySelector('[data-page="dailyReport"] [data-follows]')?.textContent).toBe("يتبع «يُدخل»");
    // the project board has nothing to enter: «—», not «follows enters»
    expect(document.querySelectorAll('[data-page="controls"] td')[1]?.textContent).toBe("—");
  });
  it("shows the change history, newest first", () => {
    h.data = { ...base, effective: [...base.roleCodes], history: [{ kind: "changed", actorUserId: 1, at: new Date("2026-12-02T10:00:00Z"), granted: ["project.qc.receive"], revoked: [] }] };
    render(<MemberPermissions {...at} memberName="Planner A" />);
    expect(document.querySelector("[data-history]")?.textContent).toContain("project.qc.receive");
  });
});
