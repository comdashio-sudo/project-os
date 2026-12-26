// The screen's server, made up (coordinator 2026-12-26: the free check now runs in the page itself, so the harness runs the real engine on the real
// try-out month, scripts/zde-xml-screen/check.mjs uploads its own files, and this mock only stands for the paid workbook and the account, neither used here).
export const trpc = {
  zeroDataEntry: {
    access: { useQuery: () => ({ data: undefined, isLoading: false }) },
    xmlMonth: { useMutation: () => ({ isPending: false, isError: false, mutateAsync: async () => { throw new Error("no server in the harness"); } }) },
    xmlSampleMonth: { useMutation: () => ({ isPending: false, isError: false, mutateAsync: async () => { throw new Error("no server in the harness"); } }) },
  },
};
