// طبقي's page and the headers it is served with, with no import beyond Node's own, so the Vercel build (scripts/build-vercel.mjs) and Express share them.
// The page is dashio/tabaqi/sell/index.html, kept in server/assets/tabaqi (the store's font copies in place of Google Fonts, a manifest, noindex).
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { PERMISSIONS_POLICY } from "./_core/securityHeaders";

export const TABAQI_APP_PATH = "/tabaqi/app";
export const TABAQI_PAGE_PATH = "/tabaqi";
/** The store's own policy, with the microphone for «say what you ate» (HOST.md: microphone=(self)). */
export const TABAQI_PERMISSIONS_POLICY = PERMISSIONS_POLICY.replace("microphone=()", "microphone=(self)");

export function readTabaqiPage(): string {
  const found = [path.join(path.dirname(new URL(import.meta.url).pathname), "tabaqi", "index.html"), path.resolve(process.cwd(), "server/assets/tabaqi/index.html")].find(candidate => existsSync(candidate));
  if (!found) throw new Error("tabaqi page missing");
  return readFileSync(found, "utf8");
}

/** A Content-Security-Policy that lets the page's own inline scripts run, by their hashes, and nothing from outside. */
export function tabaqiPolicy(html: string): string {
  const hashes = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), match => `'sha256-${createHash("sha256").update(match[1]!, "utf8").digest("base64")}'`);
  return ["default-src 'self'", `script-src 'self' ${hashes.join(" ")}`, "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data: blob:", "connect-src 'self'", "manifest-src 'self'", "media-src 'self' blob:", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'", "upgrade-insecure-requests"].join("; ");
}

let cached: { html: string; policy: string } | null = null;
export function tabaqiPage(): { html: string; policy: string } {
  if (!cached) { const html = readTabaqiPage(); cached = { html, policy: tabaqiPolicy(html) }; }
  return cached;
}
