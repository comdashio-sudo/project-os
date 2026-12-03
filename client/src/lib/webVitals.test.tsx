import { describe, expect, it, vi } from "vitest";
import { installWebVitals, routePattern } from "./webVitals";

// Q-73 (6): the browser measures LCP, INP and CLS and sends them once, when the page is hidden — numbers and a route without ids, nothing else.
const page = () => {
  const listeners: Array<() => void> = [];
  const target = { visibilityState: "visible" as DocumentVisibilityState, addEventListener: (_event: string, listener: () => void) => { listeners.push(listener); } };
  return { target: target as unknown as Pick<Document, "addEventListener" | "visibilityState">, hide: () => { target.visibilityState = "hidden"; listeners.forEach(listener => listener()); } };
};
const library = (metrics: Array<{ name: string; value: number; navigationType?: string }>) => async () => ({
  onLCP: (cb: (metric: never) => void) => metrics.filter(m => m.name === "LCP").forEach(m => cb(m as never)),
  onINP: (cb: (metric: never) => void) => metrics.filter(m => m.name === "INP").forEach(m => cb(m as never)),
  onCLS: (cb: (metric: never) => void) => metrics.filter(m => m.name === "CLS").forEach(m => cb(m as never)),
});

describe("web vitals (Q-73 (6))", () => {
  it("a route keeps its words and loses every id, query and fragment", () => {
    expect(routePattern("/projects/56aa7000-0000-4000-8000-000000000001/56aa7000-0000-4000-8000-000000000002/m/report?date=2026-12-01#top")).toBe("/projects/:id/:id/m/report");
    expect(routePattern("/projects/t/p/units/1234")).toBe("/projects/t/p/units/:id");
    expect(routePattern("/")).toBe("/");
  });

  it("sends the three numbers once, when the page is hidden, rounded, with how the page was opened", async () => {
    const send = vi.fn(async () => new Response("{}"));
    const { target, hide } = page();
    await installWebVitals({ load: library([{ name: "LCP", value: 1840.6, navigationType: "navigate" }, { name: "INP", value: 96.2 }, { name: "CLS", value: 0.04213 }]), send: send as unknown as typeof fetch, location: { pathname: "/projects/56aa7000-0000-4000-8000-000000000001/x/report" }, target });
    expect(send).not.toHaveBeenCalled(); // nothing while the page is in use
    hide(); hide();
    expect(send).toHaveBeenCalledTimes(1);
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/trpc/diagnostics.webVitals");
    expect(init).toMatchObject({ method: "POST", keepalive: true, credentials: "include" });
    expect(JSON.parse(String(init.body))).toEqual({ json: { route: "/projects/:id/x/report", lcp: 1841, inp: 96, cls: 0.042, navigation: "navigate" } });
  });

  it("NEGATIVE: with nothing measured nothing is sent, and a library that fails to load stops nothing", async () => {
    const send = vi.fn();
    const { target, hide } = page();
    await installWebVitals({ load: library([]), send: send as unknown as typeof fetch, location: { pathname: "/" }, target });
    hide();
    expect(send).not.toHaveBeenCalled();
    await expect(installWebVitals({ load: () => Promise.reject(new Error("offline")), send: send as unknown as typeof fetch, location: { pathname: "/" }, target: page().target })).resolves.toBeUndefined();
  });
});
