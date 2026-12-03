/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionProvider } from "@/lib/permissions";
import TenantAdministration from "./TenantAdministration";
import { expectEmptySubmitRefused } from "@/test/checkedFormExpect";

const state = vi.hoisted(() => ({
  administration: { isLoading: false, error: { message: "forbidden" } as unknown, data: undefined as unknown },
  permission: { data: undefined as unknown, error: null as unknown, isLoading: false },
  invite: vi.fn(),
}));

vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: (await import("../test/dsSelectStandIn")).NativeSelect }));
vi.mock("wouter", () => ({
  useParams: () => ({ tenantId: "tenant-1" }),
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: (false) ? "ar" : "en", isRtl: false }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/components/EnterpriseNavigation", () => ({ EnterpriseNavigation: () => <nav>Navigation</nav> }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Administration access denied safely" }));
vi.mock("@/lib/trpc", () => {
  const mutation = () => ({ mutate: vi.fn(), isPending: false, error: null, isSuccess: false });
  return { trpc: {
    accessSummary: { mine: { useQuery: () => state.permission } },
    useUtils: () => ({ tenant: { administration: { invalidate: vi.fn() }, roleTemplateRemovals: { invalidate: vi.fn() } } }),
    tenantData: {
      preview: { useQuery: () => ({ data: undefined, error: null, isLoading: false }) },
      requestDeletion: { useMutation: mutation },
      confirmDeletion: { useMutation: mutation },
    },
    tenant: {
      administration: { useQuery: () => state.administration },
      roleTemplateRemovals: { useQuery: () => ({ data: [], isLoading: false, isError: false }) },
      securitySettings: { useQuery: () => ({ data: { requireTwoStep: false }, isLoading: false, isError: false }) },
      setRequireTwoStep: { useMutation: () => ({ mutate: vi.fn(), error: null, isPending: false }) },
      decideRoleTemplateRemovals: { useMutation: () => ({ mutate: vi.fn(), error: null, isPending: false }) },
      findAssignableUser: { useQuery: () => ({ data: undefined, error: null, isFetching: false }) },
      assignMember: { useMutation: mutation },
      createRole: { useMutation: mutation },
      updateRole: { useMutation: mutation },
      assignMembershipRole: { useMutation: mutation },
      revokeMembershipRole: { useMutation: mutation },
      createMemberWithPassword: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null, data: undefined }) }, resetMemberTemporaryPassword: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null, data: undefined }) }, createInvitation: { useMutation: () => ({ mutate: state.invite, isPending: false, error: null, isSuccess: false }) },
      transitionMembershipStatus: { useMutation: mutation },
    },
  } };
});

