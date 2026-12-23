// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./Home";
import { FIELD_LANDING_KEY } from "@/lib/fieldLanding";

// Where a signed-in person with one company opens: the dashboard of their level (company, portfolio, project, warehouse — the server decides it), the field screen only
// for a site engineer who does not manage the project, and the workspace for everyone else. Names and ids are made up.
const state = vi.hoisted(() => ({
  navigate: vi.fn(),
  tenants: [] as Array<Record<string, unknown>>,
  access: undefined as undefined | { member: boolean; permissions: string[]; scopes: Array<{ scopeType: string; scopeId: string | null }> },
  entry: undefined as undefined | { level: "company" | "portfolio" | "project" | "warehouse"; projectId?: string },
  entryEnabled: [] as boolean[],
}));

vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: { name: "Test Person", email: "person@example.test", role: "user" }, loading: false, isAuthenticated: true, logout: vi.fn() }) }));
vi.mock("@/components/BrandMark", () => ({ BrandIcon: () => <span>icon</span>, BrandMark: () => <span>Dashio</span> }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false }) }));
vi.mock("@/const", async importOriginal => ({ ...(await importOriginal<typeof import("@/const")>()), startLogin: vi.fn() }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Safe error" }));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>, useLocation: () => ["/", state.navigate] }));
vi.mock("@/components/MfaGate", () => ({ MfaGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    levelReads: { entry: { useQuery: (_input: unknown, options: { enabled?: boolean }) => { state.entryEnabled.push(Boolean(options?.enabled)); return { data: options?.enabled ? state.entry : undefined }; } } },
    accessSummary: { mine: { useQuery: () => ({ data: state.access, isSuccess: Boolean(state.access), isError: false }) } },
    tenant: { mine: { useQuery: () => ({ data: state.tenants, isLoading: false, isSuccess: true, isError: false, refetch: vi.fn() }) } },
    selfService: { plans: { useQuery: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn(), isFetching: false }) }, signup: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) } },
  },
}));

const company = (tenantId: string) => ({ tenantId, status: "active", legalName: "Example Company", slug: tenantId, products: [], permissions: [], plan: null, planCode: null, seats: 1, roles: [] });
const manager = { member: true, permissions: ["project.read", "project.manage", "project.pmc.update"], scopes: [{ scopeType: "project", scopeId: "p1" }] };
const engineer = { member: true, permissions: ["project.read", "project.pmc.update"], scopes: [{ scopeType: "project", scopeId: "p1" }] };

beforeEach(() => { window.sessionStorage.clear(); state.navigate.mockClear(); state.entryEnabled = []; state.tenants = [company("t1")]; state.access = undefined; state.entry = undefined; });
afterEach(() => cleanup());

describe("Home: where a signed-in person opens", () => {
  it("a project manager with one project opens on the dashboard of that project, not on the progress update", () => {
    state.access = manager;
    state.entry = { level: "project", projectId: "p1" };
    render(<Home />);
    expect(state.navigate).toHaveBeenCalledTimes(1);
    expect(state.navigate).toHaveBeenCalledWith("/levels/t1/projects/p1");
  });

  it("a company-level person opens on the company dashboard", () => {
    state.access = { member: true, permissions: ["executive.read"], scopes: [{ scopeType: "company", scopeId: null }] };
    state.entry = { level: "company" };
    render(<Home />);
    expect(state.navigate).toHaveBeenCalledWith("/levels/t1/company");
  });

  it("a site engineer who does not manage the project still opens on the progress update, and the level is not even asked", () => {
    state.access = engineer;
    state.entry = { level: "project", projectId: "p1" };
    render(<Home />);
    expect(state.navigate).toHaveBeenCalledWith("/m/t1/p1/progress");
    expect(state.entryEnabled.every(enabled => !enabled)).toBe(true);
  });

  it("a person with no level stays on the workspace", () => {
    state.access = manager;
    state.entry = undefined;
    render(<Home />);
    expect(state.navigate).not.toHaveBeenCalled();
  });

  it("two companies: no automatic choice, the workspace lists them", () => {
    state.tenants = [company("t1"), company("t2")];
    state.access = manager;
    state.entry = { level: "project", projectId: "p1" };
    render(<Home />);
    expect(state.navigate).not.toHaveBeenCalled();
  });

  it("only once per browser session, so the workspace link keeps working", () => {
    state.access = manager;
    state.entry = { level: "project", projectId: "p1" };
    window.sessionStorage.setItem(FIELD_LANDING_KEY, "1");
    render(<Home />);
    expect(state.navigate).not.toHaveBeenCalled();
  });
});
