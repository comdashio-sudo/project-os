/** @vitest-environment jsdom */
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ProjectFieldReports } from "./ProjectFieldReports";
import { expectEmptySubmitRefused } from "@/test/checkedFormExpect";
import { TYPING_TEST } from "@/test/typing";

const state = vi.hoisted(() => ({ arabic: false, create: vi.fn(), transition: vi.fn(), createOptions: {} as { onMutate?: () => void; onSuccess?: () => void } }));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: (await import("../test/dsSelectStandIn")).NativeSelect }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: state.arabic, language: (state.arabic) ? "ar" : "en", isRtl: state.arabic }) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Localized field report error" }));
vi.mock("@/lib/trpc", () => ({ trpc: { fieldReports: {
  list: { useQuery: () => ({ data: [{ id: "00000000-0000-4000-8000-0000000000f4", reportNumber: "FR-001", reportType: "daily", reportedAt: new Date("2026-08-19T00:00:00.000Z"), shift: "day", workforceCount: 12, weather: "Clear", summary: "Existing daily report summary.", status: "draft" }], refetch: vi.fn(), error: null, isLoading: false }) },
  create: { useMutation: (options: typeof state.createOptions) => { state.createOptions = options; return { mutate: state.create, isPending: false, error: null }; } },
  transitionStatus: { useMutation: () => ({ mutate: state.transition, isPending: false, error: null }) },
} } }));

describe("ProjectFieldReports", TYPING_TEST, () => {
  it("submits a localized operational report and exposes the governed next transition", async () => {
    cleanup(); state.create.mockClear(); state.transition.mockClear(); state.arabic = false;
    const user = userEvent.setup();
    render(<ProjectFieldReports tenantId="tenant-1" projectId="project-1" />);
    await user.type(screen.getByLabelText("Report number"), "FR-002");
    await user.selectOptions(screen.getByLabelText("Report type"), "inspection");
    await user.type(screen.getByLabelText("Workforce count"), "36");
    await user.type(screen.getByLabelText("Weather"), "Warm");
    await user.type(screen.getByLabelText("Site summary"), "Inspection report confirms controlled access.");
    await user.click(screen.getByRole("button", { name: "Save field report" }));
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining({ tenantId: "tenant-1", projectId: "project-1", reportNumber: "FR-002", reportType: "inspection", shift: "day", workforceCount: 36, weather: "Warm" }));
    await user.click(screen.getByRole("button", { name: "Update status: Submitted" }));
    expect(state.transition).toHaveBeenCalledWith({ tenantId: "tenant-1", projectId: "project-1", reportId: "00000000-0000-4000-8000-0000000000f4", nextStatus: "submitted" });
  });

  it("localizes the register and status controls in Arabic", () => {
    cleanup(); state.arabic = true;
    render(<ProjectFieldReports tenantId="tenant-1" projectId="project-1" />);
    expect(screen.getByText("سجل التقارير الميدانية")).toBeTruthy();
    expect(screen.getByLabelText("رقم التقرير")).toBeTruthy();
    expect(screen.getByRole("button", { name: "تحديث الحالة: مرسل" })).toBeTruthy();
    state.arabic = false;
  });
});

describe("ProjectFieldReports checks its forms in the page's language (D-65)", () => {
  it("an empty field report records nothing and says so in English under its first field", () => {
    cleanup(); state.arabic = false; state.create.mockReset();
    render(<ProjectFieldReports tenantId="tenant-1" projectId="project-1" />);
    expectEmptySubmitRefused(document.querySelector("form")!, "en", state.create);
  });
});

// I3 03-12: after one saved report, a second save that the server refuses (the duplicate number, now a 409) showed the refusal *and* the earlier
// "Field report saved." together. A new save clears the earlier notice the moment it starts.
describe("ProjectFieldReports: a new save clears the earlier saved notice (I3 03-12)", () => {
  const fill = async (user: ReturnType<typeof userEvent.setup>, number: string) => {
    await user.type(screen.getByLabelText("Report number"), number);
    await user.type(screen.getByLabelText("Workforce count"), "6");
    await user.type(screen.getByLabelText("Site summary"), "Synthetic daily summary.");
    await user.click(screen.getByRole("button", { name: "Save field report" }));
  };
  it("saved, then a refused save: the saved notice is gone; a second success shows it again", async () => {
    cleanup(); state.arabic = false; state.create.mockReset();
    const user = userEvent.setup();
    render(<ProjectFieldReports tenantId="tenant-1" projectId="project-1" />);
    state.create.mockImplementation(() => { state.createOptions.onMutate?.(); state.createOptions.onSuccess?.(); });
    await fill(user, "FR-DUP");
    expect(screen.getByRole("status").textContent).toBe("Field report saved.");
    // NEGATIVE: the server refuses this one (no onSuccess) — nothing may still claim it was saved
    state.create.mockImplementation(() => { state.createOptions.onMutate?.(); });
    await fill(user, "FR-DUP");
    expect(screen.queryByRole("status")).toBeNull();
    // positive: a later save that succeeds says so again
    state.create.mockImplementation(() => { state.createOptions.onMutate?.(); state.createOptions.onSuccess?.(); });
    await fill(user, "FR-003");
    expect(screen.getByRole("status").textContent).toBe("Field report saved.");
  }, 30_000);
});
