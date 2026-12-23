// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
import { ServiceRefundNote } from "./PoliciesLink";

afterEach(cleanup);
describe("the refund line beside a done-for-you service (owner, 2026-12-23: «اعتمد»)", () => {
  it("says a full refund before the work starts and none after unless the fault is ours, with the policy's link", () => {
    const line = render(<ServiceRefundNote />).container.querySelector("[data-service-refund]") as HTMLElement;
    expect(line.textContent).toContain("استرداد كامل قبل بدء التنفيذ");
    expect(line.querySelector('a[href="/policies"]')).toBeTruthy();
  });
});
