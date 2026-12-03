/** @vitest-environment jsdom */
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Q-84: a session that ends while the person works keeps the page (and what was typed) and offers sign-in in a new window; it never sends them away.
const auth = vi.hoisted(() => ({ loading: false, user: { id: 1, name: "Synthetic" } as null | { id: number; name: string } }));
const nav = vi.hoisted(() => ({ startLogin: 0 }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ loading: auth.loading, user: auth.user }) }));
vi.mock("@/const", () => ({ startLogin: () => { nav.startLogin += 1; }, loginPath: (next?: string) => `/login?next=${next}` }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isRtl: true, isArabic: true }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { useUtils: () => ({ auth: { me: { invalidate: vi.fn() } } }) } }));
vi.mock("@/components/DashboardLayoutSkeleton", () => ({ DashboardLayoutSkeleton: () => null }));
vi.mock("@/components/MfaGate", () => ({ MfaGate: ({ children }: { children: unknown }) => children }));
import RequireAuth from "./RequireAuth";

function Draft() { const [value, setValue] = React.useState(""); return <textarea aria-label="draft" value={value} onChange={event => setValue(event.target.value)} />; }

beforeEach(() => { auth.loading = false; auth.user = { id: 1, name: "Synthetic" }; nav.startLogin = 0; });
afterEach(cleanup);

describe("RequireAuth (Q-84)", () => {
  it("the session ending mid-work keeps the page and the typed draft, shows the notice, and does not send the person to the sign-in page", async () => {
    const { rerender } = render(<RequireAuth><Draft /></RequireAuth>);
    const draft = await screen.findByLabelText("draft") as HTMLTextAreaElement;
    fireEvent.change(draft, { target: { value: "مسودة لم تُحفظ" } });
    auth.user = null;
    await act(async () => { rerender(<RequireAuth><Draft /></RequireAuth>); });
    expect((screen.getByLabelText("draft") as HTMLTextAreaElement).value).toBe("مسودة لم تُحفظ");
    expect(document.querySelector("[data-session-ended]")?.textContent).toContain("انتهت جلستك");
    expect(nav.startLogin).toBe(0);
  });
  it("the sign-in action opens the sign-in page in a new window, back to this page", async () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    const { rerender } = render(<RequireAuth><Draft /></RequireAuth>);
    await screen.findByLabelText("draft");
    auth.user = null;
    await act(async () => { rerender(<RequireAuth><Draft /></RequireAuth>); });
    fireEvent.click(document.querySelector("[data-session-sign-in]") as HTMLElement);
    expect(open).toHaveBeenCalledWith(expect.stringContaining("/login?next="), "_blank", "noopener");
  });
  it("NEGATIVE: a visitor never signed in in this tab still goes to the sign-in page (nothing on screen to lose)", async () => {
    auth.user = null;
    render(<RequireAuth><Draft /></RequireAuth>);
    expect(nav.startLogin).toBe(1);
    expect(document.querySelector("[data-session-ended]")).toBeNull();
  });
});
