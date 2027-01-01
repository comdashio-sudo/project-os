/** @vitest-environment jsdom */
import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteBoundary } from "./RouteBoundary";

const state = vi.hoisted(() => ({ arabic: false, location: "/a", explode: true }));
vi.mock("wouter", () => ({ Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => <a href={href} className={className}>{children}</a>, useLocation: () => [state.location] }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: state.arabic, language: (state.arabic) ? "ar" : "en", isRtl: state.arabic }) }));
const reload = vi.hoisted(() => ({ calls: 0, failure: null as Error | null }));
function Page() { if (reload.failure) throw reload.failure; if (state.explode) throw new Error("page exploded"); return <p>page ok</p>; }
const sent: Array<{ url: string; body: { json: Record<string, unknown> } }> = [];

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  sent.length = 0; reload.calls = 0; reload.failure = null; window.sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => { sent.push({ url, body: JSON.parse(String(init.body)) }); return new Response("{}"); }));
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, pathname: "/projects/t/p/baseline", reload: () => { reload.calls += 1; } } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); state.arabic = false; state.location = "/a"; state.explode = true; });

describe("RouteBoundary (G-100)", () => {
  it("lets a healthy page through untouched", () => {
    state.explode = false;
    render(<RouteBoundary><Page /></RouteBoundary>);
    expect(screen.getByText("page ok")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("contains a page that fails to render: says so, offers the way out, and tries again on request", () => {
    render(<RouteBoundary><Page /></RouteBoundary>);
    expect(screen.getByRole("alert").textContent).toContain("This page could not be shown");
    // owner, 2026-12-27: the way out of a platform page is the workspace, never the site's root (the store)
    expect(screen.getByText("Back to the workspace").getAttribute("href")).toBe("/workspace");
    state.explode = false; // the cause is gone
    fireEvent.click(screen.getByText("Try again"));
    expect(screen.getByText("page ok")).toBeTruthy();
  });
  it("sends a platform page's way out to /workspace and keeps a store try-out's way back to the store (owner, 2026-12-27)", () => {
    for (const [location, home] of [["/projects/t/p/baseline", "/workspace"], ["/my-work/t", "/workspace"], ["/levels/t/company", "/workspace"], ["/try/profit-lens", "/"], ["/pay/intent-1", "/"], ["/zero-data-entry/try", "/"]] as const) {
      state.location = location;
      render(<RouteBoundary><Page /></RouteBoundary>);
      expect(screen.getByText("Back to the workspace").getAttribute("href"), location).toBe(home);
      cleanup();
    }
  });
  it("reports only the error name to the console, never its message (a message can carry data)", () => {
    render(<RouteBoundary><Page /></RouteBoundary>);
    const calls = (console.error as unknown as ReturnType<typeof vi.fn>).mock.calls.filter(call => call[0] === "[Route] render failed");
    expect(calls).toHaveLength(1);
    expect(calls[0].slice(0, 2)).toEqual(["[Route] render failed", "Error"]);
    expect(calls[0][2]).toMatch(/^R-[A-Z0-9]{5}$/);
    expect(JSON.stringify(calls)).not.toContain("page exploded");
  });
  it("starts clean when the person moves to another page", () => {
    const view = render(<RouteBoundary><Page /></RouteBoundary>);
    expect(screen.getByRole("alert")).toBeTruthy();
    state.explode = false; state.location = "/b";
    view.rerender(<RouteBoundary><Page /></RouteBoundary>);
    expect(screen.getByText("page ok")).toBeTruthy();
  });
  it("speaks Arabic right to left when the language is Arabic", () => {
    state.arabic = true;
    render(<RouteBoundary><Page /></RouteBoundary>);
    expect(screen.getByRole("alert").getAttribute("dir")).toBe("rtl");
    expect(screen.getByText("تعذّر عرض هذه الصفحة")).toBeTruthy();
  });
});

describe("every signed-in page goes through the boundary", () => {
  const app = readFileSync(join(__dirname, "..", "App.tsx"), "utf8");
  it("wraps the page in RouteBoundary inside the one withAuth that all signed-in routes use", () => {
    // The page may sit inside ProductShell (the one frame for company screens); the boundary still wraps the whole of it.
    expect(app).toMatch(/<RequireAuth><PermissionProvider tenantId=\{props\.params\?\.tenantId\}><RouteBoundary>[\s\S]*<Component \{\.\.\.props\} \/>[\s\S]*<\/RouteBoundary><\/PermissionProvider><\/RequireAuth>/);
  });
  it("routes every page except the public ones through withAuth", () => {
    const routed = Array.from(app.matchAll(/<Route path="[^"]*" component=\{(\w+)\}/g)).map(match => match[1]);
    const publicPages = new Set(["Home", "Root", "PlatformLanding", "Login", "NotFound", "AcceptInvitation", "Products", "ProductDetail", "Unsubscribe", "FreeVatTemplate", "ForCompanies", "StorePolicies", "Services", "ServiceDocuments"]); // ServiceDocuments (#993, 2026-12-25): the documents-to-Excel service page, a sample in the browser and the same public order form as Services, no tenant read. Services (2026-12-25): the public page of the done-for-you services, storefront prices and the contact form only, no tenant read. Products and ProductDetail: the public catalogue (GPT-D95, V4.0 §02), catalogue data only, no tenant read. Unsubscribe (D126): the one-click link in an invitation mail must work signed out; it only withdraws the consent its token names. FreeVatTemplate (2026-12-23): a free Excel template to download, static content only. StorePolicies: the store's public policies and the seller's published details, no person's data.
    expect(routed.length).toBeGreaterThan(15);
    // a tool closed to the buyer's own data (OWN_FILE_CLOSED) sends its page, before any sign-in, to the tool's public page; when open it is the withAuth page
    // the sample pages of two more services (2026-12-25), as ServiceDocuments: made-up data and the public order form only, no tenant read
    // StoreAssistant (2026-12-26): the store's automatic sales assistant, our written services and the same public order form, no tenant read
    for (const page of ["StoreAssistant", "ServiceDashboard", "ServiceAutomation", "ServiceSiteTest", "ServiceAppRepair", "ServiceBranchClosing", "ServiceMenu", "ServiceTeam", "ServiceMotion", "ServicePlan", "ServiceStaff", "ServiceSinnara", "ServiceInvite", "ServiceSite", "ServiceAgent", "ServiceReading", "ServiceDeck", "ServiceCv", "ServiceProfile", "ServiceVideoAd", "ServiceOffer", "ServiceMadeForYou", "ServiceMonth", "ServiceProductPictures", "ServiceShopAssistant", "ServiceBookingApp"]) publicPages.add(page);
    // the e-invoice month check (coordinator 2026-12-26): it runs in the visitor's own browser with no account and reads no tenant, so it is public; it
    // still sits behind its gate (ZDE_XML), and only its paid workbook asks the server, which checks the account itself
    expect(app).toMatch(/const ProtectedZeroDataEntryXml = closedOr\("ZDE_XML", "zero-data-entry", ZeroDataEntryXmlMonth\);/);
    publicPages.add("ProtectedZeroDataEntryXml");
    const unprotected = routed.filter(name => !publicPages.has(name) && !new RegExp(`const ${name} = (closedOr\\("[A-Z_]+", "[a-z-]+", |closedBySlug\\()?withAuth\\(`).test(app));
    expect(unprotected).toEqual([]);
  });
  it("the try-out sign-up (/try/<slug>) of a closed tool goes to the tool's lead form before any sign-in, like the tool's own screen", () => {
    expect(app).toContain('<Route path="/try/:slug" component={ProtectedTryTool} />');
    expect(app).toMatch(/const ProtectedTryTool = closedBySlug\(withAuth\(/);
    expect(app).toMatch(/const closedBySlug = [^\n]*ownFileOpenSlug\(props\.params\.slug\) \? <Page \{\.\.\.props\} \/> : <ClosedTry slug=\{props\.params\.slug\}><Page \{\.\.\.props\} \/><\/ClosedTry>/);
  });
});

describe("Q-56 (7): the error screen's code, and a page opened before a new release", () => {
  const chunkError = () => Object.assign(new TypeError("Failed to fetch dynamically imported module: /assets/ProjectBaseline-OLDHASH.js"), {});
  it("shows a short code and sends the same code, the error's name and the path — never the message — to the server", () => {
    render(<RouteBoundary><Page /></RouteBoundary>);
    const code = document.querySelector("[data-failure-code]")?.textContent ?? "";
    expect(code).toMatch(/^R-[A-Z0-9]{5}$/);
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe("/api/trpc/diagnostics.renderFailed");
    expect(sent[0].body.json).toEqual({ code, errorName: "Error", route: "/projects/t/p/baseline", chunk: false });
    expect(JSON.stringify(sent)).not.toContain("page exploded");
    expect(reload.calls).toBe(0); // an ordinary render failure never reloads
  });
  it("Q-84: a removed code file (the old release's name) never reloads the page; it says a new version is out, with its code, and stays until closed", () => {
    reload.failure = chunkError();
    render(<RouteBoundary><Page /></RouteBoundary>);
    expect(reload.calls).toBe(0);
    const notice = document.querySelector("[data-release-notice]");
    expect(notice?.textContent).toContain("A new version of the platform is out");
    expect(notice?.querySelector("[data-failure-code]")?.textContent).toMatch(/^R-[A-Z0-9]{5}$/);
    expect(sent[0].body.json.chunk).toBe(true);
    expect(document.querySelector("[data-release-notice]")).not.toBeNull(); // still there: nothing removes it but the person
  });
  it("Q-84: «Update now» is the person's own action, and «Close» takes the message away without reloading", () => {
    reload.failure = chunkError();
    render(<RouteBoundary><Page /></RouteBoundary>);
    fireEvent.click(document.querySelector("[data-release-update]") as HTMLElement);
    expect(reload.calls).toBe(1);
    reload.failure = null; state.explode = false;
    fireEvent.click(document.querySelector("[data-release-close]") as HTMLElement);
    expect(document.querySelector("[data-release-notice]")).toBeNull();
    expect(screen.getByText("page ok")).toBeTruthy();
    expect(reload.calls).toBe(1);
  });
  it("Q-84 Arabic: the message is right to left and in Arabic", () => {
    state.arabic = true; reload.failure = chunkError();
    render(<RouteBoundary><Page /></RouteBoundary>);
    const notice = document.querySelector("[data-release-notice]") as HTMLElement;
    expect(notice.getAttribute("dir")).toBe("rtl");
    expect(notice.textContent).toContain("صدرت نسخة جديدة من المنصة");
    expect(notice.textContent).toContain("حدّث الآن");
  });
});
