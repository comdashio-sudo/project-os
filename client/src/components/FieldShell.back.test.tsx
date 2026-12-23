// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Q-75 (owner, 29-11): every field screen has a way back, never none, and never to a page the person cannot open.
const h = vi.hoisted(() => ({ denied: new Set<string>() }));
vi.mock("@/components/UnitJump", () => ({ UnitJump: ({ fallback }: { fallback: React.ReactNode }) => <>{fallback}</> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useLocation: () => ["/", () => undefined] }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false, isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => null }));
vi.mock("@/lib/permissions", () => ({ useCanPage: (page: string) => !h.denied.has(page) }));
import { FieldShell, backTarget } from "./FieldShell";

beforeEach(() => { h.denied = new Set(); });
afterEach(() => cleanup());
const back = () => document.querySelector("[data-field-back]") as HTMLElement | null;
const shell = () => render(<FieldShell title="Daily report" backHref="/m/t/p" backLabel="Back to quick entry" tenantId="t" projectId="p" current="report"><p>body</p></FieldShell>);

describe("the way back on a field screen (Q-75)", () => {
  it("the screen's own way back when the person may open the field entry", () => {
    shell();
    expect(back()?.getAttribute("href")).toBe("/m/t/p");
    expect(back()?.textContent).toBe("Back to quick entry");
  });
  it("the owner's case — the daily report only, no field entry: a way back still shows, to the project's controls when they open it, else to the start page", () => {
    h.denied = new Set(["fieldEntry"]);
    shell();
    expect(back()?.getAttribute("href")).toBe("/projects/t/p/controls");
    cleanup();
    h.denied = new Set(["fieldEntry", "controls"]);
    shell();
    expect(back()?.getAttribute("href")).toBe("/workspace");
    expect(back()?.textContent).toBe("Back");
  });
  it("the order of the destinations: own, then the previous page of this platform, then the controls, then the start page — never a page they cannot open", () => {
    const base = { href: "/m/t/p", controlsHref: "/projects/t/p/controls" };
    expect(backTarget({ ...base, allowed: true, cameFromApp: true, controlsAllowed: true })).toEqual({ kind: "link", href: "/m/t/p" });
    expect(backTarget({ ...base, allowed: false, cameFromApp: true, controlsAllowed: true })).toEqual({ kind: "history" });
    expect(backTarget({ ...base, allowed: false, cameFromApp: false, controlsAllowed: true })).toEqual({ kind: "link", href: "/projects/t/p/controls" });
    expect(backTarget({ ...base, allowed: false, cameFromApp: false, controlsAllowed: false })).toEqual({ kind: "link", href: "/workspace" });
  });
});
