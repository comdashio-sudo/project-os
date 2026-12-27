/** @vitest-environment jsdom */
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ member: null as boolean | null, navigate: vi.fn() }));
vi.mock("@/hooks/useWorkspaceMember", () => ({ useWorkspaceMember: () => state.member }));
vi.mock("wouter", () => ({ useLocation: () => ["/", state.navigate] }));

import { MembersToWorkspace } from "./MembersToWorkspace";

afterEach(() => { cleanup(); state.member = null; state.navigate.mockClear(); });

describe("the site's root for people inside the platform (owner, 2026-12-27: «لا اريد للي داخل المنصة ان يروا المتجر ابداً»)", () => {
  it("sends a member of a company workspace to /workspace, replacing the root so «back» does not return to the store", () => {
    state.member = true;
    render(<MembersToWorkspace />);
    expect(state.navigate).toHaveBeenCalledWith("/workspace", { replace: true });
  });
  it("leaves the store to a visitor, a buyer and the platform owner, and decides nothing while membership is unknown", () => {
    for (const member of [false, null]) {
      state.member = member;
      render(<MembersToWorkspace />);
      cleanup();
    }
    expect(state.navigate).not.toHaveBeenCalled();
  });
  it("draws nothing, so the store's first paint is untouched", () => {
    state.member = true;
    const { container } = render(<MembersToWorkspace />);
    expect(container.innerHTML).toBe("");
  });
});
