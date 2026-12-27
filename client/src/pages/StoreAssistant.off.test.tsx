// @vitest-environment jsdom
import React from "react";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@shared/assistantSwitch", () => ({ ASSISTANT_OPEN: false, UNDER_CHECK_BUYER_MAIL: false }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: false, settled: true }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true, setLanguage: vi.fn() }) }));
vi.mock("@/contexts/accountLanguage", () => ({ useAccountLanguage: () => ({ signedIn: false, save: vi.fn() }) }));
vi.mock("@/const", () => ({ startLogin: vi.fn() }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => ["/", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { vatPercent: 15, items: [] }, isLoading: false, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) } } } }));
import Products from "./Products";
import Services from "./Services";
import StoreAssistant from "./StoreAssistant";

afterEach(cleanup);
const toAssistant = (box: HTMLElement) => box.querySelectorAll('a[href^="/assistant"], [data-cta="assistant"]').length;

describe("the assistant switched off", () => {
  it("its address shows the services page, not the assistant", () => {
    const { container } = render(<StoreAssistant />);
    expect(container.querySelector(".sa-talk")).toBeNull();
    expect(container.querySelector('a[href^="/services/"]')).not.toBeNull();
    expect(toAssistant(container)).toBe(0);
  });
  it("neither the store's front, under its search, nor the services page links to it", () => {
    expect(toAssistant(render(<Products />).container)).toBe(0);
    cleanup();
    expect(toAssistant(render(<Services />).container)).toBe(0);
  });
  it("no other page of the app has a link of its own to it: every one stands in a file that reads the switch", () => {
    const root = path.resolve(process.cwd(), "client/src"), linked = (readdirSync(root, { recursive: true }) as string[])
      .filter(file => /\.tsx?$/.test(file) && !/\.test\./.test(file))
      .filter(file => /(href|to)=["'{`]+\/assistant|navigate\(["'`]\/assistant/.test(readFileSync(path.join(root, file), "utf8")));
    expect(linked.length).toBeGreaterThan(0);
    for (const file of linked) expect(readFileSync(path.join(root, file), "utf8"), file).toContain("ASSISTANT_OPEN");
  });
});
