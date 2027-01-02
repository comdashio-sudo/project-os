// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ data: null as unknown, calls: [] as [string, unknown][] }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: ({ dark }: { dark?: boolean }) => <span data-toggle={dark ? "dark" : "light"} /> }));
vi.mock("wouter", () => ({ Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));
vi.mock("@/lib/trpc", () => {
  const mutation = (name: string) => ({ useMutation: () => ({ mutate: (input?: unknown) => { state.calls.push([name, input]); }, isPending: false, error: null, data: undefined }) });
  return { trpc: { useUtils: () => ({ storePublishing: { mine: { invalidate: () => undefined } } }), storePublishing: { mine: { useQuery: () => ({ data: state.data, error: null }) }, picture: { useQuery: () => ({ data: { dataUrl: "data:image/png;base64,AAAA" } }) }, look: mutation("look"), prepare: mutation("prepare"), join: mutation("join"), joined: mutation("joined"), unlink: mutation("unlink"), approve: mutation("approve"), change: mutation("change") } } };
});
import MyPosts from "./MyPosts";

const post = { id: "0b7a3c58-2f2e-4c55-9d7b-3c8f6b2a1e01", caption: "كيكة اليوم", platforms: ["instagram"], publishAt: "2027-01-07T14:30:00.000Z", seen: "a".repeat(64), status: "waiting", targets: [] as unknown[] };
const page = (extra: object = {}) => ({ ready: true, allowed: true, audiences: [] as string[], links: [{ platform: "instagram", status: "linked", handle: "shop.example" }], posts: [post], ...extra });
const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;
afterEach(() => { cleanup(); state.calls = []; window.history.replaceState({}, "", "/"); });

describe("the customer's posts page", () => {
  it("approves exactly the version on screen, with one press", () => {
    state.data = page(); render(<MyPosts />);
    expect(screen.getByText(/5:30|17:30/)).toBeTruthy(); // Riyadh's hour, whatever the phone's zone
    fireEvent.click(button("وافق وانشره في موعده"));
    expect(state.calls).toContainEqual(["approve", { postId: post.id, seen: post.seen, tiktokPrivacy: null }]);
  });
  it("the store's owner reads where the trial post will be before he links, and gets its button after", () => {
    state.data = page({ trial: true, links: [], posts: [] }); const first = render(<MyPosts />);
    expect(screen.getByText("اربط حساباً، ثم يظهر منشور التجربة هنا.")).toBeTruthy(); expect(screen.queryByText(/لا منشور ينتظرك/)).toBeNull();
    expect(screen.queryByRole("button", { name: "اعرض منشور التجربة" })).toBeNull();
    expect(document.querySelector("[data-toggle]")!.getAttribute("data-toggle")).toBe("dark"); // the navy store ground: the light switch drew white words on white
    first.unmount();
    state.data = page({ trial: true, posts: [] }); render(<MyPosts />);
    expect(button("اعرض منشور التجربة")).toBeTruthy(); expect(document.querySelector("[data-empty]")).toBeNull();
  });
  it("a customer with no post reads that there is none", () => { state.data = page({ trial: false, links: [], posts: [] }); render(<MyPosts />); expect(screen.getByText(/لا منشور ينتظرك/)).toBeTruthy(); });
  it("TikTok: nothing is chosen for them, and the press waits for their choice", () => {
    state.data = page({ audiences: ["PUBLIC_TO_EVERYONE"], posts: [{ ...post, platforms: ["tiktok"] }] }); render(<MyPosts />);
    expect(button("وافق وانشره في موعده").disabled).toBe(true);
  });
  it("a published post shows its link and nothing to stop; a failed one says why in plain words", () => {
    state.data = page({ posts: [{ ...post, status: "approved", targets: [{ platform: "instagram", status: "published", url: "https://www.instagram.com/p/Example1/", reason: null }] }] });
    const first = render(<MyPosts />);
    expect(screen.getByText(/إنستغرام: نُشر/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /افتح المنشور/ }).getAttribute("href")).toBe("https://www.instagram.com/p/Example1/");
    expect(screen.queryByRole("button", { name: "لا تنشره" })).toBeNull();
    first.unmount();
    state.data = page({ posts: [{ ...post, status: "approved", targets: [{ platform: "instagram", status: "failed", url: null, reason: "reconnect" }] }] }); render(<MyPosts />);
    expect(screen.getByText(/انتهى إذن النشر/)).toBeTruthy();
  });
  it("back from the consent page it asks the server what happened, and unlinking takes a second press", () => {
    window.history.replaceState({}, "", "/my-posts?joined=instagram&connected=instagram"); state.data = page(); render(<MyPosts />);
    expect(state.calls).toContainEqual(["joined", { platform: "instagram" }]); expect(window.location.search).toBe("");
    fireEvent.click(button("افصل الحساب")); expect(state.calls.some(call => call[0] === "unlink")).toBe(false);
    fireEvent.click(button("افصله وأوقف منشوراته المنتظرة")); expect(state.calls).toContainEqual(["unlink", { platform: "instagram" }]);
  });
});
