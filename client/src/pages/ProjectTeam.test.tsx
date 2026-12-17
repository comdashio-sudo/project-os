// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Q-12 (c): the project team page. Fabricated names only.
const h = vi.hoisted(() => ({ changeRole: vi.fn(), me: 99, cancel: vi.fn(), invitationExtra: {} as Record<string, unknown>, canManage: true, invite: vi.fn(), result: undefined as unknown, language: "en" as "en" | "ar", make: vi.fn(), made: undefined as unknown, makeError: null as unknown, reset: vi.fn(), resetData: undefined as unknown, pendingPassword: false, resend: vi.fn(), resent: undefined as unknown }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: h.language === "ar", language: h.language, isRtl: h.language === "ar", setLanguage: vi.fn() }) }));
vi.mock("@/lib/permissions", () => ({ WriteGate: ({ children, permission }: { children: React.ReactNode; permission: string }) => (permission === "project.team.invite" && !h.canManage ? null : <>{children}</>), useCan: () => h.canManage }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: h.me } }) }));
vi.mock("wouter", () => ({ useParams: () => ({ tenantId: "t1", projectId: "p1" }), Link: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => <a href={href} className={className}>{children}</a> }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ projects: { team: { invitations: { invalidate: vi.fn() }, list: { invalidate: vi.fn() } } } }),
    projects: { team: {
      invitableRoles: { useQuery: () => ({ isSuccess: true, data: [{ id: "r1", code: "SITE_ENGINEER", name: "Site Engineer", scope: "project" }, { id: "r2", code: "QC_CUSTOM", name: "QC engineer", scope: "project" }, { id: "r3", code: "PLANNING_ENGINEER", name: "Planning Engineer", scope: "company" }] }) },
      list: { useQuery: () => ({ isSuccess: true, data: [{ membershipId: "m1", userId: 1, status: "active", name: "Site Engineer A", email: "a@example.test", mustSetPassword: h.pendingPassword, lastSignedIn: null, roles: [{ assignmentId: "a1", roleId: "r1", code: "SITE_ENGINEER", name: "Site Engineer", scope: "project" }] }], refetch: vi.fn() }) },
      changeRole: { useMutation: (options?: { onSuccess?: () => void }) => ({ mutate: (input: unknown) => { h.changeRole(input); options?.onSuccess?.(); }, isPending: false, error: null, reset: vi.fn() }) },
      invitations: { useQuery: () => ({ isSuccess: true, data: [{ id: "i1", email: "b@example.test", roleCode: "QC_CUSTOM", roleName: "QC engineer", expiresAt: new Date("2026-11-19T00:00:00Z"), ...h.invitationExtra }] }) },
    } },
    tenant: {
      administration: { useQuery: () => ({ isSuccess: true, data: { roles: [{ id: "r1", name: "Site engineer" }, { id: "r2", name: "QC engineer" }] } }) },
      createInvitation: { useMutation: () => ({ mutate: h.invite, isPending: false, error: null, data: h.result }) },
      revokeInvitation: { useMutation: () => ({ mutate: h.cancel, isPending: false, error: null }) },
      resendInvitation: { useMutation: () => ({ mutate: h.resend, isPending: false, error: null, data: h.resent }) },
      createMemberWithPassword: { useMutation: (options?: { onSuccess?: (result: unknown) => void }) => ({ mutate: (input: unknown) => { h.make(input); if (h.made) options?.onSuccess?.(h.made); }, isPending: false, error: h.makeError }) },
      resetMemberTemporaryPassword: { useMutation: (options?: { onSuccess?: (result: unknown) => void }) => ({ mutate: (input: unknown) => { h.reset(input); if (h.resetData) options?.onSuccess?.(h.resetData); }, isPending: false, error: null }) },
      transitionMembershipStatus: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) },
    },
  },
}));

import ProjectTeam from "./ProjectTeam";

beforeAll(() => {
  // Radix Select uses pointer and scroll APIs jsdom lacks
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false);
  Element.prototype.setPointerCapture = Element.prototype.setPointerCapture ?? (() => undefined);
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture ?? (() => undefined);
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => undefined);
  globalThis.ResizeObserver = globalThis.ResizeObserver ?? class { observe() {} unobserve() {} disconnect() {} };
});
beforeEach(() => { h.changeRole.mockReset(); h.me = 99; h.canManage = true; h.invite.mockReset(); h.result = undefined; h.language = "en"; h.make.mockReset(); h.made = undefined; h.makeError = null; h.reset.mockReset(); h.resetData = undefined; h.pendingPassword = false; });
afterEach(() => cleanup());

