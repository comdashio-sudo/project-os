/** @vitest-environment jsdom */
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionProvider } from "@/lib/permissions";
import TenantAdministration from "./TenantAdministration";

const state = vi.hoisted(() => ({
  administration: { isLoading: false, error: { message: "forbidden" } as unknown, data: undefined as unknown },
  permission: { data: undefined as unknown, error: null as unknown, isLoading: false },
  invite: vi.fn(),
  inviteOptions: {} as { onMutate?: () => void; onSuccess?: (result: unknown) => void },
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
      createMemberWithPassword: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null, data: undefined }) }, resetMemberTemporaryPassword: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null, data: undefined }) }, createInvitation: { useMutation: (options: typeof state.inviteOptions) => { state.inviteOptions = options; return { mutate: (input: unknown) => { options.onMutate?.(); state.invite(input); }, isPending: false, error: null, isSuccess: false }; } },
      transitionMembershipStatus: { useMutation: mutation },
    },
  } };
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


// #644: the company screen's invitation says whether its mail went out and why not, and gives the acceptance link to send by hand only when it did not
const TOKEN = "T".repeat(43);
const submitInvite = () => {
  fireEvent.change(document.getElementById("invite-email")!, { target: { value: "new@example.test" } });
  fireEvent.change(document.getElementById("invite-role")!, { target: { value: ROLE } });
  fireEvent.submit(document.getElementById("invite-email")!.closest("form")!);
};

describe("TenantAdministration invitation outcome (#644)", () => {
  beforeEach(() => {
    state.administration = { isLoading: false, error: null, data: administrationData };
    state.permission = { data: summary(), error: null, isLoading: false };
    state.invite.mockReset();
  });
  afterEach(cleanup);

  it("POSITIVE: a mail that was not sent is said, with its reason, and the acceptance link and a copy button of at least 44px are shown", () => {
    render(page());
    submitInvite();
    expect(state.invite).toHaveBeenCalledWith(expect.objectContaining({ tenantId: "tenant-1", email: "new@example.test", roleId: ROLE, scopeType: "company" }));
    act(() => state.inviteOptions.onSuccess?.({ inviteToken: TOKEN, emailed: false, emailOutcome: "failed", emailFailure: { stage: "auth", code: "EAUTH", responseCode: 535 } }));
    const box = document.querySelector("[data-invite-not-sent]")!;
    expect(box.textContent).toContain("no e-mail was sent");
    expect(box.querySelector("[data-mail-failure='auth']")?.textContent).toContain("SMTP_USER");
    expect(box.querySelector("[data-invite-accept-link]")?.textContent).toBe(`${window.location.origin}/invite/accept?token=${TOKEN}`);
    const copy = screen.getByRole("button", { name: "Copy the link" });
    expect(copy.className).toContain("min-h-11");
    expect(document.querySelector("[data-invite-sent]")).toBeNull();
  });

  it("POSITIVE: a mail that went out says so, and no link is laid on the screen", () => {
    render(page());
    submitInvite();
    act(() => state.inviteOptions.onSuccess?.({ inviteToken: TOKEN, emailed: true, emailOutcome: "sent", emailFailure: null }));
    expect(document.querySelector("[data-invite-sent]")?.textContent).toContain("e-mailed to the invitee");
    expect(document.querySelector("[data-invite-accept-link]")).toBeNull();
    expect(document.body.textContent).not.toContain(TOKEN);
  });

  it("NEGATIVE: a new invitation clears the previous one's link at once, before the server answers", () => {
    render(page());
    submitInvite();
    act(() => state.inviteOptions.onSuccess?.({ inviteToken: TOKEN, emailed: false, emailOutcome: "disabled", emailFailure: null }));
    expect(document.querySelector("[data-invite-accept-link]")).toBeTruthy();
    act(() => submitInvite());
    expect(document.querySelector("[data-invite-accept-link]")).toBeNull();
    expect(document.body.textContent).not.toContain(TOKEN);
  });
});
