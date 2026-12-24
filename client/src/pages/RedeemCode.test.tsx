// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DASHIO_TOOLS } from "@shared/storeCatalog";

const state = vi.hoisted(() => ({ redeem: vi.fn(), data: undefined as unknown, error: null as unknown, invalidate: vi.fn() }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/lib/trpc", () => ({ trpc: { useUtils: () => ({ productTrials: { access: { invalidate: state.invalidate } } }),
  storeAccess: { redeem: { useMutation: () => ({ mutate: state.redeem, isPending: false, data: state.data, error: state.error }) } } } }));
import RedeemCode from "./RedeemCode";

afterEach(() => { cleanup(); state.redeem.mockClear(); state.data = undefined; state.error = null; });

describe("where a customer enters the free-access code (2026-12-24)", () => {
  it("has one box, sends the code, and asks for no card, price or phone number", async () => {
    const user = userEvent.setup();
    const { container } = render(<RedeemCode />);
    expect(container.querySelectorAll("input")).toHaveLength(1);
    const button = container.querySelector('[data-cta="redeem-code"]') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    await user.type(screen.getByLabelText("الكود"), "abcd-efgh-jkmn");
    await user.click(button);
    expect(state.redeem).toHaveBeenCalledWith({ code: "abcd-efgh-jkmn" });
  });

  it("after it works: which tool opened, when it ends by itself, that nothing is charged, and the way into the tool", () => {
    const inBrowser = DASHIO_TOOLS.find(tool => tool.staticPath)!, inApp = DASHIO_TOOLS.find(tool => tool.screenPath)!;
    for (const tool of [inBrowser, inApp]) {
      state.data = { opened: true, product: tool.id, endsAt: "2027-01-24T12:00:00.000Z" };
      const { container, unmount } = render(<RedeemCode />);
      expect(screen.getByRole("status").textContent).toContain(tool.name.ar);
      expect(container.textContent).toContain("2027");
      expect(container.textContent).toContain("لن يُخصم منك شيء");
      expect(container.querySelector('[data-cta="open-tool"]')?.getAttribute("href")).toBe(tool.staticPath ?? tool.screenPath);
      unmount();
    }
  });

  it("a good code for a tool that is not open yet is a calm notice, not an error, with the way to be told when it opens", () => {
    const tool = DASHIO_TOOLS[0];
    state.data = { opened: false, product: tool.id, endsAt: null };
    const { container } = render(<RedeemCode />);
    expect(screen.queryByRole("alert")).toBeNull();
    const notice = container.querySelector("[data-not-open]") as HTMLElement;
    expect(notice.textContent).toContain("كودك صحيح");
    expect(notice.textContent).toContain(tool.name.ar);
    expect(notice.textContent).toContain("لم يُستعمل الكود");
    expect(container.querySelector('[data-cta="tell-me"]')?.getAttribute("href")).toBe("/products/zero-data-entry#lead");
    // the box stays, and nothing claims that the tool opened
    expect(container.querySelector("input")).not.toBeNull();
    expect(container.querySelector('[data-cta="open-tool"]')).toBeNull();
  });

  it("says why a code did not work, in the person's language", () => {
    state.error = { message: "PROJECT_OS_ACCESS_CODE_STOPPED", data: { code: "FORBIDDEN" } };
    render(<RedeemCode />);
    const shown = screen.getByRole("alert").textContent ?? "";
    expect(shown).toMatch(/[\u0600-\u06ff]/);
    expect(shown).not.toContain("PROJECT_OS");
  });
});
