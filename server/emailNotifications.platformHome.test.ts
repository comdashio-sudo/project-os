import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PLATFORM_HOME, linkTo } from "./emailNotifications";

// Owner, 2026-12-27: «لا اريد للي داخل المنصة ان يروا المتجر ابداً». The mails the platform sends its people (approvals waiting, the daily digest) used to link
// the site's root, which is the store; they link the workspace.
describe("the platform's mails link the workspace, never the store (owner, 2026-12-27)", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it("names the workspace as the platform's home in a mail", () => {
    expect(PLATFORM_HOME).toBe("/workspace");
  });
  it("links no mail to the site's root", () => {
    const source = readFileSync(join(__dirname, "emailNotifications.ts"), "utf8");
    expect(source).not.toMatch(/linkTo\(\s*["'`]\/["'`]\s*\)/);
    expect(source).toContain("approvalsWaitingEmail({ queues, link: linkTo(PLATFORM_HOME) })");
    expect(source).toContain("dailyDigestEmail({ date: window.day, projects: digest, link: linkTo(PLATFORM_HOME) })");
  });
  it("builds the full address on the configured site", () => {
    vi.stubEnv("APP_BASE_URL", "https://app.example.test/");
    expect(linkTo(PLATFORM_HOME)).toBe("https://app.example.test/workspace");
  });
});