describe("TenantAdministration access", () => {
  it("shows a localized denial and omits membership-management forms when tenant administration is forbidden", () => {
    render(<TenantAdministration />);
    expect(screen.getByText("Administration access denied safely")).toBeTruthy();
    expect(screen.queryByText("Organization members & roles")).toBeNull();
    expect(screen.queryByRole("button", { name: "Create invitation link" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Create role" })).toBeNull();
  });
});

// Membership status changes and role revocation are tenant.manage operations on the server (assertTenantManager in server/db.ts).
const ROLE = "33333333-3333-4333-8333-333333333333";
const MEMBERSHIP = "44444444-4444-4444-8444-444444444444";
const ASSIGNMENT = "55555555-5555-4555-8555-555555555555";
const administrationData = {
  roles: [{ id: ROLE, code: "project_manager", name: "Project manager", productCode: "PROJECT", systemManaged: false, permissions: [] }],
  permissions: [{ code: "project.read", name: "Read project", productCode: "PROJECT" }],
  members: [{ membershipId: MEMBERSHIP, userId: 7, name: "Example Member", email: "member@example.test", status: "active", roles: [{ assignmentId: ASSIGNMENT, roleId: ROLE, roleCode: "project_manager", roleName: "Project manager", scopeType: "company", scopeName: "Company" }] }],
};
const summary = (over: Record<string, unknown> = {}) => ({ member: true, products: ["EXECUTIVE", "PROJECT"], permissions: ["tenant.manage"], scopes: [{ scopeType: "company", scopeId: null }], ...over });
const page = () => <PermissionProvider tenantId="tenant-1"><TenantAdministration /></PermissionProvider>;

describe("TenantAdministration membership and revocation controls follow tenant.manage", () => {
  beforeEach(() => {
    state.administration = { isLoading: false, error: null, data: administrationData };
    state.permission = { data: undefined, error: null, isLoading: false };
  });
  afterEach(cleanup);

  it("a company manager sees the membership status control and the role revocation button", () => {
    state.permission = { data: summary(), error: null, isLoading: false };
    render(page());
    expect(screen.getByLabelText("Select an active or suspended member")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Revoke role assignment" })).toBeTruthy();
  });

  it("a person without tenant.manage sees the members but neither control", () => {
    state.permission = { data: summary({ permissions: ["project.read"] }), error: null, isLoading: false };
    render(page());
    expect(screen.getByText("Example Member")).toBeTruthy();
    expect(screen.queryByLabelText("Select an active or suspended member")).toBeNull();
    expect(screen.queryByRole("button", { name: "Revoke role assignment" })).toBeNull();
  });

  it("while the permission answer is loading neither control is drawn", () => {
    state.permission = { data: undefined, error: null, isLoading: true };
    render(page());
    expect(screen.queryByLabelText("Select an active or suspended member")).toBeNull();
    expect(screen.queryByRole("button", { name: "Revoke role assignment" })).toBeNull();
  });

  it("when the permission lookup fails both controls stay, and the server refuses what it must", () => {
    state.permission = { data: undefined, error: new Error("network"), isLoading: false };
    render(page());
    expect(screen.getByLabelText("Select an active or suspended member")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Revoke role assignment" })).toBeTruthy();
  });
});

describe("TenantAdministration checks its forms in the page's language (D-65)", () => {
  it("its forms stop an empty submit and say so in English under the first field", () => {
    cleanup();
    render(<TenantAdministration />);
    const forms = Array.from(document.querySelectorAll<HTMLFormElement>("form")).filter(node => node.querySelector("[required]"));
    expect(forms.length).toBeGreaterThan(0);
    expectEmptySubmitRefused(forms[0], "en", vi.fn());
  });
});

describe("D-28 (G-170): an empty member list leads a manager to the invitation form", () => {
  beforeEach(() => { state.administration = { isLoading: false, error: null, data: { ...administrationData, memberships: [], members: [] } }; });
  afterEach(cleanup);

  it("a person with tenant.manage gets «Invite the first member», which puts the cursor in the invitation e-mail", () => {
    state.permission = { data: summary(), error: null, isLoading: false };
    render(page());
    const button = screen.getByRole("button", { name: "Invite the first member" });
    button.click();
    expect(document.activeElement?.id).toBe("invite-email");
  });

  it("NEGATIVE: without tenant.manage the line stays and there is no button to a form that is not there", () => {
    state.permission = { data: summary({ permissions: ["project.read"] }), error: null, isLoading: false };
    render(page());
    expect(screen.getByText("No memberships are visible in this organization.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Invite the first member" })).toBeNull();
  });
});

describe("D-75: the invitation's role is a design-system list", () => {
  beforeEach(() => { state.administration = { isLoading: false, error: null, data: administrationData }; state.permission = { data: { permissions: ["tenant.manage"] }, error: null, isLoading: false }; state.invite.mockReset(); });
  afterEach(cleanup);

  it("invites with the role chosen from the list, at company scope", () => {
    render(<TenantAdministration />);
    fireEvent.change(document.getElementById("invite-email")!, { target: { value: "new.member@example.test" } });
    fireEvent.change(document.getElementById("invite-role")!, { target: { value: ROLE } });
    fireEvent.submit(document.getElementById("invite-role")!.closest("form")!);
    expect(state.invite).toHaveBeenCalledTimes(1);
    expect(state.invite.mock.calls[0][0]).toMatchObject({ email: "new.member@example.test", roleId: ROLE, scopeType: "company" });
  });

  it("NEGATIVE: without a role nothing is sent and the role list is marked", () => {
    render(<TenantAdministration />);
    fireEvent.change(document.getElementById("invite-email")!, { target: { value: "new.member@example.test" } });
    const role = document.getElementById("invite-role")!;
    fireEvent.submit(role.closest("form")!);
    expect(state.invite).not.toHaveBeenCalled();
    expect(role.getAttribute("aria-invalid")).toBe("true");
  });

  it("D-75: on a phone the page's grid keeps one column the width of the screen and long permission names wrap (they once widened a card past 390px and clipped it)", () => {
    state.administration = { isLoading: false, error: null, data: { ...administrationData, roles: [{ ...administrationData.roles[0], permissions: [{ code: "project.design.manage", name: "Manage the drawing register, transmittals and consultant comments" }] }] } };
    render(<TenantAdministration />);
    const grid = document.querySelector(".mt-6.grid") as HTMLElement;
    expect(grid.className).toContain("grid-cols-1");
    expect(grid.className).toContain("[&>*]:min-w-0");
    const badges = Array.from(document.querySelectorAll<HTMLElement>('[title="project.design.manage"]'));
    expect(badges.length).toBeGreaterThan(0);
    // NEGATIVE: no permission badge keeps the no-wrap that forced the width
    for (const badge of badges) { expect(badge.className).toContain("whitespace-normal"); expect(badge.className).not.toMatch(/(^|\s)whitespace-nowrap(\s|$)/); }
  });
});

// Q-79 regression (main CI red since 165605f): the account-with-password hooks sat after the loading/error early returns, so the first render
// with data called more hooks than the loading render — React error #310 and the route's error screen. The page must survive loading → data.
describe("TenantAdministration survives the loading → loaded transition (hooks order)", () => {
  beforeEach(() => { state.permission = { data: summary(), error: null, isLoading: false }; });
  afterEach(cleanup);
  it("renders the loaded page after a loading render without «Rendered more hooks» (fails on the old code)", () => {
    state.administration = { isLoading: true, error: null, data: undefined };
    const view = render(page());
    state.administration = { isLoading: false, error: null, data: administrationData };
    expect(() => view.rerender(page())).not.toThrow();
    expect(screen.getByRole("button", { name: "Create invitation link" })).toBeTruthy();
  });
});
