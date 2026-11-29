// Q-73: the five screens the owner opens most, measured on a mid-range phone in a real browser against the production build: the CPU slowed four
// times and a slow 4G network (150 ms, 1.6 Mb/s down, 750 kb/s up). For each screen, from a cold page:
//   bytes      — what the first load transferred (the page, its code, its styles, its API answers);
//   api        — how many API procedures it called (a batched request counts each procedure it carries);
//   contentMs  — from the start of the navigation until no loading state is left on the screen and the network is quiet;
//   slowest    — the three slowest API requests of the last cold load, with the procedures each carried (where a fix goes);
//   revisitApi — the API procedures it called again when the person went to the next screen and came back within a few seconds
//                (the repeats Q-73 (1) removes: the same read asked again although nothing changed).
// Synthetic data only, on the local build (scripts/... run.sh style: BASE, a session cookie, a company and a project). Prints JSON lines.
//   node scripts/perf-field-screens.mjs <base> <session file> <tenantId> <projectId> [runs]
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const [,, BASE = "http://127.0.0.1:3200", sessionFile, tenantId, projectId, runsArg = "3"] = process.argv;
const token = readFileSync(sessionFile, "utf8").trim();
const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/")("playwright");
const RUNS = Number(runsArg);
export const SCREENS = [
  ["dailyReport", `/m/${tenantId}/${projectId}/report`],
  ["progressUpdate", `/m/${tenantId}/${projectId}/progress`],
  ["qcReceipt", `/m/${tenantId}/${projectId}/qc`],
  ["pmc", `/projects/${tenantId}/${projectId}/pmc`],
  ["planning", `/projects/${tenantId}/${projectId}/planning`],
];
const procedures = url => { const path = new URL(url).pathname; return path.startsWith("/api/trpc/") ? decodeURIComponent(path.slice("/api/trpc/".length)).split(",") : []; };
const median = values => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)]; };

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
async function page() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await context.addCookies([{ name: "app_session_id", value: token, url: BASE }]);
  await context.addInitScript(() => { try { localStorage.setItem("project-os-language", "ar"); } catch {} });
  const tab = await context.newPage();
  const cdp = await context.newCDPSession(tab);
  await cdp.send("Network.enable");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  let bytes = 0; cdp.on("Network.loadingFinished", event => { bytes += event.encodedDataLength; });
  const calls = []; const timings = [];
  tab.on("request", request => { if (request.url().includes("/api/trpc/")) calls.push(...procedures(request.url())); });
  tab.on("requestfinished", request => { if (!request.url().includes("/api/trpc/")) return; const timing = request.timing(); timings.push({ ms: Math.round(timing.responseEnd), procedures: procedures(request.url()).join(",") }); });
  return { context, tab, take: () => { const out = { bytes, calls: [...calls], timings: [...timings] }; bytes = 0; calls.length = 0; timings.length = 0; return out; } };
}
async function settle(tab) {
  await tab.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => undefined);
  await tab.waitForFunction(() => !document.querySelector("[data-screen-state=loading], [aria-busy=true]"), null, { timeout: 60_000 }).catch(() => undefined);
  await tab.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => undefined);
}

const results = [];
for (const [name, path] of SCREENS) {
  const samples = [];
  for (let run = 0; run < RUNS; run += 1) {
    const { context, tab, take } = await page();
    const started = Date.now();
    await tab.goto(`${BASE}${path}`, { waitUntil: "commit" });
    await settle(tab);
    const contentMs = Date.now() - started - 500; // networkidle waits 500 ms of quiet after the last answer
    const first = take();
    // the next screen, then back within seconds: what is asked again
    const next = SCREENS[(SCREENS.findIndex(([n]) => n === name) + 1) % SCREENS.length][1];
    const go = target => tab.evaluate(to => { history.pushState(null, "", to); dispatchEvent(new PopStateEvent("popstate")); }, target); // in the app, as a link does: the page is not reloaded
    await go(next); await settle(tab); take();
    await go(path); await settle(tab);
    const back = take();
    samples.push({ contentMs, bytes: first.bytes, api: first.calls.length, apiNames: first.calls, revisitApi: back.calls.length, slowest: first.timings.sort((a, b) => b.ms - a.ms).slice(0, 3) });
    await context.close();
  }
  const row = { screen: name, contentMs: median(samples.map(s => s.contentMs)), kb: Math.round(median(samples.map(s => s.bytes)) / 1024), api: median(samples.map(s => s.api)), revisitApi: median(samples.map(s => s.revisitApi)), slowest: samples[samples.length - 1].slowest, procedures: samples[0].apiNames };
  results.push(row);
  console.log(JSON.stringify(row));
}
await browser.close();
