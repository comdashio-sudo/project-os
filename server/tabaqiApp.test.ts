import type { Request, Response } from "express";
import { describe, expect, it } from "vitest";
import { tabaqiAppHandler } from "./tabaqiApp";
import { readTabaqiPage, tabaqiPolicy, TABAQI_PERMISSIONS_POLICY } from "./tabaqiPage";

// طبقي's app reaches its buyer only: no sign-in goes to sign in, a signed-in visitor who has not bought it goes to the product page, a failed read
// opens nothing, and the buyer gets the page with its own policy and never a copy kept by the browser or a search engine.
const run = async (gate: Parameters<typeof tabaqiAppHandler>[0]) => {
  const out = { status: 0, headers: {} as Record<string, string>, location: "", body: "" };
  const res = {
    setHeader(name: string, value: string) { out.headers[name.toLowerCase()] = value; return this; },
    redirect(status: number, location: string) { out.status = status; out.location = location; return this; },
    status(status: number) { out.status = status; return this; },
    type(value: string) { out.headers["content-type"] = value; return this; },
    send(body: string) { out.body = body; return this; },
  } as unknown as Response;
  await tabaqiAppHandler(gate, () => ({ html: "<p>app</p>", policy: "script-src 'self'" }))({ headers: {} } as Request, res);
  return out;
};

describe("GET /tabaqi/app", () => {
  it("sends a visitor who is not signed in to sign in, and back here after", async () => {
    const out = await run({ signedIn: async () => null, paid: async () => true });
    expect([out.status, out.location, out.body]).toEqual([303, "/login?next=%2Ftabaqi%2Fapp", ""]);
    expect([out.headers["cache-control"], out.headers["x-robots-tag"]]).toEqual(["no-store", "noindex, nofollow"]);
  });
  it("sends a signed-in visitor who has not bought it to the product page", async () => {
    const out = await run({ signedIn: async () => ({ id: 7 }), paid: async () => false });
    expect([out.status, out.location, out.body]).toEqual([303, "/tabaqi?not-bought=1#buy", ""]);
  });
  it("opens nothing when the purchase cannot be read", async () => {
    const out = await run({ signedIn: async () => ({ id: 7 }), paid: async () => { throw new Error("db down"); } });
    expect(out.status).toBe(503); expect(out.body).not.toContain("app");
  });
  it("gives the buyer the page, with its own policy and the microphone", async () => {
    const out = await run({ signedIn: async () => ({ id: 7 }), paid: async () => true });
    expect([out.status, out.body, out.headers["content-security-policy"], out.headers["permissions-policy"], out.headers["cache-control"]]).toEqual([200, "<p>app</p>", "script-src 'self'", TABAQI_PERMISSIONS_POLICY, "no-store"]);
    expect(TABAQI_PERMISSIONS_POLICY).toContain("microphone=(self)");
  });
});

describe("طبقي's page", () => {
  const html = readTabaqiPage();
  it("is the app, with the store's own fonts and nothing fetched from elsewhere", () => {
    expect(html).toContain('id="foods"'); expect(html).toContain("/fonts/");
    // the only outside addresses are the sources' links the reader may open; nothing is loaded from them
    expect(html).not.toMatch(/fonts\.googleapis|fonts\.gstatic|\ssrc="https?:|<link[^>]+href="https?:|url\(["']?https?:|@import/);
    expect(html).toContain('<meta name="robots" content="noindex">');
  });
  it("runs only its own scripts, each allowed by its hash", () => {
    const policy = tabaqiPolicy(html);
    const scripts = [...html.matchAll(/<script(?![^>]*type="application\/json")[^>]*>/g)].length;
    expect(scripts).toBeGreaterThan(0);
    expect((policy.match(/'sha256-/g) ?? []).length).toBeGreaterThanOrEqual(scripts);
    expect(policy).toContain("connect-src 'self'"); expect(policy).toContain("frame-ancestors 'none'"); expect(policy.split(";").find(part => part.trim().startsWith("script-src"))).not.toContain("unsafe");
    expect(html).not.toMatch(/\son[a-z]+="/);
  });
  it("says nothing its sale notes forbid", () => {
    for (const word of [/(?<!ت)قريباً/, /مدرب ذكي/, /قراءة الصور/, /(?<!غير )معتمد/, /(?<!ليست تحليل )مختبر/, /رسمي/]) expect(html, String(word)).not.toMatch(word);
  });
});
