import { describe, expect, it, vi } from "vitest";
import { prefetchStartupReads, routeScope } from "./startupReads";

// owner's order 06-12 (speed): the shell's reads are asked together once the session is known; an anonymous visitor asks nothing more. Synthetic ids.
const T = "11111111-1111-4111-8111-111111111111", P = "22222222-2222-4222-8222-222222222222";
const utils = (me: unknown) => {
  const calls: string[] = [];
  const read = (name: string) => ({ prefetch: vi.fn(async (input?: unknown) => { calls.push(`${name} ${JSON.stringify(input ?? null)}`); }) });
  return { calls, utils: { auth: { me: { fetch: vi.fn(async () => me) } }, mfa: { status: read("mfa.status") }, tenant: { mine: read("tenant.mine") }, accessSummary: { mine: read("accessSummary.mine") }, navigation: { get: read("navigation.get") }, projects: { list: read("projects.list") }, masterPlans: { siteDrawing: read("masterPlans.siteDrawing") }, pmc: { siteMap: read("pmc.siteMap"), progressBoard: read("pmc.progressBoard") } } };
};

describe("startup reads", () => {
  it("reads the company and project from a project or phone address, and nothing from another", () => {
    expect(routeScope(`/projects/${T}/${P}/controls`)).toEqual({ tenantId: T, projectId: P });
    expect(routeScope(`/m/${T}/${P}/unit/12`)).toEqual({ tenantId: T, projectId: P });
    expect(routeScope(`/projects/${T}`)).toEqual({ tenantId: T });
    expect(routeScope("/login")).toBeNull();
    expect(routeScope("/projects/not-a-company/x")).toBeNull();
  });

  it("asks the permissions, the menu of that project, the companies and the projects together once the session is known", async () => {
    const { calls, utils: u } = utils({ id: 1 });
    await prefetchStartupReads(u as never, `/projects/${T}/${P}/controls`);
    // the project board also starts its map's drawing and the villas' progress (owner's order 07-12 13:02)
    expect(calls.sort()).toEqual([`accessSummary.mine {"tenantId":"${T}"}`, "mfa.status null", `masterPlans.siteDrawing {"tenantId":"${T}","projectId":"${P}"}`, `navigation.get {"tenantId":"${T}","projectId":"${P}"}`, `pmc.progressBoard {"tenantId":"${T}","projectId":"${P}"}`, `pmc.siteMap {"tenantId":"${T}","projectId":"${P}"}`, `projects.list {"tenantId":"${T}"}`, "tenant.mine null"].sort());
    const other = utils({ id: 1 });
    await prefetchStartupReads(other.utils as never, `/projects/${T}/${P}/completion-report`);
    expect(other.calls.some(call => call.startsWith("masterPlans.siteDrawing"))).toBe(false); // only the board starts the map
  });

  it("NEGATIVE: an anonymous visitor (or a failed session read) asks nothing more", async () => {
    const anonymous = utils(null);
    await prefetchStartupReads(anonymous.utils as never, `/projects/${T}/${P}/controls`);
    expect(anonymous.calls).toEqual([]);
    const failed = utils(null); failed.utils.auth.me.fetch = vi.fn(async () => { throw new Error("offline"); });
    await expect(prefetchStartupReads(failed.utils as never, "/")).resolves.toBeUndefined();
    expect(failed.calls).toEqual([]);
  });
});
