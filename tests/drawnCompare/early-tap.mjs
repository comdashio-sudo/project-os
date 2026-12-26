// Throw-away (never merge): on a strained phone, a press on the page drawn at build time, before the app takes over: does it go where it should?
import { createRequire } from "node:module";
const base = process.argv[2];
const require = createRequire(process.env.PLAYWRIGHT_MODULE_DIR);
const { chromium } = require("playwright");
const browser = await chromium.launch();
const cases = [["/products/zero-data-entry", '[data-cta="try-tool"]'], ["/", '.sf-card-go']];
for (const [path, sel] of cases) for (let round = 1; round <= 2; round++) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 3, hasTouch: true, locale: "ar-SA", serviceWorkers: "block" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const t0 = Date.now(); const out = { base: base.includes("8100") ? "main" : "branch", path, round };
  await page.goto(`${base}${path}`, { waitUntil: "commit", timeout: 60000 });
  const el = await page.waitForSelector(`#store-first-paint ${sel}`, { timeout: 15000 }).catch(() => null);
  if (!el) { out.note = "no drawn press"; console.log(JSON.stringify(out)); await context.close(); continue; }
  out.tag = await el.evaluate(e => e.tagName); out.href = await el.evaluate(e => e.getAttribute("href"));
  out.stillDrawn = !!(await page.$("#store-first-paint"));
  await el.scrollIntoViewIfNeeded().catch(() => undefined);
  await el.tap().catch(e => out.tapError = String(e).slice(0, 80)); out.tappedAt = Date.now() - t0;
  await page.waitForTimeout(6000);
  out.urlAfter = new URL(page.url()).pathname + new URL(page.url()).hash;
  console.log(JSON.stringify(out));
  await context.close();
}
await browser.close();
