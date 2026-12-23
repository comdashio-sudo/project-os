// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { ctaName, installVisitStats } from "./visitStats";

afterEach(() => { delete window.va; delete window.vaq; document.head.innerHTML = ""; document.body.innerHTML = ""; });

describe("visitor measurement (coordinator, 2026-12-23)", () => {
  it("does nothing outside the live site", () => {
    expect(installVisitStats({ on: false })).toBe(false);
    expect(window.va).toBeUndefined();
    expect(document.querySelector('script[src="/_vercel/insights/script.js"]')).toBeNull();
  });
  it("loads Vercel's own script from the site's address, once", () => {
    expect(installVisitStats({ on: true })).toBe(true);
    expect(installVisitStats({ on: true })).toBe(false);
    expect(document.querySelectorAll('script[src="/_vercel/insights/script.js"]').length).toBe(1);
  });
  it("sends a pressed store button by its name and the page's path, and nothing typed", () => {
    installVisitStats({ on: true });
    document.body.innerHTML = '<form><input name="phone" value="0551234567"><button data-cta="lead-submit"><span id="inner">Send</span></button></form><a data-cta="x y@z">bad</a>';
    (document.getElementById("inner") as HTMLElement).click();
    (document.querySelector('[data-cta="x y@z"]') as HTMLElement).click();
    expect(window.vaq).toEqual([["event", { name: "cta", data: { cta: "lead-submit", path: "/" } }]]);
    expect(JSON.stringify(window.vaq)).not.toContain("0551234567");
  });
  it("keeps only plain button names", () => {
    expect(ctaName("hero-trial")).toBe("hero-trial");
    expect(ctaName("a@b.com")).toBeNull();
    expect(ctaName("")).toBeNull();
  });
});
