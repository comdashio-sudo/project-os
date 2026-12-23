// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ mutate: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("wouter", () => ({ useLocation: () => ["/zero-data-entry/try", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { rate: { useMutation: () => ({ mutate: state.mutate, isPending: false, isError: false }) } } } }));
import { RatingBar } from "./RatingBar";

afterEach(() => { cleanup(); state.mutate.mockClear(); });

describe("the rating after a use (owner's order 2026-12-23)", () => {
  it("sends the stars with one tap, no sign-up and nothing else to fill", async () => {
    const user = userEvent.setup();
    render(<RatingBar product="ZERO_DATA_ENTRY" />);
    await user.click(screen.getByRole("radio", { name: "5 من 5" }));
    expect(state.mutate).toHaveBeenCalledWith({ product: "ZERO_DATA_ENTRY", stars: 5, page: "/zero-data-entry/try", language: "ar" });
    expect(screen.queryByText("ما الذي لم يعجبك؟")).toBeNull();
  });

  it("below five, offers quick reasons and sends them with one more tap", async () => {
    const user = userEvent.setup();
    render(<RatingBar product="ZERO_DATA_ENTRY" />);
    await user.click(screen.getByRole("radio", { name: "2 من 5" }));
    await user.click(screen.getByRole("button", { name: "بطيء" }));
    await user.click(screen.getByRole("button", { name: "أرسل الملاحظة" }));
    expect(state.mutate).toHaveBeenLastCalledWith(expect.objectContaining({ stars: 2, reasons: ["slow"] }), expect.anything());
  });
});
