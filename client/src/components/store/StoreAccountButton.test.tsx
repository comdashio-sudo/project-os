// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = { authenticated: false, loading: false, settled: false };
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: state.authenticated, loading: state.loading, settled: state.settled }) }));
vi.mock("@/const", () => ({ startLogin: vi.fn() }));
vi.mock("@/components/ds", () => ({ Button: ({ variant: _variant, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string }) => <button type="button" {...props} /> }));
import { StoreAccountButton } from "./StoreAccountButton";

const mount = () => render(<StoreAccountButton myWorkspace="مساحة عملي" signIn="تسجيل الدخول" />);
const visible = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLElement>("a, button, span.sl-btn")).filter(el => el.style.visibility !== "hidden" && el.getAttribute("aria-hidden") !== "true");

// live check 2026-12-24: the product page painted «تسجيل الدخول» and then «مساحة عملي» for a signed-in visitor, because the copy drawn at build time cannot
// know who is signed in; the store page showed the other one. Coordinator, 2026-12-24: keep the button empty until the state is known, its space reserved.
describe("the store header's account button", () => {
  beforeEach(() => { cleanup(); state.authenticated = false; state.loading = false; state.settled = false; });
  it("in the copy drawn at build time, and until the sign-in state is answered, shows no label to the eye and no button to press", () => {
    for (const loading of [false, true]) {
      state.loading = loading;
      const { container, unmount } = mount();
      expect(container.querySelector('[data-cta="account-loading"]')).toBeTruthy();
      expect(container.querySelector('[data-cta="my-workspace"], [data-cta="sign-in"]')).toBeNull();
      expect(visible(container)).toHaveLength(0);
      unmount();
    }
  });
  it("reserves the room of both labels in every state, so the header beside it does not move when the label appears", () => {
    for (const [settled, authenticated] of [[false, false], [true, true], [true, false]] as const) {
      state.settled = settled; state.authenticated = authenticated;
      const { container, unmount } = mount();
      const slot = container.firstElementChild as HTMLElement;
      expect(slot.style.display).toBe("inline-grid");
      expect(Array.from(slot.children).map(child => child.textContent).sort()).toEqual(["تسجيل الدخول", "مساحة عملي"]);
      expect(Array.from(slot.children).every(child => (child as HTMLElement).style.gridArea === "1 / 1")).toBe(true);
      unmount();
    }
  });
  it("then shows the one label that is true: the workspace for a signed-in person, sign in for a visitor", () => {
    state.settled = true; state.authenticated = true;
    const signedIn = mount();
    expect(signedIn.container.querySelector('[data-cta="my-workspace"]')?.getAttribute("href")).toBe("/workspace");
    expect(signedIn.container.querySelector('[data-cta="sign-in"]')).toBeNull();
    expect(visible(signedIn.container).map(el => el.textContent)).toEqual(["مساحة عملي"]);
    signedIn.unmount();
    state.authenticated = false;
    const visitor = mount();
    expect(visitor.container.querySelector('[data-cta="sign-in"]')?.textContent).toBe("تسجيل الدخول");
    expect(visible(visitor.container).map(el => el.textContent)).toEqual(["تسجيل الدخول"]);
  });
});