describe("ProjectTeam", () => {
  it("owner's order 15-12: the company manager changes a member's role in one step, to any role (the member's current one is not offered)", async () => {
    render(<ProjectTeam />);
    expect(screen.getByText(/Several people may hold the same role/)).toBeTruthy();
    fireEvent.click(document.querySelector('[data-change-role="a1"]') as HTMLElement);
    const form = document.querySelector('[data-role-change-form="a1"]') as HTMLElement;
    await act(async () => { fireEvent.keyDown(within(form).getByRole("combobox"), { key: "ArrowDown" }); });
    expect(screen.queryByRole("option", { name: "Site Engineer" })).toBeNull();
    await act(async () => { fireEvent.click(await screen.findByRole("option", { name: /Planning Engineer/ })); });
    fireEvent.click(within(form).getByRole("button", { name: "Save role" }));
    expect(h.changeRole).toHaveBeenCalledWith({ tenantId: "t1", projectId: "p1", assignmentId: "a1", roleId: "r3" });
    expect(document.querySelector('[data-role-change-form="a1"]')).toBeNull();
  });
  it("owner's order 15-12: no «Change role» on one's own row, nor for someone who may not manage roles", () => {
    h.me = 1;
    render(<ProjectTeam />);
    expect(document.querySelector("[data-change-role]")).toBeNull();
    cleanup(); h.me = 99; h.canManage = false;
    render(<ProjectTeam />);
    expect(document.querySelector("[data-change-role]")).toBeNull();
  });

  it("Q-80 (3): a manager sees «Permissions» on each active member; someone who may not manage members does not", () => {
    render(<ProjectTeam />);
    expect(document.querySelector('[data-open-permissions="m1"]')).not.toBeNull();
    cleanup();
    h.canManage = false;
    render(<ProjectTeam />);
    expect(document.querySelector("[data-open-permissions]")).toBeNull();
  });

  it("lists the members with their roles and the invitations waiting for this project", () => {
    render(<ProjectTeam />);
    expect(screen.getByTestId("team-members").textContent).toContain("Site Engineer A");
    expect(screen.getByTestId("team-members").textContent).toContain("Site Engineer");
    expect(screen.getByTestId("team-invitations").textContent).toContain("b@example.test");
    expect(screen.getByTestId("team-invitations").textContent).toContain("QC engineer");
  });

  it("when no e-mail was sent, the link is shown to send by hand; when it was, it says so", () => {
    h.result = { emailed: false, inviteToken: "tok-123" };
    render(<ProjectTeam />);
    expect(screen.getByText(/No e-mail was sent/).parentElement?.textContent).toContain("/invite/accept?token=tok-123");
    cleanup();
    h.result = { emailed: true, inviteToken: "tok-456" };
    render(<ProjectTeam />);
    expect(screen.getByText("The invitation was e-mailed.")).toBeTruthy();
  });

  const choose = async (name: string) => {
    await act(async () => { fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" }); });
    await act(async () => { fireEvent.click(await screen.findByRole("option", { name })); });
  };
  const send = (email: string) => { fireEvent.change(document.querySelector('input[type="email"]')!, { target: { value: email } }); fireEvent.submit(document.querySelector("form")!); };

  it("Q-58 (3): the roles in Arabic in two groups — «لهذا المشروع» and «على مستوى الشركة» (the planning engineer); the company role is invited for the company", async () => {
    h.language = "ar";
    render(<ProjectTeam />);
    await act(async () => { fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" }); });
    await screen.findByRole("option", { name: "مهندس التخطيط" });
    const groups = Array.from(document.querySelectorAll("[data-select-group]")).map(group => [group.getAttribute("data-select-group"), Array.from(group.querySelectorAll('[role="option"]')).map(option => option.textContent)]);
    // a role the platform names is shown in Arabic; a company's own role keeps its name
    expect(groups).toEqual([["لهذا المشروع", ["مهندس الموقع", "QC engineer"]], ["على مستوى الشركة", ["مهندس التخطيط"]]]);
    await act(async () => { fireEvent.click(screen.getByRole("option", { name: "مهندس التخطيط" })); });
    expect(document.querySelector("[data-company-scope]")?.textContent).toContain("للشركة كلها");
    expect(screen.getByText(/لا يمنح قراءة المشروع/)).toBeTruthy();
    send("planner@q58.example.test");
    expect(h.invite).toHaveBeenCalledWith({ tenantId: "t1", email: "planner@q58.example.test", roleId: "r3", scopeType: "company" });
  });

  it("Q-58 (3): the members' roles and the waiting invitations are named in the reader's language too (a company's own role keeps its name)", () => {
    h.language = "ar";
    render(<ProjectTeam />);
    expect(within(screen.getByTestId("team-members")).getByText("مهندس الموقع")).toBeTruthy(); // the badge, not the stored English name
    expect(within(screen.getByTestId("team-members")).queryByText("Site Engineer")).toBeNull();
    expect(screen.getByTestId("team-invitations").textContent).toContain("QC engineer");
  });

  it("Q-58 (3): a project role is still invited onto this project only", async () => {
    render(<ProjectTeam />);
    await choose("Site Engineer");
    expect(document.querySelector("[data-company-scope]")).toBeNull();
    send("site@q58.example.test");
    expect(h.invite).toHaveBeenCalledWith({ tenantId: "t1", email: "site@q58.example.test", roleId: "r1", scopeType: "project", scopeId: "p1" });
  });

  it("Q-58 (3): with no e-mail sent, the link has a clear «Copy» button and says to send it on WhatsApp", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    h.result = { emailed: false, inviteToken: "tok-789" };
    render(<ProjectTeam />);
    const box = document.querySelector("[data-invite-link]")!;
    expect(box.textContent).toContain("WhatsApp");
    await act(async () => { fireEvent.click(within(box as HTMLElement).getByRole("button", { name: "Copy the link" })); });
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("/invite/accept?token=tok-789"));
    expect(within(box as HTMLElement).getByRole("button", { name: "Link copied" })).toBeTruthy();
  });

  it("a person without project.team.invite sees the team but no invitation form", () => {
    h.canManage = false;
    render(<ProjectTeam />);
    expect(screen.queryByRole("button", { name: "Send the invitation" })).toBeNull();
    expect(screen.getByTestId("team-members")).toBeTruthy();
  });

  it("Q-79: «create the account now with a password» makes the member with the same role and scope as the invitation would, and shows the password once with Copy", async () => {
    h.made = { email: "site@q79.example.test", temporaryPassword: "Kf7m-Qx2P-vN8c-Rt4w", accountExisted: false, passwordIssued: true };
    render(<ProjectTeam />);
    await choose("Site Engineer");
    fireEvent.change(document.querySelector('input[type="email"]')!, { target: { value: "site@q79.example.test" } });
    await act(async () => { fireEvent.click(document.querySelector("[data-create-with-password]")!); });
    expect(h.make).toHaveBeenCalledWith({ tenantId: "t1", email: "site@q79.example.test", roleId: "r1", scopeType: "project", scopeId: "p1" });
    expect(h.invite).not.toHaveBeenCalled();
    expect(document.querySelector("[data-temporary-password-value]")?.textContent).toBe("Kf7m-Qx2P-vN8c-Rt4w");
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy a ready message to send" })).toBeTruthy();
    // closing it removes the password from the screen
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Close" })); });
    expect(document.querySelector("[data-temporary-password]")).toBeNull();
    expect(document.body.textContent).not.toContain("Kf7m-Qx2P-vN8c-Rt4w");
  });

  it("Q-79: NEGATIVE: with no role chosen the button is off; an account that already had its own password says so and shows no password; a refusal is said in words, not as a success", async () => {
    render(<ProjectTeam />);
    expect((document.querySelector("[data-create-with-password]") as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    h.made = { email: "known@q79.example.test", temporaryPassword: null, accountExisted: true, passwordIssued: false, invitation: { inviteToken: "tok-known", emailed: false } };
    render(<ProjectTeam />);
    await choose("Site Engineer");
    fireEvent.change(document.querySelector('input[type="email"]')!, { target: { value: "known@q79.example.test" } });
    await act(async () => { fireEvent.click(document.querySelector("[data-create-with-password]")!); });
    expect(document.querySelector("[data-account-existed]")?.textContent).toContain("password was not changed");
    expect(document.querySelector("[data-invitation-link]")?.textContent).toContain("/invite/accept?token=tok-known");
    expect(document.querySelector("[data-temporary-password]")).toBeNull();
    cleanup();
    h.made = undefined; h.makeError = { message: "PROJECT_OS_ADMIN_USER_CREATION_NOT_CONFIGURED", data: { projectError: { code: "PROJECT_OS_ADMIN_USER_CREATION_NOT_CONFIGURED", messages: { ar: "x", en: "Creating an account with a password is not switched on yet", ur: "x" } } } };
    render(<ProjectTeam />);
    expect(document.querySelector("[data-form-server-error]")?.textContent).toContain("not switched on yet");
  });

  it("Q-79: an invitation whose e-mail was not sent says so and offers the account with a password instead, for the address just invited", async () => {
    h.result = { emailed: false, inviteToken: "tok-9", email: "later@q79.example.test" };
    h.made = { email: "later@q79.example.test", temporaryPassword: "Zz9y-Xx8W-vV7u-Tt6s", accountExisted: false, passwordIssued: true };
    render(<ProjectTeam />);
    await choose("Site Engineer");
    await act(async () => { fireEvent.click(document.querySelector("[data-create-instead]")!); });
    expect(h.make).toHaveBeenCalledWith({ tenantId: "t1", email: "later@q79.example.test", roleId: "r1", scopeType: "project", scopeId: "p1" });
    expect(document.querySelector("[data-temporary-password-value]")?.textContent).toBe("Zz9y-Xx8W-vV7u-Tt6s");
  });

  it("Q-79: the team shows who is still on a temporary password; the manager issues a new one only for those", async () => {
    render(<ProjectTeam />);
    expect(within(screen.getByTestId("team-members")).getByText("Active")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "New temporary password" })).toBeNull();
    cleanup();
    h.pendingPassword = true; h.resetData = { email: "a@example.test", temporaryPassword: "Aa2b-Cc3D-eE4f-Gg5h" };
    render(<ProjectTeam />);
    expect(within(screen.getByTestId("team-members")).getByText("Temporary password, not signed in yet")).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "New temporary password" })); });
    expect(h.reset).toHaveBeenCalledWith({ tenantId: "t1", membershipId: "m1" });
    expect(document.querySelector("[data-temporary-password-value]")?.textContent).toBe("Aa2b-Cc3D-eE4f-Gg5h");
  });

  it("owner's order 09-12 (Q-85): a pending invitation names its scope, an expired one says so, and «Cancel the invitation» asks first, then names THAT invitation to the server", async () => {
    h.cancel.mockClear(); h.resent = undefined; h.invitationExtra = { expired: true, scopeType: "company" };
    render(<ProjectTeam />);
    expect(document.querySelector("[data-invitation-scope]")?.getAttribute("data-invitation-scope")).toBe("company");
    expect(document.querySelector("[data-invitation-expired]")).not.toBeNull();
    fireEvent.click(document.querySelector<HTMLElement>("[data-cancel-invitation]")!);
    expect(h.cancel).not.toHaveBeenCalled(); // NEGATIVE: one click cancels nothing
    fireEvent.click(document.querySelector<HTMLElement>("[data-cancel-invitation-confirm]")!);
    expect(h.cancel).toHaveBeenCalledWith({ tenantId: "t1", invitationId: "i1" });
    cleanup(); h.invitationExtra = {}; render(<ProjectTeam />);
    expect(document.querySelector("[data-invitation-scope]")?.getAttribute("data-invitation-scope")).toBe("project");
    expect(document.querySelector("[data-invitation-expired]")).toBeNull(); // NEGATIVE: a live invitation is not called expired
  });
  it("a pending invitation has «Resend the invitation»; it asks the server for THAT invitation; with no mail sent the NEW link can be copied", async () => {
    h.resent = undefined; h.resend.mockClear();
    render(<ProjectTeam />);
    fireEvent.click(screen.getByRole("button", { name: "Resend the invitation" }));
    expect(h.resend).toHaveBeenCalledWith({ tenantId: "t1", invitationId: "i1" });
    cleanup(); h.resent = { invitationId: "i1", email: "b@example.test", expiresAt: new Date("2026-12-20T00:00:00Z"), inviteToken: "T".repeat(43), emailed: false, emailOutcome: "failed", emailFailure: { stage: "sender", code: "EENVELOPE", responseCode: 550 } };
    render(<ProjectTeam />);
    expect(document.querySelector("[data-resend-link]")?.textContent).toContain("T".repeat(43));
    // owner's report 15-12: the reason and what fixes it, beside the link
    expect(document.querySelector("[data-mail-failure]")?.getAttribute("data-mail-failure")).toBe("sender");
    expect(document.querySelector("[data-mail-failure]")?.textContent).toContain("EMAIL_FROM");
    expect(document.querySelector("[data-mail-failure]")?.textContent).toContain("EENVELOPE 550");
    const clipboard = vi.fn().mockResolvedValue(undefined);
    const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: clipboard } });
    try {
      const fallback = within(document.querySelector<HTMLElement>("[data-resend-link]")!);
      await act(async () => { fireEvent.click(fallback.getByRole("button", { name: /copy/i })); });
      expect(clipboard).toHaveBeenCalledWith(`${window.location.origin}/invite/accept?token=${"T".repeat(43)}`);
      expect(fallback.getByRole("button", { name: /copied/i })).toBeTruthy();
    } finally {
      if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
      else Reflect.deleteProperty(navigator, "clipboard");
    }
    cleanup(); h.resent = { invitationId: "i1", email: "b@example.test", expiresAt: new Date("2026-12-20T00:00:00Z"), inviteToken: "T".repeat(43), emailed: true, emailOutcome: "sent" };
    render(<ProjectTeam />);
    expect(document.querySelector("[data-resend-done]")?.textContent).toContain("previous link no longer works");
    expect(document.querySelector("[data-resend-link]")).toBeNull();
    h.resent = undefined;
  });
});
