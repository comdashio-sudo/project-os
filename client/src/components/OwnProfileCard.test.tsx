// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OwnProfileCard } from "./OwnProfileCard";

const state = vi.hoisted(() => ({
  data: { jobTitle: null, phone: null, avatar: null, signature: null } as { jobTitle: string | null; phone: string | null; avatar: string | null; signature: string | null },
  isError: false, saved: [] as unknown[], fail: null as string | null, image: null as string | null,
}));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false, isRtl: false }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/lib/profileImage", () => ({ photoDataUrl: async () => state.image, signatureDataUrl: async () => state.image }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ userProfile: { get: { setData: (_key: undefined, data: typeof state.data) => { state.data = data; } } } }),
  userProfile: {
    get: { useQuery: () => ({ data: state.data, isError: state.isError }) },
    save: { useMutation: (options: { onSuccess?: (data: unknown) => void; onError?: (error: Error) => void }) => ({
      isPending: false,
      mutate: (input: Record<string, unknown>, extra?: { onSuccess?: () => void }) => {
        state.saved.push(input);
        if (state.fail) { options.onError?.(new Error(state.fail)); return; }
        options.onSuccess?.({ ...state.data, ...input }); extra?.onSuccess?.();
      },
    }) },
  },
} }));

beforeEach(() => { state.data = { jobTitle: null, phone: null, avatar: null, signature: null }; state.isError = false; state.saved = []; state.fail = null; state.image = "data:image/jpeg;base64,/9j/AAAA"; });
afterEach(() => cleanup());
const file = (type = "image/png") => new File([new Uint8Array([1, 2, 3])], "a.png", { type });

describe("OwnProfileCard", () => {
  it("saves a chosen photo, and removes it", async () => {
    const user = userEvent.setup({ delay: null });
    const { rerender } = render(<OwnProfileCard />);
    expect(screen.getByText("No photo saved.")).toBeTruthy();
    await user.upload(screen.getByLabelText("Choose a photo"), file());
    await waitFor(() => expect(state.saved).toEqual([{ avatar: "data:image/jpeg;base64,/9j/AAAA" }]));
    rerender(<OwnProfileCard />);
    expect(screen.getByAltText("Your profile photo")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Remove photo" }));
    expect(state.saved.at(-1)).toEqual({ avatar: null });
  });
  it("says so and saves nothing when the file cannot be turned into a small picture", async () => {
    state.image = null;
    const user = userEvent.setup({ delay: null });
    render(<OwnProfileCard />);
    await user.upload(screen.getByLabelText("Upload a signature picture"), file());
    expect((await screen.findByRole("alert")).textContent).toContain("still too large");
    expect(state.saved).toEqual([]);
  });
  it("shows the server's refusal in the person's language", async () => {
    state.fail = "PROJECT_OS_PROFILE_IMAGE_TOO_LARGE";
    const user = userEvent.setup({ delay: null });
    render(<OwnProfileCard />);
    await user.upload(screen.getByLabelText("Choose a photo"), file());
    expect((await screen.findByRole("alert")).textContent).toContain("150 KB");
  });
  it("asks for a drawing before saving a signature, then saves the drawn one", async () => {
    const user = userEvent.setup({ delay: null });
    render(<OwnProfileCard />);
    await user.click(screen.getByRole("button", { name: "Draw a signature" }));
    await user.click(screen.getByRole("button", { name: "Save signature" }));
    expect(screen.getByRole("alert").textContent).toContain("Draw your signature first");
    expect(state.saved).toEqual([]);
    const pad = screen.getByRole("img", { name: "Signature drawing area" });
    // jsdom has no canvas: the pad still records that the person drew, and hands over whatever the canvas exports
    (pad as HTMLCanvasElement).toDataURL = () => "data:image/png;base64,iVBORw0KGgo=";
    fireEvent.pointerDown(pad, { clientX: 5, clientY: 5, pointerId: 1 });
    await user.click(screen.getByRole("button", { name: "Save signature" }));
    expect(state.saved).toEqual([{ signature: "data:image/png;base64,iVBORw0KGgo=" }]);
    expect(screen.queryByRole("img", { name: "Signature drawing area" })).toBeNull();
  });
  it("tells the person when their saved details cannot be read", () => {
    state.isError = true;
    render(<OwnProfileCard />);
    expect(screen.getByRole("alert").textContent).toContain("cannot be loaded");
  });
});
