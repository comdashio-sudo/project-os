// A/B on a strained phone (150 ms, 1.6 Mbit/s, CPU 4x): main (port 4173) and this branch (port 4174), each served from its own build.
// For /products: first paint, the drawing removed (app started), and the first press on "show all" made as soon as the page shows,
// repeated every 100 ms until the results show (on main a press on the drawing does nothing, so the visitor presses again).
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_DIR + "playwright/index.mjs");
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const profiles = { phone: { latency: 150, down: (1.6 * 1024 * 1024) / 8, cpu: 4 }, far3g: { latency: 300, down: (750 * 1024) / 8, cpu: 4 }, phone4g: { latency: 40, down: (9 * 1024 * 1024) / 8, cpu: 2 } };
async function one(port, profileName, target) {
  const p = profiles[profileName];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 3, serviceWorkers: "block" });
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: p.latency, downloadThroughput: p.down, uploadThroughput: 90000 }); await cdp.send("Emulation.setCPUThrottlingRate", { rate: p.cpu });
  let bytes = 0, fontBytes = 0; cdp.on("Network.loadingFinished", e => { bytes += e.encodedDataLength; }); const fonts = new Set(); page.on("response", r => { if (r.url().endsWith(".woff2")) fonts.add(r.url().split("/").pop()); });
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/products`, { waitUntil: "commit" });
  await page.waitForSelector("#store-first-paint h1", { timeout: 20000 });
  const shown = Date.now() - t0;
  let presses = 0; let answered = null; let appAt = null;
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (appAt === null && !(await page.evaluate(() => Boolean(document.getElementById("store-first-paint"))))) appAt = Date.now() - t0;
    if (await page.locator(target.done).first().isVisible().catch(() => false)) { answered = Date.now() - t0; break; }
    if (presses === 0 || !process.env.ONE_PRESS_ONLY_B_UNUSED || port === 4173) {
      const clickable = page.locator(target.press).first();
      if (port === 4173 || presses === 0) { await clickable.click({ timeout: 2000, noWaitAfter: true }).catch(() => undefined); presses++; }
    }
    await page.waitForTimeout(100);
  }
  if (appAt === null) appAt = await page.evaluate(() => Boolean(document.getElementById("store-first-paint"))) ? -1 : Date.now() - t0;
  await page.waitForLoadState("load").catch(() => undefined);
  const fcp = await page.evaluate(() => Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? -1));
  await ctx.close();
  return { fcp, shown, appAt, answered, sinceShown: answered === null ? null : answered - shown, presses, kb: Math.round(bytes / 1024), fonts: fonts.size, errors: errors.slice(0, 2) };
}
const targets = { showAll: { press: '[data-cta="show-all"]', done: "[data-results]:visible" }, section: { press: '[data-need="business"]', done: "[data-results]:visible" } };
for (const profile of ["phone", "far3g"]) for (const [name, target] of Object.entries(targets)) for (const [label, port] of [["main", 4173], ["branch", 4174]]) for (let run = 0; run < 2; run++) {
  const r = await one(port, profile, target);
  console.log(JSON.stringify({ profile, press: name, build: label, run, ...r }));
}
await browser.close();
