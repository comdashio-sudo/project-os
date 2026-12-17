// Q-73 (7): no request leaves the person waiting without end. A read the server has not answered in 30 s, or a change in 2 minutes, is stopped in
// the browser and the screen says why with «Try again» (ErrorState / the screen's own retry). The server stops its own statements earlier (25 s,
// statement_timeout), so normally the person gets the server's sentence first; this is the net for a connection that hangs.
export const READ_TIMEOUT_MS = 30_000;
export const WRITE_TIMEOUT_MS = 120_000;

/** Both signals: aborted when either is (AbortSignal.any where the browser has it). */
function eitherSignal(a: AbortSignal, b: AbortSignal): AbortSignal {
  const any = (AbortSignal as unknown as { any?: (signals: AbortSignal[]) => AbortSignal }).any;
  if (any) return any([a, b]);
  const controller = new AbortController();
  for (const signal of [a, b]) { if (signal.aborted) { controller.abort(signal.reason); break; } signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true }); }
  return controller.signal;
}

/** AbortSignal.timeout where the browser has it (Safari 16+, Chrome 103+); before that (iOS 15) the same TimeoutError by hand — never a missing function on every request. */
export function timeoutSignal(ms: number): AbortSignal {
  const timeout = (AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal }).timeout;
  if (typeof timeout === "function") return timeout.call(AbortSignal, ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(new DOMException("signal timed out", "TimeoutError")), ms);
  return controller.signal;
}

/** The fetch the API link uses: the session cookie, and a time limit by kind (a GET is a read, anything else a change). */
export function timedFetch(input: RequestInfo | URL, init?: RequestInit, limits = { read: READ_TIMEOUT_MS, write: WRITE_TIMEOUT_MS }): Promise<Response> {
  const read = (init?.method ?? "GET").toUpperCase() === "GET";
  const timeout = timeoutSignal(read ? limits.read : limits.write);
  return globalThis.fetch(input, { ...(init ?? {}), credentials: "include", signal: init?.signal ? eitherSignal(init.signal, timeout) : timeout });
}

/** The request was stopped for taking too long: by the browser (above) or by the server (statement_timeout, PROJECT_OS_REQUEST_TIMEOUT). */
export function isTimeout(error: unknown): boolean {
  const projectCode = (error as { data?: { projectError?: { code?: string } } } | null)?.data?.projectError?.code;
  if (projectCode === "PROJECT_OS_REQUEST_TIMEOUT") return true;
  for (let depth = 0, current = error as { name?: string; message?: string; cause?: unknown } | null; current && typeof current === "object" && depth < 4; depth++, current = current.cause as typeof current) {
    if (current.name === "TimeoutError" || /signal timed out|due to timeout/i.test(current.message ?? "")) return true;
  }
  return false;
}
