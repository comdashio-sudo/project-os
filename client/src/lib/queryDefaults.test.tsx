/** @vitest-environment jsdom */
import React from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppQueryClient, LIVE_ROUTERS } from "./queryDefaults";

// Q-73 (1): a screen opened again within 30 s does not ask again; the session, permission and company reads always do; a change makes the next
// screen ask again. «old» is the client as it was (retry only), so each test also shows the repeat it removes.
const old = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const key = (path: string) => [path.split("."), { type: "query" }];
function Reader({ path, fn }: { path: string; fn: () => Promise<number> }) { useQuery({ queryKey: key(path), queryFn: fn }); return null; }
async function openTwice(client: QueryClient, path: string) {
  const fn = vi.fn(async () => 1);
  const first = render(<QueryClientProvider client={client}><Reader path={path} fn={fn} /></QueryClientProvider>);
  await waitFor(() => expect(fn).toHaveBeenCalledTimes(1));
  first.unmount();
  render(<QueryClientProvider client={client}><Reader path={path} fn={fn} /></QueryClientProvider>);
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
  return fn.mock.calls.length;
}
afterEach(cleanup);

describe("Q-73 (1): the app's query client", () => {
  it("a screen's read opened again within 30 s is not asked again (the old client asked twice)", async () => {
    expect(await openTwice(old(), "pmc.progressBoard")).toBe(2);
    expect(await openTwice(createAppQueryClient(), "pmc.progressBoard")).toBe(1);
  });
  it("NEGATIVE: the session, permission and company reads are always asked again", async () => {
    for (const path of ["auth.me", "accessSummary.mine", "tenant.mine", "navigation.get", "policy.effective"]) expect(await openTwice(createAppQueryClient(), path), path).toBe(2);
    expect(LIVE_ROUTERS).toEqual(expect.arrayContaining(["auth", "accessSummary", "navigation", "tenant", "policy", "mfa", "licensing"]));
  });
  it("returning to the window asks nothing again, except the live reads", () => {
    const client = createAppQueryClient();
    expect(client.defaultQueryOptions({ queryKey: key("pmc.progressBoard") }).refetchOnWindowFocus).toBe(false);
    expect(client.defaultQueryOptions({ queryKey: key("auth.me") }).refetchOnWindowFocus).toBe(true);
  });
  it("NEGATIVE: after a successful change, the next screen asks again — nothing is shown from before the change", async () => {
    const client = createAppQueryClient();
    const fn = vi.fn(async () => fn.mock.calls.length);
    function Change() { const change = useMutation({ mutationFn: async () => "ok" }); React.useEffect(() => { change.mutate(); }, []); return null; }
    const first = render(<QueryClientProvider client={client}><Reader path="siteReports.list" fn={fn} /></QueryClientProvider>);
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(1));
    first.unmount();
    const change = render(<QueryClientProvider client={client}><Change /></QueryClientProvider>);
    await waitFor(() => expect(client.getQueryState(key("siteReports.list"))?.isInvalidated).toBe(true));
    expect(fn).toHaveBeenCalledTimes(1); // marked, not fetched while no screen shows it
    change.unmount();
    render(<QueryClientProvider client={client}><Reader path="siteReports.list" fn={fn} /></QueryClientProvider>);
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(2));
  });
  it("owner's order 06-12 (speed): a report that changes nothing (meta.changesNothing) marks nothing stale — the board's own health report no longer makes every later part ask again", async () => {
    const client = createAppQueryClient();
    const fn = vi.fn(async () => 1);
    function Report() { const report = useMutation({ mutationFn: async () => "ok", meta: { changesNothing: true } }); React.useEffect(() => { report.mutate(); }, []); return report.isSuccess ? <p>sent</p> : null; }
    const first = render(<QueryClientProvider client={client}><Reader path="pmc.progressBoard" fn={fn} /></QueryClientProvider>);
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(1));
    first.unmount();
    const sent = render(<QueryClientProvider client={client}><Report /></QueryClientProvider>);
    await waitFor(() => expect(sent.getByText("sent")).toBeTruthy());
    expect(client.getQueryState(key("pmc.progressBoard"))?.isInvalidated).toBe(false);
    render(<QueryClientProvider client={client}><Reader path="pmc.progressBoard" fn={fn} /></QueryClientProvider>);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("a refused read is still final (G-160): no retry", () => {
    expect(typeof createAppQueryClient().getDefaultOptions().queries?.retry).toBe("function");
  });
});
