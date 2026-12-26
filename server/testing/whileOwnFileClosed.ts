import { expect } from "vitest";
import { ownFileOpen } from "../../shared/storeCatalog";

// Owner, 2026-12-23 («لا يوجد قبول لاي خطأ»): a tool in OWN_FILE_CLOSED (shared/storeCatalog.ts) reads no buyer's own file or figures until its quality card
// passes. A database test of such a tool is held to the REAL catalogue, with nothing opened for it: while the tool is closed the test asserts that its path is
// refused with PROJECT_OS_OWN_FILE_CLOSED at its first gated call (thrown as is, or caught by the test's own expectation of another answer there); once the
// catalogue opens the tool, the same test walks its full path again, unchanged. What the closed state leaves untested is listed in docs/STATE.md.
const CLOSED = "PROJECT_OS_OWN_FILE_CLOSED";
const refusedClosed = (error: unknown): boolean => {
  if (error === CLOSED) return true;
  if (!error || typeof error !== "object") return false;
  const { message, actual } = error as { message?: unknown; actual?: unknown };
  return message === CLOSED || refusedClosed(actual);
};
// `closed`, where given, replaces the walk while the tool is closed: for a test that stands on what an earlier (now refused) test made, it asserts the refusal
// of the test's own gated calls, and what the closed tool still does for work saved before it closed.
export const CLOSED_REFUSAL = { message: CLOSED };
export const whileOwnFileClosed = (tool: string, body: () => Promise<unknown>, closed?: () => Promise<unknown>) => async () => {
  if (ownFileOpen(tool)) {
    await body();
    return;
  }
  if (closed) {
    await closed();
    return;
  }
  const outcome = await body().then(() => "walked the whole path", (error: unknown) => error);
  expect(refusedClosed(outcome), `the closed tool's path should be refused with ${CLOSED}, got: ${String((outcome as { message?: unknown })?.message ?? outcome).slice(0, 300)}`).toBe(true);
};
