// Owner's order 06-12 20:27: from the click to usable data on the Asala-shaped synthetic project (scripts/demo/seed-owner-shaped.mjs with
// SEED_SHAPE=asala), for the screens the owner opens: the project board (with its map), a villa card, the progress update, the completion report.
// Each screen: RUNS first opens (a fresh browser, nothing cached) and RUNS returns (the person went to the next screen and came back in the app,
// as a link does). Median and worst, and the slowest API requests of the first opens (where a fix goes). Two devices: a mid-range phone
// (390 px, CPU 4× slower, 150 ms / 1.6 Mb/s) and a desktop (1280 px, no throttling). Synthetic data only, on the local production build.
//
//   node scripts/perf-asala-screens.mjs <base> <session file> <tenantId> <projectId> [runs=5] [villa=250] [shots dir]
//
// "Usable" = the network is quiet and no loading state is left on the screen (the 500 ms of quiet networkidle waits are taken off).
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const [,, BASE = "http://127.0.0.1:3200", sessionFile, tenantId, projectId, runsArg = "5", villa = "250", shots = ""] = process.argv;
const token = readFileSync(sessionFile, "utf8").trim();
const { chromium } = createRequire(process.env.PLAYWRIGHT_MODULE_DIR ?? "/opt/node-tools/node_modules/")("playwright");
const RUNS = Number(runsArg);
const SCREENS = [
  ["board", `/projects/${tenantId}/${projectId}/controls`],
  ["villaCard", `/m/${tenantId}/${projectId}/unit/${villa}`],
  ["progressUpdate", `/m/${tenantId}/${projectId}/progress`],
  ["completionReport", `/projects/${tenantId}/${projectId}/completion-report`],
];
const ONLY_SCREENS = (process.env.SCREENS ?? "").split(",").filter(Boolean);
// what «usable» means per screen (owner's order 07-12): the board's weighted figure and the map's villas are drawn; the report's table has its rows
const USABLE = {
  board: () => { const figure = document.querySelector("[data-hero-actual]"); const map = document.querySelector("[data-command-map] svg polygon, [data-command-map] svg path"); return Boolean(figure && !/…/.test(figure.textContent ?? "") && map); },
  completionReport: () => document.querySelectorAll("table tbody tr").length > 0 && !document.querySelector("[data-screen-state=loading]"),
};
// the board's figures strip on its own: shown before the map is ready (owner's order 07-12 13:02)
const FIGURES = () => { const figure = document.querySelector("[data-hero-actual]"); return Boolean(figure && !/…/.test(figure.textContent ?? "")); };
const DEVICES = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, throttle: true },
  desktop: { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false, throttle: false },
};
const only = (process.env.DEVICES ?? "phone,desktop").split(",");
const procedures = url => { const path = new URL(url).pathname; return path.startsWith("/api/trpc/") ? decodeURIComponent(path.slice("/api/trpc/".length)).split(",") : []; };
const median = values => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)]; };

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
async function open(device) {
  const { throttle, ...options } = DEVICES[device];
  const context = await browser.newContext({ ...options, deviceScaleFactor: 1, locale: "ar-SA" });
  await context.addCookies([{ name: "app_session_id", value: token, url: BASE }]);
  await context.addInitScript(() => { try { localStorage.setItem("project-os-language", "ar"); } catch {} });
  const tab = await context.newPage();
  if (throttle) {
    const cdp = await context.newCDPSession(tab);
    await cdp.send("Network.enable");
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  }
  const timings = []; const errors = [];
  tab.on("requestfinished", request => { if (!request.url().includes("/api/trpc/")) return; const timing = request.timing(); timings.push({ ms: Math.round(timing.responseEnd), procedures: procedures(request.url()).join(",").slice(0, 120) }); });
  tab.on("pageerror", error => errors.push(String(error).slice(0, 160)));
  return { context, tab, take: () => { const out = [...timings]; timings.length = 0; return out; }, errors };
}
async function settle(tab) {
  await tab.waitForLoadState("networkidle", { timeout: 45_000 }).catch(() => undefined);
  await tab.waitForFunction(() => !document.querySelector("[data-screen-state=loading], [aria-busy=true], [role=status][data-delay-answer=loading]"), null, { timeout: 45_000 }).catch(() => undefined);
  await tab.waitForLoadState("networkidle", { timeout: 45_000 }).catch(() => undefined);
}
const go = (tab, target) => tab.evaluate(to => { history.pushState(null, "", to); dispatchEvent(new PopStateEvent("popstate")); }, target);

for (const device of Object.keys(DEVICES).filter(name => only.includes(name))) {
  for (const [name, path] of SCREENS.filter(([n]) => !ONLY_SCREENS.length || ONLY_SCREENS.includes(n))) {
    const first = []; const back = []; let slowest = []; const errors = []; const usable = []; const figures = [];
    for (let run = 0; run < RUNS; run += 1) {
      const session = await open(device);
      let started = Date.now();
      await session.tab.goto(`${BASE}${path}`, { waitUntil: "commit" });
      if (name === "board") { await session.tab.waitForFunction(FIGURES, null, { timeout: 45_000, polling: 50 }).catch(() => undefined); figures.push(Date.now() - started); }
      if (USABLE[name]) { await session.tab.waitForFunction(USABLE[name], null, { timeout: 45_000, polling: 50 }).catch(() => undefined); usable.push(Date.now() - started); }
      await settle(session.tab);
      first.push(Date.now() - started - 500);
      const calls = session.take();
      if (run === 0) slowest = calls.sort((a, b) => b.ms - a.ms).slice(0, 3);
      const next = SCREENS[(SCREENS.findIndex(([n]) => n === name) + 1) % SCREENS.length][1];
      await go(session.tab, next); await settle(session.tab); session.take();
      started = Date.now();
      await go(session.tab, path); await settle(session.tab);
      back.push(Date.now() - started - 500);
      session.take();
      errors.push(...session.errors);
      await session.context.close();
    }
    console.log(JSON.stringify({ device, screen: name, figures, figuresMedian: figures.length ? median(figures) : null, figuresWorst: figures.length ? Math.max(...figures) : null, usable, usableMedian: usable.length ? median(usable) : null, usableWorst: usable.length ? Math.max(...usable) : null, firstMedian: median(first), firstWorst: Math.max(...first), backMedian: median(back), backWorst: Math.max(...back), first, back, slowest, errors: errors.slice(0, 3) }));
  }
}
if (shots) {
  mkdirSync(shots, { recursive: true });
  for (const [label, viewport] of [["board-1920", { width: 1920, height: 1200 }], ["board-1280", { width: 1280, height: 900 }], ["board-390", { width: 390, height: 844 }]]) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: "ar-SA" });
    await context.addCookies([{ name: "app_session_id", value: token, url: BASE }]);
    await context.addInitScript(() => { try { localStorage.setItem("project-os-language", "ar"); } catch {} });
    const tab = await context.newPage();
    await tab.goto(`${BASE}${SCREENS[0][1]}`, { waitUntil: "commit" }); await settle(tab);
    await tab.screenshot({ path: `${shots}/${label}.png`, fullPage: false });
    await tab.locator("[data-board-hero]").screenshot({ path: `${shots}/${label}-command-centre.png` }).catch(() => undefined);
    await context.close();
  }
}
await browser.close();
