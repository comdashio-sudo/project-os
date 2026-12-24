// @vitest-environment jsdom
import React from "react";
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ user: null as { role: string } | null, loading: false, access: undefined as unknown, asked: [] as boolean[] }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: state.user, loading: state.loading }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { productTrials: { access: { useQuery: (_input: unknown, options: { enabled: boolean }) => { state.asked.push(options.enabled); return { data: options.enabled ? state.access : undefined, error: null }; } } } } }));
import { ClosedTry } from "./ClosedTry";

const replace = vi.fn();
beforeEach(() => { state.user = null; state.loading = false; state.access = undefined; state.asked = []; replace.mockClear(); Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, replace } }); });
afterEach(cleanup);
const show = () => render(<ClosedTry slug="invest"><p>the tool</p></ClosedTry>);

describe("the screen of a tool still closed to customers' files", () => {
  it("sends a visitor and a signed-in customer to the tool's form, and never asks about an opening for them", () => {
    show();
    expect(replace).toHaveBeenLastCalledWith("/products/invest#lead");
    cleanup(); replace.mockClear(); state.user = { role: "user" }; state.access = { experimental: true };
    show();
    expect(replace).toHaveBeenCalledWith("/products/invest#lead");
    expect(screen.queryByText("the tool")).toBeNull();
    expect(state.asked.every(asked => !asked)).toBe(true);
  });

  it("opens for the owner once the server says his code opened it, under a line that stays", () => {
    state.user = { role: "admin" };
    const view = show();
    expect(replace).not.toHaveBeenCalled(); // the server has not answered yet
    state.access = { experimental: true };
    view.rerender(<ClosedTry slug="invest"><p>the tool</p></ClosedTry>);
    expect(screen.getByText("the tool")).toBeTruthy();
    expect(screen.getByRole("note").textContent).toBe("تجريبي، لم يجتز فحص الدقة");
    expect(replace).not.toHaveBeenCalled();
  });

  it("sends the owner to the form as well when no code of his is running", () => {
    state.user = { role: "admin" }; state.access = { experimental: false };
    show();
    expect(replace).toHaveBeenCalledWith("/products/invest#lead");
  });

  it("the browser tools carry the same rule and the same words in both copies of their lock", () => {
    const lock = (name: string) => { const text = readFileSync(`client/public/tools/kit/${name}`, "utf8"); return text.slice(text.indexOf("DashioOwnLock = function")); };
    expect(lock("own-lock.js")).toBe(lock("kit.js"));
    expect(lock("kit.js")).toContain("access.experimental === true");
    expect(lock("kit.js")).toContain("تجريبي، لم يجتز فحص الدقة");
  });
});
