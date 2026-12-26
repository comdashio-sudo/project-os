// Throw-away (never merge): on a strained phone, does a tap on «اطلب هذه الخدمة» and text typed in the request form survive the app taking over the drawn page?
import { createRequire } from "node:module";
const base = process.argv[2];
const require = createRequire(process.env.PLAYWRIGHT_MODULE_DIR);
const { chromium } = require("playwright");
const browser = await chromium.launch();
for (const path of ["/services/documents-to-excel", "/products/zero-data-entry"]) for (let round = 1; round <= 2; round++) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 3, hasTouch: true, locale: "ar-SA", serviceWorkers: "block" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const t0 = Date.now();
  await page.goto(`${base}${path}`, { waitUntil: "commit", timeout: 60000 });
  await page.waitForSelector("#store-first-paint", { timeout: 20000 }).catch(() => null);
  const out = { path, round };
  const drawn = await page.$("#store-first-paint");
  out.drawnAt = Date.now() - t0;
  if (!drawn) { out.note = "no drawn page"; console.log(JSON.stringify(out)); await context.close(); continue; }
  const order = await page.$('#store-first-paint [data-cta="order-this"], #store-first-paint [data-cta="order-service"]');
  if (order) { await order.tap().catch(e => out.tapError = String(e).slice(0, 80)); out.tappedAt = Date.now() - t0; }
  const input = await page.$('#store-first-paint [data-lead-form] input:not([name=website])');
  if (input) { await input.fill("أحمد تجربة").catch(e => out.typeError = String(e).slice(0, 80)); out.typedAt = Date.now() - t0; }
  else out.noFormInDrawn = true;
  out.stillDrawnAfterTyping = !!(await page.$("#store-first-paint"));
  out.scrollAfterTap = await page.evaluate(() => Math.round(scrollY));
  await page.waitForFunction(() => !document.getElementById("store-first-paint"), null, { timeout: 30000 }).catch(() => out.neverRemoved = true);
  out.appAt = Date.now() - t0;
  await page.waitForTimeout(800);
  out.after = await page.evaluate(() => {
    const inp = document.querySelector("#root [data-lead-form] input:not([name=website])");
    const ta = document.querySelector("#root [data-lead-form] textarea");
    const sel = document.querySelector("#root [data-lead-form] select");
    return { scroll: Math.round(scrollY), formInView: (() => { const f = document.querySelector("#root [data-lead-form]"); if (!f) return null; const r = f.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; })(), nameValue: inp ? inp.value : null, message: ta ? ta.value.slice(0, 40) : null, chosen: sel ? sel.value : null, hash: location.hash };
  });
  console.log(JSON.stringify(out));
  await context.close();
}
await browser.close();
