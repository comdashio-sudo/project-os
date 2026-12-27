// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@shared/assistantSwitch", () => ({ ASSISTANT_OPEN: false }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>, useParams: () => ({}), useLocation: () => ["/assistant", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({ trpc: { storeCommerce: { storefront: { useQuery: () => ({ data: { items: [] }, isError: false }) }, lead: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null }) } } } }));
import StoreAssistant from "./StoreAssistant";

afterEach(cleanup);

it("switched off, the assistant's address shows the services page and nothing links to the assistant", () => {
  const { container } = render(<StoreAssistant />);
  expect(container.querySelector(".sa-talk")).toBeNull();
  expect(container.querySelector('a[href^="/services/"]')).not.toBeNull();
  expect(container.querySelector('a[href^="/assistant"]')).toBeNull();
});
