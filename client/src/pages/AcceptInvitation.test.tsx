/** @vitest-environment jsdom */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ me: { data: { email: "member@example.test" }, isLoading: false, error: null, isFetching: false, refetch: () => undefined } as { data: { email: string } | null; isLoading: boolean; error: unknown; isFetching: boolean; refetch: () => unknown }, isArabic: false, error: null as unknown, success: false, variables: undefined as unknown, mutate: (() => undefined) as (input: unknown) => void }));

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: state.isArabic, language: (state.isArabic) ? "ar" : "en", isRtl: state.isArabic }) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Localized error" }));
vi.mock("@/lib/trpc", () => ({ trpc: { auth: { me: { useQuery: () => state.me } }, tenant: { acceptInvitation: { useMutation: () => ({ mutate: (input: unknown) => state.mutate(input), isPending: false, error: state.error, isSuccess: state.success, variables: state.variables }) } } } }));
vi.mock("wouter", () => ({ Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>, useSearch: () => "?token=abcdefghijklmnopqrstuvwxyz1234567890" }));

import AcceptInvitation from "./AcceptInvitation";

describe("accept invitation page", () => {
  it("renders the token-based acceptance flow and localized outcomes", () => {
    let markup = renderToStaticMarkup(<AcceptInvitation />);
    expect(markup).toContain("Accept organization invitation");
    expect(markup).toContain("Accept invitation</button>");
    expect(markup).not.toContain("abcdefghijklmnopqrstuvwxyz1234567890"); // the link brings the code: nobody pastes it

    state.error = {};
    markup = renderToStaticMarkup(<AcceptInvitation />);
    expect(markup).toContain("Localized error");

    state.error = null;
    state.success = true;
    state.isArabic = true;
    markup = renderToStaticMarkup(<AcceptInvitation />);
    expect(markup).toContain("قبول دعوة الشركة");
    expect(markup).toContain("تم قبول الدعوة وتفعيل عضويتك بنجاح.");
    state.success = false;
    state.isArabic = false;
  });

  it("D-28 (G-172): a failure that sending again can fix offers «Try again» with the same token; an expired or wrong token does not", () => {
    const sent: unknown[] = []; state.mutate = input => { sent.push(input); };
    state.error = { message: "PROJECT_OS_INTERNAL", data: { code: "INTERNAL_SERVER_ERROR" } }; state.variables = { inviteToken: "abcdefghijklmnopqrstuvwxyz1234567890" };
    render(<AcceptInvitation />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(sent).toEqual([{ inviteToken: "abcdefghijklmnopqrstuvwxyz1234567890" }]);
    cleanup();
    state.error = { message: "PROJECT_OS_INVITATION_EXPIRED", data: { code: "BAD_REQUEST" } };
    render(<AcceptInvitation />);
    expect(screen.getByRole("alert").textContent).toContain("Localized error");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    cleanup(); state.error = null; state.variables = undefined;
  });

  it("#192: a refusal about the invitation sits under the code field with the focus there and the typed code kept; a server failure keeps the retry state", () => {
    state.variables = undefined;
    state.error = { data: { code: "BAD_REQUEST", projectError: { code: "PROJECT_OS_INVITATION_EXPIRED" } } };
    render(<AcceptInvitation />);
    const input = document.getElementById("invite-token") as HTMLInputElement;
    expect(document.getElementById("invite-token-error")?.textContent).toBe("Localized error");
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("abcdefghijklmnopqrstuvwxyz1234567890");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    cleanup();
    state.error = null;
  });

  it("signed out: the link leads to sign-in and back to this page with the code, and no code field is shown; signed in: one button, the signed-in address is named", () => {
    state.me = { ...state.me, data: null, isLoading: false, error: null };
    state.isArabic = true;
    let markup = renderToStaticMarkup(<AcceptInvitation />);
    expect(markup).toContain("الخطوة الأولى: سجّل الدخول");
    expect(markup).toContain("رمز دخول (OTP)");
    expect(markup).toContain(`href="/login?next=${encodeURIComponent("/invite/accept?token=abcdefghijklmnopqrstuvwxyz1234567890")}"`);
    expect(markup).not.toContain("id=\"invite-token\"");
    expect(markup).not.toContain("يلزم تسجيل الدخول");
    state.me = { ...state.me, data: { email: "member@example.test" }, isLoading: false, error: null };
    markup = renderToStaticMarkup(<AcceptInvitation />);
    expect(markup).toContain("member@example.test");
    expect(markup).toContain("قبول الدعوة</button>");
    expect(markup).not.toContain("id=\"invite-token\"");
    state.me = { ...state.me, data: { email: "member@example.test" }, isLoading: false, error: null };
    state.isArabic = false;
  });

  it("while the session is being checked nothing is offered yet", () => {
    state.me = { ...state.me, data: null, isLoading: true, error: null };
    const markup = renderToStaticMarkup(<AcceptInvitation />);
    expect(markup).toContain("Checking your session");
    expect(markup).not.toContain("Accept invitation</button>");
    expect(markup).not.toContain("Sign in</a>");
    state.me = { ...state.me, data: { email: "member@example.test" }, isLoading: false, error: null };
  });

  it("a session check that failed is not shown as signed out: it offers «Try again», and nothing to accept", () => {
    let retried = 0; state.me = { ...state.me, data: null, isLoading: false, error: { message: "network", data: { code: "INTERNAL_SERVER_ERROR" } }, refetch: () => { retried += 1; } };
    render(<AcceptInvitation />);
    expect(screen.queryByRole("button", { name: "Accept invitation" })).toBeNull();
    expect(screen.queryByText("Sign in")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retried).toBe(1);
    cleanup(); state.me = { ...state.me, data: { email: "member@example.test" }, error: null, refetch: () => undefined };
  });
});
