// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = { authenticated: false, loading: true };
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: state.authenticated, loading: state.loading }) }));
vi.mock("@/const", () => ({ startLogin: vi.fn() }));
vi.mock("@/components/ds", () => ({ Button: ({ variant: _variant, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string }) => <button type="button" {...props} /> }));
import { StoreAccountButton } from "./StoreAccountButton";

// live check 2026-12-24: the product page painted «تسجيل الدخول» and then «مساحة عملي» for the same signed-in visitor; the store page showed the other one
describe("the store header's account button", () => {
  beforeEach(() => { cleanup(); state.authenticated = false; state.loading = true; });
  it("while the sign-in state loads, keeps its place and shows neither label to the eye", () => {
    const { container } = render(<StoreAccountButton myWorkspace="مساحة عملي" signIn="تسجيل الدخول" />);
    const holder = container.querySelector('[data-cta="account-loading"]') as HTMLElement;
    expect(holder.getAttribute("aria-hidden")).toBe("true");
    expect(holder.style.visibility).toBe("hidden");
    expect(container.querySelector('[data-cta="my-workspace"], [data-cta="sign-in"]')).toBeNull();
  });
  it("then shows the one label that is true: the workspace for a signed-in person, sign in for a visitor", () => {
    state.loading = false; state.authenticated = true;
    const signedIn = render(<StoreAccountButton myWorkspace="مساحة عملي" signIn="تسجيل الدخول" />);
    expect(signedIn.container.querySelector('[data-cta="my-workspace"]')?.getAttribute("href")).toBe("/workspace");
    expect(signedIn.container.querySelector('[data-cta="sign-in"]')).toBeNull();
    signedIn.unmount();
    state.authenticated = false;
    const visitor = render(<StoreAccountButton myWorkspace="مساحة عملي" signIn="تسجيل الدخول" />);
    expect(visitor.container.querySelector('[data-cta="sign-in"]')?.textContent).toBe("تسجيل الدخول");
    expect(visitor.container.querySelector('[data-cta="my-workspace"]')).toBeNull();
  });
});
