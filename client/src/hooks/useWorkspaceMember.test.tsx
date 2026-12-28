/** @vitest-environment jsdom */
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

type Query = { data?: unknown; error?: unknown; isError?: boolean };
const state = vi.hoisted(() => ({
  auth: { user: null as null | { role: string }, loading: false, settled: true },
  tenants: {} as Query, mfa: {} as Query,
  enabled: { tenants: [] as boolean[], mfa: [] as boolean[] },
}));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => state.auth }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  tenant: { mine: { useQuery: (_: unknown, options: { enabled: boolean }) => { state.enabled.tenants.push(options.enabled); return options.enabled ? state.tenants : {}; } } },
  mfa: { status: { useQuery: (_: unknown, options: { enabled: boolean }) => { state.enabled.mfa.push(options.enabled); return options.enabled ? state.mfa : {}; } } },
} }));

import { useWorkspaceMember } from "./useWorkspaceMember";

let seen: boolean | null | undefined;
function Probe() { seen = useWorkspaceMember(); return null; }
const read = () => { render(<Probe />); return seen; };

afterEach(() => {
  cleanup(); seen = undefined;
  state.auth = { user: null, loading: false, settled: true }; state.tenants = {}; state.mfa = {}; state.enabled = { tenants: [], mfa: [] };
});

describe("useWorkspaceMember (owner, 2026-12-27: people inside the platform never see the store)", () => {
  it("is unknown until who-am-I has answered, so nothing is decided on a guess", () => {
    state.auth = { user: null, loading: true, settled: false };
    expect(read()).toBeNull();
  });
  it("is false for a signed-out visitor, who asks nothing beyond who-am-I", () => {
    expect(read()).toBe(false);
    expect(state.enabled.tenants.every(on => !on)).toBe(true);
    expect(state.enabled.mfa.every(on => !on)).toBe(true);
  });
  it("is false for the platform owner, without asking for companies", () => {
    state.auth = { user: { role: "admin" }, loading: false, settled: true };
    state.tenants = { data: [{ status: "active" }] };
    expect(read()).toBe(false);
    expect(state.enabled.tenants.every(on => !on)).toBe(true);
  });
  it("is true for a person active in a company, false for a buyer with no company, unknown while the list is on its way", () => {
    state.auth = { user: { role: "user" }, loading: false, settled: true };
    state.tenants = { data: [{ status: "active" }] };
    expect(read()).toBe(true);
    cleanup();
    state.tenants = { data: [] };
    expect(read()).toBe(false);
    cleanup();
    state.tenants = {};
    expect(read()).toBeNull();
  });
  it("reads a failed company list as «not a member», so a buyer keeps the store", () => {
    state.auth = { user: { role: "user" }, loading: false, settled: true };
    state.tenants = { error: { message: "network" }, isError: true };
    expect(read()).toBe(false);
  });
  it("asks the two-step status when the second step holds the list back: a company that requires it is the membership itself", () => {
    state.auth = { user: { role: "user" }, loading: false, settled: true };
    state.tenants = { error: { message: "PROJECT_OS_MFA_REQUIRED", data: { projectError: { code: "PROJECT_OS_MFA_REQUIRED" } } }, isError: true };
    state.mfa = { data: { companyRequired: true } };
    expect(read()).toBe(true);
    expect(state.enabled.mfa).toContain(true);
    cleanup();
    // switched on by the person themself (a buyer may do that): not a membership
    state.mfa = { data: { companyRequired: false } };
    expect(read()).toBe(false);
    cleanup();
    state.mfa = { isError: true };
    expect(read()).toBe(false);
    cleanup();
    state.mfa = {};
    expect(read()).toBeNull();
  });
});
