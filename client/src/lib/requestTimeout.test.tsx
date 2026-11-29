/** @vitest-environment jsdom */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { projectErrorMessages } from "@shared/projectErrors";
import { ErrorState, shouldRetryQuery } from "@/components/ScreenStates";
import { getLocalizedProjectError, TIMEOUT_MESSAGE } from "./projectErrors";
import { isTimeout, READ_TIMEOUT_MS, timedFetch, WRITE_TIMEOUT_MS } from "./requestTimeout";

// Q-73 (7): no request waits without end; a stopped one says why, in the person's language, and is not asked again by itself.
const hanging = () => vi.fn((_input: unknown, init?: RequestInit) => new Promise<Response>((_resolve, reject) => { init?.signal?.addEventListener("abort", () => reject(init.signal!.reason)); }));
afterEach(() => { vi.unstubAllGlobals(); });

describe("Q-73 (7): the request time limit in the browser", () => {
  it("a read that hangs is stopped at its limit with a TimeoutError; the session cookie is still sent", async () => {
    const fetch = hanging(); vi.stubGlobal("fetch", fetch);
    const started = Date.now();
    const error = await timedFetch("/api/trpc/pmc.progressBoard", { method: "GET" }, { read: 60, write: 5_000 }).catch(e => e);
    expect(isTimeout(error)).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(fetch.mock.calls[0]![1]).toMatchObject({ credentials: "include" });
  });
  it("review of #611 (A): a browser without AbortSignal.timeout (iOS 15) still sends every request, and still stops one that hangs", async () => {
    vi.stubGlobal("AbortSignal", Object.assign(function AbortSignalWithoutTimeout() {}, { any: undefined, timeout: undefined, prototype: AbortSignal.prototype }));
    const answered = vi.fn(async () => new Response("{}")); vi.stubGlobal("fetch", answered);
    expect((await timedFetch("/api/trpc/auth.me", { method: "GET" })).ok).toBe(true);
    const fetch = hanging(); vi.stubGlobal("fetch", fetch);
    const error = await timedFetch("/api/trpc/pmc.progressBoard", { method: "GET" }, { read: 40, write: 5_000 }).catch(e => e);
    expect(isTimeout(error)).toBe(true);
    expect((error as DOMException).name).toBe("TimeoutError");
  });
  it("a change gets the longer limit; the defaults are 30 s and 2 min", async () => {
    const fetch = hanging(); vi.stubGlobal("fetch", fetch);
    const change = timedFetch("/api/trpc/x", { method: "POST" }, { read: 20, write: 200 }).catch(e => e);
    await new Promise(resolve => setTimeout(resolve, 80));
    expect(fetch.mock.calls[0]![1]!.signal!.aborted).toBe(false); // past the read limit, still waiting
    expect(isTimeout(await change)).toBe(true);
    expect([READ_TIMEOUT_MS, WRITE_TIMEOUT_MS]).toEqual([30_000, 120_000]);
  });
  it("the caller's own abort (a screen left) still stops it, and is not called a timeout", async () => {
    const fetch = hanging(); vi.stubGlobal("fetch", fetch);
    const controller = new AbortController();
    const pending = timedFetch("/api/trpc/x", { method: "GET", signal: controller.signal }).catch(e => e);
    controller.abort(new DOMException("left", "AbortError"));
    const error = await pending;
    expect((error as DOMException).name).toBe("AbortError");
    expect(isTimeout(error)).toBe(false);
  });
  it("NEGATIVE (the old behaviour): a stopped request was «check your data» and was asked three more times; now it says it took too long, and is not retried", () => {
    const browserTimeout = { message: "signal timed out", cause: new DOMException("signal timed out", "TimeoutError") };
    const serverTimeout = { data: { code: "INTERNAL_SERVER_ERROR", projectError: { code: "PROJECT_OS_REQUEST_TIMEOUT", messages: projectErrorMessages.PROJECT_OS_REQUEST_TIMEOUT } } };
    for (const error of [browserTimeout, serverTimeout]) {
      expect(getLocalizedProjectError(error, "ar")).toBe(projectErrorMessages.PROJECT_OS_REQUEST_TIMEOUT.ar);
      expect(getLocalizedProjectError(error, "ur")).toBe(projectErrorMessages.PROJECT_OS_REQUEST_TIMEOUT.ur);
      expect(shouldRetryQuery(0, error)).toBe(false);
    }
    expect(shouldRetryQuery(0, { message: "Failed to fetch" })).toBe(true); // a dropped connection is still retried
  });
  it("the screen says it took too long, in Arabic, with «أعد المحاولة» that asks again", () => {
    const retry = vi.fn();
    render(<ErrorState isArabic={true} error={{ message: "signal timed out", cause: new DOMException("signal timed out", "TimeoutError") }} onRetry={retry} />);
    expect(screen.getByRole("alert").textContent).toContain("استغرق الطلب وقتًا أطول من المسموح");
    fireEvent.click(screen.getByRole("button", { name: "أعد المحاولة" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
  it("the client's copy of the sentence equals the catalogue's", () => {
    expect(TIMEOUT_MESSAGE).toEqual(projectErrorMessages.PROJECT_OS_REQUEST_TIMEOUT);
  });
});
