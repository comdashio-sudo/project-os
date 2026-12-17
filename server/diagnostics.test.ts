import { afterEach, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { captureLogs } from "./_core/logger";
import { appRouter } from "./routers";

// Q-56 (7): the browser's «this page could not be shown» code reaches the server's log, so a person's report finds its line. Writes nothing else.
const lines: string[] = []; const vitals: string[] = [];
const restore = captureLogs(line => { if (line.includes('"client.render_failed"')) lines.push(line); if (line.includes('"client.web_vitals"')) vitals.push(line); });
afterEach(() => { lines.length = 0; });
const user = { id: 7, openId: "diag-user", name: "Diag", email: "diag@diag.example.test", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date() };
const signedIn = appRouter.createCaller({ user } as unknown as TrpcContext);
const anonymous = appRouter.createCaller({ user: null } as unknown as TrpcContext);
const input = { code: "R-7KQ2M", errorName: "TypeError", route: "/projects/56aa7000-0000-4000-8000-000000000001/x/baseline", chunk: true };

describe("diagnostics.renderFailed", () => {
  it("POSITIVE: logs one line with the code, the error's name, the path and whether it was a removed code file", async () => {
    expect(await signedIn.diagnostics.renderFailed(input)).toEqual({ logged: true });
    expect(lines).toHaveLength(1);
    const line = JSON.parse(lines[0]);
    expect(line).toMatchObject({ level: "warn", event: "client.render_failed", code: "R-7KQ2M", errorName: "TypeError", route: input.route, chunk: true, userId: 7 });
  });
  it("NEGATIVE: a message or any other field is refused, not logged", async () => {
    await expect(signedIn.diagnostics.renderFailed({ ...input, message: "someone@x.example.test" } as never)).rejects.toThrow();
    await expect(signedIn.diagnostics.renderFailed({ ...input, errorName: "Type Error: leaked text" })).rejects.toThrow();
    await expect(signedIn.diagnostics.renderFailed({ ...input, code: "anything goes" })).rejects.toThrow();
    expect(lines).toHaveLength(0);
  });
  it("NEGATIVE: someone not signed in cannot write to the log", async () => {
    await expect(anonymous.diagnostics.renderFailed(input)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(lines).toHaveLength(0);
  });
  it("the path's query never reaches the log", async () => {
    await signedIn.diagnostics.renderFailed({ ...input, route: "/projects/t/p/import?token=abc" });
    expect(JSON.parse(lines[0]).route).toBe("/projects/t/p/import");
  });
});
process.on("exit", restore);

// Q-73 (6): the three Web Vitals of a page view reach the log as numbers and a route without ids — never the person, never anything typed.
describe("diagnostics.webVitals (Q-73 (6))", () => {
  afterEach(() => { vitals.length = 0; });
  it("POSITIVE: logs one line with LCP, INP, CLS, how the page was opened and the route with its ids replaced — and no user id", async () => {
    expect(await signedIn.diagnostics.webVitals({ route: "/projects/56aa7000-0000-4000-8000-000000000001/56aa7000-0000-4000-8000-000000000002/report/12345", lcp: 1840, inp: 120, cls: 0.042, navigation: "navigate" })).toEqual({ logged: true });
    expect(vitals).toHaveLength(1);
    const line = JSON.parse(vitals[0]!);
    expect(line).toMatchObject({ level: "info", event: "client.web_vitals", route: "/projects/:id/:id/report/:id", lcp: 1840, inp: 120, cls: 0.042, navigation: "navigate" });
    expect(line.userId).toBeUndefined();
  });
  it("NEGATIVE: another field, a number out of range and someone not signed in are refused, and nothing is logged", async () => {
    await expect(signedIn.diagnostics.webVitals({ route: "/x", lcp: 100, email: "someone@x.example.test" } as never)).rejects.toThrow();
    await expect(signedIn.diagnostics.webVitals({ route: "/x", lcp: -1 })).rejects.toThrow();
    await expect(signedIn.diagnostics.webVitals({ route: "/x", cls: 99 })).rejects.toThrow();
    await expect(anonymous.diagnostics.webVitals({ route: "/x", lcp: 100 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(vitals).toHaveLength(0);
  });
});
