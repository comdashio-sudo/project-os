const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_DIR + "playwright/index.mjs");
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
for (const [name, vp, path] of [["companies-390", { width: 390, height: 844 }, "/for-companies"], ["companies-1440", { width: 1440, height: 900 }, "/for-companies"], ["dashio-390", { width: 390, height: 844 }, "/dashio"], ["dashio-1440", { width: 1440, height: 900 }, "/dashio"], ["list-390", { width: 390, height: 844 }, "/products"], ["invest-390", { width: 390, height: 844 }, "/products/invest"]]) {
  const ctx = await browser.newContext({ viewport: vp, serviceWorkers: "block" }); const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page); await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 90000 }); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => m.type() === "error" && errors.push(m.text()));
  const t0 = Date.now(); await page.goto("http://127.0.0.1:4173" + path, { waitUntil: "commit" });
  await page.waitForSelector("#store-first-paint h1", { timeout: 20000 }).catch(() => undefined); await page.screenshot({ path: `shots/${name}-early.jpg`, quality: 60 });
  const early = Date.now() - t0;
  await page.waitForLoadState("networkidle"); await page.waitForTimeout(800);
  const drawnLeft = await page.evaluate(() => Boolean(document.getElementById("store-first-paint")));
  await page.screenshot({ path: `shots/${name}-final.jpg`, quality: 60 });
  const fcp = await page.evaluate(() => Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? -1));
  console.log(name, "earlyShotAt", early, "fcp", fcp, "drawnLeft", drawnLeft, "errors", errors.slice(0, 3));
  await ctx.close();
}
await browser.close();
