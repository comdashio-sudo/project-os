// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionProvider } from "@/lib/permissions";
import { SupportOwnerPanel } from "./SupportOwnerPanel";
import { expectEmptySubmitRefused } from "@/test/checkedFormExpect";

// The server's canManageSupport (server/db.ts) asks for tenant.manage on claim, ticket transition and article creation.
const state = vi.hoisted(() => ({ permission: { data: undefined as unknown, error: null as unknown, isLoading: false }, createArticle: vi.fn() }));
const TENANT = "11111111-1111-4111-8111-111111111111";
const TICKET = { id: "22222222-2222-4222-8222-222222222222", subject: "Example ticket", ownerUserId: null, status: "open", escalationStatus: "none", tagsJson: "[]" };

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: (false) ? "ar" : "en", isRtl: false }) }));
vi.mock("@/components/SectionResilience", () => ({ SourceNotice: () => null }));
vi.mock("@/lib/trpc", () => {
  const query = (data: unknown) => ({ data, error: null, isLoading: false, refetch: vi.fn() });
  const mutation = () => ({ mutate: vi.fn(), isPending: false, error: null, isSuccess: false, data: undefined });
  return { trpc: {
    accessSummary: { mine: { useQuery: () => state.permission } },
    useUtils: () => ({ support: { tickets: { invalidate: vi.fn() }, knowledge: { list: { invalidate: vi.fn() }, sources: { invalidate: vi.fn() } } } }),
    support: {
      knowledge: { sources: { useQuery: () => query([]) }, create: { useMutation: () => ({ ...mutation(), mutate: state.createArticle }) } },
      tickets: { useQuery: () => query([TICKET]) },
      claim: { useMutation: mutation },
      transition: { useMutation: mutation },
    },
  } };
});

const summary = (over: Record<string, unknown> = {}) => ({ member: true, products: ["EXECUTIVE"], permissions: ["tenant.manage"], scopes: [{ scopeType: "company", scopeId: null }], ...over });
const panel = () => <PermissionProvider tenantId={TENANT}><SupportOwnerPanel tenantId={TENANT} /></PermissionProvider>;

describe("SupportOwnerPanel write controls follow tenant.manage", () => {
  beforeEach(() => { state.permission = { data: undefined, error: null, isLoading: false }; });
  afterEach(cleanup);

  it("the article form's fields stack: label above its control, so a long document title never pushes the select past a phone's edge (CI: 27 boxes past the edge on /support, English)", () => {
    state.permission = { data: summary(), error: null, isLoading: false };
    const { container } = render(panel());
    const form = container.querySelector("#support-owner form")!;
    const labels = Array.from(form.querySelectorAll("label"));
    expect(labels.length).toBe(3);
    for (const label of labels) { expect(label.className).toContain("flex-col"); expect(label.className).toContain("items-stretch"); }
    expect(form.className).toContain("min-w-0");
    // the column holding the form and the tickets is one column that may shrink (minmax(0, 1fr)), and a ticket's subject truncates instead of widening it: the CI
    // failure was a long ticket subject (a flex child with min-width:auto) pushing the whole column, and the form with it, to 357 px on a 333 px screen
    expect(container.querySelector("#support-owner > div:last-child")!.className).toContain("grid-cols-1");
    expect(container.querySelector("#support-owner strong")!.className).toContain("min-w-0");
  });

  it("a support manager sees the claim, tag and publish controls", () => {
    state.permission = { data: summary(), error: null, isLoading: false };
    render(panel());
    expect(screen.getByRole("button", { name: "Assign to me" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save tags" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Publish article" })).toBeTruthy();
  });

  it("a person without tenant.manage sees the tickets but none of the write controls", () => {
    state.permission = { data: summary({ permissions: ["project.read"] }), error: null, isLoading: false };
    render(panel());
    expect(screen.getByText("Example ticket")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Assign to me" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save tags" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Publish article" })).toBeNull();
  });

  it("while the permission answer is loading no write control is drawn", () => {
    state.permission = { data: undefined, error: null, isLoading: true };
    render(panel());
    expect(screen.queryByRole("button", { name: "Assign to me" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save tags" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Publish article" })).toBeNull();
  });

  it("when the permission lookup fails the controls stay, and the server refuses what it must", () => {
    state.permission = { data: undefined, error: new Error("network"), isLoading: false };
    render(panel());
    expect(screen.getByRole("button", { name: "Assign to me" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save tags" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Publish article" })).toBeTruthy();
  });
});

describe("SupportOwnerPanel article form checks itself in the page's language (D-63)", () => {
  afterEach(cleanup);
  it("an empty article sends nothing and says so in English under the source list", () => {
    state.permission = { data: summary(), error: null, isLoading: false };
    render(panel());
    const form = screen.getByRole("button", { name: "Publish article" }).closest("form")!;
    expectEmptySubmitRefused(form, "en", state.createArticle);
  });
});
