// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ prepare: vi.fn(async (_input: unknown) => ({ id: "1" })), prepareVideo: vi.fn(async (_input: unknown) => ({ id: "2" })), videoUpload: vi.fn(async () => ({ key: "store-videos/a.mp4", url: "https://files.supabase.co/a", headers: { "Content-Type": "video/mp4" }, maxBytes: 1 })) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("@/lib/trpc", () => ({ trpc: { storePublishing: Object.fromEntries(Object.entries(calls).map(([name, mutateAsync]) => [name, { useMutation: () => ({ mutateAsync, error: null }) }])) } }));
import { StoreAdminPosts } from "./StoreAdminPosts";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); for (const call of Object.values(calls)) call.mockClear(); });
const write = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const put = (label: RegExp, name: string, type: string) => fireEvent.change(screen.getByLabelText(label), { target: { files: [new File(["abc"], name, { type })] } });
const send = () => screen.getByRole("button", { name: "ضعه أمام العميل" }) as HTMLButtonElement;

describe("a finished post put in front of a customer", () => {
  it("a picture goes with its text, apps and Riyadh hour; nothing is sent while something is missing", async () => {
    render(<StoreAdminPosts />);
    expect(send().disabled).toBe(true);
    write(/بريد حساب العميل/, "shop@example.com"); write(/النص/, "عرض اليوم"); write(/موعد النشر/, "2027-01-05T18:00"); put(/^الصورة/, "a.jpg", "image/jpeg"); expect(send().disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "إنستغرام" })); expect(send().disabled).toBe(false); fireEvent.click(send());
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("ينتظر موافقته"));
    expect(calls.prepare).toHaveBeenCalledWith({ email: "shop@example.com", caption: "عرض اليوم", image: "YWJj", imageTall: null, platforms: ["instagram"], publishAt: "2027-01-05T15:00:00.000Z" });
  });
});
