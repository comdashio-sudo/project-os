// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Owner's order 05-12 22:57 (3): the removal panel names the project and its id and what it holds, and removes only after the name is typed. Synthetic data.
const h = vi.hoisted(() => ({ role: "admin", remove: vi.fn(), restore: vi.fn(), removed: [] as unknown[] }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: { role: h.role } }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false }) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Localized error" }));
vi.mock("@/lib/trpc", () => ({
  trpc: { projects: { removal: {
    preview: { useQuery: () => ({ data: { project: { id: "p-old-0001", code: "OLD-1", name: "Old project (example)", companyName: "Example Co.", removedAt: null }, holds: { units: 491, cells: 1000, imports: 3, dailyReports: 0, projectMembers: 2 }, deletesNothing: true } }) },
    remove: { useMutation: () => ({ mutate: h.remove, isPending: false, error: null }) },
    removed: { useQuery: () => ({ data: h.removed, error: null, refetch: vi.fn() }) },
    restore: { useMutation: () => ({ mutate: h.restore, isPending: false, error: null, variables: undefined }) },
  } } },
}));
import { RemoveProject, RemovedProjects, usePlatformOwner } from "./ProjectRemoval";

afterEach(() => { cleanup(); h.remove.mockClear(); h.restore.mockClear(); h.role = "admin"; h.removed = []; });
const Owner = () => <>{usePlatformOwner() ? "owner" : "not owner"}</>;

describe("removing a project from the list (platform owner)", () => {
  it("only the platform owner is recognised", () => {
    render(<Owner />); expect(screen.getByText("owner")).toBeTruthy(); cleanup();
    h.role = "user"; render(<Owner />); expect(screen.getByText("not owner")).toBeTruthy();
  });
  it("shows the name, code, id and what it holds; the button stays off until the exact name is typed, then removes THAT project", () => {
    render(<RemoveProject tenantId="t1" projectId="p-old-0001" onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove from the list" }));
    expect(document.querySelector("[data-remove-project-id]")?.textContent).toBe("p-old-0001");
    expect(screen.getByText(/491 villas/)).toBeTruthy();
    expect(screen.getByText(/Nothing is deleted/)).toBeTruthy();
    const confirm = screen.getByRole("button", { name: "Remove the project from the list" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Type the project's name/), { target: { value: "Old project" } });
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Type the project's name/), { target: { value: "Old project (example)" } });
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    expect(h.remove).toHaveBeenCalledWith({ tenantId: "t1", projectId: "p-old-0001", typedName: "Old project (example)", reason: undefined });
  });
  it("the removed projects list restores the chosen project; nothing shows when none is removed", () => {
    const { container } = render(<RemovedProjects tenantId="t1" onDone={vi.fn()} />);
    expect(container.textContent).toBe(""); cleanup();
    h.removed = [{ id: "p-old-0001", code: "OLD-1", name: "Old project (example)", removedAt: new Date("2026-12-05T10:00:00Z"), removalReason: null }];
    render(<RemovedProjects tenantId="t1" onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    expect(h.restore).toHaveBeenCalledWith({ tenantId: "t1", projectId: "p-old-0001" });
  });
});
