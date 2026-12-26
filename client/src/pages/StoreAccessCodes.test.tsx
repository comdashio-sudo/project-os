// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { accessLength, freeAccessMessage } from "@/components/store/accessLength";

const state = vi.hoisted(() => ({ overview: { data: undefined as unknown, error: null as unknown }, create: vi.fn(), reveal: vi.fn(), setActive: vi.fn(), endAccess: vi.fn() }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
// a mutation that answers at once with what the server would
const mutation = vi.hoisted(() => (spy: (input: unknown) => unknown) => ({ useMutation: (options?: { onSuccess?: (result: unknown) => void }) => ({ mutate: (input: unknown) => { const result = spy(input); if (result) options?.onSuccess?.(result); }, isPending: false, error: null }) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({ storeAccess: { overview: { invalidate: vi.fn() } } }),
  storeAccess: { overview: { useQuery: () => state.overview }, create: mutation(state.create), reveal: mutation(state.reveal), setActive: mutation(state.setActive), endAccess: mutation(state.endAccess) },
} }));
import StoreAccessCodes from "./StoreAccessCodes";

const tools = [{ id: "ZERO_DATA_ENTRY", name: { ar: "صفر إدخال", en: "Zero", ur: "Zero" }, open: false }, { id: "INVEST", name: { ar: "الاستثمار", en: "Invest", ur: "Invest" }, open: true }];
const code = (id: string, extra: Record<string, unknown> = {}) => ({ id, product: "INVEST", lengthCount: 2, lengthUnit: "month", maxPeople: 3, usableUntil: "2027-01-23T20:59:59.999Z", note: "", active: true, createdAt: "2026-12-24T10:00:00.000Z", state: "ready", people: [], ...extra });
const show = (codes: unknown[], list = tools) => { state.overview = { data: { allowed: true, tools: list, codes }, error: null }; };

afterEach(() => { cleanup(); vi.clearAllMocks(); state.create.mockReset(); state.reveal.mockReset(); state.overview = { data: undefined, error: null }; });

describe("the owner's free-access codes page (2026-12-24)", () => {
  it("shows nothing but a plain refusal to anyone who is not the store owner", () => {
    state.overview = { data: { allowed: false }, error: null };
    const { container } = render(<StoreAccessCodes />);
    expect(screen.getByRole("alert").textContent).toBe("هذه الشاشة لمالك المتجر وحده.");
    expect(container.querySelector("form")).toBeNull();
  });

  it("makes a code with one press on the safe defaults: an open tool, one month, one person, thirty days", async () => {
    show([]);
    const user = userEvent.setup();
    const { container } = render(<StoreAccessCodes />);
    // the date box may show the month first: the same day stands under it in words
    expect(container.querySelector("[data-until-words]")?.textContent).toMatch(/^\d{1,2} [\u0600-\u06ff]+ \d{4}$/);
    await user.click(container.querySelector('[data-cta="create-code"]') as HTMLElement);
    expect(state.create).toHaveBeenCalledTimes(1);
    const sent = state.create.mock.calls[0][0] as { usableUntil: string };
    expect(sent).toMatchObject({ product: "INVEST", lengthCount: 1, lengthUnit: "month", maxPeople: 1, note: "" });
    const days = (Date.parse(sent.usableUntil) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29);
    expect(days).toBeLessThanOrEqual(31);
    expect(sent.usableUntil).toMatch(/T20:59:59\.999Z$/); // the last moment of that day in Riyadh
  });

  it("shows the new code to copy, and a message for the customer with the tool, the length, the code and where to enter it", async () => {
    show([code("c1")]);
    state.create.mockReturnValue({ id: "c1", code: "ABCD-EFGH-JKMN" });
    const user = userEvent.setup();
    const { container } = render(<StoreAccessCodes />);
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    await user.click(container.querySelector('[data-cta="create-code"]') as HTMLElement);
    expect(container.querySelector("[data-new-code] code")?.textContent).toBe("ABCD-EFGH-JKMN");
    await user.click(container.querySelector('[data-cta="copy-code"]') as HTMLElement);
    expect(writeText).toHaveBeenLastCalledWith("ABCD-EFGH-JKMN");
    await user.click(container.querySelector('[data-cta="copy-message"]') as HTMLElement);
    const message = writeText.mock.calls.at(-1)![0];
    for (const part of ["الاستثمار", "شهران", "ABCD-EFGH-JKMN", "/redeem", "بلا دفع ولا بطاقة"]) expect(message).toContain(part);
    // the code stays out of the address
    expect(message).not.toMatch(/redeem\S*ABCD/);
  });

  it("lists each code with its state and who used it; stops a code, and ends one person's access only after a second press", async () => {
    show([code("c1", { people: [{ grantId: "g1", email: "ahmad@example.test", startsAt: "2026-12-24T10:00:00.000Z", endsAt: "2027-02-24T10:00:00.000Z", open: true, endedEarly: false }] }), code("c2", { state: "stopped", active: false })]);
    const user = userEvent.setup();
    const { container } = render(<StoreAccessCodes />);
    const first = container.querySelector('[data-access-code="c1"]') as HTMLElement;
    expect(first.textContent).toContain("استعمله 1 من 3");
    expect(first.textContent).toContain("ahmad@example.test");
    expect(first.querySelector("code")).toBeNull();
    await user.click(first.querySelector('[data-cta="toggle-code"]') as HTMLElement);
    expect(state.setActive).toHaveBeenCalledWith({ id: "c1", active: false });
    await user.click(container.querySelector('[data-access-code="c2"] [data-cta="toggle-code"]') as HTMLElement);
    expect(state.setActive).toHaveBeenLastCalledWith({ id: "c2", active: true });
    await user.click(first.querySelector('[data-cta="end-access"]') as HTMLElement);
    expect(state.endAccess).not.toHaveBeenCalled();
    await user.click(first.querySelector('[data-cta="confirm-end"]') as HTMLElement);
    expect(state.endAccess).toHaveBeenCalledWith({ grantId: "g1" });
  });

  it("says plainly that a code does not open a tool closed to customers' files", () => {
    show([], tools.map(tool => ({ ...tool, open: false })));
    const all = render(<StoreAccessCodes />);
    expect(all.container.querySelector("[data-all-closed]")?.textContent).toContain("والكود لا يفتحها للعميل قبل ذلك");
    all.unmount();
    show([code("c1", { product: "ZERO_DATA_ENTRY", state: "tool_closed" })]);
    const some = render(<StoreAccessCodes />);
    expect(some.container.querySelector("[data-all-closed]")).toBeNull();
    expect(some.container.querySelector('[data-access-code="c1"]')?.textContent).toContain("ينتظر فتح الأداة");
  });

  it("counts days and months as people say them", () => {
    expect([1, 2, 3, 6, 11, 12, 24].map(n => accessLength(n, "month", "ar"))).toEqual(["شهر", "شهران", "3 أشهر", "6 أشهر", "11 شهراً", "سنة", "24 شهراً"]);
    expect([1, 2, 7, 10, 14, 100, 103].map(n => accessLength(n, "day", "ar"))).toEqual(["يوم", "يومان", "أسبوع", "10 أيام", "14 يوماً", "100 يوم", "103 أيام"]);
    expect([1, 2, 12].map(n => accessLength(n, "month", "en"))).toEqual(["1 month", "2 months", "1 year"]);
    expect(freeAccessMessage({ tool: "Invest", length: "1 month", code: "X", link: "L", until: "D" }, "en")).toContain("No payment and no card");
  });
});
