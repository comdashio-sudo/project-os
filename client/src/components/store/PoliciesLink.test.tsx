// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
import { FormPrivacyNote, ServiceRefundNote, ToolRefundNote } from "./PoliciesLink";

afterEach(cleanup);
describe("the refund line beside a done-for-you service (owner, 2026-12-23: «اعتمد»)", () => {
  it("says a full refund before the work starts and none after unless the fault is ours, with the policy's link", () => {
    const line = render(<ServiceRefundNote />).container.querySelector("[data-service-refund]") as HTMLElement;
    expect(line.textContent).toContain("استرداد كامل قبل بدء التنفيذ");
    expect(line.querySelector('a[href="/policies"]')).toBeTruthy();
  });
  it("beside a tool's request button: no refund after the first use, with the policy's link (owner, 2026-12-23: «نعم اعتمد»)", () => {
    const line = render(<ToolRefundNote />).container.querySelector("[data-no-refund]") as HTMLElement;
    expect(line.textContent).toContain("لا استرداد بعد أول استخدام");
    expect(line.querySelector('a[href="/policies"]')).toBeTruthy();
  });
  it("under a form: used for this request only, through the hosting and mail providers the policy names, never «shared with nobody» (2026-12-26)", () => {
    const line = render(<FormPrivacyNote />).container.querySelector("[data-form-privacy]") as HTMLElement;
    expect(line.textContent).toContain("لهذا الطلب فقط"); expect(line.textContent).toContain("مزودي الاستضافة والبريد"); expect(line.textContent).not.toContain("مع أحد");
    expect(line.querySelector('a[href="/policies"]')?.getAttribute("target")).toBe("_blank");
  });
});
