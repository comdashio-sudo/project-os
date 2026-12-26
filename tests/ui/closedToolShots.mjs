// Owner, 2026-12-23 («لا يوجد قبول لاي خطأ»): a tool in OWN_FILE_CLOSED (shared/storeCatalog.ts) reads no buyer's own file, and its screen sends every
// visitor, signed in or not, to the tool's page at its lead form. While a tool is closed, its screenshot step photographs that instead of the screen
// nobody can reach, at the step's own widths, and fails when the page and the catalogue disagree: the screen still opens, the form is missing, a field
// for a file or pasted data is shown, the page scrolls sideways, or a page error shows. Writes OUT_DIR/<label>-closed-<width>.png and report.json.
import { writeFileSync } from "node:fs";
import path from "node:path";

// `panel`: "held" where the page offers another, open part of the tool, not on sale, so its form sits in the held panel (Zero Data Entry's e-invoice
// checker, #1014, while its reader of PDF and Word files stays closed)
export async function closedToolShots({ browser, BASE_URL, OUT_DIR, token, screen, slug, viewports, label, panel = "closed" }) {
  const report = [];
  let hard = 0;
  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "ar-SA", hasTouch: vp.touch > 0, isMobile: vp.width < 500 });
    await context.addCookies([{ name: "app_session_id", value: token, url: BASE_URL }]);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
    await page.goto(`${BASE_URL}${screen}`, { waitUntil: "networkidle" });
    const landed = await page.waitForURL(new RegExp(`/products/${slug}#lead$`), { timeout: 15_000 }).then(() => true, () => false);
    const form = await page.locator(`[data-own-file="${panel}"] form`).count();
    const fields = await page.locator('input[type="file"], textarea').count();
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const problems = [
      ...(landed ? [] : [`${screen} did not go to /products/${slug}#lead (at ${page.url()})`]),
      ...(form === 1 ? [] : [`the closed panel's lead form shows ${form} times`]),
      ...(fields === 0 ? [] : [`${fields} field(s) for a file or pasted data`]),
      ...(sideways <= 1 ? [] : [`the page scrolls sideways by ${sideways}px`]),
      ...errors.map(error => `page error: ${error}`),
    ];
    hard += problems.length;
    await page.screenshot({ path: path.join(OUT_DIR, `${label}-closed-${vp.width}.png`), fullPage: true });
    report.push({ width: vp.width, closed: true, landed: page.url().replace(BASE_URL, ""), problems });
    console.log(`${problems.length ? "FAIL" : "ok  "} ${label} closed to buyers' files, ${vp.width}px: ${problems.length ? problems.join("; ") : `${screen} lands on the lead form`}`);
    await context.close();
  }
  writeFileSync(path.join(OUT_DIR, "report.json"), JSON.stringify(report, null, 2));
  await browser.close();
  return hard ? 1 : 0;
}
