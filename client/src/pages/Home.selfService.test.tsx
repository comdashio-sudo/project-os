// @vitest-environment jsdom
import React from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "./Home";
import { TYPING_TEST } from "@/test/typing";

const state = vi.hoisted(() => ({
  signup: vi.fn(),
  refetch: vi.fn(),
  tenantQuery: { data: [] as Array<unknown>, isLoading: false, isSuccess: true, isError: false, refetch: vi.fn() },
  signupError: null as unknown,
  role: "admin" as string,
  plansQuery: { data: [{ code: "PROJECT_STANDARD", name: "Project Standard", packageCode: "PROJECT" }] as Array<unknown> | undefined, isLoading: false, error: null as unknown, refetch: vi.fn(), isFetching: false },
  signupOptions: null as { onSuccess?: (result: { tenantId: string }) => void } | null,
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: { name: "Pilot Owner", email: "owner@example.test", role: state.role }, loading: false, isAuthenticated: true, logout: vi.fn() }),
}));
vi.mock("@/components/BrandMark", () => ({ BrandIcon: () => <span>Dashio icon</span>, BrandMark: () => <span>Dashio</span> }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: (false) ? "ar" : "en", isRtl: false }) }));
vi.mock("@/const", async importOriginal => ({ ...(await importOriginal<typeof import("@/const")>()), startLogin: vi.fn() }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Safe error" }));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>, useLocation: () => ["/", vi.fn()] }));
// The custom list (Radix) needs pointer APIs jsdom lacks; a native stand-in keeps the same contract (value, options, placeholder, the field's id for its label).
vi.mock("@/components/ds", async importOriginal => ({
  ...(await importOriginal<typeof import("@/components/ds")>()),
  Select: ({ id, value, onValueChange, options, placeholder, "aria-required": ariaRequired }: { id?: string; value?: string; onValueChange: (value: string) => void; options: Array<{ value: string; label: string }>; placeholder?: string; "aria-required"?: boolean }) =>
    <select id={id} aria-required={ariaRequired || undefined} value={value} onChange={event => onValueChange(event.target.value)}><option value="">{placeholder}</option>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>,
}));
vi.mock("@/components/MfaGate", () => ({ MfaGate: ({ children }: { children: React.ReactNode }) => <>{children}</> })); // the second-step gate has its own test (MfaGate.test.tsx)
vi.mock("@/lib/trpc", () => ({
  trpc: {
    levelReads: { entry: { useQuery: () => ({ data: undefined }) } },
    accessSummary: { mine: { useQuery: () => ({ data: undefined }) } },
    tenant: { mine: { useQuery: () => ({ ...state.tenantQuery, refetch: state.refetch }) } },
    selfService: {
      plans: { useQuery: () => state.plansQuery },
      signup: { useMutation: (options: { onSuccess?: (result: { tenantId: string }) => void }) => { state.signupOptions = options; return { mutate: state.signup, isPending: false, error: state.signupError }; } },
    },
  },
}));

afterEach(() => { cleanup(); state.signup.mockClear(); state.refetch.mockClear(); state.tenantQuery = { data: [], isLoading: false, isSuccess: true, isError: false, refetch: state.refetch }; state.signupError = null; state.role = "admin"; state.plansQuery = { data: [{ code: "PROJECT_STANDARD", name: "Project Standard", packageCode: "PROJECT" }], isLoading: false, error: null, refetch: vi.fn(), isFetching: false }; state.signupOptions = null; });

describe("Home self-service", TYPING_TEST, () => {
  it("marks the company's legal name, short name, plan and seats as required, with a star beside each label", () => {
    render(<Home />);
    for (const label of [/^Legal name/, /^Workspace slug/, /^Plan/, /^Seats/]) expect(screen.getByLabelText(label).getAttribute("aria-required")).toBe("true");
    expect(screen.getAllByLabelText("Required")).toHaveLength(4);
  });
  it("submits the server-catalog plan with company and seat boundaries", async () => {
    const user = userEvent.setup();
    render(<Home />);
    await user.type(screen.getByLabelText(/^Legal name/), "Pilot Company");
    expect((screen.getByLabelText(/^Workspace slug/) as HTMLInputElement).value).toBe("pilot-company");
    await user.selectOptions(screen.getByLabelText(/^Plan/), "PROJECT_STANDARD");
    await user.clear(screen.getByLabelText(/^Seats/));
    await user.type(screen.getByLabelText(/^Seats/), "5");
    await user.click(screen.getByRole("button", { name: "Create workspace" }));
    expect(state.signup).toHaveBeenCalledWith({ legalName: "Pilot Company", slug: "pilot-company", planCode: "PROJECT_STANDARD", seats: 5 });
  });

  // The sign-up screen once said "Loading plans…" for ever whatever had happened. Loading, failing and being empty are three different sentences now.
  it("says 'Loading plans…' only while the plans are really loading", () => {
    state.plansQuery = { ...state.plansQuery, data: undefined, isLoading: true };
    render(<Home />);
    expect(screen.getByText("Loading plans…")).toBeTruthy();
    expect(screen.queryByText("Plans could not be loaded")).toBeNull();
  });
  it("a failed plan request is a visible error with a retry, never the loading sentence", () => {
    state.plansQuery = { ...state.plansQuery, data: undefined, isLoading: false, error: new Error("boom") };
    render(<Home />);
    expect(screen.queryByText("Loading plans…")).toBeNull();
    expect(screen.getByText("Plans could not be loaded")).toBeTruthy();
    expect(screen.getByRole("alert", { name: "The plan list" })).toBeTruthy();
  });
  it("an empty catalogue says so, and tells whom to ask, instead of loading for ever", () => {
    state.plansQuery = { ...state.plansQuery, data: [], isLoading: false, error: null };
    render(<Home />);
    expect(screen.queryByText("Loading plans…")).toBeNull();
    expect(screen.getAllByText(/No plan is available yet/).length).toBeGreaterThan(0);
    expect(screen.getByRole("alert").textContent).toMatch(/plant the plan catalogue/);
  });

  it("the platform owner sees a visible entry to the platform administration; nobody else does", () => {
    state.role = "admin";
    const { unmount } = render(<Home />);
    expect(screen.getByRole("link", { name: /Platform administration/ }).getAttribute("href")).toBe("/platform");
    unmount();
    state.role = "user";
    render(<Home />);
    expect(screen.queryByRole("link", { name: /Platform administration/ })).toBeNull();
  });

  it("registration is open (owner, 2026-12-22): a person without a company who is not the platform owner is offered the creation form, and no invitation notice", () => {
    state.role = "user";
    render(<Home />);
    expect(screen.queryByText("Access is by invitation")).toBeNull();
    expect(screen.getByLabelText(/^Legal name/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create workspace" })).toBeTruthy();
  });
  it("suggests a short name from an Arabic legal name, and stops suggesting once the person edits it", async () => {
    const user = userEvent.setup();
    render(<Home />);
    await user.type(screen.getByLabelText(/^Legal name/), "فناء");
    expect((screen.getByLabelText(/^Workspace slug/) as HTMLInputElement).value).toBe("fanaa");
    await user.clear(screen.getByLabelText(/^Workspace slug/));
    await user.type(screen.getByLabelText(/^Workspace slug/), "my-firm");
    await user.type(screen.getByLabelText(/^Legal name/), " الجديدة");
    expect((screen.getByLabelText(/^Workspace slug/) as HTMLInputElement).value).toBe("my-firm");
  });

  it("gives the short name its rule as helper text, with no browser pattern and no browser validation on the form", () => {
    render(<Home />);
    const slug = screen.getByLabelText(/^Workspace slug/);
    expect(screen.getByText("Lowercase English letters, digits and dashes only, for example: fanaa")).toBeTruthy();
    expect(slug.hasAttribute("pattern")).toBe(false);
    expect(slug.closest("form")?.hasAttribute("novalidate")).toBe(true);
  });

  it("names the broken rule beside the short name in the form's language and does not submit", async () => {
    const user = userEvent.setup();
    render(<Home />);
    await user.selectOptions(screen.getByLabelText(/^Plan/), "PROJECT_STANDARD");
    await user.type(screen.getByLabelText(/^Legal name/), "Pilot Company");
    await user.clear(screen.getByLabelText(/^Workspace slug/));
    await user.type(screen.getByLabelText(/^Workspace slug/), "ab");
    expect(screen.getByRole("alert").textContent).toBe("The short name must be at least 3 characters.");
    await user.click(screen.getByRole("button", { name: "Create workspace" }));
    expect(state.signup).not.toHaveBeenCalled();
  });

  it("hides self-service creation when the current workspace query failed", () => {
    state.tenantQuery = { data: [], isLoading: false, isSuccess: false, isError: true, refetch: state.refetch };
    render(<Home />);
    expect(screen.getByText("Your current workspaces could not be loaded. The creation form is hidden to avoid creating a duplicate workspace.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create workspace" })).toBeNull();
  });

  it("surfaces the localized safe signup error", () => {
    state.signupError = { data: { projectError: { code: "PROJECT_OS_WORKSPACE_SLUG_EXISTS" } } };
    render(<Home />);
    expect(screen.getByText("Safe error")).toBeTruthy();
  });

  it("confirms creation immediately with a governed project-registry route", () => {
    render(<Home />);
    act(() => state.signupOptions?.onSuccess?.({ tenantId: "00000000-0000-4000-8000-000000000123" }));
    expect(screen.getByText("The trial workspace was created. You can now open its project registry.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open project registry" }).getAttribute("href")).toBe("/projects/00000000-0000-4000-8000-000000000123");
  });
  it("GPT-D95: a product chosen on /products preselects its standalone plan when the catalogue offers it", () => {
    sessionStorage.setItem("dashio.chosenProduct", "PROJECT");
    try {
      render(<Home />);
      expect((screen.getByLabelText(/^Plan/) as HTMLSelectElement).value).toBe("PROJECT_STANDARD");
    } finally { sessionStorage.clear(); }
  });
  it("GPT-D95: a chosen product whose plan is not offered preselects nothing", () => {
    sessionStorage.setItem("dashio.chosenProduct", "EXECUTIVE");
    try {
      render(<Home />);
      expect((screen.getByLabelText(/^Plan/) as HTMLSelectElement).value).toBe("");
    } finally { sessionStorage.clear(); }
  });
});

void React;
