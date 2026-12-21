// @vitest-environment jsdom
// D126: the Autopilot preview screen — sends the chosen file to autopilot.preview, shows the tabs, the alert and the draft, shows the trial, and offers no export.
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ mutate: vi.fn(), state: { data: undefined as unknown, error: null as unknown, isPending: false } }));
vi.mock("@/lib/trpc", () => ({ trpc: { autopilot: { preview: { useMutation: () => ({ mutate: h.mutate, reset: vi.fn(), data: h.state.data, error: h.state.error, isPending: h.state.isPending }) } } } }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar" }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => null }));
import AutopilotPreview from "./AutopilotPreview";

afterEach(() => { cleanup(); h.mutate.mockReset(); h.state.data = undefined; h.state.error = null; });
const answer = (state: "none" | "active" | "paid", endsAt: string | null = null) => ({
  preview: { ok: true, statusLabel: "مقروء — فيه أخطاء", template: "تقرير موقع يومي", errors: 1, warnings: 0, draft: "السلام عليكم،\nالمكتوب 22 ومجموع الأسطر 20.",
    tabs: [{ key: "issues", name: "التنبيهات", headers: ["الملف", "التنبيه", "التفاصيل"], rows: [["r.docx", "الإجمالي المكتوب في الملف لا يساوي مجموع الأسطر", "total: 20 ≠ 22"]], totalRows: 1 }] },
  trial: { state, endsAt },
});

describe("AutopilotPreview (D126)", () => {
  it("sends the chosen file and nothing else", async () => {
    const { container } = render(<AutopilotPreview />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File([new Uint8Array([80, 75, 3, 4])], "r.docx")] } });
    expect(screen.getByTestId("step-line").textContent).toBe("استلمنا الملف. اضغط «اعرض المعاينة» لتبدأ.");
    fireEvent.click(screen.getByRole("button", { name: "اعرض المعاينة" }));
    await waitFor(() => expect(h.mutate).toHaveBeenCalledWith({ fileName: "r.docx", fileBase64: "UEsDBA==", language: "ar" }));
  });

  it("shows the alert, the draft and the minutes left, and has no export, download or save control", () => {
    h.state.data = answer("active", new Date(Date.now() + 29 * 60_000 + 5_000).toISOString());
    render(<AutopilotPreview />);
    expect(screen.getByText("total: 20 ≠ 22")).toBeTruthy();
    expect(screen.getByText(/المكتوب 22 ومجموع الأسطر 20/)).toBeTruthy();
    expect(screen.getByTestId("trial-line").textContent).toBe("تجربتك تنتهي بعد 30 دقيقة");
    expect(screen.queryByRole("button", { name: /تصدير|تنزيل|حفظ|Export|Download/ })).toBeNull();
    expect(screen.getByText(/لا يُخصم أي مبلغ تلقائياً/)).toBeTruthy();
  });

  it("explains, before any file, that nothing is linked or kept and when the 30 minutes start", () => {
    render(<AutopilotPreview />);
    expect(screen.getByText(/لا تربط بريدك ولا تكتب في Google ولا تحفظ ملفك/)).toBeTruthy();
    expect(screen.getByTestId("trial-line").textContent).toMatch(/عند أول معاينة ناجحة/);
  });

  it("shows the server's message when the trial has ended", () => {
    h.state.error = { data: { projectError: { messages: { ar: "انتهت مدة تجربتك لهذا المنتج (30 دقيقة).", en: "ended", ur: "ended" } } } };
    render(<AutopilotPreview />);
    expect(screen.getByRole("alert").textContent).toMatch(/انتهت مدة تجربتك/);
  });
});
