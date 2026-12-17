/** @vitest-environment jsdom */
// Q-68: a panel that fails to render shows a short R-code (as the page and app error screens do) and reports it to the server's log.
// Fails on the old code: the section boundary showed no code and sent nothing.
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SectionErrorBoundary, SectionMessage } from "./SectionResilience";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function Broken(): React.ReactElement { throw new Error("synthetic panel failure"); }

describe("section failure code (Q-68)", () => {
  it("a failed panel shows one R-XXXXX code and reports that same code, by name only, to diagnostics.renderFailed", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const send = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => Promise.resolve(new Response("{}")));
    vi.stubGlobal("fetch", send);
    const { container } = render(<SectionErrorBoundary title="Schedule" isArabic={false}><Broken /></SectionErrorBoundary>);
    const codes = container.querySelectorAll("[data-failure-code]");
    expect(codes).toHaveLength(1);
    const code = codes[0]!.textContent ?? "";
    expect(code).toMatch(/^R-[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{5}$/);
    expect(container.textContent).toContain("Error code for support:");
    const call = send.mock.calls.find(args => String(args[0]).includes("diagnostics.renderFailed"));
    expect(call).toBeTruthy();
    const body = JSON.parse(String((call![1] as RequestInit).body)).json;
    expect(body.code).toBe(code);
    expect(body.errorName).toBe("Error");
    expect(JSON.stringify(body)).not.toContain("synthetic panel failure"); // the message never leaves the browser
  });
  it("NEGATIVE: a section message that is not a render failure (loading, empty, a refused read) carries no code", () => {
    for (const kind of ["empty", "error", "partial"] as const) {
      const { container, unmount } = render(<SectionMessage title="S" isArabic={false} kind={kind} />);
      expect(container.querySelector("[data-failure-code]")).toBeNull();
      unmount();
    }
  });
});
