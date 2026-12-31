/** @vitest-environment jsdom */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ me: { data: { email: "member@example.test" } as { email: string } | null, isLoading: false, error: null, isFetching: false, refetch: () => undefined } }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false }) }));
vi.mock("@/lib/projectErrors", () => ({ getLocalizedProjectError: () => "Localized error" }));
vi.mock("@/lib/trpc", () => ({ trpc: { auth: { me: { useQuery: () => state.me } }, tenant: { acceptInvitation: { useMutation: () => ({ mutate: () => undefined, isPending: false, error: null, isSuccess: false, variables: undefined }) } } } }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useSearch: () => "?token=abcdefghijklmnopqrstuvwxyz1234567890" }));

import AcceptInvitation from "./AcceptInvitation";

const backHref = () => /<a href="([^"]*)"[^>]*data-back-home/.exec(renderToStaticMarkup(<AcceptInvitation />))?.[1];

describe("the invitation page's «Back to workspace» (owner, 2026-12-27: people inside the platform never see the store)", () => {
  it("goes to the workspace when signed in, not to the site's root (the store)", () => {
    state.me.data = { email: "member@example.test" };
    expect(backHref()).toBe("/workspace");
  });
  it("goes to the platform's own page when signed out", () => {
    state.me.data = null;
    expect(backHref()).toBe("/dashio");
  });
});
