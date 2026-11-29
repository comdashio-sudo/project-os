/** @vitest-environment jsdom */
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionProvider } from "@/lib/permissions";
import { ProjectImports } from "./ProjectImports";

// Q-66 (adviser's I68: one review grid in every import screen): the general importer (WBS, budget, schedule and its XER, …) shows the analysed file in the
// same grid as PMC — read-only here, its columns from the analysis, its reasons in this screen's words. Synthetic data only.
const JOB = "00000000-0000-4000-8000-0000000000f2";
const TENANT = "11111111-1111-4111-8111-111111111111";
const PROJECT = "22222222-2222-4222-8222-222222222222";
const state = vi.hoisted(() => ({
  put: vi.fn(),
  grids: [] as Array<{ editable?: boolean; columns: { headers: string[]; fields: Array<{ key: string; required: boolean; header: string | null }> }; fieldLabel?: (field: string) => string | undefined; reason?: (error: { code: string; field?: string; rowNumber?: number }) => string }>,
  mock: { list: [] as unknown[], detail: null as unknown, progress: undefined as unknown, createUpload: vi.fn(), registerUpload: vi.fn(), reanalyze: vi.fn(), confirm: vi.fn() },
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false }) }));
vi.mock("@/components/SectionResilience", () => ({ SourceNotice: () => null }));
vi.mock("@/lib/uploadLimit", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/uploadLimit")>()), putToStorage: state.put }));
vi.mock("@/components/ImportGrid", () => ({ ImportGrid: (props: (typeof state.grids)[number]) => { state.grids.push(props); return <div data-testid="import-grid-stub" />; } }));
vi.mock("@/lib/trpc", async () => ({ trpc: { accessSummary: { mine: { useQuery: () => ({ data: { member: true, products: ["PROJECT"], permissions: ["project.wbs.manage"], scopes: [{ scopeType: "company", scopeId: null }] }, error: null, isLoading: false }) } }, ...(await import("../test/importsTrpcMock")).importsTrpc(state.mock) } }));

const view = (analysis: Record<string, unknown>) => ({ id: JOB, status: "uploaded", progressPercent: 100, progressStage: null, failureReason: null, totalRows: 2, validRows: 1, invalidRows: 1, createdRows: 0, updatedRows: 0, skippedRows: 0, analysis: { errorsListed: 1, errorsTotal: 1, ...analysis } });
async function analyse() {
  render(<PermissionProvider tenantId={TENANT}><ProjectImports tenantId={TENANT} projectId={PROJECT} /></PermissionProvider>);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choose a file"), new File(["WBS Code,WBS Name\nA,Site"], "wbs.csv", { type: "text/csv" }));
  await user.click(screen.getByRole("button", { name: "Analyze file" }));
}

describe("ProjectImports: the review grid (Q-66, I68)", () => {
  beforeEach(() => {
    state.grids.length = 0;
    state.put.mockReset().mockResolvedValue(undefined);
    state.mock.createUpload.mockReset().mockResolvedValue({ uploadUrl: "https://storage.example.test/u", uploadKey: "imports/t/p/pending/k/f", headers: {}, maxBytes: 1 });
    state.mock.registerUpload.mockReset().mockResolvedValue({ id: JOB, status: "analyzing" });
  });
  afterEach(cleanup);

  it("POSITIVE: the analysed file is shown in the grid, read-only, every required field a column (the one not found with none), in this screen's words", async () => {
    state.mock.progress = view({ headers: ["WBS Code", "Title"], mapping: { code: "WBS Code" }, errors: [{ rowNumber: 0, code: "IMPORT_REQUIRED_COLUMN_MISSING", field: "name" }] });
    await analyse();
    await screen.findByTestId("import-grid-stub");
    const props = state.grids.at(-1)!;
    expect(props.editable).toBe(false);
    expect(props.columns.headers).toEqual(["WBS Code", "Title"]);
    expect(props.columns.fields).toEqual([{ key: "code", required: true, header: "WBS Code" }, { key: "name", required: true, header: null }]);
    expect(props.fieldLabel!("code")).not.toBe("code"); // the screen's own name for the field
    expect(props.reason!({ code: "IMPORT_INVALID_NUMBER", field: "plannedValue", rowNumber: 3 })).toMatch(/ · /);
  });

  it("NEGATIVE: a file that could not be read into columns at all (no headers) has no grid", async () => {
    state.mock.progress = view({ headers: [], mapping: {}, errors: [{ rowNumber: 0, code: "IMPORT_SINGLE_SHEET_REQUIRED" }] });
    await analyse();
    await screen.findByText(/exactly one worksheet/);
    expect(screen.queryByTestId("import-grid-stub")).toBeNull();
  });
});
