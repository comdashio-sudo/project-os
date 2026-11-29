// A stand-in for the `trpc.dataImports` hooks the import screen uses, shared by its three interaction tests. Mutations run the hook's own onSuccess like the real client does.
import { vi } from "vitest";

type Options = { onSuccess?: (result: any) => void };
export type ImportsMockState = {
  list: unknown[]; detail: unknown; progress: unknown;
  createUpload: ReturnType<typeof vi.fn>; registerUpload: ReturnType<typeof vi.fn>; reanalyze: ReturnType<typeof vi.fn>; confirm: ReturnType<typeof vi.fn>;
  /** The import log's two actions; absent in a test that does not exercise them. */
  discard?: ReturnType<typeof vi.fn>; rollback?: ReturnType<typeof vi.fn>;
  /** The differences preview of an export → re-import file; absent in a test that does not exercise it, which then sees a module without a preview. */
  diff?: unknown; template?: ReturnType<typeof vi.fn>;
  /** Q-50 2b: the company's column templates; absent in a test that does not exercise them (an empty list). */
  templates?: unknown[]; saveTemplate?: ReturnType<typeof vi.fn>; deleteTemplate?: ReturnType<typeof vi.fn>;
  /** Q-66 (I68): the review grid's page; absent in a test that does not exercise it (the grid shows its loading state). */
  grid?: unknown;
};

export function importsTrpc(state: ImportsMockState) {
  const mutation = (run: () => ReturnType<typeof vi.fn>) => (options?: Options) => ({
    mutate: (input: unknown) => { void Promise.resolve(run()(input)).then(result => options?.onSuccess?.(result)); },
    mutateAsync: async (input: unknown) => { const result = await run()(input); options?.onSuccess?.(result); return result; },
    isPending: false, error: null, data: null, reset: vi.fn(),
  });
  const invalidate = { invalidate: vi.fn() };
  return {
    // pmc.columnProfiles: the remembered-columns list (Q-66 (6)) refreshes itself after a forget; without it the PMC page test threw after it had passed (main red since #598)
    useUtils: () => ({ dataImports: { progress: invalidate, diff: invalidate, templates: invalidate, grid: { invalidate: vi.fn(), fetch: vi.fn() } }, pmc: { columnProfiles: invalidate } }),
    dataImports: {
      list: { useQuery: () => ({ data: state.list, refetch: vi.fn() }) },
      detail: { useQuery: () => ({ data: state.detail, refetch: vi.fn(), error: null }) },
      progress: { useQuery: (_input: unknown, options?: { enabled?: boolean }) => ({ data: options?.enabled === false ? undefined : state.progress, refetch: vi.fn(), error: null }) },
      createUpload: { useMutation: mutation(() => state.createUpload) },
      registerUpload: { useMutation: mutation(() => state.registerUpload) },
      reanalyze: { useMutation: mutation(() => state.reanalyze) },
      confirm: { useMutation: mutation(() => state.confirm) },
      discard: { useMutation: mutation(() => state.discard ?? vi.fn()) },
      rollback: { useMutation: mutation(() => state.rollback ?? vi.fn()) },
      template: { useMutation: mutation(() => state.template ?? vi.fn()) },
      templates: { useQuery: () => ({ data: state.templates ?? [], error: null }) },
      saveTemplate: { useMutation: mutation(() => state.saveTemplate ?? vi.fn()) },
      deleteTemplate: { useMutation: mutation(() => state.deleteTemplate ?? vi.fn()) },
      grid: { useQuery: () => ({ data: state.grid, dataUpdatedAt: 1, isLoading: state.grid === undefined, error: null }) },
      correct: { useMutation: mutation(() => vi.fn()) },
      gridDownload: { useMutation: mutation(() => vi.fn()) },
      diff: { useQuery: (_input: unknown, options?: { enabled?: boolean }) => ({ data: options?.enabled === false ? undefined : state.diff, isLoading: false, error: null, refetch: vi.fn() }) },
    },
  };
}
