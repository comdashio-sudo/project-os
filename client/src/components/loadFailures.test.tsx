/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { projectErrorMessages } from "@shared/projectErrors";
import { getLocalizedProjectError, SERVER_MESSAGE } from "@/lib/projectErrors";
import { SectionMessage, SourceNotice } from "./SectionResilience";

// I3-D (owner order 04-12, «فشل التحميل»), found by tests/ui/loadFailures.mjs on the production build: a page's read that failed with a server error
// showed «تحقق من البيانات» (the person's data is not the problem) and no R-code in the amber source notice and in a section's error message.
const bare500 = { name: "TRPCClientError", message: "INTERNAL_SERVER_ERROR", data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } };
const proxy502 = { name: "TRPCClientError", message: "Unexpected token <", meta: { response: { status: 502 } } };
const forbidden = { message: "x", data: { code: "FORBIDDEN", projectError: { code: "PROJECT_OS_PERMISSION_DENIED", messages: { ar: "لا تملك الصلاحية.", en: "No permission.", ur: "اجازت نہیں۔" } } } };

beforeEach(() => { vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("{}")))); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("a server failure without the product's sentence", () => {
  it("says it is the server (in each language), not «check the details»", () => {
    expect(getLocalizedProjectError(bare500, "ar")).toBe(SERVER_MESSAGE.ar);
    expect(getLocalizedProjectError(proxy502, "en")).toBe(SERVER_MESSAGE.en);
    expect(getLocalizedProjectError(bare500, "ur")).toBe(SERVER_MESSAGE.ur);
    expect(getLocalizedProjectError({ data: { code: "BAD_REQUEST", httpStatus: 400 } }, "ar")).toContain("تحقق من البيانات");
  });
  it("the client's copy equals the catalogue's", () => {
    expect(SERVER_MESSAGE).toEqual(projectErrorMessages.PROJECT_OS_SERVER_ERROR);
  });
});

describe("every «could not load» carries an R-code", () => {
  it("the source notice: code, server sentence, and its retry calls only that source's refetch", () => {
    const refetch = vi.fn();
    render(<SourceNotice isArabic title="أرقام الفلل" query={{ error: bare500, refetch, isFetching: false }} />);
    expect(document.querySelector("[data-failure-code]")?.textContent).toMatch(/^R-[A-Z0-9]{5}$/);
    expect(screen.getByRole("alert").textContent).toContain("حدث خطأ في الخادم");
    fireEvent.click(screen.getByRole("button", { name: "أعد المحاولة" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
  it("a section's failed read shows a code; a refusal does not", () => {
    render(<SectionMessage isArabic title="القسم" kind="error" error={bare500} onRetry={() => undefined} />);
    expect(document.querySelector("[data-failure-code]")).not.toBeNull();
    cleanup();
    render(<SourceNotice isArabic title="القسم" query={{ error: forbidden }} />);
    expect(document.querySelector("[data-failure-code]")).toBeNull();
  });
});
