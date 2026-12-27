/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ location: "/no-such-page", signedIn: false, member: null as boolean | null, setLocation: vi.fn() }));
vi.mock("wouter", () => ({ useLocation: () => [state.location, state.setLocation] }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: state.signedIn }) }));
vi.mock("@/hooks/useWorkspaceMember", () => ({ useWorkspaceMember: () => state.member }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => null }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false }) }));

import NotFound, { notFoundHome } from "./NotFound";

afterEach(() => { cleanup(); state.location = "/no-such-page"; state.signedIn = false; state.member = null; state.setLocation.mockClear(); });

describe("a wrong address's way home (owner, 2026-12-27: people inside the platform never see the store)", () => {
  it("sends a member of a company workspace to the workspace, wherever the wrong address was", () => {
    for (const path of ["/no-such-page", "/projects/t/p/nope", "/productz"]) expect(notFoundHome(path, true, true), path).toBe("/workspace");
  });
  it("sends a wrong platform address to the platform's home: the workspace signed in, the platform's page signed out", () => {
    expect(notFoundHome("/projects/t/p/nope", true, false)).toBe("/workspace");
    expect(notFoundHome("/levels/t/nope/x/y/z", false, null)).toBe("/dashio");
    expect(notFoundHome("/workspace/old", false, false)).toBe("/dashio");
  });
  it("keeps the store as home for any other wrong address of a visitor or a buyer", () => {
    expect(notFoundHome("/no-such-page", false, false)).toBe("/");
    expect(notFoundHome("/no-such-page", true, false)).toBe("/");
  });
  it("the page's button goes there", () => {
    state.location = "/projects/t/p/nope"; state.signedIn = true; state.member = true;
    render(<NotFound />);
    fireEvent.click(screen.getByRole("button", { name: /home/i }));
    expect(state.setLocation).toHaveBeenCalledWith("/workspace");
    expect(state.setLocation).not.toHaveBeenCalledWith("/");
  });
});
