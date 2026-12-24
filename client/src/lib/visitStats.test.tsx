// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { beforeSend, countsOn, ctaName, installVisitStats, redactUrl } from "./visitStats";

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
    expect(window.vaq?.filter(item => item[0] === "event")).toEqual([["event", { name: "cta", data: { cta: "lead-submit", path: "/" } }]]);
    expect(JSON.stringify(window.vaq)).not.toContain("0551234567");
  });
  it("keeps only plain button names", () => {
    expect(ctaName("hero-trial")).toBe("hero-trial");
    expect(ctaName("a@b.com")).toBeNull();
    expect(ctaName("")).toBeNull();
  });
  // the production build served from a CI runner or a local server has no counting script: loading it there is a refused script in the console
  it("counts only on the live address and Vercel's own deployments", () => {
    for (const host of ["dashio.tasleemsa.com", "dashio-abc123-comdashio-sudos-projects.vercel.app", "DASHIO.tasleemsa.com"]) expect(countsOn(host), host).toBe(true);
    for (const host of ["127.0.0.1", "localhost", "app.tasleemsa.com", "evil.example", "dashio.tasleemsa.com.evil.example", "vercel.app"]) expect(countsOn(host), host).toBe(false);
  });
  // V7 privacy review, 2026-12-23: Vercel's script sends the whole address, and /accept-invitation?token=, a sign-in ?code= and Supabase's #access_token ride in it
  it("sends no query string or fragment but the utm_* tags: an invitation token, a sign-in code or an access token never leaves", () => {
    installVisitStats({ on: true });
    expect(window.vaq?.[0]).toEqual(["beforeSend", beforeSend]); // registered before the first page view
    expect(redactUrl("https://dashio.tasleemsa.com/accept-invitation?token=secret123")).toBe("https://dashio.tasleemsa.com/accept-invitation");
    expect(redactUrl("https://dashio.tasleemsa.com/auth/callback#access_token=abc&refresh_token=def")).toBe("https://dashio.tasleemsa.com/auth/callback");
    expect(redactUrl("https://dashio.tasleemsa.com/products?utm_source=tiktok&utm_campaign=zde_1&code=999&phone=0551234567")).toBe("https://dashio.tasleemsa.com/products?utm_source=tiktok&utm_campaign=zde_1");
    expect(redactUrl("https://dashio.tasleemsa.com/products?utm_source=a%40b.com")).toBe("https://dashio.tasleemsa.com/products");
    expect(beforeSend({ type: "pageview", url: "https://dashio.tasleemsa.com/login?next=%2Ftry%2Fx&code=1" })).toEqual({ type: "pageview", url: "https://dashio.tasleemsa.com/login" });
    expect(beforeSend({ url: "not a url" })).toBeNull();
  });
});
